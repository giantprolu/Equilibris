import { json } from "@/lib/booking/http";
import { processOutbox } from "@/lib/booking/outbox";
import { queueReminders } from "@/lib/booking/service";

/**
 * Tâche planifiée Vercel (voir vercel.json) : rappels de la veille + rattrapage de la file d'envoi.
 * Vercel envoie « Authorization: Bearer $CRON_SECRET ».
 */
export async function GET(request: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return json(401, { error: "unauthorized" });
  if (!process.env.DATABASE_URL) return json(503, { error: "unavailable" });
  const reminders = await queueReminders();
  const outbox = await processOutbox(50);
  return json(200, { reminders, ...outbox });
}
