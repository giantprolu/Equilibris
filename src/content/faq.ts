/**
 * Questions fréquentes de l'accueil (balisées en FAQPage pour les moteurs et les IA).
 * Réponses tirées des textes du site et des réglages de rendez-vous : à relire avec Vanessa.
 */
import { MODE_LABELS, bookingConfig } from "./booking";
import { methodSteps } from "./services";
import { site } from "./site";

export type Faq = { question: string; answer: string };

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const discovery = bookingConfig.types.find((t) => t.oncePerEmail && t.priceNote === "Gratuit");
const paid = bookingConfig.types.filter((t) => t !== discovery);

export const faq: Faq[] = [
  {
    question: `À qui s'adresse ${site.name} ?`,
    answer:
      "Aux dirigeants, aux équipes RH, aux managers et aux salariés. J'accompagne les organisations comme les personnes : coaching individuel, accompagnement d'équipe, conseil RH et droit social, formations et sensibilisations.",
  },
  {
    question: "Pourquoi associer psychologie du travail et droit social ?",
    answer:
      "Parce qu'une situation de travail difficile touche à la fois les personnes et le cadre légal. Comprendre les enjeux psychologiques tout en maîtrisant le droit du travail permet de proposer des solutions pragmatiques, éthiques et durables.",
  },
  {
    question: "Où se déroulent les accompagnements ?",
    answer: `Dans vos locaux, dans le Nord et la métropole lilloise, au cabinet d'${site.location.city}, à distance en visioconférence, ou en format hybride. Le format s'adapte à vos besoins et à vos contraintes.`,
  },
  {
    question: "Comment se déroule un accompagnement ?",
    answer: `En ${methodSteps.length} étapes : ${methodSteps.map((s) => lower(s.title)).join(", ")}. Tout commence par un diagnostic : ${lower(methodSteps[0].description)}`,
  },
  ...(discovery
    ? [
        {
          question: "Le premier rendez-vous est-il payant ?",
          answer: `Non, le ${lower(discovery.label)} est gratuit. Il dure ${discovery.durationMin} minutes, se fait ${discovery.modes.map((m) => lower(MODE_LABELS[m])).join(" ou ")}, et sert à comprendre votre situation et à voir comment je peux vous accompagner.`,
        },
      ]
    : []),
  {
    question: "Combien coûte un accompagnement ?",
    answer: `Le tarif dépend de la nature de l'intervention et de la taille de votre organisation. ${paid.map((t) => `${t.label} : ${lower(t.priceNote)}`).join(". ")}.`,
  },
  {
    question: "Comment prendre rendez-vous ?",
    answer: `En ligne sur la page « Prendre rendez-vous », par téléphone au ${site.phone.display.replaceAll(" ", "\u00a0")} ou par le formulaire de contact. Je vous réponds dans les plus brefs délais.`,
  },
];
