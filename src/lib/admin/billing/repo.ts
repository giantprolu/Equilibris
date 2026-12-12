import "server-only";
import { db } from "@/lib/booking/db";
import type { Client } from "../clients";
import { getSeller, sellerProblems, type Seller } from "../settings";
import { computeTotals, type Line, type VatMode } from "./totals";

export type DocKind = "devis" | "facture" | "avoir";
export type DocStatus = "brouillon" | "emis" | "accepte" | "refuse" | "paye" | "annule";

export const KIND_LABEL: Record<DocKind, string> = { devis: "Devis", facture: "Facture", avoir: "Avoir" };

export function statusLabel(kind: DocKind, status: DocStatus): string {
  if (status === "brouillon") return "Brouillon";
  if (status === "emis") return kind === "devis" ? "Envoyé" : kind === "facture" ? "À encaisser" : "Émis";
  if (status === "accepte") return "Accepté";
  if (status === "refuse") return "Refusé";
  if (status === "paye") return kind === "avoir" ? "Remboursé" : "Payée";
  return "Annulée par avoir";
}

/** Coordonnées du client figées dans la pièce. */
export type ClientSnapshot = {
  name: string;
  company: string | null;
  siren: string | null;
  vatNumber: string | null;
  email: string | null;
  address: string[];
  isBusiness: boolean;
};

export type BillingDoc = {
  id: string;
  kind: DocKind;
  status: DocStatus;
  number: string | null;
  client_id: string | null;
  client_snapshot: ClientSnapshot;
  seller_snapshot: Seller | null;
  source_id: string | null;
  source_number: string | null;
  subject: string | null;
  service_start: string | null;
  service_end: string | null;
  lines: Line[];
  vat_mode: VatMode;
  total_ht_cents: number;
  total_vat_cents: number;
  total_ttc_cents: number;
  term_days: number;
  issue_date: string | null;
  due_date: string | null;
  notes: string | null;
  paid_at: string | null;
  payment_method: string | null;
  created_at: Date;
};

const COLS = `d.id, d.kind, d.status, d.number, d.client_id, d.client_snapshot, d.seller_snapshot, d.source_id,
  s.number AS source_number, d.subject, d.service_start::text AS service_start, d.service_end::text AS service_end,
  d.lines, d.vat_mode, d.total_ht_cents, d.total_vat_cents, d.total_ttc_cents, d.term_days,
  d.issue_date::text AS issue_date, d.due_date::text AS due_date, d.notes, d.paid_at::text AS paid_at,
  d.payment_method, d.created_at`;

function normalize(r: Record<string, unknown>): BillingDoc {
  return {
    ...(r as unknown as BillingDoc),
    total_ht_cents: Number(r.total_ht_cents),
    total_vat_cents: Number(r.total_vat_cents),
    total_ttc_cents: Number(r.total_ttc_cents),
  };
}

export function snapshotOf(c: Client): ClientSnapshot {
  const address = [c.address_line1, c.address_line2, [c.postal_code, c.city].filter(Boolean).join(" "), c.country !== "France" ? c.country : null]
    .filter((x): x is string => !!x && !!x.trim());
  return {
    name: c.name,
    company: c.company,
    siren: c.siren,
    vatNumber: c.vat_number,
    email: c.email,
    address,
    isBusiness: c.kind === "entreprise",
  };
}

export async function listDocs(opts: { kind?: DocKind; clientId?: string } = {}) {
  const sql = db();
  const rows = await sql.query(
    `SELECT ${COLS} FROM billing_documents d LEFT JOIN billing_documents s ON s.id = d.source_id
     WHERE ($1::text IS NULL OR d.kind = $1) AND ($2::uuid IS NULL OR d.client_id = $2)
     ORDER BY (d.number IS NULL) DESC, d.issue_date DESC NULLS LAST, d.number DESC, d.created_at DESC LIMIT 300`,
    [opts.kind ?? null, opts.clientId ?? null],
  );
  return (rows as Record<string, unknown>[]).map(normalize);
}

export async function getDoc(id: string): Promise<BillingDoc | null> {
  const rows = await db().query(
    `SELECT ${COLS} FROM billing_documents d LEFT JOIN billing_documents s ON s.id = d.source_id WHERE d.id = $1`,
    [id],
  );
  return rows[0] ? normalize(rows[0] as Record<string, unknown>) : null;
}

export async function createDraft(kind: DocKind, client: Client): Promise<string> {
  const seller = await getSeller();
  const lines: Line[] = [];
  const rows = await db()`
    INSERT INTO billing_documents (kind, client_id, client_snapshot, vat_mode, term_days, lines)
    VALUES (${kind}, ${client.id}, ${JSON.stringify(snapshotOf(client))}, ${seller.vatMode},
            ${kind === "devis" ? seller.quoteValidityDays : seller.invoiceTermDays}, ${JSON.stringify(lines)})
    RETURNING id`;
  return rows[0].id as string;
}

export type DraftInput = {
  subject: string | null;
  service_start: string | null;
  service_end: string | null;
  lines: Line[];
  term_days: number;
  notes: string | null;
};

export async function saveDraft(id: string, input: DraftInput, client: Client | null): Promise<boolean> {
  const doc = await getDoc(id);
  if (!doc || doc.number) return false;
  const t = computeTotals(input.lines, doc.vat_mode);
  const snapshot = client ? snapshotOf(client) : doc.client_snapshot;
  const rows = await db()`
    UPDATE billing_documents SET subject = ${input.subject}, service_start = ${input.service_start},
      service_end = ${input.service_end}, lines = ${JSON.stringify(input.lines)}, term_days = ${input.term_days},
      notes = ${input.notes}, client_snapshot = ${JSON.stringify(snapshot)},
      total_ht_cents = ${t.htCents}, total_vat_cents = ${t.vatCents}, total_ttc_cents = ${t.ttcCents}, updated_at = now()
    WHERE id = ${id} AND number IS NULL RETURNING id`;
  return rows.length === 1;
}

/** Passe le régime de TVA du brouillon à celui des réglages (si Vanessa a changé de régime entre-temps). */
export async function syncDraftVatMode(id: string): Promise<void> {
  const seller = await getSeller();
  const doc = await getDoc(id);
  if (!doc || doc.number || doc.vat_mode === seller.vatMode) return;
  const t = computeTotals(doc.lines, seller.vatMode);
  await db()`
    UPDATE billing_documents SET vat_mode = ${seller.vatMode}, total_ht_cents = ${t.htCents},
      total_vat_cents = ${t.vatCents}, total_ttc_cents = ${t.ttcCents}, updated_at = now()
    WHERE id = ${id} AND number IS NULL`;
}

export class IssueError extends Error {}

/** Émission : numéro définitif, date du jour, identité du cabinet figée. Irréversible. */
export async function issueDoc(id: string): Promise<string> {
  const doc = await getDoc(id);
  if (!doc) throw new IssueError("Pièce introuvable.");
  if (doc.number) return doc.number;
  const seller = await getSeller();
  const missing = sellerProblems(seller);
  if (missing.length) throw new IssueError(`Complétez d'abord les réglages : ${missing.join(", ")}.`);
  if (doc.vat_mode !== seller.vatMode) throw new IssueError("Le régime de TVA a changé dans les réglages : enregistrez à nouveau le brouillon.");
  if (!doc.lines.length) throw new IssueError("Ajoutez au moins une ligne.");
  if (doc.kind !== "devis" && doc.client_snapshot.isBusiness && !doc.client_snapshot.siren)
    throw new IssueError("Le SIREN du client professionnel est requis sur la facture (fiche client).");
  if (doc.kind !== "devis" && doc.client_snapshot.address.length === 0)
    throw new IssueError("L'adresse du client est requise sur la facture (fiche client).");
  const sql = db();
  try {
    const rows = await sql`SELECT issue_billing_document(${id}, ${JSON.stringify(seller)}) AS number`;
    const number = rows[0].number as string;
    // Un avoir qui reprend toute la facture d'origine l'annule.
    if (doc.kind === "avoir" && doc.source_id) {
      await sql`
        UPDATE billing_documents f SET status = 'annule', updated_at = now()
        WHERE f.id = ${doc.source_id} AND f.kind = 'facture' AND f.total_ttc_cents <= ${doc.total_ttc_cents}`;
    }
    return number;
  } catch (err) {
    if ((err as { code?: string }).code === "P0001") throw new IssueError((err as Error).message);
    throw err;
  }
}

export async function setStatus(id: string, status: DocStatus, payment?: { paidAt: string; method: string }) {
  const doc = await getDoc(id);
  if (!doc || !doc.number) return false;
  const allowed: Record<DocKind, DocStatus[]> = {
    devis: ["emis", "accepte", "refuse"],
    facture: ["emis", "paye"],
    avoir: ["emis", "paye"],
  };
  if (!allowed[doc.kind].includes(status) || doc.status === "annule") return false;
  await db()`
    UPDATE billing_documents SET status = ${status},
      paid_at = ${status === "paye" ? (payment?.paidAt ?? null) : null},
      payment_method = ${status === "paye" ? (payment?.method ?? null) : null}, updated_at = now()
    WHERE id = ${id}`;
  return true;
}

export async function deleteDraft(id: string): Promise<void> {
  await db()`DELETE FROM billing_documents WHERE id = ${id} AND number IS NULL`;
}

/** Devis accepté → brouillon de facture avec les mêmes lignes ; facture → brouillon d'avoir. */
export async function deriveDraft(sourceId: string, kind: "facture" | "avoir"): Promise<string | null> {
  const src = await getDoc(sourceId);
  if (!src || !src.number) return null;
  if (kind === "facture" && src.kind !== "devis") return null;
  if (kind === "avoir" && src.kind !== "facture") return null;
  const seller = await getSeller();
  const sql = db();
  // Coordonnées à jour du client si la fiche existe encore.
  let snapshot = src.client_snapshot;
  if (src.client_id) {
    const c = (await sql`SELECT * FROM clients WHERE id = ${src.client_id}`)[0] as Client | undefined;
    if (c) snapshot = snapshotOf(c);
  }
  const t = computeTotals(src.lines, src.vat_mode);
  const subject = kind === "avoir" ? `Avoir sur la facture ${src.number}` : src.subject;
  const rows = await sql`
    INSERT INTO billing_documents (kind, client_id, client_snapshot, source_id, subject, service_start, service_end, lines,
                                   vat_mode, total_ht_cents, total_vat_cents, total_ttc_cents, term_days)
    VALUES (${kind}, ${src.client_id}, ${JSON.stringify(snapshot)}, ${src.id}, ${subject}, ${src.service_start}, ${src.service_end},
            ${JSON.stringify(src.lines)}, ${src.vat_mode}, ${t.htCents}, ${t.vatCents}, ${t.ttcCents},
            ${kind === "facture" ? seller.invoiceTermDays : 0})
    RETURNING id`;
  return rows[0].id as string;
}
