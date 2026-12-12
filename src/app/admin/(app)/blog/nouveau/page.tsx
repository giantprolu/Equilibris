import type { Metadata } from "next";
import { requireAdmin } from "@/lib/admin/auth";
import { siteUrl } from "@/lib/seo";
import { PostEditor } from "@/components/admin/post-editor";
import { PageHeader } from "@/components/admin/ui";

// Données propres à la session : rendu bloquant assumé (voir le layout).
export const instant = false;

export const metadata: Metadata = { title: "Nouvel article" };

export default async function NewPostPage() {
  await requireAdmin();
  return (
    <>
      <PageHeader title="Nouvel article" back={{ href: "/admin/blog", label: "Blog" }} />
      <PostEditor siteUrl={siteUrl()} />
    </>
  );
}
