-- Conclusion et notes de séance (carte « assistant qui oriente le BA », ticket 19 ;
-- spécification AO28, AO32, AO36, AO38, AO44, AO46 à AO48, AO57, AO58). Règles dans
-- @app/shared (questioning-session.ts, assistant-proposals.ts, roles.ts :
-- conductQuestioningSession, rejectProposal, eraseSessionNote), reproduites ici
-- comme seconde barrière :
-- - la conclusion est la dernière étape d'une séance, dans la même file que ses
--   tours ; reçue, elle conclut la séance, qui ne reçoit plus de tour ;
-- - ses propositions se retiennent et s'écartent comme celles d'un avis, par
--   l'auteur de la séance, dont les choix ne sont vus que de lui ;
-- - la note de séance est écrite par le traitement de fond, lue et effacée par
--   l'auteur seul, encore membre.

-- La conclusion, une étape de la séance --------------------------------------
ALTER TABLE questioning_turn
  ADD COLUMN kind text NOT NULL DEFAULT 'turn' CONSTRAINT questioning_turn_kind CHECK (kind IN ('turn', 'conclusion')),
  -- Demandée par le BA, ou décidée par l'assistant (AO36 ; chiffres d'AO55).
  ADD COLUMN decided_by text CONSTRAINT questioning_turn_decided_by CHECK (decided_by IN ('author', 'assistant')),
  ADD COLUMN synthesis text,
  ADD COLUMN proposals jsonb CONSTRAINT questioning_turn_proposals CHECK (jsonb_typeof(proposals) = 'array'),
  -- Au plus 5 tours ; la conclusion peut suivre le 5e (AO36).
  DROP CONSTRAINT questioning_turn_number,
  ADD CONSTRAINT questioning_turn_number CHECK (number BETWEEN 1 AND CASE kind WHEN 'turn' THEN 5 ELSE 6 END),
  ADD CONSTRAINT questioning_turn_conclusion CHECK (
    CASE
      WHEN kind = 'turn' THEN decided_by IS NULL AND synthesis IS NULL AND proposals IS NULL
      WHEN status = 'answered' THEN decided_by IS NOT NULL AND synthesis IS NOT NULL AND proposals IS NOT NULL
      ELSE decided_by IS NOT NULL AND synthesis IS NULL AND proposals IS NULL
    END
  ),
  -- Même contrainte qu'en migration 0059, sauf : une conclusion répondue n'a ni question ni réponse.
  DROP CONSTRAINT questioning_turn_state,
  ADD CONSTRAINT questioning_turn_state CHECK (
    CASE status
      WHEN 'pending' THEN read_at IS NULL AND finished_at IS NULL AND questions IS NULL AND answers IS NULL
        AND failure_reason IS NULL AND cancellation_reason IS NULL
      WHEN 'running' THEN read_at IS NOT NULL AND timeout_minutes IS NOT NULL AND guide_version IS NOT NULL
        AND finished_at IS NULL AND questions IS NULL AND answers IS NULL
        AND failure_reason IS NULL AND cancellation_reason IS NULL
      WHEN 'answered' THEN read_at IS NOT NULL AND guide_version IS NOT NULL AND finished_at IS NOT NULL
        AND (questions IS NOT NULL) = (kind = 'turn') AND (kind = 'turn' OR answers IS NULL)
        AND failure_reason IS NULL AND cancellation_reason IS NULL
      WHEN 'failed' THEN finished_at IS NOT NULL AND questions IS NULL AND answers IS NULL
        AND failure_reason IS NOT NULL AND cancellation_reason IS NULL
      WHEN 'cancelled' THEN finished_at IS NOT NULL AND questions IS NULL AND answers IS NULL
        AND failure_reason IS NULL AND cancellation_reason IS NOT NULL
    END
  );

-- L'auteur demande la conclusion ; il ne l'attribue pas à l'assistant.
DROP POLICY questioning_turn_insert ON questioning_turn;
CREATE POLICY questioning_turn_insert ON questioning_turn FOR INSERT
  WITH CHECK (
    author_id = current_app_user_id()
    AND has_initiative_role(initiative_id, 'contributor')
    AND NOT initiative_is_archived(initiative_id)
    AND current_user_is_active()
    AND status = 'pending'
    AND decided_by IS DISTINCT FROM 'assistant'
  );

-- Même fonction qu'en migration 0059, plus : la sorte de l'étape est figée, sauf un
-- tour en cours où l'assistant décide de conclure (AO36) ; l'auteur ne touche pas
-- à la conclusion.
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

-- Le traitement de fond conclut une séance ouverte dont la conclusion est reçue ; rien d'autre n'y change.
CREATE POLICY questioning_session_conclude ON questioning_session FOR UPDATE
  USING (current_user_is_assistant_worker() AND status = 'open')
  WITH CHECK (
    current_user_is_assistant_worker() AND status = 'concluded'
    AND EXISTS (SELECT 1 FROM questioning_turn t
                WHERE t.session_id = questioning_session.id AND t.kind = 'conclusion' AND t.status = 'answered')
  );
CREATE FUNCTION enforce_questioning_session() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF (NEW.id, NEW.initiative_id, NEW.author_id, NEW.theme, NEW.created_at)
     IS DISTINCT FROM (OLD.id, OLD.initiative_id, OLD.author_id, OLD.theme, OLD.created_at) THEN
    RAISE EXCEPTION 'une séance de questionnement ne change que de statut'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'questioning_session_frozen';
  END IF;
  RETURN NEW;
END
$$;
CREATE TRIGGER questioning_session_enforce
  BEFORE UPDATE ON questioning_session FOR EACH ROW EXECUTE FUNCTION enforce_questioning_session();

-- Notes de séance (AO46 à AO48) ----------------------------------------------
-- Effacée avec sa séance ; au plus une par séance.
CREATE TABLE session_note (
  session_id    uuid PRIMARY KEY,
  initiative_id uuid NOT NULL,
  author_id     text NOT NULL,
  text          text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT session_note_session FOREIGN KEY (session_id, initiative_id, author_id)
    REFERENCES questioning_session (id, initiative_id, author_id) ON DELETE CASCADE
);
CREATE INDEX session_note_author_idx ON session_note (author_id, initiative_id);

ALTER TABLE session_note ENABLE ROW LEVEL SECURITY;
CREATE POLICY session_note_select ON session_note FOR SELECT
  USING (author_id = current_app_user_id() AND has_initiative_role(initiative_id, 'reader'));
CREATE POLICY session_note_insert ON session_note FOR INSERT
  WITH CHECK (
    current_user_is_assistant_worker()
    AND EXISTS (SELECT 1 FROM questioning_session s WHERE s.id = session_id AND s.status = 'concluded')
  );
-- Effacer reste permis sur une initiative archivée (AO57).
CREATE POLICY session_note_delete ON session_note FOR DELETE
  USING (author_id = current_app_user_id() AND has_initiative_role(initiative_id, 'reader'));

-- Propositions de la conclusion (AO26, AO28, AO32) ---------------------------
-- À part de celles de l'avis d'orientation, vues de tous : celles d'une séance ne
-- sont vues que de son auteur, et n'entrent jamais dans un avis (AO38).

CREATE TABLE session_retained_proposal (
  session_id     uuid NOT NULL,
  proposal_index integer NOT NULL CONSTRAINT session_retained_proposal_index CHECK (proposal_index >= 0),
  initiative_id  uuid NOT NULL,
  author_id      text NOT NULL DEFAULT current_app_user_id(),
  kind           text NOT NULL CONSTRAINT session_retained_proposal_kind CHECK (kind IN (
    'stakeholder', 'need', 'requirement', 'question', 'risk', 'action')),
  guide_version  text NOT NULL,
  -- Pas de clé étrangère : supprimé, l'élément laisse sa ligne (« élément supprimé »).
  element_id     uuid NOT NULL UNIQUE,
  retained_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (session_id, proposal_index),
  CONSTRAINT session_retained_proposal_session FOREIGN KEY (session_id, initiative_id, author_id)
    REFERENCES questioning_session (id, initiative_id, author_id) ON DELETE CASCADE
);

CREATE TABLE session_rejected_proposal (
  session_id     uuid NOT NULL,
  proposal_index integer NOT NULL CONSTRAINT session_rejected_proposal_index CHECK (proposal_index >= 0),
  initiative_id  uuid NOT NULL,
  author_id      text NOT NULL DEFAULT current_app_user_id(),
  kind           text NOT NULL CONSTRAINT session_rejected_proposal_kind CHECK (kind IN (
    'stakeholder', 'need', 'requirement', 'question', 'risk', 'action')),
  title          text NOT NULL,
  guide_version  text NOT NULL,
  rejected_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (session_id, proposal_index),
  -- Effacer la séance efface aussi ses propositions écartées (AO32).
  CONSTRAINT session_rejected_proposal_session FOREIGN KEY (session_id, initiative_id, author_id)
    REFERENCES questioning_session (id, initiative_id, author_id) ON DELETE CASCADE
);
CREATE INDEX session_rejected_proposal_author_idx ON session_rejected_proposal (author_id, initiative_id);

ALTER TABLE session_retained_proposal ENABLE ROW LEVEL SECURITY;
CREATE POLICY session_retained_proposal_select ON session_retained_proposal FOR SELECT
  USING (author_id = current_app_user_id() AND has_initiative_role(initiative_id, 'reader'));
ALTER TABLE session_rejected_proposal ENABLE ROW LEVEL SECURITY;
CREATE POLICY session_rejected_proposal_select ON session_rejected_proposal FOR SELECT
  USING (author_id = current_app_user_id() AND has_initiative_role(initiative_id, 'reader'));

-- La proposition est dans la conclusion de la séance, à cet index et telle qu'elle
-- est (la clé étrangère vérifie que la séance est celle de l'auteur, sur cette
-- initiative) ; retenir et écarter s'excluent (AO28).
CREATE POLICY session_retained_proposal_insert ON session_retained_proposal FOR INSERT
  WITH CHECK (
    author_id = current_app_user_id()
    AND has_initiative_role(initiative_id, 'contributor')
    AND NOT initiative_is_archived(initiative_id)
    AND EXISTS (SELECT 1 FROM questioning_turn t
                WHERE t.session_id = session_retained_proposal.session_id AND t.kind = 'conclusion' AND t.status = 'answered'
                  AND t.guide_version = session_retained_proposal.guide_version
                  AND t.proposals -> proposal_index ->> 'kind' = session_retained_proposal.kind)
    AND NOT EXISTS (SELECT 1 FROM session_rejected_proposal j
                    WHERE j.session_id = session_retained_proposal.session_id
                      AND j.proposal_index = session_retained_proposal.proposal_index)
  );
CREATE POLICY session_rejected_proposal_insert ON session_rejected_proposal FOR INSERT
  WITH CHECK (
    author_id = current_app_user_id()
    AND has_initiative_role(initiative_id, 'contributor')
    AND NOT initiative_is_archived(initiative_id)
    AND EXISTS (SELECT 1 FROM questioning_turn t
                WHERE t.session_id = session_rejected_proposal.session_id AND t.kind = 'conclusion' AND t.status = 'answered'
                  AND t.guide_version = session_rejected_proposal.guide_version
                  AND t.proposals -> proposal_index ->> 'kind' = session_rejected_proposal.kind
                  AND t.proposals -> proposal_index ->> 'title' = session_rejected_proposal.title)
    AND NOT EXISTS (SELECT 1 FROM session_retained_proposal r
                    WHERE r.session_id = session_rejected_proposal.session_id
                      AND r.proposal_index = session_rejected_proposal.proposal_index)
  );
CREATE POLICY session_rejected_proposal_delete ON session_rejected_proposal FOR DELETE
  USING (author_id = current_app_user_id() AND has_initiative_role(initiative_id, 'contributor')
         AND NOT initiative_is_archived(initiative_id));

-- Même fonction qu'en migration 0060, plus : l'élément peut venir de la conclusion d'une séance.
CREATE OR REPLACE FUNCTION check_assistant_proposed_element() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.assistant_guide_version IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM orientation_retained_proposal
    WHERE element_id = NEW.id AND guide_version = NEW.assistant_guide_version
  ) AND NOT EXISTS (
    SELECT 1 FROM session_retained_proposal
    WHERE element_id = NEW.id AND guide_version = NEW.assistant_guide_version
  ) THEN
    RAISE EXCEPTION 'élément « proposé par l''assistant » sans proposition retenue'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'assistant_proposed_element';
  END IF;
  RETURN NULL;
END
$$;
