import {
  AGILE_TECHNIQUES_IN_USE,
  type AgileTechniquesInUseBody,
  type AdminRefusal,
  type InstallationSettingRefusal,
  installationSettingRefusalParams,
  isActionRefusal,
  isAdminRefusal,
  isAssistantRefusal,
  isAttachmentRefusal,
  isCommentRefusal,
  isInstallationSettingRefusal,
  isLinkRefusal,
  isNeedRefusal,
  isPageRefusal,
  isPageRevisionRefusal,
  isProposalRefusal,
  isReferenceRefusal,
  isRequirementRefusal,
  isRequirementStatusRefusal,
  isScenarioRefusal,
  isStakeholderRefusal,
  isTeamRefusal,
  isTicketRefusal,
  type MessageKey,
  NOT_CURRENT_TURN,
  type TeamRefusal,
} from '@app/shared';
import { ApiError } from './api';
import { useI18n } from './i18n';

/** Erreur à afficher : gardée sous forme de clé pour suivre un changement de langue. */
export type UiError = { key: MessageKey; params?: Record<string, string | number> } | { raw: string };

export function toUiError(error: unknown): UiError {
  if (error instanceof ApiError) {
    if (isTeamRefusal(error.refusal)) return teamRefusalError(error.refusal);
    // Désactivation de l'Extension Agile refusée : le nombre d'actions concernées (D13).
    if (error.refusal === AGILE_TECHNIQUES_IN_USE) {
      const { count } = error.body as AgileTechniquesInUseBody;
      return { key: 'initiative.refusal.agileTechniquesInUse', params: { count } };
    }
    if (isAdminRefusal(error.refusal)) return adminRefusalError(error.refusal);
    if (isProposalRefusal(error.refusal)) return { key: `proposal.refusal.${error.refusal}` };
    if (isActionRefusal(error.refusal)) return { key: `action.refusal.${error.refusal}` };
    if (isCommentRefusal(error.refusal)) return { key: `comment.refusal.${error.refusal}` };
    if (isAttachmentRefusal(error.refusal)) return { key: `attachment.refusal.${error.refusal}` };    if (isLinkRefusal(error.refusal)) return { key: `link.refusal.${error.refusal}` };
    if (isTicketRefusal(error.refusal)) return { key: `ticket.refusal.${error.refusal}` };
    if (isStakeholderRefusal(error.refusal)) return { key: `stakeholder.refusal.${error.refusal}` };
    if (isNeedRefusal(error.refusal)) return { key: `need.refusal.${error.refusal}` };
    if (isPageRefusal(error.refusal)) return { key: `page.refusal.${error.refusal}` };
    if (isPageRevisionRefusal(error.refusal)) return { key: `pageRevision.refusal.${error.refusal}` };
    if (isReferenceRefusal(error.refusal)) return { key: `reference.refusal.${error.refusal}` };
    // `unfinished` nomme la demande en cours : son texte est composé par assistant.tsx.
    if (isAssistantRefusal(error.refusal) && error.refusal !== 'unfinished') return { key: `assistant.refusal.${error.refusal}` };
    if (error.refusal === NOT_CURRENT_TURN) return { key: 'questioning.refusal.notCurrentTurn' };
    if (isRequirementRefusal(error.refusal)) return { key: `requirement.refusal.${error.refusal}` };
    if (isScenarioRefusal(error.refusal)) return { key: `scenario.refusal.${error.refusal}` };
    if (isRequirementStatusRefusal(error.refusal)) return { key: `requirementStatus.refusal.${error.refusal}` };
    if (isInstallationSettingRefusal(error.refusal)) return installationSettingRefusalError(error.refusal);
    return error.status === 409 ? { key: 'initiatives.codeTaken' } : { key: 'error.http', params: { status: error.status } };
  }
  return { raw: String(error) };
}

/** Refus d'un changement de l'équipe (règles d'équipe de @app/shared). */
export const teamRefusalError = (refusal: TeamRefusal): UiError => ({ key: `team.refusal.${refusal}` });

/** Refus de l'administration des comptes (règles de @app/shared). */
export const adminRefusalError = (refusal: AdminRefusal): UiError => ({ key: `admin.refusal.${refusal}` });

/** Refus d'un Réglage d'installation, avec ses bornes s'il en a (AO53). */
export const installationSettingRefusalError = (refusal: InstallationSettingRefusal): UiError => ({
  key: `installationSetting.refusal.${refusal}`,
  params: installationSettingRefusalParams(refusal),
});

export function ErrorMessage({ error }: { error: UiError | null }) {
  const { t } = useI18n();
  if (!error) return null;
  return <p className="error" role="alert">{'raw' in error ? error.raw : t(error.key, error.params)}</p>;
}
