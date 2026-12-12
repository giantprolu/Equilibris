import "server-only";
import { db } from "@/lib/booking/db";
import type { AppointmentListRow } from "./clients";

export async function listAppointments(scope: "a-venir" | "passes" | "annules") {
  const sql = db();
  const rows =
    scope === "a-venir"
      ? await sql`SELECT * FROM appointments WHERE status = 'confirmed' AND ends_at >= now() ORDER BY starts_at LIMIT 200`
      : scope === "passes"
        ? await sql`SELECT * FROM appointments WHERE status = 'confirmed' AND ends_at < now() ORDER BY starts_at DESC LIMIT 200`
        : await sql`SELECT * FROM appointments WHERE status = 'cancelled' ORDER BY starts_at DESC LIMIT 200`;
  return rows as AppointmentListRow[];
}

/** Annulation par le cabinet : libère le créneau, retire l'événement iCloud et prévient le client. */
export async function cancelByCabinet(id: string, notifyClient: boolean): Promise<boolean> {
  const sql = db();
  const kinds = notifyClient ? ["icloud_sync", "email_client_cancelled"] : ["icloud_sync"];
  const [updated] = await sql.transaction([
    sql`UPDATE appointments SET status = 'cancelled', cancelled_at = now(), cancelled_by = 'cabinet'
        WHERE id = ${id} AND status = 'confirmed' RETURNING id`,
    sql`INSERT INTO booking_outbox (kind, appointment_id)
        SELECT k, a.id FROM appointments a, unnest(${kinds}::text[]) AS k
        WHERE a.id = ${id} AND a.status = 'cancelled' AND a.cancelled_at = now()`,
  ]);
  return updated.length === 1;
}

export async function linkAppointment(id: string, clientId: string | null) {
  await db()`UPDATE appointments SET client_id = ${clientId} WHERE id = ${id}`;
}
