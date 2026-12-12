import ICAL from "ical.js";
import { TZDate } from "@date-fns/tz";
import type { Interval } from "@/lib/booking/slots";

/**
 * Lecture et écriture de fichiers iCalendar, sans accès réseau (testable).
 */

function isIana(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** Convertit une heure iCalendar en instant, en tenant compte du TZID du DTSTART/DTEND. */
function toInstant(t: ICAL.Time, tzid: string | null, fallbackTz: string): number {
  if (t.zone?.tzid === "UTC" || tzid === "UTC") {
    return Date.UTC(t.year, t.month - 1, t.day, t.hour, t.minute, t.second);
  }
  if (tzid && isIana(tzid)) {
    return new TZDate(t.year, t.month - 1, t.day, t.hour, t.minute, t.second, tzid).getTime();
  }
  // TZID non IANA (ex. Outlook « Romance Standard Time ») : on s'appuie sur le VTIMEZONE fourni.
  if (tzid && t.zone && t.zone.tzid !== "floating") return t.toUnixTime() * 1000;
  // Heure flottante : interprétée à l'heure du cabinet.
  return new TZDate(t.year, t.month - 1, t.day, t.hour, t.minute, t.second, fallbackTz).getTime();
}

function dateOnlyInstant(t: ICAL.Time, tz: string): number {
  return new TZDate(t.year, t.month - 1, t.day, 0, 0, 0, tz).getTime();
}

type BusyOptions = { tz: string; allDayBlocks: boolean };

/**
 * Extrait les plages occupées d'un VCALENDAR sur une période.
 * Bloquent : événements non annulés et non marqués « disponible » (TRANSP:TRANSPARENT).
 * Les récurrences sont dépliées ici, exceptions (EXDATE, RECURRENCE-ID) comprises.
 */
export function parseBusy(ics: string, range: Interval, opts: BusyOptions): Interval[] {
  let root: ICAL.Component;
  try {
    root = new ICAL.Component(ICAL.parse(ics));
  } catch {
    return [];
  }
  for (const vtz of root.getAllSubcomponents("vtimezone")) {
    const tz = new ICAL.Timezone(vtz);
    if (tz.tzid && !ICAL.TimezoneService.has(tz.tzid)) ICAL.TimezoneService.register(tz);
  }

  const vevents = root.getAllSubcomponents("vevent");
  const masters = new Map<string, ICAL.Event>();
  const exceptions: ICAL.Component[] = [];
  for (const v of vevents) {
    if (v.hasProperty("recurrence-id")) exceptions.push(v);
    else masters.set(String(v.getFirstPropertyValue("uid")), new ICAL.Event(v));
  }
  for (const ex of exceptions) {
    const m = masters.get(String(ex.getFirstPropertyValue("uid")));
    if (m) m.relateException(ex);
    else masters.set(`${ex.getFirstPropertyValue("uid")}#${ex.getFirstPropertyValue("recurrence-id")}`, new ICAL.Event(ex));
  }

  const out: Interval[] = [];
  const push = (ev: ICAL.Event, start: ICAL.Time, end: ICAL.Time) => {
    const comp = ev.component;
    const status = String(comp.getFirstPropertyValue("status") ?? "").toUpperCase();
    const transp = String(comp.getFirstPropertyValue("transp") ?? "OPAQUE").toUpperCase();
    if (status === "CANCELLED" || transp === "TRANSPARENT") return;
    let s: number;
    let e: number;
    if (start.isDate) {
      if (!opts.allDayBlocks) return;
      s = dateOnlyInstant(start, opts.tz);
      e = dateOnlyInstant(end, opts.tz);
      if (e <= s) e = s + 24 * 3600_000;
    } else {
      const sTz = comp.getFirstProperty("dtstart")?.getParameter("tzid") as string | undefined;
      const eTz = (comp.getFirstProperty("dtend")?.getParameter("tzid") as string | undefined) ?? sTz;
      s = toInstant(start, sTz ?? null, opts.tz);
      e = toInstant(end, eTz ?? null, opts.tz);
      if (e <= s) e = s; // événement ponctuel sans durée : ne bloque rien
    }
    if (e > s && s < range.end && e > range.start) out.push({ start: s, end: e });
  };

  for (const ev of masters.values()) {
    if (!ev.isRecurring()) {
      push(ev, ev.startDate, ev.endDate ?? ev.startDate);
      continue;
    }
    const it = ev.iterator();
    for (let i = 0, next = it.next(); next && i < 5000; i++, next = it.next()) {
      const d = ev.getOccurrenceDetails(next);
      const sTz = ev.component.getFirstProperty("dtstart")?.getParameter("tzid") as string | undefined;
      const startMs = d.startDate.isDate ? dateOnlyInstant(d.startDate, opts.tz) : toInstant(d.startDate, sTz ?? null, opts.tz);
      if (startMs >= range.end) break;
      push(d.item, d.startDate, d.endDate);
    }
  }
  return out;
}

/* ---------- Écriture ---------- */

function esc(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

function utc(ms: number): string {
  return new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

/** Plie les lignes à 75 octets comme l'exige la RFC 5545. */
function fold(line: string): string {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const parts: string[] = [];
  let cur = "";
  let len = 0;
  for (const ch of line) {
    const l = new TextEncoder().encode(ch).length;
    if (len + l > (parts.length ? 74 : 75)) {
      parts.push(cur);
      cur = "";
      len = 0;
    }
    cur += ch;
    len += l;
  }
  parts.push(cur);
  return parts.join("\r\n ");
}

export type EventInput = {
  uid: string;
  start: number;
  end: number;
  summary: string;
  location?: string | null;
  description?: string | null;
  url?: string | null;
  sequence?: number;
  cancelled?: boolean;
  alarmMinutes?: number;
  /** PUBLISH pour la pièce jointe envoyée au client ; rien pour le PUT iCloud. */
  method?: "PUBLISH" | "CANCEL";
};

/**
 * Construit un VCALENDAR sans participant (ATTENDEE/ORGANIZER) : iCloud n'envoie
 * donc aucune invitation de son côté, et le client peut l'ajouter à son agenda.
 */
export function buildEvent(e: EventInput): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Equilibris Consulting//Rendez-vous//FR",
    "CALSCALE:GREGORIAN",
    ...(e.method ? [`METHOD:${e.method}`] : []),
    "BEGIN:VEVENT",
    `UID:${e.uid}`,
    `DTSTAMP:${utc(Date.now())}`,
    `DTSTART:${utc(e.start)}`,
    `DTEND:${utc(e.end)}`,
    `SEQUENCE:${e.sequence ?? 0}`,
    `SUMMARY:${esc(e.summary)}`,
    ...(e.location ? [`LOCATION:${esc(e.location)}`] : []),
    ...(e.description ? [`DESCRIPTION:${esc(e.description)}`] : []),
    ...(e.url ? [`URL:${e.url}`] : []),
    `STATUS:${e.cancelled ? "CANCELLED" : "CONFIRMED"}`,
    "TRANSP:OPAQUE",
    ...(e.alarmMinutes && !e.cancelled
      ? ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(e.summary)}`, `TRIGGER:-PT${e.alarmMinutes}M`, "END:VALARM"]
      : []),
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}
