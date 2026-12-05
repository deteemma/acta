// Créations en attente gardées sur le téléphone (spécification hors-ligne HL15
// à HL21, HL23) : un fichier JSON à côté de la copie (offline-store.ts), et
// leur envoi à l'API, une à la fois, dans l'ordre de saisie. Règles dans
// @app/shared (pending-creations.ts).
import {
  acknowledgeRefusals,
  addPendingCreation,
  creationRefused,
  creationSent,
  nextPendingCreation,
  type PendingCreation,
  type PendingCreations,
  readPendingCreations,
  sendFailureOutcome,
  startSending,
} from '@app/shared';
import { File, Paths } from 'expo-file-system';
import { useSyncExternalStore } from 'react';
import { sendFailure } from './api-error';

const STORED = 'pending-creations.json';
/** Écrit à côté, puis mis à la place : une écriture interrompue laisse l'ancien intact. */
const NEXT = 'pending-creations.next.json';

/** Créations gardées ; undefined tant que le fichier n'est pas relu. */
let state: PendingCreations | null | undefined;
let loading: Promise<void> | null = null;
/** Écritures à la suite : chacune enregistre l'état du moment, la dernière l'emporte. */
let writing: Promise<void> = Promise.resolve();
/** Envoi en cours, et l'utilisateur dont il envoie les créations. */
let sending: { owner: string; done: Promise<void> } | null = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Change l'état et l'enregistre ; la promesse rejette si l'enregistrement échoue. */
function set(next: PendingCreations | null): Promise<void> {
  state = next;
  for (const listener of listeners) listener();
  const written = writing.then(persist);
  writing = written.catch(() => undefined);
  return written;
}

async function persist(): Promise<void> {
  if (!state) {
    deleteFiles();
    return;
  }
  try {
    const next = new File(Paths.document, NEXT);
    next.create({ overwrite: true });
    await next.write(JSON.stringify(state));
    next.move(new File(Paths.document, STORED), { overwrite: true });
  } catch (e) {
    // Effacement pendant l'écriture : le fichier à écrire a disparu, ce n'est pas un échec.
    if (state) throw e;
  }
  // Effacement pendant l'écriture (déconnexion, autre utilisateur) : le fichier écrit ne reste pas.
  if (!state) deleteFiles();
}

function deleteFiles(): void {
  for (const name of [STORED, NEXT]) {
    const file = new File(Paths.document, name);
    if (file.exists) file.delete();
  }
}

/** Relit les créations gardées, une fois à l'ouverture de l'application. */
export function loadPendingCreations(): Promise<void> {
  loading ??= (async () => {
    let stored: PendingCreations | null = null;
    try {
      const file = new File(Paths.document, STORED);
      if (file.exists) stored = readPendingCreations(await file.text());
    } catch {
      stored = null;
    }
    // Une création ou un effacement survenus pendant la lecture l'emportent.
    if (state === undefined) {
      state = stored;
      for (const listener of listeners) listener();
    }
  })();
  return loading;
}

/** Créations gardées sur le téléphone, et refus non lus ; null s'il n'y en a pas, undefined avant la relecture. */
export function usePendingCreations(): PendingCreations | null | undefined {
  return useSyncExternalStore(subscribe, () => state);
}

/** Garde une création saisie sans réseau, ou dont l'envoi a échoué faute de réseau (HL15). */
export async function keepPendingCreation(owner: string, creation: PendingCreation): Promise<void> {
  await loadPendingCreations();
  await set(addPendingCreation(state ?? null, owner, creation));
}

/** « Compris » dans la fenêtre des refus (HL23). */
export function acknowledgePendingRefusals(): void {
  if (state) set(acknowledgeRefusals(state)).catch(() => undefined);
}

/** Efface les créations en attente et les refus non lus (déconnexion, HL11 ; autre utilisateur, HL12). */
export function erasePendingCreations(): void {
  state = null;
  for (const listener of listeners) listener();
  deleteFiles();
  writing = writing.then(persist).catch(() => undefined);
}

/**
 * Envoie les créations en attente de cet utilisateur, une à la fois, dans
 * l'ordre de saisie (HL19). Un refus n'arrête pas les suivantes ; une
 * création qui reste en attente (pas de réseau, session expirée, serveur en
 * panne, HL18) arrête l'envoi, pour garder l'ordre : il reprendra au prochain
 * retour du réseau ou au prochain rafraîchissement. Un seul envoi à la fois.
 *
 * @param send envoi d'une création à l'API ; rejette en cas d'échec
 */
export function sendPendingCreations(owner: string, send: (creation: PendingCreation) => Promise<unknown>): Promise<void> {
  if (sending?.owner === owner) return sending.done;
  // Envoi d'un autre utilisateur en cours (il s'arrête, ses créations effacées) : celui-ci part ensuite.
  const before = sending?.done ?? Promise.resolve();
  const current = {
    owner,
    done: before.then(() => sendAll(owner, send)).finally(() => {
      if (sending === current) sending = null;
    }),
  };
  sending = current;
  return current.done;
}

async function sendAll(owner: string, send: (creation: PendingCreation) => Promise<unknown>): Promise<void> {
  await loadPendingCreations();
  if (state?.owner !== owner || state.pending.length === 0) return;
  // Un enregistrement manqué n'arrête pas l'envoi : au pire, une création repart, reconnue par l'API (HL18).
  const save = (next: PendingCreations) => set(next).catch(() => undefined);
  await save(startSending(state));
  for (;;) {
    const creation = nextPendingCreation(state?.owner === owner ? state : null);
    if (!creation) return;
    let outcome: ReturnType<typeof sendFailureOutcome> | { kind: 'sent' };
    try {
      await send(creation);
      outcome = { kind: 'sent' };
    } catch (e) {
      outcome = sendFailureOutcome(sendFailure(e));
    }
    // Effacées pendant l'envoi (déconnexion, autre utilisateur) : rien ne reste.
    if (state?.owner !== owner) return;
    if (outcome.kind === 'keep') return;
    await save(outcome.kind === 'sent' ? creationSent(state, creation.id) : creationRefused(state, creation.id, outcome.reason));
  }
}
