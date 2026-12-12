import "server-only";
import { db } from "@/lib/booking/db";
import { decrypt, encrypt } from "./crypto";

/*
 * Notes de séance. Titre et texte sont chiffrés ensemble (AES-256-GCM, clé dérivée de BACKOFFICE_KEY),
 * liés à l'identifiant de la note et de la fiche : la base, ses sauvegardes et Neon ne voient que du chiffré.
 */

export type NoteContent = { title: string; body: string };
export type Note = NoteContent & {
  id: string;
  client_id: string;
  appointment_id: string | null;
  session_date: string;
  created_at: Date;
  updated_at: Date;
  unreadable?: boolean;
};

const ctx = (id: string, clientId: string) => `note:${id}:${clientId}`;

type Row = Omit<Note, keyof NoteContent> & { content_enc: string };

function open(r: Row): Note {
  const { content_enc, ...rest } = r;
  const session_date = String(r.session_date);
  try {
    const c = JSON.parse(decrypt("notes", content_enc, ctx(r.id, r.client_id))) as NoteContent;
    return { ...rest, session_date, title: c.title, body: c.body };
  } catch {
    return { ...rest, session_date, title: "Note illisible", body: "", unreadable: true };
  }
}

export async function listNotes(clientId: string): Promise<Note[]> {
  const rows = (await db()`SELECT id, client_id, appointment_id, session_date::text AS session_date, content_enc, created_at, updated_at FROM session_notes WHERE client_id = ${clientId} ORDER BY session_date DESC, created_at DESC`) as Row[];
  return rows.map(open);
}

export async function getNote(id: string): Promise<Note | null> {
  const rows = (await db()`SELECT id, client_id, appointment_id, session_date::text AS session_date, content_enc, created_at, updated_at FROM session_notes WHERE id = ${id}`) as Row[];
  return rows[0] ? open(rows[0]) : null;
}

export type NoteInput = NoteContent & { session_date: string; appointment_id: string | null };

export function parseNoteForm(fd: FormData): { ok: true; data: NoteInput } | { ok: false; error: string } {
  const title = String(fd.get("title") ?? "").trim();
  const body = String(fd.get("body") ?? "").trim();
  const session_date = String(fd.get("session_date") ?? "").trim();
  const appt = String(fd.get("appointment_id") ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(session_date)) return { ok: false, error: "La date de séance est invalide." };
  if (!body && !title) return { ok: false, error: "La note est vide." };
  if (title.length > 200) return { ok: false, error: "Le titre est trop long." };
  if (body.length > 50_000) return { ok: false, error: "La note est trop longue (50 000 caractères max.)." };
  return { ok: true, data: { title, body, session_date, appointment_id: appt || null } };
}

export async function createNote(clientId: string, n: NoteInput): Promise<string> {
  const id = crypto.randomUUID();
  const enc = encrypt("notes", JSON.stringify({ title: n.title, body: n.body }), ctx(id, clientId));
  await db()`
    INSERT INTO session_notes (id, client_id, appointment_id, session_date, content_enc)
    VALUES (${id}, ${clientId}, ${n.appointment_id}, ${n.session_date}, ${enc})`;
  return id;
}

export async function updateNote(id: string, clientId: string, n: NoteInput): Promise<void> {
  const enc = encrypt("notes", JSON.stringify({ title: n.title, body: n.body }), ctx(id, clientId));
  await db()`
    UPDATE session_notes SET content_enc = ${enc}, session_date = ${n.session_date}, appointment_id = ${n.appointment_id}, updated_at = now()
    WHERE id = ${id} AND client_id = ${clientId}`;
}

export async function deleteNote(id: string, clientId: string): Promise<void> {
  await db()`DELETE FROM session_notes WHERE id = ${id} AND client_id = ${clientId}`;
}
