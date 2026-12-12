import nodemailer from "nodemailer";

export function smtpConfigured(): boolean {
  const { SMTP_HOST, SMTP_USER, SMTP_PASS } = process.env;
  return !!(SMTP_HOST && SMTP_USER && SMTP_PASS);
}

export function ownerEmail(): string {
  return process.env.BOOKING_NOTIFY_TO || process.env.CONTACT_NOTIFY_TO || "contact@equilibris-consulting.com";
}

export type Mail = {
  to: string;
  subject: string;
  text: string;
  /** Version mise en page (voir renderEmail) ; le texte reste envoyé pour les messageries sans HTML. */
  html?: string;
  replyTo?: string | { name: string; address: string };
  ics?: { filename: string; content: string; method: "PUBLISH" | "CANCEL" };
};

/** Envoi via le SMTP configuré dans l'environnement (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM). */
export async function sendMail(m: Mail): Promise<void> {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM } = process.env;
  if (!smtpConfigured()) throw new Error("SMTP non configuré");
  const port = Number(SMTP_PORT || 465);
  const transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
  await transporter.sendMail({
    from: SMTP_FROM || SMTP_USER,
    to: m.to,
    replyTo: m.replyTo,
    subject: m.subject,
    text: m.text,
    html: m.html,
    icalEvent: m.ics ? { filename: m.ics.filename, method: m.ics.method, content: m.ics.content } : undefined,
  });
}
