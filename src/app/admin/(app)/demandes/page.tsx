import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin/auth";
import { inbox } from "@/lib/admin/clients";
import { dateLong, dateTime } from "@/lib/admin/format";
import { getType, MODE_LABELS } from "@/content/booking";
import { SUBJECTS } from "@/lib/contact";
import { ButtonForm } from "@/components/admin/forms";
import { Badge, Empty, PageHeader, Panel } from "@/components/admin/ui";
import { clientFromSource, requestStatus } from "@/app/admin/_actions/crm";

// Données propres à la session : rendu bloquant assumé (voir le layout).
export const instant = false;

export const metadata: Metadata = { title: "Demandes" };

export default async function InboxPage() {
  await requireAdmin();
  const { requests, appointments } = await inbox();
  return (
    <>
      <PageHeader
        title="Demandes"
        description="Messages du formulaire de contact à traiter, et réservations dont l'email ne correspond encore à aucune fiche."
      />
      <div className="space-y-6">
        <Panel title="Formulaire de contact">
          {requests.length === 0 ? (
            <Empty>Tout est traité.</Empty>
          ) : (
            <ul className="space-y-4">
              {requests.map((r) => (
                <li key={r.id} className="rounded-lg border border-line/80 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-ink">
                        {r.name}{" "}
                        <span className="font-normal text-ink-muted">
                          · <a className="underline" href={`mailto:${r.email}`}>{r.email}</a>
                          {r.phone && <> · {r.phone}</>}
                        </span>
                      </p>
                      <p className="text-sm text-ink-muted">
                        {dateLong(r.created_at)} · {r.subject ? SUBJECTS[r.subject as keyof typeof SUBJECTS] ?? r.subject : "Sans sujet"}
                      </p>
                    </div>
                    <Badge tone={r.status === "nouveau" ? "rose" : "outline"}>{r.status === "nouveau" ? "nouvelle" : r.status === "traite" ? "traitée" : "archivée"}</Badge>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-[0.95rem]">{r.message}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {r.client_id ? (
                      <Link href={`/admin/clients/${r.client_id}`} className="inline-flex min-h-10 items-center text-sm font-bold text-primary-800 hover:underline">
                        Voir la fiche
                      </Link>
                    ) : (
                      <ButtonForm action={clientFromSource} fields={{ source: "demande", id: String(r.id) }} label="Créer la fiche client" variant="primary" />
                    )}
                    {r.status === "nouveau" && <ButtonForm action={requestStatus} fields={{ id: String(r.id), status: "traite" }} label="Marquer traitée" />}
                    <ButtonForm action={requestStatus} fields={{ id: String(r.id), status: "archive" }} label="Archiver" variant="ghost" />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Réservations sans fiche" id="rdv">
          {appointments.length === 0 ? (
            <Empty>Toutes les réservations sont rattachées à une fiche.</Empty>
          ) : (
            <ul className="divide-y divide-line/70">
              {appointments.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-bold">{a.name} <span className="font-normal text-ink-muted">· {a.email}</span></p>
                    <p className="text-sm text-ink-muted">
                      {dateTime(a.starts_at)} · {getType(a.type_key)?.label ?? a.type_key} · {MODE_LABELS[a.mode]}
                      {a.status === "cancelled" && " · annulé"}
                    </p>
                  </div>
                  <ButtonForm action={clientFromSource} fields={{ source: "rdv", id: a.id }} label="Créer la fiche client" variant="primary" />
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
