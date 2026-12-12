import { site } from "@/content/site";
import { ButtonLink } from "@/components/ui/button";
import { Section } from "@/components/ui/section";

export function ContactBand() {
  return (
    <Section tone="dark" aria-labelledby="cta-titre" className="relative overflow-hidden">
      <div className="mx-auto max-w-2xl text-center">
        <h2 id="cta-titre" className="text-3xl text-accent-300 sm:text-4xl">
          Parlons de votre situation
        </h2>
        <p className="mt-4 text-lg text-primary-100">
          Contactez-moi pour échanger sur vos besoins et voir comment vous
          accompagner, avec une approche qui combine psychologie et droit.
        </p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <ButtonLink href="/rendez-vous" variant="rose" size="lg">
            Prendre rendez-vous
          </ButtonLink>
          <ButtonLink href={site.phone.href} variant="ghostLight" size="lg">
            Appeler le {site.phone.display}
          </ButtonLink>
        </div>
      </div>
    </Section>
  );
}
