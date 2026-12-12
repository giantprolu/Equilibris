-- Back-office privé : compte de Vanessa, CRM, notes de séance chiffrées, devis et factures.
-- À exécuter une fois sur la base Neon, après 001_contact_requests.sql et 002_booking.sql.

/* ------------------------------------------------------------------ */
/* Compte et sessions                                                  */
/* ------------------------------------------------------------------ */

-- Un seul compte (id = 1). Le secret TOTP est chiffré par l'application (BACKOFFICE_KEY).
CREATE TABLE IF NOT EXISTS admin_account (
  id               SMALLINT    PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  email            TEXT        NOT NULL,
  password_hash    TEXT        NOT NULL,
  totp_secret_enc  TEXT        NOT NULL,
  -- Dernier pas de 30 s accepté : un code ne sert qu'une fois.
  totp_last_step   BIGINT      NOT NULL DEFAULT 0,
  -- Empreintes SHA-256 des codes de secours encore valables.
  recovery_codes   JSONB       NOT NULL DEFAULT '[]',
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Seule l'empreinte du jeton de session est stockée.
CREATE TABLE IF NOT EXISTS admin_sessions (
  token_hash    TEXT        PRIMARY KEY,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at    TIMESTAMPTZ NOT NULL,
  user_agent    TEXT,
  ip_hint       TEXT
);

-- Journal de sécurité (connexions, échecs, changements) ; sert aussi à limiter les tentatives.
CREATE TABLE IF NOT EXISTS admin_auth_events (
  id       BIGSERIAL   PRIMARY KEY,
  at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  kind     TEXT        NOT NULL,
  ip_hash  TEXT,
  detail   TEXT
);
CREATE INDEX IF NOT EXISTS admin_auth_events_at_idx ON admin_auth_events (at DESC);
CREATE INDEX IF NOT EXISTS admin_auth_events_fail_idx ON admin_auth_events (ip_hash, at) WHERE kind = 'login_fail';

-- Réglages modifiables dans le back-office (identité du cabinet pour les factures, etc.).
CREATE TABLE IF NOT EXISTS backoffice_settings (
  key         TEXT        PRIMARY KEY,
  value       JSONB       NOT NULL,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

/* ------------------------------------------------------------------ */
/* CRM                                                                 */
/* ------------------------------------------------------------------ */

CREATE TABLE IF NOT EXISTS clients (
  id               UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  kind             TEXT        NOT NULL DEFAULT 'particulier' CHECK (kind IN ('particulier', 'entreprise')),
  status           TEXT        NOT NULL DEFAULT 'prospect' CHECK (status IN ('prospect', 'actif', 'ancien')),
  name             TEXT        NOT NULL,           -- personne de contact
  company          TEXT,                           -- raison sociale si entreprise
  siren            TEXT,                           -- obligatoire sur les factures B2B (réforme 2026-2027)
  vat_number       TEXT,
  email            TEXT,
  phone            TEXT,
  address_line1    TEXT,
  address_line2    TEXT,
  postal_code      TEXT,
  city             TEXT,
  country          TEXT        NOT NULL DEFAULT 'France',
  source           TEXT,                           -- site, bouche-à-oreille, réseau…
  summary          TEXT,                           -- mémo court, non confidentiel (pas de contenu de séance)
  last_activity_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- Une adresse email = une fiche : c'est ce qui permet le rattachement automatique.
CREATE UNIQUE INDEX IF NOT EXISTS clients_email_uidx ON clients (lower(email)) WHERE email IS NOT NULL;
CREATE INDEX IF NOT EXISTS clients_activity_idx ON clients (last_activity_at DESC);

ALTER TABLE contact_requests ADD COLUMN IF NOT EXISTS client_id UUID REFERENCES clients (id) ON DELETE SET NULL;
ALTER TABLE appointments     ADD COLUMN IF NOT EXISTS client_id UUID REFERENCES clients (id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS contact_requests_client_idx ON contact_requests (client_id);
CREATE INDEX IF NOT EXISTS appointments_client_idx ON appointments (client_id);

-- Rattachement automatique d'une demande ou d'un RDV à la fiche qui a le même email.
CREATE OR REPLACE FUNCTION link_to_client() RETURNS trigger AS $$
BEGIN
  IF NEW.client_id IS NULL AND NEW.email IS NOT NULL THEN
    SELECT id INTO NEW.client_id FROM clients WHERE lower(email) = lower(NEW.email);
  END IF;
  IF NEW.client_id IS NOT NULL THEN
    UPDATE clients SET last_activity_at = greatest(last_activity_at, now()) WHERE id = NEW.client_id;
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS contact_requests_link_client ON contact_requests;
CREATE TRIGGER contact_requests_link_client BEFORE INSERT ON contact_requests
  FOR EACH ROW EXECUTE FUNCTION link_to_client();
DROP TRIGGER IF EXISTS appointments_link_client ON appointments;
CREATE TRIGGER appointments_link_client BEFORE INSERT ON appointments
  FOR EACH ROW EXECUTE FUNCTION link_to_client();

/* ------------------------------------------------------------------ */
/* Notes de séance (contenu chiffré par l'application, AES-256-GCM)    */
/* ------------------------------------------------------------------ */

CREATE TABLE IF NOT EXISTS session_notes (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id       UUID        NOT NULL REFERENCES clients (id) ON DELETE CASCADE,
  appointment_id  UUID        REFERENCES appointments (id) ON DELETE SET NULL,
  session_date    DATE        NOT NULL,
  -- Titre et texte chiffrés ensemble ; jamais de contenu en clair en base.
  content_enc     TEXT        NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS session_notes_client_idx ON session_notes (client_id, session_date DESC);

/* ------------------------------------------------------------------ */
/* Devis, factures, avoirs                                             */
/* ------------------------------------------------------------------ */

-- Une série par type et par année : D-2027-0001, F-2027-0001, A-2027-0001.
CREATE TABLE IF NOT EXISTS billing_counters (
  kind  TEXT NOT NULL,
  year  INT  NOT NULL,
  last  INT  NOT NULL,
  PRIMARY KEY (kind, year)
);

CREATE TABLE IF NOT EXISTS billing_documents (
  id               UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  kind             TEXT        NOT NULL CHECK (kind IN ('devis', 'facture', 'avoir')),
  status           TEXT        NOT NULL DEFAULT 'brouillon'
                   CHECK (status IN ('brouillon', 'emis', 'accepte', 'refuse', 'paye', 'annule')),
  -- Attribué à l'émission seulement, par issue_billing_document() : pas de trou dans la série.
  number           TEXT        UNIQUE,
  client_id        UUID        REFERENCES clients (id) ON DELETE SET NULL,
  -- Copie figée des identités au moment de l'émission.
  client_snapshot  JSONB       NOT NULL DEFAULT '{}',
  seller_snapshot  JSONB,
  source_id        UUID        REFERENCES billing_documents (id),  -- devis d'origine, ou facture annulée par un avoir
  subject          TEXT,
  service_start    DATE,
  service_end      DATE,
  lines            JSONB       NOT NULL DEFAULT '[]',
  vat_mode         TEXT        NOT NULL DEFAULT 'franchise' CHECK (vat_mode IN ('franchise', 'assujetti')),
  total_ht_cents   BIGINT      NOT NULL DEFAULT 0,
  total_vat_cents  BIGINT      NOT NULL DEFAULT 0,
  total_ttc_cents  BIGINT      NOT NULL DEFAULT 0,
  -- Facture : délai de paiement ; devis : durée de validité (jours).
  term_days        INT         NOT NULL DEFAULT 30 CHECK (term_days BETWEEN 0 AND 365),
  issue_date       DATE,
  due_date         DATE,       -- échéance (facture) ou fin de validité (devis)
  notes            TEXT,
  paid_at          DATE,
  payment_method   TEXT
);
CREATE INDEX IF NOT EXISTS billing_documents_client_idx ON billing_documents (client_id);
CREATE INDEX IF NOT EXISTS billing_documents_kind_idx ON billing_documents (kind, created_at DESC);

-- Une pièce émise ne se modifie plus et ne se supprime pas (on corrige une facture par un avoir).
-- Restent modifiables : le statut, le paiement et le lien vers la fiche client (suppression RGPD).
CREATE OR REPLACE FUNCTION billing_documents_guard() RETURNS trigger AS $$
DECLARE
  mutable CONSTANT TEXT[] := ARRAY['status', 'paid_at', 'payment_method', 'updated_at', 'client_id'];
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.number IS NOT NULL THEN
      RAISE EXCEPTION 'La pièce % est émise : elle ne peut pas être supprimée', OLD.number USING ERRCODE = 'P0001';
    END IF;
    RETURN OLD;
  END IF;
  IF OLD.number IS NOT NULL AND (to_jsonb(NEW) - mutable) IS DISTINCT FROM (to_jsonb(OLD) - mutable) THEN
    RAISE EXCEPTION 'La pièce % est émise : son contenu ne peut plus être modifié', OLD.number USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS billing_documents_guard ON billing_documents;
CREATE TRIGGER billing_documents_guard BEFORE UPDATE OR DELETE ON billing_documents
  FOR EACH ROW EXECUTE FUNCTION billing_documents_guard();

-- Émission : verrouille le brouillon, prend le numéro suivant de la série et fixe la date du jour (Paris).
-- Tout se fait dans la même transaction : un numéro pris est forcément utilisé.
CREATE OR REPLACE FUNCTION issue_billing_document(doc_id UUID, seller JSONB) RETURNS TEXT AS $$
DECLARE
  d      billing_documents;
  today  DATE := (now() AT TIME ZONE 'Europe/Paris')::date;
  y      INT  := extract(year FROM (now() AT TIME ZONE 'Europe/Paris'))::int;
  n      INT;
  num    TEXT;
BEGIN
  SELECT * INTO d FROM billing_documents WHERE id = doc_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Pièce introuvable' USING ERRCODE = 'P0002'; END IF;
  IF d.number IS NOT NULL THEN RETURN d.number; END IF;
  IF jsonb_array_length(d.lines) = 0 THEN RAISE EXCEPTION 'Ajoutez au moins une ligne' USING ERRCODE = 'P0001'; END IF;
  IF coalesce(d.client_snapshot->>'name', '') = '' THEN RAISE EXCEPTION 'Client manquant' USING ERRCODE = 'P0001'; END IF;

  INSERT INTO billing_counters (kind, year, last) VALUES (d.kind, y, 1)
  ON CONFLICT (kind, year) DO UPDATE SET last = billing_counters.last + 1
  RETURNING last INTO n;

  num := CASE d.kind WHEN 'devis' THEN 'D' WHEN 'facture' THEN 'F' ELSE 'A' END
         || '-' || y || '-' || lpad(n::text, 4, '0');

  UPDATE billing_documents
     SET number = num, status = 'emis', issue_date = today, due_date = today + d.term_days,
         seller_snapshot = seller, updated_at = now()
   WHERE id = doc_id;
  RETURN num;
END $$ LANGUAGE plpgsql;
