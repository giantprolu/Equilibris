import { after } from "next/server";
import { clientIp, json, verifyTurnstile } from "@/lib/booking/http";
import { processOutbox } from "@/lib/booking/outbox";
import { BookingUnavailable, book, bookingStatus, rateLimited } from "@/lib/booking/service";
import { parseBooking } from "@/lib/booking/validate";

/** POST /api/booking : réserve un créneau. Le RDV est confirmé dès qu'il est en base. */
export async function POST(request: Request): Promise<Response> {
  if (!bookingStatus().enabled) return json(503, { error: "unavailable" });
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return json(400, { error: "Requête invalide" });
  // Pot de miel : on fait comme si tout allait bien.
  if (typeof body.website === "string" && body.website !== "") return json(200, { ok: true });

  const parsed = parseBooking(body);
  if (!parsed.ok) return json(422, { errors: parsed.errors });

  const ip = clientIp(request);
  if (!(await verifyTurnstile(body.turnstileToken, ip))) return json(403, { error: "captcha" });

  try {
    if (await rateLimited(ip)) return json(429, { error: "rate_limited" });
    const result = await book(parsed.data);
    if (!result.ok) return json(result.reason === "taken" ? 409 : 422, result);
    after(() => processOutbox().catch((err) => console.error("[booking] file d'envoi", err)));
    return json(201, result);
  } catch (err) {
    if (err instanceof BookingUnavailable) return json(503, { error: "unavailable" });
    console.error("[booking] réservation", err);
    return json(500, { error: "Erreur" });
  }
}
