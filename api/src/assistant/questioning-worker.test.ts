// Tours d'une séance de questionnement (AO36 à AO40, AO51) avec un Ollama simulé et
// une file en mémoire, qui suit les mêmes règles que la base : un passage de statut
// ne vaut que pour un tour encore non terminé.
import 'reflect-metadata';
import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import {
  ASSISTANT_SETTINGS_DEFAULTS,
  type AssistantRequestStatus,
  type ConclusionDecider,
  type Locale,
  type SessionConclusion,
  type ThemeNumber,
} from '@app/shared';
import { OllamaAvailability } from './assistant-availability.js';
import type { AuthorAccess } from './assistant-context.service.js';
import { type ChatRequest, type OllamaPort, OllamaRefusedError, OllamaUnreachableError } from './ollama-client.service.js';
import type { PendingTurn, QuestioningQueue, TurnStart } from './questioning-queue.service.js';
import type { QuestioningRead } from './questioning-reading.service.js';
import { type QuestioningReader, QuestioningWorker } from './questioning-worker.service.js';

interface StoredTurn extends PendingTurn {
  status: AssistantRequestStatus;
  reason?: string;
  start?: TurnStart;
  questions?: string[];
  conclusion?: SessionConclusion;
  decidedBy?: ConclusionDecider;
}

class MemoryQueue implements QuestioningQueue {
  readonly turns: StoredTurn[] = [];
  access: AuthorAccess = 'ok';
  readonly accessOf = new Map<string, AuthorAccess>();

  add(id: string, change: Partial<PendingTurn> = {}): void {
    this.turns.push({
      id,
      initiativeId: 'A',
      authorId: 'alice',
      kind: 'turn',
      theme: 3,
      locale: 'fr',
      history: [],
      createdAt: at('10:00'),
      status: 'pending',
      ...change,
    });
  }
  async pending(limit: number) {
    return this.turns.filter((t) => t.status === 'pending').slice(0, limit);
  }
  private move(id: string, from: AssistantRequestStatus[], change: Partial<StoredTurn>): boolean {
    const turn = this.turns.find((t) => t.id === id)!;
    if (!from.includes(turn.status)) return false;
    Object.assign(turn, change);
    return true;
  }
  async markRunning(id: string, start: TurnStart) {
    return this.move(id, ['pending'], { status: 'running', start });
  }
  async answer(id: string, questions: string[]) {
    return this.move(id, ['running'], { status: 'answered', questions });
  }
  async conclude(id: string, conclusion: SessionConclusion, decidedBy: ConclusionDecider) {
    return this.move(id, ['running'], { status: 'answered', kind: 'conclusion', conclusion, decidedBy });
  }
  async fail(id: string, reason: string) {
    return this.move(id, ['pending', 'running'], { status: 'failed', reason });
  }
  async cancel(id: string, reason: string) {
    return this.move(id, ['pending', 'running'], { status: 'cancelled', reason });
  }
  async failOrphaned(followed: readonly string[]) {
    for (const turn of this.turns) if (turn.status === 'running' && !followed.includes(turn.id)) await this.fail(turn.id, 'unavailable');
  }
  async failPending() {
    for (const turn of this.turns) if (turn.status === 'pending') await this.fail(turn.id, 'unavailable');
  }
  async pendingAuthors() {
    return this.turns.filter((t) => t.status === 'pending');
  }
  async authorAccess(authorId: string) {
    return this.accessOf.get(authorId) ?? this.access;
  }
  get states() {
    return this.turns.map((t) => `${t.id} : ${t.status}${t.reason ? ` (${t.reason})` : ''}`);
  }
}

const READ: Extract<QuestioningRead, { outcome: 'read' }> = {
  outcome: 'read',
  text: 'Données du thème',
  notes: ['Note d’une séance précédente'],
  excluded: {
    advice: [{ kind: 'risk', title: 'Amende', choice: null }],
    rejectedInInitiative: [{ kind: 'need', title: 'Conformité' }],
    rejectedByAuthor: [{ kind: 'question', title: 'Quel budget ?' }],
  },
  reading: { taskIds: ['4.2'], techniqueIds: [], suggestedActions: [], stakeholders: [], needs: [], requirements: [] },
};

class FakeReader implements QuestioningReader {
  result: QuestioningRead = READ;
  readonly reads: { authorId: string; initiativeId: string; theme: ThemeNumber; locale: Locale }[] = [];
  async read(authorId: string, initiativeId: string, theme: ThemeNumber, locale: Locale) {
    this.reads.push({ authorId, initiativeId, theme, locale });
    return this.result;
  }
}

/** Ollama simulé : chaque appel attend que le test y réponde, ou que son délai passe. */
class FakeOllama implements OllamaPort {
  reachable = true;
  refuses = false;
  readonly calls: { request: ChatRequest; answer: (text: string) => void; cut: () => void }[] = [];
  async contextLength() {
    if (!this.reachable) throw new OllamaUnreachableError('injoignable');
    if (this.refuses) throw new OllamaRefusedError('/api/show : 404');
    return 131_072;
  }
  chat(_url: string, request: ChatRequest) {
    return new Promise<string>((resolve, reject) => {
      const cut = () => reject(new OllamaUnreachableError('coupé'));
      request.signal.addEventListener('abort', cut);
      this.calls.push({ request, answer: resolve, cut });
    });
  }
}

const at = (time: string) => new Date(`2026-12-21T${time}:00`);
const SETTINGS = { ...ASSISTANT_SETTINGS_DEFAULTS };
const ANSWER = '{"questions": ["Qui décide ?", "Quel délai ?"]}';

let queue: MemoryQueue;
let reader: FakeReader;
let ollama: FakeOllama;
let availability: OllamaAvailability;
let worker: QuestioningWorker;
const newWorker = (ollamaUrl: string | null = 'http://ollama:11434') =>
  new QuestioningWorker({ ollamaUrl }, { assistantModel: async () => 'batiai/gemma4-26b:iq4' }, queue, reader, ollama, availability);

/** Lance le premier tour en file, comme le fait le traitement de fond quand une place est libre. */
const start = async (settings = SETTINGS) => worker.start((await worker.pending(1))[0]!, settings, () => at('10:00'));
const settle = () => new Promise((resolve) => setTimeout(resolve, 5));
const answer = async (text = ANSWER) => {
  ollama.calls.at(-1)!.answer(text);
  await settle();
};

beforeEach(() => {
  queue = new MemoryQueue();
  reader = new FakeReader();
  ollama = new FakeOllama();
  availability = new OllamaAvailability();
  worker = newWorker();
});

describe('un tour (AO36 à AO39, AO51)', () => {
  test('les questions sont gardées, avec la version du guide', async () => {
    queue.add('t1');
    assert.equal(await start(), 'started');
    assert.deepEqual(queue.states, ['t1 : running']);
    assert.equal(worker.inProgress, 1);

    await answer();
    assert.deepEqual(queue.states, ['t1 : answered']);
    assert.deepEqual(queue.turns[0]!.questions, ['Qui décide ?', 'Quel délai ?']);
    assert.match(queue.turns[0]!.start!.guideVersion, /^\d+\.\d+$/);
    assert.equal(worker.inProgress, 0);
  });

  test('données relues avec les droits de l’auteur, puis le guide du thème, l’historique et sa langue', async () => {
    queue.add('t2', { locale: 'en', history: [{ questions: ['Qui décide ?'], answers: ['La direction'] }] });
    await start();
    assert.deepEqual(reader.reads, [{ authorId: 'alice', initiativeId: 'A', theme: 3, locale: 'en' }]);
    const { model, contextLength, messages } = ollama.calls[0]!.request;
    assert.equal(model, 'batiai/gemma4-26b:iq4');
    assert.equal(contextLength, 131_072);
    assert.match(messages[0]!.content, /Thème 3 — Recueillir/);
    assert.doesNotMatch(messages[0]!.content, /Choisir la solution/);
    assert.match(messages[1]!.content, /Données du thème/);
    assert.match(messages.at(-1)!.content, /La direction/);
    assert.match(messages.at(-1)!.content, /anglais/);
  });

  test('sans adresse d’Ollama, aucun tour n’est pris (AO4)', async () => {
    worker = newWorker(null);
    queue.add('t1');
    assert.deepEqual(await worker.pending(1), []);
  });
});

describe('la conclusion (AO36, AO38, AO44, AO46)', () => {
  const CONCLUSION = JSON.stringify({
    synthesis: 'La direction décide.',
    proposals: [{ kind: 'risk', title: 'Retard', text: 'T', justification: 'J', probability: 'low', impact: 'high' }],
    session_note: 'Délai à confirmer.',
  });
  const kept: SessionConclusion = {
    synthesis: 'La direction décide.',
    proposals: [{ kind: 'risk', title: 'Retard', text: 'T', justification: 'J', probability: 'low', impact: 'high' }],
    note: 'Délai à confirmer.',
  };
  const history = [{ questions: ['Qui décide ?'], answers: ['La direction'] }];

  test('les notes des séances précédentes accompagnent chaque tour, les propositions à ne pas reproposer seulement la conclusion (AO47)', async () => {
    queue.add('t1');
    await start();
    const sent = ollama.calls[0]!.request.messages.map((m) => m.content).join('\n');
    assert.match(sent, /Note d’une séance précédente/);
    assert.doesNotMatch(sent, /Amende|Conformité|Quel budget/);
  });

  test('demandée par le BA : un seul appel, avec les trois listes, puis synthèse, propositions et note gardées', async () => {
    queue.add('c1', { kind: 'conclusion', history });
    await start();
    const last = ollama.calls[0]!.request.messages.at(-1)!.content;
    for (const expected of [/La direction/, /Concluez la séance/, /Amende \(en attente\)/, /Conformité/, /Quel budget \?/]) assert.match(last, expected);
    await answer(CONCLUSION);
    assert.equal(ollama.calls.length, 1);
    assert.deepEqual(queue.states, ['c1 : answered']);
    assert.deepEqual([queue.turns[0]!.conclusion, queue.turns[0]!.decidedBy], [kept, 'author']);
  });

  test('décidée par l’assistant : le tour devient la conclusion, dans la même place de la file', async () => {
    queue.add('t2', { history });
    await start();
    await answer('{"questions": [], "conclude": true}');
    assert.deepEqual(queue.states, ['t2 : running']);
    assert.equal(worker.inProgress, 1);
    assert.match(ollama.calls[1]!.request.messages.at(-1)!.content, /Concluez la séance/);
    await answer(CONCLUSION);
    assert.deepEqual(queue.states, ['t2 : answered']);
    assert.deepEqual([queue.turns[0]!.conclusion, queue.turns[0]!.decidedBy], [kept, 'assistant']);
    assert.equal(worker.inProgress, 0);
  });

  test('inexploitable : échec, rien n’est gardé ; droits perdus entre-temps : annulée', async () => {
    queue.add('c1', { kind: 'conclusion', history });
    await start();
    await answer(ANSWER);
    queue.add('c2', { kind: 'conclusion', history });
    await start();
    queue.access = 'accessLost';
    await answer(CONCLUSION);
    assert.deepEqual(queue.states, ['c1 : failed (noAnswer)', 'c2 : cancelled (accessLost)']);
    assert.deepEqual(queue.turns.map((t) => t.conclusion), [undefined, undefined]);
  });
});

describe('droits revérifiés (AO43)', () => {
  test('perdus avant le traitement : tour annulé, rien n’est envoyé', async () => {
    reader.result = { outcome: 'accessLost' };
    queue.add('t1');
    assert.equal(await start(), 'ended');
    assert.deepEqual(queue.states, ['t1 : cancelled (accessLost)']);
    assert.equal(ollama.calls.length, 0);
  });

  test('perdus alors qu’Ollama est injoignable : tour annulé sans attendre son retour', async () => {
    reader.result = { outcome: 'accessLost' };
    ollama.reachable = false;
    queue.add('t1');
    assert.equal(await start(), 'ended');
    assert.deepEqual(queue.states, ['t1 : cancelled (accessLost)']);
  });

  test('perdus pendant la réponse : les questions ne sont pas gardées', async () => {
    queue.add('t1');
    await start();
    queue.access = 'accountDeactivated';
    await answer();
    assert.deepEqual(queue.states, ['t1 : cancelled (accountDeactivated)']);
  });
});

describe('échecs (AO5, AO6)', () => {
  test('réponse inexploitable, ou modèle refusé : l’assistant n’a pas pu répondre', async () => {
    queue.add('t1');
    await start();
    await answer('Bonjour');
    ollama.refuses = true;
    queue.add('t2');
    assert.equal(await start(), 'ended');
    assert.deepEqual(queue.states, ['t1 : failed (noAnswer)', 't2 : failed (noAnswer)']);
  });

  test('données au-delà du plafond : trop volumineuses, rien n’est envoyé', async () => {
    reader.result = { ...READ, text: 'x'.repeat(200_000) };
    queue.add('t1');
    assert.equal(await start(), 'ended');
    assert.deepEqual(queue.states, ['t1 : failed (dataTooLarge)']);
    assert.equal(ollama.calls.length, 0);
  });

  test('coupure pendant la réponse : assistant indisponible', async () => {
    queue.add('t1');
    await start();
    ollama.calls[0]!.cut();
    await settle();
    assert.deepEqual(queue.states, ['t1 : failed (unavailable)']);
  });

  test('délai maximal d’une réponse rapide : délai dépassé', async () => {
    queue.add('t1');
    await start({ ...SETTINGS, quickTimeoutMinutes: 1 / 60_000 });
    await new Promise((resolve) => setTimeout(resolve, 60));
    assert.deepEqual(queue.states, ['t1 : failed (timeout)']);
  });

  test('Ollama injoignable avant l’envoi : le tour attend dans la file', async () => {
    ollama.reachable = false;
    queue.add('t1');
    assert.equal(await start(), 'unreachable');
    assert.deepEqual(queue.states, ['t1 : pending']);
  });

  test('ACTA redémarre pendant un tour : assistant indisponible', async () => {
    queue.add('t1');
    await start();
    await worker.failOrphaned();
    assert.deepEqual(queue.states, ['t1 : running']);

    worker = newWorker();
    await worker.failOrphaned();
    assert.deepEqual(queue.states, ['t1 : failed (unavailable)']);
  });

  test('annulé pendant la réponse : les questions sont ignorées', async () => {
    queue.add('t1');
    await start();
    await queue.cancel('t1', 'byAuthor');
    await answer();
    assert.deepEqual(queue.states, ['t1 : cancelled (byAuthor)']);
  });

  test('séance abandonnée ou effacée pendant la réponse : l’appel s’arrête et libère sa place (AO41)', async () => {
    queue.add('t1');
    queue.add('t2');
    await start();
    await start();
    await queue.cancel('t1', 'byAuthor');
    worker.stop(['t1']);
    await settle();
    assert.equal(ollama.calls[0]!.request.signal.aborted, true);
    assert.equal(ollama.calls[1]!.request.signal.aborted, false);
    assert.equal(worker.inProgress, 1);
    assert.deepEqual(queue.states, ['t1 : cancelled (byAuthor)', 't2 : running']);
  });

  test('Ollama injoignable, puis de retour : l’auteur d’un tour en attente en est prévenu, puis ne l’est plus (AO5)', async () => {
    queue.add('t1');
    ollama.reachable = false;
    await start();
    assert.equal(availability.isUnreachable, true);
    ollama.reachable = true;
    await start();
    assert.equal(availability.isUnreachable, false);
  });

  test('droits perdus : chaque tour en file est annulé, Ollama injoignable ou file pleine compris (AO43)', async () => {
    queue.add('t1');
    queue.add('t2', { authorId: 'parti' });
    ollama.reachable = false;
    queue.accessOf.set('parti', 'accessLost');
    await worker.cancelAccessLost();
    assert.deepEqual(queue.states, ['t1 : pending', 't2 : cancelled (accessLost)']);
  });

  test('adresse d’Ollama retirée : le tour en attente échoue et ne bloque plus son auteur (décision du 25.12.2026)', async () => {
    queue.add('t1');
    await worker.failOrphaned();
    assert.deepEqual(queue.states, ['t1 : pending']);

    worker = newWorker(null);
    await worker.failOrphaned();
    assert.deepEqual(queue.states, ['t1 : failed (unavailable)']);
  });
});
