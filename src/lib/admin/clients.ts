import "server-only";
import { db } from "@/lib/booking/db";

async function rows<T>(p: PromiseLike<unknown>): Promise<T[]> {
  return (await p) as T[];
}

export const CLIENT_STATUS = { prospect: "Prospect", actif: "Client actif", ancien: "Ancien client" } as const;
export const CLIENT_KIND = { particulier: "Particulier", entreprise: "Entreprise" } as const;
export type ClientStatus = keyof typeof CLIENT_STATUS;
export type ClientKind = keyof typeof CLIENT_KIND;

export type Client = {
  id: string;
  created_at: Date;
  updated_at: Date;
  kind: ClientKind;
  status: ClientStatus;
  name: string;
  company: string | null;
  siren: string | null;
  vat_number: string | null;
  email: string | null;
  phone: string | null;
  address_line1: string | null;
  address_line2: string | null;
  postal_code: string | null;
  city: string | null;
  country: string;
  source: string | null;
  summary: string | null;
  last_activity_at: Date;
};

export type ClientInput = Omit<Client, "id" | "created_at" | "updated_at" | "last_activity_at">;

const LIMITS: Partial<Record<keyof ClientInput, number>> = {
  name: 120, company: 160, siren: 14, vat_number: 20, email: 254, phone: 30,
  address_line1: 160, address_line2: 160, postal_code: 12, city: 80, country: 60, source: 80, summary: 2000,
};

function str(fd: FormData, k: string): string | null {
  const v = fd.get(k);
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t ? t : null;
}

export function parseClientForm(fd: FormData): { ok: true; data: ClientInput } | { ok: false; error: string } {
  const kind = str(fd, "kind") ?? "particulier";
  const status = str(fd, "status") ?? "prospect";
  if (!(kind in CLIENT_KIND) || !(status in CLIENT_STATUS)) return { ok: false, error: "Valeur inconnue." };
  const data: ClientInput = {
    kind: kind as ClientKind,
    status: status as ClientStatus,
    name: str(fd, "name") ?? "",
    company: str(fd, "company"),
    siren: str(fd, "siren")?.replace(/\s/g, "") ?? null,
    vat_number: str(fd, "vat_number")?.replace(/\s/g, "").toUpperCase() ?? null,
    email: str(fd, "email")?.toLowerCase() ?? null,
    phone: str(fd, "phone"),
    address_line1: str(fd, "address_line1"),
    address_line2: str(fd, "address_line2"),
    postal_code: str(fd, "postal_code"),
    city: str(fd, "city"),
    country: str(fd, "country") ?? "France",
    source: str(fd, "source"),
    summary: str(fd, "summary"),
  };
  if (!data.name) return { ok: false, error: "Le nom est requis." };
  if (data.kind === "entreprise" && !data.company) return { ok: false, error: "La raison sociale est requise pour une entreprise." };
  for (const [k, max] of Object.entries(LIMITS)) {
    const v = data[k as keyof ClientInput];
    if (typeof v === "string" && v.length > (max ?? 0)) return { ok: false, error: `Le champ « ${k} » est trop long.` };
  }
  if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) return { ok: false, error: "L'email est invalide." };
  if (data.siren && !/^\d{9}(\d{5})?$/.test(data.siren)) return { ok: false, error: "Le SIREN fait 9 chiffres (ou 14 pour un SIRET)." };
  return { ok: true, data };
}

export function displayName(c: Pick<Client, "name" | "company" | "kind">): string {
  return c.kind === "entreprise" && c.company ? `${c.company} (${c.name})` : c.name;
}

/* ---------- Lecture ---------- */

export async function listClients(opts: { q?: string; status?: string } = {}) {
  const q = opts.q?.trim() ? `%${opts.q.trim().toLowerCase()}%` : null;
  const status = opts.status && opts.status in CLIENT_STATUS ? opts.status : null;
  return (await db()`
    SELECT c.*,
      (SELECT min(starts_at) FROM appointments a WHERE a.client_id = c.id AND a.status = 'confirmed' AND a.starts_at > now()) AS next_appointment
    FROM clients c
    WHERE (${q}::text IS NULL OR lower(c.name) LIKE ${q} OR lower(coalesce(c.company, '')) LIKE ${q} OR lower(coalesce(c.email, '')) LIKE ${q})
      AND (${status}::text IS NULL OR c.status = ${status})
    ORDER BY c.last_activity_at DESC
    LIMIT 200`) as (Client & { next_appointment: Date | null })[];
}

export async function getClient(id: string): Promise<Client | null> {
  if (!isUuid(id)) return null;
  const rows = await db()`SELECT * FROM clients WHERE id = ${id}`;
  return (rows[0] as Client) ?? null;
}

export function isUuid(s: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
}

export type ContactRequestRow = {
  id: string; created_at: Date; name: string; email: string; phone: string | null;
  subject: string | null; message: string; status: "nouveau" | "traite" | "archive"; client_id: string | null;
};

export type AppointmentListRow = {
  id: string; type_key: string; mode: "cabinet" | "visio" | "telephone"; starts_at: Date; ends_at: Date;
  status: "confirmed" | "cancelled"; name: string; email: string; phone: string | null; message: string | null;
  video_url: string | null; cancelled_by: string | null; client_id: string | null; sync_state: string;
};

export async function clientActivity(id: string) {
  const sql = db();
  const [requests, appointments] = await Promise.all([
    rows<ContactRequestRow>(sql`SELECT * FROM contact_requests WHERE client_id = ${id} ORDER BY created_at DESC`),
    rows<AppointmentListRow>(sql`SELECT * FROM appointments WHERE client_id = ${id} ORDER BY starts_at DESC`),
  ]);
  return { requests, appointments };
}

/* ---------- Écriture ---------- */

class DuplicateEmail extends Error {}
export { DuplicateEmail };

function uniqueViolation(err: unknown): boolean {
  return (err as { code?: string }).code === "23505";
}

/** Rattache les demandes et RDV non encore liés qui portent le même email. */
async function relinkByEmail(clientId: string, email: string | null) {
  if (!email) return;
  const sql = db();
  await sql.transaction([
    sql`UPDATE contact_requests SET client_id = ${clientId} WHERE client_id IS NULL AND lower(email) = lower(${email})`,
    sql`UPDATE appointments SET client_id = ${clientId} WHERE client_id IS NULL AND lower(email) = lower(${email})`,
  ]);
}

export async function createClient(c: ClientInput): Promise<string> {
  try {
    const rows = await db()`
      INSERT INTO clients (kind, status, name, company, siren, vat_number, email, phone, address_line1, address_line2,
                           postal_code, city, country, source, summary)
      VALUES (${c.kind}, ${c.status}, ${c.name}, ${c.company}, ${c.siren}, ${c.vat_number}, ${c.email}, ${c.phone},
              ${c.address_line1}, ${c.address_line2}, ${c.postal_code}, ${c.city}, ${c.country}, ${c.source}, ${c.summary})
      RETURNING id`;
    const id = rows[0].id as string;
    await relinkByEmail(id, c.email);
    return id;
  } catch (err) {
    if (uniqueViolation(err)) throw new DuplicateEmail();
    throw err;
  }
}

export async function updateClient(id: string, c: ClientInput): Promise<void> {
  try {
    await db()`
      UPDATE clients SET kind = ${c.kind}, status = ${c.status}, name = ${c.name}, company = ${c.company},
        siren = ${c.siren}, vat_number = ${c.vat_number}, email = ${c.email}, phone = ${c.phone},
        address_line1 = ${c.address_line1}, address_line2 = ${c.address_line2}, postal_code = ${c.postal_code},
        city = ${c.city}, country = ${c.country}, source = ${c.source}, summary = ${c.summary}, updated_at = now()
      WHERE id = ${id}`;
    await relinkByEmail(id, c.email);
  } catch (err) {
    if (uniqueViolation(err)) throw new DuplicateEmail();
    throw err;
  }
}

/**
 * Suppression (droit à l'effacement) : la fiche et ses notes de séance disparaissent.
 * Les demandes et RDV liés sont supprimés aussi ; les factures émises restent (obligation de
 * conservation de 10 ans) avec la copie des coordonnées figée à l'émission.
 */
export async function deleteClient(id: string): Promise<void> {
  const sql = db();
  await sql.transaction([
    sql`DELETE FROM contact_requests WHERE client_id = ${id}`,
    sql`DELETE FROM appointments WHERE client_id = ${id} AND (status = 'cancelled' OR starts_at < now())`,
    sql`UPDATE appointments SET client_id = NULL WHERE client_id = ${id}`,
    sql`DELETE FROM billing_documents WHERE client_id = ${id} AND number IS NULL`,
    sql`DELETE FROM clients WHERE id = ${id}`,
  ]);
}

/* ---------- Boîte de réception (demandes et RDV à rattacher) ---------- */

export async function inbox() {
  const sql = db();
  const [requests, appointments] = await Promise.all([
    rows<ContactRequestRow>(sql`SELECT * FROM contact_requests WHERE status = 'nouveau' OR client_id IS NULL ORDER BY created_at DESC LIMIT 100`),
    rows<AppointmentListRow>(sql`SELECT * FROM appointments WHERE client_id IS NULL AND status = 'confirmed' ORDER BY starts_at DESC LIMIT 100`),
  ]);
  return { requests, appointments };
}

export async function createClientFrom(source: "demande" | "rdv", rowId: string): Promise<string> {
  const sql = db();
  const rows =
    source === "demande"
      ? await sql`SELECT name, email, phone, client_id FROM contact_requests WHERE id = ${Number(rowId)}`
      : await sql`SELECT name, email, phone, client_id FROM appointments WHERE id = ${rowId}`;
  const r = rows[0] as { name: string; email: string; phone: string | null; client_id: string | null } | undefined;
  if (!r) throw new Error("Introuvable");
  if (r.client_id) return r.client_id;
  const existing = await sql`SELECT id FROM clients WHERE lower(email) = lower(${r.email})`;
  if (existing.length) {
    await relinkByEmail(existing[0].id as string, r.email);
    return existing[0].id as string;
  }
  return createClient({
    kind: "particulier", status: "prospect", name: r.name, company: null, siren: null, vat_number: null,
    email: r.email.toLowerCase(), phone: r.phone, address_line1: null, address_line2: null, postal_code: null,
    city: null, country: "France", source: source === "demande" ? "Formulaire de contact" : "Réservation en ligne", summary: null,
  });
}

export async function setRequestStatus(id: number, status: "nouveau" | "traite" | "archive") {
  await db()`UPDATE contact_requests SET status = ${status} WHERE id = ${id}`;
}

/* ---------- Tableau de bord ---------- */

export async function dashboard() {
  const sql = db();
  const [upcoming, counts] = await Promise.all([
    rows<AppointmentListRow>(sql`SELECT * FROM appointments WHERE status = 'confirmed' AND starts_at > now() - interval '1 hour'
        ORDER BY starts_at LIMIT 8`),
    sql`SELECT
          (SELECT count(*) FROM contact_requests WHERE status = 'nouveau') AS new_requests,
          (SELECT count(*) FROM appointments WHERE client_id IS NULL AND status = 'confirmed') AS unlinked_appointments,
          (SELECT count(*) FROM billing_documents WHERE kind = 'facture' AND status = 'emis') AS unpaid_invoices,
          (SELECT coalesce(sum(total_ttc_cents), 0) FROM billing_documents WHERE kind = 'facture' AND status = 'emis') AS unpaid_cents,
          (SELECT count(*) FROM billing_documents WHERE kind = 'facture' AND status = 'emis' AND due_date < current_date) AS overdue_invoices,
          (SELECT count(*) FROM billing_documents WHERE kind = 'devis' AND status = 'emis') AS pending_quotes,
          (SELECT count(*) FROM clients WHERE status = 'actif') AS active_clients`,
  ]);
  const c = counts[0];
  return {
    upcoming,
    newRequests: Number(c.new_requests),
    unlinkedAppointments: Number(c.unlinked_appointments),
    unpaidInvoices: Number(c.unpaid_invoices),
    unpaidCents: Number(c.unpaid_cents),
    overdueInvoices: Number(c.overdue_invoices),
    pendingQuotes: Number(c.pending_quotes),
    activeClients: Number(c.active_clients),
  };
}
