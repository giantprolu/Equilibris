import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin/auth";
import { displayName, getClient } from "@/lib/admin/clients";
import { ClientForm } from "@/components/admin/client-form";
import { PageHeader, Panel } from "@/components/admin/ui";

// Données propres à la session : rendu bloquant assumé (voir le layout).
export const instant = false;

export const metadata: Metadata = { title: "Modifier la fiche" };

export default async function EditClientPage({ params }: PageProps<"/admin/clients/[id]/modifier">) {
  await requireAdmin();
  const client = await getClient((await params).id);
  if (!client) notFound();
  return (
    <>
      <PageHeader title="Modifier la fiche" back={{ href: `/admin/clients/${client.id}`, label: displayName(client) }} />
      <Panel>
        <ClientForm client={client} />
      </Panel>
    </>
  );
}
