import { describe, expect, it } from "vitest";
import { base32Decode, base32Encode, codeAt, generateRecoveryCodes, normalizeRecoveryCode, stepAt, verifyTotp } from "./totp";

// Vecteurs de la RFC 6238 (annexe B), secret ASCII « 12345678901234567890 », 8 chiffres.
const RFC_SECRET = base32Encode(Buffer.from("12345678901234567890"));

describe("TOTP", () => {
  it("respecte les vecteurs de la RFC 6238 (SHA-1)", () => {
    const cases: [number, string][] = [
      [59, "94287082"],
      [1111111109, "07081804"],
      [1111111111, "14050471"],
      [1234567890, "89005924"],
      [2000000000, "69279037"],
    ];
    for (const [t, code] of cases) expect(codeAt(RFC_SECRET, stepAt(t * 1000), 8)).toBe(code);
  });

  it("encode et décode le base32", () => {
    const buf = Buffer.from("bonjour Vanessa");
    expect(base32Decode(base32Encode(buf)).equals(buf)).toBe(true);
  });

  it("accepte ±1 pas et refuse un code déjà utilisé", () => {
    const now = 1_800_000_000_000;
    const step = stepAt(now);
    const code = codeAt(RFC_SECRET, step);
    expect(verifyTotp(RFC_SECRET, code, 0, now)).toBe(step);
    expect(verifyTotp(RFC_SECRET, codeAt(RFC_SECRET, step - 1), 0, now)).toBe(step - 1);
    expect(verifyTotp(RFC_SECRET, codeAt(RFC_SECRET, step - 2), 0, now)).toBeNull();
    expect(verifyTotp(RFC_SECRET, code, step, now)).toBeNull(); // rejeu
    expect(verifyTotp(RFC_SECRET, "12345", 0, now)).toBeNull();
  });

  it("génère des codes de secours normalisables", () => {
    const codes = generateRecoveryCodes();
    expect(codes).toHaveLength(10);
    expect(new Set(codes).size).toBe(10);
    for (const c of codes) expect(normalizeRecoveryCode(c.toUpperCase().replace("-", " "))).toBe(c);
  });
});
