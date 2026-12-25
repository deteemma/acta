import { ForbiddenException, Injectable } from '@nestjs/common';
import {
  type AssistantProposal,
  canRejectProposal,
  type InitiativeRole,
  type ProposalOrigin,
  type RejectedProposal,
  type RejectedProposalDto,
  rejectRefusal,
} from '@app/shared';
import { DatabaseService, type Tx } from '../db/database.service.js';
import { offeredProposal, proposalRefusal } from './proposal-choice.js';

/**
 * Écarter une proposition de l'avis d'orientation en vigueur (AO28 à AO31) ou de la
 * conclusion de sa séance (AO32), ou revenir sur ce choix, avec le droit de retenir.
 * Ni l'un ni l'autre n'est un changement de l'initiative (AO8) : rien de ce que
 * lit l'avis n'est touché.
 */
@Injectable()
export class RejectedProposalsService {
  constructor(private readonly database: DatabaseService) {}

  /** Déjà écartée : rien ne change. */
  reject(userId: string, role: InitiativeRole, initiativeId: string, origin: ProposalOrigin): Promise<void> {
    return this.database.asUser(userId, async (tx) => {
      const { proposal, guideVersion, choice, source } = await offeredProposal(tx, initiativeId, origin);
      requireRejectable(role, proposal);
      const refusal = rejectRefusal(choice);
      if (refusal) throw proposalRefusal(refusal);
      await source.keepRejected({ kind: proposal.kind, title: proposal.title, guideVersion });
    });
  }

  /**
   * « Revenir sur ce choix » : la proposition sort de la liste des écartées de
   * l'initiative (AO31), ou de celle de ce BA (AO32), y compris là où un avis ou une
   * séance précédente l'avait déjà écartée (même sorte, même titre). Pas écartée
   * ici : rien ne change.
   */
  undoReject(userId: string, role: InitiativeRole, initiativeId: string, origin: ProposalOrigin): Promise<void> {
    return this.database.asUser(userId, async (tx) => {
      const { proposal, choice, source } = await offeredProposal(tx, initiativeId, origin);
      requireRejectable(role, proposal);
      if (choice === 'rejected') await source.forgetRejected(proposal);
    });
  }
}

/** Même droit que pour retenir (AO29) ; l'archivage est vérifié par la route (rejectProposal). */
function requireRejectable(role: InitiativeRole, proposal: AssistantProposal): void {
  if (!canRejectProposal(role, proposal.kind, { archived: false })) throw new ForbiddenException();
}

interface RejectionRow {
  proposal_index: number;
  user_id: string;
  rejected_at: Date;
  email: string | null;
  display_name: string | null;
}
const toDto = (r: RejectionRow): RejectedProposalDto => ({
  index: r.proposal_index,
  rejectedBy: { userId: r.user_id, email: r.email, displayName: r.display_name },
  rejectedAt: r.rejected_at.toISOString(),
});

/** Propositions écartées de l'avis, par qui et quand (AO28). */
export async function rejectedInAdvice(tx: Tx, adviceId: string): Promise<RejectedProposalDto[]> {
  const rows = await tx
    .selectFrom('orientation_rejected_proposal as r')
    .leftJoin('app_user as u', 'u.id', 'r.rejected_by')
    .select(['r.proposal_index', 'r.rejected_by as user_id', 'r.rejected_at', 'u.email', 'u.display_name'])
    .where('r.advice_id', '=', adviceId)
    .orderBy('r.proposal_index')
    .execute();
  return rows.map(toDto);
}

/** Propositions écartées de la conclusion d'une séance, par son auteur, seul à les voir (AO28). */
export async function rejectedInSession(tx: Tx, sessionId: string): Promise<RejectedProposalDto[]> {
  const rows = await tx
    .selectFrom('session_rejected_proposal as r')
    .leftJoin('app_user as u', 'u.id', 'r.author_id')
    .select(['r.proposal_index', 'r.author_id as user_id', 'r.rejected_at', 'u.email', 'u.display_name'])
    .where('r.session_id', '=', sessionId)
    .orderBy('r.proposal_index')
    .execute();
  return rows.map(toDto);
}

/** Liste des écartées de l'initiative, depuis le début, sans limite, dans l'ordre où elles l'ont été (AO31). */
export function initiativeRejectedProposals(tx: Tx, initiativeId: string): Promise<RejectedProposal[]> {
  return tx
    .selectFrom('orientation_rejected_proposal')
    .select(['kind', 'title'])
    .where('initiative_id', '=', initiativeId)
    .orderBy('rejected_at')
    .orderBy('advice_id')
    .orderBy('proposal_index')
    .execute();
}

/** Écartées par l'auteur dans ses séances sur cette initiative, dans l'ordre où elles l'ont été (AO32). */
export function authorRejectedProposals(tx: Tx, authorId: string, initiativeId: string): Promise<RejectedProposal[]> {
  return tx
    .selectFrom('session_rejected_proposal')
    .select(['kind', 'title'])
    .where('author_id', '=', authorId)
    .where('initiative_id', '=', initiativeId)
    .orderBy('rejected_at')
    .orderBy('session_id')
    .orderBy('proposal_index')
    .execute();
}
