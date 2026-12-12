import { site } from "@/content/site";

/**
 * Mise en page commune des emails : HTML en tableaux et styles en ligne (seule forme que Gmail,
 * Outlook et Apple Mail affichent de façon fiable), plus une version texte équivalente.
 * Couleurs reprises de src/app/globals.css. Pas d'image : le nom du cabinet sert de logo,
 * pour que l'email reste lisible quand les images sont bloquées.
 */

const C = {
  canvas: "#fbf9f6",
  surface: "#ffffff",
  ink: "#383b47",
  muted: "#5c6279",
  line: "#d5d8e2",
  brand: "#576056",
  brandSoft: "#e9ede8",
  accent: "#eec1ac",
};
const SERIF = "'EB Garamond', Garamond, Georgia, 'Times New Roman', serif";
const SANS = "Lato, 'Helvetica Neue', Helvetica, Arial, sans-serif";

export type EmailContent = {
  /** Texte d'aperçu affiché par la messagerie à côté du sujet. */
  preheader: string;
  title: string;
  /** Paragraphes d'introduction. */
  intro: string[];
  /** Tableau récapitulatif (libellé → valeur). Une valeur vide est omise. */
  details?: [string, string | null | undefined][];
  /** Bloc de texte libre mis en avant (ex. message du visiteur). */
  quote?: { label: string; text: string };
  button?: { label: string; url: string };
  /** Paragraphes après le bouton. */
  outro?: string[];
  /** Phrase terminée par un lien discret (ex. annulation), sans afficher l'adresse brute. */
  link?: { text: string; label: string; url: string };
  /** Signature de Vanessa (emails aux clients) ou mention interne (emails au cabinet). */
  signature?: boolean;
  footerNote?: string;
};

export function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Échappe puis rend cliquables les adresses http(s) et conserve les retours à la ligne. */
function rich(s: string): string {
  return esc(s)
    .replace(/https?:\/\/[^\s<]+/g, (u) => `<a href="${u}" style="color:${C.brand};text-decoration:underline;word-break:break-all">${u}</a>`)
    .replace(/\n/g, "<br>");
}

function p(text: string): string {
  return `<p style="margin:0 0 16px;font-family:${SANS};font-size:16px;line-height:1.6;color:${C.ink}">${rich(text)}</p>`;
}

export function renderEmail(c: EmailContent): { html: string; text: string } {
  const details = (c.details ?? []).filter(([, v]) => v != null && v !== "") as [string, string][];

  const detailsHtml = details.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 24px;border-collapse:collapse;background:${C.brandSoft};border-radius:8px">
        ${details
          .map(
            ([k, v], i) => `<tr>
            <td style="padding:${i ? 8 : 16}px 16px ${i === details.length - 1 ? 16 : 8}px 16px;font-family:${SANS};font-size:14px;color:${C.muted};white-space:nowrap;vertical-align:top;width:1%">${esc(k)}</td>
            <td style="padding:${i ? 8 : 16}px 16px ${i === details.length - 1 ? 16 : 8}px 0;font-family:${SANS};font-size:15px;color:${C.ink};font-weight:bold;word-break:break-word">${rich(v)}</td>
          </tr>`,
          )
          .join("")}
      </table>`
    : "";

  const quoteHtml = c.quote
    ? `<p style="margin:0 0 6px;font-family:${SANS};font-size:14px;color:${C.muted}">${esc(c.quote.label)}</p>
       <div style="margin:0 0 24px;padding:12px 16px;border-left:3px solid ${C.accent};font-family:${SANS};font-size:15px;line-height:1.6;color:${C.ink};word-break:break-word">${rich(c.quote.text)}</div>`
    : "";

  const buttonHtml = c.button
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 24px"><tr>
        <td style="border-radius:999px;background:${C.brand}">
          <a href="${esc(c.button.url)}" style="display:inline-block;padding:12px 28px;font-family:${SANS};font-size:15px;font-weight:bold;color:#ffffff;text-decoration:none;border-radius:999px">${esc(c.button.label)}</a>
        </td></tr></table>`
    : "";

  const signatureHtml = c.signature
    ? `<p style="margin:24px 0 0;font-family:${SERIF};font-size:18px;color:${C.ink}">${esc(site.founder)}</p>
       <p style="margin:2px 0 0;font-family:${SANS};font-size:14px;color:${C.muted}">${esc(site.name)} · ${esc(site.phone.display)}</p>`
    : "";

  const html = `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><title>${esc(c.title)}</title></head>
<body style="margin:0;padding:0;background:${C.canvas}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(c.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.canvas}"><tr><td align="center" style="padding:32px 16px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px">
    <tr><td style="padding:0 8px 20px;font-family:${SERIF};font-size:24px;color:${C.brand};letter-spacing:.5px">${esc(site.name)}</td></tr>
    <tr><td style="background:${C.surface};border:1px solid ${C.line};border-top:4px solid ${C.accent};border-radius:12px;padding:32px 28px">
      <h1 style="margin:0 0 20px;font-family:${SERIF};font-size:28px;line-height:1.25;font-weight:normal;color:${C.ink}">${esc(c.title)}</h1>
      ${c.intro.map(p).join("")}
      ${detailsHtml}
      ${quoteHtml}
      ${buttonHtml}
      ${(c.outro ?? []).map(p).join("")}
      ${c.link ? `<p style="margin:0 0 16px;font-family:${SANS};font-size:16px;line-height:1.6;color:${C.ink}">${esc(c.link.text)} <a href="${esc(c.link.url)}" style="color:${C.brand};font-weight:bold;text-decoration:underline">${esc(c.link.label)}</a></p>` : ""}
      ${signatureHtml}
    </td></tr>
    <tr><td style="padding:20px 8px 0;font-family:${SANS};font-size:12px;line-height:1.5;color:${C.muted};text-align:center">
      ${c.footerNote ? `${esc(c.footerNote)}<br>` : ""}${esc(site.name)} · ${esc(site.email)} · ${esc(site.phone.display)}
    </td></tr>
  </table>
</td></tr></table>
</body></html>`;

  const text = [
    c.title,
    "",
    ...c.intro.flatMap((x) => [x, ""]),
    ...details.map(([k, v]) => `${k} : ${v}`),
    ...(details.length ? [""] : []),
    ...(c.quote ? [`${c.quote.label} :`, c.quote.text, ""] : []),
    ...(c.button ? [`${c.button.label} : ${c.button.url}`, ""] : []),
    ...(c.outro ?? []).flatMap((x) => [x, ""]),
    ...(c.link ? [`${c.link.text} ${c.link.label} : ${c.link.url}`, ""] : []),
    ...(c.signature ? ["—", site.founder, site.name, site.phone.display] : []),
    ...(c.footerNote ? ["", c.footerNote] : []),
  ]
    .join("\n")
    .trimEnd();

  return { html, text };
}
