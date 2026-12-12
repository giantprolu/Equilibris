import { getType } from "@/content/booking";
import { json } from "@/lib/booking/http";
import { BookingUnavailable, bookingStatus, getSlots } from "@/lib/booking/service";
import { addDays } from "@/lib/booking/slots";
import { isDate } from "@/lib/booking/validate";

/** GET /api/booking/slots?type=seance&from=2026-12-14&to=2026-12-20 : heures libres uniquement. */
export async function GET(request: Request): Promise<Response> {
  const status = bookingStatus();
  if (!status.enabled) return json(503, { error: "unavailable" });
  const url = new URL(request.url);
  const type = url.searchParams.get("type") ?? "";
  const from = url.searchParams.get("from") ?? "";
  const to = url.searchParams.get("to") ?? "";
  if (!getType(type) || !isDate(from) || !isDate(to) || to < from || to > addDays(from, 13)) {
    return json(400, { error: "Paramètres invalides" });
  }
  try {
    return json(200, await getSlots(type, from, to));
  } catch (err) {
    if (err instanceof BookingUnavailable) return json(503, { error: "unavailable" });
    console.error("[booking] créneaux", err);
    return json(500, { error: "Erreur" });
  }
}
