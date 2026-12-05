// Connexion OIDC (code + PKCE) dans le navigateur du système (ADR-0005), avec
// un jeton hors ligne de Keycloak gardé sur le téléphone (HL8).
import { keptSessionAfterSignIn, keptSessionState, signInOutcome } from '@app/shared';
import {
  type DiscoveryDocument,
  exchangeCodeAsync,
  fetchDiscoveryAsync,
  makeRedirectUri,
  revokeAsync,
  useAuthRequest,
} from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState, useSyncExternalStore } from 'react';
import {
  endSession,
  getSession,
  loadSession,
  markChecked,
  renewAccessToken,
  startSession,
  subscribeSession,
  tokenMember,
  tokenSubject,
} from './session';

WebBrowser.maybeCompleteAuthSession();

/** Portée qui demande à Keycloak un jeton hors ligne (HL8). */
const OFFLINE_ACCESS = 'offline_access';

/** Connexion d'un autre utilisateur, en attente de confirmation (HL26). */
interface PendingSwitch {
  count: number;
  confirm: () => void;
  cancel: () => void;
}

/**
 * @param online réseau présent ; la configuration de Keycloak se relit à son retour
 * @param pendingCount créations en attente gardées sur le téléphone (ticket 15)
 * @param eraseContent efface le contenu du téléphone : copie et créations en attente (HL11, HL12)
 */
export function useLogin(
  issuer: string,
  clientId: string,
  online: boolean | null,
  pendingCount: number,
  eraseContent: () => void,
) {
  const { kept, checked } = useSyncExternalStore(subscribeSession, getSession);
  useEffect(() => {
    void loadSession(clientId);
  }, [clientId]);

  // Relance : avec du réseau, le jeton gardé est renouvelé avant de montrer la
  // copie (un refus la cache, HL10) ; sans réseau, la copie s'ouvre directement (HL8).
  const signedIn = keptSessionState(kept ?? null) === 'signedIn';
  useEffect(() => {
    if (!signedIn || checked || online == null) return;
    if (online) renewAccessToken().catch(() => undefined);
    else markChecked();
  }, [signedIn, checked, online]);

  // Configuration de Keycloak : lue dès que le réseau est là, relue à son retour.
  const [discovery, setDiscovery] = useState<DiscoveryDocument | null>(null);
  useEffect(() => {
    if (discovery || online !== true) return;
    let cancelled = false;
    fetchDiscoveryAsync(issuer).then(
      (d) => !cancelled && setDiscovery(d),
      () => undefined,
    );
    return () => {
      cancelled = true;
    };
  }, [issuer, online, discovery]);

  // Schéma lu dans app.json (« scheme »).
  const redirectUri = makeRedirectUri({ path: 'auth' });
  const [request, response, promptAsync] = useAuthRequest(
    { clientId, redirectUri, scopes: ['openid', 'profile', 'email', OFFLINE_ACCESS], usePKCE: true },
    discovery,
  );
  /** Détail technique d'un échec, affiché dans « Connexion impossible : {error} ». */
  const [error, setError] = useState<string | null>(null);
  const [pendingSwitch, setPendingSwitch] = useState<PendingSwitch | null>(null);

  useEffect(() => {
    if (response?.type !== 'success' || !discovery || !request?.codeVerifier) return;
    exchangeCodeAsync(
      {
        clientId,
        redirectUri,
        code: response.params.code ?? '',
        extraParams: { code_verifier: request.codeVerifier },
      },
      discovery,
    ).then(
      (token) => {
        const sub = tokenSubject(token.accessToken);
        const offline = token.scope?.split(' ').includes(OFFLINE_ACCESS);
        if (!sub || !token.refreshToken || !offline || !discovery.tokenEndpoint) {
          // Sans jeton hors ligne, la connexion ne survivrait pas à la relance (HL8).
          setError(OFFLINE_ACCESS);
          if (token.refreshToken) revoke(clientId, token.refreshToken, discovery);
          return;
        }
        const previous = getSession().kept ?? null;
        const next = keptSessionAfterSignIn(
          previous,
          sub,
          token.refreshToken,
          discovery.tokenEndpoint,
          tokenMember(token.accessToken),
        );
        const begin = (erase: boolean) => {
          try {
            // Le contenu du précédent est effacé avant tout chargement (HL12).
            if (erase) eraseContent();
          } catch (e) {
            // Contenu du précédent impossible à effacer : personne n'est connecté.
            setError(String(e));
            revoke(clientId, next.refreshToken!, discovery);
            return;
          }
          startSession(next, token).catch((e: unknown) => setError(String(e)));
        };
        switch (signInOutcome(previous?.owner ?? null, sub, pendingCount)) {
          case 'keep':
            begin(false);
            break;
          case 'erase':
            begin(true);
            break;
          case 'confirmErase':
            setPendingSwitch({
              count: pendingCount,
              confirm: () => {
                setPendingSwitch(null);
                begin(true);
              },
              // Retour à l'écran de connexion, sans connecter personne : le jeton obtenu est abandonné.
              cancel: () => {
                setPendingSwitch(null);
                revoke(clientId, next.refreshToken!, discovery);
              },
            });
            break;
        }
      },
      (e: unknown) => setError(String(e)),
    );
    // pendingCount et eraseContent sont lus au moment de la réponse ; ils ne la rejouent pas.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [response, discovery, request, clientId, redirectUri]);

  return {
    /** Connexion gardée pas encore relue sur le téléphone. */
    loading: kept === undefined,
    state: keptSessionState(kept ?? null),
    /** Connexion gardée : l'utilisateur connecté, ou celui dont le contenu est caché après une session expirée. */
    kept: kept ?? null,
    /** Le contenu peut être montré : jeton renouvelé, ou pas de réseau pour l'éprouver. */
    checked,
    ready: !!request,
    login: () => {
      setError(null);
      return promptAsync();
    },
    /** Déconnexion volontaire : la connexion est effacée, et le jeton révoqué si le réseau est là (HL11). */
    logout: () => {
      const refreshToken = kept?.refreshToken;
      if (refreshToken && discovery) revoke(clientId, refreshToken, discovery);
      void endSession();
    },
    pendingSwitch,
    error,
  };
}

/** Révocation du jeton hors ligne auprès de Keycloak ; sans réseau, il est seulement oublié. */
function revoke(clientId: string, token: string, discovery: DiscoveryDocument) {
  if (!discovery.revocationEndpoint) return;
  revokeAsync({ clientId, token }, discovery).catch(() => undefined);
}
