// Passage de nuit et avis d'orientation (AO5 à AO17) avec un Ollama simulé et une
// file en mémoire, qui suit les mêmes règles que la base.
import 'reflect-metadata';
import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import { type OrientationAttemptPolicy, type OrientationFailureReason, type ProposalReading, type ReadElement, type RejectedProposal } from '@app/shared';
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
  /** Mise en file, ou relance prévue (AO10) : ordre de la file. */
  due: Date;
}

/** Le travail tel que la file le rend, sans son état. */
const toJob = ({ id, initiativeId, failedAttempts, policy }: StoredJob): OrientationJob => ({ id, initiativeId, failedAttempts, policy });

class MemoryQueue implements OrientationQueue {
  night: string | null = null;
  readonly nights: string[] = [];
  readonly jobs: StoredJob[] = [];
  readonly advice = new Map<string, NewOrientationAdvice>();
  concurrency = 1;
  requests = { pending: 0, running: 0 };
  timeoutMinutes = 20;
  maxDataTokens = 16_000;

  async lastNight() {
    return this.night;
  }
  async startNight(night: string, initiativeIds: readonly string[], policy: OrientationAttemptPolicy) {
    this.night = night;
    this.nights.push(night);
    for (const [index, initiativeId] of initiativeIds.entries()) {
      const waiting = this.jobs.some((j) => j.initiativeId === initiativeId && (j.status === 'pending' || j.status === 'running'));
      const due = new Date(new Date(`${night}T00:00:00`).getTime() + index);
      if (!waiting) this.jobs.push({ id: `${night}:${initiativeId}`, initiativeId, status: 'pending', failedAttempts: 0, policy, due });
    }
  }
  async next(adviceInProgress: number, now: Date) {
    const [job] = this.jobs.filter((j) => j.status === 'pending' && j.due <= now).sort((a, b) => a.due.getTime() - b.due.getTime());
    if (!job || this.requests.pending > 0 || this.requests.running + adviceInProgress >= this.concurrency) return null;
    return { job: toJob(job), limits: { timeoutMinutes: this.timeoutMinutes, maxDataTokens: this.maxDataTokens } };
  }
  async markRunning(jobId: string) {
    this.job(jobId).status = 'running';
  }
  async succeed(job: OrientationJob, advice: NewOrientationAdvice) {
    this.job(job.id).status = 'succeeded';
    this.advice.set(job.initiativeId, advice);
  }
  async fail(jobId: string, reason: OrientationFailureReason, retryAt: Date | null) {
    const job = this.job(jobId);
    job.failedAttempts += 1;
    if (retryAt) Object.assign(job, { status: 'pending', due: retryAt, reason: undefined });
    else Object.assign(job, { status: 'failed', reason });
  }
  async drop(jobId: string) {
    this.jobs.splice(this.jobs.indexOf(this.job(jobId)), 1);
  }
  async abandoned(followed: readonly string[]) {
    return this.jobs.filter((j) => j.status === 'running' && !followed.includes(j.id)).map(toJob);
  }
  private job(id: string): StoredJob {
    return this.jobs.find((j) => j.id === id)!;
  }
  /** « initiative : statut (raison) », dans l'ordre de la file ; « , relance à HH:MM » si une relance est prévue. */
  get states() {
    return this.jobs.map((j) => {
      const retry = j.status === 'pending' && j.failedAttempts > 0 ? `, relance à ${j.due.toTimeString().slice(0, 5)}` : '';
      return `${j.initiativeId} : ${j.status}${j.reason ? ` (${j.reason})` : ''}${retry}`;
    });
  }
}

class FakeReader implements OrientationReader {
  changed: string[] = ['A'];
  readonly gone = new Set<string>();
  readonly broken = new Set<string>();
  readonly reads: string[] = [];
  locale: 'fr' | 'en' = 'fr';
  rejected: RejectedProposal[] = [];
  async changedInitiatives() {
    return this.changed;
  }
  async read(initiativeId: string): Promise<OrientationReading | null> {
    this.reads.push(initiativeId);
    if (this.broken.has(initiativeId)) throw new Error('lecture impossible');
    if (this.gone.has(initiativeId)) return null;
    return { locale: this.locale, text: `Données de ${initiativeId}`, reading: READING, elements: ELEMENTS, rejected: this.rejected };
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
/** Réglages du passage de nuit en vigueur (AO53) ; un test les change comme le ferait un administrateur. */
let nightly: { time: string; policy: OrientationAttemptPolicy };
const newWorker = (ollamaUrl: string | null = 'http://ollama:11434') =>
  new OrientationWorker(
    { ollamaUrl },
    { assistantModel: async () => model, nightlyTime: async () => nightly.time, attemptPolicy: async () => nightly.policy },
    queue,
    reader,
    ollama,
  );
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
  nightly = { time: '02:00', policy: { attempts: 1, retryDelayMinutes: 30 } };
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
    assert.match(advice.guideVersion, /^\d+\.\d+$/);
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
    // Le guide versé au dépôt, entier (AO49).
    assert.match(request.messages[0]!.content, /## Partie commune/);
    for (let theme = 1; theme <= 8; theme++) assert.match(request.messages[0]!.content, new RegExp(`## Thème ${theme} — `));
    assert.match(request.messages[1]!.content, /Données de A/);
    assert.match(request.messages[1]!.content, /anglais/);
  });

  test('la liste des propositions écartées de l’initiative est envoyée (AO13, AO31)', async () => {
    reader.rejected = [{ kind: 'risk', title: 'Amende' }];
    await tick('02:00');
    assert.match(ollama.calls[0]!.request.messages[1]!.content, /ne les reproposez pas\.\n- Risque : Amende/);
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

  test('données au-delà du plafond : données trop volumineuses, rien n’est envoyé (AO6)', async () => {
    queue.maxDataTokens = 3;
    await tick('02:00', 21);
    assert.deepEqual(queue.states, ['A : failed (dataTooLarge)']);
    assert.equal(ollama.calls.length, 1);
    keepsPrevious();
  });
});

describe('tentatives (AO10, AO53)', () => {
  const twoAttempts = { attempts: 2, retryDelayMinutes: 30 };

  test('2 tentatives : relance après le délai, puis échec définitif ; reprise la nuit suivante', async () => {
    nightly.policy = twoAttempts;
    await tick('02:00');
    await answer('vide');
    assert.deepEqual(queue.states, ['A : pending, relance à 02:30']);

    await tick('02:29');
    assert.equal(ollama.calls.length, 1);
    await tick('02:30');
    assert.deepEqual(queue.states, ['A : running']);
    assert.deepEqual(reader.reads, ['A', 'A'], 'les données sont relues à chaque tentative');

    ollama.calls.at(-1)!.cut();
    await settle();
    await tick('03:30');
    assert.deepEqual(queue.states, ['A : failed (unavailable)']);
    assert.equal(queue.advice.size, 0);

    await tick('02:00', 21);
    assert.deepEqual(queue.states, ['A : failed (unavailable)', 'A : running']);
  });

  test('la relance attend son tour : derrière les demandes des BA et les avis en file avant elle', async () => {
    nightly.policy = twoAttempts;
    reader.changed = ['A', 'B'];
    await tick('02:00');
    await answer('vide');
    queue.requests = { pending: 1, running: 0 };
    await tick('02:45');
    assert.deepEqual(queue.states, ['A : pending, relance à 02:30', 'B : pending']);

    queue.requests = { pending: 0, running: 0 };
    await tick('02:46');
    assert.deepEqual(queue.states, ['A : pending, relance à 02:30', 'B : running']);
  });

  test('Ollama injoignable avant l’envoi : aucune tentative consommée (AO5)', async () => {
    nightly.policy = twoAttempts;
    ollama.reachable = false;
    await tick('02:00');
    await tick('02:10');
    ollama.reachable = true;
    await tick('02:20');
    await answer('vide');
    assert.deepEqual(queue.states, ['A : pending, relance à 02:50']);
  });

  test('ACTA redémarre pendant un avis : tentative échouée, relance prévue', async () => {
    nightly.policy = twoAttempts;
    await tick('02:00');
    worker = newWorker();
    await tick('02:05');
    assert.deepEqual(queue.states, ['A : pending, relance à 02:35']);
  });

  test('les valeurs du début du passage valent pour ses relances, même changées entre-temps', async () => {
    nightly.policy = twoAttempts;
    await tick('02:00');
    await answer('vide');
    nightly.policy = { attempts: 1, retryDelayMinutes: 5 };
    await tick('02:10');
    assert.deepEqual(queue.states, ['A : pending, relance à 02:30']);
    await tick('02:30');
    assert.deepEqual(queue.states, ['A : running']);
  });

  test('heure et tentatives changées par l’administrateur : prises en compte au passage suivant, sans redémarrage (AO53)', async () => {
    await tick('02:00');
    await answer();
    nightly = { time: '22:30', policy: twoAttempts };
    await tick('22:30');
    assert.deepEqual(queue.nights, ['2026-12-20'], 'un seul passage par jour');

    await tick('02:00', 21);
    assert.deepEqual(queue.nights, ['2026-12-20']);
    await tick('22:30', 21);
    await answer('vide');
    assert.deepEqual(queue.nights, ['2026-12-20', '2026-12-21']);
    assert.deepEqual(queue.states, ['A : succeeded', 'A : pending, relance à 23:00']);
  });

  test('0 tentative : le passage a lieu sans aucun avis', async () => {
    nightly.policy = { attempts: 0, retryDelayMinutes: 30 };
    await tick('02:00');
    assert.deepEqual(queue.nights, ['2026-12-20']);
    assert.deepEqual(queue.states, []);
    assert.equal(ollama.calls.length, 0);
  });
});
