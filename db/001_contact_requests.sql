-- Demandes reçues via le formulaire de contact du site.
-- À exécuter une fois sur la base Neon (région UE, ex. aws-eu-central-1 Francfort).
CREATE TABLE IF NOT EXISTS contact_requests (
  id              BIGSERIAL PRIMARY KEY,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  name            TEXT        NOT NULL,
  email           TEXT        NOT NULL,
  phone           TEXT,
  subject         TEXT,
  message         TEXT        NOT NULL,
  -- Preuve du consentement RGPD : horodatage + version du texte affiché.
  consent_at      TIMESTAMPTZ NOT NULL,
  consent_version TEXT        NOT NULL,
  -- Suivi côté back-office (futur CRM).
  status          TEXT        NOT NULL DEFAULT 'nouveau'
                  CHECK (status IN ('nouveau', 'traite', 'archive')),
  notified_at     TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS contact_requests_created_at_idx ON contact_requests (created_at DESC);
CREATE INDEX IF NOT EXISTS contact_requests_email_idx ON contact_requests (lower(email));

-- Durée de conservation proposée : 3 ans après le dernier contact (recommandation CNIL
-- pour les prospects). Purge à automatiser plus tard (cron Vercel) :
-- DELETE FROM contact_requests WHERE created_at < now() - interval '3 years';
