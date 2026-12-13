import { siteUrl } from "@/lib/booking/db";
import portrait from "@/assets/vanessa-lefebvre-portrait.jpg";
import type { Faq } from "@/content/faq";
import { services } from "@/content/services";
import { site } from "@/content/site";

export { siteUrl };

export const absoluteUrl = (path: string) => `${siteUrl()}${path.startsWith("/") ? path : `/${path}`}`;

/** Contenu d'une balise <script type="application/ld+json">, sans possibilité d'en sortir. */
export function jsonLdString(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/[\u2028\u2029]/g, (c) => (c === "\u2028" ? "\\u2028" : "\\u2029"));
}

export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(data) }} />;
}

/** Domaines d'expertise déclarés aux moteurs et aux IA (entité claire pour le GEO). */
const expertise = [
  "Psychologie du travail",
  "Coaching professionnel",
  "Droit social",
  "Droit du travail",
  "Risques psychosociaux",
  "Qualité de vie au travail",
  "Médiation des conflits",
  "Management",
];

const sameAs = site.linkedin ? [site.linkedin] : undefined;

export const authorLd = () => ({
  "@type": "Person",
  "@id": absoluteUrl("/qui-suis-je#vanessa"),
  name: site.founder,
  url: absoluteUrl("/qui-suis-je"),
  image: absoluteUrl(portrait.src),
  jobTitle: "Coach en psychologie du travail et conseil en droit social",
  description: `Diplômée en psychologie et en droit social, fondatrice d'${site.name}.`,
  knowsAbout: expertise,
  worksFor: { "@id": absoluteUrl("/#cabinet") },
  sameAs,
});

export const organizationLd = () => ({
  "@type": "ProfessionalService",
  "@id": absoluteUrl("/#cabinet"),
  name: site.name,
  description: site.description,
  url: absoluteUrl("/"),
  logo: absoluteUrl("/icon.png"),
  image: absoluteUrl(portrait.src),
  telephone: "+33647258250",
  email: site.email,
  address: { "@type": "PostalAddress", addressLocality: site.location.city, addressRegion: "Hauts-de-France", postalCode: "59320", addressCountry: "FR" },
  areaServed: [
    { "@type": "City", name: site.location.city },
    { "@type": "AdministrativeArea", name: "Métropole européenne de Lille" },
    { "@type": "AdministrativeArea", name: "Nord" },
  ],
  founder: { "@id": absoluteUrl("/qui-suis-je#vanessa") },
  knowsAbout: expertise,
  knowsLanguage: "fr",
  hasOfferCatalog: {
    "@type": "OfferCatalog",
    name: "Services",
    itemListElement: services.map((s) => ({
      "@type": "Offer",
      itemOffered: {
        "@type": "Service",
        name: s.title,
        description: s.summary,
        url: absoluteUrl(`/services#${s.id}`),
      },
    })),
  },
  sameAs,
});

export const websiteLd = () => ({
  "@type": "WebSite",
  "@id": absoluteUrl("/#site"),
  url: absoluteUrl("/"),
  name: site.name,
  inLanguage: "fr-FR",
  publisher: { "@id": absoluteUrl("/#cabinet") },
});

export const faqLd = (items: Faq[]) => ({
  "@type": "FAQPage",
  "@id": absoluteUrl("/#faq"),
  mainEntity: items.map((f) => ({
    "@type": "Question",
    name: f.question,
    acceptedAnswer: { "@type": "Answer", text: f.answer },
  })),
});
