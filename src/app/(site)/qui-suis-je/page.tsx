import type { Metadata } from "next";
import Image from "next/image";
import { BookOpen, Users, Zap } from "lucide-react";
import buste from "@/assets/vanessa-lefebvre-buste.jpg";
import { site } from "@/content/site";
import { Card, IconBadge } from "@/components/ui/card";
import { CheckList } from "@/components/ui/check-list";
import { PageHero } from "@/components/ui/page-hero";
import { Section, SectionHeading } from "@/components/ui/section";
import { ContactBand } from "@/components/contact-band";
import { JsonLd, absoluteUrl, authorLd, organizationLd } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Qui suis-je ?",
  description:
    "Vanessa Lefebvre, fondatrice d'Equilibris Consulting, diplômée en psychologie et en droit social. Une approche transversale, humaine et juridique.",
  alternates: { canonical: "/qui-suis-je" },
};

const dimensions = [
  {
    icon: <Users className="size-6" />,
    title: "Dimension psychologique",
    text: "Je m'appuie sur les sciences comportementales pour comprendre les dynamiques individuelles et collectives, identifier les leviers de motivation et accompagner le développement des potentiels.",
    items: [
      "Analyse des comportements et des interactions",
      "Développement des compétences relationnelles",
      "Accompagnement des transformations personnelles",
      "Prévention des risques psychosociaux",
    ],
  },
  {
    icon: <BookOpen className="size-6" />,
    title: "Dimension juridique",
    text: "J'intègre systématiquement le cadre légal dans mes interventions pour garantir la conformité des actions et sécuriser les pratiques RH et managériales.",
    items: [
      "Respect du cadre légal du travail",
      "Sécurisation des pratiques managériales",
      "Anticipation des risques juridiques",
      "Conseil sur les obligations légales",
    ],
  },
];

export default function QuiSuisJePage() {
  return (
    <>
      <PageHero
        eyebrow="Qui suis-je ?"
        title={site.founder}
        intro="Mon parcours et mon approche, à la croisée de la psychologie et du droit social."
      />

      <Section aria-labelledby="parcours-titre">
        <div className="grid items-start gap-12 lg:grid-cols-[1.2fr_0.8fr] lg:gap-20">
          <div>
            <SectionHeading id="parcours-titre" eyebrow="Parcours" title={`Fondatrice d'${site.name}`} />
            <div className="mt-6 space-y-5 text-lg text-secondary-800">
              <p>
                Diplômée en psychologie et en droit social, j&apos;accompagne les
                entreprises et leurs collaborateurs dans leurs transformations et
                leurs problématiques humaines.
              </p>
              <p>
                Mon parcours m&apos;a permis de développer une expertise à
                l&apos;intersection de la psychologie et du droit, pour aborder les
                situations professionnelles dans leur globalité, tant sur le plan
                humain que juridique.
              </p>
              <p>
                Cette double compétence est au cœur de mon approche : comprendre les
                enjeux psychologiques tout en maîtrisant le cadre légal, pour
                proposer des solutions pragmatiques, éthiques et durables.
              </p>
            </div>
          </div>
          <div className="relative mx-auto w-full max-w-sm">
            <div aria-hidden="true" className="absolute -left-4 -top-4 h-full w-full rounded-[2rem] bg-primary-200" />
            <Image
              src={buste}
              alt={`Portrait de ${site.founder}`}
              placeholder="blur"
              sizes="(min-width: 1024px) 384px, 90vw"
              className="relative aspect-[3/4] w-full rounded-[2rem] object-cover object-top shadow-card"
            />
          </div>
        </div>
      </Section>

      <Section tone="rose" aria-labelledby="approche-titre">
        <SectionHeading
          id="approche-titre"
          eyebrow="Mon approche"
          title="Une approche transversale"
          intro="À la croisée de la psychologie du travail, du coaching et du droit social."
        />
        <div className="mt-12 grid gap-6 md:grid-cols-2">
          {dimensions.map((d) => (
            <Card key={d.title}>
              <div className="flex items-center gap-4">
                <IconBadge>{d.icon}</IconBadge>
                <h3 className="text-2xl text-primary-900">{d.title}</h3>
              </div>
              <p className="mt-4 text-secondary-800">{d.text}</p>
              <CheckList items={d.items} className="mt-5" />
            </Card>
          ))}
        </div>

        <div className="mt-6 rounded-card bg-primary-800 p-6 text-white shadow-card sm:p-10">
          <div className="flex items-center gap-4">
            <span className="inline-flex size-12 items-center justify-center rounded-full bg-primary-700 text-accent-300">
              <Zap aria-hidden="true" className="size-6" />
            </span>
            <h3 className="text-2xl text-accent-300 sm:text-3xl">L&apos;approche {site.name}</h3>
          </div>
          <p className="mt-4 max-w-3xl text-lg text-primary-100">
            La combinaison de ces deux dimensions permet d&apos;aborder chaque
            situation sous un angle complet et de proposer des solutions
            pertinentes, durables et conformes.
          </p>
          <div className="mt-8 grid gap-8 md:grid-cols-2">
            <div>
              <h4 className="font-bold text-white">Points forts</h4>
              <CheckList
                inverted
                className="mt-4"
                items={[
                  "Double regard humain et juridique, pour des actions bienveillantes et rigoureuses",
                  "Expérience de terrain, avec une approche concrète des problématiques vécues",
                  "Écoute, engagement et pragmatisme, dans une logique de résultats durables",
                ]}
              />
            </div>
            <div>
              <h4 className="font-bold text-white">Bénéfices pour vous</h4>
              <CheckList
                inverted
                className="mt-4"
                items={[
                  "Économie de temps et d'énergie",
                  "Réduction des risques juridiques",
                  "Amélioration durable du climat social",
                ]}
              />
            </div>
          </div>
        </div>
      </Section>

      <ContactBand />

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "ProfilePage",
              url: absoluteUrl("/qui-suis-je"),
              inLanguage: "fr-FR",
              mainEntity: { "@id": absoluteUrl("/qui-suis-je#vanessa") },
            },
            authorLd(),
            organizationLd(),
          ],
        }}
      />
    </>
  );
}
