# Equilibris Consulting

Site d'Equilibris Consulting (Vanessa Lefebvre) : coaching en psychologie et conseil en droit social, Nord / métropole lilloise.

La bêta Vite/React est archivée sur la branche `beta`.

## Stack

- Next.js 16 (App Router, TypeScript, Cache Components), Tailwind CSS v4
- Déploiement Vercel, fonctions en région `cdg1` (voir `vercel.json`)

## Démarrer

```bash
npm install
npm run dev      # http://localhost:3000
npm run build
npm run lint
```

## Organisation

- `src/app/(site)/` : pages publiques (accueil, qui suis-je, services, méthode, contact, pages légales)
- `src/components/ui/` : composants du design system, voir `docs/design-system.md`
- `src/content/` : textes et coordonnées du cabinet (source unique)
- `src/assets/` : logo et portraits optimisés

## Formulaire de contact

`POST /api/contact` (`src/app/api/contact/route.ts`) valide la demande (`src/lib/contact.ts`), l'enregistre dans Neon
(table créée par `db/001_contact_requests.sql`) puis notifie Vanessa par SMTP. Variables : voir `.env.example`
(`DATABASE_URL` obligatoire, SMTP facultatif : sans lui, la demande est enregistrée sans email).
