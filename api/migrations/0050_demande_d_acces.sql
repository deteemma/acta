-- Demande d'accès (ADR-0026, connexion-externe ticket 01) : la première
-- connexion Google ou Microsoft d'une personne inconnue crée une Demande
-- d'accès en attente, et non un Utilisateur. Le compte Keycloak de la personne
-- existe déjà (créé par sa première connexion) : il réserve son courriel dans
-- Keycloak ; la Demande d'accès le réserve aussi dans ACTA.
-- Règles dans @app/shared (access-requests.ts), reproduites ici comme seconde
-- barrière (ADR-0006).

CREATE TABLE access_request (
  account_id   text PRIMARY KEY,           -- « sub » du jeton Keycloak de la personne
  email        text,                       -- courriel transmis par le fournisseur
  display_name text,                       -- prénom et nom transmis par le fournisseur
  provider     text NOT NULL CHECK (provider IN ('google', 'microsoft')),
  -- La décision de l'administrateur viendra avec le ticket 02.
  status       text NOT NULL DEFAULT 'pending' CHECK (status = 'pending'),
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX access_request_email_key ON access_request (lower(email));

ALTER TABLE access_request ENABLE ROW LEVEL SECURITY;

-- L'administrateur voit toutes les demandes ; la personne en attente, la sienne.
CREATE POLICY access_request_select ON access_request FOR SELECT
  USING (current_user_is_admin() OR account_id = current_app_user_id());
-- Seule la personne crée sa propre demande, en attente, et seulement si elle
-- n'est pas déjà Utilisateur.
CREATE POLICY access_request_insert ON access_request FOR INSERT
  WITH CHECK (account_id = current_app_user_id() AND status = 'pending'
              AND NOT EXISTS (SELECT 1 FROM app_user WHERE id = current_app_user_id()));
-- Pas de politique UPDATE ni DELETE : la décision de l'administrateur viendra
-- avec son propre ticket.

-- La personne qui a une Demande d'accès ne devient pas Utilisateur d'elle-même
-- (CE5) : seule l'acceptation par un administrateur l'admettra (ticket 02).
DROP POLICY app_user_insert ON app_user;
CREATE POLICY app_user_insert ON app_user FOR INSERT
  WITH CHECK (id = current_app_user_id()
              AND NOT EXISTS (SELECT 1 FROM access_request WHERE account_id = current_app_user_id()));
