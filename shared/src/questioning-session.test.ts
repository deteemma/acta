// Séance de questionnement (spécification « L'assistant qui oriente le BA », AO33 à
// AO40 ; ADR-0035). Valeurs attendues : la spécification et le ticket 18.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { AssistantContext } from './assistant-context.js';
import {
  parseTurnAnswer,
  questioningDataText,
  questioningStep,
  type QuestioningTurnDto,
  questioningTurnRequest,
  resumesSession,
  sendAnswersSchema,
  startQuestioningSchema,
} from './questioning-session.js';
import { themeContents, type ThemeNumber } from './themes.js';

const ticket = (reference: string, typeCode: string, type: string, title: string, change: Partial<AssistantContext['tickets'][number]> = {}) => ({
  reference,
  typeCode,
  type,
  title,
  status: 'À faire',
  closed: false,
  dueDate: null,
  assignee: null,
  epic: null,
  task: null,
  technique: null,
  description: null,
  ...change,
});

/** Initiative fictive du ticket 02 (« Dématérialisation des notes de frais »), réduite. */
const DNF: AssistantContext = {
  initiativeSent: true,
  now: '2026-11-26T10:00:00.000Z',
  today: '2026-11-26',
  initiative: {
    code: 'DNF',
    name: 'Dématérialisation des notes de frais',
    archived: false,
    analysisApproach: 'predictive',
    startDate: '2026-09-01',
    plannedEndDate: '2026-12-15',
    agileExtensionEnabled: false,
    members: [{ name: 'Claire Dumont', role: 'owner' }],
  },
  stakeholders: [{ id: 's1', name: 'Hélène Martin', roles: ['sponsor'], influence: 'high', interest: null }],
  needs: [{ reference: 'DNF-BE-001', title: 'Réduire le délai', nature: 'problem', description: '45 jours.', sources: [] }],
  requirements: [
    {
      reference: 'DNF-EX-001',
      title: 'Saisie d’une note',
      type: 'solution',
      subtype: 'functional',
      status: 'Validée',
      statusSince: '2026-10-02T08:00:00.000Z',
      statement: 'Le collaborateur saisit une note.',
      parent: null,
      needs: [],
      sources: [],
    },
  ],
  tickets: [
    ticket('DNF-AC-001', 'action', 'Action', 'Planifier l’approche', { task: '3.1 Planifier l’approche' }),
    ticket('DNF-AC-004', 'action', 'Action', 'Atelier', { task: '4.2 Conduire l’élicitation', dueDate: '2026-11-25' }),
    ticket('DNF-QU-001', 'question', 'Question', 'Import possible ?', { status: 'Ouverte', description: 'À poser au fournisseur.' }),
    ticket('DNF-EP-001', 'epic', 'Epic', 'Lot 1'),
  ],
  suggestedActions: [{ title: 'SUGGESTION', justification: 'Raison' }],
  pages: [
    { reference: 'DNF-PA-001', title: 'Compte rendu d’atelier', parent: null },
    { reference: 'DNF-PA-002', title: 'Vision', parent: null },
  ],
  babok: {
    tasks: [
      { id: '3.1', label: '3.1 Planifier l’approche', covered: true },
      { id: '4.1', label: '4.1 Préparer l’élicitation', covered: false },
      { id: '4.2', label: '4.2 Conduire l’élicitation', covered: true },
    ],
    agileHorizons: ['HORIZON'],
  },
  chosenPages: [],
  chosenAction: null,
  chosenRequirements: [],
};
const DNF_THEMES = themeContents({
  stakeholders: [{ id: 's1' }],
  needs: [{ id: 'n1', reference: 'DNF-BE-001' }],
  requirements: [{ id: 'r1', reference: 'DNF-EX-001' }],
  scenarios: [{ id: 'g1', reference: 'DNF-SC-001', title: 'Note valide', text: 'Soit une note\nQuand je l’envoie', requirement: 'DNF-EX-001' }],
  tickets: [
    { id: 't1', type: 'action', reference: 'DNF-AC-001' },
    { id: 't4', type: 'action', reference: 'DNF-AC-004' },
    { id: 'q1', type: 'question', reference: 'DNF-QU-001' },
    { id: 'e1', type: 'epic', reference: 'DNF-EP-001' },
  ],
  actions: [
    { id: 't1', taskId: '3.1' },
    { id: 't4', taskId: '4.2' },
  ],
  pages: [
    { id: 'p1', reference: 'DNF-PA-001', taskId: '4.2', templateId: null },
    { id: 'p2', reference: 'DNF-PA-002', taskId: null, templateId: null },
  ],
});

describe('données d’une séance (AO37)', () => {
  const text = (theme: ThemeNumber, locale: 'fr' | 'en' = 'fr') => questioningDataText(locale, DNF, DNF_THEMES, theme);

  test('thème 3 : faits calculés de toute l’initiative, fiche, éléments du thème en détail, ses tâches, le reste en nombres', () => {
    assert.equal(
      text(3),
      `## Faits calculés par ACTA

- Date du jour : 26.11.2026
- Date de fin prévue : 15.12.2026, dans 19 jours
- Tickets non fermés en retard :
  - DNF-AC-004 : 1 jour de retard (échéance du 25.11.2026)
- Jours depuis le dernier changement de statut des exigences :
  - DNF-EX-001 (Validée) : 55 jours
- Tickets par type et par statut :
  - Action : À faire 2
  - Question : Ouverte 1
  - Epic : À faire 1
- Tâches BABOK couvertes : 2 sur 3

# Initiative : Dématérialisation des notes de frais (DNF)

- Code : DNF
- Statut : Active
- Approche d’analyse : Prédictive
- Date de début : 01.09.2026
- Date de fin prévue : 15.12.2026
- Propriétaire : Claire Dumont
- Membres : Claire Dumont (Propriétaire)
- Extension Agile : Désactivée

## Tickets

- DNF-AC-004 — Action — Atelier — Statut : À faire ; Échéance : 25.11.2026 ; Responsable : — ; Tâche BABOK : 4.2 Conduire l’élicitation
- DNF-QU-001 — Question — Import possible ? — Statut : Ouverte ; Échéance : — ; Responsable : —
  Description :
  À poser au fournisseur.

## Pages (liste, sans leur contenu)

- DNF-PA-001 — Compte rendu d’atelier

## Tâches du BABOK

- 4.1 Préparer l’élicitation : non couverte
- 4.2 Conduire l’élicitation : couverte

## Reste de l’initiative, en nombres par thème

- 1. Organiser le travail — 1 action
- 2. Connaître les parties prenantes — 1 partie prenante
- 4. Comprendre le besoin et fixer le cap — 1 besoin
- 5. Décrire les exigences — 1 exigence · 1 scénario
- 6. Faire accepter les exigences — 1 exigence
- 7. Choisir la solution — Rien pour l’instant
- 8. Mesurer les résultats et faire le bilan — Rien pour l’instant
- Hors des thèmes — 1 Epic · 1 page
`,
    );
  });

  test('un thème ne montre que ses sortes d’éléments', () => {
    assert.match(text(2), /## Parties prenantes\n\n- Hélène Martin/);
    assert.match(text(4), /## Besoins\n\n- DNF-BE-001[^\n]*\n {2}Description :\n {2}45 jours\./);
    assert.doesNotMatch(text(2), /## Besoins|DNF-BE-001|## Exigences/);
    assert.doesNotMatch(text(4), /## Parties prenantes|Hélène Martin/);
  });

  test('thème 5 : les exigences et leurs scénarios, texte compris', () => {
    assert.match(text(5), /Énoncé :\n {2}Le collaborateur saisit une note\./);
    assert.match(text(5), /## Scénarios Gherkin\n\n- DNF-SC-001 — Note valide — Exigence : DNF-EX-001\n {2}Soit une note\n {2}Quand je l’envoie\n/);
    assert.doesNotMatch(text(6), /DNF-SC-001/);
  });

  test('un thème sans élément le dit', () => {
    assert.match(text(7), /## Tickets\n\n- —\n\n## Pages \(liste, sans leur contenu\)\n\n- —\n/);
  });

  test('ni actions suggérées ni horizons agiles, hors d’AO37', () => {
    for (let n = 1; n <= 8; n++) assert.doesNotMatch(text(n as ThemeNumber), /SUGGESTION|HORIZON/);
  });

  test('libellés dans la langue de l’auteur (AO39)', () => {
    assert.match(text(5, 'en'), /## Rest of the initiative, in numbers by theme/);
  });
});

describe('ce qui est envoyé à chaque tour (AO38, AO39)', () => {
  const history = [
    { questions: ['Qui décide ?', 'Quel délai ?'], answers: ['La direction', null] },
    { questions: ['Quel budget ?'], answers: ['500 CHF'] },
  ];
  const request = (turns: typeof history, locale: 'fr' | 'en' = 'fr') =>
    questioningTurnRequest({ locale, guide: 'GUIDE DU THÈME', theme: 3, data: 'DONNÉES LUES', history: turns });

  test('premier tour : le guide en instructions, puis les données, les notes et le thème', () => {
    const { messages } = request([]);
    assert.deepEqual(messages.map((m) => m.role), ['system', 'user']);
    assert.match(messages[0]!.content, /GUIDE DU THÈME/);
    const user = messages[1]!.content;
    assert.match(user, /<donnees>\nDONNÉES LUES\n<\/donnees>/);
    assert.match(user, /Notes de vos séances précédentes[^\n]* : aucune/);
    assert.match(user, /Thème de la séance : 3 — Recueillir l’information/);
    assert.match(user, /tour 1/);
    assert.ok(user.indexOf('DONNÉES LUES') < user.indexOf('Notes de vos séances'));
  });

  test('tours suivants : l’historique dans l’ordre, puis les dernières réponses', () => {
    const { messages } = request(history);
    assert.deepEqual(messages.map((m) => m.role), ['system', 'user', 'assistant', 'user', 'assistant', 'user']);
    assert.match(messages[2]!.content, /Qui décide \?/);
    assert.match(messages[3]!.content, /Qui décide \?\n\s*Réponse : La direction/);
    assert.match(messages[3]!.content, /Quel délai \?\n\s*Réponse : Sans réponse/);
    const last = messages[5]!.content;
    assert.match(last, /Quel budget \?\n\s*Réponse : 500 CHF/);
    assert.match(last, /tour 3/);
  });

  test('le début du message ne change pas d’un tour à l’autre : Ollama garde son cache', () => {
    assert.deepEqual(request(history).messages.slice(0, 4), request(history.slice(0, 1)).messages);
    assert.deepEqual(request(history).messages.slice(0, 2), request([]).messages);
  });

  test('langue de l’auteur au moment du tour', () => {
    assert.match(request([], 'fr').messages[0]!.content, /Répondez en français/);
    assert.match(request([], 'en').messages[0]!.content, /Répondez en anglais/);
    assert.match(request(history, 'en').messages.at(-1)!.content, /anglais/);
  });

  test('réponse imposée : de 1 à 3 questions, sans conclusion ni proposition (AO22, AO36)', () => {
    assert.deepEqual(request([]).format, {
      type: 'object',
      properties: { questions: { type: 'array', items: { type: 'string' }, minItems: 1, maxItems: 3 } },
      required: ['questions'],
    });
  });
});

describe('où en est la séance (AO35, AO36)', () => {
  const turn = (number: number, change: Partial<QuestioningTurnDto> = {}): QuestioningTurnDto => ({
    number,
    status: 'answered',
    questions: ['Qui décide ?'],
    answers: null,
    failureReason: null,
    cancellationReason: null,
    openedAt: null,
    ...change,
  });
  const past = (count: number) => Array.from({ length: count }, (_, i) => turn(i + 1, { answers: [null] }));

  test('en file ou en cours : on attend ; questions reçues : on répond', () => {
    assert.equal(questioningStep([turn(1, { status: 'pending', questions: null })]), 'waiting');
    assert.equal(questioningStep([...past(1), turn(2, { status: 'running', questions: null })]), 'waiting');
    assert.equal(questioningStep([turn(1)]), 'answering');
    assert.equal(questioningStep([...past(3), turn(4)]), 'answering');
  });

  test('au 5e tour, seule la conclusion reste proposée', () => {
    assert.equal(questioningStep([...past(4), turn(5)]), 'concludeOnly');
  });

  test('tour échoué ou annulé : la séance est arrêtée là', () => {
    assert.equal(questioningStep([turn(1, { status: 'failed', questions: null, failureReason: 'timeout' })]), 'stopped');
    assert.equal(questioningStep([...past(1), turn(2, { status: 'cancelled', questions: null })]), 'stopped');
  });

  test('« Reprendre la séance » sur le thème de la séance ouverte seulement (AO34)', () => {
    assert.equal(resumesSession({ theme: 3 }, 3), true);
    assert.equal(resumesSession({ theme: 3 }, 4), false);
    assert.equal(resumesSession(null, 3), false);
  });
});

describe('saisies du BA (AO36, décision du 21.12.2026)', () => {
  const send = (answers: unknown[], turn = 1) => sendAnswersSchema.safeParse({ turn, answers, locale: 'fr' });

  test('réponses facultatives : vides ou blanches, elles sont sans réponse', () => {
    assert.deepEqual(send([' La direction ', '  \n', null]).data?.answers, ['La direction', null, null]);
    assert.deepEqual(send(['']).data?.answers, [null]);
  });

  test('2 000 caractères au plus par réponse, un caractère comptant pour un comme en base', () => {
    assert.equal(send(['x'.repeat(2_000)]).success, true);
    assert.equal(send(['😀'.repeat(2_000)]).success, true);
    assert.equal(send(['x'.repeat(2_001)]).success, false);
  });

  test('aucune réponse à envoyer au 5e tour', () => {
    assert.equal(send(['x'], 4).success, true);
    assert.equal(send(['x'], 5).success, false);
  });

  test('une séance porte sur un thème de 1 à 8, pas « Hors des thèmes » (AO33)', () => {
    const start = (theme: unknown) => startQuestioningSchema.safeParse({ theme, locale: 'en' }).success;
    assert.deepEqual([start(1), start(8), start(0), start(9), start('outside')], [true, true, false, false, false]);
  });
});

describe('questions d’un tour (AO36)', () => {
  test('de 1 à 3 questions, dans l’ordre, sans espaces autour', () => {
    assert.deepEqual(parseTurnAnswer('{"questions": [" Qui décide ? "]}'), ['Qui décide ?']);
    assert.deepEqual(parseTurnAnswer('{"questions": ["A ?", "B ?", "C ?"]}'), ['A ?', 'B ?', 'C ?']);
  });

  test('réponse inexploitable : aucune question, plus de 3, ou une autre forme', () => {
    const unusable = ['{"questions": []}', '{"questions": ["", "  "]}', '{"questions": ["A", "B", "C", "D"]}', '{"questions": "A ?"}', '{"questions": ["Coup', '[]', 'Bonjour'];
    for (const text of unusable) assert.equal(parseTurnAnswer(text), null, text);
  });
});
