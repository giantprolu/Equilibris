# Prise de rendez-vous

Conception : doc « Prise de RDV synchronisée iCloud — conception ». La base Neon fait foi ;
iCloud sert de miroir (calendrier dédié) et de source d'occupations.

## Parcours

1. `/rendez-vous` : type de RDV → mode (cabinet, visio, téléphone) → semaine et créneau → coordonnées.
2. Au clic sur un créneau, il est bloqué 10 min (`slot_holds`).
3. À l'envoi, iCloud est relu sans cache ; le RDV est écrit en base (contrainte d'exclusion
   `appointments_no_overlap` : deux RDV ne peuvent jamais se chevaucher) puis la file
   `booking_outbox` pousse l'événement dans iCloud et envoie les emails, avec reprises.
4. Le client reçoit un email avec un .ics et un lien `/rendez-vous/annuler?t=…` (annulation en ligne
   jusqu'à 24 h avant). Vanessa reçoit un email « Nouveau RDV ».
5. La tâche planifiée `/api/cron/booking` envoie les rappels de la veille et rattrape la file.

## Code

| Fichier | Rôle |
|---|---|
| `src/content/booking.ts` | Réglages : types, durées, horaires, tampons, délais (valeurs par défaut à valider) |
| `src/lib/booking/slots.ts` | Calcul des créneaux (fonction pure, testée) |
| `src/lib/booking/service.ts` | Créneaux, blocage, réservation, annulation, rappels |
| `src/lib/booking/outbox.ts` | File d'envoi : iCloud et emails |
| `src/lib/caldav/ics.ts` | Lecture des occupations (récurrences, journées entières, fuseaux) et écriture des .ics |
| `src/lib/caldav/icloud.ts` | Accès CalDAV (tsdav) |
| `db/002_booking.sql` | Tables, à exécuter une fois sur Neon |

Tests : `npx vitest run`.

## Variables d'environnement (Vercel)

| Variable | Obligatoire | Rôle |
|---|---|---|
| `DATABASE_URL` | oui | déjà en place |
| `BOOKING_SECRET` | oui | 32 caractères aléatoires min. (`openssl rand -base64 32`) : signe les liens d'annulation |
| `ICLOUD_USERNAME` | oui | identifiant Apple de Vanessa |
| `ICLOUD_APP_PASSWORD` | oui | mot de passe d'application (account.apple.com > Connexion et sécurité > Mots de passe pour app) |
| `ICLOUD_BOOKING_CALENDAR` | non | nom du calendrier dédié, défaut « Equilibris – RDV » (à créer à la main sur l'iPhone) |
| `ICLOUD_BUSY_CALENDARS` | non | calendriers qui bloquent, séparés par des virgules ; défaut : tous sauf le calendrier RDV |
| `ICAL_BUSY_URLS` | non | liens iCal privés d'autres agendas qui bloquent aussi des créneaux (Google « adresse secrète au format iCal », Outlook publié, abonnement `webcal://`), séparés par des virgules. S'ils ne répondent pas, aucun créneau n'est proposé. Les abonnements enregistrés dans iCloud sont lus automatiquement. |
| `CRON_SECRET` | oui | protège la tâche planifiée (Vercel l'envoie automatiquement) |
| `SITE_URL` | non | URL publique pour les liens des emails (défaut : domaine de production Vercel) |
| `BOOKING_NOTIFY_TO` | non | destinataire des alertes (défaut : `CONTACT_NOTIFY_TO`) |
| `SMTP_*` | pour les emails | mêmes variables que le formulaire de contact |
| `TURNSTILE_SECRET_KEY`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | non | anti-robot Cloudflare, activé seulement si défini |
| `BOOKING_WITHOUT_ICLOUD=1` | non | ouvre la réservation sans iCloud (démo uniquement : ignore l'agenda de Vanessa) |

Sans iCloud ni `BOOKING_WITHOUT_ICLOUD`, la page propose téléphone et formulaire de contact.
Sans SMTP, les RDV sont enregistrés et les emails restent en file jusqu'à ce que le SMTP soit configuré
(ils sont abandonnés si le RDV est passé ou annulé entre-temps).

## Vercel Hobby / Pro

Sur Hobby, `vercel.json` ne déclare qu'une tâche par jour (16 h UTC, 17 h ou 18 h à Paris) : rappels de
la veille et rattrapage de la file. La file est aussi vidée juste après chaque réservation (`after()`).
En passant à Pro : planifier `*/5 * * * *` pour des reprises iCloud rapides.

## Pas encore fait

- Écran de réglages et de connexion iCloud dans le back-office (mot de passe chiffré en base).
- Lecture des changements faits sur l'iPhone (sync-collection) et décisions « appliquer / remettre ».
- Report d'un RDV par le client (aujourd'hui : annuler puis reprendre RDV), rappel H-2 (Vercel Pro).
- Alerte email après 1 h d'échec iCloud ; RDV rattachés au CRM.

## Tester en local

Postgres local + un petit serveur qui imite l'API HTTP de Neon : définir `NEON_FETCH_ENDPOINT`
(ignoré en production). Un serveur CalDAV local (Radicale) se branche avec `ICLOUD_CALDAV_URL`.
