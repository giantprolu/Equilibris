import { parseMarkdown, type Block, type Inline } from "./markdown";

/*
 * Pont entre l'éditeur visuel (documents ProseMirror / Tiptap) et le Markdown simplifié stocké
 * en base. Le format stocké ne change pas : le rendu public, la sécurité (aucun HTML injecté)
 * et les articles existants restent identiques. Fonctions pures, testées.
 */

export type PMMark = { type: "bold" | "italic" | "link"; attrs?: { href?: string | null } };
export type PMNode = {
  type: string;
  attrs?: Record<string, unknown>;
  content?: PMNode[];
  text?: string;
  marks?: PMMark[];
};

/* ---------- Markdown → document de l'éditeur ---------- */

function inlineToPM(nodes: Inline[], marks: PMMark[] = []): PMNode[] {
  const out: PMNode[] = [];
  for (const n of nodes) {
    switch (n.t) {
      case "text":
        if (n.v) out.push({ type: "text", text: n.v.replace(/ /g, " "), ...(marks.length ? { marks } : {}) });
        break;
      case "br":
        out.push({ type: "hardBreak" });
        break;
      case "strong":
        out.push(...inlineToPM(n.c, [...marks, { type: "bold" }]));
        break;
      case "em":
        out.push(...inlineToPM(n.c, [...marks, { type: "italic" }]));
        break;
      case "link":
        out.push(...inlineToPM(n.c, [...marks, { type: "link", attrs: { href: n.href } }]));
        break;
    }
  }
  return out;
}

function para(c: Inline[]): PMNode {
  const content = inlineToPM(c);
  return content.length ? { type: "paragraph", content } : { type: "paragraph" };
}

function blockToPM(b: Block): PMNode {
  switch (b.t) {
    case "h2":
    case "h3":
      return { type: "heading", attrs: { level: b.t === "h2" ? 2 : 3 }, content: inlineToPM(b.c) };
    case "p":
      return para(b.c);
    case "quote":
      return { type: "blockquote", content: [para(b.c)] };
    case "ul":
    case "ol":
      return {
        type: b.t === "ul" ? "bulletList" : "orderedList",
        content: b.items.map((it) => ({ type: "listItem", content: [para(it)] })),
      };
    case "hr":
      return { type: "horizontalRule" };
    case "cta":
      return { type: "cta", attrs: { kind: b.kind } };
  }
}

export function markdownToDoc(md: string): PMNode {
  const blocks = parseMarkdown(md).map(blockToPM);
  return { type: "doc", content: blocks.length ? blocks : [{ type: "paragraph" }] };
}

/* ---------- Document de l'éditeur → Markdown ---------- */

/** Caractères qui ont un sens en Markdown : précédés d'une barre oblique inverse pour rester du texte. */
function escapeText(s: string): string {
  return s.replace(/([\\*_[\]])/g, "\\$1");
}

function hasMark(n: PMNode, type: PMMark["type"]): boolean {
  return !!n.marks?.some((m) => m.type === type);
}

function linkOf(n: PMNode): string | null {
  const m = n.marks?.find((x) => x.type === "link");
  const href = m?.attrs?.href;
  return typeof href === "string" && href.trim() && !/[\s()]/.test(href.trim()) ? href.trim() : null;
}

/** Entoure un texte de marqueurs en laissant les espaces de bord à l'extérieur (« ** gras** » n'est pas du gras). */
function wrap(s: string, marker: string): string {
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s)!;
  return m[2] ? `${m[1]}${marker}${m[2]}${marker}${m[3]}` : s;
}

function inlineToMd(nodes: PMNode[] = [], breakAs = "\n"): string {
  // On regroupe les nœuds consécutifs qui partagent le même lien, puis le même gras, puis le même italique.
  let out = "";
  let i = 0;
  while (i < nodes.length) {
    const n = nodes[i];
    if (n.type === "hardBreak") {
      out += breakAs;
      i++;
      continue;
    }
    if (n.type !== "text" || !n.text) {
      i++;
      continue;
    }
    const href = linkOf(n);
    if (href) {
      const group: PMNode[] = [];
      while (i < nodes.length && nodes[i].type === "text" && linkOf(nodes[i]) === href) {
        group.push({ ...nodes[i], marks: nodes[i].marks?.filter((m) => m.type !== "link") });
        i++;
      }
      const label = inlineToMd(group, " ").trim();
      out += label ? `[${label}](${href})` : "";
      continue;
    }
    if (hasMark(n, "bold")) {
      const group: PMNode[] = [];
      while (i < nodes.length && nodes[i].type === "text" && hasMark(nodes[i], "bold") && !linkOf(nodes[i])) {
        group.push({ ...nodes[i], marks: nodes[i].marks?.filter((m) => m.type !== "bold") });
        i++;
      }
      out += wrap(inlineToMd(group, breakAs), "**");
      continue;
    }
    if (hasMark(n, "italic")) {
      const group: PMNode[] = [];
      while (
        i < nodes.length &&
        nodes[i].type === "text" &&
        hasMark(nodes[i], "italic") &&
        !hasMark(nodes[i], "bold") &&
        !linkOf(nodes[i])
      ) {
        group.push({ ...nodes[i], marks: nodes[i].marks?.filter((m) => m.type !== "italic") });
        i++;
      }
      out += wrap(inlineToMd(group, breakAs), "*");
      continue;
    }
    out += escapeText(n.text);
    i++;
  }
  return out;
}

/** Évite qu'une ligne de paragraphe soit relue comme un titre, une liste, une citation ou un encart. */
function protectLineStarts(s: string): string {
  return s
    .split("\n")
    .map((l) => (/^\s*(#{1,3}\s|>|[-*•]\s|\d+[.)]\s|-{3,}$|\[\[)/.test(l) ? `​${l}` : l))
    .join("\n");
}

function blockToMd(n: PMNode): string | null {
  switch (n.type) {
    case "heading": {
      const text = inlineToMd(n.content, " ").trim();
      if (!text) return null;
      return `${n.attrs?.level === 3 ? "###" : "##"} ${text}`;
    }
    case "paragraph": {
      const text = inlineToMd(n.content).trim();
      return text ? protectLineStarts(text) : null;
    }
    case "blockquote": {
      const text = (n.content ?? [])
        .map((c) => inlineToMd(c.content).trim())
        .filter(Boolean)
        .join("\n");
      return text ? text.split("\n").map((l) => `> ${l}`).join("\n") : null;
    }
    case "bulletList":
    case "orderedList": {
      const items = (n.content ?? [])
        .map((li) =>
          (li.content ?? [])
            .map((c) => (c.type === "paragraph" ? inlineToMd(c.content, " ").trim() : ""))
            .filter(Boolean)
            .join(" "),
        )
        .filter(Boolean);
      if (!items.length) return null;
      return items.map((t, i) => (n.type === "bulletList" ? `- ${t}` : `${i + 1}. ${t}`)).join("\n");
    }
    case "horizontalRule":
      return "---";
    case "cta":
      return n.attrs?.kind === "contact" ? "[[contact]]" : "[[rendez-vous]]";
    default:
      return null;
  }
}

export function docToMarkdown(doc: PMNode): string {
  return (doc.content ?? [])
    .map(blockToMd)
    .filter((b): b is string => !!b)
    .join("\n\n");
}
