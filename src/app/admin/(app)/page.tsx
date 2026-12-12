import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin/auth";
import { dashboard } from "@/lib/admin/clients";
import { euros } from "@/lib/admin/billing/totals";
import { dateTime } from "@/lib/admin/format";
import { getType, MODE_LABELS } from "@/content/booking";
import { Badge, Empty, PageHeader, Panel, Stat } from "@/components/admin/ui";

// Données propres à la session : rendu bloquant assumé (voir le layout).
export const instant = false;

export const metadata: Metadata = { title: "Tableau de bord" };

export default async function DashboardPage() {
  await requireAdmin();
  const d = await dashboard();
  return (
    <>
      <PageHeader eyebrow="Bonjour Vanessa" title="Tableau de bord" />
      <div className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Nouvelles demandes" value={d.newRequests} href="/admin/demandes" tone={d.newRequests ? "rose" : undefined} />
        <Stat label="RDV sans fiche client" value={d.unlinkedAppointments} href="/admin/demandes#rdv" />
        <Stat
          label={`Factures à encaisser${d.overdueInvoices ? ` (${d.overdueInvoices} en retard)` : ""}`}
          value={euros(d.unpaidCents)}
          href="/admin/facturation?type=facture"
          tone={d.overdueInvoices ? "rose" : undefined}
        />
        <Stat label="Devis en attente" value={d.pendingQuotes} href="/admin/facturation?type=devis" />
      </div>
      <Panel title="Prochains rendez-vous" actions={<Link href="/admin/rendez-vous" className="text-sm font-bold text-primary-800 hover:underline">Tout voir</Link>}>
        {d.upcoming.length === 0 ? (
          <Empty>Aucun rendez-vous à venir.</Empty>
        ) : (
          <ul className="divide-y divide-line/70">
            {d.upcoming.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <p className="font-bold text-ink">{dateTime(a.starts_at)}</p>
                  <p className="text-sm text-ink-muted">
                    {getType(a.type_key)?.label ?? a.type_key} · {MODE_LABELS[a.mode]}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {a.client_id ? (
                    <Link href={`/admin/clients/${a.client_id}`} className="font-bold text-primary-800 hover:underline">
                      {a.name}
                    </Link>
                  ) : (
                    <>
                      <span>{a.name}</span>
                      <Badge tone="rose">sans fiche</Badge>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
