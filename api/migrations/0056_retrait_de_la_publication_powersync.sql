-- Retrait de l'ébauche PowerSync (hors-ligne-mobile ticket 11, HL35, ADR-0030
-- décision 7) : la publication créée en 0002 ne sert plus. Le mobile hors ligne
-- garde sa copie locale par l'API.

DROP PUBLICATION IF EXISTS powersync;
