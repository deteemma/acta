// Rejeu des guides (AO52), exécuté sur le serveur dans un conteneur de l'image d'ACTA branché au
// seul réseau acta-assistant-modele, comme l'API (ADR-0035, point 6). Envoie à Ollama, une à une,
// les requêtes de /d/payloads (ou celles données en arguments) ; écrit les réponses dans /d/res et
// une ligne par requête dans /d/journal.txt. node:http : aucun délai d'attente
// (le fetch de Node coupe après 300 s sans en-têtes de réponse).
import { appendFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import http from 'node:http';

const OLLAMA = new URL(process.env.OLLAMA_URL ?? 'http://ollama:11434');
const poster = (chemin, corps) => new Promise((resolve, reject) => {
  const req = http.request({ hostname: OLLAMA.hostname, port: OLLAMA.port, path: chemin, method: 'POST',
    headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(corps) } }, (res) => {
    let data = '';
    res.setEncoding('utf8');
    res.on('data', (c) => (data += c));
    res.on('end', () => resolve({ status: res.statusCode, data }));
  });
  req.on('error', reject);
  req.end(corps);
});
const ps = () => new Promise((resolve) => http.get(new URL('/api/ps', OLLAMA), (res) => {
  let d = ''; res.on('data', (c) => (d += c)); res.on('end', () => resolve(d));
}).on('error', (e) => resolve(String(e))));

mkdirSync('/d/res', { recursive: true });
const fichiers = process.argv.length > 2 ? process.argv.slice(2) : readdirSync('/d/payloads').filter((f) => f.endsWith('.json')).sort();
for (const f of fichiers) {
  const debut = Date.now();
  let ligne;
  try {
    const { status, data } = await poster('/api/chat', readFileSync(`/d/payloads/${f}`, 'utf8'));
    writeFileSync(`/d/res/${f}`, data);
    ligne = `${f} http ${status} ${Math.round((Date.now() - debut) / 1000)} s`;
  } catch (e) {
    ligne = `${f} erreur ${e.message} ${Math.round((Date.now() - debut) / 1000)} s`;
  }
  appendFileSync('/d/journal.txt', `${new Date().toISOString()} ${ligne} | ps ${await ps()}\n`);
}
appendFileSync('/d/journal.txt', 'fin\n');
