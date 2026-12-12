import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin/auth";
import { CLIENT_STATUS, displayName, listClients } from "@/lib/admin/clients";
import { dateTime } from "@/lib/admin/format";
import { Badge, Empty, PageHeader, Panel, Table, btn, inputClass, td } from "@/components/admin/ui";

// Données propres à la session : rendu bloquant assumé (voir le layout).
export const instant = false;

export const metadata: Metadata = { title: "Clients" };

export default async function ClientsPage({ searchParams }: PageProps<"/admin/clients">) {
  await requireAdmin();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const status = typeof sp.statut === "string" ? sp.statut : "";
  const clients = await listClients({ q, status });
  return (
    <>
      <PageHeader title="Clients" actions={<Link href="/admin/clients/nouveau" className={btn.primary}>Nouvelle fiche</Link>} />
      <Panel>
        <form className="mb-4 flex flex-wrap gap-2" role="search">
          <label htmlFor="q" className="sr-only">Rechercher</label>
          <input id="q" name="q" defaultValue={q} placeholder="Nom, entreprise ou email" className={`${inputClass} max-w-sm`} />
          <label htmlFor="statut" className="sr-only">Statut</label>
          <select id="statut" name="statut" defaultValue={status} className={`${inputClass} max-w-48`}>
            <option value="">Tous les statuts</option>
            {Object.entries(CLIENT_STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          <button className={btn.secondary}>Filtrer</button>
        </form>
        {clients.length === 0 ? (
          <Empty>{q || status ? "Aucune fiche ne correspond." : "Aucune fiche pour l'instant. Elles se créent depuis les demandes reçues ou avec « Nouvelle fiche »."}</Empty>
        ) : (
          <Table head={["Nom", "Contact", "Statut", "Prochain RDV"]}>
            {clients.map((c) => (
              <tr key={c.id} className="hover:bg-primary-50/50">
                <td className={td}>
                  <Link href={`/admin/clients/${c.id}`} className="font-bold text-primary-800 hover:underline">
                    {displayName(c)}
                  </Link>
                </td>
                <td className={`${td} text-ink-muted`}>
                  {c.email}
                  {c.phone && <span className="block">{c.phone}</span>}
                </td>
                <td className={td}>
                  <Badge tone={c.status === "actif" ? "sage" : c.status === "prospect" ? "rose" : "neutral"}>{CLIENT_STATUS[c.status]}</Badge>
                </td>
                <td className={`${td} text-ink-muted`}>{c.next_appointment ? dateTime(c.next_appointment) : "—"}</td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>
    </>
  );
}
