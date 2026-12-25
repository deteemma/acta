// Choix fait sur une proposition de l'avis d'orientation (AO26, AO28) : commun à
// « Retenir » (RetainedProposalsService) et à « Écarter » (RejectedProposalsService).
import { BadRequestException, ConflictException } from '@nestjs/common';
import type { ProposalChoice, ProposalOrigin, ProposalRefusal } from '@app/shared';
import { sql } from 'kysely';
import type { Tx } from '../db/database.service.js';

/** Refus d'une proposition : 400 si elle n'est plus dans l'avis, 409 si un autre choix a été fait. */
export const proposalRefusal = (refusal: ProposalRefusal) =>
  refusal === 'proposalNotOffered'
    ? new BadRequestException({ statusCode: 400, refusal })
    : new ConflictException({ statusCode: 409, refusal });

/**
 * Le choix déjà fait sur la proposition, après l'avoir verrouillée jusqu'à la fin
 * de la transaction : retenir et écarter la même proposition au même moment, le
 * second attend le premier, puis voit son choix.
 */
export async function lockedProposalChoice(tx: Tx, { adviceId, index }: ProposalOrigin): Promise<ProposalChoice> {
  await sql`SELECT pg_advisory_xact_lock(hashtextextended(${`${adviceId}:${index}`}, 0))`.execute(tx);
  const retained = await tx
    .selectFrom('orientation_retained_proposal')
    .select('proposal_index')
    .where('advice_id', '=', adviceId)
    .where('proposal_index', '=', index)
    .executeTakeFirst();
  if (retained) return 'retained';
  const rejected = await tx
    .selectFrom('orientation_rejected_proposal')
    .select('proposal_index')
    .where('advice_id', '=', adviceId)
    .where('proposal_index', '=', index)
    .executeTakeFirst();
  return rejected ? 'rejected' : null;
}
