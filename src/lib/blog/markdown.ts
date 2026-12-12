/*
 * Markdown simplifié des articles. Analyse maison, volontairement réduite à ce dont un article a
 * besoin : rien n'est jamais injecté comme HTML, le rendu passe par des éléments React (voir Prose).
 *
 *   ## Intertitre            ### Sous-titre
 *   - puce / * puce          1. liste numérotée
 *   > citation               ---  (séparateur)
 *   **gras**  *italique*  [lien](https://… ou /page)
 *   [[rendez-vous]] ou [[contact]] seuls sur une ligne : encart d'appel à l'action
 */

export type Inline =
  | { t: "text"; v: string }
  | { t: "strong"; c: Inline[] }
  | { t: "em"; c: Inline[] }
  | { t: "link"; href: string; c: Inline[] }
  | { t: "br" };

export type Block =
  | { t: "h2" | "h3"; id: string; text: string; c: Inline[] }
  | { t: "p"; c: Inline[] }
  | { t: "quote"; c: Inline[] }
  | { t: "ul" | "ol"; items: Inline[][] }
  | { t: "hr" }
  | { t: "cta"; kind: "rendez-vous" | "contact" };

/** « Être à l'écoute ! » → « etre-a-l-ecoute » */
export function slugify(s: string, max = 90): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/œ/gi, "oe")
    .replace(/æ/gi, "ae")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, max)
    .replace(/-+$/, "");
}

/** Espace insécable avant « : ; ! ? » et à l'intérieur des guillemets français, comme à l'imprimerie. */
export function frenchSpacing(s: string): string {
  return s.replace(/ ([:;!?»])/g, "\u00a0$1").replace(/« /g, "«\u00a0");
}

export function safeHref(href: string): string | null {
  const h = href.trim();
  if (/^\/(?!\/)/.test(h) || h.startsWith("#")) return h;
  if (/^(https?:\/\/|mailto:|tel:)/i.test(h) && !/\s/.test(h)) return h;
  return null;
}

export function parseInline(src: string): Inline[] {
  const out: Inline[] = [];
  let text = "";
  const flush = () => {
    if (text) out.push({ t: "text", v: frenchSpacing(text) });
    text = "";
  };
  let i = 0;
  while (i < src.length) {
    const rest = src.slice(i);
    if (rest.startsWith("\n")) {
      flush();
      out.push({ t: "br" });
      i += 1;
      continue;
    }
    if (rest.startsWith("\\") && rest.length > 1 && "*_[]\\".includes(rest[1])) {
      text += rest[1];
      i += 2;
      continue;
    }
    let m = /^\*\*(?=\S)([\s\S]*?\S)\*\*/.exec(rest);
    if (m) {
      flush();
      out.push({ t: "strong", c: parseInline(m[1]) });
      i += m[0].length;
      continue;
    }
    m = /^([*_])(?=\S)([\s\S]*?\S)\1(?![A-Za-z0-9À-ÿ])/.exec(rest);
    if (m && (m[1] === "*" || !/[A-Za-z0-9À-ÿ]$/.test(text))) {
      flush();
      out.push({ t: "em", c: parseInline(m[2]) });
      i += m[0].length;
      continue;
    }
    m = /^\[([^\]\n]+)\]\(([^()\s]+)\)/.exec(rest);
    if (m) {
      const href = safeHref(m[2]);
      flush();
      if (href) out.push({ t: "link", href, c: parseInline(m[1]) });
      else out.push(...parseInline(m[1]));
      i += m[0].length;
      continue;
    }
    text += src[i];
    i += 1;
  }
  flush();
  return out;
}

export function inlineText(c: Inline[]): string {
  return c
    .map((n) => (n.t === "text" ? n.v : n.t === "br" ? " " : "c" in n ? inlineText(n.c) : ""))
    .join("");
}

const UL = /^\s*[-*•]\s+/;
const OL = /^\s*\d+[.)]\s+/;

export function parseMarkdown(src: string): Block[] {
  const lines = src.replace(/\r\n?/g, "\n").split("\n");
  const blocks: Block[] = [];
  const ids = new Map<string, number>();
  const uniqueId = (text: string) => {
    const base = slugify(text, 60) || "section";
    const n = (ids.get(base) ?? 0) + 1;
    ids.set(base, n);
    return n === 1 ? base : `${base}-${n}`;
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed) {
      i++;
      continue;
    }

    const h = /^(#{1,3})\s+(.+?)\s*#*$/.exec(trimmed);
    if (h) {
      const c = parseInline(h[2]);
      const text = inlineText(c);
      blocks.push({ t: h[1].length === 3 ? "h3" : "h2", id: uniqueId(text), text, c });
      i++;
      continue;
    }
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ t: "hr" });
      i++;
      continue;
    }
    const cta = /^\[\[\s*(rendez-vous|rdv|contact)\s*\]\]$/i.exec(trimmed);
    if (cta) {
      blocks.push({ t: "cta", kind: cta[1].toLowerCase() === "contact" ? "contact" : "rendez-vous" });
      i++;
      continue;
    }
    if (trimmed.startsWith(">")) {
      const buf: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        buf.push(lines[i].trim().replace(/^>\s?/, ""));
        i++;
      }
      blocks.push({ t: "quote", c: parseInline(buf.join("\n").trim()) });
      continue;
    }
    if (UL.test(line) || OL.test(line)) {
      const ordered = OL.test(line);
      const marker = ordered ? OL : UL;
      const items: string[] = [];
      while (i < lines.length && lines[i].trim()) {
        if (marker.test(lines[i])) items.push(lines[i].replace(marker, ""));
        else if (items.length) items[items.length - 1] += " " + lines[i].trim();
        i++;
      }
      blocks.push({ t: ordered ? "ol" : "ul", items: items.map((it) => parseInline(it.trim())) });
      continue;
    }

    const buf: string[] = [];
    while (i < lines.length) {
      const l = lines[i];
      const tl = l.trim();
      if (!tl || /^#{1,3}\s/.test(tl) || tl.startsWith(">") || UL.test(l) || OL.test(l) || /^\[\[.+\]\]$/.test(tl)) break;
      buf.push(tl);
      i++;
    }
    blocks.push({ t: "p", c: parseInline(buf.join("\n")) });
  }
  return blocks;
}

/** Texte brut (temps de lecture, aperçus). */
export function plainText(src: string): string {
  return parseMarkdown(src)
    .map((b) =>
      b.t === "ul" || b.t === "ol" ? b.items.map(inlineText).join(" ") : "c" in b ? inlineText(b.c) : "",
    )
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Minutes de lecture, à 220 mots par minute, au moins 1. */
export function readingMinutes(src: string): number {
  const words = plainText(src).split(" ").filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}
