import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin/auth";
import { listAppointments } from "@/lib/admin/appointments";
import { dateTime, timeRange } from "@/lib/admin/format";
import { getType, MODE_LABELS } from "@/content/booking";
import { ButtonForm } from "@/components/admin/forms";
import { Badge, Empty, PageHeader, Panel, btn } from "@/components/admin/ui";
import { cancelAppointment } from "@/app/admin/_actions/crm";
import { cn } from "@/lib/cn";

// Données propres à la session : rendu bloquant assumé (voir le layout).
export const instant = false;

export const metadata: Metadata = { title: "Rendez-vous" };

const VIEWS = { "a-venir": "À venir", passes: "Passés", annules: "Annulés" } as const;
const SYNC: Record<string, string> = { pending: "iCloud en attente", error: "iCloud en erreur", disabled: "hors iCloud" };

export default async function AppointmentsPage({ searchParams }: PageProps<"/admin/rendez-vous">) {
  await requireAdmin();
  const v = (await searchParams).vue;
  const view = (typeof v === "string" && v in VIEWS ? v : "a-venir") as keyof typeof VIEWS;
  const rows = await listAppointments(view);
  return (
    <>
      <PageHeader
        title="Rendez-vous"
        description="Réservations faites sur le site. Ils apparaissent aussi dans le calendrier iCloud « Equilibris – RDV »."
        actions={<a href="/rendez-vous" className={btn.secondary}>Page de réservation</a>}
      />
      <nav aria-label="Filtre" className="mb-4 flex gap-2">
        {Object.entries(VIEWS).map(([k, l]) => (
          <Link key={k} href={`/admin/rendez-vous?vue=${k}`} aria-current={k === view ? "page" : undefined}
            className={cn("rounded-full px-4 py-1.5 text-sm font-bold", k === view ? "bg-primary-700 text-white" : "bg-white text-primary-800 ring-1 ring-line hover:bg-primary-50")}>
            {l}
          </Link>
        ))}
      </nav>
      <Panel>
        {rows.length === 0 ? (
          <Empty>Aucun rendez-vous.</Empty>
        ) : (
          <ul className="divide-y divide-line/70">
            {rows.map((a) => (
              <li key={a.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="font-bold text-ink">
                    {dateTime(a.starts_at).replace(/ \d{2}:\d{2}$/, "")} · {timeRange(a.starts_at, a.ends_at)}
                  </p>
                  <p className="text-sm text-ink-muted">
                    {getType(a.type_key)?.label ?? a.type_key} · {MODE_LABELS[a.mode]}
                    {a.video_url && (<> · <a href={a.video_url} className="underline" target="_blank" rel="noreferrer">lien visio</a></>)}
                  </p>
                  <p className="mt-1">
                    {a.client_id ? (
                      <Link href={`/admin/clients/${a.client_id}`} className="font-bold text-primary-800 hover:underline">{a.name}</Link>
                    ) : (
                      <span>{a.name} {a.status === "confirmed" && <Badge tone="rose">sans fiche</Badge>}</span>
                    )}{" "}
                    <span className="text-sm text-ink-muted">{a.email}{a.phone ? ` · ${a.phone}` : ""}</span>
                  </p>
                  {a.message && <p className="mt-1 line-clamp-3 text-sm text-ink-muted">« {a.message} »</p>}
                </div>
                <div className="flex flex-col items-end gap-2">
                  {SYNC[a.sync_state] && a.status === "confirmed" && <Badge tone={a.sync_state === "error" ? "danger" : "outline"}>{SYNC[a.sync_state]}</Badge>}
                  {a.status === "cancelled" && <Badge tone="outline">annulé par {a.cancelled_by === "client" ? "le client" : "le cabinet"}</Badge>}
                  {view === "a-venir" && (
                    <ButtonForm
                      action={cancelAppointment}
                      fields={{ id: a.id, notify: "1" }}
                      label="Annuler et prévenir"
                      variant="danger"
                      confirm={`Annuler le RDV de ${a.name} ? Le créneau sera libéré et un email d'excuse lui sera envoyé.`}
                    />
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
