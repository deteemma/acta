import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { PageTemplateDto } from './page-templates.js';
import {
  isThemeNumber,
  isThemeUsed,
  themeDefinition,
  suggestedPageTemplates,
  type ThemeContent,
  themeContents,
  themeCountsLabel,
  themeExpectedText,
  themeName,
  themeNeighbors,
  themeAddition,
  type ThemeElementKind,
  themeElementKindOfTicketType,
  JOURNEY_THEMES,
  themeOfTask,
  type ThemePlace,
  themePlacesOf,
  type ThemeSourceData,
} from './themes.js';

const doc = { type: 'doc' as const, content: [] };
function template(id: string, taskId: string | null, active = true): PageTemplateDto {
  return { id, name: { fr: id, en: id }, content: { fr: doc, en: doc }, taskId, origin: 'added', active };
}
const ids = (list: readonly { id: string }[]) => list.map((item) => item.id);

/** Les trente tâches du BABOK v3 (migration 0009). */
const BABOK_TASKS = [
  ...['3.1', '3.2', '3.3', '3.4', '3.5'],
  ...['4.1', '4.2', '4.3', '4.4', '4.5'],
  ...['5.1', '5.2', '5.3', '5.4', '5.5'],
  ...['6.1', '6.2', '6.3', '6.4'],
  ...['7.1', '7.2', '7.3', '7.4', '7.5', '7.6'],
  ...['8.1', '8.2', '8.3', '8.4', '8.5'],
];

test('chaque tâche BABOK appartient à un seul thème (TH1, TH4)', () => {
  for (const taskId of BABOK_TASKS) {
    const owners = JOURNEY_THEMES.filter((theme) => theme.taskIds.includes(taskId));
    assert.equal(owners.length, 1, taskId);
  }
  assert.equal(JOURNEY_THEMES.flatMap((theme) => theme.taskIds).length, BABOK_TASKS.length);
  assert.equal(themeOfTask('4.5'), 2);
  assert.equal(themeOfTask('3.5'), 8);
  assert.equal(themeOfTask('7.2'), 6);
  assert.equal(themeOfTask(null), null);
});

test('une action appartient au thème de sa tâche (TH4)', () => {
  assert.deepEqual(themePlacesOf({ kind: 'action', taskId: '3.2' }), [2]);
  assert.deepEqual(themePlacesOf({ kind: 'action', taskId: '7.6' }), [7]);
});

test('les autres objets appartiennent aux thèmes de leur sorte, une exigence et une Décision à deux (TH5)', () => {
  assert.deepEqual(themePlacesOf({ kind: 'stakeholder' }), [2]);
  assert.deepEqual(themePlacesOf({ kind: 'question' }), [3]);
  assert.deepEqual(themePlacesOf({ kind: 'need' }), [4]);
  assert.deepEqual(themePlacesOf({ kind: 'risk' }), [4]);
  assert.deepEqual(themePlacesOf({ kind: 'requirement' }), [5, 6]);
  assert.deepEqual(themePlacesOf({ kind: 'scenario' }), [5]);
  assert.deepEqual(themePlacesOf({ kind: 'decision' }), [6, 7]);
  assert.deepEqual(themePlacesOf({ kind: 'changeRequest' }), [6]);
});

test('un Epic et un ticket d’un type ajouté par l’administration sont hors des thèmes (TH7)', () => {
  assert.deepEqual(themePlacesOf({ kind: 'epic' }), ['outside']);
  assert.deepEqual(themePlacesOf({ kind: 'otherTicket' }), ['outside']);
});

// Écrit d'après la migration 0026, et non importé : le test vérifie aussi la constante.
const DESIGN = '5f1e2d3c-0028-4a00-8000-000000000008';
const ADDED = '00000000-0000-4000-8000-0000000000aa';

test('une page appartient au thème de la tâche reçue à sa création ; « Conception » au thème 7 (TH6)', () => {
  assert.deepEqual(themePlacesOf({ kind: 'page', taskId: '6.2', templateId: '5f1e2d3c-0028-4a00-8000-000000000010' }), [4]);
  assert.deepEqual(themePlacesOf({ kind: 'page', taskId: '5.1', templateId: DESIGN }), [7]);
  assert.deepEqual(themePlacesOf({ kind: 'page', taskId: '8.4', templateId: ADDED }), [8]);
});

test('une page sans modèle ou d’un modèle sans tâche est hors des thèmes (TH7)', () => {
  assert.deepEqual(themePlacesOf({ kind: 'page', taskId: null, templateId: null }), ['outside']);
  assert.deepEqual(themePlacesOf({ kind: 'page', taskId: null, templateId: ADDED }), ['outside']);
});

test('la tâche d’un modèle changée après coup ne déplace pas la page : seule compte sa tâche figée (TH6)', () => {
  // Modèle ajouté créé avec la tâche 3.1, passé ensuite à la tâche 6.1 : la page garde 3.1,
  // et le modèle est désormais proposé au thème 4.
  const templates = [template(ADDED, '6.1')];
  assert.deepEqual(themePlacesOf({ kind: 'page', taskId: '3.1', templateId: ADDED }), [1]);
  assert.deepEqual(suggestedPageTemplates(1, templates), []);
  assert.deepEqual(ids(suggestedPageTemplates(4, templates)), [ADDED]);
});

test('modèles proposés : actifs, de tâche du thème, « Conception » au thème 7 ; désactivé, plus proposé (TH8)', () => {
  const templates = [
    template('5f1e2d3c-0028-4a00-8000-000000000001', '3.1'),
    template(DESIGN, '5.1'),
    template('5f1e2d3c-0028-4a00-8000-000000000020', '5.1'),
    template(ADDED, '3.3', false),
    template('00000000-0000-4000-8000-0000000000bb', null),
  ];
  assert.deepEqual(ids(suggestedPageTemplates(1, templates)), ['5f1e2d3c-0028-4a00-8000-000000000001']);
  assert.deepEqual(ids(suggestedPageTemplates(5, templates)), ['5f1e2d3c-0028-4a00-8000-000000000020']);
  assert.deepEqual(ids(suggestedPageTemplates(7, templates)), [DESIGN]);
  assert.deepEqual(suggestedPageTemplates(6, templates), []);
  // La page créée avec le modèle désactivé reste à son thème (TH6).
  assert.deepEqual(themePlacesOf({ kind: 'page', taskId: '3.3', templateId: ADDED }), [1]);
});

const emptyInitiative: ThemeSourceData = { stakeholders: [], needs: [], requirements: [], scenarios: [], tickets: [], actions: [], pages: [] };
const initiative = (data: Partial<ThemeSourceData>): ThemeSourceData => ({ ...emptyInitiative, ...data });
const contentOf = (contents: readonly ThemeContent[], place: ThemePlace) => {
  const content = contents.find((c) => c.place === place);
  assert.ok(content, String(place));
  return content;
};
/** Identifiants des éléments d'une sorte dans un thème ; null si le thème n'a pas cette sorte. */
const itemIds = (contents: readonly ThemeContent[], place: ThemePlace, kind: ThemeElementKind) =>
  contentOf(contents, place).groups.find((g) => g.kind === kind)?.items.map((item) => item.id) ?? null;

test('les huit thèmes puis « Hors des thèmes », chacun avec ses sortes dans l’ordre d’affichage (TH1, TH25)', () => {
  const contents = themeContents(emptyInitiative);
  assert.deepEqual(
    contents.map((c) => c.place),
    [1, 2, 3, 4, 5, 6, 7, 8, 'outside'],
  );
  assert.deepEqual(
    contentOf(contents, 6).groups.map((g) => g.kind),
    ['requirement', 'decision', 'changeRequest', 'action', 'page'],
  );
  assert.deepEqual(
    contentOf(contents, 'outside').groups.map((g) => g.kind),
    ['epic', 'otherTicket', 'page'],
  );
});

test('une initiative neuve n’a aucun thème utilisé : la fiche et l’Équipe ne comptent pas (TH10)', () => {
  for (const content of themeContents(emptyInitiative)) assert.equal(isThemeUsed(content), false, String(content.place));
});

test('chaque élément est listé dans son ou ses thèmes ; exigence et Décision dans deux (TH4 à TH7, TH11)', () => {
  const contents = themeContents(
    initiative({
      stakeholders: [{ id: 's1' }],
      needs: [{ id: 'n1' }],
      requirements: [{ id: 'r1' }],
      scenarios: [{ id: 'sc1' }],
      tickets: [
        { id: 'a1', type: 'action' },
        { id: 'a2', type: 'action' },
        { id: 'q1', type: 'question' },
        { id: 'k1', type: 'risk' },
        { id: 'd1', type: 'decision' },
        { id: 'c1', type: 'change_request' },
        { id: 'e1', type: 'epic' },
        { id: 'i1', type: 'incident' },
      ],
      actions: [
        { id: 'a1', taskId: '3.2' },
        { id: 'a2', taskId: '7.3' },
      ],
      pages: [
        { id: 'p1', taskId: '5.1', templateId: DESIGN },
        { id: 'p2', taskId: null, templateId: null },
      ],
    }),
  );
  assert.deepEqual(itemIds(contents, 2, 'stakeholder'), ['s1']);
  assert.deepEqual(itemIds(contents, 2, 'action'), ['a1']);
  assert.deepEqual(itemIds(contents, 6, 'action'), ['a2']);
  assert.deepEqual(itemIds(contents, 3, 'question'), ['q1']);
  assert.deepEqual(itemIds(contents, 4, 'need'), ['n1']);
  assert.deepEqual(itemIds(contents, 4, 'risk'), ['k1']);
  assert.deepEqual(itemIds(contents, 5, 'requirement'), ['r1']);
  assert.deepEqual(itemIds(contents, 6, 'requirement'), ['r1']);
  assert.deepEqual(itemIds(contents, 5, 'scenario'), ['sc1']);
  assert.deepEqual(itemIds(contents, 6, 'decision'), ['d1']);
  assert.deepEqual(itemIds(contents, 7, 'decision'), ['d1']);
  assert.deepEqual(itemIds(contents, 6, 'changeRequest'), ['c1']);
  assert.deepEqual(itemIds(contents, 7, 'page'), ['p1']);
  assert.deepEqual(itemIds(contents, 5, 'page'), []);
  assert.deepEqual(itemIds(contents, 'outside', 'epic'), ['e1']);
  assert.deepEqual(itemIds(contents, 'outside', 'otherTicket'), ['i1']);
  assert.deepEqual(itemIds(contents, 'outside', 'page'), ['p2']);
  assert.deepEqual(itemIds(contents, 1, 'action'), []);
  assert.equal(isThemeUsed(contentOf(contents, 1)), false);
  assert.equal(isThemeUsed(contentOf(contents, 8)), false);
  assert.equal(isThemeUsed(contentOf(contents, 6)), true);
});

test('un ticket fermé reste listé et compté, quel que soit son statut (TH11)', () => {
  const tickets = [
    { id: 'a1', type: 'action', status: 'done' },
    { id: 'q1', type: 'question', status: 'answered' },
  ];
  const contents = themeContents(initiative({ tickets, actions: [{ id: 'a1', taskId: '8.1' }] }));
  assert.deepEqual(itemIds(contents, 8, 'action'), ['a1']);
  assert.deepEqual(itemIds(contents, 3, 'question'), ['q1']);
  assert.equal(isThemeUsed(contentOf(contents, 8)), true);
});

test('un thème redevient non utilisé quand son dernier élément disparaît (TH10)', () => {
  const withNeed = themeContents(initiative({ needs: [{ id: 'n1' }] }));
  assert.equal(isThemeUsed(contentOf(withNeed, 4)), true);
  const without = themeContents(initiative({ needs: [] }));
  assert.equal(isThemeUsed(contentOf(without, 4)), false);
});

test('libellé des nombres : sortes non vides, dans l’ordre du thème, singulier et pluriel en français (TH11, TH42)', () => {
  const tickets = [1, 2, 3, 4].map((n) => ({ id: `a${n}`, type: 'action' }));
  const contents = themeContents(
    initiative({
      stakeholders: [1, 2, 3, 4, 5, 6].map((n) => ({ id: `s${n}` })),
      tickets,
      actions: tickets.map((t) => ({ id: t.id, taskId: '4.5' })),
      pages: [{ id: 'p1', taskId: '3.2', templateId: null }],
    }),
  );
  assert.equal(themeCountsLabel('fr', contentOf(contents, 2)), '6 parties prenantes · 4 actions · 1 page');
  assert.equal(themeCountsLabel('en', contentOf(contents, 2)), '6 stakeholders · 4 actions · 1 page');
  assert.equal(themeCountsLabel('fr', contentOf(contents, 1)), '');
});

test('libellé des nombres de chaque sorte, au singulier et au pluriel, dans les deux langues (TH42)', () => {
  const one = (kind: ThemeElementKind) => ({ groups: [{ kind, items: [{ id: 'x' }] }] }) as ThemeContent;
  const two = (kind: ThemeElementKind) => ({ groups: [{ kind, items: [{ id: 'x' }, { id: 'y' }] }] }) as ThemeContent;
  const expected: [ThemeElementKind, string, string, string, string][] = [
    ['action', '1 action', '2 actions', '1 action', '2 actions'],
    ['stakeholder', '1 partie prenante', '2 parties prenantes', '1 stakeholder', '2 stakeholders'],
    ['question', '1 question', '2 questions', '1 question', '2 questions'],
    ['need', '1 besoin', '2 besoins', '1 need', '2 needs'],
    ['risk', '1 risque', '2 risques', '1 risk', '2 risks'],
    ['requirement', '1 exigence', '2 exigences', '1 requirement', '2 requirements'],
    ['scenario', '1 scénario', '2 scénarios', '1 scenario', '2 scenarios'],
    ['decision', '1 décision', '2 décisions', '1 decision', '2 decisions'],
    ['changeRequest', '1 demande de changement', '2 demandes de changement', '1 change request', '2 change requests'],
    ['epic', '1 Epic', '2 Epics', '1 Epic', '2 Epics'],
    ['otherTicket', '1 autre ticket', '2 autres tickets', '1 other ticket', '2 other tickets'],
    ['page', '1 page', '2 pages', '1 page', '2 pages'],
  ];
  for (const [kind, frOne, frTwo, enOne, enTwo] of expected) {
    assert.equal(themeCountsLabel('fr', one(kind)), frOne);
    assert.equal(themeCountsLabel('fr', two(kind)), frTwo);
    assert.equal(themeCountsLabel('en', one(kind)), enOne);
    assert.equal(themeCountsLabel('en', two(kind)), enTwo);
  }
});

test('nom des thèmes et de « Hors des thèmes », en français et en anglais (TH1)', () => {
  assert.equal(themeName('fr', 1), 'Organiser le travail');
  assert.equal(themeName('en', 4), 'Understand the need and set the direction');
  assert.equal(themeName('en', 8), 'Measure results and review the work');
  assert.equal(themeName('fr', 'outside'), 'Hors des thèmes');
  assert.equal(themeName('en', 'outside'), 'Outside the themes');
});

test('la sorte d’un ticket suit son type ; un type ajouté donne « autre ticket »', () => {
  assert.equal(themeElementKindOfTicketType('action'), 'action');
  assert.equal(themeElementKindOfTicketType('question'), 'question');
  assert.equal(themeElementKindOfTicketType('risk'), 'risk');
  assert.equal(themeElementKindOfTicketType('decision'), 'decision');
  assert.equal(themeElementKindOfTicketType('change_request'), 'changeRequest');
  assert.equal(themeElementKindOfTicketType('epic'), 'epic');
  assert.equal(themeElementKindOfTicketType('incident'), 'otherTicket');
});

test('« Ce qui est attendu de vous » : le texte du thème, suivi dans le même paragraphe de la phrase adaptative aux thèmes 3, 5, 6 et 8 (TH40)', () => {
  assert.equal(
    themeExpectedText('fr', 3),
    'Préparez vos entretiens et vos ateliers, menez-les, puis faites confirmer ce que vous avez compris (élicitation). Notez les Questions restées sans réponse et transmettez à chacun l’information qui le concerne (communication). En approche adaptative, vous y revenez à chaque cycle, pour le travail de ce cycle.',
  );
  assert.equal(
    themeExpectedText('en', 7),
    'Come up with several ways of meeting the requirements (design options). Compare what each one brings and what it costs (potential value), recommend one and record the Decision.',
  );
  assert.equal(
    themeExpectedText('en', 'outside'),
    'What belongs to no theme: Epics, tickets of a type added by your organisation, and pages that follow no theme template. You can also find them in the tree.',
  );
  const adaptive = { fr: 'En approche adaptative', en: 'In an adaptive approach' } as const;
  for (const locale of ['fr', 'en'] as const) {
    const withAdaptive = JOURNEY_THEMES.filter((theme) => themeExpectedText(locale, theme.number).includes(adaptive[locale]));
    assert.deepEqual(withAdaptive.map((theme) => theme.number), [3, 5, 6, 8], locale);
  }
});

test('définition d’un thème par son numéro ; seuls 1 à 8 sont des numéros de thème', () => {
  assert.deepEqual(themeDefinition(7).taskIds, ['7.5', '7.6']);
  for (const theme of JOURNEY_THEMES) assert.equal(themeDefinition(theme.number), theme);
  assert.ok(isThemeNumber(1) && isThemeNumber(8));
  assert.ok(!isThemeNumber(0) && !isThemeNumber(9) && !isThemeNumber(1.5));
});

test('un thème a pour voisins le précédent et le suivant ; ni précédent au thème 1, ni suivant au thème 8 (TH24)', () => {
  assert.deepEqual(themeNeighbors(1), { previous: null, next: 2 });
  assert.deepEqual(themeNeighbors(5), { previous: 4, next: 6 });
  assert.deepEqual(themeNeighbors(8), { previous: 7, next: null });
});

test('« Ajouter » : une action ne se crée que sur les tâches du thème (TH23)', () => {
  assert.deepEqual(themeAddition(7, 'action'), { create: 'action', taskIds: ['7.5', '7.6'] });
});

test('« Ajouter » : Question, Risque, Décision, Demande de changement avec leur type déjà choisi (TH23)', () => {
  assert.deepEqual(themeAddition(3, 'question'), { create: 'ticket', type: 'question' });
  assert.deepEqual(themeAddition(4, 'risk'), { create: 'ticket', type: 'risk' });
  assert.deepEqual(themeAddition(7, 'decision'), { create: 'ticket', type: 'decision' });
  assert.deepEqual(themeAddition(6, 'changeRequest'), { create: 'ticket', type: 'change_request' });
});

test('« Ajouter » : partie prenante, besoin, exigence par la fenêtre habituelle (TH23)', () => {
  assert.deepEqual(themeAddition(2, 'stakeholder'), { create: 'stakeholder' });
  assert.deepEqual(themeAddition(4, 'need'), { create: 'need' });
  assert.deepEqual(themeAddition(5, 'requirement'), { create: 'requirement' });
});

test('« Ajouter » : ni scénario, ni page dans un thème (ses modèles proposés à la place) (TH23)', () => {
  assert.equal(themeAddition(5, 'scenario'), null);
  assert.equal(themeAddition(1, 'page'), null);
});

test('« Ajouter » dans « Hors des thèmes » : un Epic, une page vierge, rien pour les autres tickets (TH25)', () => {
  assert.deepEqual(themeAddition('outside', 'epic'), { create: 'ticket', type: 'epic' });
  assert.deepEqual(themeAddition('outside', 'page'), { create: 'blankPage' });
  assert.equal(themeAddition('outside', 'otherTicket'), null);
});
