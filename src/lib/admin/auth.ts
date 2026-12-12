import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "@/lib/booking/db";
import { decrypt, encrypt, hashPassword, randomToken, safeEqual, sha256, verifyPassword } from "./crypto";
import { normalizeRecoveryCode, verifyTotp } from "./totp";

/*
 * Authentification du back-office : un seul compte (Vanessa), mot de passe + code TOTP obligatoire.
 * Sessions côté serveur : le cookie porte un jeton aléatoire, la base n'en garde que l'empreinte.
 * Expiration : 12 h au plus, et 2 h sans activité.
 */

const SECURE = process.env.NODE_ENV === "production";
export const SESSION_COOKIE = SECURE ? "__Host-eq-admin" : "eq-admin";
const ABSOLUTE_H = 12;
const IDLE_MIN = 120;
const MAX_FAILS_PER_IP = 5; // par 15 min
const MAX_FAILS_GLOBAL = 30; // par heure, toutes IP confondues

export type AdminAccount = {
  email: string;
  password_hash: string;
  totp_secret_enc: string;
  totp_last_step: string | number;
  recovery_codes: string[];
};

/* ---------- Contexte de requête ---------- */

export async function requestInfo() {
  const h = await headers();
  const ip = h.get("x-real-ip") || h.get("x-forwarded-for")?.split(",")[0].trim() || "inconnue";
  return { ip, ipHash: sha256(`admin-ip:${process.env.BACKOFFICE_KEY ?? ""}:${ip}`), userAgent: (h.get("user-agent") ?? "").slice(0, 300) };
}

/** Indice lisible pour la liste des sessions, sans garder l'adresse complète. */
function ipHint(ip: string): string {
  if (ip.includes(".")) return ip.split(".").slice(0, 2).join(".") + ".x.x";
  if (ip.includes(":")) return ip.split(":").slice(0, 3).join(":") + ":…";
  return ip;
}

export async function logEvent(kind: string, ipHash: string | null, detail?: string) {
  await db()`INSERT INTO admin_auth_events (kind, ip_hash, detail) VALUES (${kind}, ${ipHash}, ${detail ?? null})`;
}

/* ---------- Compte ---------- */

export async function getAccount(): Promise<AdminAccount | null> {
  const rows = await db()`SELECT email, password_hash, totp_secret_enc, totp_last_step, recovery_codes FROM admin_account WHERE id = 1`;
  return (rows[0] as AdminAccount) ?? null;
}

export function totpSecretOf(account: Pick<AdminAccount, "totp_secret_enc">): string {
  return decrypt("totp", account.totp_secret_enc, "admin-totp");
}

export function encryptTotpSecret(secret: string): string {
  return encrypt("totp", secret, "admin-totp");
}

/** Vérifie un code TOTP ou un code de secours et le « consomme » (usage unique). */
export async function consumeSecondFactor(account: AdminAccount, code: string, ipHash: string): Promise<boolean> {
  const sql = db();
  const step = verifyTotp(totpSecretOf(account), code, Number(account.totp_last_step));
  if (step !== null) {
    // Mise à jour conditionnelle : deux connexions simultanées avec le même code, une seule passe.
    const rows = await sql`UPDATE admin_account SET totp_last_step = ${step} WHERE id = 1 AND totp_last_step < ${step} RETURNING id`;
    return rows.length === 1;
  }
  const normalized = normalizeRecoveryCode(code);
  if (!/^[a-z0-9]{4}-[a-z0-9]{4}$/.test(normalized)) return false;
  const hash = sha256(`recovery:${normalized}`);
  if (!account.recovery_codes.some((h) => safeEqual(h, hash))) return false;
  const rows = await sql`
    UPDATE admin_account SET recovery_codes = recovery_codes - ${hash}
    WHERE id = 1 AND recovery_codes ? ${hash} RETURNING jsonb_array_length(recovery_codes) AS left`;
  if (rows.length !== 1) return false;
  await logEvent("recovery_code_used", ipHash, `${rows[0].left} code(s) restant(s)`);
  return true;
}

export function hashRecoveryCodes(codes: string[]): string[] {
  return codes.map((c) => sha256(`recovery:${normalizeRecoveryCode(c)}`));
}

export function passwordProblem(password: string): string | null {
  if (password.length < 12) return "Le mot de passe doit faire au moins 12 caractères.";
  if (password.length > 200) return "Le mot de passe est trop long.";
  return null;
}

export { hashPassword, verifyPassword };

/* ---------- Limitation des tentatives ---------- */

export async function loginBlocked(ipHash: string): Promise<boolean> {
  const rows = await db()`
    SELECT
      count(*) FILTER (WHERE ip_hash = ${ipHash} AND at > now() - interval '15 minutes') AS ip_fails,
      count(*) AS all_fails
    FROM admin_auth_events WHERE kind = 'login_fail' AND at > now() - interval '1 hour'`;
  return Number(rows[0].ip_fails) >= MAX_FAILS_PER_IP || Number(rows[0].all_fails) >= MAX_FAILS_GLOBAL;
}

/* ---------- Sessions ---------- */

export async function createSession(ip: string, userAgent: string): Promise<void> {
  const token = randomToken(32);
  await db()`
    INSERT INTO admin_sessions (token_hash, expires_at, user_agent, ip_hint)
    VALUES (${sha256(token)}, now() + make_interval(hours => ${ABSOLUTE_H}), ${userAgent}, ${ipHint(ip)})`;
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: SECURE,
    sameSite: "strict",
    path: "/",
    maxAge: ABSOLUTE_H * 3600,
  });
}

export type AdminSession = { tokenHash: string; email: string };

/** Session courante, ou null. Mémorisée pour la durée de la requête. */
export const getSession = cache(async (): Promise<AdminSession | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || token.length > 100) return null;
  const tokenHash = sha256(token);
  const rows = await db()`
    UPDATE admin_sessions s SET last_seen_at = now()
    FROM admin_account a
    WHERE s.token_hash = ${tokenHash} AND a.id = 1
      AND s.expires_at > now() AND s.last_seen_at > now() - make_interval(mins => ${IDLE_MIN})
    RETURNING a.email`;
  if (!rows.length) return null;
  return { tokenHash, email: rows[0].email as string };
});

/** À appeler en tête de chaque page, action et route du back-office. */
export async function requireAdmin(): Promise<AdminSession> {
  const s = await getSession();
  if (!s) redirect("/admin/connexion");
  return s;
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db()`DELETE FROM admin_sessions WHERE token_hash = ${sha256(token)}`;
  jar.delete(SESSION_COOKIE);
}

export async function purgeExpiredSessions(): Promise<void> {
  await db()`
    DELETE FROM admin_sessions
    WHERE expires_at < now() OR last_seen_at < now() - make_interval(mins => ${IDLE_MIN})`;
}

/* ---------- Installation (création du compte) ---------- */

/** L'installation n'est possible que si aucun compte n'existe et qu'ADMIN_SETUP_TOKEN est défini. */
export function setupTokenValid(given: string | undefined | null): boolean {
  const expected = process.env.ADMIN_SETUP_TOKEN;
  if (!expected || expected.length < 24 || !given) return false;
  return safeEqual(sha256(given), sha256(expected));
}
