import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin/auth";
import { clientActivity, displayName, getClient, isUuid } from "@/lib/admin/clients";
import { getNote } from "@/lib/admin/notes";
import { ButtonForm } from "@/components/admin/forms";
import { NoteForm } from "@/components/admin/note-form";
import { PageHeader, Panel } from "@/components/admin/ui";
import { removeNote } from "@/app/admin/_actions/crm";

// Données propres à la session : rendu bloquant assumé (voir le layout).
export const instant = false;

export const metadata: Metadata = { title: "Note de séance" };

export default async function EditNotePage({ params }: PageProps<"/admin/clients/[id]/notes/[noteId]">) {
  await requireAdmin();
  const { id, noteId } = await params;
  const client = await getClient(id);
  const note = client && isUuid(noteId) ? await getNote(noteId) : null;
  if (!client || !note || note.client_id !== client.id) notFound();
  const { appointments } = await clientActivity(client.id);
  return (
    <>
      <PageHeader
        title="Note de séance"
        back={{ href: `/admin/clients/${client.id}#notes`, label: displayName(client) }}
        actions={
          <ButtonForm action={removeNote} fields={{ id: note.id, client_id: client.id }} variant="danger" label="Supprimer" confirm="Supprimer définitivement cette note ?" />
        }
      />
      <Panel>
        {note.unreadable ? (
          <p className="text-danger">Cette note ne peut pas être déchiffrée : la clé BACKOFFICE_KEY a-t-elle changé ?</p>
        ) : (
          <NoteForm clientId={client.id} note={note} appointments={appointments.filter((a) => a.status === "confirmed")} defaultDate={note.session_date} />
        )}
      </Panel>
    </>
  );
}
