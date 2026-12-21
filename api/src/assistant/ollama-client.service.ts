import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { Injectable } from '@nestjs/common';
import type { ChatMessage, JsonSchema } from '@app/shared';

/** Ollama ne répond pas, ou la réponse est coupée avant sa fin (AO5). */
export class OllamaUnreachableError extends Error {}

/** Ollama refuse l'appel (modèle inconnu, demande invalide) ou échoue en répondant : « l'assistant n'a pas pu répondre » (AO5). */
export class OllamaRefusedError extends Error {}

/** Raison d'échec d'un appel direct (AO5, AO6) ; `signal` : celui de son délai maximal, s'il était parti. */
export const directCallFailure = (error: unknown, signal?: AbortSignal): 'timeout' | 'noAnswer' | 'unavailable' =>
  signal?.aborted ? 'timeout' : error instanceof OllamaRefusedError ? 'noAnswer' : 'unavailable';

export interface ChatRequest {
  model: string;
  messages: ChatMessage[];
  /** Schéma que la réponse doit suivre (AO15). */
  format: JsonSchema;
  /** Taille de contexte inscrite dans le modèle (contextLength) ; null : Ollama applique la sienne (ADR-0036). */
  contextLength: number | null;
  /** Délai maximal (AO6) : l'appel s'arrête et libère le modèle. */
  signal: AbortSignal;
}

/** Ce dont ACTA se sert chez Ollama. */
export type OllamaPort = Pick<OllamaClient, 'contextLength' | 'chat'>;

/** Délai de lecture de la fiche d'un modèle : Ollama répond tout de suite. */
const SHOW_TIMEOUT_MS = 30_000;

/**
 * Appels directs à Ollama, sans Hermes (ADR-0035) : sans état, chaque appel
 * envoie tout ce qu'il faut. Le contenu n'apparaît jamais dans un message d'erreur.
 */
@Injectable()
export class OllamaClient {
  /** Taille de contexte inscrite dans le modèle, celle qu'Ollama applique à Hermes (ADR-0036) ; null sans valeur. */
  async contextLength(url: string, model: string): Promise<number | null> {
    const { parameters } = JSON.parse(await post(url, '/api/show', { model }, AbortSignal.timeout(SHOW_TIMEOUT_MS))) as { parameters?: string };
    const value = /^num_ctx\s+(\d+)\s*$/m.exec(parameters ?? '')?.[1];
    return value ? Number(value) : null;
  }

  /** Réponse complète du modèle, en mode Rapide : sans réflexion (AO2). */
  async chat(url: string, { model, messages, format, contextLength, signal }: ChatRequest): Promise<string> {
    const body = {
      model,
      messages,
      format,
      think: false,
      stream: true,
      ...(contextLength !== null && { options: { num_ctx: contextLength } }),
    };
    const text = await post(url, '/api/chat', body, signal);
    let answer = '';
    for (const line of text.split('\n').filter((l) => l.trim())) {
      const part = JSON.parse(line) as { message?: { content?: string }; done?: boolean; error?: string };
      if (part.error) throw new OllamaRefusedError('/api/chat : erreur en cours de réponse');
      answer += part.message?.content ?? '';
      if (part.done) return answer;
    }
    throw new OllamaUnreachableError('/api/chat : réponse incomplète');
  }
}

/**
 * Par `node:http`, sans délai propre : le `fetch` de Node abandonne au bout de 5
 * minutes sans réponse, alors que la lecture d'une grande initiative peut durer
 * plus longtemps (ticket 12). Seul `signal` arrête l'appel.
 */
function post(url: string, path: string, body: unknown, signal: AbortSignal): Promise<string> {
  const target = new URL(path, url);
  const send = target.protocol === 'https:' ? httpsRequest : httpRequest;
  return new Promise((resolve, reject) => {
    const unreachable = (error: Error) => reject(new OllamaUnreachableError(`${path} : ${error.message}`));
    const payload = Buffer.from(JSON.stringify(body));
    const headers = { 'Content-Type': 'application/json', 'Content-Length': payload.length };
    const request = send(target, { method: 'POST', headers, signal }, (response) => {
      let text = '';
      response.setEncoding('utf8');
      response.on('data', (chunk: string) => (text += chunk));
      response.on('error', unreachable);
      response.on('end', () => {
        const status = response.statusCode ?? 0;
        if (status >= 200 && status < 300) resolve(text);
        else if (status >= 400 && status < 500) reject(new OllamaRefusedError(`${path} : ${status}`));
        else unreachable(new Error(String(status)));
      });
    });
    request.on('error', unreachable);
    request.end(payload);
  });
}
