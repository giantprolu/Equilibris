/**
 * Réglages de la prise de rendez-vous.
 *
 * VALEURS PAR DÉFAUT À VALIDER AVEC VANESSA (types, durées, horaires, tampons, visio,
 * délai d'annulation). Elles passeront en base, éditables dans le back-office, quand
 * celui-ci existera. D'ici là, on les modifie ici.
 */

export type BookingMode = "cabinet" | "visio" | "telephone";

export type AppointmentType = {
  key: string;
  label: string;
  description: string;
  durationMin: number;
  modes: BookingMode[];
  /** Une seule réservation par adresse email (RDV découverte gratuit). */
  oncePerEmail?: boolean;
  priceNote: string;
};

/** Plage d'ouverture au format "HH:MM" (heure de Paris). */
export type TimeRange = { start: string; end: string };

export type BookingConfig = {
  timeZone: string;
  types: AppointmentType[];
  /** Plages d'ouverture par jour : 0 = dimanche … 6 = samedi. */
  weekly: Record<number, TimeRange[]>;
  /** Exceptions datées (AAAA-MM-JJ) : [] = fermé ce jour-là, sinon plages qui remplacent celles de la semaine. */
  exceptions: Record<string, TimeRange[]>;
  stepMin: number;
  /** Temps libre laissé après chaque RDV (et avant/après un événement iCloud). */
  bufferMin: number;
  minNoticeHours: number;
  horizonDays: number;
  maxPerDay: number | null;
  /** Le client peut annuler en ligne jusqu'à ce délai avant le RDV. */
  cancelCutoffHours: number;
  holdMinutes: number;
  /** Les événements « journée entière » d'iCloud bloquent-ils la journée ? */
  allDayEventsBlock: boolean;
  /** Adresse donnée pour les RDV au cabinet. HYPOTHÈSE : adresse précise inconnue. */
  cabinetAddress: string;
  /** Rappel affiché sur l'iPhone de Vanessa avant chaque RDV. */
  alarmMinutes: number;
};

export const MODE_LABELS: Record<BookingMode, string> = {
  cabinet: "Au cabinet (Englos)",
  visio: "En visio",
  telephone: "Par téléphone",
};

export const bookingConfig: BookingConfig = {
  timeZone: "Europe/Paris",
  types: [
    {
      key: "decouverte",
      label: "Premier échange découverte",
      description:
        "30 minutes pour faire connaissance, comprendre votre situation et voir comment je peux vous accompagner.",
      durationMin: 30,
      modes: ["visio", "telephone"],
      oncePerEmail: true,
      priceNote: "Gratuit",
    },
    {
      key: "seance",
      label: "Séance individuelle",
      description:
        "Séance de coaching ou de conseil en droit social, au cabinet ou à distance.",
      durationMin: 60,
      modes: ["cabinet", "visio"],
      priceNote: "Tarif communiqué lors du premier échange",
    },
    {
      key: "entreprise",
      label: "Rendez-vous entreprise",
      description:
        "Pour dirigeants, RH et managers : un temps pour cadrer votre besoin d'accompagnement ou de formation.",
      durationMin: 60,
      modes: ["cabinet", "visio"],
      priceNote: "Sur devis",
    },
  ],
  weekly: {
    1: [{ start: "09:00", end: "12:00" }, { start: "14:00", end: "18:00" }],
    2: [{ start: "09:00", end: "12:00" }, { start: "14:00", end: "18:00" }],
    3: [{ start: "09:00", end: "12:00" }, { start: "14:00", end: "18:00" }],
    4: [{ start: "09:00", end: "12:00" }, { start: "14:00", end: "18:00" }],
    5: [{ start: "09:00", end: "12:00" }, { start: "14:00", end: "17:00" }],
  },
  exceptions: {},
  stepMin: 30,
  bufferMin: 15,
  minNoticeHours: 24,
  horizonDays: 56,
  maxPerDay: 5,
  cancelCutoffHours: 24,
  holdMinutes: 10,
  allDayEventsBlock: true,
  cabinetAddress: "Cabinet Equilibris Consulting, Englos (59320)",
  alarmMinutes: 30,
};

export function getType(key: string): AppointmentType | undefined {
  return bookingConfig.types.find((t) => t.key === key);
}
