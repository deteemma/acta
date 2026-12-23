-- Tentatives d'un avis d'orientation (carte « assistant qui oriente le BA »,
-- ticket 15 ; spécification AO10, AO53). Règles dans @app/shared
-- (orientation-advice.ts : orientationAttempts, orientationRetryAt) :
-- - chaque avis garde le nombre de tentatives et le délai en vigueur au début du
--   passage : ses relances les suivent, même si le réglage change entre-temps ;
-- - une tentative échouée remet l'avis en file pour l'heure de sa relance, tant
--   qu'il reste des tentatives ; sinon l'avis échoue ;
-- - un passage à 0 tentative ne met rien en file : aucun travail n'en porte 0.
-- Les politiques de la migration 0058 restent : seul le traitement de fond lit et
-- écrit la file.

ALTER TABLE orientation_job
  ADD COLUMN attempts integer NOT NULL DEFAULT 1
    CONSTRAINT orientation_job_attempts CHECK (attempts BETWEEN 1 AND 3),
  ADD COLUMN retry_delay_minutes integer NOT NULL DEFAULT 30
    CONSTRAINT orientation_job_retry_delay CHECK (retry_delay_minutes BETWEEN 5 AND 180),
  ADD COLUMN failed_attempts integer NOT NULL DEFAULT 0,
  ADD COLUMN retry_at timestamptz;

-- Travaux déjà terminés en échec : leur seule tentative a échoué.
UPDATE orientation_job SET failed_attempts = 1 WHERE status = 'failed';

-- Les valeurs viennent toujours du passage (API) ; pas de valeur cachée.
ALTER TABLE orientation_job
  ALTER COLUMN attempts DROP DEFAULT,
  ALTER COLUMN retry_delay_minutes DROP DEFAULT;

ALTER TABLE orientation_job
  ADD CONSTRAINT orientation_job_failed_attempts CHECK (
    CASE status
      WHEN 'failed' THEN failed_attempts = attempts
      ELSE failed_attempts BETWEEN 0 AND attempts - 1
    END
  ),
  -- Une relance n'est prévue qu'après un échec.
  ADD CONSTRAINT orientation_job_retry_at CHECK (retry_at IS NULL OR failed_attempts > 0);

-- La file suit l'heure de la relance, sinon celle de la mise en file (AO10).
DROP INDEX orientation_job_queue_idx;
CREATE INDEX orientation_job_queue_idx ON orientation_job ((coalesce(retry_at, created_at)), id) WHERE status = 'pending';
