// Envois en attente gardés sur le téléphone (spécification hors-ligne HL15
// à HL21 ; modification hors ligne HL46, HL55) : un fichier JSON à côté de la
// copie (offline-store.ts), et leur envoi à l'API, un à la fois, dans l'ordre
// de saisie. Règles dans @app/shared (pending-sends.ts).
import {
  acknowledgeRefusals,
  type ActionEditDraft,
  addPendingCreation,
  type CopiedAction,
  correctPendingCreation,
  type CreationCorrection,
  nextPendingSend,
  type PendingCreation,
  type PendingSend,
  type PendingSends,
  readPendingSends,
  markRefused,
  markSent,
  recordUpdate,
  sendFailureOutcome,
  startSending,
} from '@app/shared';
import { File, Paths } from 'expo-file-system';
import { useSyncExternalStore } from 'react';
import { sendFailure } from './api-error';

/** Nom du fichier de la version 1.6.0, gardé : il se relit sans perte après la mise à jour (HL55). */
const STORED = 'pending-creations.json';
/** Écrit à côté, puis mis à la place : une écriture interrompue laisse l'ancien intact. */
const NEXT = 'pending-creations.next.json';

/** Envois gardés ; undefined tant que le fichier n'est pas relu. */
let state: PendingSends | null | undefined;
let loading: Promise<void> | null = null;
/** Écritures à la suite : chacune enregistre l'état du moment, la dernière l'emporte. */
let writing: Promise<void> = Promise.resolve();
/** Envoi en cours, et l'utilisateur dont il envoie la file. */
let sending: { owner: string; done: Promise<void> } | null = null;
/** Envoi parti à l'API : `done` se résout quand la file a pris en compte sa réponse. */
let inFlight: { send: PendingSend; done: Promise<void> } | null = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Change l'état et l'enregistre ; la promesse rejette si l'enregistrement échoue. */
function set(next: PendingSends | null): Promise<void> {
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

/** Relit les envois gardés, une fois à l'ouverture de l'application. */
export function loadPendingSends(): Promise<void> {
  loading ??= (async () => {
    let stored: PendingSends | null = null;
    try {
      const file = new File(Paths.document, STORED);
      if (file.exists) stored = readPendingSends(await file.text());
    } catch {
      stored = null;
    }
    // Une saisie ou un effacement survenus pendant la lecture l'emportent.
    if (state === undefined) {
      state = stored;
      for (const listener of listeners) listener();
    }
  })();
  return loading;
}

/** Envois gardés sur le téléphone, et refus non lus ; null s'il n'y en a pas, undefined avant la relecture. */
export function usePendingSends(): PendingSends | null | undefined {
  return useSyncExternalStore(subscribe, () => state);
}

/** Garde une création saisie sans réseau, ou dont l'envoi a échoué faute de réseau (HL15). */
export async function keepPendingCreation(owner: string, creation: PendingCreation): Promise<void> {
  await loadPendingSends();
  await set(addPendingCreation(state ?? null, owner, creation));
}

/**
 * Garde la modification d'une action, saisie sans réseau ou dont l'envoi a
 * échoué faute de réseau (HL41), ou faite sur une action qui porte déjà une
 * modification en attente (HL45) : elle s'y fond, ou disparaît si plus rien ne
 * diffère de la copie (HL42).
 *
 * @param copied l'action telle que la copie la garde
 * @param draft l'état voulu, tel que le formulaire l'enregistre
 */
export async function keepPendingUpdate(owner: string, copied: CopiedAction, draft: ActionEditDraft): Promise<void> {
  await loadPendingSends();
  await set(recordUpdate(state ?? null, owner, copied, draft, new Date().toISOString()));
}

/**
 * Corrige une création en attente (HL50) : même identifiant, même place dans
 * la file. Si elle est en train de partir, la réponse est attendue d'abord.
 * Faux si elle n'est plus en attente (partie ou refusée) : rien n'est corrigé.
 */
export async function correctKeptCreation(owner: string, correction: CreationCorrection): Promise<boolean> {
  await loadPendingSends();
  const flying = inFlight;
  if (flying?.send.kind === 'creation' && flying.send.id === correction.id) await flying.done;
  const corrected = correctPendingCreation(state?.owner === owner ? state : null, correction);
  if (!corrected) return false;
  await set(corrected);
  return true;
}

/**
 * Où en est la modification de cette action, après un envoi de la file :
 * encore en attente, refusée (avis non lu), ou partie.
 */
export function pendingUpdateOutcome(
  owner: string,
  actionId: string,
  /** Nombre de refus non lus avant l'envoi : un avis plus ancien ne compte pas. */
  refusedBefore: number,
): 'pending' | 'refused' | 'sent' {
  const mine = state?.owner === owner ? state : null;
  const ofThisAction = (p: { kind: string; id: string }) => p.kind === 'update' && p.id === actionId;
  if (mine?.queue.some(ofThisAction)) return 'pending';
  return mine?.refused.slice(refusedBefore).some(ofThisAction) ? 'refused' : 'sent';
}

/** « Compris » dans la fenêtre des refus (HL53). */
export function acknowledgePendingRefusals(): void {
  if (state) set(acknowledgeRefusals(state)).catch(() => undefined);
}

/** Efface les envois en attente et les refus non lus (déconnexion, HL11 ; autre utilisateur, HL12). */
export function erasePendingSends(): void {
  state = null;
  for (const listener of listeners) listener();
  deleteFiles();
  writing = writing.then(persist).catch(() => undefined);
}

/**
 * Envoie la file de cet utilisateur, un envoi à la fois, dans l'ordre de
 * saisie (HL46). Un refus n'arrête pas les suivants ; un envoi qui reste en
 * attente (pas de réseau, session expirée, serveur en panne, HL18) arrête
 * l'envoi, pour garder l'ordre : il reprendra au prochain retour du réseau ou
 * au prochain rafraîchissement. Un seul envoi de la file à la fois.
 *
 * @param send envoi à l'API ; rejette en cas d'échec
 */
export function sendPendingQueue(owner: string, send: (pending: PendingSend) => Promise<unknown>): Promise<void> {
  if (sending?.owner === owner) return sending.done;
  // Envoi d'un autre utilisateur en cours (il s'arrête, ses envois effacés) : celui-ci part ensuite.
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

async function sendAll(owner: string, send: (pending: PendingSend) => Promise<unknown>): Promise<void> {
  await loadPendingSends();
  if (state?.owner !== owner || state.queue.length === 0) return;
  // Un enregistrement manqué n'arrête pas l'envoi : au pire, une création repart, reconnue par l'API (HL18),
  // ou une modification repart avec les mêmes valeurs.
  const save = (next: PendingSends) => set(next).catch(() => undefined);
  await save(startSending(state));
  for (;;) {
    const pending = nextPendingSend(state?.owner === owner ? state : null);
    if (!pending) return;
    let finished = () => {};
    const current = { send: pending, done: new Promise<void>((resolve) => (finished = resolve)) };
    inFlight = current;
    let outcome: ReturnType<typeof sendFailureOutcome> | { kind: 'sent' };
    try {
      try {
        await send(pending);
        outcome = { kind: 'sent' };
      } catch (e) {
        // Table des créations (HL20) ou des modifications (HL47).
        outcome = sendFailureOutcome(pending, sendFailure(e));
      }
      // Effacés pendant l'envoi (déconnexion, autre utilisateur) : rien ne reste.
      if (state?.owner !== owner) return;
      if (outcome.kind === 'keep') return;
      // Une saisie fondue pendant l'envoi (HL45) reste en attente : markSent ne retire que ce qui est parti.
      // La file change avant la fin de l'envoi : une correction attendue la trouve à jour (HL50).
      const saved = save(outcome.kind === 'sent' ? markSent(state, pending) : markRefused(state, pending, outcome.reason));
      inFlight = null;
      finished();
      await saved;
    } finally {
      if (inFlight === current) inFlight = null;
      finished();
    }
  }
}
