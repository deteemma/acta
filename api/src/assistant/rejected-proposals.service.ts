import { ForbiddenException, Injectable } from '@nestjs/common';
import { type AssistantProposal, canRejectProposal, type InitiativeRole, type RejectedProposal, type RejectedProposalDto } from '@app/shared';
import { DatabaseService, type Tx } from '../db/database.service.js';
import { lockProposal, proposalRefusal } from './retained-proposals.service.js';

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
  reject(userId: string, role: InitiativeRole, initiativeId: string, adviceId: string, index: number): Promise<void> {
    return this.database.asUser(userId, async (tx) => {
      const { proposal, guideVersion } = await offeredProposal(tx, role, initiativeId, adviceId, index);
      const retained = await tx
        .selectFrom('orientation_retained_proposal')
        .select('proposal_index')
        .where('advice_id', '=', adviceId)
        .where('proposal_index', '=', index)
        .executeTakeFirst();
      if (retained) throw proposalRefusal('proposalAlreadyRetained');
      await tx
        .insertInto('orientation_rejected_proposal')
        .values({
          advice_id: adviceId,
          proposal_index: index,
          initiative_id: initiativeId,
          kind: proposal.kind,
          title: proposal.title,
          guide_version: guideVersion,
        })
        .onConflict((oc) => oc.doNothing())
        .execute();
    });
  }

  /** « Revenir sur ce choix » : la proposition sort de la liste des écartées (AO31). Pas écartée : rien ne change. */
  undo(userId: string, role: InitiativeRole, initiativeId: string, adviceId: string, index: number): Promise<void> {
    return this.database.asUser(userId, async (tx) => {
      await offeredProposal(tx, role, initiativeId, adviceId, index);
      await tx.deleteFrom('orientation_rejected_proposal').where('advice_id', '=', adviceId).where('proposal_index', '=', index).execute();
    });
  }
}

/**
 * La proposition, dans l'avis en vigueur de l'initiative, que la personne peut
 * écarter (AO29) ; verrouillée jusqu'à la fin de la transaction.
 */
async function offeredProposal(
  tx: Tx,
  role: InitiativeRole,
  initiativeId: string,
  adviceId: string,
  index: number,
): Promise<{ proposal: AssistantProposal; guideVersion: string }> {
  await lockProposal(tx, adviceId, index);
  const advice = await tx
    .selectFrom('orientation_advice')
    .select(['guide_version', 'proposals'])
    .where('id', '=', adviceId)
    .where('initiative_id', '=', initiativeId)
    .executeTakeFirst();
  const proposal: AssistantProposal | undefined = advice?.proposals[index];
  if (!advice || !proposal) throw proposalRefusal('proposalNotOffered');
  // L'archivage est vérifié par la route (rejectProposal).
  if (!canRejectProposal(role, proposal.kind, { archived: false })) throw new ForbiddenException();
  return { proposal, guideVersion: advice.guide_version };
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
