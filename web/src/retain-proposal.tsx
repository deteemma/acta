// Retenir une proposition de l'assistant (spécification « L'assistant qui oriente
// le BA », AO26, AO27 ; maquette, ticket 07, points 5, 6 et 8) : le formulaire de
// création habituel, prérempli, avec sa phrase d'introduction, la mention
// « proposé par l'assistant » et « Annuler » ; puis la mention, fixe, sur l'élément créé.
import type { AssistantProposal, ProposalKind, ProposalOrigin } from '@app/shared';
import { Sparkles } from 'lucide-react';
import { useI18n } from './i18n';

/** Proposition que « Retenir » transmet au formulaire de création, déjà préremplie (proposalPrefill). */
export interface RetainingProposal<K extends ProposalKind = ProposalKind> {
  origin: ProposalOrigin;
  proposal: Extract<AssistantProposal, { kind: K }>;
  /** Enregistrée : l'avis se recharge, la carte passe à « Retenue ». */
  onRetained: () => void;
}

/** En tête du formulaire prérempli (AO26). */
export function ProposalFormIntro() {
  const { t } = useI18n();
  return <p className="muted">{t('proposal.formIntro')}</p>;
}

/** Mention fixe « proposé par l'assistant », dans le formulaire prérempli et sur l'élément créé (AO26, AO27). */
export function ProposedByAssistant() {
  const { t } = useI18n();
  return (
    <p className="proposed-by-assistant">
      <Sparkles aria-hidden="true" /> {t('proposal.proposedByAssistant')}
    </p>
  );
}

/** « Annuler » du formulaire prérempli : ne crée rien et ramène à l'avis, avec l'alerte si la saisie a changé (AO26). */
export function ProposalCancel({ onCancel }: { onCancel: () => void }) {
  const { t } = useI18n();
  return (
    <button type="button" className="ghost" onClick={onCancel}>
      {t('common.cancel')}
    </button>
  );
}
