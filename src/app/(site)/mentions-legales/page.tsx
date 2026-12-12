import type { Metadata } from "next";
import { site } from "@/content/site";
import { PageHero } from "@/components/ui/page-hero";
import { Section } from "@/components/ui/section";

export const metadata: Metadata = {
  title: "Mentions légales",
  robots: { index: false },
};

/** BROUILLON : SIRET, forme juridique, TVA et hébergeur à compléter avant la mise en ligne. */
export default function MentionsLegalesPage() {
  return (
    <>
      <PageHero title="Mentions légales" />
      <Section>
        <div className="max-w-3xl space-y-8 text-secondary-800">
          <div>
            <h2 className="text-2xl text-primary-900">Éditeur du site</h2>
            <p className="mt-2">
              {site.name}, {site.founder}. {site.location.city} ({site.location.area}).
              <br />
              Forme juridique, SIRET et numéro de TVA intracommunautaire : à compléter.
              <br />
              Contact : {site.email}, {site.phone.display}.
            </p>
          </div>
          <div>
            <h2 className="text-2xl text-primary-900">Directrice de la publication</h2>
            <p className="mt-2">{site.founder}.</p>
          </div>
          <div>
            <h2 className="text-2xl text-primary-900">Hébergement</h2>
            <p className="mt-2">
              Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, États-Unis. Les
              fonctions du site sont exécutées dans l&apos;Union européenne.
            </p>
          </div>
        </div>
      </Section>
    </>
  );
}
