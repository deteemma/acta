import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assistantChanges, assistantChangesText, hasChangeSignal, readElements } from './assistant-changes.js';
import { type AssistantContext, onlyChosenPages } from './assistant-context.js';
import type { AssistantUsage } from './assistant-requests.js';
import type { PageNode } from './pages.js';

type Requirement = AssistantContext['requirements'][number];
type Ticket = AssistantContext['tickets'][number];

const requirement = (reference: string, patch: Partial<Requirement> = {}): Requirement => ({
  reference,
  title: `Exigence ${reference}`,
  type: 'solution',
  subtype: 'functional',
  status: 'Validée',
  statusSince: '2026-10-02T08:00:00.000Z',
  statement: 'Le collaborateur saisit une note de frais.',
  parent: null,
  needs: [],
  sources: [],
  ...patch,
});

const ticket = (reference: string, patch: Partial<Ticket> = {}): Ticket => ({
  reference,
  typeCode: 'risk',
  type: 'Risque',
  title: `Ticket ${reference}`,
  status: 'À faire',
  closed: false,
  dueDate: '2026-10-10',
  assignee: null,
  epic: null,
  task: null,
  technique: null,
  description: null,
  ...patch,
});

/** Données lues d'une initiative réduite (ticket 02, « Dématérialisation des notes de frais »). */
const context = (patch: Partial<AssistantContext> = {}): AssistantContext => ({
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
  needs: [{ reference: 'DNF-BE-001', title: 'Réduire le délai', nature: 'problem', description: null, sources: [] }],
  requirements: [requirement('DNF-EX-001'), requirement('DNF-EX-002')],
  tickets: [ticket('DNF-AC-001'), ticket('DNF-TA-020', { typeCode: 'tache', type: 'Tâche' })],
  suggestedActions: [{ title: 'Valider les exigences', justification: '2 exigences proposées' }],
  pages: [{ reference: 'DNF-PA-003', title: 'Vision', parent: null }],
  babok: null,
  chosenPages: [],
  chosenAction: null,
  chosenRequirements: [],
  ...patch,
});

const changes = (before: AssistantContext, after: AssistantContext) => assistantChanges(readElements(before), readElements(after));

test('le signal porte sur un avis, jamais sur celui d’une question libre qui ne transmet rien (AS11, AS19, AS42)', () => {
  const of = (usage: AssistantUsage, elementIds: string[] = [], initiativeSent = true) => ({ usage, elementIds, initiativeSent });
  assert.equal(hasChangeSignal('answered', of('status_review')), true);
  assert.equal(hasChangeSignal('answered', of('draft_gherkin')), true);
  assert.equal(hasChangeSignal('answered', of('free_question', [], false)), false);
  assert.equal(hasChangeSignal('answered', of('free_question', ['p'], false)), true);
  assert.equal(hasChangeSignal('answered', of('free_question', [], true)), true);
  assert.equal(hasChangeSignal('failed', of('status_review')), false);
  assert.equal(hasChangeSignal('running', of('review_page')), false);
});

test('rien de transmis n’a changé : aucun signal (AS19)', () => {
  assert.deepEqual(changes(context(), context()), []);
  assert.equal(assistantChangesText('fr', []), null);
});

test('le passage du temps ne compte pas, ni les actions suggérées ni la couverture BABOK (AS19, décision du 29.11.2026)', () => {
  const later = context({
    now: '2027-01-15T10:00:00.000Z',
    today: '2027-01-15',
    // Sans historique, la date du statut suit l'instant de la lecture.
    requirements: [requirement('DNF-EX-001', { statusSince: '2027-01-15T10:00:00.000Z' }), requirement('DNF-EX-002')],
    suggestedActions: [{ title: 'Relancer les tickets en retard', justification: '1 ticket en retard' }],
    babok: { tasks: [{ id: '3.1', label: '3.1 Planifier', covered: true }], agileHorizons: null },
  });
  assert.deepEqual(changes(context(), later), []);
});

test('page dont seule la liste a été transmise : seuls comptent le titre, l’ajout et la suppression (AS19)', () => {
  const before = context({ pages: [{ reference: 'DNF-PA-003', title: 'Vision', parent: null }, { reference: 'DNF-PA-004', title: 'Budget', parent: null }] });
  // Déplacée sous une autre page : rien ne change pour l'assistant.
  const moved = context({ pages: [{ reference: 'DNF-PA-003', title: 'Vision', parent: 'DNF-PA-004' }, { reference: 'DNF-PA-004', title: 'Budget', parent: null }] });
  assert.deepEqual(changes(before, moved), []);
  const renamed = context({ pages: [{ reference: 'DNF-PA-003', title: 'Vision du projet', parent: null }, { reference: 'DNF-PA-005', title: 'Glossaire', parent: null }] });
  assert.equal(
    assistantChangesText('fr', changes(before, renamed)),
    'L’initiative a changé depuis cet avis : DNF-PA-003 modifiée, DNF-PA-004 supprimée, DNF-PA-005 ajoutée.',
  );
});

test('fiche et parties prenantes : nommées par « fiche de l’initiative » et par le nom (décision du 29.11.2026)', () => {
  const after = context({
    initiative: { ...context().initiative, members: [{ name: 'Claire Dumont', role: 'owner' }, { name: 'Marc Favre', role: 'contributor' }] },
    stakeholders: [
      { id: 's1', name: 'Hélène Martin-Rey', roles: ['sponsor'], influence: 'high', interest: null },
      { id: 's2', name: 'Service RH', roles: ['end_user'], influence: null, interest: 'high' },
    ],
  });
  assert.equal(
    assistantChangesText('fr', changes(context(), after)),
    'L’initiative a changé depuis cet avis : fiche de l’initiative modifiée, Hélène Martin-Rey modifiée, Service RH ajoutée.',
  );
  assert.equal(
    assistantChangesText('en', changes(context(), after)),
    'The initiative has changed since this advice: initiative sheet modified, Hélène Martin-Rey modified, Service RH added.',
  );
});

const doc = (line: string): PageNode => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: line }] }] });
type ChosenPage = AssistantContext['chosenPages'][number];
const chosenPage = (patch: Partial<ChosenPage> = {}): ChosenPage => ({
  reference: 'DNF-PA-003',
  title: 'Vision',
  content: doc('Rembourser sous 10 jours.'),
  links: null,
  ...patch,
});

test('Relire une page : un nouvel enregistrement de la page relue la donne modifiée (AS19)', () => {
  const before = context({ chosenPages: [chosenPage()] });
  assert.deepEqual(changes(before, context({ chosenPages: [chosenPage()] })), []);
  assert.deepEqual(changes(before, context({ chosenPages: [chosenPage({ content: doc('Rembourser sous 5 jours.') })] })), [
    { element: 'page', label: 'DNF-PA-003', change: 'modified' },
  ]);
  // Supprimée depuis : elle disparaît de la liste comme de l'élément choisi.
  assert.deepEqual(changes(before, context({ pages: [], chosenPages: [] })), [{ element: 'page', label: 'DNF-PA-003', change: 'deleted' }]);
});

test('Traçabilité et cohérence : un lien ajouté ou retiré sur une page choisie la donne modifiée (AS19)', () => {
  const links = (requirements: string[]) => ({ needs: ['DNF-BE-001'], requirements, tickets: [] });
  const pages = [{ reference: 'DNF-PA-003', title: 'Vision', parent: null }, { reference: 'DNF-PA-004', title: 'Budget', parent: null }];
  const before = context({
    pages,
    chosenPages: [chosenPage({ links: links(['DNF-EX-001']) }), chosenPage({ reference: 'DNF-PA-004', title: 'Budget', links: links([]) })],
  });
  const after = context({
    pages,
    chosenPages: [chosenPage({ links: links(['DNF-EX-001']) }), chosenPage({ reference: 'DNF-PA-004', title: 'Budget', links: links(['DNF-EX-002']) })],
  });
  assert.deepEqual(changes(before, after), [{ element: 'page', label: 'DNF-PA-004', change: 'modified' }]);
});

test('sans l’initiative : seuls comptent les pages choisies et leurs éléments liés, ni la fiche ni les autres (AS19, AS41)', () => {
  const linked = { needs: [], requirements: ['DNF-EX-001'], tickets: [] };
  const narrowed = (patch: Partial<AssistantContext> = {}) =>
    onlyChosenPages(
      context({
        requirements: [requirement('DNF-EX-001'), requirement('DNF-EX-002')],
        chosenPages: [chosenPage({ links: linked })],
        ...patch,
      }),
    );
  const before = readElements(narrowed());
  assert.deepEqual(
    before.map((e) => `${e.kind}:${e.label}`),
    ['requirement:DNF-EX-001', 'page:DNF-PA-003'],
  );
  // Fiche ou exigence non liée modifiée : aucun signal.
  const elsewhere = narrowed({
    initiative: { ...context().initiative, name: 'Autre nom' },
    requirements: [requirement('DNF-EX-001'), requirement('DNF-EX-002', { title: 'Changée' })],
  });
  assert.deepEqual(assistantChanges(before, readElements(elsewhere)), []);
  // Exigence liée ou page choisie modifiée : signal.
  const linkedChanged = narrowed({ requirements: [requirement('DNF-EX-001', { title: 'Changée' }), requirement('DNF-EX-002')] });
  assert.deepEqual(assistantChanges(before, readElements(linkedChanged)), [{ element: 'requirement', label: 'DNF-EX-001', change: 'modified' }]);
  const pageChanged = narrowed({ chosenPages: [chosenPage({ links: linked, content: doc('Autre texte.') })] });
  assert.deepEqual(assistantChanges(before, readElements(pageChanged)), [{ element: 'page', label: 'DNF-PA-003', change: 'modified' }]);
});

test('Préparer un atelier : description, parties prenantes concernées ou liens de l’action la donnent modifiée, même fermée (AS19)', () => {
  const action = (patch: Partial<NonNullable<AssistantContext['chosenAction']>> = {}): AssistantContext => {
    // Fermée depuis la demande : la partie commune ne porte plus sa description (AS15).
    const tickets = [ticket('DNF-AC-001', { closed: true, status: 'Terminée' }), ticket('DNF-TA-020', { typeCode: 'tache', type: 'Tâche' })];
    return context({
      tickets,
      chosenAction: {
        reference: 'DNF-AC-001',
        title: 'Ticket DNF-AC-001',
        description: 'Atelier avec les responsables d’équipe.',
        stakeholders: ['Hélène Martin'],
        links: { tickets: [], needs: [], requirements: [], pages: [] },
        ...patch,
      },
    });
  };
  assert.deepEqual(changes(action(), action()), []);
  for (const patch of [
    { description: 'Atelier avec la direction.' },
    { stakeholders: [] },
    { links: { tickets: [], needs: ['DNF-BE-001'], requirements: [], pages: [] } },
  ]) {
    assert.deepEqual(changes(action(), action(patch)), [{ element: 'ticket', label: 'DNF-AC-001', ticketType: 'risk', change: 'modified' }]);
  }
});

test('Brouillon Gherkin : un scénario est nommé lui-même, le Contexte donne l’exigence modifiée (décision du 29.11.2026)', () => {
  type Chosen = AssistantContext['chosenRequirements'][number];
  const scenario = (reference: string, text = 'Soit une note\nQuand je l’envoie\nAlors elle part') => ({ reference, title: `Scénario ${reference}`, text });
  const gherkin = (patch: Partial<Chosen> = {}) =>
    context({
      chosenRequirements: [
        { reference: 'DNF-EX-001', title: 'Exigence DNF-EX-001', language: 'fr', background: null, scenarios: [scenario('DNF-SC-001'), scenario('DNF-SC-002')], ...patch },
      ],
    });
  assert.deepEqual(changes(gherkin(), gherkin()), []);
  const found = changes(gherkin(), gherkin({ scenarios: [scenario('DNF-SC-002', 'Soit une note\nQuand je l’annule\nAlors elle disparaît'), scenario('DNF-SC-004')] }));
  assert.equal(
    assistantChangesText('fr', found),
    'L’initiative a changé depuis cet avis : DNF-SC-001 supprimé, DNF-SC-002 modifié, DNF-SC-004 ajouté.',
  );
  assert.deepEqual(changes(gherkin(), gherkin({ background: 'Soit un collaborateur connecté' })), [
    { element: 'requirement', label: 'DNF-EX-001', change: 'modified' },
  ]);
});

test('ticket accordé selon son type : action, question, décision, demande de changement au féminin (décision du 29.11.2026)', () => {
  const before = context({
    tickets: [
      ticket('DNF-AC-001', { typeCode: 'action' }),
      ticket('DNF-QU-001', { typeCode: 'question' }),
      ticket('DNF-DE-001', { typeCode: 'decision' }),
      ticket('DNF-DC-001', { typeCode: 'change_request' }),
      ticket('DNF-RI-001', { typeCode: 'risk' }),
      ticket('DNF-EP-001', { typeCode: 'epic' }),
      // Type ajouté dans l'administration : genre inconnu, masculin.
      ticket('DNF-TA-020', { typeCode: 'tache' }),
    ],
  });
  assert.equal(
    assistantChangesText('fr', changes(before, context({ tickets: [] }))),
    'L’initiative a changé depuis cet avis : DNF-AC-001 supprimée, DNF-QU-001 supprimée, DNF-DE-001 supprimée, ' +
      'DNF-DC-001 supprimée, DNF-RI-001 supprimé, DNF-EP-001 supprimé, DNF-TA-020 supprimé.',
  );
});

test('page choisie déplacée sous une autre page : modifiée, son parent est transmis (AS19)', () => {
  const pages = (parent: string | null) => [{ reference: 'DNF-PA-003', title: 'Vision', parent }, { reference: 'DNF-PA-004', title: 'Budget', parent: null }];
  assert.deepEqual(changes(context({ pages: pages(null), chosenPages: [chosenPage()] }), context({ pages: pages('DNF-PA-004'), chosenPages: [chosenPage()] })), [
    { element: 'page', label: 'DNF-PA-003', change: 'modified' },
  ]);
});

test('Brouillon Gherkin : scénarios réordonnés, l’exigence est modifiée (décision du 29.11.2026)', () => {
  const scenario = (reference: string) => ({ reference, title: `Scénario ${reference}`, text: 'Soit une note' });
  const gherkin = (order: string[]) =>
    context({ chosenRequirements: [{ reference: 'DNF-EX-001', title: 'Exigence DNF-EX-001', language: 'fr', background: null, scenarios: order.map(scenario) }] });
  assert.deepEqual(changes(gherkin(['DNF-SC-001', 'DNF-SC-002']), gherkin(['DNF-SC-002', 'DNF-SC-001'])), [
    { element: 'requirement', label: 'DNF-EX-001', change: 'modified' },
  ]);
});

test('partie commune : chaque élément modifié, ajouté ou supprimé est nommé, accordé selon l’élément (AS19)', () => {
  const before = context();
  const after = context({
    requirements: [requirement('DNF-EX-001', { statement: 'Le collaborateur saisit et envoie une note de frais.' }), requirement('DNF-EX-002'), requirement('DNF-EX-012')],
    tickets: [ticket('DNF-AC-001')],
  });
  const found = changes(before, after);
  assert.deepEqual(found, [
    { element: 'requirement', label: 'DNF-EX-001', change: 'modified' },
    { element: 'requirement', label: 'DNF-EX-012', change: 'added' },
    { element: 'ticket', label: 'DNF-TA-020', ticketType: 'tache', change: 'deleted' },
  ]);
  assert.equal(
    assistantChangesText('fr', found),
    'L’initiative a changé depuis cet avis : DNF-EX-001 modifiée, DNF-EX-012 ajoutée, DNF-TA-020 supprimé.',
  );
  assert.equal(
    assistantChangesText('en', found),
    'The initiative has changed since this advice: DNF-EX-001 modified, DNF-EX-012 added, DNF-TA-020 deleted.',
  );
});
