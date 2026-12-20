// Passage de nuit et avis d'orientation (AO5 à AO17) avec un Ollama simulé et une
// file en mémoire, qui suit les mêmes règles que la base.
import 'reflect-metadata';
import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import { type OrientationFailureReason, type ProposalReading, type ReadElement } from '@app/shared';
import { type ChatRequest, type OllamaPort, OllamaRefusedError, OllamaUnreachableError } from './ollama-client.service.js';
import type { NewOrientationAdvice, OrientationJob, OrientationQueue } from './orientation-queue.service.js';
import type { OrientationReading } from './orientation-reading.service.js';
import { type OrientationReader, OrientationWorker } from './orientation-worker.service.js';

const READING: ProposalReading = { taskIds: ['3.1', '6.1'], techniqueIds: [], suggestedActions: [], stakeholders: [], needs: [], requirements: [] };
const ELEMENTS: ReadElement[] = [{ kind: 'initiative', key: 'initiative', label: 'DNF', fingerprint: 'abc' }];
const ANSWER = JSON.stringify({
  situation: 'Les besoins sont posés.',
  theme: { number: 4, reason: 'L’état actuel manque.' },
  to_do: [{ babok_task: '6.1', text: 'Décrivez l’état actuel.' }],
  proposals: [],
});

interface StoredJob extends OrientationJob {
  status: 'pending' | 'running' | 'succeeded' | 'failed';
  reason?: OrientationFailureReason;
}

class MemoryQueue implements OrientationQueue {
  night: string | null = null;
  readonly jobs: StoredJob[] = [];
  readonly advice = new Map<string, NewOrientationAdvice>();
  concurrency = 1;
  requests = { pending: 0, running: 0 };
  timeoutMinutes = 20;

  async lastNight() {
    return this.night;
  }
  async startNight(night: string, initiativeIds: readonly string[]) {
    this.night = night;
    for (const initiativeId of initiativeIds) {
      const waiting = this.jobs.some((j) => j.initiativeId === initiativeId && (j.status === 'pending' || j.status === 'running'));
      if (!waiting) this.jobs.push({ id: `${night}:${initiativeId}`, initiativeId, status: 'pending' });
    }
  }
  async next(adviceInProgress: number) {
    const job = this.jobs.find((j) => j.status === 'pending');
    if (!job || this.requests.pending > 0 || this.requests.running + adviceInProgress >= this.concurrency) return null;
    return { job: { id: job.id, initiativeId: job.initiativeId }, timeoutMinutes: this.timeoutMinutes };
  }
  async markRunning(jobId: string) {
    this.job(jobId).status = 'running';
  }
  async succeed(job: OrientationJob, advice: NewOrientationAdvice) {
    this.job(job.id).status = 'succeeded';
    this.advice.set(job.initiativeId, advice);
  }
  async fail(jobId: string, reason: OrientationFailureReason) {
    Object.assign(this.job(jobId), { status: 'failed', reason });
  }
  async drop(jobId: string) {
    this.jobs.splice(this.jobs.indexOf(this.job(jobId)), 1);
  }
  async failAbandoned(followed: readonly string[]) {
    for (const job of this.jobs) if (job.status === 'running' && !followed.includes(job.id)) await this.fail(job.id, 'unavailable');
  }
  private job(id: string): StoredJob {
    return this.jobs.find((j) => j.id === id)!;
  }
  /** « initiative : statut (raison) », dans l'ordre de la file. */
  get states() {
    return this.jobs.map((j) => `${j.initiativeId} : ${j.status}${j.reason ? ` (${j.reason})` : ''}`);
  }
}

class FakeReader implements OrientationReader {
  changed: string[] = ['A'];
  readonly gone = new Set<string>();
  readonly broken = new Set<string>();
  readonly reads: string[] = [];
  locale: 'fr' | 'en' = 'fr';
  async changedInitiatives() {
    return this.changed;
  }
  async read(initiativeId: string): Promise<OrientationReading | null> {
    this.reads.push(initiativeId);
    if (this.broken.has(initiativeId)) throw new Error('lecture impossible');
    if (this.gone.has(initiativeId)) return null;
    return { locale: this.locale, text: `Données de ${initiativeId}`, reading: READING, elements: ELEMENTS };
  }
}

/** Ollama simulé : chaque appel attend que le test y réponde, ou que son délai passe. */
class FakeOllama implements OllamaPort {
  reachable = true;
  refuses = false;
  readonly calls: { url: string; request: ChatRequest; answer: (text: string) => void; cut: () => void }[] = [];
  async contextLength() {
    if (!this.reachable) throw new OllamaUnreachableError('injoignable');
    if (this.refuses) throw new OllamaRefusedError('/api/show : 404');
    return 131_072;
  }
  chat(url: string, request: ChatRequest) {
    return new Promise<string>((resolve, reject) => {
      const cut = () => reject(new OllamaUnreachableError('coupé'));
      request.signal.addEventListener('abort', cut);
      this.calls.push({ url, request, answer: resolve, cut });
    });
  }
}

/** Heure du serveur, le jour `day` de décembre 2026. */
const at = (time: string, day = 20) => new Date(`2026-12-${day}T${time}:00`);

let queue: MemoryQueue;
let reader: FakeReader;
let ollama: FakeOllama;
let model: string;
let worker: OrientationWorker;
const newWorker = (ollamaUrl: string | null = 'http://ollama:11434') =>
  new OrientationWorker({ ollamaUrl, nightlyTime: '02:00' }, { assistantModel: async () => model }, queue, reader, ollama);
const tick = (time: string, day?: number) => worker.tick(() => at(time, day));
/** Laisse l'avis en cours recevoir sa réponse et s'enregistrer. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 5));
const answer = async (text = ANSWER) => {
  ollama.calls.at(-1)!.answer(text);
  await settle();
};

beforeEach(() => {
  queue = new MemoryQueue();
  reader = new FakeReader();
  ollama = new FakeOllama();
  model = 'batiai/gemma4-26b:iq4';
  worker = newWorker();
});

describe('passage de nuit (AO7)', () => {
  test('à l’heure fixée, une initiative changée reçoit un avis, gardé avec sa date de lecture', async () => {
    await tick('01:59');
    assert.equal(ollama.calls.length, 0);

    await tick('02:00');
    await answer();

    const advice = queue.advice.get('A')!;
    assert.equal(advice.content.situation, 'Les besoins sont posés.');
    assert.equal(advice.content.theme, 4);
    assert.deepEqual(advice.readAt, at('02:00'));
    assert.deepEqual(advice.elements, ELEMENTS);
    assert.equal(advice.locale, 'fr');
    assert.ok(advice.guideVersion);
    assert.deepEqual(queue.states, ['A : succeeded']);
  });

  test('un avis par nuit au plus ; une initiative inchangée n’est pas reprise la nuit suivante', async () => {
    await tick('02:00');
    await answer();
    await tick('09:00');
    assert.equal(ollama.calls.length, 1);

    reader.changed = [];
    await tick('02:00', 21);
    assert.equal(queue.night, '2026-12-21');
    assert.equal(ollama.calls.length, 1);
  });

  test('un nouvel avis remplace le précédent', async () => {
    await tick('02:00');
    await answer();
    await tick('02:00', 21);
    await answer(ANSWER.replace('Les besoins sont posés.', 'Les exigences avancent.'));
    assert.equal(queue.advice.get('A')!.content.situation, 'Les exigences avancent.');
  });

  test('archivée ou supprimée entre la mise en file et son tour : aucun avis, la suivante passe', async () => {
    reader.changed = ['A', 'B'];
    reader.gone.add('A');
    await tick('02:00');
    assert.deepEqual(queue.states, ['B : running']);
  });

  test('sans adresse d’Ollama, aucun passage (AO4)', async () => {
    worker = newWorker(null);
    await tick('02:00');
    assert.equal(queue.night, null);
    assert.equal(ollama.calls.length, 0);
  });
});

describe('ordre de passage (AO9)', () => {
  test('les demandes des BA passent avant les avis en attente', async () => {
    queue.requests = { pending: 1, running: 0 };
    await tick('02:00');
    assert.deepEqual(queue.states, ['A : pending']);

    queue.requests = { pending: 0, running: 1 };
    await tick('02:01');
    assert.deepEqual(queue.states, ['A : pending']);

    queue.requests = { pending: 0, running: 0 };
    await tick('09:30');
    assert.deepEqual(queue.states, ['A : running']);
  });

  test('un avis à la fois par défaut ; l’avis en cours occupe une place', async () => {
    reader.changed = ['A', 'B'];
    await tick('02:00');
    assert.equal(worker.inProgress, 1);
    await tick('02:01');
    assert.deepEqual(queue.states, ['A : running', 'B : pending']);

    await answer();
    assert.equal(worker.inProgress, 0);
    await tick('02:20');
    assert.deepEqual(queue.states, ['A : succeeded', 'B : running']);
  });

  test('autant d’avis que le parallélisme le permet', async () => {
    queue.concurrency = 2;
    reader.changed = ['A', 'B', 'C'];
    await tick('02:00');
    assert.deepEqual(queue.states, ['A : running', 'B : running', 'C : pending']);
  });
});

describe('appel du modèle (AO1 à AO3, AO13, AO14)', () => {
  test('le modèle effectif, son contexte, le guide, les données et la langue du propriétaire', async () => {
    reader.locale = 'en';
    await tick('02:00');
    const { url, request } = ollama.calls[0]!;
    assert.equal(url, 'http://ollama:11434');
    assert.equal(request.model, 'batiai/gemma4-26b:iq4');
    assert.equal(request.contextLength, 131_072);
    assert.match(request.messages[0]!.content, /Les huit thèmes du Parcours/);
    assert.match(request.messages[1]!.content, /Données de A/);
    assert.match(request.messages[1]!.content, /anglais/);
  });
});

describe('échecs, l’avis précédent gardé (AO5, AO6, AO15, AO16)', () => {
  beforeEach(async () => {
    await tick('02:00');
    await answer();
    queue.jobs.length = 0;
  });
  const keepsPrevious = () => assert.equal(queue.advice.get('A')!.content.situation, 'Les besoins sont posés.');

  test('réponse inexploitable : l’assistant n’a pas pu répondre', async () => {
    await tick('02:00', 21);
    await answer('{"situation": "Coupée');
    assert.deepEqual(queue.states, ['A : failed (noAnswer)']);
    keepsPrevious();
  });

  test('coupure pendant la réponse : assistant indisponible, sans nouvelle tentative le même jour', async () => {
    await tick('02:00', 21);
    ollama.calls.at(-1)!.cut();
    await settle();
    await tick('03:00', 21);
    assert.deepEqual(queue.states, ['A : failed (unavailable)']);
    keepsPrevious();
  });

  test('délai maximal : l’appel s’arrête, délai dépassé', async () => {
    queue.timeoutMinutes = 1 / 60_000;
    await tick('02:00', 21);
    await new Promise((resolve) => setTimeout(resolve, 60));
    assert.deepEqual(queue.states, ['A : failed (timeout)']);
    assert.equal(worker.inProgress, 0);
    keepsPrevious();
  });

  test('modèle refusé par Ollama : l’assistant n’a pas pu répondre', async () => {
    ollama.refuses = true;
    await tick('02:00', 21);
    assert.deepEqual(queue.states, ['A : failed (noAnswer)']);
    keepsPrevious();
  });

  test('Ollama injoignable avant l’envoi : l’avis attend dans la file', async () => {
    ollama.reachable = false;
    await tick('02:00', 21);
    assert.deepEqual(queue.states, ['A : pending']);

    ollama.reachable = true;
    await tick('02:30', 21);
    assert.deepEqual(queue.states, ['A : running']);
  });

  test('une initiative illisible ne bloque pas les suivantes', async () => {
    reader.changed = ['A', 'B'];
    reader.broken.add('A');
    await tick('02:00', 21);
    assert.deepEqual(queue.states, ['A : failed (unavailable)', 'B : running']);
  });

  test('ACTA redémarre pendant un avis : assistant indisponible, la file reprend', async () => {
    reader.changed = ['A', 'B'];
    await tick('02:00', 21);
    worker = newWorker();
    await tick('02:05', 21);
    assert.deepEqual(queue.states, ['A : failed (unavailable)', 'B : running']);
  });
});
