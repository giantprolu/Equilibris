import type { Metadata } from "next";
import { bookingConfig } from "@/content/booking";
import { PageHero } from "@/components/ui/page-hero";
import { Section } from "@/components/ui/section";
import { Card } from "@/components/ui/card";
import { BookingWidget } from "@/components/booking/booking-widget";

export const metadata: Metadata = {
  title: "Prendre rendez-vous",
  description:
    "Réservez en ligne un premier échange découverte gratuit, une séance individuelle ou un rendez-vous entreprise avec Vanessa Lefebvre, au cabinet d'Englos ou en visio.",
  alternates: { canonical: "/rendez-vous" },
};

export default function BookingPage() {
  return (
    <>
      <PageHero
        eyebrow="Rendez-vous"
        title="Choisissez votre créneau"
        intro="Réservez directement le moment qui vous convient : vous recevez aussitôt une confirmation par email."
      />
      <Section>
        <Card>
          <BookingWidget types={bookingConfig.types} />
        </Card>
      </Section>
    </>
  );
}
