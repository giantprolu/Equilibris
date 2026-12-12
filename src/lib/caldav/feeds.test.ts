import { afterEach, describe, expect, it, vi } from "vitest";
import { configuredFeeds, extractSourceHref, fetchFeedBusy, normalizeFeedUrl } from "./feeds";

const range = { start: Date.parse("2026-12-14T00:00:00Z"), end: Date.parse("2026-12-21T00:00:00Z") };
const opts = { tz: "Europe/Paris", allDayBlocks: true };
const ICS =
  "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:test\r\nBEGIN:VEVENT\r\nUID:x\r\nDTSTAMP:20261201T000000Z\r\n" +
  "DTSTART;TZID=Europe/Paris:20261215T100000\r\nDTEND;TZID=Europe/Paris:20261215T110000\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n";

describe("liens iCal", () => {
  it("convertit webcal:// en https:// et rejette le reste", () => {
    expect(normalizeFeedUrl("webcal://p01-calendars.icloud.com/published/2/abc")).toBe(
      "https://p01-calendars.icloud.com/published/2/abc",
    );
    expect(normalizeFeedUrl(" https://calendar.google.com/calendar/ical/x/private-y/basic.ics ")).toBe(
      "https://calendar.google.com/calendar/ical/x/private-y/basic.ics",
    );
    expect(normalizeFeedUrl("ftp://exemple.fr/a.ics")).toBeNull();
    expect(normalizeFeedUrl("pas une adresse")).toBeNull();
  });

  it("lit ICAL_BUSY_URLS séparés par des virgules, espaces ou retours à la ligne", () => {
    const f = configuredFeeds("webcal://a.fr/1.ics, https://b.fr/2.ics\nhttps://c.fr/3.ics");
    expect(f.map((x) => x.url)).toEqual(["https://a.fr/1.ics", "https://b.fr/2.ics", "https://c.fr/3.ics"]);
    expect(f.every((x) => x.required)).toBe(true);
    expect(configuredFeeds(undefined)).toEqual([]);
  });

  it("trouve l'adresse d'un abonnement iCloud quelle que soit la forme de la réponse", () => {
    expect(extractSourceHref({ href: "webcal://x.fr/a.ics" })).toBe("https://x.fr/a.ics");
    expect(extractSourceHref({ href: { _text: "https://x.fr/b.ics" } })).toBe("https://x.fr/b.ics");
    expect(extractSourceHref([{ href: "https://x.fr/c.ics" }])).toBe("https://x.fr/c.ics");
    expect(extractSourceHref(undefined)).toBeNull();
  });
});

describe("fetchFeedBusy", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("télécharge le flux et en extrait les occupations", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(ICS, { status: 200 })));
    const busy = await fetchFeedBusy({ url: "https://x.fr/a.ics", name: "a", required: true }, range, opts, 1000);
    expect(busy.map((b) => new Date(b.start).toISOString())).toEqual(["2026-12-15T09:00:00.000Z"]);
  });

  it("échoue si le flux ne répond pas ou n'est pas un calendrier", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("non", { status: 404 })));
    await expect(fetchFeedBusy({ url: "https://x.fr/a.ics", name: "a", required: true }, range, opts, 1000)).rejects.toThrow(
      "HTTP 404",
    );
    vi.stubGlobal("fetch", vi.fn(async () => new Response("<html></html>", { status: 200 })));
    await expect(fetchFeedBusy({ url: "https://x.fr/a.ics", name: "a", required: true }, range, opts, 1000)).rejects.toThrow(
      "pas un calendrier",
    );
  });
});

describe("nom du calendrier RDV", () => {
  it("tolère espaces, majuscules, accents et tirets", async () => {
    const { sameName } = await import("./icloud");
    expect(sameName("Equilibris – RDV", "Equilibris RDV")).toBe(true);
    expect(sameName("  équilibris rdv ", "Equilibris RDV")).toBe(true);
    expect(sameName("Equilibris", "Equilibris RDV")).toBe(false);
  });
});
