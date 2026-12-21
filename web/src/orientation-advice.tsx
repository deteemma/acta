// Avis d'orientation de l'assistant, dans l'onglet « Actions suggérées » du
// Parcours (spécification « L'assistant qui oriente le BA », AO17 à AO20 ;
// variante C de la maquette). Le même pour tous les membres ; le texte garde sa
// langue de rédaction, les libellés suivent celle du lecteur (AO14).
import {
  type AssistantProposal,
  type BabokDto,
  findBabokElement,
  type InitiativeDto,
  type OrientationAdviceDto,
  orientationReadLabel,
  suggestedActionText,
  themeName,
} from '@app/shared';
import { RefreshCw, Sparkles } from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';
import { BabokPreview } from './actions';
import { api } from './api';
import { isOrientationOffered } from './auth';
import { toUiError, type UiError } from './errors';
import { useI18n } from './i18n';
import type { InitiativeData } from './initiative-tree';
import { QuestioningButton, useQuestioningSession } from './questioning-session';
import { useScreens } from './screens';

/**
 * Dernier avis d'orientation de l'initiative, relu quand elle change (AO19) :
 * undefined tant qu'il se charge, null sans avis ou sans cette fonction (AO4, AO20).
 */
export function useOrientationAdvice(initiative: InitiativeDto): { advice: OrientationAdviceDto | null | undefined; error: UiError | null } {
  const [loaded, setLoaded] = useState<{ initiativeId: string; advice: OrientationAdviceDto | null; error: UiError | null } | null>(null);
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
  }, [initiative, offered]);
  if (!offered) return { advice: null, error: null };
  if (loaded?.initiativeId !== initiative.id) return { advice: undefined, error: null };
  return loaded;
}

/** L'avis complet ; `children` : les actions suggérées des règles fixes, sous « Ce qui est à faire » (AO18). */
export function OrientationAdvice({
  advice,
  data,
  babok,
  children,
}: {
  advice: OrientationAdviceDto;
  data: InitiativeData;
  babok: BabokDto;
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
                  <ProposalCard proposal={proposal} data={data} babok={babok} />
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

/** Proposition en carte (AO21) : sorte, titre, texte, champs remplis et justification ; un champ vide ne s'affiche pas (AO24). */
function ProposalCard({ proposal, data, babok }: { proposal: AssistantProposal; data: InitiativeData; babok: BabokDto }) {
  const { t } = useI18n();
  const fields = useProposalFields(proposal, data, babok).filter((field) => field.value);
  return (
    <article className="orientation-proposal">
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
    </article>
  );
}

/** Champs propres à la sorte ; un élément cité supprimé depuis n'y est plus. */
function useProposalFields(proposal: AssistantProposal, data: InitiativeData, babok: BabokDto): { label: string; value: ReactNode }[] {
  const { t } = useI18n();
  const stakeholders = (ids: readonly string[]) =>
    ids.flatMap((id) => data.stakeholders.find((s) => s.id === id)?.name ?? []).join(', ');
  const element = (id: string | null) => {
    const found = id ? findBabokElement(babok, id) : undefined;
    return found && <BabokPreview element={found} />;
  };
  const requirement = (id: string | null) => data.requirements.find((r) => r.id === id)?.reference;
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
        { label: t('proposal.origin'), value: stakeholders(proposal.stakeholderIds) },
      ];
    case 'requirement':
      return [
        { label: t('requirement.type'), value: proposal.type && t(`requirementType.${proposal.type}`) },
        {
          label: t('requirement.needs'),
          value: proposal.needIds.flatMap((id) => data.needs.find((n) => n.id === id)?.reference ?? []).join(', '),
        },
        { label: t('requirement.parent'), value: requirement(proposal.parentId) },
        { label: t('assistantContext.sources'), value: stakeholders(proposal.stakeholderIds) },
      ];
    case 'question':
      return [{ label: t('ticket.questionedStakeholders'), value: stakeholders(proposal.stakeholderIds) }];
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
