import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/lib/booking/db";
import type { BlogCategory } from "@/content/blog";

/*
 * Lecture publique des articles. Tout est mis en cache (étiquette « blog ») : le back-office
 * l'invalide à chaque enregistrement, et la durée « hours » fait apparaître une publication
 * programmée au plus tard une heure après sa date.
 */

export const BLOG_TAG = "blog";

export type PublicPost = {
  id: string;
  slug: string;
  title: string;
  seo_title: string | null;
  excerpt: string;
  category: BlogCategory;
  body: string;
  published_at: string;
  modified_at: string;
};

export type PostSummary = Omit<PublicPost, "body"> & { minutes: number };

type Row = Omit<PublicPost, "published_at" | "modified_at"> & {
  published_at: Date;
  modified_at: Date;
  words?: number;
};

const toPost = (r: Row): PublicPost => ({
  id: r.id,
  slug: r.slug,
  title: r.title,
  seo_title: r.seo_title,
  excerpt: r.excerpt,
  category: r.category,
  body: r.body,
  published_at: new Date(r.published_at).toISOString(),
  modified_at: new Date(r.modified_at).toISOString(),
});

const toSummary = (r: Row): PostSummary => {
  const { body: _body, ...rest } = toPost({ ...r, body: "" });
  void _body;
  return { ...rest, minutes: Math.max(1, Math.round((r.words ?? 0) / 220)) };
};

// Sans base (build local sans DATABASE_URL), le blog est simplement vide.
const hasDb = () => Boolean(process.env.DATABASE_URL);

/**
 * Tant que db/004_blog.sql n'a pas été exécuté, la table n'existe pas : le blog reste vide
 * au lieu de faire échouer le build et tout le site. Les autres erreurs remontent.
 */
async function orEmptyIfNoTable<T>(query: () => Promise<T>, empty: T): Promise<T> {
  try {
    return await query();
  } catch (err) {
    if (typeof err === "object" && err !== null && (err as { code?: string }).code === "42P01") {
      console.warn("[blog] table blog_posts absente : exécuter db/004_blog.sql");
      return empty;
    }
    throw err;
  }
}

export async function listPublished(): Promise<PostSummary[]> {
  "use cache";
  cacheTag(BLOG_TAG);
  cacheLife("hours");
  if (!hasDb()) return [];
  const rows = await orEmptyIfNoTable(async () => (await db()`
    SELECT id, slug, title, seo_title, excerpt, category, published_at,
           greatest(published_at, coalesce(content_updated_at, published_at)) AS modified_at,
           coalesce(array_length(regexp_split_to_array(trim(body), '\s+'), 1), 0) AS words
    FROM blog_posts
    WHERE status = 'published' AND published_at <= now()
    ORDER BY published_at DESC`) as Row[], []);
  return rows.map(toSummary);
}

export type SlugLookup = { post: PublicPost } | { redirect: string } | null;

export async function getPublishedBySlug(slug: string): Promise<SlugLookup> {
  "use cache";
  cacheTag(BLOG_TAG);
  cacheLife("hours");
  if (!hasDb() || !/^[a-z0-9-]{1,90}$/.test(slug)) return null;
  return orEmptyIfNoTable(() => findBySlug(slug), null);
}

async function findBySlug(slug: string): Promise<SlugLookup> {
  const sql = db();
  const rows = (await sql`
    SELECT id, slug, title, seo_title, excerpt, category, body, published_at,
           greatest(published_at, coalesce(content_updated_at, published_at)) AS modified_at
    FROM blog_posts
    WHERE slug = ${slug} AND status = 'published' AND published_at <= now()`) as Row[];
  if (rows[0]) return { post: toPost(rows[0]) };
  const moved = (await sql`
    SELECT p.slug FROM blog_redirects r JOIN blog_posts p ON p.id = r.post_id
    WHERE r.old_slug = ${slug} AND p.status = 'published' AND p.published_at <= now()`) as { slug: string }[];
  return moved[0] ? { redirect: moved[0].slug } : null;
}

/** Articles à suggérer en fin de lecture : même rubrique d'abord, puis les plus récents. */
export async function relatedPosts(post: Pick<PublicPost, "id" | "category">, limit = 3): Promise<PostSummary[]> {
  const all = await listPublished();
  const others = all.filter((p) => p.id !== post.id);
  return [...others.filter((p) => p.category === post.category), ...others.filter((p) => p.category !== post.category)].slice(0, limit);
}
