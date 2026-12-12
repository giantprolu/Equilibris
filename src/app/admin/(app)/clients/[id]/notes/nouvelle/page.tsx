import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin/auth";
import { clientActivity, displayName, getClient } from "@/lib/admin/clients";
import { todayParis } from "@/lib/admin/format";
import { NoteForm } from "@/components/admin/note-form";
import { PageHeader, Panel } from "@/components/admin/ui";

// Données propres à la session : rendu bloquant assumé (voir le layout).
export const instant = false;

export const metadata: Metadata = { title: "Nouvelle note de séance" };

export default async function NewNotePage({ params, searchParams }: PageProps<"/admin/clients/[id]/notes/nouvelle">) {
  await requireAdmin();
  const client = await getClient((await params).id);
  if (!client) notFound();
  const rdv = (await searchParams).rdv;
  const { appointments } = await clientActivity(client.id);
  const confirmed = appointments.filter((a) => a.status === "confirmed");
  const linked = typeof rdv === "string" ? confirmed.find((a) => a.id === rdv) : undefined;
  const defaultDate = linked
    ? new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date(linked.starts_at))
    : todayParis();
  return (
    <>
      <PageHeader title="Nouvelle note de séance" back={{ href: `/admin/clients/${client.id}#notes`, label: displayName(client) }} />
      <Panel>
        <NoteForm clientId={client.id} appointments={confirmed} defaultAppointment={linked?.id} defaultDate={defaultDate} />
      </Panel>
    </>
  );
}
