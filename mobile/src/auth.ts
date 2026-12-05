// Connexion OIDC (code + PKCE) dans le navigateur du système (ADR-0005), avec
// un jeton hors ligne de Keycloak gardé sur le téléphone (HL8).
import { keptSessionState, signInOutcome } from '@app/shared';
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
import { endSession, getKeptSession, loadSession, startSession, subscribeSession, tokenSubject } from './session';

WebBrowser.maybeCompleteAuthSession();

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
  const kept = useSyncExternalStore(subscribeSession, getKeptSession);
  useEffect(() => {
    void loadSession(clientId);
  }, [clientId]);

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
    { clientId, redirectUri, scopes: ['openid', 'profile', 'email', 'offline_access'], usePKCE: true },
    discovery,
  );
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
        if (!sub || !token.refreshToken || !discovery.tokenEndpoint) {
          setError('jeton hors ligne absent de la réponse de Keycloak');
          return;
        }
        const refreshToken = token.refreshToken;
        const previous = getKeptSession() ?? null;
        const begin = () =>
          startSession(
            {
              owner: sub,
              refreshToken,
              tokenEndpoint: discovery.tokenEndpoint!,
              // Même utilisateur : sa dernière admission reste valable jusqu'à la relecture.
              admission: previous?.owner === sub ? previous.admission : null,
            },
            token.accessToken,
            Date.now() + (token.expiresIn ?? 300) * 1000,
          ).catch((e: unknown) => setError(String(e)));
        switch (signInOutcome(previous?.owner ?? null, sub, pendingCount)) {
          case 'keep':
            void begin();
            break;
          case 'erase':
            // Le contenu du précédent est effacé avant tout chargement (HL12).
            eraseContent();
            void begin();
            break;
          case 'confirmErase':
            setPendingSwitch({
              count: pendingCount,
              confirm: () => {
                setPendingSwitch(null);
                eraseContent();
                void begin();
              },
              // Retour à l'écran de connexion, sans connecter personne : le jeton obtenu est abandonné.
              cancel: () => {
                setPendingSwitch(null);
                revoke(clientId, refreshToken, discovery);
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
    /** Utilisateur connecté, ou dont le contenu est caché après une session expirée. */
    kept: kept ?? null,
    ready: !!request,
    login: () => {
      setError(null);
      return promptAsync();
    },
    /** Déconnexion volontaire : la connexion est effacée et le jeton révoqué si le réseau est là (HL11). */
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
