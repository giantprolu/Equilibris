import { neon, neonConfig } from "@neondatabase/serverless";
import { createHash, createHmac, randomBytes } from "node:crypto";

// Tests en local uniquement : point d'entrée HTTP compatible Neon devant un Postgres local.
if (process.env.NODE_ENV !== "production" && process.env.NEON_FETCH_ENDPOINT) {
  neonConfig.fetchEndpoint = process.env.NEON_FETCH_ENDPOINT;
}

export function db() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL manquant");
  return neon(process.env.DATABASE_URL);
}

export function bookingSecret(): string | null {
  const s = process.env.BOOKING_SECRET;
  return s && s.length >= 32 ? s : null;
}

/**
 * Jeton d'annulation : dérivé de l'identifiant du RDV par HMAC, pour que les emails
 * envoyés plus tard par la file puissent le recréer sans qu'il soit stocké en clair.
 * Seule son empreinte SHA-256 est en base.
 */
export function cancelToken(appointmentId: string): string {
  const secret = bookingSecret();
  if (!secret) throw new Error("BOOKING_SECRET manquant ou trop court (32 caractères min.)");
  return createHmac("sha256", secret).update(`cancel:${appointmentId}`).digest("base64url");
}

export function sha256(s: string): string {
  return createHash("sha256").update(s).digest("hex");
}

export function hashIp(ip: string): string {
  return sha256(`${bookingSecret() ?? ""}:${ip}`);
}

export function videoRoomUrl(): string {
  return `https://meet.jit.si/Equilibris-${randomBytes(9).toString("base64url")}`;
}

export function siteUrl(): string {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return "http://localhost:3000";
}

export type AppointmentRow = {
  id: string;
  type_key: string;
  mode: "cabinet" | "visio" | "telephone";
  starts_at: Date;
  ends_at: Date;
  status: "confirmed" | "cancelled";
  name: string;
  email: string;
  phone: string | null;
  message: string | null;
  video_url: string | null;
  cancelled_by: "client" | "cabinet" | null;
  caldav_href: string | null;
  caldav_etag: string | null;
};
