-- Question libre à l'assistant (carte « assistant », ticket 14 ; spécification
-- AS10, AS11). Règle dans @app/shared (createAssistantRequestSchema), reproduite
-- ici comme seconde barrière : seule la question libre porte un texte, et elle
-- en porte toujours un. La longueur (2 000 caractères au plus) est déjà vérifiée
-- par la contrainte assistant_request_question (migration 0038).
ALTER TABLE assistant_request
  ADD CONSTRAINT assistant_request_question_usage
    CHECK ((usage = 'free_question') = (question IS NOT NULL));
