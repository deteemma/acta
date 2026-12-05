// À part de api.ts pour que config.ts puisse l'utiliser sans import circulaire.
import type { SendFailure } from '@app/shared';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }

  /** Motif de refus renvoyé par l'API dans le corps de la réponse (`refusal`), s'il y en a un. */
  get refusal(): string | undefined {
    try {
      const refusal = (JSON.parse(this.message) as { refusal?: unknown } | null)?.refusal;
      return typeof refusal === 'string' ? refusal : undefined;
    } catch {
      return undefined;
    }
  }
}

/** Échec d'un appel à l'API : sa réponse, ou aucune (pas de réseau, session expirée). */
export function sendFailure(error: unknown): SendFailure {
  return error instanceof ApiError ? { status: error.status, refusal: error.refusal } : 'noResponse';
}
