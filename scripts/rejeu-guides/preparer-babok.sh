#!/usr/bin/env bash
# Rejeu des guides (AO52) : relève le référentiel BABOK de la base locale (application
# démarrée) dans sortie/babok-brut.txt, pour les règles des actions suggérées.
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p sortie
bash ../sql.sh "SELECT json_build_object(
 'ka', (SELECT json_agg(row_to_json(k) ORDER BY position) FROM (SELECT id, section, name_en, name_fr, summary_en, summary_fr, position FROM babok_knowledge_area) k),
 'tasks', (SELECT json_agg(row_to_json(t) ORDER BY position) FROM (SELECT id, section, name_en, name_fr, summary_en, summary_fr, knowledge_area_id, position FROM babok_task) t),
 'techniques', (SELECT json_agg(row_to_json(t) ORDER BY position) FROM (SELECT id, section, name_en, name_fr, summary_en, summary_fr, position FROM babok_technique) t),
 'links', (SELECT json_agg(json_build_object('task_id', l.task_id, 'technique_id', l.technique_id) ORDER BY t.position) FROM babok_task_technique l JOIN babok_technique t ON t.id = l.technique_id)
) AS b" > sortie/babok-brut.txt
echo "référentiel relevé dans sortie/babok-brut.txt"
