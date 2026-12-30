// Faux Ollama, pour essayer en local les avis d'orientation et les séances de
// questionnement sans le vrai modèle. Répond aux deux appels d'ACTA (OllamaClient) :
// /api/show et /api/chat. Lancé par scripts/faux-ollama.sh, dans l'image d'ACTA.
//
// La réponse est tirée du schéma reçu (`format`) : tâches BABOK et techniques y sont
// celles d'ACTA. api/src/assistant/fake-ollama.test.ts vérifie que les lecteurs
// d'@app/shared l'acceptent.
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';

/** Comportements, avec ce que voit la personne dans ACTA. */
export const BEHAVIOURS = {
  normal: 'répond tout de suite',
  conclure: 'comme normal, mais l’assistant décide de conclure la séance au tour suivant',
  lent: 'répond après un délai (60 secondes, ou le nombre donné)',
  muet: 'ne répond jamais : échec au délai maximal réglé dans l’Administration',
  refus: 'refuse la demande : « l’assistant n’a pas pu répondre »',
  coupe: 'coupe la réponse : « assistant indisponible »',
  injoignable: 'ne répond à rien : les demandes restent en attente',
};

const MARK = '[Faux Ollama]';

/** Une proposition de chaque sorte ; le besoin et l'exigence citent d'autres propositions. */
function proposals(schema) {
  const fields = (kind) => schema.items.anyOf.find((form) => form.properties.kind.enum[0] === kind).properties;
  const action = fields('action');
  const base = (title) => ({ title: `${MARK} ${title}`, text: `${MARK} Texte d’essai.`, justification: `${MARK} Raison d’essai.` });
  const stakeholder = `${MARK} Partie prenante`;
  return [
    { kind: 'stakeholder', ...base('Partie prenante'), name: stakeholder, roles: [fields('stakeholder').roles.items.enum[0]], influence: 'high', interest: 'medium' },
    { kind: 'need', ...base('Besoin'), nature: fields('need').nature.enum[0], origin_stakeholders: [stakeholder] },
    { kind: 'requirement', ...base('Exigence'), requirement_type: fields('requirement').requirement_type.enum[0], needs: [`${MARK} Besoin`], sources: [stakeholder] },
    { kind: 'question', ...base('Question'), questioned_stakeholders: [stakeholder] },
    { kind: 'risk', ...base('Risque'), probability: 'low', impact: 'high' },
    { kind: 'action', ...base('Action'), babok_task: action.babok_task.enum[0], ...(action.technique.enum.length > 0 && { technique: action.technique.enum[0] }) },
  ];
}

/** Réponse conforme au schéma reçu : avis, conclusion de séance ou tour de questions. */
export function answerFor(format, { conclude = false } = {}) {
  if (format.anyOf) {
    const { theme, to_do, proposals: list } = format.anyOf[0].properties;
    return {
      situation: `${MARK} Situation d’essai, sans rapport avec l’initiative.`,
      theme: { number: theme.properties.number.enum[0], reason: `${MARK} Raison d’essai.` },
      to_do: to_do.items.properties.babok_task.enum.map((task) => ({ babok_task: task, text: `${MARK} À faire pour la tâche ${task}.` })),
      proposals: proposals(list),
    };
  }
  if (format.properties.synthesis) {
    return { synthesis: `${MARK} Synthèse d’essai.`, proposals: proposals(format.properties.proposals), session_note: `${MARK} Note d’essai.` };
  }
  return conclude ? { questions: [], conclude: true } : { questions: [`${MARK} Première question ?`, `${MARK} Seconde question ?`], conclude: false };
}

export function createFakeOllama({ behaviour = 'normal', delayMs = 60_000 } = {}) {
  if (!Object.hasOwn(BEHAVIOURS, behaviour)) throw new Error(`Comportement inconnu : ${behaviour} (${Object.keys(BEHAVIOURS).join(', ')})`);
  return createServer((request, response) => {
    let text = '';
    request.setEncoding('utf8');
    request.on('data', (chunk) => (text += chunk));
    request.on('end', () => {
      if (behaviour === 'injoignable') return void request.socket.destroy();
      if (request.url === '/api/show') return void response.end(JSON.stringify({ parameters: 'num_ctx 131072' }));
      if (request.url !== '/api/chat') return void response.writeHead(404).end();
      if (behaviour === 'muet') return;
      if (behaviour === 'refus') return void response.writeHead(400).end(JSON.stringify({ error: 'refus demandé' }));
      const answer = JSON.stringify(answerFor(JSON.parse(text).format, { conclude: behaviour === 'conclure' }));
      const send = () => {
        const half = Math.ceil(answer.length / 2);
        const part = (content, done) => `${JSON.stringify({ message: { role: 'assistant', content }, done })}\n`;
        response.write(part(answer.slice(0, half), false));
        if (behaviour === 'coupe') response.end();
        else response.end(part(answer.slice(half), true));
      };
      if (behaviour !== 'lent') return void send();
      const timer = setTimeout(send, delayMs);
      response.on('close', () => clearTimeout(timer));
    });
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [behaviour = 'normal', seconds = '60'] = process.argv.slice(2);
  createFakeOllama({ behaviour, delayMs: Number(seconds) * 1000 }).listen(11434, () => console.log(`Faux Ollama : ${behaviour}`));
  // Oublié en marche, il répondrait au passage de la nuit suivante : il s'arrête à minuit.
  const midnight = new Date();
  midnight.setHours(24, 0, 0, 0);
  setTimeout(() => process.exit(0), midnight.getTime() - Date.now());
  for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => process.exit(0));
}
