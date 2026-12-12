import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin/auth";
import { displayName, listClients } from "@/lib/admin/clients";
import { KIND_LABEL, listDocs, statusLabel, type DocKind } from "@/lib/admin/billing/repo";
import { euros } from "@/lib/admin/billing/totals";
import { isoDay, todayParis } from "@/lib/admin/format";
import { ActionForm, SubmitButton } from "@/components/admin/forms";
import { Badge, Empty, PageHeader, Panel, Table, inputClass, labelClass, td } from "@/components/admin/ui";
import { newDocument } from "@/app/admin/_actions/billing";
import { cn } from "@/lib/cn";

// Données propres à la session : rendu bloquant assumé (voir le layout).
export const instant = false;

export const metadata: Metadata = { title: "Devis et factures" };

const FILTERS: Record<string, string> = { "": "Tout", devis: "Devis", facture: "Factures", avoir: "Avoirs" };

export default async function BillingPage({ searchParams }: PageProps<"/admin/facturation">) {
  await requireAdmin();
  const t = (await searchParams).type;
  const kind = typeof t === "string" && t in KIND_LABEL ? (t as DocKind) : undefined;
  const [docs, clients] = await Promise.all([listDocs({ kind }), listClients()]);
  const today = todayParis();

  return (
    <>
      <PageHeader title="Devis et factures" description="Numérotation continue par année (D-, F-, A-), attribuée à l'émission. Une pièce émise ne se modifie plus : une facture se corrige par un avoir." />
      <div className="grid gap-6 lg:grid-cols-3">
        <Panel className="lg:col-span-2">
          <nav aria-label="Filtre" className="mb-4 flex flex-wrap gap-2">
            {Object.entries(FILTERS).map(([k, l]) => (
              <Link key={k} href={k ? `/admin/facturation?type=${k}` : "/admin/facturation"} aria-current={(kind ?? "") === k ? "page" : undefined}
                className={cn("rounded-full px-4 py-1.5 text-sm font-bold", (kind ?? "") === k ? "bg-primary-700 text-white" : "bg-white text-primary-800 ring-1 ring-line hover:bg-primary-50")}>
                {l}
              </Link>
            ))}
          </nav>
          {docs.length === 0 ? (
            <Empty>Aucune pièce.</Empty>
          ) : (
            <Table head={["Pièce", "Client", "Date", "Montant", "Statut"]}>
              {docs.map((d) => {
                const overdue = d.kind === "facture" && d.status === "emis" && d.due_date && d.due_date < today;
                return (
                  <tr key={d.id} className="hover:bg-primary-50/50">
                    <td className={td}>
                      <Link href={`/admin/facturation/${d.id}`} className="font-bold text-primary-800 hover:underline">
                        {KIND_LABEL[d.kind]} {d.number ?? ""}
                      </Link>
                    </td>
                    <td className={td}>{d.client_snapshot.company ?? d.client_snapshot.name}</td>
                    <td className={`${td} text-ink-muted`}>{d.issue_date ? isoDay(d.issue_date) : "—"}</td>
                    <td className={`${td} tabular-nums`}>{euros(d.total_ttc_cents)}</td>
                    <td className={td}>
                      <Badge tone={overdue ? "danger" : d.status === "paye" || d.status === "accepte" ? "sage" : d.status === "brouillon" ? "outline" : "rose"}>
                        {overdue ? "En retard" : statusLabel(d.kind, d.status)}
                      </Badge>
                    </td>
                  </tr>
                );
              })}
            </Table>
          )}
        </Panel>
        <Panel title="Nouvelle pièce">
          {clients.length === 0 ? (
            <Empty>Créez d&apos;abord une fiche client.</Empty>
          ) : (
            <ActionForm action={newDocument}>
              <div>
                <label htmlFor="client_id" className={labelClass}>Client</label>
                <select id="client_id" name="client_id" required className={inputClass} defaultValue="">
                  <option value="" disabled>Choisir…</option>
                  {clients.map((c) => <option key={c.id} value={c.id}>{displayName(c)}</option>)}
                </select>
              </div>
              <div className="flex flex-wrap gap-2">
                <SubmitButton name="kind" value="devis" variant="secondary">Nouveau devis</SubmitButton>
                <SubmitButton name="kind" value="facture">Nouvelle facture</SubmitButton>
              </div>
            </ActionForm>
          )}
        </Panel>
      </div>
    </>
  );
}
