// Données présentées par le mobile : la dernière réponse de l'API, ou à défaut
// la copie locale (ADR-0030, HL2 à HL7). La copie est remplacée en entier à
// l'ouverture si le réseau est là, au retour du réseau, en tirant l'écran et
// après chaque création ou modification réussie, jamais à intervalle régulier
// (HL4) ; les envois en attente partent avant chaque remplacement (HL46).
import { buildOfflineCopy, type OfflineCopy } from '@app/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Api } from './api';
import { eraseStoredCopy, loadStoredCopy, storeCopy } from './offline-store';

interface Shown {
  /**
   * Réponse complète lue pendant cette ouverture (avec les actions des
   * initiatives archivées), sinon la copie du téléphone ; null si rien encore.
   */
  data: OfflineCopy | null;
  /** La copie du téléphone a été lue (présente ou non). */
  loaded: boolean;
  refreshing: boolean;
  /** Échec du dernier rafraîchissement ; la copie reste intacte. */
  error: unknown;
}

const NOTHING: Shown = { data: null, loaded: false, refreshing: false, error: null };

export interface PhoneData extends Shown {
  /** Relit tout auprès de l'API et remplace la copie. */
  refresh: () => Promise<void>;
  /** Efface toute la copie (déconnexion, HL11). */
  erase: () => void;
}

/** Connexion dont les données sont chargées : un nouvel objet à chaque connexion. */
interface Owner {
  sub: string;
}

/**
 * @param sub utilisateur connecté et admis (`sub` du jeton), null sinon
 * @param online réseau présent ; null tant qu'il n'est pas connu
 * @param sendPending envoie les envois en attente de cet utilisateur, avant chaque remplacement de la copie (HL4, HL46)
 */
export function usePhoneData(
  api: Api,
  sub: string | null,
  online: boolean | null,
  sendPending: (sub: string) => Promise<void>,
): PhoneData {
  const sendPendingRef = useRef(sendPending);
  sendPendingRef.current = sendPending;
  // État rattaché à son utilisateur : celui d'un autre ne s'affiche pas.
  const [state, setState] = useState<Shown & { sub: string | null }>({ ...NOTHING, sub: null });
  const owner = useRef<Owner | null>(null);
  // Réseau au dernier passage ; null : ouverture, ou nouvelle connexion.
  const wasOnline = useRef<boolean | null>(null);

  /** Change l'état, si la connexion qui l'a demandé est toujours celle en cours. */
  const update = useCallback((current: Owner, change: (shown: Shown) => Partial<Shown>) => {
    if (owner.current !== current) return;
    setState((prev) => {
      const shown = prev.sub === current.sub ? prev : NOTHING;
      return { ...shown, ...change(shown), sub: current.sub };
    });
  }, []);

  useEffect(() => {
    const current = sub ? { sub } : null;
    owner.current = current;
    wasOnline.current = null;
    if (!current) return;
    loadStoredCopy(current.sub).then(
      // Un rafraîchissement a pu aboutir avant la lecture du fichier : il prime.
      (copy) => update(current, (shown) => ({ data: shown.data ?? copy, loaded: true })),
      () => update(current, () => ({ loaded: true })),
    );
  }, [sub, update]);

  const refresh = useCallback(async () => {
    const current = owner.current;
    if (!current) return;
    update(current, () => ({ refreshing: true }));
    try {
      // Les envois en attente partent d'abord, pour que la copie les contienne (HL4, HL46).
      await sendPendingRef.current(current.sub);
      if (owner.current !== current) return;
      const [actions, initiatives, babok, ticketTypes] = await Promise.all([
        api.listMyActions(),
        api.listInitiatives(),
        api.babok(),
        api.ticketTypes(),
      ]);
      if (owner.current !== current) return;
      const response: OfflineCopy = {
        owner: current.sub,
        syncedAt: new Date().toISOString(),
        actions,
        initiatives,
        babok,
        ticketTypes,
      };
      update(current, () => ({ data: response, error: null }));
      // Un effacement pendant l'écriture l'emporte (offline-store). Une session
      // expirée cache la copie sans l'effacer (HL10).
      await storeCopy(buildOfflineCopy(response)).catch(() => undefined);
    } catch (e) {
      update(current, () => ({ error: e }));
    } finally {
      update(current, () => ({ refreshing: false }));
    }
  }, [api, update]);

  // Ouverture avec réseau, ou retour du réseau : la copie est remplacée.
  useEffect(() => {
    if (!sub || online == null) return;
    if (online && wasOnline.current !== true) void refresh();
    wasOnline.current = online;
  }, [sub, online, refresh]);

  const erase = useCallback(() => {
    owner.current = null;
    eraseStoredCopy();
    setState({ ...NOTHING, sub: null });
  }, []);

  const shown = sub && state.sub === sub ? state : NOTHING;
  return {
    data: shown.data,
    loaded: shown.loaded,
    refreshing: shown.refreshing,
    error: shown.error,
    refresh,
    erase,
  };
}
