import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixedEntryHelpTip, treeNodeHelpTip, type HelpTipSource } from './help-tips.js';
import { DESIGN_PAGE_TEMPLATE_ID } from './themes.js';

const EMPTY: HelpTipSource = { tickets: [], actions: [], pages: [] };
const typeLabel = (type: string) => ({ action: 'Action', epic: 'Epic', decision: 'Décision', audit: 'Audit' })[type] ?? type;

test('bulle d’une exigence : sa sorte, son texte et ses deux thèmes (TH31)', () => {
  assert.deepEqual(treeNodeHelpTip('fr', { kind: 'requirement', id: 'r1' }, EMPTY, typeLabel), {
    title: 'Exigence',
    text: 'Ouvre sa fiche, ses liens et, si elle est fonctionnelle, ses scénarios.',
    places: ['Thème 5 · Décrire les exigences', 'Thème 6 · Faire accepter les exigences'],
  });
});

const SOURCE: HelpTipSource = {
  tickets: [
    { id: 'a1', type: 'action' },
    { id: 'e1', type: 'epic' },
    { id: 'd1', type: 'decision' },
    { id: 'x1', type: 'audit' },
  ],
  actions: [{ id: 'a1', taskId: '4.2' }],
  pages: [],
};

test('bulle d’une action : titrée par son type, rangée selon sa tâche (TH31, TH4)', () => {
  assert.deepEqual(treeNodeHelpTip('fr', { kind: 'ticket', id: 'a1' }, SOURCE, typeLabel), {
    title: 'Action',
    text: 'Ouvre le ticket : sa fiche, ses liens et ses commentaires.',
    places: ['Thème 3 · Recueillir l’information'],
  });
});

test('action dont la tâche n’est pas encore lue : pas de bulle, plutôt qu’une bulle sans thème (TH31)', () => {
  assert.equal(treeNodeHelpTip('fr', { kind: 'ticket', id: 'a1' }, { ...SOURCE, actions: [] }, typeLabel), null);
});

test('bulle d’un Epic : son texte propre, hors des thèmes (TH31, TH7)', () => {
  assert.deepEqual(treeNodeHelpTip('en', { kind: 'ticket', id: 'e1' }, SOURCE, typeLabel), {
    title: 'Epic',
    text: 'Opens the Epic and the tickets it groups.',
    places: ['Outside the themes'],
  });
});

test('bulle d’une Décision et d’un type ajouté par l’administration (TH5, TH7)', () => {
  assert.deepEqual(treeNodeHelpTip('fr', { kind: 'ticket', id: 'd1' }, SOURCE, typeLabel)?.places, [
    'Thème 6 · Faire accepter les exigences',
    'Thème 7 · Choisir la solution',
  ]);
  const added = treeNodeHelpTip('fr', { kind: 'ticket', id: 'x1' }, SOURCE, typeLabel);
  assert.equal(added?.title, 'Audit');
  assert.deepEqual(added?.places, ['Hors des thèmes']);
});

test('bulles des entrées fixes de l’arborescence : sans ligne de thème (TH30)', () => {
  assert.deepEqual(treeNodeHelpTip('fr', { kind: 'initiative' }, EMPTY, typeLabel), {
    title: 'Fiche de l’initiative',
    text: 'La fiche de l’initiative : sa description, ses dates, son approche d’analyse et ses réglages.',
    places: [],
  });
  assert.deepEqual(treeNodeHelpTip('en', { kind: 'noEpic' }, EMPTY, typeLabel), {
    title: 'No Epic',
    text: 'Open tickets that belong to no Epic.',
    places: [],
  });
  assert.deepEqual(treeNodeHelpTip('fr', { kind: 'branch', branch: 'stakeholders' }, EMPTY, typeLabel), {
    title: 'Parties prenantes',
    text: 'Les personnes et les groupes concernés par l’initiative, et leur matrice influence × intérêt.',
    places: [],
  });
  assert.equal(treeNodeHelpTip('en', { kind: 'team' }, EMPTY, typeLabel)?.text, 'The initiative’s members and their role.');
});

test('bulles des entrées hors de l’arborescence (TH30)', () => {
  assert.deepEqual(fixedEntryHelpTip('fr', 'journey'), {
    title: 'Parcours',
    text: 'Les huit thèmes du travail d’analyse, dans l’ordre conseillé. Choisissez-en un pour savoir ce qui est attendu de vous.',
    places: [],
  });
  assert.deepEqual(fixedEntryHelpTip('en', 'search'), {
    title: 'Search',
    text: 'Find an initiative, a reference or a BABOK element.',
    places: [],
  });
  assert.equal(fixedEntryHelpTip('fr', 'myActions').title, 'Mes actions');
});

test('bulle d’une page : selon la tâche reçue à sa création, ou hors des thèmes (TH6, TH7)', () => {
  const pages: HelpTipSource = {
    ...EMPTY,
    pages: [
      { id: 'p1', taskId: '3.2', templateId: 'm1' },
      { id: 'p2', taskId: '5.1', templateId: DESIGN_PAGE_TEMPLATE_ID },
      { id: 'p3', taskId: null, templateId: null },
    ],
  };
  assert.deepEqual(treeNodeHelpTip('fr', { kind: 'page', id: 'p1' }, pages, typeLabel), {
    title: 'Page',
    text: 'Ouvre la page pour la lire ou la modifier.',
    places: ['Thème 2 · Connaître les parties prenantes'],
  });
  assert.deepEqual(treeNodeHelpTip('fr', { kind: 'page', id: 'p2' }, pages, typeLabel)?.places, ['Thème 7 · Choisir la solution']);
  assert.deepEqual(treeNodeHelpTip('fr', { kind: 'page', id: 'p3' }, pages, typeLabel)?.places, ['Hors des thèmes']);
});
