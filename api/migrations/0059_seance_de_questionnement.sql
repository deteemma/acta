-- Séance de questionnement (carte « assistant qui oriente le BA », ticket 18 ;
-- spécification AO33 à AO40, AO43, AO51, AO57 ; ADR-0035). Règles dans @app/shared
-- (questioning-session.ts, roles.ts : conductQuestioningSession,
-- viewQuestioningSession), reproduites ici comme seconde barrière :
-- - une séance porte sur un thème de 1 à 8 et compte au plus 5 tours ; une séance
--   ouverte au plus par personne et par initiative (AO33, AO34, AO36) ;
-- - elle est privée à son auteur, encore membre de l'initiative : ni les autres
--   membres, ni l'administrateur, ni la lecture d'un avis d'orientation ne la
--   voient (AO33, AO58) ;
-- - lancer et répondre : propriétaire ou contributeur, initiative non archivée,
--   compte actif ; seul le traitement de fond fait avancer un tour (AO40) ;
-- - un tour non terminé compte comme la demande non terminée de son auteur (AS3).

CREATE TABLE questioning_session (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  initiative_id uuid NOT NULL REFERENCES initiative (id) ON DELETE CASCADE,
  author_id     text NOT NULL REFERENCES app_user (id),
  theme         integer NOT NULL CONSTRAINT questioning_session_theme CHECK (theme BETWEEN 1 AND 8),
  -- « concluded » servira au ticket 19, « abandoned » au ticket 20.
  status        text NOT NULL DEFAULT 'open' CONSTRAINT questioning_session_status CHECK (status IN (
    'open', 'concluded', 'abandoned')),
  created_at    timestamptz NOT NULL DEFAULT now(),
  -- Pour la clé des tours, qui reprennent l'initiative et l'auteur de leur séance.
  CONSTRAINT questioning_session_owner UNIQUE (id, initiative_id, author_id)
);
CREATE UNIQUE INDEX questioning_session_one_open ON questioning_session (author_id, initiative_id)
  WHERE status = 'open';
CREATE INDEX questioning_session_initiative_idx ON questioning_session (initiative_id);

ALTER TABLE questioning_session ENABLE ROW LEVEL SECURITY;
CREATE POLICY questioning_session_select ON questioning_session FOR SELECT
  USING (
    (author_id = current_app_user_id() AND has_initiative_role(initiative_id, 'reader'))
    OR current_user_is_assistant_worker()
  );
CREATE POLICY questioning_session_insert ON questioning_session FOR INSERT
  WITH CHECK (
    author_id = current_app_user_id()
    AND has_initiative_role(initiative_id, 'contributor')
    AND NOT initiative_is_archived(initiative_id)
    AND current_user_is_active()
    AND status = 'open'
  );

CREATE TABLE questioning_turn (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id    uuid NOT NULL,
  initiative_id uuid NOT NULL,
  author_id     text NOT NULL,
  number        integer NOT NULL CONSTRAINT questioning_turn_number CHECK (number BETWEEN 1 AND 5),
  -- Langue d'ACTA de l'auteur au moment du tour (AO39).
  locale        text NOT NULL CONSTRAINT questioning_turn_locale CHECK (locale IN ('fr', 'en')),
  status        text NOT NULL DEFAULT 'pending' CONSTRAINT questioning_turn_status CHECK (status IN (
    'pending', 'running', 'answered', 'failed', 'cancelled')),
  created_at    timestamptz NOT NULL DEFAULT now(),
  -- Date de lecture des données, au passage En cours (AO37).
  read_at       timestamptz,
  -- Fin : posée par la base au passage à un statut définitif.
  finished_at   timestamptz,
  -- Délai applicable, celui en vigueur au début du traitement (AO6).
  timeout_minutes integer,
  -- Guide de l'assistant envoyé avec ce tour (AO51).
  guide_version text,
  -- De 1 à 3 questions, puis une réponse par question, null si laissée sans réponse (AO36).
  questions     jsonb CONSTRAINT questioning_turn_questions CHECK (
    jsonb_typeof(questions) = 'array' AND jsonb_array_length(questions) BETWEEN 1 AND 3),
  answers       jsonb CONSTRAINT questioning_turn_answers CHECK (jsonb_typeof(answers) = 'array'),
  failure_reason text CONSTRAINT questioning_turn_failure_reason CHECK (failure_reason IN (
    'timeout', 'unavailable', 'noAnswer', 'dataTooLarge')),
  cancellation_reason text CONSTRAINT questioning_turn_cancellation_reason CHECK (cancellation_reason IN (
    'byAuthor', 'accessLost', 'accountDeactivated')),
  -- Panneau ouvert par l'auteur : le tour n'est plus un avis non lu (AO40).
  opened_at     timestamptz CONSTRAINT questioning_turn_opened CHECK (opened_at IS NULL OR status IN ('answered', 'failed')),
  CONSTRAINT questioning_turn_session FOREIGN KEY (session_id, initiative_id, author_id)
    REFERENCES questioning_session (id, initiative_id, author_id) ON DELETE CASCADE,
  CONSTRAINT questioning_turn_state CHECK (
    CASE status
      WHEN 'pending' THEN read_at IS NULL AND finished_at IS NULL AND questions IS NULL AND answers IS NULL
        AND failure_reason IS NULL AND cancellation_reason IS NULL
      WHEN 'running' THEN read_at IS NOT NULL AND timeout_minutes IS NOT NULL AND guide_version IS NOT NULL
        AND finished_at IS NULL AND questions IS NULL AND answers IS NULL
        AND failure_reason IS NULL AND cancellation_reason IS NULL
      WHEN 'answered' THEN read_at IS NOT NULL AND guide_version IS NOT NULL AND finished_at IS NOT NULL
        AND questions IS NOT NULL AND failure_reason IS NULL AND cancellation_reason IS NULL
      WHEN 'failed' THEN finished_at IS NOT NULL AND questions IS NULL AND answers IS NULL
        AND failure_reason IS NOT NULL AND cancellation_reason IS NULL
      WHEN 'cancelled' THEN finished_at IS NOT NULL AND questions IS NULL AND answers IS NULL
        AND failure_reason IS NULL AND cancellation_reason IS NOT NULL
    END
  )
);
-- Un tour échoué ou annulé ne compte pas parmi les 5 (AO42).
CREATE UNIQUE INDEX questioning_turn_one_per_number ON questioning_turn (session_id, number)
  WHERE status IN ('pending', 'running', 'answered');
CREATE UNIQUE INDEX questioning_turn_one_unfinished ON questioning_turn (author_id)
  WHERE status IN ('pending', 'running');
CREATE INDEX questioning_turn_session_idx ON questioning_turn (session_id, created_at);
CREATE INDEX questioning_turn_queue_idx ON questioning_turn (created_at, id) WHERE status = 'pending';
CREATE INDEX questioning_turn_unread_idx ON questioning_turn (author_id)
  WHERE status IN ('answered', 'failed') AND opened_at IS NULL;

ALTER TABLE questioning_turn ENABLE ROW LEVEL SECURITY;
CREATE POLICY questioning_turn_select ON questioning_turn FOR SELECT
  USING (
    (author_id = current_app_user_id() AND has_initiative_role(initiative_id, 'reader'))
    OR current_user_is_assistant_worker()
  );
CREATE POLICY questioning_turn_insert ON questioning_turn FOR INSERT
  WITH CHECK (
    author_id = current_app_user_id()
    AND has_initiative_role(initiative_id, 'contributor')
    AND NOT initiative_is_archived(initiative_id)
    AND current_user_is_active()
    AND status = 'pending'
  );
CREATE POLICY questioning_turn_update ON questioning_turn FOR UPDATE
  USING (current_user_is_assistant_worker()) WITH CHECK (current_user_is_assistant_worker());
-- L'auteur ouvre un tour prêt et y répond, rien d'autre (déclencheur ci-dessous).
CREATE POLICY questioning_turn_update_by_author ON questioning_turn FOR UPDATE
  USING (author_id = current_app_user_id() AND has_initiative_role(initiative_id, 'reader') AND status IN ('answered', 'failed'))
  WITH CHECK (author_id = current_app_user_id() AND has_initiative_role(initiative_id, 'reader') AND status IN ('answered', 'failed'));

-- Un tour suit le précédent, une fois celui-ci répondu par le BA (AO36).
CREATE FUNCTION enforce_questioning_turn_order() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM questioning_session WHERE id = NEW.session_id AND status = 'open')
     OR EXISTS (SELECT 1 FROM questioning_turn WHERE session_id = NEW.session_id AND status = 'answered' AND answers IS NULL)
     OR NEW.number <> 1 + (SELECT count(*) FROM questioning_turn WHERE session_id = NEW.session_id AND status = 'answered') THEN
    RAISE EXCEPTION 'un tour suit le précédent, dans une séance ouverte'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'questioning_turn_order';
  END IF;
  RETURN NEW;
END
$$;
CREATE TRIGGER questioning_turn_order
  BEFORE INSERT ON questioning_turn FOR EACH ROW EXECUTE FUNCTION enforce_questioning_turn_order();

-- Statuts définitifs, colonnes du tour figées, fin posée par la base ; l'auteur ne
-- change que l'ouverture et ses réponses, une seule fois chacune.
CREATE FUNCTION enforce_questioning_turn() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF (NEW.id, NEW.session_id, NEW.initiative_id, NEW.author_id, NEW.number, NEW.locale, NEW.created_at)
     IS DISTINCT FROM
     (OLD.id, OLD.session_id, OLD.initiative_id, OLD.author_id, OLD.number, OLD.locale, OLD.created_at) THEN
    RAISE EXCEPTION 'un tour de séance ne se modifie pas'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'questioning_turn_frozen';
  END IF;

  IF NOT current_user_is_assistant_worker() THEN
    IF (NEW.status, NEW.read_at, NEW.finished_at, NEW.timeout_minutes, NEW.guide_version, NEW.questions,
        NEW.failure_reason, NEW.cancellation_reason)
       IS DISTINCT FROM
       (OLD.status, OLD.read_at, OLD.finished_at, OLD.timeout_minutes, OLD.guide_version, OLD.questions,
        OLD.failure_reason, OLD.cancellation_reason) THEN
      RAISE EXCEPTION 'seul le traitement de fond fait avancer un tour de séance'
        USING ERRCODE = 'check_violation', CONSTRAINT = 'questioning_turn_frozen';
    END IF;
    IF NEW.answers IS DISTINCT FROM OLD.answers THEN
      IF NOT has_initiative_role(OLD.initiative_id, 'contributor') OR initiative_is_archived(OLD.initiative_id)
         OR NOT current_user_is_active() THEN
        RAISE EXCEPTION 'répondre à un tour est réservé à un contributeur d’une initiative non archivée'
          USING ERRCODE = 'insufficient_privilege';
      END IF;
      IF OLD.status <> 'answered' OR OLD.answers IS NOT NULL
         OR jsonb_array_length(NEW.answers) <> jsonb_array_length(OLD.questions)
         OR EXISTS (SELECT 1 FROM jsonb_array_elements(NEW.answers) AS a (answer)
                    WHERE jsonb_typeof(answer) NOT IN ('string', 'null')
                       OR char_length(answer #>> '{}') > 2000) THEN
        RAISE EXCEPTION 'réponses à un tour refusées'
          USING ERRCODE = 'check_violation', CONSTRAINT = 'questioning_turn_answers_once';
      END IF;
    END IF;
    -- La première ouverture reste ; répondre à un tour, c'est l'avoir ouvert.
    NEW.opened_at := coalesce(OLD.opened_at, now());
    RETURN NEW;
  END IF;

  IF (NEW.answers, NEW.opened_at) IS DISTINCT FROM (OLD.answers, OLD.opened_at) THEN
    RAISE EXCEPTION 'seul son auteur ouvre un tour et y répond'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'questioning_turn_frozen';
  END IF;
  IF NOT (
    (OLD.status = 'pending' AND NEW.status IN ('running', 'failed', 'cancelled'))
    OR (OLD.status = 'running' AND NEW.status IN ('answered', 'failed', 'cancelled'))
  ) THEN
    RAISE EXCEPTION 'passage de statut refusé : % vers %', OLD.status, NEW.status
      USING ERRCODE = 'check_violation', CONSTRAINT = 'questioning_turn_transition';
  END IF;
  IF NEW.status IN ('answered', 'failed', 'cancelled') THEN
    NEW.finished_at := now();
  END IF;
  RETURN NEW;
END
$$;
CREATE TRIGGER questioning_turn_enforce
  BEFORE UPDATE ON questioning_turn FOR EACH ROW EXECUTE FUNCTION enforce_questioning_turn();

-- Demande et tour, une seule chose non terminée par personne (AS3, AO40) -------
-- Chaque table a son index unique ; ce déclencheur refuse l'une quand l'autre attend.
-- Le verrou, par auteur, tient jusqu'à la fin de la transaction : deux envois
-- simultanés ne se croisent pas.
CREATE FUNCTION enforce_one_unfinished_assistant_work() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('assistant_unfinished:' || NEW.author_id, 0));
  IF EXISTS (SELECT 1 FROM assistant_request WHERE author_id = NEW.author_id AND status IN ('pending', 'running'))
     OR EXISTS (SELECT 1 FROM questioning_turn WHERE author_id = NEW.author_id AND status IN ('pending', 'running')) THEN
    RAISE EXCEPTION 'une demande ou un tour de séance attend déjà l’assistant (assistant_request_one_unfinished)'
      USING ERRCODE = 'unique_violation', CONSTRAINT = 'assistant_request_one_unfinished';
  END IF;
  RETURN NEW;
END
$$;
CREATE TRIGGER assistant_request_one_unfinished_work
  BEFORE INSERT ON assistant_request FOR EACH ROW EXECUTE FUNCTION enforce_one_unfinished_assistant_work();
CREATE TRIGGER questioning_turn_one_unfinished_work
  BEFORE INSERT ON questioning_turn FOR EACH ROW EXECUTE FUNCTION enforce_one_unfinished_assistant_work();

-- Même fonction qu'en migration 0038, plus : un tour non terminé, nommé
-- « questioning_session » dans le refus.
CREATE OR REPLACE FUNCTION my_unfinished_assistant_request() RETURNS TABLE (usage text, status text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT usage, status FROM assistant_request
  WHERE author_id = current_app_user_id() AND status IN ('pending', 'running')
  UNION ALL
  SELECT 'questioning_session', status FROM questioning_turn
  WHERE author_id = current_app_user_id() AND status IN ('pending', 'running')
$$;

-- Même fonction qu'en migration 0038, plus : les tours arrivés avant la demande
-- passent avant elle (AO40). Toujours un seul nombre, pour l'auteur seul.
CREATE OR REPLACE FUNCTION assistant_queue_ahead(p_request_id uuid) RETURNS integer
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  mine assistant_request%ROWTYPE;
BEGIN
  SELECT * INTO mine FROM assistant_request
  WHERE id = p_request_id AND author_id = current_app_user_id() AND status = 'pending'
    AND has_initiative_role(initiative_id, 'reader');
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  RETURN (SELECT count(*)::integer FROM assistant_request
          WHERE status = 'pending' AND (created_at, id) < (mine.created_at, mine.id))
       + (SELECT count(*)::integer FROM questioning_turn
          WHERE status = 'pending' AND (created_at, id) < (mine.created_at, mine.id));
END
$$;
