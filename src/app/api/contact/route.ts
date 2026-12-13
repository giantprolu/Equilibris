import { neon } from '@neondatabase/serverless';
import { siteUrl } from '@/lib/booking/db';
import { renderEmail } from '@/lib/email-template';
import { sendMail, smtpConfigured } from '@/lib/mail';
import { CONSENT_VERSION, SUBJECTS, parseContact, type ContactInput } from '@/lib/contact';
import { clientIp, verifyTurnstile } from '@/lib/booking/http';
import { rateLimited } from '@/lib/booking/service';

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

  const ip = clientIp(request);
  if (!(await verifyTurnstile((body as Record<string, unknown>).turnstileToken, ip))) {
    return json(403, { error: 'La vérification anti-robot a échoué.' });
  }
  try {
    if (await rateLimited(ip, 'contact:')) {
      return json(429, { error: 'Trop de messages ont été envoyés depuis votre connexion : attendez une heure.' });
    }
  } catch (err) {
    // Compteur indisponible : on laisse passer plutôt que de perdre la demande d'un client.
    console.error('[contact] limite de débit indisponible', err);
  }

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
  if (!smtpConfigured()) {
    console.warn('[contact] SMTP non configuré : demande', id, 'enregistrée sans notification');
    return false;
  }
  const to = process.env.CONTACT_NOTIFY_TO || 'contact@equilibris-consulting.com';
  const subjectLabel = c.subject ? SUBJECTS[c.subject] : 'Sans sujet';
  await sendMail({
    to,
    replyTo: { name: c.name, address: c.email },
    subject: `Nouvelle demande de contact : ${c.name} (${subjectLabel})`,
    ...renderEmail({
      preheader: `${c.name} : ${c.message.slice(0, 90)}`,
      title: 'Nouvelle demande de contact',
      intro: [`Demande n°${id} reçue via le formulaire du site.`],
      details: [
        ['Nom', c.name],
        ['Email', c.email],
        ['Téléphone', c.phone ?? 'non renseigné'],
        ['Sujet', subjectLabel],
      ],
      quote: { label: 'Message', text: c.message },
      button: { label: 'Ouvrir le back-office', url: `${siteUrl()}/admin/demandes` },
      outro: ['Répondez directement à cet email pour écrire à la personne.'],
      footerNote: 'Email interne envoyé par le site.',
    }),
  });
  return true;
}
