import type { Metadata } from "next";
import { CalendarClock, Mail, MapPin, Phone } from "lucide-react";
import { site } from "@/content/site";
import { ButtonLink } from "@/components/ui/button";
import { Card, IconBadge } from "@/components/ui/card";
import { PageHero } from "@/components/ui/page-hero";
import { Section } from "@/components/ui/section";
import { ContactForm } from "@/components/contact/contact-form";

export const metadata: Metadata = {
  title: "Contact",
  description:
    "Contactez Equilibris Consulting pour échanger sur vos besoins : coaching, conseil RH et droit social, formations. Cabinet à Englos, métropole lilloise.",
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  return (
    <>
      <PageHero
        eyebrow="Contact"
        title="Échangeons sur votre situation"
        intro="Décrivez votre besoin en quelques mots : je vous réponds rapidement pour convenir d'un premier échange."
      />
      <Section>
        <div className="grid gap-10 lg:grid-cols-[1.4fr_0.9fr]">
          <Card>
            <h2 className="text-3xl text-primary-900">Écrire un message</h2>
            <p className="mt-2 text-ink-muted">
              Les champs marqués d&apos;un <span className="text-accent-700">*</span> sont obligatoires.
            </p>
            <div className="mt-8">
              <ContactForm />
            </div>
          </Card>

          <div className="space-y-6">
            <Card>
              <h2 className="text-2xl text-primary-900">Coordonnées</h2>
              <ul className="mt-6 space-y-5">
                <li className="flex gap-4">
                  <IconBadge><Phone className="size-5" /></IconBadge>
                  <div>
                    <p className="font-bold text-secondary-900">Téléphone</p>
                    <a href={site.phone.href} className="text-primary-700 underline-offset-4 hover:underline">
                      {site.phone.display}
                    </a>
                  </div>
                </li>
                <li className="flex gap-4">
                  <IconBadge><Mail className="size-5" /></IconBadge>
                  <div className="min-w-0">
                    <p className="font-bold text-secondary-900">Email</p>
                    <a href={`mailto:${site.email}`} className="break-all text-primary-700 underline-offset-4 hover:underline">
                      {site.email}
                    </a>
                  </div>
                </li>
                <li className="flex gap-4">
                  <IconBadge><MapPin className="size-5" /></IconBadge>
                  <div>
                    <p className="font-bold text-secondary-900">Cabinet</p>
                    <p className="text-secondary-800">
                      {site.location.city}, {site.location.area}
                    </p>
                    <p className="text-sm text-ink-muted">
                      Interventions dans le Nord et à distance.
                    </p>
                  </div>
                </li>
              </ul>
            </Card>
            <Card className="border-accent-200 bg-accent-50">
              <div className="flex items-center gap-4">
                <IconBadge tone="rose"><CalendarClock className="size-5" /></IconBadge>
                <h2 className="text-2xl text-primary-900">Besoin d&apos;un rendez-vous rapide ?</h2>
              </div>
              <p className="mt-4 text-secondary-800">
                Choisissez directement un créneau en ligne, ou appelez pour en
                convenir ensemble.
              </p>
              <ButtonLink href="/rendez-vous" className="mt-6 w-full">
                Réserver en ligne
              </ButtonLink>
              <ButtonLink href={site.phone.href} variant="secondary" className="mt-3 w-full">
                Appeler le {site.phone.display}
              </ButtonLink>
            </Card>
          </div>
        </div>
      </Section>
    </>
  );
}
