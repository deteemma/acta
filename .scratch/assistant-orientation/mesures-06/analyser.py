"""Durées et tokens des réponses de la mesure du ticket 06.
Usage : python analyser.py [--texte]   (lit resultats/res-*.json)
Avec --texte, écrit aussi chaque réponse dans reponses/<cas>.md."""
import json
import pathlib
import sys

ici = pathlib.Path(__file__).parent
print(f"{'cas':52} {'total':>7} {'charge':>7} {'lus':>6} {'lecture':>8} {'écrits':>7} {'écriture':>9} {'tok/s':>6}")
for f in sorted((ici / "resultats").glob("res-[0-9]*.json")):
    try:
        r = json.loads(f.read_text(encoding="utf-8"))
    except ValueError:
        print(f.name, "réponse absente ou incomplète")
        continue
    if "message" not in r:
        print(f.name, str(r)[:200])
        continue
    s = lambda k: r.get(k, 0) / 1e9
    ecriture = s("eval_duration")
    print(f"{f.stem[4:]:52} {s('total_duration'):7.0f} {s('load_duration'):7.1f} {r.get('prompt_eval_count', 0):6} "
          f"{s('prompt_eval_duration'):8.1f} {r['eval_count']:7} {ecriture:9.0f} {r['eval_count'] / ecriture:6.1f}")
    if "--texte" in sys.argv:
        (ici / "reponses").mkdir(exist_ok=True)
        m = r["message"]
        (ici / "reponses" / f"{f.stem[4:]}.md").write_text(
            f"{m['content'].strip()}\n\n---\n\nRéflexion : {len(m.get('thinking') or '')} caractères ; réponse : {len(m['content'])} caractères.\n",
            encoding="utf-8")
