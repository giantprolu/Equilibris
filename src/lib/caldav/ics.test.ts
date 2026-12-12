import { describe, expect, it } from "vitest";
import { buildEvent, parseBusy } from "./ics";

const tz = "Europe/Paris";
const range = { start: Date.parse("2026-12-14T00:00:00Z"), end: Date.parse("2026-12-21T00:00:00Z") };
const opts = { tz, allDayBlocks: true };
const cal = (body: string) => `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:test\r\n${body}END:VCALENDAR\r\n`;
const iso = (r: { start: number; end: number }[]) => r.map((x) => [new Date(x.start).toISOString(), new Date(x.end).toISOString()]);

describe("parseBusy", () => {
  it("lit un événement avec TZID Europe/Paris", () => {
    const ics = cal(`BEGIN:VEVENT\r\nUID:a\r\nDTSTAMP:20261201T000000Z\r\nDTSTART;TZID=Europe/Paris:20261215T100000\r\nDTEND;TZID=Europe/Paris:20261215T110000\r\nSUMMARY:Perso\r\nEND:VEVENT\r\n`);
    expect(iso(parseBusy(ics, range, opts))).toEqual([["2026-12-15T09:00:00.000Z", "2026-12-15T10:00:00.000Z"]]);
  });

  it("ignore les événements « disponible » et annulés", () => {
    const ics = cal(
      `BEGIN:VEVENT\r\nUID:a\r\nDTSTAMP:20261201T000000Z\r\nDTSTART:20261215T100000Z\r\nDTEND:20261215T110000Z\r\nTRANSP:TRANSPARENT\r\nEND:VEVENT\r\n` +
        `BEGIN:VEVENT\r\nUID:b\r\nDTSTAMP:20261201T000000Z\r\nDTSTART:20261215T100000Z\r\nDTEND:20261215T110000Z\r\nSTATUS:CANCELLED\r\nEND:VEVENT\r\n`,
    );
    expect(parseBusy(ics, range, opts)).toEqual([]);
  });

  it("bloque la journée entière (à l'heure de Paris) ou l'ignore selon le réglage", () => {
    const ics = cal(`BEGIN:VEVENT\r\nUID:a\r\nDTSTAMP:20261201T000000Z\r\nDTSTART;VALUE=DATE:20261216\r\nDTEND;VALUE=DATE:20261217\r\nEND:VEVENT\r\n`);
    expect(iso(parseBusy(ics, range, opts))).toEqual([["2026-12-15T23:00:00.000Z", "2026-12-16T23:00:00.000Z"]]);
    expect(parseBusy(ics, range, { tz, allDayBlocks: false })).toEqual([]);
  });

  it("déplie une récurrence hebdomadaire avec EXDATE et une occurrence déplacée", () => {
    const ics = cal(
      `BEGIN:VEVENT\r\nUID:r\r\nDTSTAMP:20261201T000000Z\r\nDTSTART;TZID=Europe/Paris:20261201T080000\r\nDTEND;TZID=Europe/Paris:20261201T090000\r\nRRULE:FREQ=DAILY;COUNT=60\r\nEXDATE;TZID=Europe/Paris:20261215T080000\r\nEND:VEVENT\r\n` +
        `BEGIN:VEVENT\r\nUID:r\r\nDTSTAMP:20261201T000000Z\r\nRECURRENCE-ID;TZID=Europe/Paris:20261216T080000\r\nDTSTART;TZID=Europe/Paris:20261216T140000\r\nDTEND;TZID=Europe/Paris:20261216T150000\r\nEND:VEVENT\r\n`,
    );
    const r = iso(parseBusy(ics, range, opts));
    expect(r).toContainEqual(["2026-12-14T07:00:00.000Z", "2026-12-14T08:00:00.000Z"]);
    expect(r.find((x) => x[0].startsWith("2026-12-15"))).toBeUndefined();
    expect(r).toContainEqual(["2026-12-16T13:00:00.000Z", "2026-12-16T14:00:00.000Z"]);
    expect(r.find((x) => x[0] === "2026-12-16T07:00:00.000Z")).toBeUndefined();
    expect(r.length).toBe(7 - 1);
  });

  it("récurrence qui traverse le passage à l'heure d'été", () => {
    const ics = cal(`BEGIN:VEVENT\r\nUID:r\r\nDTSTAMP:20261201T000000Z\r\nDTSTART;TZID=Europe/Paris:20260323T090000\r\nDTEND;TZID=Europe/Paris:20260323T100000\r\nRRULE:FREQ=WEEKLY\r\nEND:VEVENT\r\n`);
    const r = iso(parseBusy(ics, { start: Date.parse("2026-03-23T00:00:00Z"), end: Date.parse("2026-04-04T00:00:00Z") }, opts));
    expect(r).toEqual([
      ["2026-03-23T08:00:00.000Z", "2026-03-23T09:00:00.000Z"],
      ["2026-03-30T07:00:00.000Z", "2026-03-30T08:00:00.000Z"],
    ]);
  });
});

describe("buildEvent", () => {
  it("produit un VCALENDAR relisible, sans participant", () => {
    const s = Date.parse("2026-12-15T09:00:00Z");
    const ics = buildEvent({ uid: "x@equilibris", start: s, end: s + 3600_000, summary: "Découverte – Marie D., visio; test", alarmMinutes: 30 });
    expect(ics).not.toMatch(/ATTENDEE|ORGANIZER/);
    expect(ics).toContain("DTSTART:20261215T090000Z");
    expect(iso(parseBusy(ics, range, opts))).toEqual([["2026-12-15T09:00:00.000Z", "2026-12-15T10:00:00.000Z"]]);
  });
});
