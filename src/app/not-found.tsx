import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main id="contenu" className="flex flex-1 items-center py-24">
        <Container className="text-center">
          <p className="font-display text-7xl text-accent-600" aria-hidden="true">404</p>
          <h1 className="mt-4 text-4xl text-primary-900">Cette page est introuvable</h1>
          <p className="mx-auto mt-4 max-w-md text-lg text-ink-muted">
            Elle a peut-être été déplacée. Revenez à l&apos;accueil ou écrivez-moi
            directement.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <ButtonLink href="/">Retour à l&apos;accueil</ButtonLink>
            <ButtonLink href="/contact" variant="secondary">Me contacter</ButtonLink>
          </div>
        </Container>
      </main>
      <SiteFooter />
    </>
  );
}
