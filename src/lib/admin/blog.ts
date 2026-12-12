import "server-only";
import { db } from "@/lib/booking/db";
import { isBlogCategory, type BlogCategory } from "@/content/blog";
import { slugify } from "@/lib/blog/markdown";

export type AdminPost = {
  id: string;
  created_at: Date;
  updated_at: Date;
  slug: string;
  title: string;
  excerpt: string;
  seo_title: string | null;
  category: BlogCategory;
  body: string;
  status: "draft" | "published";
  published_at: Date | null;
  content_updated_at: Date | null;
};

export type PostInput = {
  title: string;
  slug: string;
  excerpt: string;
  seo_title: string | null;
  category: BlogCategory;
  body: string;
  /** Date de publication voulue (AAAA-MM-JJ, heure de Paris), ou null = maintenant à la publication. */
  publish_on: string | null;
};

export const POST_STATUS = { draft: "Brouillon", published: "Publié" } as const;

export async function listPosts(): Promise<AdminPost[]> {
  return (await db()`
    SELECT * FROM blog_posts
    ORDER BY (status = 'draft') DESC, coalesce(published_at, updated_at) DESC`) as AdminPost[];
}

export async function getPost(id: string): Promise<AdminPost | null> {
  const rows = (await db()`SELECT * FROM blog_posts WHERE id = ${id}`) as AdminPost[];
  return rows[0] ?? null;
}

const str = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return typeof v === "string" ? v.trim() : "";
};

export function parsePostForm(fd: FormData): { ok: true; data: PostInput } | { ok: false; error: string } {
  const title = str(fd, "title").replace(/\s+/g, " ");
  const slug = slugify(str(fd, "slug") || title);
  const excerpt = str(fd, "excerpt").replace(/\s+/g, " ");
  const seo = str(fd, "seo_title").replace(/\s+/g, " ");
  const category = str(fd, "category");
  const body = (typeof fd.get("body") === "string" ? String(fd.get("body")) : "").replace(/\r\n?/g, "\n").trimEnd();
  const publishOn = str(fd, "publish_on");

  if (!title) return { ok: false, error: "Le titre est obligatoire." };
  if (title.length > 160) return { ok: false, error: "Le titre dépasse 160 caractères." };
  if (!slug) return { ok: false, error: "L'adresse de l'article doit contenir au moins une lettre ou un chiffre." };
  if (excerpt.length > 320) return { ok: false, error: "Le chapô dépasse 320 caractères." };
  if (seo.length > 70) return { ok: false, error: "Le titre pour Google dépasse 70 caractères." };
  if (!isBlogCategory(category)) return { ok: false, error: "Choisissez une rubrique." };
  if (body.length > 100_000) return { ok: false, error: "Le texte est trop long." };
  if (publishOn && !/^\d{4}-\d{2}-\d{2}$/.test(publishOn)) return { ok: false, error: "Date de publication invalide." };

  return { ok: true, data: { title, slug, excerpt, seo_title: seo || null, category, body, publish_on: publishOn || null } };
}

/** Problèmes qui empêchent la publication (un brouillon peut rester incomplet). */
export function publishProblems(p: Pick<PostInput, "excerpt" | "body">): string[] {
  const issues: string[] = [];
  if (p.excerpt.length < 50) issues.push("le chapô (au moins 50 caractères : il sert de description dans Google)");
  if (p.body.trim().split(/\s+/).length < 150) issues.push("le texte (au moins 150 mots)");
  return issues;
}

export class DuplicateSlug extends Error {}

function isUniqueViolation(err: unknown): boolean {
  return typeof err === "object" && err !== null && "code" in err && (err as { code: string }).code === "23505";
}

// Minuit, heure de Paris, du jour choisi ; aujourd'hui ou passé → maintenant (garde l'heure réelle).
const publishAt = (day: string | null) =>
  day ? db()`SELECT CASE WHEN ${day}::date <= (now() AT TIME ZONE 'Europe/Paris')::date THEN NULL
                ELSE (${day}::date::timestamp AT TIME ZONE 'Europe/Paris') END AS at` : null;

export async function createPost(d: PostInput): Promise<string> {
  try {
    const rows = await db()`
      INSERT INTO blog_posts (title, slug, excerpt, seo_title, category, body)
      VALUES (${d.title}, ${d.slug}, ${d.excerpt}, ${d.seo_title}, ${d.category}, ${d.body})
      RETURNING id`;
    return rows[0].id as string;
  } catch (err) {
    if (isUniqueViolation(err)) throw new DuplicateSlug();
    throw err;
  }
}

/**
 * Enregistre le contenu. `publish` : true publie (ou garde publié), false repasse en brouillon,
 * undefined ne change pas le statut.
 */
export async function updatePost(id: string, d: PostInput, publish?: boolean): Promise<void> {
  const sql = db();
  const current = await getPost(id);
  if (!current) throw new Error("Article introuvable");
  const status = publish === undefined ? current.status : publish ? "published" : "draft";

  let publishedAt: Date | null = current.published_at;
  if (status === "published") {
    const scheduled = d.publish_on ? (((await publishAt(d.publish_on)) as { at: Date | null }[])[0].at) : null;
    if (d.publish_on) publishedAt = scheduled ?? (current.published_at && current.published_at <= new Date() ? current.published_at : new Date());
    else if (!current.published_at || current.status === "draft" || current.published_at > new Date()) publishedAt = new Date();
  }
  const changed =
    current.status === "published" &&
    status === "published" &&
    (current.body !== d.body || current.title !== d.title || current.excerpt !== d.excerpt);

  try {
    await sql`
      UPDATE blog_posts SET
        title = ${d.title}, slug = ${d.slug}, excerpt = ${d.excerpt}, seo_title = ${d.seo_title},
        category = ${d.category}, body = ${d.body}, status = ${status},
        published_at = ${publishedAt},
        content_updated_at = CASE WHEN ${changed} THEN now() ELSE content_updated_at END
      WHERE id = ${id}`;
  } catch (err) {
    if (isUniqueViolation(err)) throw new DuplicateSlug();
    throw err;
  }
}

export async function deletePost(id: string): Promise<void> {
  await db()`DELETE FROM blog_posts WHERE id = ${id}`;
}
