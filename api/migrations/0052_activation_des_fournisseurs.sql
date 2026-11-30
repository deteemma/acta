-- Activation des Fournisseurs de connexion (ADR-0027, connexion-externe
-- ticket 03). Une ligne par fournisseur dont un administrateur a fait le choix ;
-- sans ligne, le fournisseur suit `.env` (activé si ses identifiants sont
-- présents, CE24). Seule la dernière modification est gardée, sans historique
-- (CE21). Règles dans @app/shared (identity-providers.ts : checkProviderChange),
-- appliquées par l'API ; la base garde le choix et en réserve l'accès à
-- l'administrateur (ADR-0006).

CREATE TABLE identity_provider_setting (
  alias           text PRIMARY KEY CHECK (alias IN ('google', 'microsoft')),  -- alias Keycloak
  enabled         boolean NOT NULL,
  updated_by      text NOT NULL,             -- identifiant de l'administrateur
  updated_by_name text NOT NULL,             -- son nom au moment du choix
  updated_at      timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE identity_provider_setting ENABLE ROW LEVEL SECURITY;

-- Seul l'administrateur lit le réglage. Il ne l'écrit que par
-- admin_set_identity_provider ; personne ne le supprime.
CREATE POLICY identity_provider_setting_select ON identity_provider_setting FOR SELECT
  USING (current_user_is_admin());

-- Choix d'un administrateur, en son nom (admin_decider_name, migration 0051).
CREATE FUNCTION admin_set_identity_provider(p_alias text, p_enabled boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM require_admin();
  INSERT INTO identity_provider_setting (alias, enabled, updated_by, updated_by_name, updated_at)
  VALUES (p_alias, p_enabled, current_app_user_id(), admin_decider_name(), now())
  ON CONFLICT (alias) DO UPDATE
    SET enabled = EXCLUDED.enabled, updated_by = EXCLUDED.updated_by,
        updated_by_name = EXCLUDED.updated_by_name, updated_at = EXCLUDED.updated_at;
END
$$;

-- Choix à réappliquer à Keycloak au démarrage de l'API (CE24), hors de toute
-- requête d'un Utilisateur. Ne livre que l'état de chaque fournisseur, déjà
-- visible sur la page de connexion, jamais l'auteur.
CREATE FUNCTION identity_provider_choices() RETURNS TABLE (alias text, enabled boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT s.alias, s.enabled FROM identity_provider_setting s
$$;
