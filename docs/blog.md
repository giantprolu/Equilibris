# Blog

Articles rédigés par Vanessa dans le back-office (`/admin/blog`), publiés sur `/blog`.
Objectif : attirer des visiteurs depuis Google et les amener vers `/rendez-vous` et `/contact`.

## Mise en service

1. Exécuter `db/004_blog.sql` sur Neon (après 003).
2. Définir `SITE_URL` dans Vercel dès que le domaine est acheté (URL canonique, sitemap, flux RSS, données structurées).
   Sans elle, c'est l'URL de production Vercel qui est utilisée.
3. Déclarer `https://<domaine>/sitemap.xml` dans Google Search Console.

## Rédaction

- Titre, chapô (50 à 160 caractères : il sert de description Google), rubrique, texte, puis « Publier ».
- Texte saisi dans un éditeur visuel façon traitement de texte (Tiptap, `components/admin/rich-editor.tsx`) :
  intertitre, sous-titre, gras, italique, lien, listes, citation, séparateur, et boutons pour insérer les encarts
  « Prendre rendez-vous » / « Me contacter ». Le copier-coller depuis Word garde la structure et retire le reste.
- En base, le texte reste en Markdown simplifié (`##`, `**gras**`, `[lien](/page)`, `- puce`, `> citation`, `---`,
  `[[rendez-vous]]`, `[[contact]]`) : conversion dans les deux sens par `src/lib/blog/editor-doc.ts` (testée).
  S'il n'y a aucun encart, un encart « Prendre rendez-vous » est ajouté en fin d'article.
- Publication programmée : une date future dans « Date de publication » ; l'article apparaît au plus tard une heure après minuit ce jour-là.
- Publier exige un chapô d'au moins 50 caractères et un texte d'au moins 150 mots ; un brouillon peut rester incomplet.
- Changer l'adresse d'un article publié crée une redirection permanente depuis l'ancienne.

## SEO

| Élément | Où |
|---|---|
| `<title>`, description, canonique, Open Graph, Twitter | `generateMetadata` de `src/app/(site)/blog/[slug]/page.tsx` |
| Image de partage 1200×630 (titre en EB Garamond) | `opengraph-image.tsx` du même dossier |
| Données structurées `BlogPosting`, `BreadcrumbList`, `Blog`, auteur et cabinet | `src/lib/seo.tsx` et les pages |
| `sitemap.xml`, `robots.txt` (aperçus Vercel en `noindex`) | `src/app/sitemap.ts`, `src/app/robots.ts` |
| Flux RSS | `/blog/rss.xml` |
| Vraie 404 pour un article inconnu, 308 pour une ancienne adresse | page article (slug lu hors `<Suspense>`, `instant = false`) |

Cache : les lectures publiques sont en `"use cache"` avec l'étiquette `blog` (durée `hours`), invalidée par `updateTag`
à chaque enregistrement dans le back-office.

## Sécurité

Le Markdown est analysé par `src/lib/blog/markdown.ts` (testé) et rendu en éléments React par `components/blog/prose.tsx` :
aucun HTML n'est injecté, les liens `javascript:` ou `//` sont ignorés. Les actions passent par `requireAdmin()`.
