import type { Metadata } from "next";
import { site } from "@/content/site";
import { PageHero } from "@/components/ui/page-hero";
import { Section } from "@/components/ui/section";

export const metadata: Metadata = {
  title: "Politique de confidentialité",
  robots: { index: false },
};

/** BROUILLON : à compléter avec les durées de conservation et le registre RGPD. */
export default function ConfidentialitePage() {
  return (
    <>
      <PageHero title="Politique de confidentialité" />
      <Section>
        <div className="max-w-3xl space-y-8 text-secondary-800">
          <div>
            <h2 className="text-2xl text-primary-900">Responsable du traitement</h2>
            <p className="mt-2">
              {site.founder}, {site.name}. Contact : {site.email}.
            </p>
          </div>
          <div>
            <h2 className="text-2xl text-primary-900">Données collectées</h2>
            <p className="mt-2">
              Les informations transmises via le formulaire de contact (nom, email,
              téléphone, sujet, message) servent uniquement à répondre à votre demande.
              Elles ne sont jamais cédées à des tiers.
            </p>
          </div>
          <div>
            <h2 className="text-2xl text-primary-900">Protection contre les abus</h2>
            <p className="mt-2">
              Pour limiter les envois automatisés, les formulaires de contact et de
              réservation enregistrent une empreinte chiffrée et non réversible de votre
              adresse IP (jamais l&apos;adresse elle-même), effacée sous 48 heures. Ils
              peuvent aussi utiliser la vérification anti-robot Cloudflare Turnstile, qui
              traite des données techniques de votre navigateur, dont l&apos;adresse IP,
              dans le seul but de distinguer les visiteurs des robots.
            </p>
          </div>
          <div>
            <h2 className="text-2xl text-primary-900">Vos droits</h2>
            <p className="mt-2">
              Vous pouvez demander l&apos;accès, la rectification, l&apos;export ou la
              suppression de vos données en écrivant à {site.email}. Vous pouvez aussi
              adresser une réclamation à la CNIL.
            </p>
          </div>
          <p className="text-sm text-ink-muted">
            Les demandes de contact sont conservées 3 ans au maximum après le dernier
            échange. Détail des autres traitements : à compléter.
          </p>
        </div>
      </Section>
    </>
  );
}
