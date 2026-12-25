// Propositions de l'assistant en cartes (spécification « L'assistant qui oriente le BA »,
// AO21 à AO30) : les mêmes dans l'avis d'orientation et dans la conclusion d'une séance (AO44).
import {
  type AssistantProposal,
  type BabokDto,
  canRejectProposal,
  canRetainProposal,
  findBabokElement,
  pendingCitation,
  type ProposalChoice,
  type ProposalKind,
  type ProposalListDto,
  type ProposalOrigin,
  proposalPrefill,
  rejectedProposalLabel,
  rejectRefusal,
  retainRefusal,
  type Screen,
} from '@app/shared';
import { type ReactNode, useState } from 'react';
import { BabokPreview } from './actions';
import { api } from './api';
import { useDialogs } from './dialogs';
import { ErrorMessage, toUiError, type UiError } from './errors';
import { useI18n } from './i18n';
import type { InitiativeData } from './initiative-tree';
import { useScreens } from './screens';

/** L'avis ou la séance qui porte les propositions. */
type ProposalSource = { adviceId: string } | { sessionId: string };

interface ProposalCardsProps {
  /** Les propositions et les choix faits sur elles. */
  list: ProposalListDto;
  source: ProposalSource;
  data: InitiativeData;
  babok: BabokDto;
  /** Pour la marque « Écartée par vous » (AO28). */
  myId: string | null;
  /** Une proposition vient d'être retenue (AO26), écartée, ou l'on est revenu sur ce choix (AO28) : la liste se relit. */
  onChanged: () => void;
}

/** « Ce que l'assistant propose », une carte par proposition ; rien sans proposition. */
export function ProposalCards(props: ProposalCardsProps) {
  const { t } = useI18n();
  if (props.list.proposals.length === 0) return null;
  return (
    <section>
      <h3>{t('orientation.proposals')}</h3>
      <ul className="orientation-proposals">
        {props.list.proposals.map((proposal, index) => (
          <li key={index}>
            <ProposalCard {...props} proposal={proposal} index={index} />
          </li>
        ))}
      </ul>
    </section>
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
  list,
  source,
  data,
  babok,
  myId,
  onChanged,
}: ProposalCardsProps & { proposal: AssistantProposal; index: number }) {
  const { t, locale } = useI18n();
  const { open } = useDialogs();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<UiError | null>(null);
  const origin: ProposalOrigin = { ...source, index };
  const fields = useProposalFields(proposal, list, data, babok).filter((field) => field.value);
  const retained = list.retained.find((r) => r.index === index);
  const rejected = list.rejected.find((r) => r.index === index);
  const { initiative } = data;
  const archived = initiative.archivedAt != null;
  const choice: ProposalChoice = retained ? 'retained' : rejected ? 'rejected' : null;
  const retainable = retainRefusal(choice) === null && canRetainProposal(initiative.myRole, proposal.kind, { archived });
  // Même droit que pour retenir (AO29) ; « Revenir sur ce choix » aussi.
  const rejectable = rejectRefusal(choice) === null && canRejectProposal(initiative.myRole, proposal.kind, { archived });

  function choose(call: (id: string, origin: ProposalOrigin) => Promise<void>) {
    setBusy(true);
    setError(null);
    call(initiative.id, origin).then(
      () => {
        setBusy(false);
        onChanged();
      },
      (e: unknown) => {
        setBusy(false);
        setError(toUiError(e));
      },
    );
  }

  function retain() {
    const prefilled = proposalPrefill(proposal, list.retained, {
      stakeholderIds: data.stakeholders.map((s) => s.id),
      needIds: data.needs.map((n) => n.id),
      requirementIds: data.requirements.map((r) => r.id),
    });
    const initiativeId = initiative.id;
    switch (prefilled.kind) {
      case 'stakeholder':
        return open({ kind: 'createStakeholder', initiativeId, proposal: { origin, proposal: prefilled, onRetained: onChanged } });
      case 'need':
        return open({ kind: 'createNeed', initiativeId, proposal: { origin, proposal: prefilled, onRetained: onChanged } });
      case 'requirement':
        return open({ kind: 'createRequirement', initiativeId, proposal: { origin, proposal: prefilled, onRetained: onChanged } });
      default:
        return open({ kind: 'createTicket', initiativeId, proposal: { origin, proposal: prefilled, onRetained: onChanged } });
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
      {!retained && !rejected && pendingCitation(proposal, list.retained) && (
        <p className="orientation-why">{t('sessionId' in source ? 'questioning.citesPending' : 'proposal.citesPending')}</p>
      )}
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
 * proposition de la même liste citée y figure par son titre (AO25).
 */
function useProposalFields(
  proposal: AssistantProposal,
  { proposals }: ProposalListDto,
  data: InitiativeData,
  babok: BabokDto,
): { label: string; value: ReactNode }[] {
  const { t } = useI18n();
  const titles = (indexes: readonly number[] = []) => indexes.flatMap((i) => proposals[i]?.title ?? []);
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
