import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { requireAdmin } from "@/lib/admin/auth";
import { getPost } from "@/lib/admin/blog";
import { isUuid } from "@/lib/admin/clients";
import { siteUrl } from "@/lib/seo";
import { Alert, ButtonForm } from "@/components/admin/forms";
import { PostEditor } from "@/components/admin/post-editor";
import { PageHeader, btn } from "@/components/admin/ui";
import { removePost } from "@/app/admin/_actions/blog";

// Données propres à la session : rendu bloquant assumé (voir le layout).
export const instant = false;

export const metadata: Metadata = { title: "Article" };

const parisDay = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(d);

const CREATED: Record<string, string> = {
  save: "Brouillon créé.",
  publish: "Article publié et visible sur le site.",
};

export default async function EditPostPage({ params, searchParams }: PageProps<"/admin/blog/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const post = isUuid(id) ? await getPost(id) : null;
  if (!post) notFound();
  const ok = (await searchParams).ok;
  const live = post.status === "published" && post.published_at && post.published_at <= new Date();

  return (
    <>
      <PageHeader
        back={{ href: "/admin/blog", label: "Blog" }}
        eyebrow={post.status === "published" ? "Article publié" : "Brouillon"}
        title={post.title}
        actions={
          <>
            {live && (
              <Link href={`/blog/${post.slug}`} target="_blank" className={btn.secondary}>
                Voir sur le site <ExternalLink aria-hidden="true" className="size-4" />
              </Link>
            )}
            <ButtonForm action={removePost} fields={{ id: post.id }} label="Supprimer" variant="danger" confirm="Supprimer définitivement cet article ? Son adresse ne fonctionnera plus." />
          </>
        }
      />
      {typeof ok === "string" && CREATED[ok] && (
        <div className="mb-6">
          <Alert state={{ ok: CREATED[ok] }} />
        </div>
      )}
      <PostEditor
        siteUrl={siteUrl()}
        post={{
          id: post.id,
          title: post.title,
          slug: post.slug,
          excerpt: post.excerpt,
          seo_title: post.seo_title,
          category: post.category,
          body: post.body,
          status: post.status,
          publish_day: post.published_at ? parisDay(post.published_at) : null,
          scheduled: Boolean(post.status === "published" && post.published_at && post.published_at > new Date()),
        }}
      />
    </>
  );
}
