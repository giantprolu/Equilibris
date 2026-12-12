import "server-only";
import { db } from "@/lib/booking/db";
import { site } from "@/content/site";
import type { VatMode } from "./billing/totals";

/*
 * Identité du cabinet telle qu'elle apparaît sur les devis et factures. Modifiable dans
 * Back-office > Réglages ; copiée dans chaque pièce au moment de son émission.
 * Valeurs par défaut = HYPOTHÈSES (micro-entreprise en franchise de TVA) à confirmer avec Vanessa.
 */
export type Seller = {
  legalName: string; // nom de l'entrepreneur ou raison sociale
  tradeName: string; // nom commercial
  legalForm: string; // « EI » obligatoire pour un entrepreneur individuel
  siret: string;
  rcs: string; // immatriculation éventuelle (RCS / RNE), vide si sans objet
  addressLine1: string;
  addressLine2: string;
  postalCode: string;
  city: string;
  email: string;
  phone: string;
  vatMode: VatMode;
  vatNumber: string;
  defaultVatRate: number;
  iban: string;
  bic: string;
  invoiceTermDays: number;
  quoteValidityDays: number;
  footerNote: string; // mention libre (assurance RC pro, adhésion à un organisme…)
};

export const DEFAULT_SELLER: Seller = {
  legalName: site.founder,
  tradeName: site.name,
  legalForm: "EI",
  siret: "",
  rcs: "",
  addressLine1: "",
  addressLine2: "",
  postalCode: "59320",
  city: site.location.city,
  email: site.email,
  phone: site.phone.display,
  vatMode: "franchise",
  vatNumber: "",
  defaultVatRate: 20,
  iban: "",
  bic: "",
  invoiceTermDays: 30,
  quoteValidityDays: 30,
  footerNote: "",
};

export async function getSeller(): Promise<Seller> {
  const rows = await db()`SELECT value FROM backoffice_settings WHERE key = 'seller'`;
  return { ...DEFAULT_SELLER, ...((rows[0]?.value as Partial<Seller>) ?? {}) };
}

export async function saveSeller(s: Seller): Promise<void> {
  await db()`
    INSERT INTO backoffice_settings (key, value) VALUES ('seller', ${JSON.stringify(s)})
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`;
}

/** Ce qui manque pour émettre une pièce conforme. */
export function sellerProblems(s: Seller): string[] {
  const p: string[] = [];
  if (!/^\d{14}$/.test(s.siret.replace(/\s/g, ""))) p.push("SIRET (14 chiffres)");
  if (!s.addressLine1 || !s.postalCode || !s.city) p.push("adresse du cabinet");
  if (s.vatMode === "assujetti" && !s.vatNumber) p.push("numéro de TVA intracommunautaire");
  return p;
}

export function parseSellerForm(fd: FormData): { ok: true; data: Seller } | { ok: false; error: string } {
  const g = (k: keyof Seller) => String(fd.get(k) ?? "").trim().slice(0, 300);
  const vatMode = g("vatMode") === "assujetti" ? "assujetti" : "franchise";
  const data: Seller = {
    legalName: g("legalName"),
    tradeName: g("tradeName"),
    legalForm: g("legalForm"),
    siret: g("siret").replace(/\s/g, ""),
    rcs: g("rcs"),
    addressLine1: g("addressLine1"),
    addressLine2: g("addressLine2"),
    postalCode: g("postalCode"),
    city: g("city"),
    email: g("email"),
    phone: g("phone"),
    vatMode,
    vatNumber: g("vatNumber").replace(/\s/g, "").toUpperCase(),
    defaultVatRate: Number(g("defaultVatRate") || 20),
    iban: g("iban").replace(/\s/g, "").toUpperCase(),
    bic: g("bic").replace(/\s/g, "").toUpperCase(),
    invoiceTermDays: Math.max(0, Math.min(60, Number(g("invoiceTermDays") || 30))),
    quoteValidityDays: Math.max(1, Math.min(365, Number(g("quoteValidityDays") || 30))),
    footerNote: String(fd.get("footerNote") ?? "").trim().slice(0, 600),
  };
  if (!data.legalName) return { ok: false, error: "Le nom est requis." };
  if (data.siret && !/^\d{14}$/.test(data.siret)) return { ok: false, error: "Le SIRET fait 14 chiffres." };
  if (![20, 10, 5.5, 0].includes(data.defaultVatRate)) return { ok: false, error: "Taux de TVA inconnu." };
  return { ok: true, data };
}
