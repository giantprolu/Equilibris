const TZ = "Europe/Paris";

export function dateTime(d: Date | string): string {
  return new Intl.DateTimeFormat("fr-FR", { timeZone: TZ, weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(d));
}

export function dateLong(d: Date | string): string {
  return new Intl.DateTimeFormat("fr-FR", { timeZone: TZ, day: "numeric", month: "long", year: "numeric" }).format(new Date(d));
}

/** Date ISO « AAAA-MM-JJ » (colonne DATE) en « 12/12/2026 ». */
export function isoDay(iso: string | null): string {
  if (!iso) return "—";
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

export function todayParis(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
}

export function timeRange(start: Date | string, end: Date | string): string {
  const f = new Intl.DateTimeFormat("fr-FR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
  return `${f.format(new Date(start))} – ${f.format(new Date(end))}`;
}
