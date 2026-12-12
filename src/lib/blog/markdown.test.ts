import { describe, expect, it } from "vitest";
import { frenchSpacing, parseInline, parseMarkdown, readingMinutes, safeHref, slugify } from "./markdown";

describe("slugify", () => {
  it("retire accents et ponctuation", () => {
    expect(slugify("Burn-out : les 5 signaux à ne pas négliger !")).toBe("burn-out-les-5-signaux-a-ne-pas-negliger");
    expect(slugify("  Œuvre   d'équipe ")).toBe("oeuvre-d-equipe");
    expect(slugify("!!!")).toBe("");
  });
});

describe("safeHref", () => {
  it("accepte les liens internes et web, refuse le reste", () => {
    expect(safeHref("/rendez-vous")).toBe("/rendez-vous");
    expect(safeHref("https://www.legifrance.gouv.fr")).toBe("https://www.legifrance.gouv.fr");
    expect(safeHref("javascript:alert(1)")).toBeNull();
    expect(safeHref("//evil.example")).toBeNull();
    expect(safeHref("data:text/html,x")).toBeNull();
  });
});

describe("parseInline", () => {
  it("gras, italique, liens imbriqués", () => {
    expect(parseInline("un **mot [clé](/a)** *vrai* et [ici](/contact)")).toEqual([
      { t: "text", v: "un " },
      { t: "strong", c: [{ t: "text", v: "mot " }, { t: "link", href: "/a", c: [{ t: "text", v: "clé" }] }] },
      { t: "text", v: " " },
      { t: "em", c: [{ t: "text", v: "vrai" }] },
      { t: "text", v: " et " },
      { t: "link", href: "/contact", c: [{ t: "text", v: "ici" }] },
    ]);
  });
  it("ne transforme pas les étoiles isolées ni les tirets bas dans les mots", () => {
    expect(parseInline("5 * 3 et nom_de_fichier")).toEqual([{ t: "text", v: "5 * 3 et nom_de_fichier" }]);
  });
  it("garde le texte d'un lien dangereux sans le lien", () => {
    expect(parseInline("[clic](javascript:x)")).toEqual([{ t: "text", v: "clic" }]);
  });
  it("le HTML reste du texte", () => {
    expect(parseInline("<script>x</script>")).toEqual([{ t: "text", v: "<script>x</script>" }]);
  });
});

describe("parseMarkdown", () => {
  it("découpe les blocs", () => {
    const blocks = parseMarkdown(
      "Intro\nsur deux lignes\n\n## Les signaux\n\n- fatigue\n- irritabilité\n  persistante\n\n1. un\n2. deux\n\n> Une citation\n\n[[rendez-vous]]\n\n---\n\n## Les signaux",
    );
    expect(blocks.map((b) => b.t)).toEqual(["p", "h2", "ul", "ol", "quote", "cta", "hr", "h2"]);
    expect(blocks[0]).toEqual({ t: "p", c: [{ t: "text", v: "Intro" }, { t: "br" }, { t: "text", v: "sur deux lignes" }] });
    expect(blocks[2]).toMatchObject({ items: [[{ v: "fatigue" }], [{ v: "irritabilité persistante" }]] });
    expect(blocks[1]).toMatchObject({ id: "les-signaux" });
    expect(blocks[7]).toMatchObject({ id: "les-signaux-2" });
  });
  it("traite # comme un intertitre (le titre de l'article est le seul h1)", () => {
    expect(parseMarkdown("# Titre")[0]).toMatchObject({ t: "h2", text: "Titre" });
    expect(parseMarkdown("### Sous")[0]).toMatchObject({ t: "h3" });
  });
});

describe("readingMinutes", () => {
  it("compte au moins une minute", () => {
    expect(readingMinutes("")).toBe(1);
    expect(readingMinutes(Array(660).fill("mot").join(" "))).toBe(3);
  });
});

describe("frenchSpacing", () => {
  it("insère des espaces insécables", () => {
    expect(frenchSpacing("Burn-out : quoi faire ? « oui »")).toBe("Burn-out\u00a0: quoi faire\u00a0? «\u00a0oui\u00a0»");
  });
});
