import { ActionForm, SubmitButton } from "./forms";
import { Field, inputClass } from "./ui";
import { CLIENT_KIND, CLIENT_STATUS, type Client } from "@/lib/admin/clients";
import { saveClient } from "@/app/admin/_actions/crm";

export function ClientForm({ client }: { client?: Client }) {
  const v = (k: keyof Client) => (client?.[k] as string | null | undefined) ?? "";
  return (
    <ActionForm action={saveClient} className="space-y-6">
      {client && <input type="hidden" name="id" value={client.id} />}
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Type" name="kind">
          <select id="kind" name="kind" defaultValue={client?.kind ?? "particulier"} className={inputClass}>
            {Object.entries(CLIENT_KIND).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </Field>
        <Field label="Statut" name="status">
          <select id="status" name="status" defaultValue={client?.status ?? "prospect"} className={inputClass}>
            {Object.entries(CLIENT_STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </Field>
        <Field label="Origine" name="source" hint="Site, bouche-à-oreille, réseau…">
          <input id="source" name="source" defaultValue={v("source")} className={inputClass} />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nom et prénom *" name="name">
          <input id="name" name="name" required defaultValue={v("name")} className={inputClass} />
        </Field>
        <Field label="Entreprise (raison sociale)" name="company">
          <input id="company" name="company" defaultValue={v("company")} className={inputClass} />
        </Field>
        <Field label="Email" name="email" hint="Sert à rattacher automatiquement demandes et RDV.">
          <input id="email" name="email" type="email" defaultValue={v("email")} className={inputClass} />
        </Field>
        <Field label="Téléphone" name="phone">
          <input id="phone" name="phone" type="tel" defaultValue={v("phone")} className={inputClass} />
        </Field>
      </div>
      <fieldset className="grid gap-4 sm:grid-cols-6">
        <legend className="mb-1 font-display text-lg sm:col-span-6">Adresse de facturation</legend>
        <Field label="Adresse" name="address_line1" className="sm:col-span-6">
          <input id="address_line1" name="address_line1" autoComplete="address-line1" defaultValue={v("address_line1")} className={inputClass} />
        </Field>
        <Field label="Complément" name="address_line2" className="sm:col-span-6">
          <input id="address_line2" name="address_line2" autoComplete="address-line2" defaultValue={v("address_line2")} className={inputClass} />
        </Field>
        <Field label="Code postal" name="postal_code" className="sm:col-span-2">
          <input id="postal_code" name="postal_code" autoComplete="postal-code" defaultValue={v("postal_code")} className={inputClass} />
        </Field>
        <Field label="Ville" name="city" className="sm:col-span-2">
          <input id="city" name="city" autoComplete="address-level2" defaultValue={v("city")} className={inputClass} />
        </Field>
        <Field label="Pays" name="country" className="sm:col-span-2">
          <input id="country" name="country" defaultValue={client?.country ?? "France"} className={inputClass} />
        </Field>
        <Field label="SIREN ou SIRET" name="siren" hint="Obligatoire sur les factures aux professionnels." className="sm:col-span-3">
          <input id="siren" name="siren" inputMode="numeric" defaultValue={v("siren")} className={inputClass} />
        </Field>
        <Field label="N° de TVA intracommunautaire" name="vat_number" className="sm:col-span-3">
          <input id="vat_number" name="vat_number" defaultValue={v("vat_number")} className={inputClass} />
        </Field>
      </fieldset>
      <Field label="Mémo" name="summary" hint="Informations pratiques non confidentielles. Le contenu des séances va dans les notes de séance, qui sont chiffrées.">
        <textarea id="summary" name="summary" rows={3} defaultValue={v("summary")} className={inputClass} />
      </Field>
      <SubmitButton pendingLabel="Enregistrement…">{client ? "Enregistrer" : "Créer la fiche"}</SubmitButton>
    </ActionForm>
  );
}
