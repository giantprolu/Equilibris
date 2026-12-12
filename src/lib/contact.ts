// Validation partagée entre l'API et (si besoin) le front.
export const CONSENT_VERSION = '2026-12-v1';

export const SUBJECTS = {
  coaching: 'Coaching individuel',
  team: "Accompagnement d'équipe",
  legal: 'Conseil en droit social',
  training: 'Formation',
  other: 'Autre',
} as const;

export type ContactInput = {
  name: string;
  email: string;
  phone: string | null;
  subject: keyof typeof SUBJECTS | null;
  message: string;
};

const LIMITS = { name: 120, email: 254, phone: 30, message: 5000 };

function str(v: unknown): string {
  return typeof v === 'string' ? v.trim() : '';
}

export function parseContact(body: unknown):
  | { ok: true; data: ContactInput }
  | { ok: false; errors: Record<string, string> } {
  const b = (body ?? {}) as Record<string, unknown>;
  const errors: Record<string, string> = {};

  const name = str(b.name);
  const email = str(b.email).toLowerCase();
  const phone = str(b.phone);
  const subject = str(b.subject);
  const message = str(b.message);

  if (!name) errors.name = 'Le nom est requis';
  else if (name.length > LIMITS.name) errors.name = 'Le nom est trop long';

  if (!email) errors.email = "L'email est requis";
  else if (email.length > LIMITS.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    errors.email = "L'email est invalide";

  if (phone && (phone.length > LIMITS.phone || !/^[+0-9 ().-]+$/.test(phone)))
    errors.phone = 'Le téléphone est invalide';

  if (subject && !(subject in SUBJECTS)) errors.subject = 'Sujet inconnu';

  if (!message) errors.message = 'Le message est requis';
  else if (message.length > LIMITS.message) errors.message = 'Le message est trop long (5000 caractères max.)';

  if (b.consent !== true) errors.consent = 'Votre accord est nécessaire pour traiter votre demande';

  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    data: {
      name,
      email,
      phone: phone || null,
      subject: (subject || null) as ContactInput['subject'],
      message,
    },
  };
}
