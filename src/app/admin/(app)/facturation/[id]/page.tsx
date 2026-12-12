import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin/auth";
import { isUuid } from "@/lib/admin/clients";
import { KIND_LABEL, getDoc, statusLabel } from "@/lib/admin/billing/repo";
import { computeTotals, euros, formatQuantity } from "@/lib/admin/billing/totals";
import { getSeller, sellerProblems } from "@/lib/admin/settings";
import { isoDay, todayParis } from "@/lib/admin/format";
import { ButtonForm, ActionForm, SubmitButton } from "@/components/admin/forms";
import { DocumentEditor } from "@/components/admin/document-editor";
import { Badge, PageHeader, Panel, btn, inputClass, labelClass } from "@/components/admin/ui";
import { deriveDocument, documentStatus, removeDraft } from "@/app/admin/_actions/billing";

// Données propres à la session : rendu bloquant assumé (voir le layout).
export const instant = false;

export const metadata: Metadata = { title: "Pièce" };

export default async function DocumentPage({ params }: PageProps<"/admin/facturation/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const doc = isUuid(id) ? await getDoc(id) : null;
  if (!doc) notFound();
  const seller = await getSeller();
  const c = doc.client_snapshot;
  const title = `${KIND_LABEL[doc.kind]} ${doc.number ?? "– brouillon"}`;
  const back = { href: doc.client_id ? `/admin/clients/${doc.client_id}` : "/admin/facturation", label: doc.client_id ? (c.company ?? c.name) : "Devis et factures" };
  const pdf = (
    <a href={`/admin/facturation/${doc.id}/pdf`} target="_blank" rel="noreferrer" className={btn.secondary}>
      {doc.number ? "PDF" : "Aperçu PDF"}
    </a>
  );

  if (!doc.number) {
    const missing = sellerProblems(seller);
    return (
      <>
        <PageHeader
          back={back}
          eyebrow={`Pour ${c.company ? `${c.company} (${c.name})` : c.name}`}
          title={title}
          description={doc.source_number ? `D'après ${doc.source_number}` : undefined}
          actions={
            <>
              {pdf}
              <ButtonForm action={removeDraft} fields={{ id: doc.id }} label="Supprimer le brouillon" variant="ghost" confirm="Supprimer ce brouillon ?" />
            </>
          }
        />
        {missing.length > 0 && (
          <p className="mb-4 rounded-lg border border-accent-300 bg-accent-50 px-4 py-3 text-sm">
            Avant d&apos;émettre, complétez les <Link href="/admin/reglages" className="font-bold underline">réglages</Link> : {missing.join(", ")}.
          </p>
        )}
        {doc.kind !== "devis" && c.address.length === 0 && (
          <p className="mb-4 rounded-lg border border-accent-300 bg-accent-50 px-4 py-3 text-sm">
            L&apos;adresse du client manque : complétez la fiche, puis enregistrez le brouillon pour la reprendre.
          </p>
        )}
        <Panel>
          <DocumentEditor doc={doc} defaultVatRate={seller.defaultVatRate} />
        </Panel>
      </>
    );
  }

  const t = computeTotals(doc.lines, doc.vat_mode);
  const overdue = doc.kind === "facture" && doc.status === "emis" && doc.due_date && doc.due_date < todayParis();
  return (
    <>
      <PageHeader
        back={back}
        eyebrow={`Émis le ${isoDay(doc.issue_date)}`}
        title={title}
        actions={pdf}
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <Panel className="lg:col-span-2">
          <div className="mb-4 flex flex-wrap gap-x-8 gap-y-2 text-sm">
            <p><span className="text-ink-muted">Client : </span><b>{c.company ? `${c.company} (${c.name})` : c.name}</b></p>
            {doc.subject && <p><span className="text-ink-muted">Objet : </span>{doc.subject}</p>}
            {doc.due_date && <p><span className="text-ink-muted">{doc.kind === "devis" ? "Valable jusqu'au" : "Échéance"} : </span>{isoDay(doc.due_date)}</p>}
            {doc.source_number && <p><span className="text-ink-muted">Origine : </span>{doc.source_number}</p>}
          </div>
          <ul className="divide-y divide-line/70">
            {t.lines.map((l, i) => (
              <li key={i} className="flex justify-between gap-4 py-2">
                <span>
                  <b>{l.label}</b>
                  {l.detail && <span className="block text-sm text-ink-muted">{l.detail}</span>}
                  <span className="block text-sm text-ink-muted">{formatQuantity(l.quantity)} {l.unit} × {euros(l.unitPriceCents)}</span>
                </span>
                <span className="tabular-nums">{euros(l.totalCents)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 flex justify-end gap-6 text-lg font-bold"><span>Total{doc.vat_mode === "assujetti" ? " TTC" : ""}</span><span className="tabular-nums">{euros(t.ttcCents)}</span></p>
        </Panel>
        <Panel title="Suivi">
          <p className="mb-4"><Badge tone={overdue ? "danger" : doc.status === "paye" || doc.status === "accepte" ? "sage" : "rose"}>{overdue ? "En retard" : statusLabel(doc.kind, doc.status)}</Badge>
            {doc.paid_at && <span className="ml-2 text-sm text-ink-muted">le {isoDay(doc.paid_at)}{doc.payment_method ? ` (${doc.payment_method})` : ""}</span>}</p>
          <div className="flex flex-col items-start gap-3">
            {doc.kind === "devis" && doc.status === "emis" && (
              <>
                <ButtonForm action={documentStatus} fields={{ id: doc.id, status: "accepte" }} label="Marquer accepté" variant="primary" />
                <ButtonForm action={documentStatus} fields={{ id: doc.id, status: "refuse" }} label="Marquer refusé" />
              </>
            )}
            {doc.kind === "devis" && doc.status === "accepte" && (
              <ButtonForm action={deriveDocument} fields={{ id: doc.id, kind: "facture" }} label="Créer la facture" variant="primary" />
            )}
            {doc.kind === "devis" && doc.status !== "emis" && (
              <ButtonForm action={documentStatus} fields={{ id: doc.id, status: "emis" }} label="Remettre en attente" variant="ghost" />
            )}
            {doc.kind !== "devis" && doc.status === "emis" && (
              <ActionForm action={documentStatus} className="w-full space-y-2 rounded-lg border border-line/80 p-3">
                <input type="hidden" name="id" value={doc.id} />
                <input type="hidden" name="status" value="paye" />
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="paid_at" className={labelClass}>{doc.kind === "avoir" ? "Remboursé le" : "Payée le"}</label>
                    <input id="paid_at" name="paid_at" type="date" defaultValue={todayParis()} className={inputClass} />
                  </div>
                  <div>
                    <label htmlFor="payment_method" className={labelClass}>Moyen</label>
                    <select id="payment_method" name="payment_method" className={inputClass}>
                      {["virement", "chèque", "espèces", "carte"].map((m) => <option key={m}>{m}</option>)}
                    </select>
                  </div>
                </div>
                <SubmitButton>{doc.kind === "avoir" ? "Marquer remboursé" : "Marquer payée"}</SubmitButton>
              </ActionForm>
            )}
            {doc.kind !== "devis" && doc.status === "paye" && (
              <ButtonForm action={documentStatus} fields={{ id: doc.id, status: "emis" }} label="Annuler l'encaissement" variant="ghost" />
            )}
            {doc.kind === "facture" && doc.status !== "annule" && (
              <ButtonForm action={deriveDocument} fields={{ id: doc.id, kind: "avoir" }} label="Corriger par un avoir" variant="ghost" />
            )}
          </div>
        </Panel>
      </div>
    </>
  );
}
