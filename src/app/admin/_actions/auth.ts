"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/booking/db";
import type { ActionState } from "@/components/admin/forms";
import {
  consumeSecondFactor,
  createSession,
  destroySession,
  encryptTotpSecret,
  getAccount,
  hashPassword,
  hashRecoveryCodes,
  logEvent,
  loginBlocked,
  passwordProblem,
  purgeExpiredSessions,
  requestInfo,
  requireAdmin,
  setupTokenValid,
  verifyPassword,
} from "@/lib/admin/auth";
import { decrypt, safeEqual } from "@/lib/admin/crypto";
import { generateRecoveryCodes, verifyTotp } from "@/lib/admin/totp";

const field = (fd: FormData, k: string) => String(fd.get(k) ?? "");

// Empreinte factice pour que le temps de réponse ne révèle pas si l'email est le bon.
const DUMMY_HASH = "scrypt$15$8$1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";

export async function login(_: ActionState, fd: FormData): Promise<ActionState> {
  const { ip, ipHash, userAgent } = await requestInfo();
  if (await loginBlocked(ipHash)) {
    return { error: "Trop de tentatives. Patientez 15 minutes avant de réessayer." };
  }
  const account = await getAccount();
  if (!account) return { error: "Le back-office n'est pas encore installé." };

  const email = field(fd, "email").trim().toLowerCase();
  const password = field(fd, "password");
  const code = field(fd, "code").trim();
  const emailOk = safeEqual(email, account.email.toLowerCase());
  const passwordOk = await verifyPassword(password, emailOk ? account.password_hash : DUMMY_HASH).catch(() => false);
  const ok = emailOk && passwordOk && (await consumeSecondFactor(account, code, ipHash));
  if (!ok) {
    await logEvent("login_fail", ipHash, !emailOk || !passwordOk ? "identifiants" : "code");
    return { error: "Email, mot de passe ou code incorrect." };
  }
  await createSession(ip, userAgent);
  await logEvent("login_ok", ipHash);
  await purgeExpiredSessions();
  redirect("/admin");
}

export async function logout(): Promise<void> {
  await destroySession();
  redirect("/admin/connexion");
}

/* ---------- Installation ---------- */

export async function setup(_: ActionState, fd: FormData): Promise<ActionState> {
  if (!setupTokenValid(field(fd, "token"))) return { error: "Lien d'installation invalide ou expiré." };
  if (await getAccount()) return { error: "Le compte existe déjà. Connectez-vous." };

  const email = field(fd, "email").trim().toLowerCase();
  const password = field(fd, "password");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "L'email est invalide." };
  const pb = passwordProblem(password);
  if (pb) return { error: pb };
  if (password !== field(fd, "confirm")) return { error: "Les deux mots de passe ne correspondent pas." };

  let secret: string;
  try {
    secret = decrypt("totp", field(fd, "secret"), "admin-totp-enrol");
  } catch {
    return { error: "Session d'installation expirée : rechargez la page." };
  }
  const step = verifyTotp(secret, field(fd, "code"), 0);
  if (step === null) return { error: "Le code de l'application ne correspond pas. Vérifiez l'heure du téléphone et réessayez." };

  const codes = generateRecoveryCodes();
  const rows = await db()`
    INSERT INTO admin_account (id, email, password_hash, totp_secret_enc, totp_last_step, recovery_codes)
    VALUES (1, ${email}, ${await hashPassword(password)}, ${encryptTotpSecret(secret)}, ${step}, ${JSON.stringify(hashRecoveryCodes(codes))})
    ON CONFLICT (id) DO NOTHING RETURNING id`;
  if (!rows.length) return { error: "Le compte existe déjà. Connectez-vous." };

  const { ip, ipHash, userAgent } = await requestInfo();
  await logEvent("setup", ipHash);
  await createSession(ip, userAgent);
  return { ok: "Compte créé.", data: { codes } };
}

/* ---------- Sécurité (connectée) ---------- */

async function checkCurrent(fd: FormData): Promise<{ error: string } | null> {
  const account = await getAccount();
  const { ipHash } = await requestInfo();
  if (!account) return { error: "Compte introuvable." };
  if (await loginBlocked(ipHash)) return { error: "Trop de tentatives. Patientez 15 minutes." };
  const ok =
    (await verifyPassword(field(fd, "current"), account.password_hash).catch(() => false)) &&
    (await consumeSecondFactor(account, field(fd, "code"), ipHash));
  if (!ok) {
    await logEvent("login_fail", ipHash, "vérification dans Sécurité");
    return { error: "Mot de passe actuel ou code incorrect." };
  }
  return null;
}

export async function changePassword(_: ActionState, fd: FormData): Promise<ActionState> {
  const s = await requireAdmin();
  const password = field(fd, "password");
  const pb = passwordProblem(password);
  if (pb) return { error: pb };
  if (password !== field(fd, "confirm")) return { error: "Les deux mots de passe ne correspondent pas." };
  const bad = await checkCurrent(fd);
  if (bad) return bad;
  const sql = db();
  await sql.transaction([
    sql`UPDATE admin_account SET password_hash = ${await hashPassword(password)}, updated_at = now() WHERE id = 1`,
    sql`DELETE FROM admin_sessions WHERE token_hash <> ${s.tokenHash}`,
  ]);
  await logEvent("password_changed", (await requestInfo()).ipHash);
  revalidatePath("/admin", "layout");
  return { ok: "Mot de passe changé. Les autres appareils ont été déconnectés." };
}

export async function regenerateRecoveryCodes(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const bad = await checkCurrent(fd);
  if (bad) return bad;
  const codes = generateRecoveryCodes();
  await db()`UPDATE admin_account SET recovery_codes = ${JSON.stringify(hashRecoveryCodes(codes))}, updated_at = now() WHERE id = 1`;
  await logEvent("recovery_codes_regenerated", (await requestInfo()).ipHash);
  revalidatePath("/admin", "layout");
  return { ok: "Nouveaux codes générés : les anciens ne fonctionnent plus.", data: { codes } };
}

export async function changeTotpDevice(_: ActionState, fd: FormData): Promise<ActionState> {
  const s = await requireAdmin();
  let secret: string;
  try {
    secret = decrypt("totp", field(fd, "secret"), "admin-totp-enrol");
  } catch {
    return { error: "Rechargez la page et recommencez." };
  }
  const account = await getAccount();
  if (!account) return { error: "Compte introuvable." };
  if (!(await verifyPassword(field(fd, "current"), account.password_hash).catch(() => false))) {
    await logEvent("login_fail", (await requestInfo()).ipHash, "changement d'appareil 2FA");
    return { error: "Mot de passe incorrect." };
  }
  const step = verifyTotp(secret, field(fd, "newcode"), 0);
  if (step === null) return { error: "Le code du nouveau téléphone ne correspond pas." };
  const sql = db();
  await sql.transaction([
    sql`UPDATE admin_account SET totp_secret_enc = ${encryptTotpSecret(secret)}, totp_last_step = ${step}, updated_at = now() WHERE id = 1`,
    sql`DELETE FROM admin_sessions WHERE token_hash <> ${s.tokenHash}`,
  ]);
  await logEvent("totp_changed", (await requestInfo()).ipHash);
  revalidatePath("/admin", "layout");
  return { ok: "Nouvelle application d'authentification enregistrée. L'ancienne ne fonctionne plus." };
}

export async function revokeOtherSessions(): Promise<ActionState> {
  const s = await requireAdmin();
  await db()`DELETE FROM admin_sessions WHERE token_hash <> ${s.tokenHash}`;
  await logEvent("sessions_revoked", (await requestInfo()).ipHash);
  revalidatePath("/admin", "layout");
  return { ok: "Les autres appareils sont déconnectés." };
}
