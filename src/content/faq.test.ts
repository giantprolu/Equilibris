import { describe, expect, it } from "vitest";
import { faq } from "./faq";

describe("faq", () => {
  it("donne des réponses complètes, sans valeur manquante", () => {
    expect(faq.length).toBeGreaterThanOrEqual(6);
    for (const f of faq) {
      expect(f.question.endsWith("?")).toBe(true);
      expect(f.answer).not.toMatch(/undefined|null|NaN|\s\.|;\s*\./);
      expect(f.answer.length).toBeGreaterThan(60);
    }
  });

  it("reprend les réglages de rendez-vous", () => {
    const first = faq.find((f) => f.question.startsWith("Le premier rendez-vous"));
    expect(first?.answer).toContain("gratuit");
    expect(faq.find((f) => f.question.startsWith("Combien"))?.answer).toContain("Séance individuelle");
  });
});
