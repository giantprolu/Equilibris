import { describe, expect, it } from "vitest";
import { bookingConfig, type BookingConfig } from "@/content/booking";
import { computeSlots, wallClock, localDate, blockedInterval } from "./slots";

const tz = "Europe/Paris";
const cfg: BookingConfig = {
  ...bookingConfig,
  weekly: { 1: [{ start: "09:00", end: "12:00" }] },
  exceptions: {},
  stepMin: 30,
  bufferMin: 15,
  minNoticeHours: 24,
  horizonDays: 56,
  maxPerDay: null,
};
// Lundi 14 décembre 2026 ; "maintenant" = jeudi 10 à midi.
const now = wallClock("2026-12-10", "12:00", tz);
const base = { config: cfg, durationMin: 60, now, taken: [], busy: [] };
const starts = (r: ReturnType<typeof computeSlots>) =>
  r.flatMap((d) => d.slots.map((s) => new Date(s.start).toLocaleTimeString("fr-FR", { timeZone: tz, hour: "2-digit", minute: "2-digit" })));

describe("computeSlots", () => {
  it("découpe les plages d'ouverture au pas de 30 min", () => {
    const r = computeSlots({ ...base, from: "2026-12-14", to: "2026-12-14" });
    expect(starts(r)).toEqual(["09:00", "09:30", "10:00", "10:30", "11:00"]);
  });

  it("hiver : 9 h à Paris = 8 h UTC", () => {
    const r = computeSlots({ ...base, from: "2026-12-14", to: "2026-12-14" });
    expect(r[0].slots[0].start).toBe("2026-12-14T08:00:00.000Z");
  });

  it("été : 9 h à Paris = 7 h UTC, y compris le lundi qui suit le changement d'heure", () => {
    const n = wallClock("2026-03-20", "08:00", tz);
    const r = computeSlots({ ...base, now: n, from: "2026-03-30", to: "2026-03-30" });
    expect(r[0].slots[0].start).toBe("2026-03-30T07:00:00.000Z");
    const before = computeSlots({ ...base, now: n, from: "2026-03-23", to: "2026-03-23" });
    expect(before[0].slots[0].start).toBe("2026-03-23T08:00:00.000Z");
  });

  it("respecte le délai minimum", () => {
    const n = wallClock("2026-12-13", "10:00", tz); // dimanche 10 h → rien avant lundi 10 h
    const r = computeSlots({ ...base, now: n, from: "2026-12-14", to: "2026-12-14" });
    expect(starts(r)).toEqual(["10:00", "10:30", "11:00"]);
  });

  it("respecte l'horizon", () => {
    const r = computeSlots({ ...base, from: "2027-03-01", to: "2027-03-31" });
    expect(r.length).toBe(0);
  });

  it("retire les créneaux qui chevauchent un RDV en base, tampon compris", () => {
    const s = wallClock("2026-12-14", "10:00", tz);
    const r = computeSlots({ ...base, from: "2026-12-14", to: "2026-12-14", taken: [blockedInterval(s, 60, 15)] });
    // RDV 10:00-11:00 + 15 min. 9:00-10:00 (+15) déborde sur 10:00 → retiré. 11:00 chevauche le tampon → retiré.
    expect(starts(r)).toEqual([]);
    const r30 = computeSlots({ ...base, durationMin: 30, from: "2026-12-14", to: "2026-12-14", taken: [blockedInterval(s, 60, 15)] });
    expect(starts(r30)).toEqual(["09:00", "11:30"]);
  });

  it("retire les créneaux trop proches d'un événement iCloud", () => {
    const b = { start: wallClock("2026-12-14", "11:00", tz), end: wallClock("2026-12-14", "11:30", tz) };
    const r = computeSlots({ ...base, durationMin: 30, from: "2026-12-14", to: "2026-12-14", busy: [b] });
    // 10:30-11:00 finit pile au début de l'événement mais le tampon de 15 min l'exclut ; 11:30 démarre pile à la fin.
    expect(starts(r)).toEqual(["09:00", "09:30", "10:00"]);
  });

  it("applique les exceptions datées (fermeture)", () => {
    const c = { ...cfg, exceptions: { "2026-12-14": [] } };
    const r = computeSlots({ ...base, config: c, from: "2026-12-14", to: "2026-12-14" });
    expect(r[0].slots).toEqual([]);
  });

  it("applique le plafond quotidien", () => {
    const c = { ...cfg, maxPerDay: 2 };
    const r = computeSlots({ ...base, config: c, from: "2026-12-14", to: "2026-12-14", perDay: { "2026-12-14": 2 } });
    expect(r[0].slots).toEqual([]);
  });

  it("localDate tient compte du fuseau", () => {
    expect(localDate(Date.parse("2026-12-13T23:30:00Z"), tz)).toBe("2026-12-14");
  });
});
