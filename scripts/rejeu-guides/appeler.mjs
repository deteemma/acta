// Rejeu des guides (AO52), exécuté sur le serveur dans un conteneur de l'image d'ACTA branché au
// seul réseau acta-assistant-modele, comme l'API (ADR-0035, point 6). Envoie à Ollama, une à une,
// les requêtes de /d/payloads (ou celles données en arguments), avec la taille de contexte inscrite
// dans le modèle (ADR-0036) ; écrit les réponses dans /d/res et une ligne par requête dans
// /d/journal.txt. node:http : aucun délai d'attente (le fetch de Node coupe après 300 s sans
// en-têtes de réponse).
import { appendFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import http from 'node:http';

const OLLAMA = new URL(process.env.OLLAMA_URL ?? 'http://ollama:11434');
const send = (path, body) => new Promise((resolve, reject) => {
  const req = http.request({ hostname: OLLAMA.hostname, port: OLLAMA.port, path, method: body ? 'POST' : 'GET',
    headers: body ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) } : {} }, (res) => {
    let data = '';
    res.setEncoding('utf8');
    res.on('data', (chunk) => (data += chunk));
    res.on('end', () => resolve({ status: res.statusCode, data }));
  });
  req.on('error', reject);
  req.end(body);
});
/** Comme OllamaClient.contextLength (api) : sans valeur dans le modèle, aucune taille n'est imposée. */
async function contextOptions(model) {
  const { parameters } = JSON.parse((await send('/api/show', JSON.stringify({ model }))).data);
  const value = /^num_ctx\s+(\d+)\s*$/m.exec(parameters ?? '')?.[1];
  return value ? { options: { num_ctx: Number(value) } } : {};
}
const loadedModels = () => send('/api/ps').then(({ data }) => data, String);

mkdirSync('/d/res', { recursive: true });
const files = process.argv.length > 2 ? process.argv.slice(2) : readdirSync('/d/payloads').filter((f) => f.endsWith('.json')).sort();
for (const file of files) {
  const start = Date.now();
  const seconds = () => Math.round((Date.now() - start) / 1000);
  let line;
  try {
    const request = JSON.parse(readFileSync(`/d/payloads/${file}`, 'utf8'));
    const { status, data } = await send('/api/chat', JSON.stringify({ ...request, ...(await contextOptions(request.model)) }));
    writeFileSync(`/d/res/${file}`, data);
    line = `${file} http ${status} ${seconds()} s`;
  } catch (e) {
    line = `${file} erreur ${e.message} ${seconds()} s`;
  }
  appendFileSync('/d/journal.txt', `${new Date().toISOString()} ${line} | ps ${await loadedModels()}\n`);
}
appendFileSync('/d/journal.txt', 'fin\n');
