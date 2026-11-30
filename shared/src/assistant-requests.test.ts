import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ASSISTANT_SETTINGS_DEFAULTS,
  type AssistantRequestDto,
  type AssistantRequestStatus,
  type AssistantUsage,
  applicableTimeoutMinutes,
  canCancel,
  canAskAgain,
  canRephrase,
  createAssistantRequestSchema,
  ASSISTANT_USAGES,
  initiativeIsOptional,
  eraseAllConfirmMessage,
  erasingCancelsFirst,
  threadRequests,
  estimateTokens,
  exceedsDataLimit,
  FREE_QUESTION_MAX_LENGTH,
  freeSlots,
  gherkinDraftLanguage,
  isFinalStatus,
  isThoroughAdvised,
  isTimedOut,
  isUnread,
  latestAdvice,
  placedOn,
  requestsOnInitiative,
  requestsOnAction,
  requestsOnPage,
  requestsOnRequirement,
  questionLength,
  sameGherkinLanguage,
  queuePositionMessage,
  readsData,
  defaultInitiativeSent,
  receivesBabok,
  runOutcome,
  showsAssistantUnavailable,
  type UnreadAdviceDto,
  unreadByInitiative,
  unreadCountText,
  unreadDestination,
} from './assistant-requests.js';

test('annulation par l’auteur tant que la demande n’est pas terminée (AS6)', () => {
  assert.equal(canCancel('pending'), true);
  assert.equal(canCancel('running'), true);
  for (const status of ['answered', 'failed', 'cancelled'] as const) assert.equal(canCancel(status), false);
});

test('« Assistant momentanément indisponible » sur une demande En attente seulement (AS38)', () => {
  assert.equal(showsAssistantUnavailable('pending', true), true);
  assert.equal(showsAssistantUnavailable('pending', false), false);
  assert.equal(showsAssistantUnavailable('running', true), false);
});

test('« Reposer la question » sur une demande Échouée seulement (AS7)', () => {
  assert.equal(canAskAgain('failed'), true);
  for (const status of ['pending', 'running', 'answered', 'cancelled'] as const) assert.equal(canAskAgain(status), false);
});

test('« Reposer en précisant » sur un avis, donc une demande Répondue seulement (AS12, AS22)', () => {
  assert.equal(canRephrase('answered'), true);
  for (const status of ['pending', 'running', 'failed', 'cancelled'] as const) assert.equal(canRephrase(status), false);
});

test('effacer une demande non terminée l’annule d’abord ; une demande terminée s’efface directement (AS9)', () => {
  assert.equal(erasingCancelsFirst('pending'), true);
  assert.equal(erasingCancelsFirst('running'), true);
  for (const status of ['answered', 'failed', 'cancelled'] as const) assert.equal(erasingCancelsFirst(status), false);
});

test('travail Hermes pas encore fini : la demande reste En cours', () => {
  for (const status of ['started', 'queued', 'running', 'stopping']) {
    assert.deepEqual(runOutcome({ status }), { kind: 'running' });
  }
});

test('travail terminé avec un texte : Répondue, avec l’avis tel quel (AS37)', () => {
  assert.deepEqual(runOutcome({ status: 'completed', output: '## Avancement\n- 3 actions terminées' }), {
    kind: 'answered',
    advice: '## Avancement\n- 3 actions terminées',
  });
});

test('réponse vide ou en erreur : Échouée, « l’assistant n’a pas pu répondre » (AS38)', () => {
  assert.deepEqual(runOutcome({ status: 'completed', output: '  \n' }), { kind: 'failed', reason: 'noAnswer' });
  assert.deepEqual(runOutcome({ status: 'completed' }), { kind: 'failed', reason: 'noAnswer' });
  assert.deepEqual(runOutcome({ status: 'failed', error: 'boom' }), { kind: 'failed', reason: 'noAnswer' });
});

test('travail perdu (interrompu, inconnu, introuvable) : Échouée, « assistant indisponible » (AS38)', () => {
  assert.deepEqual(runOutcome({ status: 'interrupted' }), { kind: 'failed', reason: 'unavailable' });
  assert.deepEqual(runOutcome({ status: 'unknown' }), { kind: 'failed', reason: 'unavailable' });
  assert.deepEqual(runOutcome({ status: 'cancelled' }), { kind: 'failed', reason: 'unavailable' });
  assert.deepEqual(runOutcome(null), { kind: 'failed', reason: 'unavailable' });
});

test('position dans la file, avec ses variantes à 0 et à 1 (AS4, ticket 08)', () => {
  assert.equal(queuePositionMessage('fr', 0), 'Votre demande est la prochaine.');
  assert.equal(queuePositionMessage('fr', 1), '1 demande avant la vôtre.');
  assert.equal(queuePositionMessage('fr', 2), '2 demandes avant la vôtre.');
  assert.equal(queuePositionMessage('en', 2), '2 requests ahead of yours.');
});

test('Répondue, Échouée et Annulée sont définitives ; En attente et En cours non (AS2)', () => {
  assert.deepEqual(
    (['pending', 'running', 'answered', 'failed', 'cancelled'] as const).filter(isFinalStatus),
    ['answered', 'failed', 'cancelled'],
  );
});

test('délai applicable selon le mode : 20 minutes en rapide, 60 en approfondi au départ (AS5, AS32)', () => {
  assert.equal(applicableTimeoutMinutes('quick', ASSISTANT_SETTINGS_DEFAULTS), 20);
  assert.equal(applicableTimeoutMinutes('thorough', ASSISTANT_SETTINGS_DEFAULTS), 60);
  const changed = { ...ASSISTANT_SETTINGS_DEFAULTS, quickTimeoutMinutes: 5, thoroughTimeoutMinutes: 90 };
  assert.equal(applicableTimeoutMinutes('quick', changed), 5);
  assert.equal(applicableTimeoutMinutes('thorough', changed), 90);
});

test('délai dépassé au-delà du délai noté au passage En cours, pas à la minute exacte (AS5)', () => {
  const readAt = '2026-11-26T14:00:00.000Z';
  assert.equal(isTimedOut(readAt, 20, new Date('2026-11-26T14:20:00.000Z')), false);
  assert.equal(isTimedOut(readAt, 20, new Date('2026-11-26T14:20:01.000Z')), true);
});

test('places libres dans la limite du parallélisme, jamais négatives (AS4, AS32)', () => {
  assert.equal(freeSlots(1, 0), 1);
  assert.equal(freeSlots(1, 1), 0);
  assert.equal(freeSlots(3, 1), 2);
  // Parallélisme baissé pendant que des demandes tournent : elles finissent, rien ne part.
  assert.equal(freeSlots(1, 3), 0);
});

test('estimation : caractères des données lues ÷ 3, arrondi au supérieur (AS21)', () => {
  assert.equal(estimateTokens(''), 0);
  assert.equal(estimateTokens('abc'), 1);
  assert.equal(estimateTokens('abcd'), 2);
  assert.equal(estimateTokens('x'.repeat(48_000)), 16_000);
  // Un caractère accentué ou hors du plan de base compte pour un caractère.
  assert.equal(estimateTokens('éèà'), 1);
  assert.equal(estimateTokens('😀😀😀😀'), 2);
});

test('plafond : refus au-delà, jamais à la valeur exacte (AS20)', () => {
  assert.equal(exceedsDataLimit('x'.repeat(48_000), 16_000), false);
  assert.equal(exceedsDataLimit('x'.repeat(48_001), 16_000), true);
});

test('question libre : texte obligatoire, 2 000 caractères au plus, comptés un par caractère (AS10, AS11)', () => {
  const ask = (question: unknown) =>
    createAssistantRequestSchema.safeParse({ usage: 'free_question', mode: 'quick', locale: 'fr', question }).success;
  assert.equal(ask('Qu’est-ce qu’une matrice RACI ?'), true);
  assert.equal(ask('x'.repeat(2_000)), true);
  assert.equal(ask('x'.repeat(2_001)), false);
  // Un caractère hors du plan de base compte pour un, comme en base.
  assert.equal(ask('😀'.repeat(2_000)), true);
  assert.equal(ask(undefined), false);
  assert.equal(ask('   \n '), false);
});

test('les usages qui lisent l’initiative ne portent pas de question (AS11)', () => {
  const ask = (usage: string, question?: string) =>
    createAssistantRequestSchema.safeParse({ usage, locale: 'fr', question }).success;
  assert.equal(ask('next_steps'), true);
  assert.equal(ask('status_review'), true);
  assert.equal(ask('next_steps', 'Une question'), false);
});

const P1 = '11111111-1111-4111-8111-111111111111';
const P2 = '22222222-2222-4222-8222-222222222222';

test('Relire une page : une page, et une seule (AS10)', () => {
  const ask = (elementIds?: string[]) =>
    createAssistantRequestSchema.safeParse({ usage: 'review_page', locale: 'fr', elementIds }).success;
  assert.equal(ask([P1]), true);
  assert.equal(ask(undefined), false);
  assert.equal(ask([]), false);
  assert.equal(ask([P1, P2]), false);
  assert.equal(ask(['pas-un-identifiant']), false);
});

test('Contrôler la traçabilité : une ou deux pages, distinctes (AS10)', () => {
  const ask = (elementIds?: string[]) =>
    createAssistantRequestSchema.safeParse({ usage: 'check_traceability', locale: 'fr', elementIds }).success;
  assert.equal(ask([P1]), true);
  assert.equal(ask([P1, P2]), true);
  assert.equal(ask([]), false);
  assert.equal(ask([P1, P1]), false);
  assert.equal(ask([P1, P2, '33333333-3333-4333-8333-333333333333']), false);
});

test('« Transmettre l’initiative » : par défaut ; décochable pour Relire une page et la traçabilité seulement (AS41)', () => {
  const parse = (usage: AssistantUsage, elementIds: string[], initiativeSent?: boolean) =>
    createAssistantRequestSchema.safeParse({ usage, locale: 'fr', elementIds, initiativeSent });
  const parsed = parse('review_page', [P1]);
  assert.equal(parsed.success && parsed.data.initiativeSent, true);
  assert.equal(parse('review_page', [P1], false).success, true);
  assert.equal(parse('check_traceability', [P1, P2], false).success, true);
  assert.equal(parse('status_review', [], false).success, false);
  assert.equal(parse('status_review', [], true).success, true);
  assert.deepEqual(ASSISTANT_USAGES.filter(initiativeIsOptional), ['review_page', 'check_traceability', 'free_question']);
});

test('question libre : de zéro à deux pages jointes, et l’initiative décochée par défaut (AS42)', () => {
  const parse = (elementIds: string[], extra: { initiativeSent?: boolean; placedOnPage?: boolean } = {}) =>
    createAssistantRequestSchema.safeParse({ usage: 'free_question', locale: 'fr', question: 'Q ?', elementIds, ...extra });
  const nothing = parse([]);
  assert.equal(nothing.success && nothing.data.initiativeSent, false);
  assert.equal(nothing.success && nothing.data.placedOnPage, false);
  assert.equal(parse([P1]).success, true);
  assert.equal(parse([P1, P2], { initiativeSent: true }).success, true);
  assert.equal(parse([], { initiativeSent: true }).success, true);
  assert.equal(parse([P1, P1]).success, false);
  assert.equal(parse([P1, P2, '33333333-3333-4333-8333-333333333333']).success, false);
  assert.equal(defaultInitiativeSent('free_question'), false);
  assert.equal(defaultInitiativeSent('review_page'), true);
});

test('question libre rangée sur une page seulement si elle en part, avec cette page jointe (AS42)', () => {
  const parse = (usage: AssistantUsage, elementIds: string[], placedOnPage: boolean) =>
    createAssistantRequestSchema.safeParse({
      usage,
      locale: 'fr',
      elementIds,
      placedOnPage,
      ...(usage === 'free_question' && { question: 'Q ?' }),
    }).success;
  assert.equal(parse('free_question', [P1], true), true);
  assert.equal(parse('free_question', [], true), false);
  assert.equal(parse('review_page', [P1], true), false);
});

test('seule la question libre sans rien de joint ne lit rien de l’initiative (AS11, AS14, AS42)', () => {
  assert.equal(readsData({ usage: 'free_question', elementIds: [], initiativeSent: false }), false);
  assert.equal(readsData({ usage: 'free_question', elementIds: [P1], initiativeSent: false }), true);
  assert.equal(readsData({ usage: 'free_question', elementIds: [], initiativeSent: true }), true);
  for (const usage of ['next_steps', 'status_review', 'review_page', 'prepare_workshop'] as const) {
    assert.equal(readsData({ usage, elementIds: [], initiativeSent: true }), true);
  }
});

test('Préparer un atelier : une action, et une seule (AS10)', () => {
  const ask = (elementIds?: string[]) =>
    createAssistantRequestSchema.safeParse({ usage: 'prepare_workshop', locale: 'fr', elementIds }).success;
  assert.equal(ask([P1]), true);
  assert.equal(ask(undefined), false);
  assert.equal(ask([]), false);
  assert.equal(ask([P1, P2]), false);
});

test('Brouillon Gherkin : de 1 à 3 exigences, distinctes (AS10)', () => {
  const P3 = '33333333-3333-4333-8333-333333333333';
  const ask = (elementIds?: string[]) =>
    createAssistantRequestSchema.safeParse({ usage: 'draft_gherkin', locale: 'fr', elementIds }).success;
  assert.equal(ask([P1]), true);
  assert.equal(ask([P1, P2, P3]), true);
  assert.equal(ask(undefined), false);
  assert.equal(ask([]), false);
  assert.equal(ask([P1, P1]), false);
  assert.equal(ask([P1, P2, P3, '44444444-4444-4444-8444-444444444444']), false);
});

test('Brouillon Gherkin : langue de la fonctionnalité, sinon langue d’ACTA de l’auteur (décision du 29.11.2026)', () => {
  assert.equal(gherkinDraftLanguage('en', 'fr'), 'en');
  assert.equal(gherkinDraftLanguage(null, 'fr'), 'fr');
  assert.equal(gherkinDraftLanguage(null, 'en'), 'en');
});

test('Brouillon Gherkin : seules s’ajoutent les exigences de même langue que la première choisie (AS29b)', () => {
  // L'auteur écrit en français : une exigence sans langue compte comme française.
  assert.equal(sameGherkinLanguage([{ featureLanguage: 'fr' }, { featureLanguage: null }], 'fr'), true);
  assert.equal(sameGherkinLanguage([{ featureLanguage: null }, { featureLanguage: 'en' }], 'fr'), false);
  assert.equal(sameGherkinLanguage([{ featureLanguage: null }, { featureLanguage: 'en' }], 'en'), true);
  assert.equal(sameGherkinLanguage([{ featureLanguage: 'en' }], 'fr'), true);
});

test('Prochaines étapes et Faire le point ne portent aucun élément (AS10) ; la question libre, des pages jointes (AS42)', () => {
  const ask = (usage: string, elementIds?: string[]) =>
    createAssistantRequestSchema.safeParse({ usage, locale: 'fr', elementIds, ...(usage === 'free_question' && { question: 'Q ?' }) })
      .success;
  for (const usage of ['next_steps', 'status_review']) {
    assert.equal(ask(usage), true);
    assert.equal(ask(usage, []), true);
    assert.equal(ask(usage, [P1]), false);
  }
});

test('réponse approfondie conseillée pour la traçabilité et le Gherkin (AS10, ticket 08)', () => {
  assert.deepEqual(
    (['review_page', 'next_steps', 'prepare_workshop', 'check_traceability', 'draft_gherkin', 'status_review', 'free_question'] as const).filter(
      isThoroughAdvised,
    ),
    ['check_traceability', 'draft_gherkin'],
  );
});

const dto = (id: string, usage: AssistantUsage, elementIds: string[] = [], placedOnPage = false): AssistantRequestDto => ({
  id,
  initiativeId: 'i',
  usage,
  elementIds,
  elementReferences: elementIds.map((e) => `REF-${e.slice(0, 1)}`),
  mode: 'quick',
  initiativeSent: true,
  placedOnPage,
  question: null,
  status: 'answered',
  createdAt: '2026-11-27T10:00:00.000Z',
  readAt: null,
  finishedAt: null,
  timeoutMinutes: null,
  advice: 'Avis',
  failureReason: null,
  cancellationReason: null,
  openedAt: null,
  queueAhead: null,
  assistantUnavailable: false,
  changes: [],
});

test('rangement : sans élément sur l’initiative ; sur une page, seulement celle d’où la demande est partie (AS22, décision du 26.11.2026)', () => {
  const requests = [
    dto('point', 'status_review'),
    dto('libre', 'free_question'),
    dto('relire', 'review_page', [P1]),
    // Traçabilité partie de P2, avec P1 en seconde page : rangée sur P2 seulement.
    dto('trace', 'check_traceability', [P2, P1]),
  ];
  assert.deepEqual(requestsOnInitiative(requests).map((r) => r.id), ['point', 'libre']);
  assert.deepEqual(requestsOnPage(requests, P1).map((r) => r.id), ['relire']);
  assert.deepEqual(requestsOnPage(requests, P2).map((r) => r.id), ['trace']);
});

test('question libre avec des pages jointes : sur la page d’où elle part, sinon sur l’initiative (AS42)', () => {
  const requests = [dto('depuis-p1', 'free_question', [P1, P2], true), dto('ailleurs', 'free_question', [P1])];
  assert.deepEqual(requestsOnInitiative(requests).map((r) => r.id), ['ailleurs']);
  assert.deepEqual(requestsOnPage(requests, P1).map((r) => r.id), ['depuis-p1']);
  assert.deepEqual(requestsOnPage(requests, P2), []);
});

test('fil de l’assistant : toutes les demandes de l’initiative, de la plus ancienne à la plus récente (AS22)', () => {
  const at = (request: AssistantRequestDto, createdAt: string) => ({ ...request, createdAt });
  const requests = [
    at(dto('récente', 'free_question'), '2026-11-27T12:00:00.000Z'),
    at(dto('relire', 'review_page', [P1]), '2026-11-27T11:00:00.000Z'),
    at(dto('ancienne', 'status_review'), '2026-11-26T09:00:00.000Z'),
  ];
  assert.deepEqual(threadRequests(requests).map((r) => r.id), ['ancienne', 'relire', 'récente']);
  // La liste reçue n'est pas réordonnée.
  assert.equal(requests[0]!.id, 'récente');
});

test('« Effacer toutes mes demandes » : le nombre de demandes effacées, au singulier pour une seule', () => {
  assert.match(eraseAllConfirmMessage('fr', 5), /^Effacer définitivement vos 5 demandes sur cette initiative, questions et avis compris \?/);
  assert.match(eraseAllConfirmMessage('fr', 1), /^Effacer définitivement votre demande sur cette initiative, question et avis compris \?/);
  assert.match(eraseAllConfirmMessage('en', 2), /2 requests/);
  assert.match(eraseAllConfirmMessage('en', 1), /your request on this initiative/);
});

test('rangement : un atelier sur l’action à préparer, ni sur l’initiative ni sur une page (AS22)', () => {
  const requests = [dto('point', 'status_review'), dto('relire', 'review_page', [P1]), dto('atelier', 'prepare_workshop', [P1])];
  assert.deepEqual(requestsOnAction(requests, P1).map((r) => r.id), ['atelier']);
  assert.deepEqual(requestsOnAction(requests, P2), []);
  assert.deepEqual(requestsOnPage(requests, P1).map((r) => r.id), ['relire']);
  assert.deepEqual(requestsOnInitiative(requests).map((r) => r.id), ['point']);
});

test('rangement : un brouillon Gherkin seulement sur l’exigence d’où il est parti (décision du 26.11.2026)', () => {
  const requests = [dto('point', 'status_review'), dto('atelier', 'prepare_workshop', [P1]), dto('gherkin', 'draft_gherkin', [P1, P2])];
  assert.deepEqual(requestsOnRequirement(requests, P1).map((r) => r.id), ['gherkin']);
  assert.deepEqual(requestsOnRequirement(requests, P2), []);
  assert.deepEqual(requestsOnAction(requests, P1).map((r) => r.id), ['atelier']);
  assert.deepEqual(requestsOnInitiative(requests).map((r) => r.id), ['point']);
});

test('compteur de la question libre : un caractère hors du plan de base compte pour un (ticket 08)', () => {
  assert.equal(questionLength('abc'), 3);
  assert.equal(questionLength('😀é'), 2);
  assert.equal(FREE_QUESTION_MAX_LENGTH, 2_000);
});

test('référentiel BABOK pour Prochaines étapes, Faire le point et Préparer un atelier seulement (AS14)', () => {
  assert.deepEqual(
    (['review_page', 'next_steps', 'prepare_workshop', 'check_traceability', 'draft_gherkin', 'status_review', 'free_question'] as const).filter(
      receivesBabok,
    ),
    ['next_steps', 'prepare_workshop', 'status_review'],
  );
});

test('dernier avis : l’avis arrivé le plus récemment, sur une demande sans élément qui lit l’initiative (AS22)', () => {
  const request = (
    id: string,
    usage: AssistantUsage,
    status: AssistantRequestStatus,
    createdAt: string,
    finishedAt: string | null = null,
  ): AssistantRequestDto => ({
    id,
    initiativeId: 'i',
    usage,
    elementIds: usage === 'review_page' ? [P1] : [],
    elementReferences: usage === 'review_page' ? ['DNF-PA-001'] : [],
    mode: 'quick',
    // Question libre : rien de joint par défaut (AS42).
    initiativeSent: usage !== 'free_question',
    placedOnPage: false,
    question: null,
    status,
    createdAt,
    readAt: null,
    finishedAt,
    timeoutMinutes: null,
    advice: status === 'answered' ? 'Avis' : null,
    failureReason: null,
    cancellationReason: null,
    openedAt: null,
    queueAhead: null,
    assistantUnavailable: false,
    changes: [],
  });
  assert.equal(latestAdvice([]), null);
  assert.equal(
    latestAdvice([
      request('ancien', 'status_review', 'answered', '2026-11-20T10:00:00.000Z', '2026-11-20T10:05:00.000Z'),
      request('échoué', 'next_steps', 'failed', '2026-11-26T10:00:00.000Z', '2026-11-26T10:20:00.000Z'),
      request('récent', 'next_steps', 'answered', '2026-11-25T10:00:00.000Z', '2026-11-25T10:04:00.000Z'),
      // Une demande sur un élément se range sur l'élément, pas sur l'initiative.
      request('page', 'review_page', 'answered', '2026-11-27T10:00:00.000Z', '2026-11-27T10:10:00.000Z'),
      // La question libre ne lit pas l'initiative : elle n'est pas montrée (décision du 29.11.2026).
      request('libre', 'free_question', 'answered', '2026-11-26T11:00:00.000Z', '2026-11-26T11:04:00.000Z'),
    ])?.id,
    'récent',
  );
  assert.equal(latestAdvice([request('libre', 'free_question', 'answered', '2026-11-26T11:00:00.000Z')]), null);
  // Question libre avec l'initiative jointe : elle l'a lue, elle est montrée (décision du 30.11.2026, AS42).
  const withInitiative = { ...request('libre', 'free_question', 'answered', '2026-11-26T11:00:00.000Z'), initiativeSent: true };
  assert.equal(latestAdvice([withInitiative])?.id, 'libre');
  // Une réponse approfondie posée avant, arrivée après : c'est elle, le dernier avis.
  assert.equal(
    latestAdvice([
      request('approfondie', 'next_steps', 'answered', '2026-11-27T09:00:00.000Z', '2026-11-27T09:50:00.000Z'),
      request('rapide', 'status_review', 'answered', '2026-11-27T09:10:00.000Z', '2026-11-27T09:15:00.000Z'),
    ])?.id,
    'approfondie',
  );
});

test('une demande se range sur une page, une action, une exigence, ou sur l’initiative sans élément (AS22)', () => {
  const on = (usage: AssistantUsage, placedOnPage = false) => placedOn({ usage, placedOnPage });
  assert.equal(on('review_page'), 'page');
  assert.equal(on('check_traceability'), 'page');
  assert.equal(on('prepare_workshop'), 'ticket');
  assert.equal(on('draft_gherkin'), 'requirement');
  for (const usage of ['next_steps', 'status_review', 'free_question'] as const) assert.equal(on(usage), null);
  // Question libre posée depuis une page restée jointe (AS42).
  assert.equal(on('free_question', true), 'page');
});

test('avis non lu : demande Répondue ou Échouée que l’auteur n’a pas encore ouverte (AS23)', () => {
  for (const status of ['answered', 'failed'] as const) {
    assert.equal(isUnread({ status, openedAt: null }), true);
    assert.equal(isUnread({ status, openedAt: '2026-11-29T10:00:00.000Z' }), false);
  }
  for (const status of ['pending', 'running', 'cancelled'] as const) assert.equal(isUnread({ status, openedAt: null }), false);
});

const unread = (
  id: string,
  initiativeId: string,
  createdAt: string,
  usage: AssistantUsage = 'status_review',
  elementExists = true,
  placedOnPage = false,
): UnreadAdviceDto => ({
  id,
  initiative: { id: initiativeId, code: initiativeId.toUpperCase(), name: `Initiative ${initiativeId}` },
  usage,
  elementIds: usage === 'status_review' ? [] : [P1],
  elementReferences: usage === 'status_review' ? [] : ['P-003'],
  placedOnPage,
  status: 'answered',
  failureReason: null,
  createdAt,
  elementExists,
});

test('menu des avis non lus : regroupés par initiative, du plus récent au plus ancien (ticket 08, 27.11.2026)', () => {
  const groups = unreadByInitiative([
    unread('a1', 'a', '2026-11-20T10:00:00.000Z'),
    unread('b1', 'b', '2026-11-28T10:00:00.000Z'),
    unread('a2', 'a', '2026-11-29T10:00:00.000Z'),
    unread('b2', 'b', '2026-11-21T10:00:00.000Z'),
  ]);
  assert.deepEqual(
    groups.map((g) => [g.initiative.code, g.requests.map((r) => r.id)]),
    [
      ['A', ['a2', 'a1']],
      ['B', ['b1', 'b2']],
    ],
  );
  assert.deepEqual(unreadByInitiative([]), []);
});

test('un avis non lu s’ouvre là où la demande se range : l’onglet « Assistant » de l’élément, sinon le fil (ticket 08)', () => {
  const at = '2026-11-29T10:00:00.000Z';
  assert.deepEqual(unreadDestination(unread('r', 'a', at, 'status_review')), { kind: 'assistantThread', initiativeId: 'a' });
  assert.deepEqual(unreadDestination(unread('r', 'a', at, 'free_question')), { kind: 'assistantThread', initiativeId: 'a' });
  // Question libre partie d'une page restée jointe : l'onglet de cette page (AS42).
  assert.deepEqual(unreadDestination(unread('r', 'a', at, 'free_question', true, true)), {
    kind: 'page',
    initiativeId: 'a',
    pageId: P1,
    tab: 'assistant',
  });
  assert.deepEqual(unreadDestination(unread('r', 'a', at, 'check_traceability')), {
    kind: 'page',
    initiativeId: 'a',
    pageId: P1,
    tab: 'assistant',
  });
  assert.deepEqual(unreadDestination(unread('r', 'a', at, 'prepare_workshop')), {
    kind: 'ticket',
    initiativeId: 'a',
    ticketId: P1,
    tab: 'assistant',
  });
  assert.deepEqual(unreadDestination(unread('r', 'a', at, 'draft_gherkin')), {
    kind: 'requirement',
    initiativeId: 'a',
    requirementId: P1,
    tab: 'assistant',
  });
  // Élément supprimé depuis : la demande ne se voit plus que dans le fil.
  assert.deepEqual(unreadDestination(unread('r', 'a', at, 'review_page', false)), { kind: 'assistantThread', initiativeId: 'a' });
});

test('compteur des avis non lus : « Aucun avis non lu », « 1 avis non lu », « 3 avis non lus » (ticket 08)', () => {
  assert.equal(unreadCountText('fr', 0), 'Aucun avis non lu');
  assert.equal(unreadCountText('fr', 1), '1 avis non lu');
  assert.equal(unreadCountText('fr', 3), '3 avis non lus');
  assert.equal(unreadCountText('en', 3), '3 unread advice');
});
