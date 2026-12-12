import { bookingConfig, getType, MODE_LABELS } from "@/content/booking";
import { site } from "@/content/site";
import { buildEvent } from "@/lib/caldav/ics";
import { deleteEvent, icloudConfigured, ICloudError, putEvent } from "@/lib/caldav/icloud";
import { renderEmail } from "@/lib/email-template";
import { ownerEmail, sendMail, smtpConfigured } from "@/lib/mail";
import { cancelToken, db, siteUrl, type AppointmentRow } from "./db";

/**
 * File d'envoi : chaque tâche est rejouée jusqu'à réussite, avec un délai croissant.
 * Déclenchée juste après une réservation (after()) et rattrapée par la tâche planifiée.
 */

const BACKOFF_MIN = [1, 5, 15, 60];

type Job = { id: number; kind: string; appointment_id: string; attempts: number };

export function formatWhen(d: Date | number | string): string {
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: bookingConfig.timeZone,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(d));
}

function firstNameInitial(name: string): string {
  const [first, ...rest] = name.trim().split(/\s+/);
  const last = rest.at(-1);
  return last ? `${first} ${last[0].toUpperCase()}.` : first;
}

function whereText(a: AppointmentRow): string {
  if (a.mode === "cabinet") return bookingConfig.cabinetAddress;
  if (a.mode === "visio") return `En visio : ${a.video_url}`;
  return "Par téléphone : Vanessa Lefebvre vous appelle à l'heure du rendez-vous.";
}

function eventFor(a: AppointmentRow, audience: "icloud" | "client") {
  const type = getType(a.type_key);
  const label = type?.label ?? a.type_key;
  const start = new Date(a.starts_at).getTime();
  const end = new Date(a.ends_at).getTime();
  const cancelled = a.status === "cancelled";
  if (audience === "icloud") {
    // Rien de sensible chez Apple : ni email, ni téléphone, ni motif.
    return buildEvent({
      uid: `${a.id}@equilibris-consulting`,
      start,
      end,
      summary: `${label} – ${firstNameInitial(a.name)} (${MODE_LABELS[a.mode].toLowerCase()})`,
      location: a.mode === "visio" ? a.video_url : a.mode === "cabinet" ? bookingConfig.cabinetAddress : "Appel téléphonique (numéro dans l'email du RDV)",
      url: a.mode === "visio" ? a.video_url : null,
      alarmMinutes: bookingConfig.alarmMinutes,
      cancelled,
    });
  }
  return buildEvent({
    uid: `${a.id}@equilibris-consulting`,
    start,
    end,
    summary: `${label} avec ${site.founder} (${site.name})`,
    location: a.mode === "visio" ? a.video_url : a.mode === "cabinet" ? bookingConfig.cabinetAddress : "Rendez-vous téléphonique",
    url: a.mode === "visio" ? a.video_url : null,
    sequence: cancelled ? 1 : 0,
    cancelled,
    method: "PUBLISH",
  });
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

async function handle(kind: string, a: AppointmentRow): Promise<void> {
  const sql = db();
  const type = getType(a.type_key);
  const label = type?.label ?? a.type_key;
  const when = formatWhen(a.starts_at);
  const cancelUrl = `${siteUrl()}/rendez-vous/annuler?t=${cancelToken(a.id)}`;
  const ics = { filename: "rendez-vous.ics", content: eventFor(a, "client"), method: "PUBLISH" as const };

  switch (kind) {
    case "icloud_sync": {
      if (!icloudConfigured()) {
        await sql`UPDATE appointments SET sync_state = 'disabled' WHERE id = ${a.id}`;
        return;
      }
      if (a.status === "cancelled") {
        if (a.caldav_href) await deleteEvent({ href: a.caldav_href, etag: a.caldav_etag });
        await sql`UPDATE appointments SET caldav_href = NULL, caldav_etag = NULL, sync_state = 'synced' WHERE id = ${a.id}`;
      } else {
        const r = await putEvent({ filename: `${a.id}.ics`, ics: eventFor(a, "icloud"), href: a.caldav_href, etag: a.caldav_etag });
        await sql`UPDATE appointments SET caldav_href = ${r.href}, caldav_etag = ${r.etag}, sync_state = 'synced' WHERE id = ${a.id}`;
      }
      return;
    }
    case "email_client_confirmed":
      return sendMail({
        to: a.email,
        replyTo: site.email,
        subject: `Rendez-vous confirmé : ${when}`,
        ics,
        ...renderEmail({
          preheader: `${label}, ${when}`,
          title: "Votre rendez-vous est confirmé",
          intro: [`Bonjour ${a.name},`, `Votre rendez-vous « ${label} » est bien enregistré. Au plaisir d'échanger avec vous.`],
          details: [
            ["Date", capitalize(when)],
            ["Durée", type ? `${type.durationMin} min` : null],
            ["Format", MODE_LABELS[a.mode]],
            ["Lieu", a.mode === "visio" ? null : whereText(a)],
          ],
          button: a.mode === "visio" && a.video_url ? { label: "Rejoindre la visio", url: a.video_url } : undefined,
          outro: [
            "Le fichier joint vous permet d'ajouter ce rendez-vous à votre agenda.",
            `Un empêchement ? Vous pouvez annuler en ligne jusqu'à ${bookingConfig.cancelCutoffHours} h avant le rendez-vous. Au-delà, merci de me prévenir par téléphone au ${site.phone.display}.`,
          ],
          link: { text: "Pour annuler :", label: "annuler mon rendez-vous", url: cancelUrl },
          signature: true,
        }),
      });
    case "email_client_reminder":
      return sendMail({
        to: a.email,
        replyTo: site.email,
        subject: `Rappel : rendez-vous demain, ${when}`,
        ics,
        ...renderEmail({
          preheader: `Rappel : ${label}, ${when}`,
          title: "À demain !",
          intro: [`Bonjour ${a.name},`, `Petit rappel de votre rendez-vous « ${label} ».`],
          details: [
            ["Date", capitalize(when)],
            ["Format", MODE_LABELS[a.mode]],
            ["Lieu", a.mode === "visio" ? null : whereText(a)],
          ],
          button: a.mode === "visio" && a.video_url ? { label: "Rejoindre la visio", url: a.video_url } : undefined,
          outro: [`Un empêchement ? Prévenez-moi au ${site.phone.display}.`],
          signature: true,
        }),
      });
    case "email_client_cancelled": {
      const byCabinet = a.cancelled_by === "cabinet";
      return sendMail({
        to: a.email,
        replyTo: site.email,
        subject: `Rendez-vous annulé : ${when}`,
        ics,
        ...renderEmail({
          preheader: `${label}, ${when}`,
          title: "Rendez-vous annulé",
          intro: [
            `Bonjour ${a.name},`,
            byCabinet
              ? `Je suis au regret de devoir annuler notre rendez-vous « ${label} » du ${when}. Je vous prie de m'en excuser.`
              : `Votre rendez-vous « ${label} » du ${when} est bien annulé.`,
          ],
          button: { label: byCabinet ? "Choisir un autre créneau" : "Reprendre rendez-vous", url: `${siteUrl()}/rendez-vous` },
          outro: byCabinet ? [`Vous pouvez aussi me joindre au ${site.phone.display}.`] : [],
          signature: true,
        }),
      });
    }
    case "email_owner_new":
    case "email_owner_cancelled": {
      const isNew = kind === "email_owner_new";
      return sendMail({
        to: ownerEmail(),
        replyTo: a.email,
        subject: `${isNew ? "Nouveau RDV" : "RDV annulé par le client"} : ${label}, ${when} – ${a.name}`,
        ...renderEmail({
          preheader: `${a.name}, ${when}`,
          title: isNew ? "Nouveau rendez-vous" : "Rendez-vous annulé par le client",
          intro: [isNew ? "Un rendez-vous vient d'être réservé sur le site." : "Le client a annulé ce rendez-vous depuis le lien de son email."],
          details: [
            ["Type", label],
            ["Date", capitalize(when)],
            ["Format", MODE_LABELS[a.mode]],
            ["Visio", a.video_url],
            ["Nom", a.name],
            ["Email", a.email],
            ["Téléphone", a.phone ?? "non renseigné"],
          ],
          quote: a.message ? { label: "Message", text: a.message } : undefined,
          button: { label: "Voir dans le back-office", url: `${siteUrl()}/admin/rendez-vous` },
          outro: ["Répondez à cet email pour écrire directement au client."],
          footerNote: "Email interne envoyé par le site.",
        }),
      });
    }
    default:
      throw new Error(`Tâche inconnue : ${kind}`);
  }
}

export async function processOutbox(limit = 20): Promise<{ done: number; failed: number }> {
  const sql = db();
  const jobs = (await sql`
    UPDATE booking_outbox SET locked_until = now() + interval '2 minutes'
    WHERE id IN (
      SELECT id FROM booking_outbox
      WHERE done_at IS NULL AND next_attempt_at <= now() AND (locked_until IS NULL OR locked_until < now())
      ORDER BY id LIMIT ${limit} FOR UPDATE SKIP LOCKED)
    RETURNING id, kind, appointment_id, attempts`) as Job[];

  let done = 0;
  let failed = 0;
  for (const job of jobs.sort((x, y) => x.id - y.id)) {
    try {
      const [a] = (await sql`SELECT * FROM appointments WHERE id = ${job.appointment_id}`) as AppointmentRow[];
      if (!a) {
        await sql`UPDATE booking_outbox SET done_at = now(), last_error = 'RDV supprimé' WHERE id = ${job.id}`;
        continue;
      }
      const isEmail = job.kind.startsWith("email_");
      // Pas de SMTP (domaine pas encore en place) : on garde l'email en attente sans compter d'échec,
      // sauf s'il n'a plus de sens (RDV passé).
      if (isEmail && !smtpConfigured() && a.status !== "cancelled") {
        const past = new Date(a.ends_at).getTime() < Date.now();
        await sql`
          UPDATE booking_outbox SET locked_until = NULL, last_error = 'SMTP non configuré',
            next_attempt_at = now() + interval '1 hour', done_at = ${past ? new Date().toISOString() : null}
          WHERE id = ${job.id}`;
        continue;
      }
      // Un email de confirmation ou de rappel n'a plus lieu d'être si le RDV a été annulé entre-temps.
      const obsolete = a.status === "cancelled" && ["email_client_confirmed", "email_owner_new", "email_client_reminder"].includes(job.kind);
      if (!obsolete) await handle(job.kind, a);
      await sql`UPDATE booking_outbox SET done_at = now(), locked_until = NULL, last_error = NULL WHERE id = ${job.id}`;
      done++;
    } catch (err) {
      failed++;
      const msg = err instanceof Error ? err.message : String(err);
      console.error("[outbox]", job.kind, job.id, msg);
      const wait = BACKOFF_MIN[Math.min(job.attempts, BACKOFF_MIN.length - 1)];
      if (job.kind === "icloud_sync") {
        const unauthorized = err instanceof ICloudError && err.status === 401;
        await sql`UPDATE appointments SET sync_state = 'error' WHERE id = ${job.appointment_id}`;
        if (unauthorized) console.error("[outbox] mot de passe d'application iCloud refusé : à reconnecter");
      }
      await sql`
        UPDATE booking_outbox SET attempts = attempts + 1, last_error = ${msg.slice(0, 500)}, locked_until = NULL,
          next_attempt_at = now() + make_interval(mins => ${wait})
        WHERE id = ${job.id}`;
    }
  }
  return { done, failed };
}
