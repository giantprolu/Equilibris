import type { Metadata } from "next";
import { CalendarCheck } from "lucide-react";
import { blogIntro } from "@/content/blog";
import { site } from "@/content/site";
import { listPublished } from "@/lib/blog/posts";
import { JsonLd, absoluteUrl, authorLd, organizationLd } from "@/lib/seo";
import { PostCard } from "@/components/blog/post-card";
import { ContactBand } from "@/components/contact-band";
import { ButtonLink } from "@/components/ui/button";
import { PageHero } from "@/components/ui/page-hero";
import { Section } from "@/components/ui/section";

export const metadata: Metadata = {
  title: "Blog : psychologie du travail et droit social",
  description: blogIntro.description,
  alternates: { canonical: "/blog", types: { "application/rss+xml": [{ url: "/blog/rss.xml", title: `Blog ${site.name}` }] } },
  openGraph: { type: "website", url: "/blog", title: `Blog · ${site.name}`, description: blogIntro.description },
};

export default async function BlogPage() {
  const posts = await listPublished();
  const [first, ...rest] = posts;

  return (
    <>
      <PageHero eyebrow={blogIntro.title} title={blogIntro.heading} intro={blogIntro.intro} />

      <Section aria-labelledby="articles-titre">
        <h2 id="articles-titre" className="sr-only">
          Tous les articles
        </h2>
        {!first ? (
          <div className="mx-auto max-w-xl text-center">
            <p className="font-display text-3xl text-primary-900">Les premiers articles arrivent bientôt.</p>
            <p className="mt-4 text-lg text-ink-muted">
              En attendant, vous pouvez me poser directement votre question ou réserver un premier échange.
            </p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <ButtonLink href="/rendez-vous">
                <CalendarCheck aria-hidden="true" className="size-4" /> Prendre rendez-vous
              </ButtonLink>
              <ButtonLink href="/contact" variant="secondary">
                Me contacter
              </ButtonLink>
            </div>
          </div>
        ) : (
          <div className="grid gap-6">
            <PostCard post={first} featured />
            {rest.length > 0 && (
              <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {rest.map((p) => (
                  <PostCard key={p.id} post={p} />
                ))}
              </div>
            )}
          </div>
        )}
      </Section>

      <ContactBand />

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            organizationLd(),
            authorLd(),
            {
              "@type": "Blog",
              "@id": absoluteUrl("/blog#blog"),
              url: absoluteUrl("/blog"),
              name: `Blog ${site.name}`,
              description: blogIntro.description,
              inLanguage: "fr-FR",
              publisher: { "@id": absoluteUrl("/#cabinet") },
              blogPost: posts.slice(0, 20).map((p) => ({
                "@type": "BlogPosting",
                headline: p.title,
                url: absoluteUrl(`/blog/${p.slug}`),
                datePublished: p.published_at,
              })),
            },
          ],
        }}
      />
    </>
  );
}
