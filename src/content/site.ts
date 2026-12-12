/**
 * Informations du cabinet, centralisées ici pour éviter les incohérences de la bêta.
 * HYPOTHÈSES à valider avec Vanessa : email (gmail tant que le domaine n'est pas acheté),
 * pas d'adresse postale précise, pas de lien LinkedIn tant que l'URL réelle n'est pas connue.
 */
export const site = {
  name: "Equilibris Consulting",
  founder: "Vanessa Lefebvre",
  tagline: "Coaching en psychologie & conseil en droit social",
  description:
    "Equilibris Consulting accompagne dirigeants, RH, managers et salariés avec une approche unique combinant psychologie du travail, coaching et droit social. Cabinet à Englos, interventions dans le Nord et la métropole lilloise.",
  email: "equilibris-consulting@gmail.com",
  phone: { display: "06 47 25 82 50", href: "tel:+33647258250" },
  location: {
    city: "Englos",
    area: "Métropole lilloise, Nord (59)",
    short: "Englos, métropole lilloise",
  },
  linkedin: null as string | null,
} as const;

export const mainNav = [
  { label: "Accueil", href: "/" },
  { label: "Qui suis-je ?", href: "/qui-suis-je" },
  { label: "Services", href: "/services" },
  { label: "Méthode", href: "/methode" },
  { label: "Blog", href: "/blog" },
  { label: "Contact", href: "/contact" },
] as const;

export const legalNav = [
  { label: "Mentions légales", href: "/mentions-legales" },
  { label: "Politique de confidentialité", href: "/politique-confidentialite" },
] as const;
