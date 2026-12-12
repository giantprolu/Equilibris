import type { Interval } from "@/lib/booking/slots";
import { parseBusy } from "./ics";

/**
 * Calendriers en lecture seule publiés sous forme de lien iCal (.ics / webcal://) :
 * abonnements, adresse secrète Google Agenda, calendrier publié Outlook, etc.
 *
 * Deux sources :
 *   - ICAL_BUSY_URLS : liens ajoutés à la main dans Vercel (séparés par des virgules, espaces
 *     ou retours à la ligne). Ces liens sont privés : ne jamais les mettre dans le dépôt.
 *   - les abonnements enregistrés dans iCloud, découverts automatiquement (voir icloud.ts).
 */

export type Feed = { url: string; name: string; required: boolean };

/** webcal:// → https:// ; renvoie null si l'adresse n'est pas exploitable. */
export function normalizeFeedUrl(raw: string): string | null {
  const s = raw.trim();
  if (!s) return null;
  const url = s.replace(/^webcals?:\/\//i, "https://");
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    return u.href;
  } catch {
    return null;
  }
}

/** Liens de ICAL_BUSY_URLS. Ils sont « obligatoires » : s'ils ne répondent pas, on ne propose pas de créneaux. */
export function configuredFeeds(env = process.env.ICAL_BUSY_URLS): Feed[] {
  return (env ?? "")
    .split(/[\s,]+/)
    .map(normalizeFeedUrl)
    .filter((u): u is string => !!u)
    .map((url, i) => ({ url, name: `lien iCal n°${i + 1}`, required: true }));
}

/** Cherche une adresse dans la propriété CS:source d'une réponse PROPFIND (formes variables selon le parseur). */
export function extractSourceHref(source: unknown): string | null {
  if (typeof source === "string") return normalizeFeedUrl(source);
  if (Array.isArray(source)) {
    for (const s of source) {
      const r = extractSourceHref(s);
      if (r) return r;
    }
    return null;
  }
  if (source && typeof source === "object") {
    const o = source as Record<string, unknown>;
    if ("href" in o) return extractSourceHref(o.href);
    if ("_text" in o) return extractSourceHref(o._text);
    for (const v of Object.values(o)) {
      const r = extractSourceHref(v);
      if (r) return r;
    }
  }
  return null;
}

/** Télécharge un flux et en extrait les occupations. Lève une erreur si le flux ne répond pas. */
export async function fetchFeedBusy(
  feed: Feed,
  range: Interval,
  opts: { tz: string; allDayBlocks: boolean },
  timeoutMs: number,
): Promise<Interval[]> {
  const res = await fetch(feed.url, {
    headers: { accept: "text/calendar, */*" },
    signal: AbortSignal.timeout(timeoutMs),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`${feed.name} : HTTP ${res.status}`);
  const text = await res.text();
  if (!/BEGIN:VCALENDAR/i.test(text)) throw new Error(`${feed.name} : ce n'est pas un calendrier iCal`);
  return parseBusy(text, range, opts);
}
