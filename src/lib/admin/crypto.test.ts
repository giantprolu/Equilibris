import { randomBytes } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";

beforeAll(() => {
  process.env.BACKOFFICE_KEY = randomBytes(32).toString("base64");
});

describe("chiffrement", async () => {
  const { decrypt, encrypt, hashPassword, verifyPassword } = await import("./crypto");

  it("chiffre et déchiffre une note", () => {
    const text = "Séance difficile : conflit avec la direction. « Confidentiel » ✓";
    const enc = encrypt("notes", text, "note:a:b");
    expect(enc.startsWith("v1.")).toBe(true);
    expect(enc).not.toContain("conflit");
    expect(decrypt("notes", enc, "note:a:b")).toBe(text);
  });

  it("refuse un texte chiffré déplacé sur une autre fiche ou un autre usage", () => {
    const enc = encrypt("notes", "secret", "note:a:b");
    expect(() => decrypt("notes", enc, "note:a:c")).toThrow();
    expect(() => decrypt("totp", enc, "note:a:b")).toThrow();
  });

  it("détecte une altération", () => {
    const enc = encrypt("notes", "secret", "ctx");
    const tampered = enc.slice(0, -2) + (enc.endsWith("A") ? "BB" : "AA");
    expect(() => decrypt("notes", tampered, "ctx")).toThrow();
  });

  it("hache et vérifie un mot de passe", async () => {
    const h = await hashPassword("un mot de passe solide");
    expect(h.startsWith("scrypt$15$8$1$")).toBe(true);
    expect(await verifyPassword("un mot de passe solide", h)).toBe(true);
    expect(await verifyPassword("un mot de passe faux", h)).toBe(false);
  });
});
