// Onglet « Actions suggérées » du Parcours, ancien encart du tableau de bord
// (ticket 14, ADR-0033). Règles dans
// @app/shared (suggested-actions.ts), calculées par l'API.
import {
  type BabokDto,
  can,
  findBabokElement,
  type InitiativeDto,
  type SuggestedAction,
  suggestedActionInput,
  suggestedActionText,
  SUGGESTED_ACTIONS_SHOWN,
} from '@app/shared';
import { useEffect, useState } from 'react';
import { BabokPreview } from './actions';
import { api } from './api';
import { ErrorMessage, toUiError, type UiError } from './errors';
import { useI18n } from './i18n';
import type { InitiativeData } from './initiative-tree';
import { OrientationAdvice, useOrientationAdvice } from './orientation-advice';
import { useOpenNode } from './references';

/**
 * Contenu de l'onglet : l'avis d'orientation, qui contient alors les actions
 * suggérées (AO18) ; sans avis, les actions suggérées seules (AO20).
 */
export function SuggestedTab({
  data,
  babok,
  myId,
  onActionCreated,
}: {
  data: InitiativeData;
  babok: BabokDto;
  myId: string | null;
  onActionCreated: () => void;
}) {
  const { t } = useI18n();
  const { advice, error, reload } = useOrientationAdvice(data.initiative);
  if (advice === undefined) return <p>{t('common.loading')}</p>;
  const suggestedActions = (title: string) => (
    <SuggestedActions title={title} initiative={data.initiative} babok={babok} onActionCreated={onActionCreated} />
  );
  if (advice) {
    return (
      <OrientationAdvice advice={advice} data={data} babok={babok} myId={myId} onRetained={reload} onRejectionChanged={reload}>
        {suggestedActions(t('orientation.fixedRules'))}
      </OrientationAdvice>
    );
  }
  return (
    <>
      <ErrorMessage error={error} />
      {suggestedActions(t('suggestedActions.title'))}
    </>
  );
}

function SuggestedActions({
  title: sectionTitle,
  initiative,
  babok,
  onActionCreated,
}: {
  title: string;
  /** Relue après chaque écriture qui peut faire naître ou disparaître une suggestion : l'encart se recharge. */
  initiative: InitiativeDto;
  babok: BabokDto;
  onActionCreated: () => void;
}) {
  const { t, locale } = useI18n();
  const openNode = useOpenNode();
  const [suggestions, setSuggestions] = useState<SuggestedAction[] | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<UiError | null>(null);

  const load = () => api.listSuggestedActions(initiative.id).then(setSuggestions, (e: unknown) => setError(toUiError(e)));

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initiative]);

  // G4 : masqué sur une initiative archivée.
  const state = { archived: initiative.archivedAt != null };
  if (state.archived || !suggestions) return null;
  // G3 : les lecteurs voient l'encart, sans bouton.
  const canCreate = can(initiative.myRole, 'editActions', state);
  const canDismiss = can(initiative.myRole, 'dismissSuggestedActions', state);

  async function create(suggestion: SuggestedAction) {
    setBusy(true);
    setError(null);
    try {
      const { title } = suggestedActionText(babok, locale, suggestion);
      const action = await api.createAction(initiative.id, suggestedActionInput(suggestion, title));
      onActionCreated();
      openNode(initiative.id, { kind: 'ticket', id: action.id });
    } catch (e) {
      setError(toUiError(e));
      // La situation a pu changer entre-temps (refus `suggestionNotOffered`).
      void load();
    } finally {
      setBusy(false);
    }
  }

  async function dismiss(suggestion: SuggestedAction) {
    setBusy(true);
    setError(null);
    try {
      await api.dismissSuggestedAction(initiative.id, suggestion.key);
      await load();
    } catch (e) {
      setError(toUiError(e));
    } finally {
      setBusy(false);
    }
  }

  const shown = showAll ? suggestions : suggestions.slice(0, SUGGESTED_ACTIONS_SHOWN);
  return (
    <>
      <h3 className="group-title">{sectionTitle}</h3>
      <section className="suggested-actions" aria-label={sectionTitle}>
        <ErrorMessage error={error} />
        {suggestions.length === 0 && <p>{t('suggestedActions.empty')}</p>}
        <ul className="links">
          {shown.map((suggestion) => {
            const { title, justification } = suggestedActionText(babok, locale, suggestion);
            const task = findBabokElement(babok, suggestion.taskId);
            return (
              <li key={suggestion.key}>
                <strong>{title}</strong>
                <small>{justification}</small>
                {task && (
                  <span className="suggested-action-task">
                    <BabokPreview element={task} />
                  </span>
                )}
                {(canCreate || canDismiss) && (
                  <div className="suggested-action-buttons">
                    {canCreate && (
                      <button type="button" disabled={busy} onClick={() => void create(suggestion)}>
                        {t('suggestedActions.create')}
                      </button>
                    )}
                    {canDismiss && (
                      <button type="button" className="ghost" disabled={busy} onClick={() => void dismiss(suggestion)}>
                        {t('suggestedActions.dismiss')}
                      </button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        {suggestions.length > SUGGESTED_ACTIONS_SHOWN && (
          <button type="button" className="link show-more" onClick={() => setShowAll((v) => !v)}>
            {showAll ? t('suggestedActions.showLess') : t('suggestedActions.showAll', { count: suggestions.length })}
          </button>
        )}
      </section>
    </>
  );
}
