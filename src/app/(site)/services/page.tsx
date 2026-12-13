import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import { services } from "@/content/services";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CheckList } from "@/components/ui/check-list";
import { PageHero } from "@/components/ui/page-hero";
import { Section } from "@/components/ui/section";
import { ContactBand } from "@/components/contact-band";
import { JsonLd, absoluteUrl, organizationLd } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Services",
  description:
    "Accompagnement individuel et collectif, conseil RH et droit social, formations et sensibilisations : les services d'Equilibris Consulting dans le Nord.",
  alternates: { canonical: "/services" },
};

export default function ServicesPage() {
  return (
    <>
      <PageHero
        eyebrow="Services"
        title="Coaching en psychologie & conseil en droit social"
        intro="Une approche qui intègre psychologie et droit pour répondre de manière globale aux défis des organisations et de leurs collaborateurs."
      />

      <nav aria-label="Sur cette page" className="border-b border-line/60 bg-surface">
        <ul className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-5 py-3 sm:px-8">
          {services.map((s) => (
            <li key={s.id} className="shrink-0">
              <a
                href={`#${s.id}`}
                className="inline-flex min-h-11 items-center rounded-full px-4 text-sm font-bold text-secondary-700 hover:bg-primary-50 hover:text-primary-900"
              >
                {s.title}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      {services.map((s, i) => (
        <Section
          key={s.id}
          id={s.id}
          tone={i % 2 === 1 ? "sage" : "canvas"}
          aria-labelledby={`${s.id}-titre`}
        >
          <div className="grid gap-10 lg:grid-cols-[1fr_1.1fr] lg:gap-16">
            <div className="lg:sticky lg:top-28 lg:self-start">
              <p className="font-display text-5xl text-accent-600" aria-hidden="true">
                {String(i + 1).padStart(2, "0")}
              </p>
              <h2 id={`${s.id}-titre`} className="mt-2 text-3xl text-primary-900 sm:text-4xl">
                {s.title}
              </h2>
              <div className="mt-6 space-y-4 text-lg text-secondary-800">
                {s.description.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </div>
              <ButtonLink href="/contact" className="mt-8">
                Demander un devis
                <ArrowRight aria-hidden="true" className="size-4" />
              </ButtonLink>
            </div>
            <div className="grid gap-6">
              <Card>
                <h3 className="text-2xl text-primary-900">Prestations</h3>
                <CheckList items={s.offerings} className="mt-5" />
              </Card>
              <Card className="border-accent-200 bg-accent-50">
                <h3 className="text-2xl text-primary-900">Bénéfices</h3>
                <CheckList items={s.benefits} className="mt-5" />
              </Card>
            </div>
          </div>
        </Section>
      ))}

      <ContactBand />

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            organizationLd(),
            ...services.map((s) => ({
              "@type": "Service",
              "@id": absoluteUrl(`/services#${s.id}`),
              name: s.title,
              description: s.description.join(" "),
              url: absoluteUrl(`/services#${s.id}`),
              provider: { "@id": absoluteUrl("/#cabinet") },
              areaServed: "Métropole lilloise, Nord (59)",
              inLanguage: "fr-FR",
            })),
          ],
        }}
      />
    </>
  );
}
