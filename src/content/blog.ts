/**
 * Rubriques du blog. HYPOTHÈSE à valider avec Vanessa : elles reprennent les trois services
 * et les publics visés. La clé est stockée en base (ne pas la renommer une fois des articles publiés).
 */
export const blogCategories = {
  "sante-au-travail": {
    label: "Santé au travail",
    description: "Burn-out, stress, perte de sens : repérer les signaux et agir tôt.",
    service: "accompagnement",
  },
  "droit-social": {
    label: "Droit social",
    description: "Les règles à connaître côté employeur et côté salarié, expliquées simplement.",
    service: "conseil",
  },
  management: {
    label: "Management",
    description: "Conflits, équipes, posture managériale : des repères pour les managers et les RH.",
    service: "accompagnement",
  },
  "transitions-pro": {
    label: "Transitions professionnelles",
    description: "Reconversion, reprise après un arrêt, rupture : traverser les changements.",
    service: "accompagnement",
  },
} as const;

export type BlogCategory = keyof typeof blogCategories;

export function isBlogCategory(v: string): v is BlogCategory {
  return Object.hasOwn(blogCategories, v);
}

export const blogIntro = {
  title: "Le blog",
  heading: "Repères en psychologie du travail et en droit social",
  intro:
    "Des articles courts et concrets pour les dirigeants, RH, managers et salariés : comprendre une situation, connaître ses droits et savoir quand se faire accompagner.",
  description:
    "Conseils de Vanessa Lefebvre, coach et conseil en droit social dans le Nord : santé au travail, burn-out, conflits, management et droit du travail expliqués simplement.",
};
