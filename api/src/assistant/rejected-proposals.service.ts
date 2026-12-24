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
import { sql } from 'kysely';
import { DatabaseService, type Tx } from '../db/database.service.js';
import { lockedProposalChoice, proposalRefusal } from './proposal-choice.js';

/**
 * Écarter une proposition de l'avis d'orientation, ou revenir sur ce choix
 * (AO28 à AO31) : seulement dans l'avis en vigueur, avec le droit de retenir.
 * Ni l'un ni l'autre n'est un changement de l'initiative (AO8) : rien de ce que
 * lit l'avis n'est touché.
 */
@Injectable()
export class RejectedProposalsService {
  constructor(private readonly database: DatabaseService) {}

  /** Déjà écartée : rien ne change. */
  reject(userId: string, role: InitiativeRole, initiativeId: string, origin: ProposalOrigin): Promise<void> {
    return this.database.asUser(userId, async (tx) => {
      const { proposal, guideVersion, choice } = await offeredProposal(tx, role, initiativeId, origin);
      const refusal = rejectRefusal(choice);
      if (refusal) throw proposalRefusal(refusal);
      await tx
        .insertInto('orientation_rejected_proposal')
        .values({
          advice_id: origin.adviceId,
          proposal_index: origin.index,
          initiative_id: initiativeId,
          kind: proposal.kind,
          title: proposal.title,
          guide_version: guideVersion,
        })
        .onConflict((oc) => oc.doNothing())
        .execute();
    });
  }

  /**
   * « Revenir sur ce choix » : la proposition sort de la liste des écartées (AO31),
   * y compris là où un avis précédent l'avait déjà écartée (même sorte, même titre).
   * Pas écartée dans l'avis : rien ne change.
   */
  undoReject(userId: string, role: InitiativeRole, initiativeId: string, origin: ProposalOrigin): Promise<void> {
    return this.database.asUser(userId, async (tx) => {
      const { proposal, choice } = await offeredProposal(tx, role, initiativeId, origin);
      if (choice !== 'rejected') return;
      await tx
        .deleteFrom('orientation_rejected_proposal')
        .where('initiative_id', '=', initiativeId)
        .where('kind', '=', proposal.kind)
        .where(sql<boolean>`lower(title) = lower(${proposal.title})`)
        .execute();
    });
  }
}

/**
 * La proposition, dans l'avis en vigueur de l'initiative, que la personne peut
 * écarter (AO29), et le choix déjà fait ; verrouillée jusqu'à la fin de la transaction.
 */
async function offeredProposal(tx: Tx, role: InitiativeRole, initiativeId: string, origin: ProposalOrigin) {
  const choice = await lockedProposalChoice(tx, origin);
  const advice = await tx
    .selectFrom('orientation_advice')
    .select(['guide_version', 'proposals'])
    .where('id', '=', origin.adviceId)
    .where('initiative_id', '=', initiativeId)
    .executeTakeFirst();
  const proposal: AssistantProposal | undefined = advice?.proposals[origin.index];
  if (!advice || !proposal) throw proposalRefusal('proposalNotOffered');
  // L'archivage est vérifié par la route (rejectProposal).
  if (!canRejectProposal(role, proposal.kind, { archived: false })) throw new ForbiddenException();
  return { proposal, guideVersion: advice.guide_version, choice };
}

/** Propositions écartées de l'avis, par qui et quand (AO28). */
export async function rejectedInAdvice(tx: Tx, adviceId: string): Promise<RejectedProposalDto[]> {
  const rows = await tx
    .selectFrom('orientation_rejected_proposal as r')
    .leftJoin('app_user as u', 'u.id', 'r.rejected_by')
    .select(['r.proposal_index', 'r.rejected_by', 'r.rejected_at', 'u.email', 'u.display_name'])
    .where('r.advice_id', '=', adviceId)
    .orderBy('r.proposal_index')
    .execute();
  return rows.map((r) => ({
    index: r.proposal_index,
    rejectedBy: { userId: r.rejected_by, email: r.email, displayName: r.display_name },
    rejectedAt: r.rejected_at.toISOString(),
  }));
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
