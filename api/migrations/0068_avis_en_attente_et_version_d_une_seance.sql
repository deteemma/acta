-- Chiffres de l'orientation (AO54, AO55 ; carte « assistant qui oriente le BA »,
-- ticket 21) : deux décisions de la responsable fonctionnelle du 25.12.2026, à la
-- validation. La fonction de la migration 0067 est remplacée ; seuls changent :
-- - « Avis encore en attente » (waitingCount) : les avis pas encore terminés, de
--   tous les passages. Un avis en retard reste compté dans son passage d'origine ;
--   le dernier passage pouvait donc paraître terminé sans rien en dire ;
-- - une séance compte sous la version de son dernier tour, ou de sa conclusion,
--   abouti : un tour échoué ou annulé ne l'attribue plus à une version qui n'a rien produit.
CREATE OR REPLACE FUNCTION admin_orientation_statistics(p_recent_days integer) RETURNS jsonb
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
        'treatedCount', count(j.finished_at),
        'waitingCount', (SELECT count(*) FROM orientation_job w WHERE w.status IN ('pending', 'running'))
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
          WHERE q.session_id = s.id AND q.status = 'answered'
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
