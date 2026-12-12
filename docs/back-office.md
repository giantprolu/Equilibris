# Back-office

Espace privé de Vanessa sur `/admin` : demandes, rendez-vous, fiches clients, notes de séance chiffrées,
devis, factures et avoirs. Non indexé (`noindex`, `X-Robots-Tag`), jamais mis en cache.

## Mise en service

1. Exécuter `db/003_backoffice.sql` sur Neon (après 001 et 002).
2. Dans Vercel, ajouter `BACKOFFICE_KEY` (`openssl rand -base64 32`) et `ADMIN_SETUP_TOKEN` (`openssl rand -hex 24`).
   **Copier `BACKOFFICE_KEY` dans un coffre** : sans elle, les notes de séance sont illisibles.
3. Redéployer, ouvrir `https://<site>/admin/installation?t=<ADMIN_SETUP_TOKEN>` : email, mot de passe,
   scan du QR code avec une application d'authentification, puis noter les 10 codes de secours.
4. Supprimer `ADMIN_SETUP_TOKEN` de Vercel.
5. Back-office > Réglages : SIRET, adresse, IBAN, régime de TVA (indispensables avant la première facture).

## Sécurité

| Sujet | Choix |
|---|---|
| Connexion | email + mot de passe (scrypt) + code TOTP à chaque connexion ; codes de secours à usage unique |
| Sessions | jeton aléatoire en cookie `__Host-`, `HttpOnly`, `Secure`, `SameSite=Strict` ; seule son empreinte est en base ; 12 h max, 2 h d'inactivité |
| Tentatives | 5 échecs / 15 min par IP, 30 / heure au total, puis blocage ; journal visible dans Sécurité |
| Contrôle d'accès | `requireAdmin()` en tête de chaque page, action et route (le `proxy.ts` n'est qu'un premier filtre) |
| Notes de séance | AES-256-GCM, clé dérivée de `BACKOFFICE_KEY` (HKDF), liée à la note et à la fiche ; la base et ses sauvegardes ne contiennent que du chiffré |
| Secret 2FA | chiffré de la même façon |

Perte du téléphone : se connecter avec un code de secours, puis Sécurité > Changer de téléphone.
Tout perdu (mot de passe et codes) : supprimer la ligne `admin_account` dans Neon, remettre un `ADMIN_SETUP_TOKEN`
et refaire l'installation. Les notes restent lisibles tant que `BACKOFFICE_KEY` ne change pas.

## CRM

Une fiche par email. Les demandes de contact et les RDV dont l'email correspond à une fiche s'y rattachent
automatiquement (déclencheur en base) ; les autres attendent dans « Demandes », où un clic crée la fiche.
Supprimer une fiche efface ses notes, demandes, RDV passés et brouillons ; les pièces émises restent
(conservation comptable de 10 ans) avec les coordonnées copiées à l'émission.

## Devis, factures, avoirs

- Numéro attribué à l'émission seulement, par la fonction SQL `issue_billing_document` : séries continues
  par année, `D-2027-0001`, `F-2027-0001`, `A-2027-0001`, sans trou ni doublon même en cas de clics simultanés.
- Date d'émission = jour de l'émission (Paris), pas modifiable : la chronologie est garantie.
- Une pièce émise est figée par un déclencheur (seuls statut et paiement changent) et ne peut pas être supprimée.
  Une facture se corrige par un avoir ; un avoir du montant total la passe « annulée ».
- PDF : `/admin/facturation/<id>/pdf`. Mentions : identité et SIRET, EI, client (et SIREN pour un professionnel),
  nature « prestations de services », période, détail, TVA ou « TVA non applicable, art. 293 B du CGI »,
  échéance, pénalités et indemnité de 40 € pour les professionnels.
- Réforme de la facturation électronique : réception obligatoire depuis le 1er septembre 2026, émission
  obligatoire pour les micro-entreprises et PME au 1er septembre 2027 (factures aux professionnels via une
  plateforme agréée, e-reporting pour les particuliers). Le PDF suffit d'ici là ; à prévoir ensuite : export
  Factur-X ou envoi par une plateforme agréée.

## Code

| Fichier | Rôle |
|---|---|
| `db/003_backoffice.sql` | tables, déclencheurs, fonction d'émission |
| `src/proxy.ts` | redirection sans cookie, en-têtes `/admin` |
| `src/lib/admin/auth.ts`, `crypto.ts`, `totp.ts`, `enrol.ts` | authentification, chiffrement, 2FA |
| `src/lib/admin/clients.ts`, `notes.ts`, `appointments.ts` | CRM |
| `src/lib/admin/billing/*` | totaux (testés), base, PDF |
| `src/lib/admin/settings.ts` | identité du cabinet (Réglages) |
| `src/app/admin/_actions/*` | actions serveur |
| `src/app/admin/(app)/*` | écrans |

Tests : `npx vitest run` (TOTP avec les vecteurs de la RFC 6238, chiffrement, totaux).
