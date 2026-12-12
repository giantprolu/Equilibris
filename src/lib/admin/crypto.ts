import "server-only";
import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes, scrypt, timingSafeEqual } from "node:crypto";

/*
 * Chiffrement applicatif du back-office.
 *
 * BACKOFFICE_KEY : 32 octets aléatoires en base64 (`openssl rand -base64 32`), uniquement dans les
 * variables d'environnement Vercel. Une sous-clé est dérivée par usage (HKDF), et chaque contenu
 * est lié à son contexte (AAD) : un texte chiffré recopié sur une autre ligne ne se déchiffre pas.
 * Perdre cette clé = perdre les notes de séance. La garder aussi dans un coffre (gestionnaire de mots de passe).
 */

export type KeyPurpose = "notes" | "totp";

let masterCache: Buffer | null = null;

function masterKey(): Buffer {
  if (masterCache) return masterCache;
  const raw = process.env.BACKOFFICE_KEY;
  if (!raw) throw new Error("BACKOFFICE_KEY manquant");
  const key = Buffer.from(raw, "base64");
  if (key.length !== 32) throw new Error("BACKOFFICE_KEY doit faire 32 octets encodés en base64");
  masterCache = key;
  return key;
}

export function backofficeKeyConfigured(): boolean {
  try {
    masterKey();
    return true;
  } catch {
    return false;
  }
}

function subKey(purpose: KeyPurpose): Buffer {
  return Buffer.from(hkdfSync("sha256", masterKey(), Buffer.alloc(0), `equilibris-backoffice:${purpose}`, 32));
}

const VERSION = "v1";

/** AES-256-GCM. Résultat : `v1.<base64url(iv | texte chiffré | tag)>`. */
export function encrypt(purpose: KeyPurpose, plaintext: string, context: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", subKey(purpose), iv);
  cipher.setAAD(Buffer.from(context, "utf8"));
  const ct = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return `${VERSION}.${Buffer.concat([iv, ct, cipher.getAuthTag()]).toString("base64url")}`;
}

export function decrypt(purpose: KeyPurpose, payload: string, context: string): string {
  const [version, body] = payload.split(".");
  if (version !== VERSION || !body) throw new Error("Format chiffré inconnu");
  const buf = Buffer.from(body, "base64url");
  const iv = buf.subarray(0, 12);
  const tag = buf.subarray(buf.length - 16);
  const ct = buf.subarray(12, buf.length - 16);
  const decipher = createDecipheriv("aes-256-gcm", subKey(purpose), iv);
  decipher.setAAD(Buffer.from(context, "utf8"));
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ct), decipher.final()]).toString("utf8");
}

/* ---------- Mots de passe (scrypt) ---------- */

const SCRYPT = { N: 2 ** 15, r: 8, p: 1, keylen: 32 };

function scryptAsync(password: string, salt: Buffer, opts: typeof SCRYPT): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(password.normalize("NFKC"), salt, opts.keylen, { N: opts.N, r: opts.r, p: opts.p, maxmem: 128 * opts.N * opts.r * 2 }, (err, key) =>
      err ? reject(err) : resolve(key),
    ),
  );
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scryptAsync(password, salt, SCRYPT);
  return ["scrypt", Math.log2(SCRYPT.N), SCRYPT.r, SCRYPT.p, salt.toString("base64url"), key.toString("base64url")].join("$");
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [algo, logN, r, p, salt, hash] = stored.split("$");
  if (algo !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "base64url");
  const key = await scryptAsync(password, Buffer.from(salt, "base64url"), {
    N: 2 ** Number(logN),
    r: Number(r),
    p: Number(p),
    keylen: expected.length,
  });
  return timingSafeEqual(key, expected);
}

/* ---------- Divers ---------- */

export function sha256(s: string): string {
  return createHash("sha256").update(s).digest("hex");
}

export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

/** Comparaison à temps constant de deux chaînes. */
export function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}
