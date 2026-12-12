# Design system — Equilibris Consulting

Direction choisie avec le skill UI/UX Pro Max (`--design-system "coaching consulting HR legal professional services trust calm"`) :
motif **Trust & Authority + Conversion**, style **Accessible & Ethical**, accent réservé aux points d'attention.
La palette de marque (sauge, gris-bleu, rose doré du logo) remplace la palette générique proposée par l'outil.

Les tokens vivent dans `src/app/globals.css` (Tailwind v4, bloc `@theme`).

## Couleurs

| Échelle | Rôle | Valeur de marque |
|---|---|---|
| `primary-*` (vert sauge) | marque, boutons, fonds sombres | `primary-400` #8e9f8a (inchangée depuis la bêta) |
| `secondary-*` (gris-bleu) | textes, neutres, pied de page | `secondary-500` #707892 (inchangée) |
| `accent-*` (rose doré) | titres sur fond sombre, sur-titres, décor | `accent-300` #eec1ac |

L'échelle `accent` a été refaite : celle de la bêta était un orange-rouge, et le rose pâle vivait dans une échelle
`rosedoré` non monotone (le 500 était plus clair que le 400). Le nouveau `accent` a une luminance strictement décroissante
du 50 au 950, avec #eec1ac en 300. Les échelles `yellow` et `rosedoré` de la bêta sont supprimées.

Rôles sémantiques : `canvas` (#fbf9f6, fond), `surface` (blanc, cartes), `ink` (secondary-900), `ink-muted` (secondary-600),
`line` (secondary-200), `danger`, `success`.

### Paires de contraste vérifiées (WCAG AA ≥ 4,5:1)

| Texte | Fond | Ratio |
|---|---|---|
| blanc | primary-700 (bouton principal) | 6,5 |
| ink (secondary-900) | canvas | 10,6 |
| ink-muted (secondary-600) | canvas | 5,7 |
| accent-700 (sur-titres) | canvas | 5,3 |
| accent-300 (titres) | primary-800 | 5,2 |
| primary-100 (texte) | primary-800 | ≈ 7,4 |

À éviter : texte blanc sur `primary-400` (3,2:1, utilisé partout dans la bêta), texte `accent-300` sur fond clair.

## Typographie

- Titres : **EB Garamond** (500), proche du serif du logo. `text-wrap: balance`.
- Texte : **Lato** 400/700, 17 px, interligne 1,65.
- Chargées par `next/font/google` (auto-hébergées, pas d'appel à Google côté visiteur).

## Composants (`src/components/ui`)

`Container`, `Section` (tons canvas, surface, sage, rose, dark), `SectionHeading` (sur-titre + titre + intro),
`PageHero`, `ButtonLink` / `buttonClasses` (primary, secondary, rose, ghostLight ; hauteur ≥ 44 px), `Card`, `IconBadge`, `CheckList`.

## Règles

- Icônes Lucide uniquement, décoratives en `aria-hidden`.
- Focus visible partout (contour accent-500), lien d'évitement « Aller au contenu ».
- `prefers-reduced-motion` respecté globalement.
- Images via `next/image` à partir de `src/assets` (AVIF/WebP générés, placeholder flou).
