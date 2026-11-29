-- Avis non lu (carte « assistant », ticket 20 ; spécification AS23, AS40 ; ADR-0006).
-- Règle dans @app/shared (assistant-requests.ts : isUnread, UNREAD_STATUSES ;
-- roles.ts : openAssistantAdvice), reproduite ici comme seconde barrière :
-- - un avis non lu est une demande Répondue ou Échouée que l'auteur n'a pas encore
--   ouverte ; ouvrir sa carte la marque comme lue, une fois pour toutes ;
-- - seul l'auteur, encore membre de l'initiative (lecteur compris, archivée
--   comprise), la marque, jamais le traitement de fond ; la date est posée par la base ;
-- - une demande que l'auteur ne voit plus (initiative quittée) ne compte pas : la
--   lecture reste celle de la migration 0038.
-- Les demandes déjà terminées avant ce ticket sont tenues pour lues : leurs cartes
-- étaient montrées ouvertes, sans signal.

ALTER TABLE assistant_request
  ADD COLUMN opened_at timestamptz,
  ADD CONSTRAINT assistant_request_opened CHECK (opened_at IS NULL OR status IN ('answered', 'failed'));

-- Le déclencheur, qui refuse toute écriture sans changement de statut, est
-- suspendu le temps de cette reprise.
ALTER TABLE assistant_request DISABLE TRIGGER assistant_request_enforce;
UPDATE assistant_request SET opened_at = finished_at WHERE status IN ('answered', 'failed');
ALTER TABLE assistant_request ENABLE TRIGGER assistant_request_enforce;

-- Avis non lus de l'auteur, toutes initiatives confondues (compteur global).
CREATE INDEX assistant_request_unread_idx ON assistant_request (author_id)
  WHERE status IN ('answered', 'failed') AND opened_at IS NULL;

CREATE POLICY assistant_request_open_by_author ON assistant_request FOR UPDATE
  USING (author_id = current_app_user_id() AND has_initiative_role(initiative_id, 'reader'))
  WITH CHECK (
    author_id = current_app_user_id()
    AND has_initiative_role(initiative_id, 'reader')
    AND status IN ('answered', 'failed')
    AND opened_at IS NOT NULL
  );

-- Mêmes règles qu'en migration 0044, plus : l'ouverture ne change que la date
-- d'ouverture, d'une demande Répondue ou Échouée pas encore ouverte, et la base la
-- date elle-même ; elle ne s'efface plus ensuite.
CREATE OR REPLACE FUNCTION enforce_assistant_request() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.id <> OLD.id OR NEW.initiative_id <> OLD.initiative_id OR NEW.author_id <> OLD.author_id
     OR NEW.usage <> OLD.usage OR NEW.element_ids <> OLD.element_ids
     OR NEW.element_references <> OLD.element_references
     OR NEW.question IS DISTINCT FROM OLD.question OR NEW.mode <> OLD.mode OR NEW.locale <> OLD.locale
     OR NEW.created_at <> OLD.created_at
     OR (OLD.status <> 'pending' AND NEW.read_elements IS DISTINCT FROM OLD.read_elements) THEN
    RAISE EXCEPTION 'une demande à l’assistant ne se modifie pas'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'assistant_request_frozen';
  END IF;
  IF NEW.opened_at IS DISTINCT FROM OLD.opened_at THEN
    IF current_user_is_assistant_worker() OR OLD.opened_at IS NOT NULL OR OLD.status NOT IN ('answered', 'failed')
       OR (NEW.status, NEW.read_at, NEW.read_elements, NEW.timeout_minutes, NEW.hermes_run_id,
           NEW.advice, NEW.failure_reason, NEW.cancellation_reason, NEW.finished_at)
          IS DISTINCT FROM
          (OLD.status, OLD.read_at, OLD.read_elements, OLD.timeout_minutes, OLD.hermes_run_id,
           OLD.advice, OLD.failure_reason, OLD.cancellation_reason, OLD.finished_at) THEN
      RAISE EXCEPTION 'seule l’ouverture d’un avis non lu le marque comme lu'
        USING ERRCODE = 'check_violation', CONSTRAINT = 'assistant_request_opened';
    END IF;
    NEW.opened_at := now();
    RETURN NEW;
  END IF;
  IF NOT current_user_is_assistant_worker() AND (
       NEW.read_at IS DISTINCT FROM OLD.read_at
       OR NEW.read_elements IS DISTINCT FROM OLD.read_elements
       OR NEW.timeout_minutes IS DISTINCT FROM OLD.timeout_minutes
       OR NEW.hermes_run_id IS DISTINCT FROM OLD.hermes_run_id
       OR NEW.advice IS DISTINCT FROM OLD.advice
       OR NEW.failure_reason IS DISTINCT FROM OLD.failure_reason) THEN
    RAISE EXCEPTION 'seul le traitement de fond fait avancer une demande à l’assistant'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'assistant_request_frozen';
  END IF;
  IF NOT (
    (OLD.status = 'pending' AND NEW.status IN ('running', 'failed', 'cancelled'))
    OR (OLD.status = 'running' AND NEW.status IN ('answered', 'failed', 'cancelled'))
  ) THEN
    RAISE EXCEPTION 'passage de statut refusé : % vers %', OLD.status, NEW.status
      USING ERRCODE = 'check_violation', CONSTRAINT = 'assistant_request_transition';
  END IF;
  IF NEW.status IN ('answered', 'failed', 'cancelled') THEN
    NEW.finished_at := now();
  END IF;
  RETURN NEW;
END
$$;
