import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { blogCategories } from "@/content/blog";
import { requireAdmin } from "@/lib/admin/auth";
import { listPosts } from "@/lib/admin/blog";
import { dateLong } from "@/lib/admin/format";
import { Badge, Empty, PageHeader, Panel, Table, btn, td } from "@/components/admin/ui";

// Données propres à la session : rendu bloquant assumé (voir le layout).
export const instant = false;

export const metadata: Metadata = { title: "Blog" };

export default async function AdminBlogPage() {
  await requireAdmin();
  const posts = await listPosts();
  const now = new Date();
  return (
    <>
      <PageHeader
        title="Blog"
        description="Les articles publiés apparaissent sur la page Blog du site et dans Google."
        actions={
          <>
            <Link href="/blog" target="_blank" className={btn.ghost}>
              Voir le blog <ExternalLink aria-hidden="true" className="size-4" />
            </Link>
            <Link href="/admin/blog/nouveau" className={btn.primary}>Nouvel article</Link>
          </>
        }
      />
      <Panel>
        {posts.length === 0 ? (
          <Empty>Aucun article pour l&apos;instant. Commencez par « Nouvel article » : vous pouvez enregistrer un brouillon et y revenir.</Empty>
        ) : (
          <Table head={["Titre", "Rubrique", "Statut", "Date"]}>
            {posts.map((p) => {
              const scheduled = p.status === "published" && p.published_at && p.published_at > now;
              return (
                <tr key={p.id} className="hover:bg-primary-50/50">
                  <td className={td}>
                    <Link href={`/admin/blog/${p.id}`} className="font-bold text-primary-800 hover:underline">{p.title}</Link>
                    <span className="block text-xs text-ink-muted">/blog/{p.slug}</span>
                  </td>
                  <td className={`${td} text-ink-muted`}>{blogCategories[p.category]?.label ?? p.category}</td>
                  <td className={td}>
                    <Badge tone={p.status === "draft" ? "rose" : scheduled ? "outline" : "sage"}>
                      {p.status === "draft" ? "Brouillon" : scheduled ? "Programmé" : "En ligne"}
                    </Badge>
                  </td>
                  <td className={`${td} text-ink-muted`}>
                    {p.published_at && p.status === "published" ? dateLong(p.published_at) : `modifié le ${dateLong(p.updated_at)}`}
                  </td>
                </tr>
              );
            })}
          </Table>
        )}
      </Panel>
      <Panel title="Mémo de mise en forme" className="mt-6">
        <ul className="grid gap-2 text-sm text-ink-muted sm:grid-cols-2">
          <li><code className="text-ink">## Intertitre</code> et <code className="text-ink">### Sous-titre</code></li>
          <li><code className="text-ink">**gras**</code> et <code className="text-ink">*italique*</code></li>
          <li><code className="text-ink">- puce</code> ou <code className="text-ink">1. étape</code> en début de ligne</li>
          <li><code className="text-ink">[texte](/rendez-vous)</code> pour un lien</li>
          <li><code className="text-ink">&gt; citation</code></li>
          <li><code className="text-ink">[[rendez-vous]]</code> ou <code className="text-ink">[[contact]]</code> seuls sur une ligne : encart d&apos;appel</li>
        </ul>
      </Panel>
    </>
  );
}
