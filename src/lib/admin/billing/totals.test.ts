import { describe, expect, it } from "vitest";
import { computeTotals, euros, parseEuros, parseLines, type Line } from "./totals";

const line = (p: Partial<Line>): Line => ({ label: "Séance", detail: "", quantity: 1, unit: "séance", unitPriceCents: 8000, vatRate: 20, ...p });

describe("totaux", () => {
  it("franchise : pas de TVA", () => {
    const t = computeTotals([line({ quantity: 3 }), line({ unitPriceCents: 12050 })], "franchise");
    expect(t).toMatchObject({ htCents: 36050, vatCents: 0, ttcCents: 36050, vat: [] });
  });

  it("assujetti : TVA par taux, arrondie au centime", () => {
    const t = computeTotals([line({ quantity: 1.5, unitPriceCents: 3333 }), line({ vatRate: 10, unitPriceCents: 1005 })], "assujetti");
    expect(t.lines[0].totalCents).toBe(5000); // 1,5 × 33,33 = 49,995 → 50,00
    expect(t.vat).toEqual([
      { rate: 20, baseCents: 5000, vatCents: 1000 },
      { rate: 10, baseCents: 1005, vatCents: 101 },
    ]);
    expect(t.ttcCents).toBe(5000 + 1005 + 1000 + 101);
  });
});

describe("saisie", () => {
  it("lit les montants en euros", () => {
    expect(parseEuros("80")).toBe(8000);
    expect(parseEuros("1 234,5")).toBe(123450);
    expect(parseEuros("12,345")).toBeNull();
    expect(parseEuros("abc")).toBeNull();
  });

  it("valide les lignes et ignore les lignes vides", () => {
    const r = parseLines(JSON.stringify([line({}), { label: "", unitPriceCents: 0 }]));
    expect(r.ok && r.lines.length).toBe(1);
    expect(parseLines(JSON.stringify([line({ quantity: -1 })])).ok).toBe(false);
    expect(parseLines(JSON.stringify([line({ vatRate: 7 })])).ok).toBe(false);
    expect(parseLines("pas du json").ok).toBe(false);
  });

  it("formate sans espaces insécables", () => {
    expect(euros(123456)).toBe("1 234,56 €");
  });
});
