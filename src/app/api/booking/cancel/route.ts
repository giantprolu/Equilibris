import { after } from "next/server";
import { json } from "@/lib/booking/http";
import { processOutbox } from "@/lib/booking/outbox";
import { getType } from "@/content/booking";
import { cancelByToken, canClientCancel, findByToken } from "@/lib/booking/service";

/** POST /api/booking/cancel { token } : annulation par le client depuis le lien de son email. */
export async function POST(request: Request): Promise<Response> {
  if (!process.env.DATABASE_URL) return json(503, { error: "unavailable" });
  const body = (await request.json().catch(() => ({}))) as { token?: string };
  try {
    const result = await cancelByToken(String(body.token ?? ""));
    if (result === "cancelled") after(() => processOutbox().catch((err) => console.error("[booking] file d'envoi", err)));
    return json(result === "cancelled" || result === "already" ? 200 : result === "not_found" ? 404 : 409, { result });
  } catch (err) {
    console.error("[booking] annulation", err);
    return json(500, { error: "Erreur" });
  }
}

/** GET /api/booking/cancel?t=… : récapitulatif minimal pour la page d'annulation. */
export async function GET(request: Request): Promise<Response> {
  if (!process.env.DATABASE_URL) return json(503, { error: "unavailable" });
  const token = new URL(request.url).searchParams.get("t") ?? "";
  const a = await findByToken(token).catch(() => null);
  if (!a) return json(404, { error: "not_found" });
  return json(200, {
    label: getType(a.type_key)?.label ?? "Rendez-vous",
    start: new Date(a.starts_at).toISOString(),
    status: a.status,
    canCancel: canClientCancel(a),
  });
}
