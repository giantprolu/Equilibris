import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Lock } from "lucide-react";
import { requireAdmin } from "@/lib/admin/auth";
import { CLIENT_KIND, CLIENT_STATUS, clientActivity, displayName, getClient } from "@/lib/admin/clients";
import { listNotes } from "@/lib/admin/notes";
import { KIND_LABEL, listDocs, statusLabel } from "@/lib/admin/billing/repo";
import { euros } from "@/lib/admin/billing/totals";
import { dateLong, dateTime, isoDay } from "@/lib/admin/format";
import { getType, MODE_LABELS } from "@/content/booking";
import { SUBJECTS } from "@/lib/contact";
import { ButtonForm } from "@/components/admin/forms";
import { Badge, Empty, PageHeader, Panel, btn } from "@/components/admin/ui";
import { newDocument } from "@/app/admin/_actions/billing";
import { removeClient } from "@/app/admin/_actions/crm";

// Données propres à la session : rendu bloquant assumé (voir le layout).
export const instant = false;

export const metadata: Metadata = { title: "Fiche client" };

export default async function ClientPage({ params }: PageProps<"/admin/clients/[id]">) {
  await requireAdmin();
  const client = await getClient((await params).id);
  if (!client) notFound();
  const [{ requests, appointments }, notes, docs] = await Promise.all([
    clientActivity(client.id),
    listNotes(client.id),
    listDocs({ clientId: client.id }),
  ]);
  const address = [client.address_line1, client.address_line2, [client.postal_code, client.city].filter(Boolean).join(" "), client.country !== "France" ? client.country : null].filter(Boolean);

  return (
    <>
      <PageHeader
        back={{ href: "/admin/clients", label: "Clients" }}
        eyebrow={`${CLIENT_KIND[client.kind]} · ${CLIENT_STATUS[client.status]}`}
        title={displayName(client)}
        actions={
          <>
            <Link href={`/admin/clients/${client.id}/notes/nouvelle`} className={btn.primary}>Nouvelle note</Link>
            <ButtonForm action={newDocument} fields={{ kind: "devis", client_id: client.id }} label="Devis" />
            <ButtonForm action={newDocument} fields={{ kind: "facture", client_id: client.id }} label="Facture" />
            <Link href={`/admin/clients/${client.id}/modifier`} className={btn.ghost}>Modifier</Link>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Panel
            id="notes"
            title="Notes de séance"
            actions={<Badge tone="sage"><Lock aria-hidden="true" className="mr-1 size-3" />chiffrées</Badge>}
          >
            {notes.length === 0 ? (
              <Empty>Aucune note. Elles sont chiffrées avant d&apos;être enregistrées.</Empty>
            ) : (
              <ul className="space-y-3">
                {notes.map((n) => (
                  <li key={n.id} className="rounded-lg border border-line/80">
                    <details>
                      <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 px-4 py-3 hover:bg-primary-50/60">
                        <span>
                          <span className="font-bold text-ink">{n.title || "Séance"}</span>
                          <span className="ml-2 text-sm text-ink-muted">{isoDay(n.session_date)}</span>
                        </span>
                        {n.unreadable && <Badge tone="danger">illisible (clé ?)</Badge>}
                      </summary>
                      <div className="border-t border-line/70 px-4 py-3">
                        <p className="whitespace-pre-wrap text-[0.95rem]">{n.body}</p>
                        <Link href={`/admin/clients/${client.id}/notes/${n.id}`} className="mt-3 inline-block text-sm font-bold text-primary-800 hover:underline">
                          Modifier
                        </Link>
                      </div>
                    </details>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Rendez-vous">
            {appointments.length === 0 ? (
              <Empty>Aucun rendez-vous.</Empty>
            ) : (
              <ul className="divide-y divide-line/70">
                {appointments.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <span>
                      <span className="font-bold">{dateTime(a.starts_at)}</span>
                      <span className="ml-2 text-sm text-ink-muted">
                        {getType(a.type_key)?.label ?? a.type_key} · {MODE_LABELS[a.mode]}
                      </span>
                    </span>
                    {a.status === "cancelled" ? (
                      <Badge tone="outline">annulé{a.cancelled_by === "client" ? " par le client" : ""}</Badge>
                    ) : new Date(a.starts_at) > new Date() ? (
                      <Badge tone="sage">à venir</Badge>
                    ) : (
                      <Link href={`/admin/clients/${client.id}/notes/nouvelle?rdv=${a.id}`} className="text-sm font-bold text-primary-800 hover:underline">
                        Noter la séance
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Devis et factures">
            {docs.length === 0 ? (
              <Empty>Aucune pièce.</Empty>
            ) : (
              <ul className="divide-y divide-line/70">
                {docs.map((d) => (
                  <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <Link href={`/admin/facturation/${d.id}`} className="font-bold text-primary-800 hover:underline">
                      {KIND_LABEL[d.kind]} {d.number ?? "(brouillon)"}
                    </Link>
                    <span className="flex items-center gap-3 text-sm">
                      <span className="tabular-nums">{euros(d.total_ttc_cents)}</span>
                      <Badge tone={d.status === "paye" || d.status === "accepte" ? "sage" : d.status === "brouillon" ? "outline" : "rose"}>
                        {statusLabel(d.kind, d.status)}
                      </Badge>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="Coordonnées">
            <dl className="space-y-2 text-[0.95rem]">
              {client.email && (<div><dt className="text-xs text-ink-muted">Email</dt><dd><a className="text-primary-800 underline" href={`mailto:${client.email}`}>{client.email}</a></dd></div>)}
              {client.phone && (<div><dt className="text-xs text-ink-muted">Téléphone</dt><dd><a className="text-primary-800 underline" href={`tel:${client.phone.replace(/\s/g, "")}`}>{client.phone}</a></dd></div>)}
              {address.length > 0 && (<div><dt className="text-xs text-ink-muted">Adresse</dt><dd>{address.map((l) => <span key={l} className="block">{l}</span>)}</dd></div>)}
              {client.siren && (<div><dt className="text-xs text-ink-muted">SIREN / SIRET</dt><dd>{client.siren}</dd></div>)}
              {client.source && (<div><dt className="text-xs text-ink-muted">Origine</dt><dd>{client.source}</dd></div>)}
              <div><dt className="text-xs text-ink-muted">Fiche créée le</dt><dd>{dateLong(client.created_at)}</dd></div>
            </dl>
            {client.summary && <p className="mt-4 whitespace-pre-wrap rounded-lg bg-secondary-50 p-3 text-sm">{client.summary}</p>}
          </Panel>

          <Panel title="Demandes reçues">
            {requests.length === 0 ? (
              <Empty>Aucune demande par le formulaire.</Empty>
            ) : (
              <ul className="space-y-3">
                {requests.map((r) => (
                  <li key={r.id} className="text-sm">
                    <p className="font-bold">
                      {dateLong(r.created_at)} · {r.subject ? SUBJECTS[r.subject as keyof typeof SUBJECTS] ?? r.subject : "Sans sujet"}
                    </p>
                    <p className="line-clamp-4 whitespace-pre-wrap text-ink-muted">{r.message}</p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Supprimer la fiche">
            <p className="mb-3 text-sm text-ink-muted">
              Efface la fiche, ses notes de séance, ses demandes, ses RDV passés et ses brouillons. Les pièces émises sont
              conservées 10 ans (obligation comptable) avec les coordonnées figées à l&apos;émission.
            </p>
            <ButtonForm
              action={removeClient}
              fields={{ id: client.id }}
              variant="danger"
              label="Supprimer définitivement"
              confirm="Supprimer définitivement cette fiche et ses notes de séance ? Cette action est irréversible."
            />
          </Panel>
        </div>
      </div>
    </>
  );
}
