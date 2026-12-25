-- Administration de l'avis d'orientation et des séances (carte « assistant qui
-- oriente le BA », ticket 21 ; spécification AO53 à AO58 ; ADR-0034, points 6 et 7).
-- Règles dans @app/shared (installation-settings.ts : NIGHTLY_RUN_SETTINGS ;
-- orientation-statistics.ts : orientationStatistics), reproduites ici comme
-- seconde barrière :
-- - trois Réglages d'installation de plus, dans leurs bornes, remplacés et rétablis
--   par les fonctions des migrations 0053 et 0054, avec leur historique ;
-- - l'administrateur lit des agrégats, jamais un avis, une séance ni une note : la
--   lecture de ces tables reste celle des migrations 0058 à 0066.

-- Réglages du passage de nuit (AO53) -------------------------------------------
ALTER TABLE installation_setting DROP CONSTRAINT installation_setting_setting_check;
ALTER TABLE installation_setting ADD CONSTRAINT installation_setting_setting_check
  CHECK (setting IN ('assistantUrl', 'assistantModel', 'googleClientId', 'googleClientSecret', 'microsoftClientId', 'microsoftClientSecret',
                     'orientationNightlyTime', 'orientationAttempts', 'orientationRetryDelayMinutes'));
ALTER TABLE installation_setting_change DROP CONSTRAINT installation_setting_change_setting_check;
ALTER TABLE installation_setting_change ADD CONSTRAINT installation_setting_change_setting_check
  CHECK (setting IN ('assistantUrl', 'assistantModel', 'googleClientId', 'googleClientSecret', 'microsoftClientId', 'microsoftClientSecret',
                     'orientationNightlyTime', 'orientationAttempts', 'orientationRetryDelayMinutes'));

ALTER TABLE installation_setting ADD CONSTRAINT installation_setting_nightly_run_bounds CHECK (
  CASE setting
    WHEN 'orientationNightlyTime' THEN value ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
    WHEN 'orientationAttempts' THEN value ~ '^[0-3]$'
    -- De 5 à 180.
    WHEN 'orientationRetryDelayMinutes' THEN value ~ '^([5-9]|[1-9][0-9]|1[0-7][0-9]|180)$'
    ELSE true
  END
);

-- Comme en 0055, avec les réglages du passage de nuit : le traitement de fond les lit à chaque passage.
CREATE OR REPLACE FUNCTION installation_setting_value(p_setting text) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT s.value FROM installation_setting s
  WHERE s.setting = p_setting
    AND p_setting IN ('assistantUrl', 'assistantModel', 'orientationNightlyTime', 'orientationAttempts', 'orientationRetryDelayMinutes')
$$;

-- Thème des propositions retenues ou écartées (AO55) -----------------------------
-- L'avis remplacé disparaît (AO16) : son thème est noté avec le choix, par la base.
-- Vide seulement pour un choix antérieur à cette migration, dont l'avis a déjà été
-- remplacé : il ne compte dans aucun thème.
ALTER TABLE orientation_retained_proposal ADD COLUMN theme integer
  CONSTRAINT orientation_retained_proposal_theme CHECK (theme BETWEEN 1 AND 8);
ALTER TABLE orientation_rejected_proposal ADD COLUMN theme integer
  CONSTRAINT orientation_rejected_proposal_theme CHECK (theme BETWEEN 1 AND 8);
UPDATE orientation_retained_proposal p SET theme = a.theme FROM orientation_advice a WHERE a.id = p.advice_id;
UPDATE orientation_rejected_proposal p SET theme = a.theme FROM orientation_advice a WHERE a.id = p.advice_id;

CREATE FUNCTION note_orientation_proposal_theme() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.theme := (SELECT a.theme FROM orientation_advice a WHERE a.id = NEW.advice_id);
  RETURN NEW;
END
$$;
CREATE TRIGGER orientation_retained_proposal_note_theme
  BEFORE INSERT ON orientation_retained_proposal FOR EACH ROW EXECUTE FUNCTION note_orientation_proposal_theme();
CREATE TRIGGER orientation_rejected_proposal_note_theme
  BEFORE INSERT ON orientation_rejected_proposal FOR EACH ROW EXECUTE FUNCTION note_orientation_proposal_theme();

-- Chiffres (AO54 à AO56) -------------------------------------------------------
-- Une seule fonction, qui ne livre que des nombres, des durées et les dates du
-- passage de nuit : ni identifiant, ni personne, ni initiative, ni contenu. Forme :
-- OrientationAggregates de @app/shared. Calculés sur ce qui est conservé : une
-- séance effacée, ou une initiative supprimée, n'y compte plus. Décisions de la
-- responsable fonctionnelle du 25.12.2026 (ticket 21) :
-- - une séance compte sous la version de son dernier tour, ou de sa conclusion, traité ;
-- - « en attente » : les propositions sans suite des avis et des conclusions conservés ;
-- - le dernier passage est « en cours » (endedAt vide) tant qu'un de ses avis n'est pas terminé.
CREATE FUNCTION admin_orientation_statistics(p_recent_days integer) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM require_admin();
  RETURN jsonb_build_object(
    'advice', (
      SELECT coalesce(jsonb_agg(to_jsonb(g)), '[]') FROM (
        SELECT j.created_at >= now() - make_interval(days => p_recent_days) AS "recent",
               j.status AS "status",
               count(*) AS "adviceCount",
               -- De la lecture à la fin de la dernière tentative.
               coalesce(sum(extract(epoch FROM j.finished_at - j.read_at)), 0)::double precision AS "processingSeconds"
        FROM orientation_job j
        WHERE j.status IN ('succeeded', 'failed')
        GROUP BY 1, 2
      ) g
    ),
    'lastNight', (
      SELECT jsonb_build_object(
        'startedAt', n.started_at,
        -- Aucune initiative changée : terminé aussitôt.
        'endedAt', CASE WHEN count(j.id) = count(j.finished_at) THEN coalesce(max(j.finished_at), n.started_at) END,
        'queuedCount', count(j.id),
        'treatedCount', count(j.finished_at)
      )
      FROM orientation_night n LEFT JOIN orientation_job j ON j.night = n.night
      WHERE n.night = (SELECT max(night) FROM orientation_night)
      GROUP BY n.night, n.started_at
    ),
    'sessions', (
      SELECT coalesce(jsonb_agg(to_jsonb(g)), '[]') FROM (
        SELECT v.guide_version AS "guideVersion", s.theme AS "theme", s.status AS "status", c.decided_by AS "decidedBy",
               count(*) AS "sessionCount", sum(t.answered) AS "turnCount"
        FROM questioning_session s
        LEFT JOIN LATERAL (
          SELECT q.guide_version FROM questioning_turn q
          WHERE q.session_id = s.id AND q.guide_version IS NOT NULL
          ORDER BY q.created_at DESC, q.number DESC LIMIT 1
        ) v ON true
        LEFT JOIN LATERAL (
          SELECT q.decided_by FROM questioning_turn q
          WHERE q.session_id = s.id AND q.kind = 'conclusion' AND q.status = 'answered'
        ) c ON true
        CROSS JOIN LATERAL (
          SELECT count(*) AS answered FROM questioning_turn q
          WHERE q.session_id = s.id AND q.kind = 'turn' AND q.status = 'answered'
        ) t
        GROUP BY 1, 2, 3, 4
      ) g
    ),
    'proposals', (
      SELECT coalesce(jsonb_agg(to_jsonb(g)), '[]') FROM (
        SELECT p.guide AS "guide", p.guide_version AS "guideVersion", p.theme AS "theme", p.kind AS "kind", p.choice AS "choice",
               count(*) AS "proposalCount"
        FROM (
          SELECT 'orientation' AS guide, r.guide_version, r.theme, r.kind, 'retained' AS choice FROM orientation_retained_proposal r
          UNION ALL
          SELECT 'orientation', r.guide_version, r.theme, r.kind, 'rejected' FROM orientation_rejected_proposal r
          UNION ALL
          SELECT 'orientation', a.guide_version, a.theme, e.proposal ->> 'kind', 'pending'
          FROM orientation_advice a CROSS JOIN LATERAL jsonb_array_elements(a.proposals) WITH ORDINALITY AS e (proposal, position)
          WHERE NOT EXISTS (SELECT 1 FROM orientation_retained_proposal r WHERE r.advice_id = a.id AND r.proposal_index = e.position - 1)
            AND NOT EXISTS (SELECT 1 FROM orientation_rejected_proposal r WHERE r.advice_id = a.id AND r.proposal_index = e.position - 1)
          UNION ALL
          SELECT 'questioning', r.guide_version, s.theme, r.kind, 'retained'
          FROM session_retained_proposal r JOIN questioning_session s ON s.id = r.session_id
          UNION ALL
          SELECT 'questioning', r.guide_version, s.theme, r.kind, 'rejected'
          FROM session_rejected_proposal r JOIN questioning_session s ON s.id = r.session_id
          UNION ALL
          SELECT 'questioning', q.guide_version, s.theme, e.proposal ->> 'kind', 'pending'
          FROM questioning_turn q JOIN questioning_session s ON s.id = q.session_id
            CROSS JOIN LATERAL jsonb_array_elements(q.proposals) WITH ORDINALITY AS e (proposal, position)
          WHERE q.kind = 'conclusion' AND q.status = 'answered'
            AND NOT EXISTS (SELECT 1 FROM session_retained_proposal r WHERE r.session_id = s.id AND r.proposal_index = e.position - 1)
            AND NOT EXISTS (SELECT 1 FROM session_rejected_proposal r WHERE r.session_id = s.id AND r.proposal_index = e.position - 1)
        ) p
        WHERE p.theme IS NOT NULL
        GROUP BY 1, 2, 3, 4, 5
      ) g
    )
  );
END
$$;
