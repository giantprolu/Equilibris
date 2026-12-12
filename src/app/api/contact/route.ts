import { neon } from '@neondatabase/serverless';
import nodemailer from 'nodemailer';
import { CONSENT_VERSION, SUBJECTS, parseContact, type ContactInput } from '@/lib/contact';

// Route Next.js (runtime Node). Région des fonctions fixée dans vercel.json (cdg1).

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });

export async function POST(request: Request): Promise<Response> {
  if (!process.env.DATABASE_URL) {
    console.error('[contact] DATABASE_URL manquant');
    return json(500, { error: 'Service momentanément indisponible.' });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json(400, { error: 'Requête invalide.' });
  }

  // Pot de miel anti-spam : champ caché que seuls les robots remplissent.
  // On répond "ok" sans rien enregistrer.
  if (typeof (body as Record<string, unknown>)?.website === 'string' && (body as Record<string, string>).website !== '') {
    return json(200, { ok: true });
  }

  const parsed = parseContact(body);
  if (!parsed.ok) return json(422, { errors: parsed.errors });
  const c = parsed.data;

  const sql = neon(process.env.DATABASE_URL);
  let id: number;
  try {
    const rows = await sql`
      INSERT INTO contact_requests (name, email, phone, subject, message, consent_at, consent_version)
      VALUES (${c.name}, ${c.email}, ${c.phone}, ${c.subject}, ${c.message}, now(), ${CONSENT_VERSION})
      RETURNING id`;
    id = Number(rows[0].id);
  } catch (err) {
    console.error('[contact] insertion échouée', err);
    return json(500, { error: "Votre message n'a pas pu être enregistré. Merci de réessayer ou d'écrire directement par email." });
  }

  // La demande est enregistrée : un échec de notification ne doit pas faire échouer l'envoi.
  try {
    if (await notify(id, c)) {
      await sql`UPDATE contact_requests SET notified_at = now() WHERE id = ${id}`;
    }
  } catch (err) {
    console.error('[contact] notification échouée pour la demande', id, err);
  }

  return json(201, { ok: true });
}

async function notify(id: number, c: ContactInput): Promise<boolean> {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
    console.warn('[contact] SMTP non configuré : demande', id, 'enregistrée sans notification');
    return false;
  }
  const to = process.env.CONTACT_NOTIFY_TO || 'contact@equilibris-consulting.com';
  const port = Number(SMTP_PORT || 465);
  const transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });

  const subjectLabel = c.subject ? SUBJECTS[c.subject] : 'Sans sujet';
  await transporter.sendMail({
    from: SMTP_FROM || SMTP_USER,
    to,
    replyTo: { name: c.name, address: c.email },
    subject: `Nouvelle demande de contact : ${c.name} (${subjectLabel})`,
    text: [
      `Demande n°${id} reçue via le site.`,
      '',
      `Nom : ${c.name}`,
      `Email : ${c.email}`,
      `Téléphone : ${c.phone ?? 'non renseigné'}`,
      `Sujet : ${subjectLabel}`,
      '',
      'Message :',
      c.message,
      '',
      'Répondez directement à cet email pour écrire à la personne.',
    ].join('\n'),
  });
  return true;
}
