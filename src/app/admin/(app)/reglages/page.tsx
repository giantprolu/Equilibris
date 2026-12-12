import type { Metadata } from "next";
import { requireAdmin } from "@/lib/admin/auth";
import { getSeller, sellerProblems, type Seller } from "@/lib/admin/settings";
import { ActionForm, SubmitButton } from "@/components/admin/forms";
import { Field, PageHeader, Panel, inputClass } from "@/components/admin/ui";
import { saveSettings } from "@/app/admin/_actions/billing";

// Données propres à la session : rendu bloquant assumé (voir le layout).
export const instant = false;

export const metadata: Metadata = { title: "Réglages" };

export default async function SettingsPage() {
  await requireAdmin();
  const s = await getSeller();
  const missing = sellerProblems(s);
  const input = (k: keyof Seller, label: string, opts: { hint?: string; className?: string; type?: string } = {}) => (
    <Field label={label} name={k} hint={opts.hint} className={opts.className}>
      <input id={k} name={k} type={opts.type ?? "text"} defaultValue={String(s[k] ?? "")} className={inputClass} />
    </Field>
  );
  return (
    <>
      <PageHeader title="Réglages" description="Identité du cabinet sur les devis et factures. Chaque pièce émise garde une copie des valeurs du jour de son émission." />
      {missing.length > 0 && (
        <p className="mb-4 rounded-lg border border-accent-300 bg-accent-50 px-4 py-3 text-sm">À compléter avant la première émission : {missing.join(", ")}.</p>
      )}
      <Panel>
        <ActionForm action={saveSettings} className="space-y-8">
          <fieldset className="grid gap-4 sm:grid-cols-6">
            <legend className="mb-2 font-display text-xl sm:col-span-6">Identité</legend>
            {input("legalName", "Nom de l'entrepreneur ou raison sociale", { className: "sm:col-span-3" })}
            {input("tradeName", "Nom commercial", { className: "sm:col-span-3" })}
            {input("legalForm", "Forme juridique", { hint: "« EI » obligatoire pour un entrepreneur individuel.", className: "sm:col-span-2" })}
            {input("siret", "SIRET", { className: "sm:col-span-2" })}
            {input("rcs", "Immatriculation (RCS…)", { hint: "Vide si sans objet.", className: "sm:col-span-2" })}
            {input("addressLine1", "Adresse", { className: "sm:col-span-6" })}
            {input("addressLine2", "Complément", { className: "sm:col-span-6" })}
            {input("postalCode", "Code postal", { className: "sm:col-span-2" })}
            {input("city", "Ville", { className: "sm:col-span-4" })}
            {input("email", "Email", { type: "email", className: "sm:col-span-3" })}
            {input("phone", "Téléphone", { className: "sm:col-span-3" })}
          </fieldset>
          <fieldset className="grid gap-4 sm:grid-cols-6">
            <legend className="mb-2 font-display text-xl sm:col-span-6">TVA</legend>
            <Field label="Régime" name="vatMode" className="sm:col-span-3">
              <select id="vatMode" name="vatMode" defaultValue={s.vatMode} className={inputClass}>
                <option value="franchise">Franchise en base (TVA non applicable, art. 293 B du CGI)</option>
                <option value="assujetti">Assujettie à la TVA</option>
              </select>
            </Field>
            {input("vatNumber", "N° de TVA intracommunautaire", { className: "sm:col-span-2" })}
            <Field label="Taux par défaut" name="defaultVatRate" className="sm:col-span-1">
              <select id="defaultVatRate" name="defaultVatRate" defaultValue={String(s.defaultVatRate)} className={inputClass}>
                {[20, 10, 5.5, 0].map((r) => <option key={r} value={r}>{String(r).replace(".", ",")} %</option>)}
              </select>
            </Field>
          </fieldset>
          <fieldset className="grid gap-4 sm:grid-cols-6">
            <legend className="mb-2 font-display text-xl sm:col-span-6">Paiement</legend>
            {input("iban", "IBAN", { className: "sm:col-span-4" })}
            {input("bic", "BIC", { className: "sm:col-span-2" })}
            {input("invoiceTermDays", "Délai de paiement (jours)", { type: "number", hint: "60 jours au plus.", className: "sm:col-span-3" })}
            {input("quoteValidityDays", "Validité des devis (jours)", { type: "number", className: "sm:col-span-3" })}
            <Field label="Mention de bas de page" name="footerNote" hint="Ex. assurance responsabilité civile professionnelle." className="sm:col-span-6">
              <textarea id="footerNote" name="footerNote" rows={2} defaultValue={s.footerNote} className={inputClass} />
            </Field>
          </fieldset>
          <SubmitButton pendingLabel="Enregistrement…">Enregistrer</SubmitButton>
        </ActionForm>
      </Panel>
    </>
  );
}
