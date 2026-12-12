import "server-only";
import QRCode from "qrcode";
import { encrypt } from "./crypto";
import { generateSecret, otpauthUri } from "./totp";

/** Prépare l'ajout d'un téléphone : secret neuf (chiffré pour l'aller-retour du formulaire) et QR code. */
export async function prepareEnrolment(account: string) {
  const secret = generateSecret();
  const uri = otpauthUri(secret, account);
  const qrSvg = await QRCode.toString(uri, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#24252d", light: "#ffffff" } });
  return {
    sealed: encrypt("totp", secret, "admin-totp-enrol"),
    qrSvg,
    secretGrouped: secret.match(/.{1,4}/g)!.join(" "),
  };
}
