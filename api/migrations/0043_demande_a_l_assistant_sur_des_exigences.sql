-- Brouillon de scénarios Gherkin (carte « assistant », ticket 17 ; spécification
-- AS10, AS17, AS29b). Règles dans @app/shared (createAssistantRequestSchema,
-- REQUIREMENT_USAGES, acceptsScenarios, sameGherkinLanguage), reproduites ici
-- comme seconde barrière :
-- - de 1 à 3 exigences, distinctes (AS10), l'exigence d'origine en premier ;
-- - des exigences de solution fonctionnelles de l'initiative, lisibles par
--   l'auteur (la RLS des exigences s'applique au déclencheur), à la création ;
--   devenues d'un autre type ensuite, la demande devient Échouée à la lecture (AS17) ;
-- - toutes de la langue de la première : celle de leur fonctionnalité, sinon la
--   langue d'ACTA de l'auteur au moment de la demande (AS29b, décision du 29.11.2026) ;
-- - leurs références écrites par la base à la création, figées ensuite (migration 0041).

ALTER TABLE assistant_request
  DROP CONSTRAINT assistant_request_element_count,
  ADD CONSTRAINT assistant_request_element_count CHECK (
    CASE usage
      WHEN 'review_page' THEN cardinality(element_ids) = 1
      WHEN 'check_traceability' THEN cardinality(element_ids) BETWEEN 1 AND 2
      WHEN 'prepare_workshop' THEN cardinality(element_ids) = 1
      WHEN 'draft_gherkin' THEN cardinality(element_ids) BETWEEN 1 AND 3
      ELSE cardinality(element_ids) = 0
    END
  );

-- À la création : pages de l'initiative (migration 0041), action non fermée de
-- l'initiative (migration 0042), ou exigences de solution fonctionnelles de même langue.
CREATE OR REPLACE FUNCTION assistant_request_elements() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  refs text[];
  languages int;
BEGIN
  IF NEW.usage IN ('review_page', 'check_traceability') THEN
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
    -- Aucune page : le nombre d'éléments est refusé ensuite (assistant_request_element_count).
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
