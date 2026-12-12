import type { Metadata } from "next";
import { requireAdmin } from "@/lib/admin/auth";
import { ClientForm } from "@/components/admin/client-form";
import { PageHeader, Panel } from "@/components/admin/ui";

// Données propres à la session : rendu bloquant assumé (voir le layout).
export const instant = false;

export const metadata: Metadata = { title: "Nouvelle fiche" };

export default async function NewClientPage() {
  await requireAdmin();
  return (
    <>
      <PageHeader title="Nouvelle fiche client" back={{ href: "/admin/clients", label: "Clients" }} />
      <Panel>
        <ClientForm />
      </Panel>
    </>
  );
}
