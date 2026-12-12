import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { CalendarCheck, ChevronRight, Phone } from "lucide-react";
import portrait from "@/assets/vanessa-lefebvre-buste.jpg";
import { blogCategories } from "@/content/blog";
import { site } from "@/content/site";
import { frenchSpacing, parseMarkdown, readingMinutes, type Block } from "@/lib/blog/markdown";
import { getPublishedBySlug, listPublished, relatedPosts, type PublicPost } from "@/lib/blog/posts";
import { JsonLd, absoluteUrl, authorLd, organizationLd } from "@/lib/seo";
import { PostCard, PostMeta } from "@/components/blog/post-card";
import { InlineCta, Prose } from "@/components/blog/prose";
import { ContactBand } from "@/components/contact-band";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";

/*
 * Articles publiés prérendus au build ; un article publié ensuite est rendu à la première visite
 * puis gardé en cache (étiquette « blog », invalidée par le back-office).
 * Avec Cache Components, la liste ne doit pas être vide : un slug factice sert de témoin.
 */
export async function generateStaticParams() {
  const posts = await listPublished();
  return posts.length ? posts.map((p) => ({ slug: p.slug })) : [{ slug: "aucun-article" }];
}

async function load(slug: string): Promise<PublicPost> {
  const found = await getPublishedBySlug(slug);
  if (!found) notFound();
  if ("redirect" in found) permanentRedirect(`/blog/${found.redirect}`);
  return found.post;
}

export async function generateMetadata({ params }: PageProps<"/blog/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const found = await getPublishedBySlug(slug);
  if (!found || !("post" in found)) return { title: "Article introuvable", robots: { index: false } };
  const p = found.post;
  const url = `/blog/${p.slug}`;
  return {
    title: { absolute: p.seo_title ? `${p.seo_title} · ${site.name}` : `${p.title} · ${site.name}` },
    description: p.excerpt,
    alternates: { canonical: url },
    authors: [{ name: site.founder, url: "/qui-suis-je" }],
    openGraph: {
      type: "article",
      url,
      title: p.seo_title ?? p.title,
      description: p.excerpt,
      publishedTime: p.published_at,
      modifiedTime: p.modified_at,
      authors: [site.founder],
      section: blogCategories[p.category].label,
    },
    twitter: { card: "summary_large_image", title: p.seo_title ?? p.title, description: p.excerpt },
  };
}

/*
 * Le slug est lu hors de tout <Suspense> : une adresse inconnue répond donc une vraie 404
 * (et une ancienne adresse une redirection 308) au lieu d'une page 200 au contenu « introuvable ».
 * Rendu bloquant assumé : les articles sont en cache, la réponse reste rapide.
 */
export const instant = false;

export default async function ArticlePage({ params }: PageProps<"/blog/[slug]">) {
  const { slug } = await params;
  return <Article post={await load(slug)} />;
}

async function Article({ post }: { post: PublicPost }) {
  const blocks = parseMarkdown(post.body);
  const minutes = readingMinutes(post.body);
  const toc = blocks.filter((b): b is Extract<Block, { id: string }> => b.t === "h2");
  const hasCta = blocks.some((b) => b.t === "cta");
  const related = await relatedPosts(post);
  const category = blogCategories[post.category];
  const url = absoluteUrl(`/blog/${post.slug}`);

  return (
    <>
      <article aria-labelledby="article-titre">
        <header className="border-b border-line/60 bg-gradient-to-b from-primary-50 to-canvas">
          <Container className="max-w-4xl pb-12 pt-10 sm:pb-16 sm:pt-14">
            <nav aria-label="Fil d'Ariane">
              <ol className="flex flex-wrap items-center gap-1 text-sm text-ink-muted">
                <li className="flex items-center gap-1">
                  <Link href="/" className="hover:text-primary-800 hover:underline">Accueil</Link>
                  <ChevronRight aria-hidden="true" className="size-3.5" />
                </li>
                <li className="flex items-center gap-1">
                  <Link href="/blog" className="hover:text-primary-800 hover:underline">Blog</Link>
                  <ChevronRight aria-hidden="true" className="size-3.5" />
                </li>
                <li className="font-bold text-accent-700">{category.label}</li>
              </ol>
            </nav>
            <h1 id="article-titre" className="mt-6 text-4xl wrap-anywhere text-primary-900 sm:text-5xl">
              {frenchSpacing(post.title)}
            </h1>
            {post.excerpt && <p className="mt-5 max-w-3xl text-xl leading-relaxed wrap-anywhere text-secondary-800">{frenchSpacing(post.excerpt)}</p>}
            <div className="mt-8 flex items-center gap-4">
              <Image src={portrait} alt="" width={48} height={48} className="size-12 rounded-full object-cover object-top" />
              <div>
                <p className="font-bold text-ink">
                  <Link href="/qui-suis-je" rel="author" className="hover:underline">{site.founder}</Link>
                </p>
                <PostMeta post={{ published_at: post.published_at, minutes }} />
              </div>
            </div>
          </Container>
        </header>

        <Container className="grid max-w-6xl gap-12 py-12 sm:py-16 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-16">
          <div className="mx-auto w-full max-w-[44rem] lg:mx-0">
            {toc.length >= 3 && (
              <nav aria-labelledby="sommaire-titre" className="mb-10 rounded-card border border-line/70 bg-surface p-6 lg:hidden">
                <h2 id="sommaire-titre" className="font-display text-xl text-primary-900">Au sommaire</h2>
                <ol className="mt-3 space-y-2 text-[0.95rem]">
                  {toc.map((h) => (
                    <li key={h.id}>
                      <a href={`#${h.id}`} className="text-primary-800 hover:underline">{h.text}</a>
                    </li>
                  ))}
                </ol>
              </nav>
            )}
            <Prose blocks={blocks} />
            {!hasCta && <InlineCta kind="rendez-vous" />}
            <p className="mt-10 border-t border-line/70 pt-6 text-sm text-ink-muted">
              Cet article donne des repères généraux. Chaque situation est particulière : pour un avis adapté à la vôtre,{" "}
              <Link href="/contact" className="font-bold text-primary-800 underline underline-offset-2">contactez-moi</Link>.
            </p>
          </div>

          <aside className="space-y-6 lg:sticky lg:top-28 lg:self-start" aria-label="À propos et rendez-vous">
            {toc.length >= 3 && (
              <nav aria-labelledby="sommaire-lateral" className="hidden lg:block">
                <h2 id="sommaire-lateral" className="text-xs font-bold uppercase tracking-[0.14em] text-accent-700">Au sommaire</h2>
                <ol className="mt-3 space-y-2 border-l-2 border-line text-sm">
                  {toc.map((h) => (
                    <li key={h.id}>
                      <a href={`#${h.id}`} className="-ml-0.5 block border-l-2 border-transparent pl-3 text-secondary-700 hover:border-accent-400 hover:text-primary-900">
                        {h.text}
                      </a>
                    </li>
                  ))}
                </ol>
              </nav>
            )}
            <div className="rounded-card bg-primary-800 p-6 text-white">
              <p className="font-display text-2xl text-accent-300">Besoin d&apos;en parler ?</p>
              <p className="mt-2 text-sm text-primary-100">
                {site.founder}, coach en psychologie du travail et conseil en droit social, à {site.location.city} et en visio.
              </p>
              <ButtonLink href="/rendez-vous" variant="rose" className="mt-5 w-full">
                <CalendarCheck aria-hidden="true" className="size-4" /> Prendre rendez-vous
              </ButtonLink>
              <a href={site.phone.href} className="mt-3 flex items-center justify-center gap-2 text-sm font-bold text-primary-100 hover:text-white">
                <Phone aria-hidden="true" className="size-4" /> {site.phone.display}
              </a>
            </div>
          </aside>
        </Container>
      </article>

      {related.length > 0 && (
        <section aria-labelledby="a-lire-titre" className="bg-primary-50 py-16 sm:py-20">
          <Container>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h2 id="a-lire-titre" className="text-3xl text-primary-900 sm:text-4xl">À lire aussi</h2>
              <Link href="/blog" className="font-bold text-primary-800 hover:underline">Tous les articles</Link>
            </div>
            <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {related.map((p) => (
                <PostCard key={p.id} post={p} headingLevel="h3" />
              ))}
            </div>
          </Container>
        </section>
      )}

      <ContactBand />

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            organizationLd(),
            authorLd(),
            {
              "@type": "BlogPosting",
              "@id": `${url}#article`,
              mainEntityOfPage: url,
              url,
              headline: post.title,
              description: post.excerpt,
              articleSection: category.label,
              inLanguage: "fr-FR",
              datePublished: post.published_at,
              dateModified: post.modified_at,
              timeRequired: `PT${minutes}M`,
              author: { "@id": absoluteUrl("/qui-suis-je#vanessa") },
              publisher: { "@id": absoluteUrl("/#cabinet") },
              isPartOf: { "@id": absoluteUrl("/blog#blog") },
            },
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "Accueil", item: absoluteUrl("/") },
                { "@type": "ListItem", position: 2, name: "Blog", item: absoluteUrl("/blog") },
                { "@type": "ListItem", position: 3, name: post.title, item: url },
              ],
            },
          ],
        }}
      />
    </>
  );
}
