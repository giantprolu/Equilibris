import { createDAVClient, type DAVCalendar } from "tsdav";
import { bookingConfig } from "@/content/booking";
import type { Interval } from "@/lib/booking/slots";
import { parseBusy } from "./ics";

/**
 * Accès CalDAV à l'iCloud de Vanessa.
 *
 * Identifiants lus dans l'environnement (jamais dans le code) :
 *   ICLOUD_USERNAME      identifiant Apple
 *   ICLOUD_APP_PASSWORD  mot de passe d'application (account.apple.com > Mots de passe pour app)
 *   ICLOUD_BOOKING_CALENDAR  nom du calendrier dédié (défaut « Equilibris – RDV »)
 *   ICLOUD_BUSY_CALENDARS    calendriers qui bloquent des créneaux, séparés par des virgules
 *                            (défaut : tous sauf le calendrier RDV)
 *
 * Quand le back-office existera, ces réglages passeront en base, le mot de passe chiffré.
 */

// Surchargeable pour les tests contre un serveur CalDAV local.
const SERVER = process.env.ICLOUD_CALDAV_URL || "https://caldav.icloud.com";
const TIMEOUT_MS = 4000;

export function icloudConfigured(): boolean {
  return !!(process.env.ICLOUD_USERNAME && process.env.ICLOUD_APP_PASSWORD);
}

export function bookingCalendarName(): string {
  return process.env.ICLOUD_BOOKING_CALENDAR || "Equilibris – RDV";
}

export class ICloudError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
  }
}

function fetchWithTimeout(ms: number): typeof fetch {
  return (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(ms) });
}

async function client(timeoutMs = TIMEOUT_MS) {
  if (!icloudConfigured()) throw new ICloudError("iCloud non configuré");
  try {
    return await createDAVClient({
      serverUrl: SERVER,
      credentials: { username: process.env.ICLOUD_USERNAME, password: process.env.ICLOUD_APP_PASSWORD },
      authMethod: "Basic",
      defaultAccountType: "caldav",
      fetch: fetchWithTimeout(timeoutMs),
    } as Parameters<typeof createDAVClient>[0]);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new ICloudError(`Connexion iCloud impossible : ${msg}`, /401|unauthor/i.test(msg) ? 401 : undefined);
  }
}

function calName(c: DAVCalendar): string {
  return typeof c.displayName === "string" ? c.displayName : "";
}

function isEventCalendar(c: DAVCalendar): boolean {
  return !c.components || c.components.includes("VEVENT");
}

/** Occupations sur la période, tous calendriers choisis confondus (sans le calendrier RDV). */
export async function fetchBusy(range: Interval, timeoutMs = TIMEOUT_MS): Promise<Interval[]> {
  const dav = await client(timeoutMs);
  const calendars = await dav.fetchCalendars();
  const wanted = (process.env.ICLOUD_BUSY_CALENDARS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const booking = bookingCalendarName();
  const selected = calendars.filter(
    (c) => isEventCalendar(c) && calName(c) !== booking && (!wanted.length || wanted.includes(calName(c))),
  );
  const timeRange = { start: new Date(range.start).toISOString(), end: new Date(range.end).toISOString() };
  const results = await Promise.all(
    selected.map((calendar) => dav.fetchCalendarObjects({ calendar, timeRange })),
  );
  const opts = { tz: bookingConfig.timeZone, allDayBlocks: bookingConfig.allDayEventsBlock };
  return results.flat().flatMap((o) => (typeof o.data === "string" ? parseBusy(o.data, range, opts) : []));
}

async function bookingCalendar(dav: Awaited<ReturnType<typeof client>>): Promise<DAVCalendar> {
  const name = bookingCalendarName();
  const found = (await dav.fetchCalendars()).find((c) => calName(c) === name);
  if (!found) {
    throw new ICloudError(
      `Le calendrier « ${name} » n'existe pas dans iCloud : créez-le sur l'iPhone ou sur icloud.com (même nom exact).`,
    );
  }
  return found;
}

/** Crée ou remplace l'événement d'un RDV. Renvoie l'URL et l'ETag. */
export async function putEvent(p: {
  filename: string;
  ics: string;
  href?: string | null;
  etag?: string | null;
}): Promise<{ href: string; etag: string | null }> {
  const dav = await client(15_000);
  let res: Response;
  let href: string;
  if (p.href) {
    href = p.href;
    res = await dav.updateObject({ url: href, data: p.ics, etag: p.etag ?? undefined, headers: { "content-type": "text/calendar; charset=utf-8" } });
  } else {
    const cal = await bookingCalendar(dav);
    href = new URL(p.filename, cal.url.endsWith("/") ? cal.url : cal.url + "/").toString();
    res = await dav.createObject({
      url: href,
      data: p.ics,
      headers: { "content-type": "text/calendar; charset=utf-8", "If-None-Match": "*" },
    });
  }
  if (!res.ok) throw new ICloudError(`iCloud a refusé l'écriture (${res.status})`, res.status);
  return { href, etag: res.headers.get("etag") };
}

export async function deleteEvent(p: { href: string; etag?: string | null }): Promise<void> {
  const dav = await client(15_000);
  const res = await dav.deleteObject({ url: p.href, etag: p.etag ?? undefined });
  if (!res.ok && res.status !== 404) throw new ICloudError(`iCloud a refusé la suppression (${res.status})`, res.status);
}
