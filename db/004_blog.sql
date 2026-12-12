-- Blog : articles rédigés depuis le back-office et publiés sur /blog.
-- À exécuter une fois sur la base Neon, après 003_backoffice.sql.

CREATE TABLE IF NOT EXISTS blog_posts (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- Adresse de l'article : /blog/<slug>. Si elle change après publication, l'ancienne redirige (déclencheur).
  slug          TEXT        NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND length(slug) <= 90),
  title         TEXT        NOT NULL CHECK (length(title) BETWEEN 1 AND 160),
  -- Chapô : affiché en tête d'article, dans la liste et comme meta description.
  excerpt       TEXT        NOT NULL DEFAULT '' CHECK (length(excerpt) <= 320),
  -- Titre pour Google s'il doit différer du titre affiché (facultatif).
  seo_title     TEXT        CHECK (length(seo_title) <= 70),
  category      TEXT        NOT NULL,
  -- Texte en Markdown simplifié (intertitres, listes, gras, italique, liens, citations).
  body          TEXT        NOT NULL DEFAULT '' CHECK (length(body) <= 100000),
  status        TEXT        NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  -- Date affichée et date de mise en ligne. Une date future programme la publication.
  published_at  TIMESTAMPTZ,
  -- Dernière modification du contenu publié (dateModified pour Google).
  content_updated_at TIMESTAMPTZ,
  CHECK (status = 'draft' OR published_at IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS blog_posts_published_idx ON blog_posts (published_at DESC) WHERE status = 'published';

-- Anciennes adresses d'articles déjà publiés : un lien partagé ne doit jamais tomber sur une 404.
CREATE TABLE IF NOT EXISTS blog_redirects (
  old_slug  TEXT        PRIMARY KEY,
  post_id   UUID        NOT NULL REFERENCES blog_posts(id) ON DELETE CASCADE,
  at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION blog_posts_touch() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  IF TG_OP = 'UPDATE' AND NEW.slug <> OLD.slug AND OLD.published_at IS NOT NULL THEN
    INSERT INTO blog_redirects (old_slug, post_id) VALUES (OLD.slug, NEW.id)
    ON CONFLICT (old_slug) DO UPDATE SET post_id = EXCLUDED.post_id, at = now();
  END IF;
  -- Un slug réutilisé n'est plus une ancienne adresse.
  DELETE FROM blog_redirects WHERE old_slug = NEW.slug;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS blog_posts_touch ON blog_posts;
CREATE TRIGGER blog_posts_touch BEFORE INSERT OR UPDATE ON blog_posts
  FOR EACH ROW EXECUTE FUNCTION blog_posts_touch();
