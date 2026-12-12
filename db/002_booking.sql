-- Prise de rendez-vous : la base est la source de vérité, iCloud n'est qu'un miroir.
-- À exécuter une fois sur la base Neon, après 001_contact_requests.sql.

CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE IF NOT EXISTS appointments (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  type_key          TEXT        NOT NULL,
  mode              TEXT        NOT NULL CHECK (mode IN ('cabinet', 'visio', 'telephone')),
  starts_at         TIMESTAMPTZ NOT NULL,
  ends_at           TIMESTAMPTZ NOT NULL CHECK (ends_at > starts_at),
  -- Plage réellement bloquée : le RDV plus le tampon qui le suit.
  blocked           TSTZRANGE   NOT NULL,
  status            TEXT        NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
  name              TEXT        NOT NULL,
  email             TEXT        NOT NULL,
  phone             TEXT,
  message           TEXT,
  consent_at        TIMESTAMPTZ NOT NULL,
  consent_version   TEXT        NOT NULL,
  video_url         TEXT,
  -- Seule l'empreinte SHA-256 du jeton d'annulation est stockée.
  cancel_token_hash TEXT        NOT NULL UNIQUE,
  cancelled_at      TIMESTAMPTZ,
  cancelled_by      TEXT CHECK (cancelled_by IN ('client', 'cabinet')),
  reminder_sent_at  TIMESTAMPTZ,
  -- Miroir iCloud.
  caldav_href       TEXT,
  caldav_etag       TEXT,
  sync_state        TEXT        NOT NULL DEFAULT 'pending'
                    CHECK (sync_state IN ('pending', 'synced', 'error', 'disabled')),
  -- Garantie anti double réservation, même pour deux requêtes simultanées.
  CONSTRAINT appointments_no_overlap EXCLUDE USING gist (blocked WITH &&) WHERE (status = 'confirmed')
);

CREATE INDEX IF NOT EXISTS appointments_starts_at_idx ON appointments (starts_at);
CREATE INDEX IF NOT EXISTS appointments_email_idx ON appointments (lower(email));

-- Réservation provisoire pendant que le visiteur remplit le formulaire (10 min).
CREATE TABLE IF NOT EXISTS slot_holds (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  blocked    TSTZRANGE   NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS slot_holds_blocked_idx ON slot_holds USING gist (blocked);

-- File d'envoi : écritures iCloud et emails, avec reprises.
CREATE TABLE IF NOT EXISTS booking_outbox (
  id              BIGSERIAL PRIMARY KEY,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  kind            TEXT        NOT NULL,
  appointment_id  UUID        REFERENCES appointments (id) ON DELETE CASCADE,
  attempts        INT         NOT NULL DEFAULT 0,
  next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  locked_until    TIMESTAMPTZ,
  last_error      TEXT,
  done_at         TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS booking_outbox_due_idx ON booking_outbox (next_attempt_at) WHERE done_at IS NULL;

-- Occupations lues dans iCloud, gardées 60 s (et servies jusqu'à 15 min si iCloud ne répond pas).
CREATE TABLE IF NOT EXISTS busy_cache (
  range_key  TEXT PRIMARY KEY,
  busy       JSONB       NOT NULL,
  fetched_at TIMESTAMPTZ NOT NULL
);

-- Limite de tentatives par IP (empreinte seulement).
CREATE TABLE IF NOT EXISTS booking_attempts (
  ip_hash    TEXT        NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS booking_attempts_idx ON booking_attempts (ip_hash, created_at);

-- Conservation : à aligner sur le CRM (3 ans après le dernier contact proposé).
-- DELETE FROM appointments WHERE ends_at < now() - interval '3 years';
