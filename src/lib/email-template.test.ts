import { describe, expect, it } from "vitest";
import { renderEmail } from "./email-template";

describe("renderEmail", () => {
  const out = renderEmail({
    preheader: "aperçu",
    title: "Nouvelle demande",
    intro: ["Bonjour <script>alert(1)</script>"],
    details: [["Nom", "A & B"], ["Téléphone", null]],
    quote: { label: "Message", text: "ligne 1\nvoir https://exemple.fr/a?b=1&c=2" },
    button: { label: "Ouvrir", url: "https://exemple.fr/admin" },
    link: { text: "Pour annuler :", label: "annuler", url: "https://exemple.fr/x?t=1" },
  });

  it("échappe le contenu saisi par les visiteurs", () => {
    expect(out.html).not.toContain("<script>");
    expect(out.html).toContain("&lt;script&gt;");
    expect(out.html).toContain("A &amp; B");
  });

  it("rend les liens cliquables et garde les retours à la ligne", () => {
    expect(out.html).toContain('href="https://exemple.fr/a?b=1&amp;c=2"');
    expect(out.html).toContain("ligne 1<br>");
  });

  it("omet les lignes vides et fournit une version texte complète", () => {
    expect(out.html).not.toContain("Téléphone");
    expect(out.text).toContain("Nom : A & B");
    expect(out.text).toContain("Ouvrir : https://exemple.fr/admin");
    expect(out.text).toContain("annuler : https://exemple.fr/x?t=1");
  });
});
