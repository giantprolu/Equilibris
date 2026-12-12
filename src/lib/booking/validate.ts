import { getType, type BookingMode } from "@/content/booking";
import type { BookingInput } from "./service";

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isDate(s: string): boolean {
  return DATE.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));
}

export function parseBooking(body: unknown):
  | { ok: true; data: BookingInput }
  | { ok: false; errors: Record<string, string> } {
  const b = (body ?? {}) as Record<string, unknown>;
  const errors: Record<string, string> = {};
  const type = getType(str(b.type));
  const mode = str(b.mode) as BookingMode;
  const start = str(b.start);
  const name = str(b.name);
  const email = str(b.email).toLowerCase();
  const phone = str(b.phone);
  const message = str(b.message);
  const holdId = str(b.holdId);

  if (!type) errors.type = "Type de rendez-vous inconnu";
  else if (!type.modes.includes(mode)) errors.mode = "Choisissez comment se déroule le rendez-vous";
  if (!start || Number.isNaN(Date.parse(start))) errors.start = "Choisissez un créneau";
  if (!name) errors.name = "Indiquez votre nom";
  else if (name.length > 120) errors.name = "Le nom est trop long";
  if (!email) errors.email = "Indiquez votre adresse email";
  else if (email.length > 254 || !EMAIL.test(email)) errors.email = "Cette adresse email ne semble pas valide";
  if (phone && (phone.length > 30 || !/^[+0-9 ().-]+$/.test(phone))) errors.phone = "Le numéro de téléphone est invalide";
  if (mode === "telephone" && !phone) errors.phone = "Indiquez le numéro auquel vous joindre";
  if (message.length > 2000) errors.message = "Le message est trop long (2000 caractères max.)";
  if (b.consent !== true) errors.consent = "Votre accord est nécessaire pour enregistrer le rendez-vous";

  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    data: {
      type: type!.key,
      mode,
      start: new Date(Date.parse(start)).toISOString(),
      holdId: /^[0-9a-f-]{36}$/.test(holdId) ? holdId : null,
      name,
      email,
      phone: phone || null,
      message: message || null,
    },
  };
}
