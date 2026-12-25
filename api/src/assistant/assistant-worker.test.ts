// Traitement de fond de l'assistant (AS5 à AS8, AS37 à AS39) avec un Hermes
// simulé et une file en mémoire, qui suit les mêmes règles que la base : un
// passage de statut ne vaut que pour une demande encore non terminée.
import 'reflect-metadata';
import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import {
  type AssistantCancellationReason,
  type AssistantFailureReason,
  type AssistantMode,
  type AssistantRequestStatus,
  type AssistantSettings,
  ASSISTANT_SETTINGS_DEFAULTS,
  type HermesRun,
  type HermesRunRequest,
  hermesSessionId,
  type OfferedAssistantUsage,
  type AssistantUsage,
  type ReadElement,
} from '@app/shared';
import { AssistantAvailability } from './assistant-availability.js';
import type { AuthorAccess, ReadRequest, ReadResult } from './assistant-context.service.js';
import type { PendingTurn } from './questioning-queue.service.js';
import type { AssistantQueue, PendingRequest, RunStart, RunningRequest } from './assistant-queue.service.js';
import { AssistantWorker, type AssistantReader, type QuestioningTurns } from './assistant-worker.service.js';
import {
  type HermesPort,
  HermesRefusedError,
  HermesUnreachableError,
  releaseHermesWork,
} from './hermes-client.service.js';

/** Empreintes rendues par la lecture (AS19). */
const ELEMENTS: ReadElement[] = [{ kind: 'requirement', key: 'DNF-EX-001', label: 'DNF-EX-001', fingerprint: 'abc' }];

interface StoredRequest {
  id: string;
  initiativeId: string;
  authorId: string;
  usage: OfferedAssistantUsage;
  elementIds: string[];
  question: string | null;
  mode: AssistantMode;
  initiativeSent: boolean;
  status: AssistantRequestStatus;
  createdAt: Date;
  readAt: Date | null;
  readElements: ReadElement[] | null;
  timeoutMinutes: number | null;
  hermesRunId: string | null;
  hermesUrl: string | null;
  advice: string | null;
  failureReason: AssistantFailureReason | null;
  cancellationReason: AssistantCancellationReason | null;
}

class MemoryQueue implements AssistantQueue {
  readonly requests: StoredRequest[] = [];
  settings: AssistantSettings = { ...ASSISTANT_SETTINGS_DEFAULTS };
  access: AuthorAccess = 'ok';

  add(request: Partial<StoredRequest> & { id: string }): StoredRequest {
    const stored: StoredRequest = {
      initiativeId: 'initiative',
      authorId: 'alice',
      usage: 'status_review',
      elementIds: [],
      question: null,
      mode: 'quick',
      initiativeSent: true,
      status: 'pending',
      createdAt: T0,
      readAt: null,
      readElements: null,
      timeoutMinutes: null,
      hermesRunId: null,
      hermesUrl: null,
      advice: null,
      failureReason: null,
      cancellationReason: null,
      ...request,
    };
    this.requests.push(stored);
    return stored;
  }

  get(id: string): StoredRequest {
    return this.requests.find((r) => r.id === id)!;
  }

  async running(): Promise<RunningRequest[]> {
    return this.requests
      .filter((r) => r.status === 'running')
      .map((r) => ({
        id: r.id,
        initiativeId: r.initiativeId,
        authorId: r.authorId,
        readAt: r.readAt!,
        timeoutMinutes: r.timeoutMinutes!,
        hermesRunId: r.hermesRunId!,
        hermesUrl: r.hermesUrl,
      }));
  }

  async nextPending(slots: (settings: AssistantSettings, running: number) => number) {
    const free = slots(this.settings, this.requests.filter((r) => r.status === 'running').length);
    const pending: PendingRequest[] = this.requests
      .filter((r) => r.status === 'pending')
      .slice(0, free)
      .map((r) => ({
        id: r.id,
        initiativeId: r.initiativeId,
        authorId: r.authorId,
        usage: r.usage,
        elementIds: r.elementIds,
        question: r.question,
        mode: r.mode,
        initiativeSent: r.initiativeSent,
        locale: 'fr',
        createdAt: r.createdAt,
      }));
    return { settings: { ...this.settings }, pending };
  }

  private move(id: string, from: readonly AssistantRequestStatus[], change: Partial<StoredRequest>): boolean {
    const request = this.get(id);
    if (!from.includes(request.status)) return false;
    Object.assign(request, change);
    return true;
  }

  async markRunning(
    id: string,
    run: RunStart,
  ) {
    return this.move(id, ['pending'], { status: 'running', ...run });
  }
  async answer(id: string, advice: string) {
    return this.move(id, ['running'], { status: 'answered', advice });
  }
  async fail(id: string, reason: AssistantFailureReason) {
    return this.move(id, ['pending', 'running'], { status: 'failed', failureReason: reason });
  }
  async cancel(id: string, reason: AssistantCancellationReason) {
    return this.move(id, ['pending', 'running'], { status: 'cancelled', cancellationReason: reason });
  }
  accessChecks = 0;
  async authorAccess(): Promise<AuthorAccess> {
    this.accessChecks += 1;
    return this.access;
  }
}

/** Hermes simulé : travaux, réponses et pannes réglés par chaque test. */
class FakeHermes implements HermesPort {
  reachable = true;
  readonly started: { body: HermesRunRequest; idempotencyKey: string }[] = [];
  readonly stopped: string[] = [];
  readonly deletedSessions: string[] = [];
  readonly runs = new Map<string, HermesRun>();
  /** Appelé pendant l'envoi, avant que la demande passe En cours. */
  onStart: (() => void) | undefined;

  /** Hermes refuse l'envoi (réponse 4xx). */
  refuses = false;

  /** Adresse de chaque appel, dans l'ordre (RI5). */
  readonly calls: { method: string; url: string }[] = [];

  async startRun(url: string, body: HermesRunRequest, idempotencyKey: string): Promise<string> {
    this.calls.push({ method: 'startRun', url });
    if (!this.reachable) throw new HermesUnreachableError('injoignable');
    if (this.refuses) throw new HermesRefusedError('POST /v1/runs : 400');
    this.started.push({ body, idempotencyKey });
    const runId = `run-${idempotencyKey}`;
    this.runs.set(runId, { status: 'running' });
    this.onStart?.();
    return runId;
  }
  async getRun(url: string, runId: string): Promise<HermesRun | null> {
    this.calls.push({ method: 'getRun', url });
    if (!this.reachable) throw new HermesUnreachableError('injoignable');
    return this.runs.get(runId) ?? null;
  }
  async stopRun(url: string, runId: string): Promise<void> {
    this.calls.push({ method: 'stopRun', url });
    this.stopped.push(runId);
  }
  async deleteSession(url: string, sessionId: string): Promise<void> {
    this.calls.push({ method: 'deleteSession', url });
    this.deletedSessions.push(sessionId);
  }
}

class FakeReader implements AssistantReader {
  result: ReadResult = { outcome: 'read', text: 'Données de l’initiative', references: [], elements: ELEMENTS };
  /** Lectures demandées, dans l'ordre. */
  readonly requests: ReadRequest[] = [];
  get usages(): AssistantUsage[] {
    return this.requests.map((r) => r.usage);
  }
  get reads() {
    return this.requests.length;
  }
  async read(_authorId: string, _initiativeId: string, request: ReadRequest): Promise<ReadResult> {
    this.requests.push(request);
    return this.result;
  }
}

const T0 = new Date('2026-11-27T10:00:00Z');
const minutesLater = (minutes: number) => new Date(T0.getTime() + minutes * 60_000);
const session = hermesSessionId;

let queue: MemoryQueue;
let hermes: FakeHermes;
let reader: FakeReader;
let availability: AssistantAvailability;
let worker: AssistantWorker;

/** Adresse effective de l'assistant, réglable par un administrateur (RI5). */
const OLD_URL = 'http://assistant:8642';
let assistantUrl: string | null;
/** Modèle effectif de l'assistant, réglable par un administrateur (ticket 04). */
const OLD_MODEL = 'batiai/gemma4-26b:iq4';
let assistantModel: string;
/** Avis d'orientation simulés : combien sont en cours, et les demandes En attente à chacun de leurs passages. */
let orientation: { inProgress: number; pendingAtTick: number[]; tick(): Promise<void> };
/** Tours de séance simulés : ceux En attente, ceux lancés, et ce que devient chaque lancement. */
class FakeQuestioning implements QuestioningTurns {
  inProgress = 0;
  outcome: 'started' | 'ended' | 'unreachable' = 'started';
  waiting: PendingTurn[] = [];
  readonly started: string[] = [];
  orphanChecks = 0;
  accessChecks = 0;
  add(id: string, createdAt: Date) {
    this.waiting.push({ id, kind: 'turn', initiativeId: 'initiative', authorId: id, theme: 3, locale: 'fr', history: [], createdAt });
  }
  async failOrphaned() {
    this.orphanChecks += 1;
  }
  async cancelAccessLost() {
    this.accessChecks += 1;
  }
  async pending(limit: number) {
    return this.waiting.slice(0, limit);
  }
  async start(turn: PendingTurn) {
    if (this.outcome === 'unreachable') return this.outcome;
    this.waiting = this.waiting.filter((t) => t !== turn);
    if (this.outcome === 'started') {
      this.started.push(turn.id);
      this.inProgress += 1;
    }
    return this.outcome;
  }
}
let questioning: FakeQuestioning;
const newWorker = () =>
  new AssistantWorker(
    { assistantApiKey: null },
    {
      assistantConnection: async () => (assistantUrl ? { url: assistantUrl, apiKey: 'k' } : null),
      assistantModel: async () => assistantModel,
    },
    queue,
    reader,
    hermes,
    availability,
    orientation,
    questioning,
  );
const tick =(at: Date = T0) => worker.tick(() => at);

beforeEach(() => {
  queue = new MemoryQueue();
  hermes = new FakeHermes();
  reader = new FakeReader();
  availability = new AssistantAvailability();
  assistantUrl = OLD_URL;
  assistantModel = OLD_MODEL;
  questioning = new FakeQuestioning();
  orientation = {
    inProgress: 0,
    pendingAtTick: [],
    async tick() {
      this.pendingAtTick.push(queue.requests.filter((r) => r.status === 'pending').length);
    },
  };
  worker = newWorker();
});

describe('avis d’orientation, derrière les demandes (carte « assistant qui oriente le BA », AO9)', () => {
  test('un avis en cours occupe une place : la demande attend sa fin', async () => {
    orientation.inProgress = 1;
    queue.add({ id: 'r1' });
    await tick();
    assert.equal(queue.get('r1').status, 'pending');

    orientation.inProgress = 0;
    await tick(minutesLater(1));
    assert.equal(queue.get('r1').status, 'running');
  });

  test('les avis passent après l’envoi des demandes', async () => {
    queue.add({ id: 'r1' });
    await tick();
    assert.deepEqual(orientation.pendingAtTick, [0]);
  });

  test('sans assistant installé, aucun avis (AO4)', async () => {
    assistantUrl = null;
    await tick();
    assert.deepEqual(orientation.pendingAtTick, []);
  });
});

describe('tours de séance, dans la même file que les demandes (AO40)', () => {
  test('premier arrivé, premier servi, demandes et tours confondus', async () => {
    questioning.add('t1', minutesLater(-2));
    queue.add({ id: 'r1', createdAt: minutesLater(-1) });
    await tick();
    assert.deepEqual(questioning.started, ['t1']);
    assert.equal(queue.get('r1').status, 'pending');

    questioning.inProgress = 0;
    questioning.add('t2', T0);
    await tick(minutesLater(1));
    assert.equal(queue.get('r1').status, 'running');
    assert.deepEqual(questioning.started, ['t1']);
  });

  test('le parallélisme compte les demandes et les tours', async () => {
    queue.settings = { ...queue.settings, concurrency: 2 };
    queue.add({ id: 'r1', createdAt: minutesLater(-3) });
    questioning.add('t1', minutesLater(-2));
    queue.add({ id: 'r2', authorId: 'bruno', createdAt: minutesLater(-1) });
    await tick();
    assert.equal(queue.get('r1').status, 'running');
    assert.deepEqual(questioning.started, ['t1']);
    assert.equal(queue.get('r2').status, 'pending');
  });

  test('Hermes injoignable n’arrête pas un tour, Ollama injoignable n’arrête pas une demande', async () => {
    queue.settings = { ...queue.settings, concurrency: 2 };
    hermes.reachable = false;
    queue.add({ id: 'r1', createdAt: minutesLater(-2) });
    questioning.add('t1', minutesLater(-1));
    await tick();
    assert.deepEqual(questioning.started, ['t1']);
    assert.equal(queue.get('r1').status, 'pending');

    hermes.reachable = true;
    questioning.inProgress = 0;
    questioning.outcome = 'unreachable';
    questioning.add('t2', minutesLater(-3));
    await tick(minutesLater(1));
    assert.equal(queue.get('r1').status, 'running');
    assert.deepEqual(questioning.waiting.map((t) => t.id), ['t2']);
  });

  test('chaque passage termine les tours laissés par un arrêt d’ACTA, et annule ceux dont l’auteur a perdu ses droits', async () => {
    await tick();
    assert.equal(questioning.orphanChecks, 1);
    assert.equal(questioning.accessChecks, 1);
  });
});

describe('changement de modèle de l’assistant (ticket 04, RI5)', () => {
  test('chaque demande part avec le modèle effectif ; une demande En cours garde le sien, sans nouvel envoi', async () => {
    queue.settings = { ...queue.settings, concurrency: 2 };
    queue.add({ id: 'r1', mode: 'thorough' });
    await tick();
    assert.equal(hermes.started[0]!.body.model, OLD_MODEL);

    assistantModel = 'qwen3:30b';
    queue.add({ id: 'r2', authorId: 'bruno' });
    await tick(minutesLater(1));

    assert.deepEqual(
      hermes.started.map((s) => [s.idempotencyKey, s.body.model]),
      [
        ['r1', OLD_MODEL],
        ['r2', 'qwen3:30b'],
      ],
    );
    assert.equal(queue.get('r1').status, 'running');
  });

  test('sans modèle dans le fichier ni l’Administration, Hermes garde celui de sa configuration', async () => {
    assistantModel = '';
    queue.add({ id: 'r1' });
    await tick();
    assert.equal('model' in hermes.started[0]!.body, false);
  });
});

describe('changement d’adresse de l’assistant (RI5)', () => {
  test('une demande En cours se termine à l’ancienne adresse, la suivante part à la nouvelle', async () => {
    queue.add({ id: 'r1', mode: 'thorough' });
    await tick();
    assert.equal(queue.get('r1').status, 'running');

    assistantUrl = 'https://hermes.exemple.org';
    queue.add({ id: 'r2', authorId: 'bruno' });
    hermes.runs.set('run-r1', { status: 'completed', output: 'Avis prêt' });
    hermes.calls.length = 0;
    await tick(minutesLater(5));

    assert.equal(queue.get('r1').status, 'answered');
    assert.equal(queue.get('r2').status, 'running');
    assert.deepEqual(hermes.calls, [
      { method: 'getRun', url: OLD_URL },
      { method: 'deleteSession', url: OLD_URL },
      { method: 'startRun', url: 'https://hermes.exemple.org' },
    ]);
  });

  test('sans adresse effective, aucune demande ne part et elle reste En attente', async () => {
    assistantUrl = null;
    queue.add({ id: 'r1' });

    await tick();

    assert.equal(queue.get('r1').status, 'pending');
    assert.equal(hermes.calls.length, 0);
  });
});

describe('reprise au redémarrage de l’API (AS39)', () => {
  test('une demande En cours est suivie d’après son identifiant de travail, sans être renvoyée', async () => {
    queue.add({ id: 'r1', status: 'running', readAt: T0, timeoutMinutes: 20, hermesRunId: 'run-r1' });
    hermes.runs.set('run-r1', { status: 'completed', output: 'Avis prêt' });

    await tick(minutesLater(5));

    assert.equal(hermes.started.length, 0);
    assert.equal(queue.get('r1').status, 'answered');
    assert.equal(queue.get('r1').advice, 'Avis prêt');
    assert.deepEqual(hermes.deletedSessions, [session('r1')]);
  });
});

describe('passage En cours et envoi (AS37)', () => {
  test('la demande part avec sa clé d’idempotence et le délai de son mode', async () => {
    queue.add({ id: 'r1', mode: 'thorough' });

    await tick();

    assert.equal(hermes.started.length, 1);
    assert.equal(hermes.started[0]!.idempotencyKey, 'r1');
    const request = queue.get('r1');
    assert.equal(request.status, 'running');
    assert.equal(request.hermesRunId, 'run-r1');
    assert.equal(request.timeoutMinutes, 60);
    assert.deepEqual(request.readAt, T0);
  });

  test('Prochaines étapes : les données de l’usage sont lues et son instruction envoyée (AS14, AS29)', async () => {
    queue.add({ id: 'r1', usage: 'next_steps' });

    await tick();

    assert.deepEqual(reader.usages, ['next_steps']);
    // Empreintes des éléments transmis, notées avec la date de lecture (AS19).
    assert.deepEqual(queue.get('r1').readElements, ELEMENTS);
    const { body } = hermes.started[0]!;
    assert.ok(body.input.startsWith('<donnees>\nDonnées de l’initiative\n</donnees>'));
    assert.ok(body.input.includes('Proposez les trois prochaines étapes'));
    assert.equal(queue.get('r1').status, 'running');
  });
});

describe('question libre (AS11)', () => {
  test('aucune donnée lue ni transmise : la question part seule, droits vérifiés', async () => {
    queue.add({ id: 'r1', usage: 'free_question', question: 'Qu’est-ce qu’une matrice RACI ?', initiativeSent: false });
    // Données trop volumineuses pour un autre usage : sans effet, rien n'est lu.
    queue.settings.maxDataTokens = 0;

    await tick();

    assert.equal(reader.reads, 0);
    assert.equal(queue.accessChecks, 1);
    const { body } = hermes.started[0]!;
    assert.ok(body.input.startsWith('<question>Qu’est-ce qu’une matrice RACI ?</question>'));
    assert.ok(!body.input.includes('<donnees>'));
    assert.ok(body.instructions.includes('Aucune donnée de l’initiative du BA ne vous est transmise'));
    assert.equal(queue.get('r1').status, 'running');
    // Jamais de signal de changement sur son avis (AS11).
    assert.equal(queue.get('r1').readElements, null);
  });

  test('perte d’accès au passage En cours : Annulée, rien n’est envoyé (AS8)', async () => {
    queue.add({ id: 'r1', usage: 'free_question', question: 'Une question', initiativeSent: false });
    queue.access = 'accessLost';

    await tick();

    assert.equal(queue.get('r1').status, 'cancelled');
    assert.equal(queue.get('r1').cancellationReason, 'accessLost');
    assert.equal(hermes.started.length, 0);
  });
});

describe('question libre avec données jointes (AS42)', () => {
  test('pages jointes seules : elles sont lues, puis la question suit les données', async () => {
    queue.add({ id: 'r1', usage: 'free_question', question: 'Cette page est-elle claire ?', elementIds: ['p1'], initiativeSent: false });
    reader.result = { outcome: 'read', text: 'Contenu de la page', references: ['DNF-PA-001'], elements: ELEMENTS };

    await tick();

    assert.deepEqual(reader.requests, [{ usage: 'free_question', elementIds: ['p1'], initiativeSent: false }]);
    const { body } = hermes.started[0]!;
    assert.ok(body.input.startsWith('<donnees>\nContenu de la page\n</donnees>\n\n<question>Cette page est-elle claire ?</question>'));
    assert.ok(body.instructions.includes('Seule la page choisie vous est transmise'));
    // Signal de changement sur ce qui a été transmis (AS19).
    assert.deepEqual(queue.get('r1').readElements, ELEMENTS);
  });

  test('initiative jointe : instructions générales avec les faits calculés', async () => {
    queue.add({ id: 'r1', usage: 'free_question', question: 'Quels risques ?', initiativeSent: true });

    await tick();

    assert.deepEqual(reader.requests, [{ usage: 'free_question', elementIds: [], initiativeSent: true }]);
    assert.ok(hermes.started[0]!.body.instructions.includes('Les faits calculés placés en tête des données'));
  });

  test('page jointe supprimée avant la lecture : Échouée, « l’élément choisi n’existe plus » (AS17)', async () => {
    queue.add({ id: 'r1', usage: 'free_question', question: 'Q ?', elementIds: ['p1'], initiativeSent: false });
    reader.result = { outcome: 'elementGone' };

    await tick();

    assert.equal(queue.get('r1').status, 'failed');
    assert.equal(queue.get('r1').failureReason, 'elementGone');
    assert.equal(hermes.started.length, 0);
  });

  test('au-delà du plafond : Échouée, « données trop volumineuses » (AS20)', async () => {
    queue.add({ id: 'r1', usage: 'free_question', question: 'Q ?', initiativeSent: true });
    queue.settings.maxDataTokens = 1;

    await tick();

    assert.equal(queue.get('r1').failureReason, 'dataTooLarge');
  });
});

describe('usages sur une page (AS14, AS17, AS29)', () => {
  test('traçabilité sur deux pages : les pages choisies sont lues et nommées dans l’instruction', async () => {
    queue.add({ id: 'r1', usage: 'check_traceability', elementIds: ['p-origine', 'p-seconde'], mode: 'thorough' });
    reader.result = { outcome: 'read', text: 'Données et pages', references: ['DNF-PA-003', 'DNF-PA-005'], elements: ELEMENTS };

    await tick();

    assert.deepEqual(reader.requests, [{ usage: 'check_traceability', elementIds: ['p-origine', 'p-seconde'], initiativeSent: true }]);
    const { body } = hermes.started[0]!;
    assert.ok(body.input.startsWith('<donnees>\nDonnées et pages\n</donnees>'));
    assert.ok(body.input.includes('Confrontez les pages DNF-PA-003 et DNF-PA-005'));
    assert.equal(queue.get('r1').status, 'running');
  });

  test('Relire une page sans l’initiative : le choix est lu, instructions adaptées (AS41)', async () => {
    queue.add({ id: 'r1', usage: 'review_page', elementIds: ['p-origine'], initiativeSent: false });
    reader.result = { outcome: 'read', text: 'Page seule', references: ['DNF-PA-003'], elements: ELEMENTS };

    await tick();

    assert.deepEqual(reader.requests, [{ usage: 'review_page', elementIds: ['p-origine'], initiativeSent: false }]);
    const { body } = hermes.started[0]!;
    assert.ok(body.instructions.includes('Seule la page choisie vous est transmise'));
    assert.ok(body.input.includes('Relisez la page DNF-PA-003. Relevez les contradictions dans la page'));
  });

  test('page choisie supprimée avant le passage En cours : Échouée « l’élément choisi n’existe plus », rien n’est envoyé', async () => {
    queue.add({ id: 'r1', usage: 'review_page', elementIds: ['p-supprimee'] });
    reader.result = { outcome: 'elementGone' };

    await tick();

    assert.equal(queue.get('r1').status, 'failed');
    assert.equal(queue.get('r1').failureReason, 'elementGone');
    assert.equal(hermes.started.length, 0);
    assert.deepEqual(hermes.deletedSessions, [session('r1')]);
  });
});

describe('Préparer un atelier (AS14, AS17, AS29)', () => {
  test('l’action choisie est lue et nommée dans l’instruction', async () => {
    queue.add({ id: 'r1', usage: 'prepare_workshop', elementIds: ['a-atelier'] });
    reader.result = { outcome: 'read', text: 'Données et action', references: ['DNF-AC-007'], elements: ELEMENTS };

    await tick();

    assert.deepEqual(reader.requests, [{ usage: 'prepare_workshop', elementIds: ['a-atelier'], initiativeSent: true }]);
    const { body } = hermes.started[0]!;
    assert.ok(body.input.startsWith('<donnees>\nDonnées et action\n</donnees>'));
    assert.ok(body.input.includes('Aidez le BA à préparer l’action DNF-AC-007, d’après sa description'));
    assert.equal(queue.get('r1').status, 'running');
  });

  test('action supprimée avant le passage En cours : Échouée « l’élément choisi n’existe plus », rien n’est envoyé', async () => {
    queue.add({ id: 'r1', usage: 'prepare_workshop', elementIds: ['a-supprimee'] });
    reader.result = { outcome: 'elementGone' };

    await tick();

    assert.equal(queue.get('r1').status, 'failed');
    assert.equal(queue.get('r1').failureReason, 'elementGone');
    assert.equal(hermes.started.length, 0);
  });
});

describe('Brouillon Gherkin (AS14, AS17, AS29)', () => {
  test('les exigences choisies sont lues et nommées dans l’instruction, avec la langue du brouillon', async () => {
    queue.add({ id: 'r1', usage: 'draft_gherkin', elementIds: ['e-origine', 'e-autre'], mode: 'thorough' });
    reader.result = { outcome: 'read', text: 'Données et exigences', references: ['DNF-EX-004', 'DNF-EX-005'], language: 'en', elements: ELEMENTS };

    await tick();

    assert.deepEqual(reader.requests, [{ usage: 'draft_gherkin', elementIds: ['e-origine', 'e-autre'], initiativeSent: true }]);
    const { body } = hermes.started[0]!;
    assert.ok(body.input.startsWith('<donnees>\nDonnées et exigences\n</donnees>'));
    assert.ok(body.input.includes('Rédigez un brouillon de scénarios Gherkin pour DNF-EX-004 et DNF-EX-005, en anglais'));
    assert.equal(queue.get('r1').status, 'running');
  });

  test('exigence supprimée : Échouée « l’élément choisi n’existe plus », rien n’est envoyé', async () => {
    queue.add({ id: 'r1', usage: 'draft_gherkin', elementIds: ['e-supprimee'] });
    reader.result = { outcome: 'elementGone' };

    await tick();

    assert.equal(queue.get('r1').failureReason, 'elementGone');
    assert.equal(hermes.started.length, 0);
  });

  test('exigence qui n’est plus de solution fonctionnelle : Échouée « l’élément choisi ne convient plus à cet usage »', async () => {
    queue.add({ id: 'r1', usage: 'draft_gherkin', elementIds: ['e-devenue-metier'] });
    reader.result = { outcome: 'elementUnsuitable' };

    await tick();

    assert.equal(queue.get('r1').status, 'failed');
    assert.equal(queue.get('r1').failureReason, 'elementUnsuitable');
    assert.equal(hermes.started.length, 0);
  });
});

describe('Hermes injoignable avant l’envoi (AS38)', () => {
  test('la demande reste En attente et l’indisponibilité est signalée, puis elle part à son retour', async () => {
    queue.add({ id: 'r1' });
    hermes.reachable = false;

    await tick();

    assert.equal(queue.get('r1').status, 'pending');
    assert.equal(availability.isUnreachable, true);

    hermes.reachable = true;
    await tick(minutesLater(1));

    assert.equal(queue.get('r1').status, 'running');
    assert.equal(availability.isUnreachable, false);
    assert.equal(hermes.started.length, 1);
  });

  test('Hermes muet pendant le suivi : la demande reste En cours et l’indisponibilité est signalée', async () => {
    queue.add({ id: 'r1', status: 'running', readAt: T0, timeoutMinutes: 20, hermesRunId: 'run-r1' });
    hermes.reachable = false;

    await tick(minutesLater(5));

    assert.equal(queue.get('r1').status, 'running');
    assert.equal(availability.isUnreachable, true);
  });
});

describe('Hermes refuse l’envoi (décision de la responsable du 27.11.2026)', () => {
  test('Échouée « l’assistant n’a pas pu répondre », sans nouvel envoi ni blocage de la file', async () => {
    queue.add({ id: 'r1' });
    queue.add({ id: 'r2' });
    hermes.refuses = true;

    await tick();

    assert.equal(queue.get('r1').status, 'failed');
    assert.equal(queue.get('r1').failureReason, 'noAnswer');
    assert.deepEqual(hermes.deletedSessions, [session('r1')]);
    assert.equal(availability.isUnreachable, false);

    hermes.refuses = false;
    await tick(minutesLater(1));

    assert.equal(queue.get('r1').status, 'failed');
    assert.equal(queue.get('r2').status, 'running');
  });
});

describe('échecs après l’envoi (AS7, AS37, AS38)', () => {
  const running = () => queue.add({ id: 'r1', status: 'running', readAt: T0, timeoutMinutes: 20, hermesRunId: 'run-r1' });

  for (const [label, run, reason] of [
    ['travail interrompu', { status: 'interrupted' }, 'unavailable'],
    ['travail inconnu', { status: 'unknown' }, 'unavailable'],
    ['travail introuvable', null, 'unavailable'],
    ['réponse vide', { status: 'completed', output: '  ' }, 'noAnswer'],
    ['réponse en erreur', { status: 'failed', error: 'model error' }, 'noAnswer'],
  ] as const) {
    test(`${label} : Échouée « ${reason} », session supprimée`, async () => {
      running();
      if (run) hermes.runs.set('run-r1', run);

      await tick(minutesLater(5));

      assert.equal(queue.get('r1').status, 'failed');
      assert.equal(queue.get('r1').failureReason, reason);
      assert.equal(queue.get('r1').advice, null);
      assert.deepEqual(hermes.deletedSessions, [session('r1')]);
    });
  }

  test('pas de nouvelle tentative automatique après un échec', async () => {
    running();
    hermes.runs.set('run-r1', { status: 'interrupted' });

    await tick(minutesLater(5));
    await tick(minutesLater(6));

    assert.equal(queue.get('r1').status, 'failed');
    assert.equal(hermes.started.length, 0);
  });
});

describe('délai maximal (AS5)', () => {
  test('le délai noté au passage En cours s’applique, même modifié ensuite', async () => {
    queue.add({ id: 'r1' });
    await tick();
    queue.settings = { ...queue.settings, quickTimeoutMinutes: 5 };

    await tick(minutesLater(10));
    assert.equal(queue.get('r1').status, 'running');

    await tick(minutesLater(21));
    assert.equal(queue.get('r1').status, 'failed');
    assert.equal(queue.get('r1').failureReason, 'timeout');
    assert.deepEqual(hermes.stopped, ['run-r1']);
    assert.deepEqual(hermes.deletedSessions, [session('r1')]);
  });

  test('le nouveau délai vaut pour la demande qui passe En cours ensuite', async () => {
    queue.settings = { ...queue.settings, quickTimeoutMinutes: 5 };
    queue.add({ id: 'r1' });

    await tick();

    assert.equal(queue.get('r1').timeoutMinutes, 5);
  });
});

describe('droits revérifiés (AS8)', () => {
  for (const access of ['accessLost', 'accountDeactivated'] as const) {
    test(`au passage En cours (${access}) : Annulée, rien n’est envoyé`, async () => {
      queue.add({ id: 'r1' });
      reader.result = { outcome: access };

      await tick();

      assert.equal(queue.get('r1').status, 'cancelled');
      assert.equal(queue.get('r1').cancellationReason, access);
      assert.equal(hermes.started.length, 0);
    });

    test(`avant d’enregistrer l’avis (${access}) : Annulée, avis jeté, session supprimée`, async () => {
      queue.add({ id: 'r1', status: 'running', readAt: T0, timeoutMinutes: 20, hermesRunId: 'run-r1' });
      hermes.runs.set('run-r1', { status: 'completed', output: 'Avis prêt' });
      queue.access = access;

      await tick(minutesLater(5));

      assert.equal(queue.get('r1').status, 'cancelled');
      assert.equal(queue.get('r1').cancellationReason, access);
      assert.equal(queue.get('r1').advice, null);
      assert.deepEqual(hermes.deletedSessions, [session('r1')]);
    });
  }
});

describe('annulation par l’auteur (AS6)', () => {
  test('annulée pendant l’envoi : le travail parti s’arrête et la session est supprimée', async () => {
    queue.add({ id: 'r1' });
    hermes.onStart = () => void queue.cancel('r1', 'byAuthor');

    await tick();

    assert.equal(queue.get('r1').status, 'cancelled');
    assert.deepEqual(hermes.stopped, ['run-r1']);
    assert.deepEqual(hermes.deletedSessions, [session('r1')]);
  });

  test('annulée pendant le travail : aucun avis gardé quand Hermes répond ensuite', async () => {
    queue.add({ id: 'r1' });
    await tick();
    await queue.cancel('r1', 'byAuthor');
    hermes.runs.set('run-r1', { status: 'completed', output: 'Avis partiel' });

    await tick(minutesLater(5));

    assert.equal(queue.get('r1').status, 'cancelled');
    assert.equal(queue.get('r1').advice, null);
  });

  test('l’annulation arrête le travail chez Hermes et supprime la session', async () => {
    await releaseHermesWork(hermes, OLD_URL, 'r1', 'run-r1');

    assert.deepEqual(hermes.stopped, ['run-r1']);
    assert.ok(hermes.calls.every((c) => c.url === OLD_URL));
    assert.deepEqual(hermes.deletedSessions, [session('r1')]);
  });
});
