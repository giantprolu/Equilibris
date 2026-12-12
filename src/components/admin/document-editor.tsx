"use client";

import { useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Alert, PendingProvider, SubmitButton, useActionForm } from "./forms";
import { btn, inputClass, labelClass } from "./ui";
import { UNITS, VAT_RATES, computeTotals, euros, parseEuros, type Line, type VatMode } from "@/lib/admin/billing/totals";
import { saveDocument } from "@/app/admin/_actions/billing";

type Row = { key: number; label: string; detail: string; quantity: string; unit: string; price: string; vatRate: number };

let seq = 0;
const toRow = (l: Line): Row => ({
  key: ++seq,
  label: l.label,
  detail: l.detail,
  quantity: String(l.quantity).replace(".", ","),
  unit: l.unit,
  price: (l.unitPriceCents / 100).toFixed(2).replace(".", ","),
  vatRate: l.vatRate,
});

export function DocumentEditor({
  doc,
  defaultVatRate,
}: {
  doc: {
    id: string;
    kind: "devis" | "facture" | "avoir";
    subject: string | null;
    service_start: string | null;
    service_end: string | null;
    term_days: number;
    notes: string | null;
    lines: Line[];
    vat_mode: VatMode;
  };
  defaultVatRate: number;
}) {
  const { state, pending, onSubmit } = useActionForm(saveDocument, (submitter) => {
    if ((submitter as HTMLButtonElement | null)?.value !== "issue") return true;
    const what = doc.kind === "devis" ? "ce devis" : doc.kind === "avoir" ? "cet avoir" : "cette facture";
    return window.confirm(`Émettre ${what} ? Il recevra un numéro définitif et ne pourra plus être modifié.`);
  });
  const empty = (): Row => ({ key: ++seq, label: "", detail: "", quantity: "1", unit: "séance", price: "", vatRate: doc.vat_mode === "franchise" ? 0 : defaultVatRate });
  const [rows, setRows] = useState<Row[]>(() => (doc.lines.length ? doc.lines.map(toRow) : [empty()]));
  const vat = doc.vat_mode === "assujetti";

  const lines: Line[] = useMemo(
    () =>
      rows.map((r) => ({
        label: r.label,
        detail: r.detail,
        quantity: Number(r.quantity.replace(",", ".")) || 0,
        unit: r.unit,
        unitPriceCents: parseEuros(r.price) ?? 0,
        vatRate: vat ? r.vatRate : 0,
      })),
    [rows, vat],
  );
  const totals = computeTotals(lines.filter((l) => l.label || l.unitPriceCents), doc.vat_mode);
  const update = (key: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <PendingProvider pending={pending}>
      <Alert state={state} />
      <input type="hidden" name="id" value={doc.id} />
      <input type="hidden" name="lines" value={JSON.stringify(lines)} />

      <div className="grid gap-4 sm:grid-cols-4">
        <div className="sm:col-span-4">
          <label htmlFor="subject" className={labelClass}>Objet</label>
          <input id="subject" name="subject" defaultValue={doc.subject ?? ""} placeholder="Accompagnement individuel – coaching" className={inputClass} />
        </div>
        <div>
          <label htmlFor="service_start" className={labelClass}>Prestation : début</label>
          <input id="service_start" name="service_start" type="date" defaultValue={doc.service_start ?? ""} className={inputClass} />
        </div>
        <div>
          <label htmlFor="service_end" className={labelClass}>Fin (si plusieurs jours)</label>
          <input id="service_end" name="service_end" type="date" defaultValue={doc.service_end ?? ""} className={inputClass} />
        </div>
        <div>
          <label htmlFor="term_days" className={labelClass}>{doc.kind === "devis" ? "Validité (jours)" : "Délai de paiement (jours)"}</label>
          <input id="term_days" name="term_days" type="number" min={0} max={doc.kind === "facture" ? 60 : 365} defaultValue={doc.term_days} className={inputClass} />
        </div>
      </div>

      <fieldset>
        <legend className="mb-2 font-display text-xl">Lignes</legend>
        <div className="space-y-3">
          {rows.map((r, i) => (
            <div key={r.key} className="grid gap-2 rounded-lg border border-line/80 bg-canvas/60 p-3 sm:grid-cols-12">
              <div className="sm:col-span-12 lg:col-span-5">
                <label className="sr-only" htmlFor={`l-${r.key}`}>Désignation ligne {i + 1}</label>
                <input id={`l-${r.key}`} value={r.label} onChange={(e) => update(r.key, { label: e.target.value })} placeholder="Désignation" className={inputClass} />
                <label className="sr-only" htmlFor={`d-${r.key}`}>Détail ligne {i + 1}</label>
                <textarea id={`d-${r.key}`} value={r.detail} onChange={(e) => update(r.key, { detail: e.target.value })} placeholder="Détail (facultatif)" rows={1} className={`${inputClass} mt-2 text-sm`} />
              </div>
              <div className="sm:col-span-2 lg:col-span-1">
                <label className="text-xs text-ink-muted" htmlFor={`q-${r.key}`}>Qté</label>
                <input id={`q-${r.key}`} inputMode="decimal" value={r.quantity} onChange={(e) => update(r.key, { quantity: e.target.value })} className={inputClass} />
              </div>
              <div className="sm:col-span-3 lg:col-span-2">
                <label className="text-xs text-ink-muted" htmlFor={`u-${r.key}`}>Unité</label>
                <input id={`u-${r.key}`} list="units" value={r.unit} onChange={(e) => update(r.key, { unit: e.target.value })} className={inputClass} />
              </div>
              <div className="sm:col-span-3 lg:col-span-2">
                <label className="text-xs text-ink-muted" htmlFor={`p-${r.key}`}>Prix unitaire{vat ? " HT" : ""} (€)</label>
                <input id={`p-${r.key}`} inputMode="decimal" value={r.price} onChange={(e) => update(r.key, { price: e.target.value })} placeholder="80,00"
                  aria-invalid={r.price !== "" && parseEuros(r.price) === null} className={`${inputClass} aria-invalid:border-danger`} />
              </div>
              {vat && (
                <div className="sm:col-span-2 lg:col-span-1">
                  <label className="text-xs text-ink-muted" htmlFor={`v-${r.key}`}>TVA</label>
                  <select id={`v-${r.key}`} value={r.vatRate} onChange={(e) => update(r.key, { vatRate: Number(e.target.value) })} className={inputClass}>
                    {VAT_RATES.map((v) => <option key={v} value={v}>{String(v).replace(".", ",")} %</option>)}
                  </select>
                </div>
              )}
              <div className="flex items-end justify-between gap-2 sm:col-span-2 lg:col-span-1 lg:flex-col lg:items-end">
                <span className="text-sm font-bold tabular-nums">{euros(totals.lines.find((_, j) => j === i)?.totalCents ?? 0)}</span>
                <button type="button" onClick={() => setRows((rs) => (rs.length > 1 ? rs.filter((x) => x.key !== r.key) : [empty()]))}
                  className="rounded-md p-2 text-ink-muted hover:bg-red-50 hover:text-danger" aria-label={`Supprimer la ligne ${i + 1}`}>
                  <Trash2 aria-hidden="true" className="size-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
        <datalist id="units">{UNITS.map((u) => <option key={u} value={u} />)}</datalist>
        <button type="button" onClick={() => setRows((rs) => [...rs, empty()])} className={`${btn.ghost} mt-2`}>
          <Plus aria-hidden="true" className="size-4" /> Ajouter une ligne
        </button>
      </fieldset>

      <div className="ml-auto max-w-sm space-y-1 rounded-lg bg-primary-50 p-4 text-[0.95rem]">
        {vat && (
          <>
            <p className="flex justify-between"><span>Total HT</span><span className="tabular-nums">{euros(totals.htCents)}</span></p>
            {totals.vat.map((v) => (
              <p key={v.rate} className="flex justify-between text-ink-muted"><span>TVA {String(v.rate).replace(".", ",")} %</span><span className="tabular-nums">{euros(v.vatCents)}</span></p>
            ))}
          </>
        )}
        <p className="flex justify-between text-lg font-bold"><span>{vat ? "Total TTC" : "Total"}</span><span className="tabular-nums">{euros(totals.ttcCents)}</span></p>
        {!vat && <p className="text-xs text-ink-muted">TVA non applicable, art. 293 B du CGI</p>}
      </div>

      <div>
        <label htmlFor="notes" className={labelClass}>Conditions particulières (facultatif)</label>
        <textarea id="notes" name="notes" rows={3} defaultValue={doc.notes ?? ""} className={inputClass}
          placeholder={doc.kind === "devis" ? "Acompte de 30 % à la signature…" : "Règlement en 3 fois accepté…"} />
      </div>

      <div className="flex flex-wrap gap-2 border-t border-line pt-4">
        <SubmitButton name="intent" value="save" variant="secondary" pendingLabel="Enregistrement…">Enregistrer le brouillon</SubmitButton>
        <SubmitButton name="intent" value="issue" pendingLabel="Émission…">
          Émettre {doc.kind === "devis" ? "le devis" : doc.kind === "avoir" ? "l'avoir" : "la facture"}
        </SubmitButton>
      </div>
      </PendingProvider>
    </form>
  );
}
