-- Administration de l'assistant (carte « assistant », ticket 21 ; spécification
-- AS32 à AS34, AS40 ; ADR-0006). Règles dans @app/shared (assistant-admin.ts :
-- ASSISTANT_SETTINGS_BOUNDS, assistantSettingsInputSchema, assistantStatistics),
-- reproduites ici comme seconde barrière :
-- - l'administrateur règle les quatre paramètres, ensemble ; les bornes et le
--   délai approfondi jamais inférieur au délai rapide sont les contraintes de la
--   migration 0038 ; aucune écriture directe dans app_settings (migration 0024) ;
-- - il lit des chiffres globaux (ADR-0025), jamais une demande : la lecture des demandes
--   reste celle de la migration 0038 (l'auteur seul). Les chiffres ne sont donnés
--   ni par personne ni par initiative, et portent sur les demandes conservées :
--   une demande effacée, ou supprimée avec son initiative, n'y compte plus.

CREATE FUNCTION admin_set_assistant_settings(
  p_concurrency integer,
  p_quick_timeout_minutes integer,
  p_thorough_timeout_minutes integer,
  p_max_data_tokens integer
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM require_admin();
  UPDATE app_settings SET
    assistant_concurrency = p_concurrency,
    assistant_quick_timeout_minutes = p_quick_timeout_minutes,
    assistant_thorough_timeout_minutes = p_thorough_timeout_minutes,
    assistant_max_data_tokens = p_max_data_tokens;
END
$$;

-- Agrégats des demandes conservées (AS33, ADR-0025), regroupés par période (créées
-- dans les p_recent_days derniers jours ou avant ; durée fixée par @app/shared,
-- ASSISTANT_STATISTICS_RECENT_DAYS), statut, usage, mode et raison d'échec. Ni
-- auteur, ni initiative, ni contenu (AS34). Durées en secondes : attente de la
-- création au passage En cours ; traitement du passage En cours à la fin.
CREATE FUNCTION admin_assistant_statistics(p_recent_days integer) RETURNS TABLE (
  recent boolean,
  status text,
  usage text,
  mode text,
  failure_reason text,
  request_count integer,
  processed_count integer,
  processing_seconds double precision,
  waited_count integer,
  waiting_seconds double precision
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM require_admin();
  RETURN QUERY
  SELECT
    r.created_at >= now() - make_interval(days => p_recent_days),
    r.status,
    r.usage,
    r.mode,
    r.failure_reason,
    count(*)::integer,
    count(*) FILTER (WHERE r.read_at IS NOT NULL AND r.finished_at IS NOT NULL)::integer,
    coalesce(sum(extract(epoch FROM r.finished_at - r.read_at)) FILTER (
      WHERE r.read_at IS NOT NULL AND r.finished_at IS NOT NULL), 0)::double precision,
    count(*) FILTER (WHERE r.read_at IS NOT NULL)::integer,
    coalesce(sum(extract(epoch FROM r.read_at - r.created_at)) FILTER (WHERE r.read_at IS NOT NULL), 0)::double precision
  FROM assistant_request r
  GROUP BY 1, r.status, r.usage, r.mode, r.failure_reason;
END
$$;
