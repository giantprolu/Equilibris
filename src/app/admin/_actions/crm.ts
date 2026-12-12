"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionState } from "@/components/admin/forms";
import { requireAdmin } from "@/lib/admin/auth";
import { cancelByCabinet, linkAppointment } from "@/lib/admin/appointments";
import {
  DuplicateEmail,
  createClient,
  createClientFrom,
  deleteClient,
  getClient,
  isUuid,
  parseClientForm,
  setRequestStatus,
  updateClient,
} from "@/lib/admin/clients";
import { createNote, deleteNote, parseNoteForm, updateNote } from "@/lib/admin/notes";
import { after } from "next/server";
import { processOutbox } from "@/lib/booking/outbox";

const refreshAll = () => revalidatePath("/admin", "layout");
const s = (fd: FormData, k: string) => String(fd.get(k) ?? "");

/* ---------- Fiches clients ---------- */

export async function saveClient(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = s(fd, "id");
  const parsed = parseClientForm(fd);
  if (!parsed.ok) return { error: parsed.error };
  let target = id;
  try {
    if (id) {
      if (!isUuid(id)) return { error: "Fiche introuvable." };
      await updateClient(id, parsed.data);
    } else {
      target = await createClient(parsed.data);
    }
  } catch (err) {
    if (err instanceof DuplicateEmail) return { error: "Une autre fiche utilise déjà cet email." };
    throw err;
  }
  refreshAll();
  redirect(`/admin/clients/${target}`);
}

export async function removeClient(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = s(fd, "id");
  if (!isUuid(id)) return { error: "Fiche introuvable." };
  await deleteClient(id);
  refreshAll();
  redirect("/admin/clients");
}

/* ---------- Demandes et RDV ---------- */

export async function clientFromSource(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const source = s(fd, "source") === "rdv" ? "rdv" : "demande";
  const id = await createClientFrom(source, s(fd, "id"));
  refreshAll();
  redirect(`/admin/clients/${id}`);
}

export async function requestStatus(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const status = s(fd, "status");
  if (!["nouveau", "traite", "archive"].includes(status)) return { error: "Statut inconnu." };
  await setRequestStatus(Number(s(fd, "id")), status as "nouveau" | "traite" | "archive");
  refreshAll();
  return null;
}

export async function cancelAppointment(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = s(fd, "id");
  if (!isUuid(id)) return { error: "RDV introuvable." };
  const ok = await cancelByCabinet(id, s(fd, "notify") === "1");
  if (!ok) return { error: "Ce RDV est déjà annulé." };
  after(() => processOutbox(5).catch((e) => console.error("[admin] file d'envoi", e)));
  refreshAll();
  return { ok: "RDV annulé." };
}

export async function unlinkAppointment(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = s(fd, "id");
  if (!isUuid(id)) return { error: "RDV introuvable." };
  await linkAppointment(id, null);
  refreshAll();
  return null;
}

/* ---------- Notes de séance ---------- */

export async function saveNote(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const clientId = s(fd, "client_id");
  const noteId = s(fd, "id");
  if (!isUuid(clientId) || !(await getClient(clientId))) return { error: "Fiche introuvable." };
  const parsed = parseNoteForm(fd);
  if (!parsed.ok) return { error: parsed.error };
  if (parsed.data.appointment_id && !isUuid(parsed.data.appointment_id)) return { error: "RDV invalide." };
  if (noteId) {
    if (!isUuid(noteId)) return { error: "Note introuvable." };
    await updateNote(noteId, clientId, parsed.data);
  } else {
    await createNote(clientId, parsed.data);
  }
  refreshAll();
  redirect(`/admin/clients/${clientId}#notes`);
}

export async function removeNote(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const clientId = s(fd, "client_id");
  const noteId = s(fd, "id");
  if (!isUuid(clientId) || !isUuid(noteId)) return { error: "Note introuvable." };
  await deleteNote(noteId, clientId);
  refreshAll();
  redirect(`/admin/clients/${clientId}#notes`);
}
