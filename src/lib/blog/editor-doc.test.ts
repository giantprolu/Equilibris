import { describe, expect, it } from "vitest";
import { docToMarkdown, markdownToDoc, type PMNode } from "./editor-doc";
import { parseMarkdown } from "./markdown";

const roundtrip = (md: string) => docToMarkdown(markdownToDoc(md));

describe("éditeur visuel ↔ Markdown", () => {
  it("conserve un article complet à l'identique", () => {
    const md = [
      "Un paragraphe avec du **gras**, de l'*italique* et un [lien](https://exemple.fr/page).",
      "## Intertitre",
      "### Sous-titre",
      "- premier point\n- second point avec **gras**",
      "1. étape une\n2. étape deux",
      "> Une citation",
      "---",
      "[[rendez-vous]]",
      "[[contact]]",
      "Ligne une\nligne deux",
    ].join("\n\n");
    expect(roundtrip(md)).toBe(md);
  });

  it("donne le même rendu public après un aller-retour", () => {
    const md = "Texte **gras *et italique*** puis [lien **fort**](/rendez-vous) !\n\n- a\n- b";
    expect(parseMarkdown(roundtrip(md))).toEqual(parseMarkdown(md));
  });

  it("échappe les caractères Markdown tapés dans le texte", () => {
    const doc: PMNode = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "2*3 = 6 [note] a_b" }] }] };
    const md = docToMarkdown(doc);
    const blocks = parseMarkdown(md);
    expect(blocks).toHaveLength(1);
    expect(blocks[0]).toMatchObject({ t: "p", c: [{ t: "text", v: "2*3 = 6 [note] a_b" }] });
  });

  it("ne transforme pas en titre ou en liste un paragraphe qui commence par # ou -", () => {
    const doc: PMNode = {
      type: "doc",
      content: [
        { type: "paragraph", content: [{ type: "text", text: "# pas un titre" }] },
        { type: "paragraph", content: [{ type: "text", text: "- pas une liste" }] },
      ],
    };
    expect(parseMarkdown(docToMarkdown(doc)).map((b) => b.t)).toEqual(["p", "p"]);
  });

  it("laisse les espaces hors des marqueurs de gras", () => {
    const doc: PMNode = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            { type: "text", text: "avant" },
            { type: "text", text: " gras ", marks: [{ type: "bold" }] },
            { type: "text", text: "après" },
          ],
        },
      ],
    };
    expect(docToMarkdown(doc)).toBe("avant **gras** après");
  });

  it("ignore les liens dangereux et les blocs vides", () => {
    const doc: PMNode = {
      type: "doc",
      content: [
        { type: "paragraph" },
        { type: "heading", attrs: { level: 2 }, content: [] },
        { type: "paragraph", content: [{ type: "text", text: "clic", marks: [{ type: "link", attrs: { href: "javascript:alert(1)" } }] }] },
      ],
    };
    const md = docToMarkdown(doc);
    expect(md).toBe("clic");
  });

  it("un document vide donne un texte vide", () => {
    expect(docToMarkdown(markdownToDoc(""))).toBe("");
  });
});
