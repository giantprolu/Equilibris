import { siteUrl } from "@/lib/booking/db";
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

export const authorLd = () => ({
  "@type": "Person",
  "@id": absoluteUrl("/qui-suis-je#vanessa"),
  name: site.founder,
  url: absoluteUrl("/qui-suis-je"),
  jobTitle: "Coach en psychologie du travail et conseil en droit social",
  worksFor: { "@id": absoluteUrl("/#cabinet") },
});

export const organizationLd = () => ({
  "@type": "ProfessionalService",
  "@id": absoluteUrl("/#cabinet"),
  name: site.name,
  url: absoluteUrl("/"),
  logo: absoluteUrl("/icon.png"),
  telephone: "+33647258250",
  email: site.email,
  address: { "@type": "PostalAddress", addressLocality: site.location.city, addressRegion: "Hauts-de-France", postalCode: "59320", addressCountry: "FR" },
  areaServed: "Métropole lilloise, Nord",
});
