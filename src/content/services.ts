/**
 * Textes repris de la bêta (ponctuation corrigée). À retravailler avec Vanessa.
 */
export type ServiceId = "accompagnement" | "conseil" | "formations";

export type Service = {
  id: ServiceId;
  title: string;
  summary: string;
  description: string[];
  offerings: string[];
  benefits: string[];
};

export const services: Service[] = [
  {
    id: "accompagnement",
    title: "Accompagnement individuel & collectif",
    summary:
      "Coaching des managers et des salariés en transition, prévention du mal-être et du burn-out, médiation des conflits.",
    description: [
      "Coaching individuel pour les managers, les salariés en transition ou en situation de mal-être et de burn-out.",
      "Prévention de la souffrance au travail, de l'épuisement professionnel et de la perte de sens.",
      "Médiation et gestion des conflits interpersonnels ou d'équipe, et soutien à la reprise après un arrêt (maladie, burn-out, conflit).",
    ],
    offerings: [
      "Coaching individuel de dirigeants et managers",
      "Facilitation d'ateliers collectifs et team building",
      "Médiation et résolution de conflits",
      "Accompagnement des transitions professionnelles",
      "Gestion du stress",
    ],
    benefits: [
      "Développement du leadership et des compétences managériales",
      "Amélioration de la cohésion et de l'efficacité collective",
      "Résolution durable des tensions et conflits",
      "Renforcement de la confiance et de l'engagement",
    ],
  },
  {
    id: "conseil",
    title: "Conseil RH & droit social",
    summary:
      "Un appui juridique et stratégique pour les équipes RH : situations sensibles, documents RH, relations sociales.",
    description: [
      "Conseil aux équipes RH sur les relations sociales et les obligations légales.",
      "Aide à la gestion des situations sensibles : procédures disciplinaires, harcèlement, absences prolongées.",
      "Révision ou rédaction de documents RH (règlement intérieur, chartes, notes internes) et appui dans les relations avec les représentants du personnel et les syndicats.",
    ],
    offerings: [
      "Audit des pratiques RH et conformité légale",
      "Accompagnement des restructurations et réorganisations",
      "Prévention et gestion des risques psychosociaux",
      "Optimisation des relations sociales",
      "Conseil en droit social et contrats de travail",
    ],
    benefits: [
      "Sécurisation juridique des décisions et pratiques RH",
      "Prévention des litiges et contentieux",
      "Amélioration du climat social et de la QVT",
      "Gestion éthique et responsable des transformations",
    ],
  },
  {
    id: "formations",
    title: "Formations & sensibilisations",
    summary:
      "Des sessions sur mesure pour développer les compétences managériales et prévenir les risques psychosociaux.",
    description: [
      "Ateliers sur la communication, le leadership bienveillant et la gestion du stress.",
      "Formation des managers aux risques psychosociaux et au droit du travail.",
      "Accompagnement des RH et du CSE sur leurs obligations en matière de QVT et de prévention.",
    ],
    offerings: [
      "Management et leadership",
      "Communication et intelligence émotionnelle",
      "Prévention des RPS et du harcèlement",
      "Droit social pour managers",
      "Gestion des conflits et médiation",
    ],
    benefits: [
      "Montée en compétences des équipes managériales",
      "Culture d'entreprise plus saine et inclusive",
      "Meilleure connaissance du cadre légal et des risques",
      "Application concrète des acquis en situation professionnelle",
    ],
  },
];

export const methodSteps = [
  {
    title: "Diagnostic",
    description:
      "Analyse approfondie de la situation, des enjeux et des besoins grâce à des entretiens, des observations et des questionnaires spécifiques.",
  },
  {
    title: "Conception",
    description:
      "Élaboration d'une démarche sur mesure, adaptée aux objectifs, aux contraintes et au contexte de votre organisation.",
  },
  {
    title: "Intervention",
    description:
      "Mise en œuvre de l'accompagnement selon les modalités définies, avec une approche flexible qui s'adapte aux évolutions et aux besoins.",
  },
  {
    title: "Évaluation",
    description:
      "Mesure des résultats et de l'impact des actions menées, ajustements si nécessaire et recommandations pour pérenniser les acquis.",
  },
] as const;

/** Modalités d'intervention : Nord, métropole lilloise, cabinet d'Englos ou à distance. */
export const interventionFormats = [
  {
    key: "format",
    title: "Formats d'intervention",
    description:
      "Le format s'adapte à vos besoins et à vos contraintes.",
    details: [
      "Coaching individuel en face-à-face",
      "Ateliers collectifs et formations",
      "Médiation et facilitation de groupe",
      "Audit et conseil opérationnel",
      "Conférences et sensibilisations",
    ],
  },
  {
    key: "duree",
    title: "Durée et fréquence",
    description:
      "Les interventions s'adaptent à votre calendrier et aux objectifs définis ensemble.",
    details: [
      "Intervention ponctuelle (1 à 3 jours)",
      "Accompagnement court terme (1 à 3 mois)",
      "Accompagnement moyen terme (3 à 6 mois)",
      "Accompagnement long terme (6 à 12 mois)",
      "Suivi périodique et sessions de rappel",
    ],
  },
  {
    key: "lieu",
    title: "Lieu d'intervention",
    description:
      "Dans vos locaux, au cabinet ou à distance, selon vos préférences.",
    details: [
      "Dans vos locaux, dans le Nord et la métropole lilloise",
      "Au cabinet, à Englos",
      "À distance, en visioconférence",
      "En format hybride (présentiel et distanciel)",
    ],
  },
  {
    key: "tarifs",
    title: "Tarification",
    description:
      "Les tarifs dépendent de la nature de l'intervention et de la taille de votre organisation.",
    details: [
      "Forfait journée d'intervention",
      "Forfait par projet ou mission",
      "Tarif horaire pour le coaching individuel",
      "Abonnement pour un accompagnement régulier",
      "Devis personnalisé sur demande",
    ],
  },
] as const;
