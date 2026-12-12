import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { blogCategories } from "@/content/blog";
import { dateLong } from "@/lib/admin/format";
import type { PostSummary } from "@/lib/blog/posts";
import { cn } from "@/lib/cn";
import { frenchSpacing } from "@/lib/blog/markdown";

export function PostMeta({ post, className }: { post: Pick<PostSummary, "published_at"> & { minutes: number }; className?: string }) {
  return (
    <p className={cn("text-sm text-ink-muted", className)}>
      <time dateTime={post.published_at}>{dateLong(post.published_at)}</time>
      <span aria-hidden="true"> · </span>
      {post.minutes} min de lecture
    </p>
  );
}

/** Carte d'article : toute la carte est cliquable, le lien porte le titre. */
export function PostCard({ post, featured = false, headingLevel = "h2" }: { post: PostSummary; featured?: boolean; headingLevel?: "h2" | "h3" }) {
  const H = headingLevel;
  return (
    <article
      className={cn(
        "group relative flex min-w-0 flex-col wrap-anywhere rounded-card border border-line/70 bg-surface p-6 shadow-card transition-colors duration-200 hover:border-primary-300 sm:p-8",
        featured && "lg:flex-row lg:items-end lg:gap-12 lg:p-10",
      )}
    >
      <div className="flex-1">
        <p className="text-sm font-bold uppercase tracking-[0.14em] text-accent-700">{blogCategories[post.category].label}</p>
        <H className={cn("mt-3 text-primary-900", featured ? "text-3xl sm:text-4xl" : "text-2xl")}>
          <Link href={`/blog/${post.slug}`} className="after:absolute after:inset-0 after:rounded-card group-hover:underline group-hover:decoration-accent-400 group-hover:underline-offset-4">
            {frenchSpacing(post.title)}
          </Link>
        </H>
        {post.excerpt && <p className={cn("mt-3 text-secondary-800", featured && "text-lg")}>{frenchSpacing(post.excerpt)}</p>}
      </div>
      <div className={cn("mt-6 flex items-center justify-between gap-4", featured && "lg:mt-0 lg:flex-col lg:items-end")}>
        <PostMeta post={post} />
        <span aria-hidden="true" className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-50 text-primary-700 transition-colors group-hover:bg-primary-700 group-hover:text-white">
          <ArrowRight className="size-4" />
        </span>
      </div>
    </article>
  );
}
