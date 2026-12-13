import { bookingConfig, getType, type BookingMode } from "@/content/booking";
import { fetchBusy, icloudConfigured } from "@/lib/caldav/icloud";
import { CONSENT_VERSION } from "@/lib/contact";
import { bookingSecret, cancelToken, db, hashIp, sha256, videoRoomUrl, type AppointmentRow } from "./db";
import { addDays, blockedInterval, computeSlots, localDate, type DaySlots, type Interval } from "./slots";

const MIN = 60_000;
const CACHE_FRESH_MS = 60_000;
const CACHE_STALE_MS = 15 * MIN;

/* ---------- État du module ---------- */

export type BookingStatus = { enabled: true; icloud: boolean } | { enabled: false; reason: string };

/**
 * La réservation en ligne n'est ouverte que si la base, le secret et iCloud sont configurés.
 * BOOKING_WITHOUT_ICLOUD=1 permet de l'ouvrir sans iCloud (tests, démonstration) :
 * à ne pas activer en production, les créneaux ignoreraient l'agenda de Vanessa.
 */
export function bookingStatus(): BookingStatus {
  if (!process.env.DATABASE_URL) return { enabled: false, reason: "base non configurée" };
  if (!bookingSecret()) return { enabled: false, reason: "BOOKING_SECRET manquant" };
  if (icloudConfigured()) return { enabled: true, icloud: true };
  if (process.env.BOOKING_WITHOUT_ICLOUD === "1") return { enabled: true, icloud: false };
  return { enabled: false, reason: "iCloud non configuré" };
}

export class BookingUnavailable extends Error {}

/* ---------- Occupations iCloud (avec cache en base) ---------- */

async function getBusy(range: Interval, opts: { fresh?: boolean } = {}): Promise<{ busy: Interval[]; stale: boolean }> {
  if (!icloudConfigured()) {
    if (process.env.BOOKING_WITHOUT_ICLOUD === "1") return { busy: [], stale: false };
    throw new BookingUnavailable("iCloud non configuré");
  }
  const sql = db();
  const key = `${range.start}-${range.end}`;
  const rows = await sql`SELECT busy, fetched_at FROM busy_cache WHERE range_key = ${key}`;
  const cached = rows[0] as { busy: Interval[]; fetched_at: Date } | undefined;
  const age = cached ? Date.now() - new Date(cached.fetched_at).getTime() : Infinity;
  if (!opts.fresh && cached && age < CACHE_FRESH_MS) return { busy: cached.busy, stale: false };

  try {
    const busy = await fetchBusy(range);
    await sql`
      INSERT INTO busy_cache (range_key, busy, fetched_at) VALUES (${key}, ${JSON.stringify(busy)}, now())
      ON CONFLICT (range_key) DO UPDATE SET busy = EXCLUDED.busy, fetched_at = EXCLUDED.fetched_at`;
    // Ménage léger des vieilles entrées.
    if (Math.random() < 0.05) await sql`DELETE FROM busy_cache WHERE fetched_at < now() - interval '1 day'`;
    return { busy, stale: false };
  } catch (err) {
    console.error("[booking] lecture iCloud échouée", err);
    // Avant de confirmer un RDV, on exige une lecture fraîche.
    if (!opts.fresh && cached && age < CACHE_STALE_MS) return { busy: cached.busy, stale: true };
    throw new BookingUnavailable("iCloud ne répond pas");
  }
}

/* ---------- Créneaux ---------- */

async function takenIn(range: Interval, excludeHoldId?: string) {
  const sql = db();
  const lo = new Date(range.start).toISOString();
  const hi = new Date(range.end).toISOString();
  const appts = (await sql`
    SELECT lower(blocked) AS s, upper(blocked) AS e, starts_at FROM appointments
    WHERE status = 'confirmed' AND blocked && tstzrange(${lo}, ${hi})`) as { s: Date; e: Date; starts_at: Date }[];
  const holds = (await sql`
    SELECT lower(blocked) AS s, upper(blocked) AS e FROM slot_holds
    WHERE expires_at > now() AND blocked && tstzrange(${lo}, ${hi})
      AND id::text IS DISTINCT FROM ${excludeHoldId ?? null}`) as { s: Date; e: Date }[];
  const perDay: Record<string, number> = {};
  for (const a of appts) {
    const d = localDate(new Date(a.starts_at).getTime(), bookingConfig.timeZone);
    perDay[d] = (perDay[d] ?? 0) + 1;
  }
  const taken = [...appts, ...holds].map((r) => ({ start: new Date(r.s).getTime(), end: new Date(r.e).getTime() }));
  return { taken, perDay };
}

/** Période couverte par une plage de dates (un jour de marge pour les tampons). */
function rangeOf(from: string, to: string): Interval {
  return {
    start: Date.parse(`${addDays(from, -1)}T00:00:00Z`),
    end: Date.parse(`${addDays(to, 2)}T00:00:00Z`),
  };
}

export async function getSlots(typeKey: string, from: string, to: string): Promise<{ days: DaySlots[]; stale: boolean }> {
  const type = getType(typeKey);
  if (!type) throw new Error("type inconnu");
  const range = rangeOf(from, to);
  const [{ taken, perDay }, { busy, stale }] = await Promise.all([takenIn(range), getBusy(range)]);
  const days = computeSlots({ config: bookingConfig, durationMin: type.durationMin, from, to, now: Date.now(), taken, busy, perDay });
  return { days, stale };
}

function isOffered(days: DaySlots[], start: number): boolean {
  return days.some((d) => d.slots.some((s) => Date.parse(s.start) === start));
}

/* ---------- Réservation provisoire ---------- */

export async function placeHold(typeKey: string, startIso: string): Promise<{ holdId: string; expiresAt: string } | null> {
  const type = getType(typeKey);
  const start = Date.parse(startIso);
  if (!type || Number.isNaN(start)) return null;
  const date = localDate(start, bookingConfig.timeZone);
  const { days } = await getSlots(typeKey, date, date);
  if (!isOffered(days, start)) return null;

  const b = blockedInterval(start, type.durationMin, bookingConfig.bufferMin);
  const sql = db();
  const rows = await sql`
    WITH purge AS (DELETE FROM slot_holds WHERE expires_at < now() - interval '1 hour')
    INSERT INTO slot_holds (blocked, expires_at)
    SELECT tstzrange(${new Date(b.start).toISOString()}, ${new Date(b.end).toISOString()}),
           now() + make_interval(mins => ${bookingConfig.holdMinutes})
    WHERE NOT EXISTS (
      SELECT 1 FROM slot_holds WHERE expires_at > now()
        AND blocked && tstzrange(${new Date(b.start).toISOString()}, ${new Date(b.end).toISOString()}))
    RETURNING id, expires_at`;
  if (!rows[0]) return null;
  return { holdId: String(rows[0].id), expiresAt: new Date(rows[0].expires_at).toISOString() };
}

export async function releaseHold(holdId: string): Promise<void> {
  await db()`DELETE FROM slot_holds WHERE id::text = ${holdId}`;
}

/* ---------- Réservation ---------- */

export type BookingInput = {
  type: string;
  mode: BookingMode;
  start: string;
  holdId: string | null;
  name: string;
  email: string;
  phone: string | null;
  message: string | null;
};

export type BookingResult =
  | { ok: true; id: string; start: string; end: string; mode: BookingMode; videoUrl: string | null }
  | { ok: false; reason: "taken"; alternatives: string[] }
  | { ok: false; reason: "rate_limited" | "once_per_email" | "invalid" };

const ATTEMPTS_PER_HOUR = 5;

/** `scope` sépare les compteurs (ex. "contact:") ; vide pour la réservation, dont les empreintes restent inchangées. */
export async function rateLimited(ip: string, scope = ""): Promise<boolean> {
  const sql = db();
  const h = hashIp(scope + ip);
  const rows = await sql`
    WITH purge AS (DELETE FROM booking_attempts WHERE created_at < now() - interval '1 day'),
         ins AS (INSERT INTO booking_attempts (ip_hash) VALUES (${h}))
    SELECT count(*)::int AS n FROM booking_attempts WHERE ip_hash = ${h} AND created_at > now() - interval '1 hour'`;
  // Le compte ne voit pas la ligne insérée par la même requête : la 6e tentative de l'heure est refusée.
  return Number(rows[0].n) >= ATTEMPTS_PER_HOUR;
}

async function alternatives(typeKey: string, start: number): Promise<string[]> {
  const date = localDate(start, bookingConfig.timeZone);
  try {
    const { days } = await getSlots(typeKey, date, addDays(date, 7));
    return days
      .flatMap((d) => d.slots.map((s) => s.start))
      .sort((a, b) => Math.abs(Date.parse(a) - start) - Math.abs(Date.parse(b) - start))
      .slice(0, 3)
      .sort();
  } catch {
    return [];
  }
}

export async function book(input: BookingInput): Promise<BookingResult> {
  const type = getType(input.type);
  const start = Date.parse(input.start);
  if (!type || !type.modes.includes(input.mode) || Number.isNaN(start)) return { ok: false, reason: "invalid" };
  const end = start + type.durationMin * MIN;
  const sql = db();

  if (type.oncePerEmail) {
    const prior = await sql`
      SELECT 1 FROM appointments
      WHERE lower(email) = ${input.email.toLowerCase()} AND type_key = ${type.key}
        AND (status = 'confirmed' OR cancelled_by = 'cabinet') LIMIT 1`;
    if (prior.length) return { ok: false, reason: "once_per_email" };
  }

  // 1. Le créneau doit toujours être proposé (règles + base), hors notre propre réservation provisoire.
  const date = localDate(start, bookingConfig.timeZone);
  const range = rangeOf(date, date);
  const { taken, perDay } = await takenIn(range, input.holdId ?? undefined);
  // 2. Relecture iCloud sans cache juste avant de valider.
  const { busy } = await getBusy(range, { fresh: true });
  const days = computeSlots({ config: bookingConfig, durationMin: type.durationMin, from: date, to: date, now: Date.now(), taken, busy, perDay });
  if (!isOffered(days, start)) return { ok: false, reason: "taken", alternatives: await alternatives(type.key, start) };

  // 3. Écriture en une transaction ; la contrainte d'exclusion tranche les courses.
  const id = crypto.randomUUID();
  const b = blockedInterval(start, type.durationMin, bookingConfig.bufferMin);
  const videoUrl = input.mode === "visio" ? videoRoomUrl() : null;
  const tokenHash = sha256(cancelToken(id));
  try {
    await sql.transaction([
      sql`
        INSERT INTO appointments (id, type_key, mode, starts_at, ends_at, blocked, name, email, phone, message,
                                  consent_at, consent_version, video_url, cancel_token_hash, sync_state)
        VALUES (${id}, ${type.key}, ${input.mode}, ${new Date(start).toISOString()}, ${new Date(end).toISOString()},
                tstzrange(${new Date(b.start).toISOString()}, ${new Date(b.end).toISOString()}),
                ${input.name}, ${input.email}, ${input.phone}, ${input.message},
                now(), ${CONSENT_VERSION}, ${videoUrl}, ${tokenHash},
                ${icloudConfigured() ? "pending" : "disabled"})`,
      sql`DELETE FROM slot_holds WHERE id::text = ${input.holdId ?? ""}`,
      sql`
        INSERT INTO booking_outbox (kind, appointment_id)
        VALUES ('icloud_sync', ${id}), ('email_client_confirmed', ${id}), ('email_owner_new', ${id})`,
    ]);
  } catch (err) {
    if ((err as { code?: string }).code === "23P01") {
      return { ok: false, reason: "taken", alternatives: await alternatives(type.key, start) };
    }
    throw err;
  }
  return { ok: true, id, start: new Date(start).toISOString(), end: new Date(end).toISOString(), mode: input.mode, videoUrl };
}

/* ---------- Annulation par le client ---------- */

export async function findByToken(token: string): Promise<AppointmentRow | null> {
  if (!token || token.length > 100) return null;
  const rows = await db()`SELECT * FROM appointments WHERE cancel_token_hash = ${sha256(token)}`;
  return (rows[0] as AppointmentRow) ?? null;
}

export function canClientCancel(a: AppointmentRow, now = Date.now()): boolean {
  return a.status === "confirmed" && new Date(a.starts_at).getTime() - now >= bookingConfig.cancelCutoffHours * 3600_000;
}

export async function cancelByToken(token: string): Promise<"cancelled" | "already" | "too_late" | "not_found"> {
  const a = await findByToken(token);
  if (!a) return "not_found";
  if (a.status === "cancelled") return "already";
  if (!canClientCancel(a)) return "too_late";
  const sql = db();
  const [updated] = await sql.transaction([
    sql`
      UPDATE appointments SET status = 'cancelled', cancelled_at = now(), cancelled_by = 'client'
      WHERE id = ${a.id} AND status = 'confirmed' RETURNING id`,
    sql`
      INSERT INTO booking_outbox (kind, appointment_id)
      SELECT k, a.id FROM appointments a,
             unnest(ARRAY['icloud_sync', 'email_client_cancelled', 'email_owner_cancelled']) AS k
      -- now() est identique dans toute la transaction : seule l'annulation qu'on vient de faire passe.
      WHERE a.id = ${a.id} AND a.status = 'cancelled' AND a.cancelled_at = now()`,
  ]);
  return updated.length ? "cancelled" : "already";
}

/* ---------- Rappels ---------- */

/** Programme le rappel de la veille pour les RDV de demain (appelé par la tâche planifiée). */
export async function queueReminders(): Promise<number> {
  const tz = bookingConfig.timeZone;
  const tomorrow = addDays(localDate(Date.now(), tz), 1);
  const range = rangeOf(tomorrow, tomorrow);
  const sql = db();
  const rows = await sql`
    UPDATE appointments SET reminder_sent_at = now()
    WHERE status = 'confirmed' AND reminder_sent_at IS NULL
      AND starts_at >= ${new Date(range.start).toISOString()} AND starts_at < ${new Date(range.end).toISOString()}
      AND starts_at > now() + interval '2 hours'
      AND (starts_at AT TIME ZONE ${tz})::date = ${tomorrow}::date
    RETURNING id`;
  for (const r of rows) {
    await sql`INSERT INTO booking_outbox (kind, appointment_id) VALUES ('email_client_reminder', ${r.id})`;
  }
  return rows.length;
}
