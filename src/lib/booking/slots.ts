import { TZDate } from "@date-fns/tz";
import type { BookingConfig, TimeRange } from "@/content/booking";

/** Intervalle [start, end[ en millisecondes depuis l'époque (UTC). */
export type Interval = { start: number; end: number };

export type Slot = { start: string; end: string };
export type DaySlots = { date: string; slots: Slot[] };

const MIN = 60_000;

export function overlaps(a: Interval, b: Interval): boolean {
  return a.start < b.end && b.start < a.end;
}

/** Plage bloquée en base pour un RDV : le RDV plus le tampon qui le suit. */
export function blockedInterval(start: number, durationMin: number, bufferMin: number): Interval {
  return { start, end: start + (durationMin + bufferMin) * MIN };
}

function hm(s: string): [number, number] {
  const [h, m] = s.split(":").map(Number);
  return [h, m];
}

/** "2026-12-14" → instant de cette heure murale à Paris. */
export function wallClock(date: string, time: string, tz: string): number {
  const [y, mo, d] = date.split("-").map(Number);
  const [h, mi] = hm(time);
  return new TZDate(y, mo - 1, d, h, mi, tz).getTime();
}

/** Date (AAAA-MM-JJ) d'un instant, vue depuis le fuseau donné. */
export function localDate(ms: number, tz: string): string {
  const d = new TZDate(ms, tz);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function addDays(date: string, n: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
}

function weekday(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function openingFor(config: BookingConfig, date: string): TimeRange[] {
  return config.exceptions[date] ?? config.weekly[weekday(date)] ?? [];
}

/**
 * Calcule les créneaux libres, jour par jour, entre deux dates incluses (heure de Paris).
 * Fonction pure : la base et iCloud sont lus par l'appelant.
 *
 * - `taken` : plages bloquées en base (RDV confirmés et réservations provisoires), tampon compris.
 * - `busy`  : occupations lues dans iCloud (sans tampon : on l'ajoute ici de part et d'autre).
 * - `perDay`: nombre de RDV déjà confirmés par date, pour le plafond quotidien.
 */
export function computeSlots(p: {
  config: BookingConfig;
  durationMin: number;
  from: string;
  to: string;
  now: number;
  taken: Interval[];
  busy: Interval[];
  perDay?: Record<string, number>;
}): DaySlots[] {
  const { config: c, durationMin } = p;
  const tz = c.timeZone;
  const earliest = p.now + c.minNoticeHours * 60 * MIN;
  const latestDate = addDays(localDate(p.now, tz), c.horizonDays);
  const out: DaySlots[] = [];

  for (let date = p.from; date <= p.to && date <= latestDate; date = addDays(date, 1)) {
    const slots: Slot[] = [];
    const full = c.maxPerDay != null && (p.perDay?.[date] ?? 0) >= c.maxPerDay;
    if (!full) {
      for (const range of openingFor(c, date)) {
        const open = wallClock(date, range.start, tz);
        const close = wallClock(date, range.end, tz);
        for (let s = open; s + durationMin * MIN <= close; s += c.stepMin * MIN) {
          if (s < earliest) continue;
          const e = s + durationMin * MIN;
          const own = blockedInterval(s, durationMin, c.bufferMin);
          if (p.taken.some((t) => overlaps(own, t))) continue;
          const padded = { start: s - c.bufferMin * MIN, end: e + c.bufferMin * MIN };
          if (p.busy.some((b) => overlaps(padded, b))) continue;
          slots.push({ start: new Date(s).toISOString(), end: new Date(e).toISOString() });
        }
      }
    }
    out.push({ date, slots });
  }
  return out;
}

/** Vérifie qu'un instant de début correspond bien à un créneau proposé (pas de saisie libre). */
export function isOfferedStart(p: Parameters<typeof computeSlots>[0], start: number): boolean {
  const date = localDate(start, p.config.timeZone);
  const days = computeSlots({ ...p, from: date, to: date });
  return days.some((d) => d.slots.some((s) => Date.parse(s.start) === start));
}
