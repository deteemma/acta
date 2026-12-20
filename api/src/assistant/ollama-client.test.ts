// Appel direct d'Ollama (ADR-0035, ADR-0036 ; AO1 à AO3) contre un serveur local
// qui répond comme Ollama 0.40.21 : réponses relevées au ticket 12
// (.scratch/assistant-orientation/verifications-12) et documentation de l'API.
import 'reflect-metadata';
import assert from 'node:assert/strict';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, test } from 'node:test';
import { setTimeout as wait } from 'node:timers/promises';
import { type ChatRequest, OllamaClient, OllamaRefusedError, OllamaUnreachableError } from './ollama-client.service.js';

const MODEL = 'batiai/gemma4-26b:iq4';
let server: Server | undefined;

/** Démarre Ollama simulé ; rend son adresse et les corps reçus. */
async function ollama(respond: (response: ServerResponse, request: IncomingMessage) => unknown) {
  const received: { path: string; body: Record<string, unknown> }[] = [];
  server = createServer((request, response) => {
    let text = '';
    request.on('data', (chunk) => (text += chunk));
    request.on('end', () => {
      received.push({ path: request.url ?? '', body: JSON.parse(text) });
      void respond(response, request);
    });
  });
  await new Promise<void>((resolve) => server!.listen(0, '127.0.0.1', resolve));
  return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, received };
}
afterEach(() => {
  server?.closeAllConnections();
  server?.close();
  server = undefined;
});

const line = (content: string, end: object = { done: false }) =>
  `${JSON.stringify({ model: MODEL, created_at: '2026-12-18T15:57:32.954333219Z', message: { role: 'assistant', content }, ...end })}\n`;
const DONE = { done: true, done_reason: 'stop' };
const chat = (change: Partial<ChatRequest> = {}): ChatRequest => ({
  model: MODEL,
  messages: [{ role: 'user', content: 'Bonjour' }],
  format: { type: 'object' },
  contextLength: 131_072,
  signal: AbortSignal.timeout(5_000),
  ...change,
});
const client = new OllamaClient();

describe('taille de contexte inscrite dans le modèle (ADR-0036)', () => {
  test('num_ctx de /api/show, et non le maximum du modèle', async () => {
    const { url, received } = await ollama((r) =>
      r.end(
        JSON.stringify({
          parameters: 'num_ctx                        131072\nstop                           "<turn|>"',
          model_info: { 'gemma4.context_length': 262144 },
        }),
      ),
    );
    assert.equal(await client.contextLength(url, MODEL), 131_072);
    assert.deepEqual(received, [{ path: '/api/show', body: { model: MODEL } }]);
  });

  test('sans valeur dans le modèle : aucune taille', async () => {
    const { url } = await ollama((r) => r.end(JSON.stringify({ parameters: 'temperature 1' })));
    assert.equal(await client.contextLength(url, MODEL), null);
  });
});

describe('appel du modèle (AO1 à AO3)', () => {
  test('sans réflexion, avec le schéma et la taille de contexte', async () => {
    const { url, received } = await ollama((r) => r.end(line('{}', DONE)));
    await client.chat(url, chat());
    const { path, body } = received[0]!;
    assert.equal(path, '/api/chat');
    assert.equal(body.model, MODEL);
    assert.equal(body.think, false);
    assert.deepEqual(body.format, { type: 'object' });
    assert.deepEqual(body.messages, [{ role: 'user', content: 'Bonjour' }]);
    assert.deepEqual(body.options, { num_ctx: 131_072 });
  });

  test('sans taille dans le modèle, aucune n’est imposée', async () => {
    const { url, received } = await ollama((r) => r.end(line('{}', DONE)));
    await client.chat(url, chat({ contextLength: null }));
    assert.equal('options' in received[0]!.body, false);
  });

  test('la réponse est lue au fil de l’eau, même coupée au milieu d’une ligne ou d’un accent', async () => {
    const bytes = Buffer.from(line('{"a":"é') + line('tat"}') + line('', DONE));
    const { url, received } = await ollama(async (r) => {
      for (let i = 0; i < bytes.length; i += 120) {
        r.write(bytes.subarray(i, i + 120));
        await wait(5);
      }
      // Coupe dans « é » (deux octets).
      r.end();
    });
    assert.equal(await client.chat(url, chat()), '{"a":"état"}');
    assert.equal(received[0]!.body.stream, true);

    const accent = bytes.indexOf(Buffer.from('é')) + 1;
    server!.close();
    const second = await ollama(async (r) => {
      r.write(bytes.subarray(0, accent));
      await wait(20);
      r.end(bytes.subarray(accent));
    });
    assert.equal(await client.chat(second.url, chat()), '{"a":"état"}');
  });

  test('délai dépassé : l’appel s’arrête et la connexion est fermée, pour libérer le modèle', async () => {
    let closed: (() => void) | undefined;
    const closing = new Promise<void>((resolve) => (closed = resolve));
    const { url } = await ollama((r) => r.on('close', () => closed!()));
    const signal = AbortSignal.timeout(50);
    await assert.rejects(client.chat(url, chat({ signal })));
    assert.equal(signal.aborted, true);
    await closing;
  });
});

describe('pannes (AO5)', () => {
  test('injoignable', async () => {
    const { url } = await ollama(() => undefined);
    server!.close();
    await assert.rejects(client.contextLength(url, MODEL), OllamaUnreachableError);
    await assert.rejects(client.chat(url, chat()), OllamaUnreachableError);
  });

  test('coupure avant la fin de la réponse, ou erreur du serveur', async () => {
    const cut = await ollama((r) => {
      r.write(line('{"a":'));
      setTimeout(() => r.destroy(), 20);
    });
    await assert.rejects(client.chat(cut.url, chat()), OllamaUnreachableError);
    server!.close();
    const ended = await ollama((r) => r.end(line('{"a":')));
    await assert.rejects(client.chat(ended.url, chat()), OllamaUnreachableError, 'fin sans « done »');
    server!.close();
    const failing = await ollama((r) => r.writeHead(503).end('{"error":"server busy"}'));
    await assert.rejects(client.chat(failing.url, chat()), OllamaUnreachableError);
  });

  test('refus d’Ollama : modèle inconnu, ou erreur en cours de réponse', async () => {
    const unknown = await ollama((r) => r.writeHead(404).end(`{"error":"model '${MODEL}' not found"}`));
    await assert.rejects(client.contextLength(unknown.url, MODEL), OllamaRefusedError);
    await assert.rejects(client.chat(unknown.url, chat()), OllamaRefusedError);
    server!.close();
    const midway = await ollama((r) => r.end(`${line('{')}{"error":"an error was encountered while running the model"}\n`));
    await assert.rejects(client.chat(midway.url, chat()), OllamaRefusedError);
  });
});
