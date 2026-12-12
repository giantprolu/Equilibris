import { json } from "@/lib/booking/http";
import { BookingUnavailable, bookingStatus, placeHold } from "@/lib/booking/service";

/** POST /api/booking/hold { type, start } : bloque le créneau 10 min pendant la saisie. */
export async function POST(request: Request): Promise<Response> {
  if (!bookingStatus().enabled) return json(503, { error: "unavailable" });
  const body = (await request.json().catch(() => ({}))) as { type?: string; start?: string };
  try {
    const hold = await placeHold(String(body.type ?? ""), String(body.start ?? ""));
    return hold ? json(201, hold) : json(409, { error: "taken" });
  } catch (err) {
    if (err instanceof BookingUnavailable) return json(503, { error: "unavailable" });
    console.error("[booking] hold", err);
    return json(500, { error: "Erreur" });
  }
}
