// Rejeu des guides (AO52) : séance de questionnement rejouée, la responsable fonctionnelle
// jouant le BA. Les données (AO37), les messages et la forme de la réponse (AO38) sont construits
// par les fonctions mêmes d'ACTA ; l'initiative fictive n'a ni note de séance ni liste d'écartées.
// Usage :
//   node seance.mjs tour <nom> <thème>      requête du tour suivant (sortie/seance/requete.json)
//   node seance.mjs reponse <nom> <thème>   lit sortie/seance/reponse.json et l'ajoute à l'état
//   node seance.mjs repondre <nom> <thème> <fichier>  réponses du BA (une par ligne, « - » : sans réponse)
//   node seance.mjs conclure <nom> <thème>  requête de la conclusion
// Quand l'assistant décide de conclure, « reponse » l'annonce : lancer alors « conclure ».
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chatRequest, DIR, loadBabok, readGuide, readInitiative, shared } from './donnees.mjs';

const {
  isThemeNumber,
  MAX_QUESTIONING_TURNS,
  parseConclusion,
  parseTurnAnswer,
  PROPOSAL_KINDS,
  questioningConclusionRequest,
  questioningTurnRequest,
  sessionGuideText,
  translate,
} = shared;
const [command, name, themeArg, answersFile] = process.argv.slice(2);
const theme = Number(themeArg);
if (!isThemeNumber(theme)) throw new Error('thème de 1 à 8 attendu');
const folder = join(DIR, 'sortie', 'seance');
mkdirSync(folder, { recursive: true });
const statePath = join(folder, `etat-${name}-${theme}.json`);
const state = existsSync(statePath) ? JSON.parse(readFileSync(statePath, 'utf8')) : { name, theme, turns: [] };
const save = () => writeFileSync(statePath, JSON.stringify(state, null, 2));
const writeRequest = (request) => writeFileSync(join(folder, 'requete.json'), chatRequest(request));

const read = readInitiative(name, loadBabok());
const conversation = () => ({
  locale: read.locale,
  guide: sessionGuideText(readGuide('questionnement.md'), theme),
  theme,
  data: read.sessionText(theme),
  notes: [],
  history: state.turns.map(({ questions, answers }) => ({ questions, answers: answers ?? [] })),
});

/** Propositions de l'avis en cours, une par ligne : « - Question : Titre (en attente) ». */
function adviceProposals() {
  const path = join(DIR, 'sortie', 'propositions-avis.txt');
  if (!existsSync(path)) return [];
  const choices = { retenue: 'retained', écartée: 'rejected', 'en attente': null };
  return readFileSync(path, 'utf8').split(/\r?\n/).filter((line) => line.trim()).map((line) => {
    const [, label, title, choice] = /^- (.+?) : (.+) \((retenue|écartée|en attente)\)$/.exec(line.trim()) ?? [];
    const kind = PROPOSAL_KINDS.find((k) => translate('fr', `proposalKind.${k}`) === label);
    if (!kind) throw new Error(`propositions-avis.txt, ligne illisible : ${line}`);
    return { kind, title, choice: choices[choice] };
  });
}

if (command === 'tour') {
  const number = state.turns.length + 1;
  if (number > MAX_QUESTIONING_TURNS) throw new Error(`${MAX_QUESTIONING_TURNS} tours au plus : demandez la conclusion`);
  writeRequest(questioningTurnRequest(conversation()));
  state.asked = 'turn';
  save();
  console.log(`requête du tour ${number} écrite`);
} else if (command === 'reponse') {
  const response = JSON.parse(readFileSync(join(folder, 'reponse.json'), 'utf8'));
  const duration = Math.round(response.total_duration / 1e9);
  const { content } = response.message;
  // Lue comme ACTA la lit : inexploitable, le tour échouerait (AO5).
  const parsed = state.asked === 'conclusion' ? parseConclusion(content, read.reading) : parseTurnAnswer(content);
  if (!parsed) console.log(`Réponse inexploitable (« l’assistant n’a pas pu répondre ») :\n${content}`);
  else if (parsed === 'conclude') console.log('L’assistant décide de conclure : lancer « conclure ».');
  else {
    if (state.asked === 'conclusion') state.conclusion = { ...parsed, duration };
    else state.turns.push({ questions: parsed, duration });
    save();
    console.log(JSON.stringify(parsed, null, 2));
  }
  console.log(`(${duration} s)`);
} else if (command === 'repondre') {
  const lines = readFileSync(answersFile, 'utf8').split(/\r?\n/).filter((line) => line.trim() !== '');
  state.turns.at(-1).answers = lines.map((line) => (line.trim() === '-' ? null : line.trim()));
  save();
  console.log('réponses enregistrées');
} else if (command === 'conclure') {
  const excluded = { advice: adviceProposals(), rejectedInInitiative: [], rejectedByAuthor: [] };
  writeRequest(questioningConclusionRequest({ ...conversation(), excluded, reading: read.reading }));
  state.asked = 'conclusion';
  save();
  console.log('requête de la conclusion écrite');
} else {
  console.error('commande inconnue');
  process.exit(2);
}
