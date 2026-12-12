/* Calculs des devis et factures, en centimes (aucun flottant dans les montants stockés). */

export type VatMode = "franchise" | "assujetti";

export type Line = {
  label: string;
  detail: string;
  quantity: number; // 2 décimales max (ex. 1,5 h)
  unit: string; // « séance », « heure », « jour », « forfait »…
  unitPriceCents: number; // prix unitaire HT
  vatRate: number; // en %, ignoré en franchise
};

export type Totals = {
  lines: (Line & { totalCents: number })[];
  vat: { rate: number; baseCents: number; vatCents: number }[];
  htCents: number;
  vatCents: number;
  ttcCents: number;
};

export const VAT_RATES = [20, 10, 5.5, 0];
export const UNITS = ["séance", "heure", "demi-journée", "jour", "forfait", "personne"];

export function computeTotals(lines: Line[], mode: VatMode): Totals {
  const withTotals = lines.map((l) => ({ ...l, totalCents: Math.round(l.quantity * l.unitPriceCents) }));
  const htCents = withTotals.reduce((s, l) => s + l.totalCents, 0);
  if (mode === "franchise") return { lines: withTotals, vat: [], htCents, vatCents: 0, ttcCents: htCents };
  const byRate = new Map<number, number>();
  for (const l of withTotals) byRate.set(l.vatRate, (byRate.get(l.vatRate) ?? 0) + l.totalCents);
  const vat = [...byRate.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([rate, baseCents]) => ({ rate, baseCents, vatCents: Math.round((baseCents * rate) / 100) }));
  const vatCents = vat.reduce((s, v) => s + v.vatCents, 0);
  return { lines: withTotals, vat, htCents, vatCents, ttcCents: htCents + vatCents };
}

/** Valide les lignes envoyées par le formulaire (JSON). */
export function parseLines(raw: unknown): { ok: true; lines: Line[] } | { ok: false; error: string } {
  let data: unknown = raw;
  if (typeof raw === "string") {
    try {
      data = JSON.parse(raw);
    } catch {
      return { ok: false, error: "Lignes illisibles." };
    }
  }
  if (!Array.isArray(data)) return { ok: false, error: "Lignes illisibles." };
  if (data.length > 50) return { ok: false, error: "50 lignes au maximum." };
  const lines: Line[] = [];
  for (const [i, x] of data.entries()) {
    const l = (x ?? {}) as Record<string, unknown>;
    const label = String(l.label ?? "").trim();
    const detail = String(l.detail ?? "").trim();
    const unit = String(l.unit ?? "").trim() || "forfait";
    const quantity = Math.round(Number(l.quantity) * 100) / 100;
    const unitPriceCents = Math.round(Number(l.unitPriceCents));
    const vatRate = Number(l.vatRate ?? 0);
    const n = i + 1;
    if (!label && !unitPriceCents) continue; // ligne vide ignorée
    if (!label) return { ok: false, error: `Ligne ${n} : la désignation est requise.` };
    if (label.length > 200 || detail.length > 1000 || unit.length > 30) return { ok: false, error: `Ligne ${n} : texte trop long.` };
    if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 10_000) return { ok: false, error: `Ligne ${n} : quantité invalide.` };
    if (!Number.isFinite(unitPriceCents) || unitPriceCents < 0 || unitPriceCents > 100_000_000) return { ok: false, error: `Ligne ${n} : prix invalide.` };
    if (!VAT_RATES.includes(vatRate)) return { ok: false, error: `Ligne ${n} : taux de TVA inconnu.` };
    lines.push({ label, detail, quantity, unit, unitPriceCents, vatRate });
  }
  return { ok: true, lines };
}

/** « 1 234,50 € » avec des espaces ordinaires (les espaces fines d'Intl ne passent pas dans les polices PDF standard). */
export function euros(cents: number): string {
  const s = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(cents / 100);
  return s.replace(/[  ]/g, " ");
}

/** Convertit une saisie « 1 234,5 » ou « 80 » en centimes. */
export function parseEuros(input: string): number | null {
  const clean = input.replace(/[\s  €]/g, "").replace(",", ".");
  if (!/^\d+(\.\d{0,2})?$/.test(clean)) return null;
  return Math.round(Number(clean) * 100);
}

export function formatQuantity(q: number): string {
  return new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(q).replace(/[  ]/g, " ");
}
