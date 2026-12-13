import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  GraduationCap,
  HeartHandshake,
  MapPin,
  Users,
} from "lucide-react";
import portrait from "@/assets/vanessa-lefebvre-portrait.jpg";
import buste from "@/assets/vanessa-lefebvre-buste.jpg";
import { faq } from "@/content/faq";
import { site } from "@/content/site";
import { methodSteps, services, type ServiceId } from "@/content/services";
import { ButtonLink } from "@/components/ui/button";
import { Card, IconBadge } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { Section, SectionHeading } from "@/components/ui/section";
import { ContactBand } from "@/components/contact-band";
import { JsonLd, authorLd, faqLd, organizationLd, websiteLd } from "@/lib/seo";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

const serviceIcons: Record<ServiceId, React.ReactNode> = {
  accompagnement: <Users className="size-6" />,
  conseil: <Briefcase className="size-6" />,
  formations: <BookOpen className="size-6" />,
};

const highlights = [
  {
    icon: <GraduationCap className="size-6" />,
    title: "Double expertise",
    text: "Diplômée en psychologie et en droit social.",
  },
  {
    icon: <HeartHandshake className="size-6" />,
    title: "Approche bienveillante",
    text: "Une écoute attentive au service de l'humain.",
  },
  {
    icon: <MapPin className="size-6" />,
    title: "Ancrée dans le Nord",
    text: "Cabinet à Englos, interventions dans la métropole lilloise et le Nord.",
  },
];

export default function HomePage() {
  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-b from-primary-50 to-canvas">
        <Container className="grid items-center gap-12 py-14 sm:py-20 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16">
          <div>
            <p className="mb-4 text-sm font-bold uppercase tracking-[0.14em] text-accent-700">
              Psychologie du travail · Coaching · Droit social
            </p>
            <h1 className="text-4xl text-primary-900 sm:text-5xl lg:text-6xl">
              Coach en psychologie <span className="text-primary-600">&amp;</span>{" "}
              conseil en droit social
            </h1>
            <p className="mt-6 max-w-xl text-lg text-secondary-700 sm:text-xl">
              Une approche unique combinant psychologie et droit social pour
              accompagner les organisations et leurs talents.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <ButtonLink href="/rendez-vous" size="lg">
                Prendre rendez-vous
              </ButtonLink>
              <ButtonLink href="/services" variant="secondary" size="lg">
                Découvrir les services
                <ArrowRight aria-hidden="true" className="size-4" />
              </ButtonLink>
            </div>
            <p className="mt-6 flex items-center gap-2 text-sm text-ink-muted">
              <MapPin aria-hidden="true" className="size-4 text-primary-600" />
              {site.location.short} · Nord (59)
            </p>
          </div>

          <div className="relative mx-auto w-full max-w-sm lg:max-w-none">
            <div
              aria-hidden="true"
              className="absolute -bottom-4 -right-4 h-full w-full rounded-[2rem] bg-accent-200"
            />
            <Image
              src={portrait}
              alt={`Portrait de ${site.founder}, fondatrice d'${site.name}`}
              priority
              placeholder="blur"
              sizes="(min-width: 1024px) 460px, (min-width: 640px) 384px, 90vw"
              className="relative aspect-[4/5] w-full rounded-[2rem] object-cover object-top shadow-card"
            />
          </div>
        </Container>
      </section>

      {/* Points forts */}
      <section aria-label="Points forts" className="border-y border-line/60 bg-surface">
        <Container className="grid gap-8 py-10 sm:grid-cols-3">
          {highlights.map((h) => (
            <div key={h.title} className="flex gap-4">
              <IconBadge>{h.icon}</IconBadge>
              <div>
                <h2 className="font-sans text-base font-bold text-secondary-900">
                  {h.title}
                </h2>
                <p className="text-ink-muted">{h.text}</p>
              </div>
            </div>
          ))}
        </Container>
      </section>

      {/* Services */}
      <Section aria-labelledby="services-titre">
        <SectionHeading
          id="services-titre"
          eyebrow="Services"
          title="Des prestations adaptées à chaque situation"
          intro="Pour les organisations et leurs collaborateurs, avec une approche transversale alliant expertise psychologique et juridique."
        />
        <ul className="mt-12 grid gap-6 md:grid-cols-3">
          {services.map((s) => (
            <Card as="li" key={s.id} className="flex flex-col">
              <IconBadge tone="rose">{serviceIcons[s.id]}</IconBadge>
              <h3 className="mt-6 text-2xl text-primary-900">{s.title}</h3>
              <p className="mt-3 flex-1 text-ink-muted">{s.summary}</p>
              <Link
                href={`/services#${s.id}`}
                className="group mt-6 inline-flex items-center gap-2 font-bold text-primary-700 hover:text-primary-900"
              >
                En savoir plus
                <span className="sr-only"> sur {s.title}</span>
                <ArrowRight
                  aria-hidden="true"
                  className="size-4 transition-transform duration-200 group-hover:translate-x-1"
                />
              </Link>
            </Card>
          ))}
        </ul>
      </Section>

      {/* Méthode */}
      <Section tone="sage" aria-labelledby="methode-titre">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <SectionHeading
            id="methode-titre"
            eyebrow="Méthode"
            title="Une démarche en quatre étapes"
            intro="Une méthodologie qui place l'humain au centre tout en garantissant le respect du cadre légal."
          />
          <ButtonLink href="/methode" variant="secondary" className="self-start md:self-auto">
            Voir la méthode
          </ButtonLink>
        </div>
        <ol className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {methodSteps.map((step, i) => (
            <li key={step.title} className="rounded-card bg-surface p-6 shadow-card">
              <span className="font-display text-4xl text-accent-600" aria-hidden="true">
                {String(i + 1).padStart(2, "0")}
              </span>
              <h3 className="mt-3 text-xl text-primary-900">
                <span className="sr-only">Étape {i + 1} : </span>
                {step.title}
              </h3>
              <p className="mt-2 text-[0.95rem] text-ink-muted">{step.description}</p>
            </li>
          ))}
        </ol>
      </Section>

      {/* À propos */}
      <Section aria-labelledby="apropos-titre">
        <div className="grid items-center gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
          <figure className="relative mx-auto w-full max-w-sm">
            <Image
              src={buste}
              alt={`${site.founder} au cabinet`}
              placeholder="blur"
              sizes="(min-width: 1024px) 384px, 90vw"
              className="aspect-[3/4] w-full rounded-[2rem] object-cover object-top shadow-card"
            />
            <figcaption className="absolute -bottom-6 left-6 right-6 rounded-2xl bg-primary-800 p-5 font-display text-lg italic text-accent-200 shadow-card">
              « Le bien-être au travail est un équilibre à construire ensemble. »
            </figcaption>
          </figure>
          <div className="mt-6 lg:mt-0">
            <SectionHeading
              id="apropos-titre"
              eyebrow="Qui suis-je ?"
              title={site.founder}
            />
            <p className="mt-2 font-bold text-accent-700">
              Fondatrice d&apos;{site.name}
            </p>
            <p className="mt-6 text-lg text-secondary-800">
              Diplômée en psychologie et en droit social, j&apos;accompagne les
              entreprises et leurs collaborateurs dans leurs transformations et
              leurs problématiques humaines.
            </p>
            <p className="mt-4 text-secondary-800">
              Cette double compétence est au cœur de mon approche : comprendre les
              enjeux psychologiques tout en maîtrisant le cadre légal, pour proposer
              des solutions pragmatiques, éthiques et durables.
            </p>
            <ButtonLink href="/qui-suis-je" variant="secondary" className="mt-8">
              Découvrir mon parcours
            </ButtonLink>
          </div>
        </div>
      </Section>

      {/* Questions fréquentes : réponses courtes, reprises telles quelles par les moteurs et les IA. */}
      <Section tone="sage" aria-labelledby="faq-titre">
        <SectionHeading
          id="faq-titre"
          eyebrow="Questions fréquentes"
          title="Vos questions, en bref"
        />
        <div className="mt-12 grid gap-x-12 gap-y-10 md:grid-cols-2">
          {faq.map((f) => (
            <div key={f.question}>
              <h3 className="text-xl text-primary-900">{f.question}</h3>
              <p className="mt-3 text-secondary-800">{f.answer}</p>
            </div>
          ))}
        </div>
      </Section>

      <ContactBand />

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [organizationLd(), authorLd(), websiteLd(), faqLd(faq)],
        }}
      />
    </>
  );
}
