import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHero } from "@/components/ui/page-hero";
import { Section } from "@/components/ui/section";
import { Card } from "@/components/ui/card";
import { CancelPanel } from "@/components/booking/cancel-panel";

export const metadata: Metadata = {
  title: "Annuler un rendez-vous",
  robots: { index: false, follow: false },
};

export default function CancelPage() {
  return (
    <>
      <PageHero eyebrow="Rendez-vous" title="Annuler un rendez-vous" />
      <Section>
        <Card className="mx-auto max-w-2xl">
          <Suspense fallback={<p className="text-ink-muted">Chargement…</p>}>
            <CancelPanel />
          </Suspense>
        </Card>
      </Section>
    </>
  );
}
