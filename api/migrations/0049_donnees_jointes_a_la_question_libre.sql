-- Données jointes à une question libre (carte « assistant », ticket 23 ;
-- spécification AS11, AS42). Règles dans @app/shared (createAssistantRequestSchema,
-- FREE_QUESTION_PAGE_COUNT, initiativeIsOptional, defaultInitiativeSent, placedOn),
-- reproduites ici comme seconde barrière :
-- - une question libre peut ne pas transmettre l'initiative, et c'est ce qu'elle
--   a toujours fait jusqu'ici : les questions libres déjà posées sont corrigées ;
-- - de zéro à deux pages jointes, distinctes, de l'initiative, lisibles par
--   l'auteur à la création ; leurs références sont écrites par la base ;
-- - posée depuis une page restée jointe en premier, elle se range sur cette page
--   (placed_on_page), figé après la création, comme le reste de la demande.

ALTER TABLE assistant_request
  DROP CONSTRAINT assistant_request_initiative_sent,
  ADD CONSTRAINT assistant_request_initiative_sent CHECK (
    initiative_sent OR usage IN ('review_page', 'check_traceability', 'free_question')
  ),
  ADD COLUMN placed_on_page boolean NOT NULL DEFAULT false,
  ADD CONSTRAINT assistant_request_placed_on_page CHECK (
    NOT placed_on_page OR (usage = 'free_question' AND cardinality(element_ids) >= 1)
  ),
  DROP CONSTRAINT assistant_request_element_count,
  ADD CONSTRAINT assistant_request_element_count CHECK (
    CASE usage
      WHEN 'review_page' THEN cardinality(element_ids) = 1
      WHEN 'check_traceability' THEN cardinality(element_ids) BETWEEN 1 AND 2
      WHEN 'free_question' THEN cardinality(element_ids) BETWEEN 0 AND 2
      WHEN 'prepare_workshop' THEN cardinality(element_ids) = 1
      WHEN 'draft_gherkin' THEN cardinality(element_ids) BETWEEN 1 AND 3
      ELSE cardinality(element_ids) = 0
    END
  );

-- Les questions libres déjà posées n'ont jamais rien transmis (AS11) : le choix
-- enregistré le dit. Les déclencheurs qui figent la demande et contrôlent ses
-- passages de statut sont suspendus le temps de la correction, dans la transaction
-- de la migration.
ALTER TABLE assistant_request DISABLE TRIGGER assistant_request_initiative_sent_frozen;
ALTER TABLE assistant_request DISABLE TRIGGER assistant_request_enforce;
UPDATE assistant_request SET initiative_sent = false WHERE usage = 'free_question';
ALTER TABLE assistant_request ENABLE TRIGGER assistant_request_enforce;
ALTER TABLE assistant_request ENABLE TRIGGER assistant_request_initiative_sent_frozen;

CREATE FUNCTION assistant_request_placed_on_page_frozen() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.placed_on_page <> OLD.placed_on_page THEN
    RAISE EXCEPTION 'une demande à l’assistant ne se modifie pas'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'assistant_request_frozen';
  END IF;
  RETURN NEW;
END
$$;
CREATE TRIGGER assistant_request_placed_on_page_frozen
  BEFORE UPDATE ON assistant_request FOR EACH ROW EXECUTE FUNCTION assistant_request_placed_on_page_frozen();

-- À la création : pages de l'initiative pour Relire une page, la traçabilité et
-- la question libre (aucune page jointe acceptée), action non fermée de
-- l'initiative (migration 0042), ou exigences de solution fonctionnelles de même
-- langue (migration 0043).
CREATE OR REPLACE FUNCTION assistant_request_elements() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  refs text[];
  languages int;
BEGIN
  IF NEW.usage IN ('review_page', 'check_traceability', 'free_question') THEN
    IF cardinality(NEW.element_ids) <> (SELECT count(DISTINCT e) FROM unnest(NEW.element_ids) AS e) THEN
      RAISE EXCEPTION 'pages choisies en double'
        USING ERRCODE = 'check_violation', CONSTRAINT = 'assistant_request_elements_pages';
    END IF;
    SELECT array_agg(p.reference ORDER BY e.n) INTO refs
    FROM unnest(NEW.element_ids) WITH ORDINALITY AS e(id, n)
    JOIN page p ON p.id = e.id AND p.initiative_id = NEW.initiative_id;
    IF coalesce(cardinality(refs), 0) <> cardinality(NEW.element_ids) THEN
      RAISE EXCEPTION 'page choisie inconnue dans cette initiative'
        USING ERRCODE = 'check_violation', CONSTRAINT = 'assistant_request_elements_pages';
    END IF;
    -- Aucune page : refusé ensuite pour Relire une page et la traçabilité (assistant_request_element_count).
    NEW.element_references := coalesce(refs, '{}');
  ELSIF NEW.usage = 'prepare_workshop' THEN
    SELECT array_agg(t.reference) INTO refs
    FROM unnest(NEW.element_ids) AS e(id)
    JOIN ticket t ON t.id = e.id AND t.initiative_id = NEW.initiative_id AND t.type = 'action'
    JOIN ticket_status s ON s.type = t.type AND s.code = t.status AND NOT s.closed;
    IF coalesce(cardinality(refs), 0) <> cardinality(NEW.element_ids) THEN
      RAISE EXCEPTION 'action non fermée inconnue dans cette initiative'
        USING ERRCODE = 'check_violation', CONSTRAINT = 'assistant_request_elements_action';
    END IF;
    -- Aucune action : le nombre d'éléments est refusé ensuite (assistant_request_element_count).
    NEW.element_references := coalesce(refs, '{}');
  ELSIF NEW.usage = 'draft_gherkin' THEN
    IF cardinality(NEW.element_ids) <> (SELECT count(DISTINCT e) FROM unnest(NEW.element_ids) AS e) THEN
      RAISE EXCEPTION 'exigences choisies en double'
        USING ERRCODE = 'check_violation', CONSTRAINT = 'assistant_request_elements_requirements';
    END IF;
    SELECT array_agg(r.reference ORDER BY e.n), count(DISTINCT coalesce(f.language, NEW.locale))
      INTO refs, languages
    FROM unnest(NEW.element_ids) WITH ORDINALITY AS e(id, n)
    JOIN requirement r ON r.id = e.id AND r.initiative_id = NEW.initiative_id
      AND r.type = 'solution' AND r.subtype = 'functional'
    LEFT JOIN gherkin_feature f ON f.requirement_id = r.id;
    IF coalesce(cardinality(refs), 0) <> cardinality(NEW.element_ids) THEN
      RAISE EXCEPTION 'exigence de solution fonctionnelle inconnue dans cette initiative'
        USING ERRCODE = 'check_violation', CONSTRAINT = 'assistant_request_elements_requirements';
    END IF;
    IF languages > 1 THEN
      RAISE EXCEPTION 'exigences de langues différentes'
        USING ERRCODE = 'check_violation', CONSTRAINT = 'assistant_request_elements_requirements';
    END IF;
    -- Aucune exigence : le nombre d'éléments est refusé ensuite (assistant_request_element_count).
    NEW.element_references := coalesce(refs, '{}');
  ELSE
    NEW.element_references := '{}';
  END IF;
  RETURN NEW;
END
$$;
