import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import type { AssistantProposal, ProposalKind, ProposalOrigin, ProposalRefusal } from '@app/shared';
import type { Tx } from '../db/database.service.js';
import { isUniqueViolation } from '../db/pg-errors.js';

/** Proposition en train d'être retenue : sa version du guide, à poser sur l'élément, puis la trace à écrire. */
export interface RetainingProposal {
  guideVersion: string;
  /** Une fois l'élément inséré, dans la même transaction (la base le vérifie à la fin, migration 0060). */
  record: (elementId: string) => Promise<void>;
}

const proposalRefusal = (refusal: ProposalRefusal) =>
  refusal === 'proposalAlreadyRetained'
    ? new ConflictException({ statusCode: 409, refusal })
    : new BadRequestException({ statusCode: 400, refusal });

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
