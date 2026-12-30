// Faux Ollama des essais locaux (scripts/faux-ollama) : appelé par le vrai client,
// ses réponses sont acceptées par les lecteurs d'@app/shared, et ses échecs sont
// ceux qu'ACTA distingue (AO5, AO6).
import 'reflect-metadata';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, test } from 'node:test';
import {
  orientationRequest,
  parseConclusion,
  parseOrientationAnswer,
  parseTurnAnswer,
  PROPOSAL_KINDS,
  type ProposalReading,
  questioningConclusionRequest,
  questioningTurnRequest,
} from '@app/shared';
import { type ChatRequest, directCallFailure, OllamaClient } from './ollama-client.service.js';

const { createFakeOllama } = (await import(new URL('../../../scripts/faux-ollama/serveur.mjs', import.meta.url).href)) as {
  createFakeOllama: (options?: { behaviour?: string; delayMs?: number }) => Server;
};

const reading: ProposalReading = {
  taskIds: ['4.1', '6.1'],
  techniqueIds: ['10.1'],
  suggestedActions: [],
  stakeholders: [],
  needs: [],
  requirements: [],
};
const conversation = { locale: 'fr', guide: 'Guide', theme: 3, data: 'Données', notes: [], history: [] } as const;
const excluded = { advice: [], rejectedInInitiative: [], rejectedByAuthor: [] };
const advice = orientationRequest({ locale: 'fr', guide: 'Guide', data: 'Données', reading });

const client = new OllamaClient();
let server: Server | undefined;

async function chat({ messages, format }: Pick<ChatRequest, 'messages' | 'format'>, behaviour?: string, delayMs?: number, signal = AbortSignal.timeout(5_000)) {
  server = createFakeOllama({ behaviour, delayMs });
  await new Promise<void>((resolve) => server!.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const contextLength = await client.contextLength(url, 'modele');
  assert.equal(contextLength, 131_072);
  return client.chat(url, { model: 'modele', messages, format, contextLength, signal });
}

afterEach(() => {
  server?.closeAllConnections();
  server?.close();
  server = undefined;
});

describe('faux Ollama', () => {
  test('avis : lu en entier, une proposition de chaque sorte', async () => {
    const content = parseOrientationAnswer(await chat(advice), reading);
    assert.ok(content);
    assert.ok(content.toDo.length > 0);
    assert.deepEqual(content.proposals.map((p) => p.kind), [...PROPOSAL_KINDS]);
    const requirement = content.proposals.find((p) => p.kind === 'requirement');
    assert.deepEqual([requirement?.needProposals, requirement?.stakeholderProposals], [[1], [0]]);
    const action = content.proposals.find((p) => p.kind === 'action');
    assert.deepEqual([action?.taskId, action?.techniqueId], ['4.1', '10.1']);
  });

  test('tour : des questions, ou la décision de conclure', async () => {
    const turn = questioningTurnRequest(conversation);
    const questions = parseTurnAnswer(await chat(turn));
    assert.ok(Array.isArray(questions) && questions.length === 2);
    server?.close();
    assert.equal(parseTurnAnswer(await chat(turn, 'conclure')), 'conclude');
  });

  test('conclusion : synthèse, propositions et note', async () => {
    const conclusion = parseConclusion(await chat(questioningConclusionRequest({ ...conversation, excluded, reading }), 'conclure'), reading);
    assert.ok(conclusion?.note);
    assert.deepEqual(conclusion.proposals.map((p) => p.kind), [...PROPOSAL_KINDS]);
  });

  test('lent : répond après le délai', async () => {
    const start = Date.now();
    assert.ok(parseOrientationAnswer(await chat(advice, 'lent', 100), reading));
    assert.ok(Date.now() - start >= 95);
  });

  for (const [behaviour, reason] of [['refus', 'noAnswer'], ['coupe', 'unavailable'], ['muet', 'timeout']] as const) {
    test(`${behaviour} : échec « ${reason} »`, async () => {
      const signal = AbortSignal.timeout(behaviour === 'muet' ? 100 : 5_000);
      const error = await chat(advice, behaviour, undefined, signal).then(() => assert.fail('réponse inattendue'), (e: unknown) => e);
      assert.equal(directCallFailure(error, signal), reason);
    });
  }

  test('injoignable : dès la fiche du modèle, la demande reste en attente', async () => {
    const error = await chat(advice, 'injoignable').then(() => assert.fail('réponse inattendue'), (e: unknown) => e);
    assert.equal(directCallFailure(error), 'unavailable');
  });
});
