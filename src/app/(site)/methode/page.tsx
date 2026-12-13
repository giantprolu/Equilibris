import type { Metadata } from "next";
import { Clock, Compass, CreditCard, MapPin, Users } from "lucide-react";
import { interventionFormats, methodSteps } from "@/content/services";
import { Card, IconBadge } from "@/components/ui/card";
import { CheckList } from "@/components/ui/check-list";
import { PageHero } from "@/components/ui/page-hero";
import { Section, SectionHeading } from "@/components/ui/section";
import { ContactBand } from "@/components/contact-band";

export const metadata: Metadata = {
  title: "Méthode",
  description:
    "Diagnostic, conception, intervention, évaluation : une démarche structurée et sur mesure, dans vos locaux, au cabinet d'Englos ou à distance.",
  alternates: { canonical: "/methode" },
};

const formatIcons = {
  format: <Users className="size-6" />,
  duree: <Clock className="size-6" />,
  lieu: <MapPin className="size-6" />,
  tarifs: <CreditCard className="size-6" />,
} as const;

export default function MethodePage() {
  return (
    <>
      <PageHero
        eyebrow="Méthode"
        title="Une démarche structurée et sur mesure"
        intro="Une méthodologie qui place l'humain au centre tout en garantissant le respect du cadre légal, en quatre étapes clés pour des résultats durables et mesurables."
      />

      <Section aria-labelledby="etapes-titre">
        <SectionHeading id="etapes-titre" eyebrow="Les étapes" title="Quatre étapes, un fil conducteur" />
        <ol className="relative mt-12 space-y-6 before:absolute before:bottom-8 before:left-6 before:top-8 before:w-px before:bg-primary-200 sm:before:left-7">
          {methodSteps.map((step, i) => (
            <li key={step.title} className="relative flex gap-5 sm:gap-8">
              <span className="relative z-10 flex size-12 shrink-0 items-center justify-center rounded-full bg-primary-700 font-display text-xl text-white sm:size-14 sm:text-2xl">
                {i + 1}
              </span>
              <Card className="flex-1">
                <h3 className="text-2xl text-primary-900">
                  <span className="sr-only">Étape {i + 1} : </span>
                  {step.title}
                </h3>
                <p className="mt-2 text-secondary-800">{step.description}</p>
              </Card>
            </li>
          ))}
        </ol>
      </Section>

      <Section tone="dark" aria-labelledby="transversal-titre">
        <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
          <div>
            <span className="inline-flex size-12 items-center justify-center rounded-full bg-primary-700 text-accent-300">
              <Compass aria-hidden="true" className="size-6" />
            </span>
            <SectionHeading
              id="transversal-titre"
              inverted
              title="La valeur ajoutée : l'approche transversale"
              intro="Les dimensions psychologiques et juridiques sont intégrées à chaque étape du processus."
            />
          </div>
          <div className="grid gap-8 sm:grid-cols-2">
            <div>
              <h3 className="text-2xl text-accent-300">Sur le plan psychologique</h3>
              <CheckList
                inverted
                className="mt-4"
                items={[
                  "Comprendre les comportements et les motivations",
                  "Développer le potentiel individuel et collectif",
                  "Favoriser le bien-être et l'engagement",
                ]}
              />
            </div>
            <div>
              <h3 className="text-2xl text-accent-300">Sur le plan juridique</h3>
              <CheckList
                inverted
                className="mt-4"
                items={[
                  "Sécuriser les pratiques et les décisions",
                  "Anticiper et prévenir les risques légaux",
                  "Garantir la conformité des actions engagées",
                ]}
              />
            </div>
          </div>
        </div>
      </Section>

      <Section aria-labelledby="modalites-titre">
        <SectionHeading id="modalites-titre" eyebrow="Modalités" title="Modalités d'intervention" />
        <ul className="mt-12 grid gap-6 md:grid-cols-2">
          {interventionFormats.map((f) => (
            <Card as="li" key={f.key}>
              <div className="flex items-center gap-4">
                <IconBadge>{formatIcons[f.key]}</IconBadge>
                <h3 className="text-2xl text-primary-900">{f.title}</h3>
              </div>
              <p className="mt-4 text-ink-muted">{f.description}</p>
              <CheckList items={f.details} className="mt-5" />
            </Card>
          ))}
        </ul>
      </Section>

      <ContactBand />
    </>
  );
}
