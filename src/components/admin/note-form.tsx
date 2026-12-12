import { ActionForm, SubmitButton } from "./forms";
import { Field, inputClass } from "./ui";
import type { Note } from "@/lib/admin/notes";
import type { AppointmentListRow } from "@/lib/admin/clients";
import { dateTime } from "@/lib/admin/format";
import { saveNote } from "@/app/admin/_actions/crm";

export function NoteForm({
  clientId,
  note,
  appointments,
  defaultAppointment,
  defaultDate,
}: {
  clientId: string;
  note?: Note;
  appointments: AppointmentListRow[];
  defaultAppointment?: string;
  defaultDate: string;
}) {
  return (
    <ActionForm action={saveNote}>
      <input type="hidden" name="client_id" value={clientId} />
      {note && <input type="hidden" name="id" value={note.id} />}
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Date de la séance" name="session_date">
          <input id="session_date" name="session_date" type="date" required defaultValue={note?.session_date ?? defaultDate} className={inputClass} />
        </Field>
        <Field label="Rendez-vous lié" name="appointment_id" className="sm:col-span-2">
          <select id="appointment_id" name="appointment_id" defaultValue={note?.appointment_id ?? defaultAppointment ?? ""} className={inputClass}>
            <option value="">Aucun</option>
            {appointments.map((a) => (
              <option key={a.id} value={a.id}>{dateTime(a.starts_at)}</option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Titre" name="title">
        <input id="title" name="title" maxLength={200} defaultValue={note?.title} placeholder="Séance 3 – objectifs" className={inputClass} />
      </Field>
      <Field label="Notes" name="body" hint="Chiffrées avant l'enregistrement : personne d'autre ne peut les lire, ni dans la base ni dans ses sauvegardes.">
        <textarea id="body" name="body" rows={16} defaultValue={note?.body} className={`${inputClass} leading-relaxed`} />
      </Field>
      <SubmitButton pendingLabel="Chiffrement…">Enregistrer la note</SubmitButton>
    </ActionForm>
  );
}
