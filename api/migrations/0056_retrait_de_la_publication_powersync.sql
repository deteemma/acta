-- Retrait de l'ébauche PowerSync (hors-ligne-mobile ticket 11, HL35, ADR-0030
-- décision 7) : la publication créée en 0002 ne sert plus. Le mobile hors ligne
-- passera par une copie locale servie par l'API (ADR-0030).

DROP PUBLICATION IF EXISTS powersync;
