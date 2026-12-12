import "server-only";
import { PDFDocument, StandardFonts, degrees, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import type { Seller } from "../settings";
import type { BillingDoc } from "./repo";
import { computeTotals, euros, formatQuantity } from "./totals";

/*
 * PDF des devis, factures et avoirs (A4). Mentions obligatoires reprises :
 * - vendeur : nom, mention EI, adresse, SIRET, n° TVA (si assujetti) ;
 * - client : nom, adresse, SIREN et n° TVA pour un professionnel (nouvelles mentions de la réforme) ;
 * - numéro unique, date d'émission, date ou période de la prestation, nature « prestations de services » ;
 * - détail HT, TVA par taux ou mention de franchise (art. 293 B du CGI), total TTC ;
 * - échéance, pénalités de retard et indemnité forfaitaire de 40 € (clients professionnels).
 */

const A4 = { w: 595.28, h: 841.89 };
const M = 48; // marge
const INK = rgb(0.22, 0.23, 0.28);
const MUTED = rgb(0.36, 0.38, 0.47);
const BRAND = rgb(0.34, 0.376, 0.337); // primary-700
const LINE = rgb(0.835, 0.847, 0.886);
const ROSE = rgb(0.976, 0.914, 0.882);

function frDate(iso: string | null): string {
  if (!iso) return "";
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

class Writer {
  page!: PDFPage;
  y = 0;
  pageNo = 0;
  constructor(
    private pdf: PDFDocument,
    public font: PDFFont,
    public bold: PDFFont,
    private footer: string[],
  ) {
    this.addPage();
  }

  addPage() {
    this.page = this.pdf.addPage([A4.w, A4.h]);
    this.pageNo++;
    this.y = A4.h - M;
  }

  /** Remplace les caractères absents des polices PDF standard. */
  clean(s: string, f: PDFFont = this.font): string {
    const set = new Set(f.getCharacterSet());
    return [...s.replace(/[   ]/g, " ").replace(/[‘’]/g, "'").replace(/[“”]/g, '"')]
      .map((ch) => (set.has(ch.codePointAt(0)!) ? ch : ch === "\t" ? " " : "?"))
      .join("");
  }

  wrap(text: string, width: number, size: number, f: PDFFont = this.font): string[] {
    const out: string[] = [];
    for (const para of this.clean(text, f).split(/\r?\n/)) {
      let line = "";
      for (const word of para.split(" ")) {
        const test = line ? `${line} ${word}` : word;
        if (f.widthOfTextAtSize(test, size) <= width) line = test;
        else {
          if (line) out.push(line);
          line = word;
          while (f.widthOfTextAtSize(line, size) > width && line.length > 1) {
            // mot plus long que la colonne
            let cut = line.length - 1;
            while (cut > 1 && f.widthOfTextAtSize(line.slice(0, cut), size) > width) cut--;
            out.push(line.slice(0, cut));
            line = line.slice(cut);
          }
        }
      }
      out.push(line);
    }
    return out;
  }

  text(s: string, x: number, y: number, size = 9.5, opts: { font?: PDFFont; color?: ReturnType<typeof rgb>; align?: "left" | "right" } = {}) {
    const f = opts.font ?? this.font;
    const t = this.clean(s, f);
    const dx = opts.align === "right" ? f.widthOfTextAtSize(t, size) : 0;
    this.page.drawText(t, { x: x - dx, y, size, font: f, color: opts.color ?? INK });
  }

  ensure(h: number) {
    if (this.y - h < M + 60) this.addPage();
  }

  drawFooters(total: number) {
    const pages = this.pdf.getPages();
    pages.forEach((p, i) => {
      let fy = M - 10 + (this.footer.length - 1) * 10;
      for (const l of this.footer) {
        const t = this.clean(l);
        const w = this.font.widthOfTextAtSize(t, 7.5);
        p.drawText(t, { x: (A4.w - w) / 2, y: fy, size: 7.5, font: this.font, color: MUTED });
        fy -= 10;
      }
      if (total > 1) {
        const t = `${i + 1} / ${total}`;
        p.drawText(t, { x: A4.w - M - this.font.widthOfTextAtSize(t, 7.5), y: M - 24, size: 7.5, font: this.font, color: MUTED });
      }
    });
  }
}

export async function renderPdf(doc: BillingDoc, seller: Seller): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const title = doc.kind === "devis" ? "Devis" : doc.kind === "avoir" ? "Avoir" : "Facture";
  pdf.setTitle(`${title} ${doc.number ?? "brouillon"}`);
  pdf.setAuthor(seller.tradeName || seller.legalName);
  pdf.setProducer("Equilibris back-office");
  pdf.setCreator("Equilibris back-office");
  pdf.setLanguage("fr-FR");

  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  const legal = [
    [`${seller.legalName}${seller.legalForm ? ` ${seller.legalForm}` : ""}`, seller.tradeName].filter(Boolean).join(" – "),
    seller.siret ? `SIRET ${seller.siret.replace(/(\d{3})(\d{3})(\d{3})(\d{5})/, "$1 $2 $3 $4")}` : "",
    seller.rcs,
    seller.vatMode === "assujetti" && seller.vatNumber ? `TVA ${seller.vatNumber}` : "",
  ].filter(Boolean);
  const footer = [legal.join(" · ")];
  if (seller.footerNote) footer.unshift(seller.footerNote);

  const w = new Writer(pdf, font, bold, footer);
  const right = A4.w - M;

  /* ---------- En-tête ---------- */
  w.text(seller.tradeName || seller.legalName, M, w.y - 14, 18, { font: bold, color: BRAND });
  let sy = w.y - 32;
  const sellerLines = [
    `${seller.legalName}${seller.legalForm ? ` ${seller.legalForm}` : ""}`,
    seller.addressLine1,
    seller.addressLine2,
    [seller.postalCode, seller.city].filter(Boolean).join(" "),
    seller.phone,
    seller.email,
  ].filter(Boolean);
  for (const l of sellerLines) {
    w.text(l, M, sy, 9, { color: MUTED });
    sy -= 12;
  }

  const isDraft = !doc.number;
  w.text(isDraft ? `${title} (brouillon)` : title, right, w.y - 14, 18, { font: bold, align: "right" });
  let ry = w.y - 32;
  const meta: [string, string][] = [];
  meta.push(["N°", doc.number ?? "attribué à l'émission"]);
  meta.push(["Date", doc.issue_date ? frDate(doc.issue_date) : "—"]);
  if (doc.kind === "devis" && doc.due_date) meta.push(["Valable jusqu'au", frDate(doc.due_date)]);
  if (doc.kind === "facture" && doc.due_date) meta.push(["Échéance", frDate(doc.due_date)]);
  if (doc.kind === "avoir" && doc.source_number) meta.push(["Sur facture", doc.source_number]);
  if (doc.kind === "facture" && doc.source_number) meta.push(["Devis", doc.source_number]);
  for (const [k, v] of meta) {
    w.text(`${k} : `, right - bold.widthOfTextAtSize(w.clean(v, bold), 9.5), ry, 9.5, { color: MUTED, align: "right" });
    w.text(v, right, ry, 9.5, { font: bold, align: "right" });
    ry -= 13;
  }

  w.y = Math.min(sy, ry) - 18;

  /* ---------- Client ---------- */
  const c = doc.client_snapshot;
  const boxX = A4.w / 2 + 10;
  const clientLines = [
    ...(c.company ? [c.company, `À l'attention de ${c.name}`] : [c.name]),
    ...c.address,
    ...(c.siren ? [`SIREN ${c.siren}`] : []),
    ...(c.vatNumber ? [`TVA ${c.vatNumber}`] : []),
  ];
  const boxH = 22 + clientLines.length * 12;
  w.page.drawRectangle({ x: boxX, y: w.y - boxH, width: right - boxX, height: boxH, color: rgb(0.984, 0.976, 0.965), borderColor: LINE, borderWidth: 0.6 });
  w.text(doc.kind === "devis" ? "Destinataire" : "Facturé à", boxX + 10, w.y - 13, 8, { color: MUTED });
  let cy = w.y - 26;
  clientLines.forEach((l, i) => {
    w.text(l, boxX + 10, cy, 9.5, { font: i === 0 ? bold : font });
    cy -= 12;
  });

  // Objet et période à gauche du bloc client
  let ly = w.y - 13;
  const leftW = boxX - M - 16;
  if (doc.subject) {
    w.text("Objet", M, ly, 8, { color: MUTED });
    ly -= 12;
    for (const l of w.wrap(doc.subject, leftW, 10, bold)) {
      w.text(l, M, ly, 10, { font: bold });
      ly -= 13;
    }
  }
  const period =
    doc.service_start && doc.service_end && doc.service_start !== doc.service_end
      ? `du ${frDate(doc.service_start)} au ${frDate(doc.service_end)}`
      : doc.service_start
        ? `le ${frDate(doc.service_start)}`
        : null;
  ly -= 4;
  w.text("Nature : prestations de services", M, ly, 9, { color: MUTED });
  ly -= 12;
  if (period) {
    w.text(`Prestation réalisée ${period}`, M, ly, 9, { color: MUTED });
    ly -= 12;
  }
  w.y = Math.min(w.y - boxH, ly) - 22;

  /* ---------- Lignes ---------- */
  const t = computeTotals(doc.lines, doc.vat_mode);
  const showVat = doc.vat_mode === "assujetti";
  const cols = showVat
    ? { label: M + 8, qty: 296, unit: 302, pu: 420, vat: 462, total: right - 8 }
    : { label: M + 8, qty: 326, unit: 332, pu: 466, vat: 0, total: right - 8 };
  const labelW = cols.qty - 30 - cols.label;

  const header = () => {
    w.page.drawRectangle({ x: M, y: w.y - 20, width: right - M, height: 20, color: ROSE });
    const hy = w.y - 13.5;
    w.text("Désignation", cols.label, hy, 8.5, { font: bold });
    w.text("Qté", cols.qty, hy, 8.5, { font: bold, align: "right" });
    w.text("Unité", cols.unit, hy, 8.5, { font: bold });
    w.text(showVat ? "PU HT" : "Prix unit.", cols.pu, hy, 8.5, { font: bold, align: "right" });
    if (showVat) w.text("TVA", cols.vat, hy, 8.5, { font: bold, align: "right" });
    w.text(showVat ? "Total HT" : "Total", cols.total, hy, 8.5, { font: bold, align: "right" });
    w.y -= 28;
  };
  header();

  for (const l of t.lines) {
    const labelLines = w.wrap(l.label, labelW, 9.5, bold);
    const detailLines = l.detail ? w.wrap(l.detail, labelW, 8.5) : [];
    const h = labelLines.length * 12 + detailLines.length * 11 + 8;
    if (w.y - h < M + 60) {
      w.addPage();
      header();
    }
    const top = w.y;
    labelLines.forEach((s, i) => w.text(s, cols.label, top - i * 12, 9.5, { font: bold }));
    detailLines.forEach((s, i) => w.text(s, cols.label, top - labelLines.length * 12 - i * 11, 8.5, { color: MUTED }));
    w.text(formatQuantity(l.quantity), cols.qty, top, 9.5, { align: "right" });
    w.text(l.unit, cols.unit, top, 9.5);
    w.text(euros(l.unitPriceCents), cols.pu, top, 9.5, { align: "right" });
    if (showVat) w.text(`${formatQuantity(l.vatRate)} %`, cols.vat, top, 9.5, { align: "right" });
    w.text(euros(l.totalCents), cols.total, top, 9.5, { align: "right" });
    w.y -= h;
    w.page.drawLine({ start: { x: M, y: w.y + 4 }, end: { x: right, y: w.y + 4 }, thickness: 0.5, color: LINE });
    w.y -= 6;
  }

  /* ---------- Totaux ---------- */
  const totalRows: [string, string, boolean][] = [];
  if (showVat) {
    totalRows.push(["Total HT", euros(t.htCents), false]);
    for (const v of t.vat) totalRows.push([`TVA ${formatQuantity(v.rate)} % sur ${euros(v.baseCents)}`, euros(v.vatCents), false]);
    totalRows.push([doc.kind === "avoir" ? "Total TTC à déduire" : "Total TTC", euros(t.ttcCents), true]);
  } else {
    totalRows.push([doc.kind === "avoir" ? "Total à déduire" : doc.kind === "devis" ? "Total" : "Total à payer", euros(t.ttcCents), true]);
  }
  w.ensure(totalRows.length * 16 + 20);
  w.y -= 6;
  for (const [k, v, strong] of totalRows) {
    if (strong) w.page.drawRectangle({ x: 330, y: w.y - 6, width: right - 330, height: 20, color: rgb(0.914, 0.929, 0.91) });
    w.text(k, 340, w.y, strong ? 10.5 : 9.5, { font: strong ? bold : font });
    w.text(v, right - 8, w.y, strong ? 10.5 : 9.5, { font: strong ? bold : font, align: "right" });
    w.y -= strong ? 24 : 15;
  }
  if (!showVat) {
    w.text("TVA non applicable, art. 293 B du CGI", right - 8, w.y, 8.5, { color: MUTED, align: "right" });
    w.y -= 14;
  }

  /* ---------- Conditions et mentions ---------- */
  const mentions: string[] = [];
  if (doc.notes) mentions.push(doc.notes);
  if (doc.kind === "facture") {
    mentions.push(
      doc.due_date
        ? `Paiement à réception, au plus tard le ${frDate(doc.due_date)}.${doc.status === "paye" && doc.paid_at ? ` Facture acquittée le ${frDate(doc.paid_at)}.` : ""}`
        : `Paiement à ${doc.term_days} jours à compter de la date d'émission.`,
    );
    if (seller.iban) mentions.push(`Règlement par virement : IBAN ${seller.iban.replace(/(.{4})/g, "$1 ").trim()}${seller.bic ? ` · BIC ${seller.bic}` : ""}`);
    mentions.push("Pas d'escompte pour paiement anticipé.");
    if (c.isBusiness) {
      mentions.push(
        "En cas de retard de paiement : pénalités au taux de trois fois le taux d'intérêt légal, exigibles dès le lendemain de l'échéance, " +
          "et indemnité forfaitaire pour frais de recouvrement de 40 € (art. L441-10 et D441-5 du Code de commerce).",
      );
    } else {
      mentions.push("En cas de retard de paiement, des pénalités au taux d'intérêt légal pourront être appliquées.");
    }
  }
  if (doc.kind === "devis") {
    if (doc.due_date) mentions.push(`Devis valable jusqu'au ${frDate(doc.due_date)}.`);
    mentions.push("Devis gratuit. Pour l'accepter, merci de le retourner daté et signé avec la mention « Bon pour accord ».");
  }
  if (doc.kind === "avoir" && doc.source_number) mentions.push(`Avoir émis en annulation totale ou partielle de la facture ${doc.source_number}.`);

  w.y -= 8;
  for (const m of mentions) {
    const lines = w.wrap(m, right - M, 8.5);
    w.ensure(lines.length * 11 + 4);
    for (const l of lines) {
      w.text(l, M, w.y, 8.5, { color: MUTED });
      w.y -= 11;
    }
    w.y -= 4;
  }

  if (doc.kind === "devis") {
    w.ensure(90);
    w.y -= 12;
    const bx = 330;
    w.page.drawRectangle({ x: bx, y: w.y - 70, width: right - bx, height: 70, borderColor: LINE, borderWidth: 0.8 });
    w.text("Bon pour accord – date et signature", bx + 10, w.y - 14, 8.5, { color: MUTED });
    w.y -= 80;
  }

  if (isDraft) {
    for (const p of pdf.getPages()) {
      p.drawText("BROUILLON", { x: 120, y: 380, size: 90, font: bold, color: rgb(0.9, 0.9, 0.9), opacity: 0.5, rotate: degrees(35) });
    }
  }

  w.drawFooters(pdf.getPageCount());
  return pdf.save();
}
