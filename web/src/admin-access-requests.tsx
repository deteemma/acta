// Onglet « Demandes d'accès » de l'administration (ADR-0026, connexion-externe
// ticket 02) : accepter, refuser, supprimer. Les décisions proposées et les
// refus suivent @app/shared (access-requests.ts).
import {
  type AccessRequestDecision,
  type AccessRequestDto,
  type AccessRequestListDto,
  decisionsFor,
  isIdentityProvider,
  isAdminRefusal,
} from '@app/shared';
import { TriangleAlert } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from './api';
import { adminRefusalError, ErrorMessage, toUiError, type UiError } from './errors';
import { useI18n } from './i18n';
import { formatDateTime } from './team-section';

/**
 * Prévient qu'une décision vient d'être prise : le compteur du menu (CE12) et
 * l'onglet « Comptes », qui reçoit le nouvel Utilisateur (CE14), se rechargent.
 */
const decided = new EventTarget();

/** Appelle `listener` après chaque décision sur une Demande d'accès. */
export function useAccessRequestDecided(listener: () => unknown): void {
  useEffect(() => {
    const handler = () => void listener();
    decided.addEventListener('decided', handler);
    return () => decided.removeEventListener('decided', handler);
  }, [listener]);
}

/**
 * Nombre de demandes en attente, pour l'entrée « Administration » du menu
 * (CE12) ; null tant qu'il n'est pas connu, ou pour un non-administrateur.
 */
export function usePendingAccessRequests(isAdmin: boolean): number | null {
  const [count, setCount] = useState<number | null>(null);
  // Sans réponse, le compteur garde ce qu'il montrait.
  const load = useCallback(() => {
    if (isAdmin) void api.listAccessRequests().then((list) => setCount(list.pending.length), () => undefined);
  }, [isAdmin]);
  useEffect(load, [load]);
  useAccessRequestDecided(load);
  return isAdmin ? count : null;
}

/** Pastille du nombre de demandes en attente, seulement s'il y en a (CE12). */
export function PendingCount({ count }: { count: number | null }) {
  const { t } = useI18n();
  if (!count) return null;
  const label = t('admin.accessRequests.count', { count });
  return (
    <span className="assistant-count-unread" title={label}>
      <span aria-hidden="true">{count}</span>
      <span className="visually-hidden">{label}</span>
    </span>
  );
}

function accessRequestError(error: unknown): UiError {
  if (error instanceof ApiError && isAdminRefusal(error.refusal)) return adminRefusalError(error.refusal);
  return toUiError(error);
}

export function AccessRequestsSection({ onCount }: { onCount: (count: number) => void }) {
  const { t } = useI18n();
  const [list, setList] = useState<AccessRequestListDto | null>(null);
  const [error, setError] = useState<UiError | null>(null);
  const [done, setDone] = useState<string | null>(null);
  // Demande dont la suppression attend confirmation.
  const [confirming, setConfirming] = useState<string | null>(null);

  const load = useCallback(() => api.listAccessRequests().then(setList, (e: unknown) => setError(accessRequestError(e))), []);
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    if (list) onCount(list.pending.length);
  }, [list, onCount]);

  async function decide(request: AccessRequestDto, decision: AccessRequestDecision) {
    setConfirming(null);
    setDone(null);
    try {
      await api.decideAccessRequest(request.accountId, decision);
      setError(null);
      if (decision === 'accept') setDone(t('admin.accessRequests.accepted', { name: requesterName(request) }));
    } catch (e) {
      setError(accessRequestError(e));
    }
    // Après un succès comme après un refus (décision concurrente) : la liste à jour.
    await load();
    decided.dispatchEvent(new Event('decided'));
  }

  const item = (request: AccessRequestDto) => (
    <AccessRequestItem
      key={request.accountId}
      request={request}
      confirming={confirming === request.accountId}
      onConfirm={(ask) => setConfirming(ask ? request.accountId : null)}
      onDecide={(decision) => void decide(request, decision)}
    />
  );

  return (
    <section>
      <h2 className="visually-hidden">{t('admin.accessRequests')}</h2>
      <p>
        <small>{t('admin.accessRequestsHint')}</small>
      </p>
      <ErrorMessage error={error} />
      {done && <p className="notice">{done}</p>}
      {list === null ? (
        !error && <p>{t('common.loading')}</p>
      ) : (
        <>
          <h3>{t('admin.accessRequests.pending')}</h3>
          {list.pending.length === 0 ? (
            <p>{t('admin.accessRequests.empty')}</p>
          ) : (
            <ul className="links dense-list team-members">{list.pending.map(item)}</ul>
          )}
          {list.refused.length > 0 && (
            <>
              <h3>{t('admin.accessRequests.refused')}</h3>
              <ul className="links dense-list team-members">{list.refused.map(item)}</ul>
            </>
          )}
        </>
      )}
    </section>
  );
}

const requesterName = (request: AccessRequestDto) => request.displayName || request.email || request.accountId;

function AccessRequestItem({
  request,
  confirming,
  onConfirm,
  onDecide,
}: {
  request: AccessRequestDto;
  confirming: boolean;
  onConfirm: (ask: boolean) => void;
  onDecide: (decision: AccessRequestDecision) => void;
}) {
  const { t, locale } = useI18n();
  const decisions = decisionsFor(request.status);
  const confirmId = `access-request-delete-${request.accountId}`;
  return (
    <li>
      <span>
        {request.displayName && <>{request.displayName} </>}
        <small>
          ({request.email}
          {' · '}
          {isIdentityProvider(request.provider) ? t(`provider.${request.provider}`) : request.provider}
          {' · '}
          {t('admin.accessRequests.requested', { date: formatDateTime(locale, request.createdAt) })})
        </small>
        {request.decidedAt && (
          <small>
            {' '}
            {t('admin.accessRequests.refusedBy', {
              date: formatDateTime(locale, request.decidedAt),
              name: request.decidedByName ?? '',
            })}
          </small>
        )}
        {request.provider === 'microsoft' && (
          <small className="ticket-warning" role="note">
            <br />
            <TriangleAlert aria-hidden="true" />
            {t('admin.accessRequests.microsoftWarning')}
          </small>
        )}
      </span>
      {confirming ? (
        <span role="alertdialog" aria-labelledby={confirmId} className="confirm team-controls">
          <span id={confirmId}>{t('admin.accessRequests.deleteConfirm', { email: request.email ?? requesterName(request) })}</span>
          <button type="button" autoFocus onClick={() => onConfirm(false)}>
            {t('common.cancel')}
          </button>
          <button type="button" className="danger" onClick={() => onDecide('delete')}>
            {t('admin.accessRequests.deleteConfirmButton')}
          </button>
        </span>
      ) : (
        <span className="team-controls">
          {decisions.includes('accept') && (
            <button type="button" className="primary" onClick={() => onDecide('accept')}>
              {t('admin.accessRequests.accept')}
            </button>
          )}
          {decisions.includes('refuse') && (
            <button type="button" onClick={() => onDecide('refuse')}>
              {t('admin.accessRequests.refuse')}
            </button>
          )}
          {decisions.includes('delete') && (
            <button type="button" className="danger" onClick={() => onConfirm(true)}>
              {t('admin.accessRequests.delete')}
            </button>
          )}
        </span>
      )}
    </li>
  );
}
