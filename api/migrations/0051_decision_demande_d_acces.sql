-- Décision de l'administrateur sur les Demandes d'accès (ADR-0026,
-- connexion-externe ticket 02). Règles dans @app/shared (access-requests.ts :
-- decisionRefusal), reproduites ici comme seconde barrière (ADR-0006).
--
-- - acceptation : la personne devient Utilisateur (sans initiative), qui garde
--   l'auteur et la date de l'acceptation ; la demande disparaît ;
-- - refus : la demande reste, refusée, avec son auteur et sa date ;
-- - suppression : seulement d'une demande refusée (l'API supprime aussi le
--   compte Keycloak, ce qui libère le courriel).
-- L'administrateur passe uniquement par les fonctions admin_* ci-dessous.

ALTER TABLE access_request DROP CONSTRAINT access_request_status_check;
ALTER TABLE access_request ADD CONSTRAINT access_request_status_check CHECK (status IN ('pending', 'refused'));
ALTER TABLE access_request
  ADD COLUMN decided_by      text,
  ADD COLUMN decided_by_name text,
  ADD COLUMN decided_at      timestamptz,
  -- Une demande refusée porte toujours son auteur et sa date ; en attente, aucun.
  ADD CONSTRAINT access_request_decision CHECK (
    (status = 'pending' AND decided_by IS NULL AND decided_at IS NULL)
    OR (status = 'refused' AND decided_by IS NOT NULL AND decided_at IS NOT NULL)
  );

-- Trace de l'acceptation (CE14) : « admis le … par … ».
ALTER TABLE app_user
  ADD COLUMN accepted_by_name text,
  ADD COLUMN accepted_at      timestamptz;

-- Utilisateurs admis par acceptation : trace affichée dans l'onglet « Comptes »,
-- et rien d'autre de leur ligne.
CREATE FUNCTION admin_accepted_users() RETURNS TABLE (id text, accepted_by_name text, accepted_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM require_admin();
  RETURN QUERY SELECT u.id, u.accepted_by_name, u.accepted_at FROM app_user u WHERE u.accepted_at IS NOT NULL;
END
$$;

-- Nom de l'auteur de la décision, figé au moment où il décide.
CREATE FUNCTION admin_decider_name() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce(nullif(display_name, ''), email, id) FROM app_user WHERE id = current_app_user_id()
$$;

CREATE FUNCTION admin_lock_access_request(p_account_id text) RETURNS access_request
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  request access_request;
BEGIN
  SELECT * INTO request FROM access_request WHERE account_id = p_account_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'demande d’accès inconnue'
      USING ERRCODE = 'no_data_found', CONSTRAINT = 'access_request_unknown';
  END IF;
  RETURN request;
END
$$;

-- Acceptation, d'une demande en attente ou refusée.
CREATE FUNCTION admin_accept_access_request(p_account_id text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  request access_request;
BEGIN
  PERFORM require_admin();
  request := admin_lock_access_request(p_account_id);
  INSERT INTO app_user (id, email, display_name, accepted_by_name, accepted_at)
  VALUES (request.account_id, request.email, request.display_name, admin_decider_name(), now());
  DELETE FROM access_request WHERE account_id = p_account_id;
END
$$;

-- Refus, d'une demande en attente seulement.
CREATE FUNCTION admin_refuse_access_request(p_account_id text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  request access_request;
BEGIN
  PERFORM require_admin();
  request := admin_lock_access_request(p_account_id);
  IF request.status <> 'pending' THEN
    RAISE EXCEPTION 'seule une demande en attente se refuse'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'access_request_not_pending';
  END IF;
  UPDATE access_request
  SET status = 'refused', decided_by = current_app_user_id(), decided_by_name = admin_decider_name(), decided_at = now()
  WHERE account_id = p_account_id;
END
$$;

-- Suppression, d'une demande refusée seulement (CE16).
CREATE FUNCTION admin_delete_access_request(p_account_id text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  request access_request;
BEGIN
  PERFORM require_admin();
  request := admin_lock_access_request(p_account_id);
  IF request.status <> 'refused' THEN
    RAISE EXCEPTION 'seule une demande refusée se supprime'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'access_request_not_refused';
  END IF;
  DELETE FROM access_request WHERE account_id = p_account_id;
END
$$;
