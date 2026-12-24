import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import type { AssistantProposal, ProposalKind, ProposalOrigin, ProposalRefusal } from '@app/shared';
import { sql } from 'kysely';
import type { Tx } from '../db/database.service.js';
import { isUniqueViolation } from '../db/pg-errors.js';

/** Proposition en train d'être retenue : sa version du guide, à poser sur l'élément, puis la trace à écrire. */
export interface RetainingProposal {
  guideVersion: string;
  /** Une fois l'élément inséré, dans la même transaction (la base le vérifie à la fin, migration 0060). */
  record: (elementId: string) => Promise<void>;
}

/** Refus d'une proposition (AO26, AO28) : 400 si elle n'est plus dans l'avis, 409 si un autre choix a été fait. */
export const proposalRefusal = (refusal: ProposalRefusal) =>
  refusal === 'proposalNotOffered'
    ? new BadRequestException({ statusCode: 400, refusal })
    : new ConflictException({ statusCode: 409, refusal });

/**
 * Retenir et écarter la même proposition au même moment : le second attend le
 * premier, puis voit son choix (AO26, AO28). Verrou levé à la fin de la transaction.
 */
export async function lockProposal(tx: Tx, adviceId: string, index: number): Promise<void> {
  await sql`SELECT pg_advisory_xact_lock(hashtextextended(${`${adviceId}:${index}`}, 0))`.execute(tx);
}

/**
 * Retenir une proposition de l'avis d'orientation (AO26, AO27) : l'élément est
 * créé par sa route habituelle, avec son droit ; ce service vérifie que la
 * proposition est bien dans l'avis en vigueur, de la sorte créée, et pas encore
 * retenue, puis garde la trace qui fait passer la carte à « Retenue ».
 */
@Injectable()
export class RetainedProposalsService {
  /** Null sans proposition : création à la main. Une sorte nulle (type sans proposition) refuse toute proposition. */
  async prepare(
    tx: Tx,
    initiativeId: string,
    origin: ProposalOrigin | undefined,
    kind: ProposalKind | null,
  ): Promise<RetainingProposal | null> {
    if (!origin) return null;
    if (!kind) throw proposalRefusal('proposalNotOffered');
    await lockProposal(tx, origin.adviceId, origin.index);
    const advice = await tx
      .selectFrom('orientation_advice')
      .select(['guide_version', 'proposals'])
      .where('id', '=', origin.adviceId)
      .where('initiative_id', '=', initiativeId)
      .executeTakeFirst();
    const proposal: AssistantProposal | undefined = advice?.proposals[origin.index];
    if (!advice || proposal?.kind !== kind) throw proposalRefusal('proposalNotOffered');
    const retained = await tx
      .selectFrom('orientation_retained_proposal')
      .select('element_id')
      .where('advice_id', '=', origin.adviceId)
      .where('proposal_index', '=', origin.index)
      .executeTakeFirst();
    if (retained) throw proposalRefusal('proposalAlreadyRetained');
    const rejected = await tx
      .selectFrom('orientation_rejected_proposal')
      .select('proposal_index')
      .where('advice_id', '=', origin.adviceId)
      .where('proposal_index', '=', origin.index)
      .executeTakeFirst();
    // Écartée, peut-être par un autre membre pendant que le formulaire était ouvert (AO28).
    if (rejected) throw proposalRefusal('proposalRejected');
    const guideVersion = advice.guide_version;
    return {
      guideVersion,
      record: async (elementId) => {
        try {
          await tx
            .insertInto('orientation_retained_proposal')
            .values({
              advice_id: origin.adviceId,
              proposal_index: origin.index,
              initiative_id: initiativeId,
              kind,
              guide_version: guideVersion,
              element_id: elementId,
            })
            .execute();
        } catch (error) {
          // Retenue au même moment par un autre membre.
          if (isUniqueViolation(error)) throw proposalRefusal('proposalAlreadyRetained');
          throw error;
        }
      },
    };
  }
}
