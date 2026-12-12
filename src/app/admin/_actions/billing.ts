"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionState } from "@/components/admin/forms";
import { requireAdmin } from "@/lib/admin/auth";
import { getClient, isUuid } from "@/lib/admin/clients";
import {
  IssueError,
  createDraft,
  deleteDraft,
  deriveDraft,
  getDoc,
  issueDoc,
  saveDraft,
  setStatus,
  syncDraftVatMode,
  type DocKind,
  type DocStatus,
} from "@/lib/admin/billing/repo";
import { parseLines } from "@/lib/admin/billing/totals";
import { parseSellerForm, saveSeller } from "@/lib/admin/settings";

const refreshAll = () => revalidatePath("/admin", "layout");
const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const date = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);

export async function newDocument(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const kind = s(fd, "kind") as DocKind;
  if (kind !== "devis" && kind !== "facture") return { error: "Type inconnu." };
  const clientId = s(fd, "client_id");
  const client = isUuid(clientId) ? await getClient(clientId) : null;
  if (!client) return { error: "Choisissez une fiche client." };
  const id = await createDraft(kind, client);
  refreshAll();
  redirect(`/admin/facturation/${id}`);
}

export async function saveDocument(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = s(fd, "id");
  if (!isUuid(id)) return { error: "Pièce introuvable." };
  const parsed = parseLines(fd.get("lines"));
  if (!parsed.ok) return { error: parsed.error };
  const term = Number(s(fd, "term_days"));
  if (!Number.isInteger(term) || term < 0 || term > 365) return { error: "Délai invalide." };
  const doc = await getDoc(id);
  if (!doc || doc.number) return { error: "Cette pièce est émise : elle ne se modifie plus." };
  if (doc.kind === "facture" && term > 60) return { error: "Le délai de paiement ne peut pas dépasser 60 jours." };
  const clientId = s(fd, "client_id");
  const client = isUuid(clientId) ? await getClient(clientId) : doc.client_id ? await getClient(doc.client_id) : null;
  const start = date(s(fd, "service_start"));
  const end = date(s(fd, "service_end")) ?? start;
  if (start && end && end < start) return { error: "La fin de la prestation précède son début." };
  await saveDraft(
    id,
    {
      subject: s(fd, "subject").slice(0, 300) || null,
      service_start: start,
      service_end: end,
      lines: parsed.lines,
      term_days: term,
      notes: s(fd, "notes").slice(0, 2000) || null,
    },
    client,
  );
  await syncDraftVatMode(id);
  refreshAll();
  if (s(fd, "intent") === "issue") {
    try {
      const number = await issueDoc(id);
      refreshAll();
      return { ok: `Pièce émise sous le numéro ${number}.` };
    } catch (err) {
      if (err instanceof IssueError) return { error: err.message };
      throw err;
    }
  }
  return { ok: "Brouillon enregistré." };
}

export async function documentStatus(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = s(fd, "id");
  if (!isUuid(id)) return { error: "Pièce introuvable." };
  const status = s(fd, "status") as DocStatus;
  const paidAt = date(s(fd, "paid_at")) ?? new Date().toISOString().slice(0, 10);
  const ok = await setStatus(id, status, { paidAt, method: s(fd, "payment_method").slice(0, 60) || "virement" });
  if (!ok) return { error: "Changement de statut impossible." };
  refreshAll();
  return null;
}

export async function removeDraft(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = s(fd, "id");
  if (!isUuid(id)) return { error: "Pièce introuvable." };
  await deleteDraft(id);
  refreshAll();
  redirect("/admin/facturation");
}

export async function deriveDocument(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = s(fd, "id");
  const kind = s(fd, "kind");
  if (!isUuid(id) || (kind !== "facture" && kind !== "avoir")) return { error: "Demande invalide." };
  const newId = await deriveDraft(id, kind);
  if (!newId) return { error: "Impossible de créer cette pièce." };
  refreshAll();
  redirect(`/admin/facturation/${newId}`);
}

export async function saveSettings(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = parseSellerForm(fd);
  if (!parsed.ok) return { error: parsed.error };
  await saveSeller(parsed.data);
  refreshAll();
  return { ok: "Réglages enregistrés. Ils s'appliqueront aux prochaines pièces émises." };
}
