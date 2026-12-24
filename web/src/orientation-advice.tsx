// Avis d'orientation de l'assistant, dans l'onglet « Actions suggérées » du
// Parcours (spécification « L'assistant qui oriente le BA », AO17 à AO20 ;
// variante C de la maquette) ; ses propositions se retiennent (AO25, AO26). Le
// même pour tous les membres ; le texte garde sa langue de rédaction, les
// libellés suivent celle du lecteur (AO14).
import {
  type AssistantProposal,
  type BabokDto,
  canRejectProposal,
  canRetainProposal,
  findBabokElement,
  type InitiativeDto,
  type OrientationAdviceDto,
  orientationReadLabel,
  pendingCitation,
  type ProposalKind,
  type ProposalChoice,
  proposalPrefill,
  rejectedProposalLabel,
  rejectRefusal,
  retainRefusal,
  type Screen,
  suggestedActionText,
  themeName,
} from '@app/shared';
import { RefreshCw, Sparkles } from 'lucide-react';
import { type ReactNode, useCallback, useEffect, useState } from 'react';
import { BabokPreview } from './actions';
import { api } from './api';
import { isOrientationOffered } from './auth';
import { useDialogs } from './dialogs';
import { ErrorMessage, toUiError, type UiError } from './errors';
import { useI18n } from './i18n';
import type { InitiativeData } from './initiative-tree';
import { QuestioningButton, useQuestioningSession } from './questioning-session';
import { useScreens } from './screens';

/**
 * Dernier avis d'orientation de l'initiative, relu quand elle change (AO19) ou
 * par `reload` (proposition retenue, AO26) : undefined tant qu'il se charge, null
 * sans avis ou sans cette fonction (AO4, AO20).
 */
export function useOrientationAdvice(initiative: InitiativeDto): {
  advice: OrientationAdviceDto | null | undefined;
  error: UiError | null;
  reload: () => void;
} {
  const [loaded, setLoaded] = useState<{ initiativeId: string; advice: OrientationAdviceDto | null; error: UiError | null } | null>(null);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const offered = isOrientationOffered();
  useEffect(() => {
    if (!offered) return;
    let current = true;
    const initiativeId = initiative.id;
    api.getOrientationAdvice(initiativeId).then(
      ({ advice }) => current && setLoaded({ initiativeId, advice, error: null }),
      (e: unknown) => current && setLoaded({ initiativeId, advice: null, error: toUiError(e) }),
    );
    return () => {
      current = false;
    };
  }, [initiative, offered, version]);
  if (!offered) return { advice: null, error: null, reload };
  // Relu après une proposition retenue : l'avis affiché reste en place pendant la lecture.
  if (loaded?.initiativeId !== initiative.id) return { advice: undefined, error: null, reload };
  return { ...loaded, reload };
}

/** L'avis complet ; `children` : les actions suggérées des règles fixes, sous « Ce qui est à faire » (AO18). */
export function OrientationAdvice({
  advice,
  data,
  babok,
  myId,
  onRetained,
  onRejectionChanged,
  children,
}: {
  advice: OrientationAdviceDto;
  data: InitiativeData;
  babok: BabokDto;
  /** Pour la marque « Écartée par vous » (AO28). */
  myId: string | null;
  /** Une proposition vient d'être retenue : l'avis se relit (AO26). */
  onRetained: () => void;
  /** Une proposition vient d'être écartée, ou l'on est revenu sur ce choix : l'avis se relit (AO28). */
  onRejectionChanged: () => void;
  children: ReactNode;
}) {
  const { t, locale } = useI18n();
  const { goTo } = useScreens();
  const initiativeId = data.initiative.id;
  const questioning = useQuestioningSession(initiativeId);
  return (
    <article className="orientation" aria-label={t('orientation.kicker')}>
      <header className="orientation-head">
        <span className="assistant-advice-kicker">
          <Sparkles aria-hidden="true" /> {t('orientation.kicker')}
        </span>
        <small className="muted">{orientationReadLabel(locale, new Date(advice.readAt), new Date())}</small>
      </header>
      {advice.changed && (
        <p className="assistant-warning assistant-changed">
          <RefreshCw aria-hidden="true" />
          <span>
            {t('orientation.changed')} {advice.renewable && t('orientation.nextNight')}
          </span>
        </p>
      )}
      <div className="orientation-summary">
        <section>
          <h3>{t('orientation.situation')}</h3>
          <p className="orientation-text">{advice.situation}</p>
        </section>
        <section className="orientation-theme">
          <h3>{t('orientation.theme')}</h3>
          <p className="orientation-theme-name">
            <span className="theme-number is-used">{advice.theme}</span> <strong>{themeName(locale, advice.theme)}</strong>
          </p>
          <p className="orientation-text">{advice.themeReason}</p>
          <div className="questioning-actions">
            <button type="button" onClick={() => void goTo({ kind: 'theme', initiativeId, theme: advice.theme })}>
              {t('theme.openThis')}
            </button>
            {/* La séance s'ouvre sur l'écran du thème désigné (AO35). */}
            <QuestioningButton initiative={data.initiative} theme={advice.theme} state={questioning} />
          </div>
        </section>
      </div>
      <div className="orientation-table">
        <section>
          <h3>{t('orientation.toDo')}</h3>
          <ul className="orientation-to-do">
            {advice.toDo.map(({ taskId, text, suggestedAction }, index) => {
              const task = findBabokElement(babok, taskId);
              return (
                <li key={index}>
                  {task && <BabokPreview element={task} />}
                  <p className="orientation-text">{text}</p>
                  {suggestedAction && (
                    <small className="muted">
                      {t('orientation.matchesSuggested', {
                        title: suggestedActionText(babok, locale, suggestedAction).title,
                        rule: suggestedAction.rule,
                      })}
                    </small>
                  )}
                </li>
              );
            })}
          </ul>
          {children}
        </section>
        {advice.proposals.length > 0 && (
          <section>
            <h3>{t('orientation.proposals')}</h3>
            <ul className="orientation-proposals">
              {advice.proposals.map((proposal, index) => (
                <li key={index}>
                  <ProposalCard
                    proposal={proposal}
                    index={index}
                    advice={advice}
                    data={data}
                    babok={babok}
                    myId={myId}
                    onRetained={onRetained}
                    onRejectionChanged={onRejectionChanged}
                  />
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      <p className="assistant-nature">{t('orientation.nature')}</p>
    </article>
  );
}

/** Rappel sur l'écran du thème désigné (AO20). */
export function DesignatedThemeReminder({ advice }: { advice: OrientationAdviceDto }) {
  const { t } = useI18n();
  return (
    <p className="orientation-reminder">
      <span className="assistant-advice-kicker">
        <Sparkles aria-hidden="true" /> {t('orientation.themeBadge')}
      </span>{' '}
      <span>{advice.themeReason}</span>
    </p>
  );
}

/**
 * Proposition en carte (AO21) : sorte, titre, texte, champs remplis et
 * justification, un champ vide ne s'affiche pas (AO24) ; puis « Retenir » et
 * « Écarter » ; ou « Retenue » et l'élément créé (AO26) ; ou, la carte grisée,
 * « Écartée par… » et « Revenir sur ce choix » (AO28). Une proposition écartée
 * ne se retient qu'après être revenu sur ce choix.
 */
function ProposalCard({
  proposal,
  index,
  advice,
  data,
  babok,
  myId,
  onRetained,
  onRejectionChanged,
}: {
  proposal: AssistantProposal;
  index: number;
  advice: OrientationAdviceDto;
  data: InitiativeData;
  babok: BabokDto;
  myId: string | null;
  onRetained: () => void;
  onRejectionChanged: () => void;
}) {
  const { t, locale } = useI18n();
  const { open } = useDialogs();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<UiError | null>(null);
  const fields = useProposalFields(proposal, advice, data, babok).filter((field) => field.value);
  const retained = advice.retained.find((r) => r.index === index);
  const rejected = advice.rejected.find((r) => r.index === index);
  const { initiative } = data;
  const archived = initiative.archivedAt != null;
  const choice: ProposalChoice = retained ? 'retained' : rejected ? 'rejected' : null;
  const retainable = retainRefusal(choice) === null && canRetainProposal(initiative.myRole, proposal.kind, { archived });
  // Même droit que pour retenir (AO29) ; « Revenir sur ce choix » aussi.
  const rejectable = rejectRefusal(choice) === null && canRejectProposal(initiative.myRole, proposal.kind, { archived });

  function choose(call: (id: string, adviceId: string, index: number) => Promise<void>) {
    setBusy(true);
    setError(null);
    call(initiative.id, advice.id, index).then(
      () => {
        setBusy(false);
        onRejectionChanged();
      },
      (e: unknown) => {
        setBusy(false);
        setError(toUiError(e));
      },
    );
  }

  function retain() {
    const prefilled = proposalPrefill(proposal, advice.retained, {
      stakeholderIds: data.stakeholders.map((s) => s.id),
      needIds: data.needs.map((n) => n.id),
      requirementIds: data.requirements.map((r) => r.id),
    });
    const origin = { adviceId: advice.id, index };
    const initiativeId = initiative.id;
    switch (prefilled.kind) {
      case 'stakeholder':
        return open({ kind: 'createStakeholder', initiativeId, proposal: { origin, proposal: prefilled, onRetained } });
      case 'need':
        return open({ kind: 'createNeed', initiativeId, proposal: { origin, proposal: prefilled, onRetained } });
      case 'requirement':
        return open({ kind: 'createRequirement', initiativeId, proposal: { origin, proposal: prefilled, onRetained } });
      default:
        return open({ kind: 'createTicket', initiativeId, proposal: { origin, proposal: prefilled, onRetained } });
    }
  }

  return (
    <article className={rejected ? 'orientation-proposal is-rejected' : 'orientation-proposal'}>
      <header>
        <span className="badge">{t(`proposalKind.${proposal.kind}`)}</span> <strong>{proposal.title}</strong>
      </header>
      {proposal.text && <p className="orientation-text">{proposal.text}</p>}
      {fields.length > 0 && (
        <dl>
          {fields.map(({ label, value }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {proposal.justification && (
        <p className="orientation-why">
          <em>{t('proposal.why')}</em> {proposal.justification}
        </p>
      )}
      {!retained && !rejected && pendingCitation(proposal, advice.retained) && <p className="orientation-why">{t('proposal.citesPending')}</p>}
      <ErrorMessage error={error} />
      {rejected ? (
        <p className="orientation-retained">
          <span>{rejectedProposalLabel(locale, rejected, myId ?? '', new Date())}</span>
          {rejectable && (
            <button type="button" className="link" disabled={busy} onClick={() => choose(api.undoRejectProposal)}>
              {t('proposal.undoReject')}
            </button>
          )}
        </p>
      ) : retained ? (
        <p className="orientation-retained">
          <span className="badge">{t('proposal.retained')}</span>{' '}
          {retained.element ? (
            <RetainedElementLink kind={proposal.kind} initiativeId={initiative.id} element={retained.element} />
          ) : (
            <small className="muted">{t('proposal.elementDeleted')}</small>
          )}
        </p>
      ) : (
        (retainable || rejectable) && (
          <div className="questioning-actions">
            {retainable && (
              <button type="button" disabled={busy} onClick={retain}>
                {t('proposal.retain')}
              </button>
            )}
            {rejectable && (
              <button type="button" disabled={busy} onClick={() => choose(api.rejectProposal)}>
                {t('proposal.reject')}
              </button>
            )}
          </div>
        )
      )}
    </article>
  );
}

/** L'élément créé en retenant la proposition, par sa référence ou son nom (AO26). */
function RetainedElementLink({
  kind,
  initiativeId,
  element,
}: {
  kind: ProposalKind;
  initiativeId: string;
  element: { id: string; label: string };
}) {
  const { goTo } = useScreens();
  const screen = (): Screen => {
    switch (kind) {
      case 'stakeholder':
        return { kind: 'stakeholder', initiativeId, stakeholderId: element.id, tab: 'sheet' };
      case 'need':
        return { kind: 'need', initiativeId, needId: element.id, tab: 'sheet' };
      case 'requirement':
        return { kind: 'requirement', initiativeId, requirementId: element.id, tab: 'sheet' };
      default:
        return { kind: 'ticket', initiativeId, ticketId: element.id, tab: 'sheet' };
    }
  };
  return (
    <button type="button" className="link" onClick={() => void goTo(screen())}>
      {element.label}
    </button>
  );
}

/**
 * Champs propres à la sorte ; un élément cité supprimé depuis n'y est plus. Une
 * proposition du même avis citée y figure par son titre (AO25).
 */
function useProposalFields(
  proposal: AssistantProposal,
  advice: OrientationAdviceDto,
  data: InitiativeData,
  babok: BabokDto,
): { label: string; value: ReactNode }[] {
  const { t } = useI18n();
  const titles = (indexes: readonly number[] = []) => indexes.flatMap((i) => advice.proposals[i]?.title ?? []);
  const list = (labels: readonly string[], cited?: readonly number[]) => [...labels, ...titles(cited)].join(', ');
  const stakeholders = (ids: readonly string[], cited?: readonly number[]) =>
    list(
      ids.flatMap((id) => data.stakeholders.find((s) => s.id === id)?.name ?? []),
      cited,
    );
  const element = (id: string | null) => {
    const found = id ? findBabokElement(babok, id) : undefined;
    return found && <BabokPreview element={found} />;
  };
  const requirement = (id: string | null, cited: number | undefined) =>
    data.requirements.find((r) => r.id === id)?.reference ?? titles(cited === undefined ? [] : [cited])[0];
  switch (proposal.kind) {
    case 'stakeholder':
      return [
        { label: t('proposal.roles'), value: proposal.roles.map((role) => t(`stakeholderRole.${role}`)).join(', ') },
        { label: t('stakeholder.influence'), value: proposal.influence && t(`stakeholderLevel.${proposal.influence}`) },
        { label: t('stakeholder.interest'), value: proposal.interest && t(`stakeholderLevel.${proposal.interest}`) },
      ];
    case 'need':
      return [
        { label: t('need.nature'), value: proposal.nature && t(`needNature.${proposal.nature}`) },
        { label: t('proposal.origin'), value: stakeholders(proposal.stakeholderIds, proposal.stakeholderProposals) },
      ];
    case 'requirement':
      return [
        { label: t('requirement.type'), value: proposal.type && t(`requirementType.${proposal.type}`) },
        {
          label: t('requirement.needs'),
          value: list(
            proposal.needIds.flatMap((id) => data.needs.find((n) => n.id === id)?.reference ?? []),
            proposal.needProposals,
          ),
        },
        { label: t('requirement.parent'), value: requirement(proposal.parentId, proposal.parentProposal) },
        { label: t('assistantContext.sources'), value: stakeholders(proposal.stakeholderIds, proposal.stakeholderProposals) },
      ];
    case 'question':
      return [
        { label: t('ticket.questionedStakeholders'), value: stakeholders(proposal.stakeholderIds, proposal.stakeholderProposals) },
      ];
    case 'risk':
      return [
        { label: t('ticket.probability'), value: proposal.probability && t(`riskLevel.${proposal.probability}`) },
        { label: t('ticket.impact'), value: proposal.impact && t(`riskLevel.${proposal.impact}`) },
      ];
    case 'action':
      return [
        { label: t('action.task'), value: element(proposal.taskId) },
        { label: t('action.technique'), value: element(proposal.techniqueId) },
      ];
  }
}
