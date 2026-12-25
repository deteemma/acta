-- Abandon et effacement d'une séance de questionnement (carte « assistant qui
-- oriente le BA », ticket 20 ; spécification AO41, AO43, AO45, AO48, AO57). Règles
-- dans @app/shared (roles.ts : abandonQuestioningSession, eraseQuestioningSession),
-- reproduites ici comme seconde barrière :
-- - l'auteur, encore membre de l'initiative (lecteur compris, archivée comprise),
--   abandonne sa séance ouverte ou efface une de ses séances, et personne d'autre ;
-- - un tour non terminé est d'abord annulé, « annulée par vous » : la base n'abandonne
--   ni n'efface une séance qui en a un ;
-- - effacer la séance emporte ses tours, sa conclusion, sa note et les traces de ses
--   propositions (ON DELETE CASCADE, migrations 0059 et 0065) ; les éléments retenus restent.

-- Fin de la séance : la conclusion reçue, ou l'abandon ; posée par la base.
ALTER TABLE questioning_session ADD COLUMN ended_at timestamptz;
UPDATE questioning_session s SET ended_at = t.finished_at
  FROM questioning_turn t
  WHERE s.status = 'concluded' AND t.session_id = s.id AND t.kind = 'conclusion' AND t.status = 'answered';
ALTER TABLE questioning_session
  ADD CONSTRAINT questioning_session_ended CHECK ((status = 'open') = (ended_at IS NULL));

CREATE OR REPLACE FUNCTION enforce_questioning_session() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF (NEW.id, NEW.initiative_id, NEW.author_id, NEW.theme, NEW.created_at, NEW.ended_at)
     IS DISTINCT FROM (OLD.id, OLD.initiative_id, OLD.author_id, OLD.theme, OLD.created_at, OLD.ended_at) THEN
    RAISE EXCEPTION 'une séance de questionnement ne change que de statut'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'questioning_session_frozen';
  END IF;
  IF OLD.status = 'open' AND NEW.status <> 'open' THEN
    NEW.ended_at := now();
  END IF;
  RETURN NEW;
END
$$;

CREATE POLICY questioning_session_abandon_by_author ON questioning_session FOR UPDATE
  USING (author_id = current_app_user_id() AND has_initiative_role(initiative_id, 'reader') AND status = 'open')
  WITH CHECK (
    author_id = current_app_user_id() AND has_initiative_role(initiative_id, 'reader') AND status = 'abandoned'
    AND NOT EXISTS (SELECT 1 FROM questioning_turn t
                    WHERE t.session_id = questioning_session.id AND t.status IN ('pending', 'running'))
  );
CREATE POLICY questioning_session_erase_by_author ON questioning_session FOR DELETE
  USING (
    author_id = current_app_user_id() AND has_initiative_role(initiative_id, 'reader')
    AND NOT EXISTS (SELECT 1 FROM questioning_turn t
                    WHERE t.session_id = questioning_session.id AND t.status IN ('pending', 'running'))
  );

-- L'auteur annule son tour non terminé, rien d'autre (déclencheur ci-dessous).
CREATE POLICY questioning_turn_cancel_by_author ON questioning_turn FOR UPDATE
  USING (author_id = current_app_user_id() AND has_initiative_role(initiative_id, 'reader') AND status IN ('pending', 'running'))
  WITH CHECK (author_id = current_app_user_id() AND has_initiative_role(initiative_id, 'reader')
              AND status = 'cancelled' AND cancellation_reason = 'byAuthor');

-- Même fonction qu'en migration 0065, plus : l'annulation par l'auteur.
CREATE OR REPLACE FUNCTION enforce_questioning_turn() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF (NEW.id, NEW.session_id, NEW.initiative_id, NEW.author_id, NEW.number, NEW.locale, NEW.created_at)
     IS DISTINCT FROM
     (OLD.id, OLD.session_id, OLD.initiative_id, OLD.author_id, OLD.number, OLD.locale, OLD.created_at)
     OR ((NEW.kind, NEW.decided_by) IS DISTINCT FROM (OLD.kind, OLD.decided_by)
         AND NOT (current_user_is_assistant_worker() AND OLD.kind = 'turn' AND OLD.status = 'running'
                  AND NEW.kind = 'conclusion' AND NEW.status = 'answered' AND NEW.decided_by = 'assistant')) THEN
    RAISE EXCEPTION 'un tour de séance ne se modifie pas'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'questioning_turn_frozen';
  END IF;

  IF NOT current_user_is_assistant_worker() THEN
    -- Annulation par l'auteur (AO41, AO45) : le statut et sa raison seuls changent.
    IF OLD.status IN ('pending', 'running') AND NEW.status = 'cancelled' AND NEW.cancellation_reason = 'byAuthor'
       AND (NEW.read_at, NEW.finished_at, NEW.timeout_minutes, NEW.guide_version, NEW.questions, NEW.answers,
            NEW.failure_reason, NEW.synthesis, NEW.proposals, NEW.opened_at)
           IS NOT DISTINCT FROM
           (OLD.read_at, OLD.finished_at, OLD.timeout_minutes, OLD.guide_version, OLD.questions, OLD.answers,
            OLD.failure_reason, OLD.synthesis, OLD.proposals, OLD.opened_at) THEN
      NEW.finished_at := now();
      RETURN NEW;
    END IF;
    IF (NEW.status, NEW.read_at, NEW.finished_at, NEW.timeout_minutes, NEW.guide_version, NEW.questions,
        NEW.failure_reason, NEW.cancellation_reason, NEW.synthesis, NEW.proposals)
       IS DISTINCT FROM
       (OLD.status, OLD.read_at, OLD.finished_at, OLD.timeout_minutes, OLD.guide_version, OLD.questions,
        OLD.failure_reason, OLD.cancellation_reason, OLD.synthesis, OLD.proposals) THEN
      RAISE EXCEPTION 'seul le traitement de fond fait avancer un tour de séance'
        USING ERRCODE = 'check_violation', CONSTRAINT = 'questioning_turn_frozen';
    END IF;
    IF NEW.answers IS DISTINCT FROM OLD.answers THEN
      IF NOT has_initiative_role(OLD.initiative_id, 'contributor') OR initiative_is_archived(OLD.initiative_id)
         OR NOT current_user_is_active() THEN
        RAISE EXCEPTION 'répondre à un tour est réservé à un contributeur d’une initiative non archivée'
          USING ERRCODE = 'insufficient_privilege';
      END IF;
      IF OLD.kind <> 'turn' OR OLD.status <> 'answered' OR OLD.answers IS NOT NULL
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
