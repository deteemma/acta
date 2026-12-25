// Choix fait sur une proposition de l'assistant (AO26, AO28) : commun à « Retenir »
// (RetainedProposalsService) et à « Écarter » (RejectedProposalsService), pour les
// propositions de l'avis d'orientation et pour celles de la conclusion d'une séance
// de questionnement (AO44), chacune avec ses tables.
import { BadRequestException, ConflictException } from '@nestjs/common';
import { type AssistantProposal, type ProposalChoice, proposalChoice, type ProposalKind, type ProposalOrigin, type ProposalRefusal } from '@app/shared';
import { sql } from 'kysely';
import type { Tx } from '../db/database.service.js';

/** Refus d'une proposition : 400 si elle n'est plus proposée, 409 si un autre choix a été fait. */
export const proposalRefusal = (refusal: ProposalRefusal) =>
  refusal === 'proposalNotOffered' || refusal === 'proposalSessionErased'
    ? new BadRequestException({ statusCode: 400, refusal })
    : new ConflictException({ statusCode: 409, refusal });

/** Ce que garde un choix : la sorte de la proposition et la version du guide qui l'a écrite (AO51). */
interface ChosenProposal {
  kind: ProposalKind;
  guideVersion: string;
}

/** Une proposition, là où elle est faite, et les traces de son choix. */
interface ProposalSource {
  /** Propositions de l'avis en vigueur, ou de la conclusion de sa propre séance ; undefined si elles ne sont plus là. */
  offered(): Promise<{ proposals: AssistantProposal[]; guideVersion: string } | undefined>;
  choice(): Promise<ProposalChoice>;
  keepRetained(chosen: ChosenProposal & { elementId: string }): Promise<unknown>;
  /** Déjà écartée : rien ne change. */
  keepRejected(chosen: ChosenProposal & { title: string }): Promise<unknown>;
  /** Retire la proposition de toute la liste des écartées (AO31, AO32) : même sorte, même titre. */
  forgetRejected(chosen: { kind: ProposalKind; title: string }): Promise<unknown>;
}

const sameTitle = (title: string) => sql<boolean>`lower(title) = lower(${title})`;

/** L'avis d'orientation en vigueur : choix visibles de tous les membres (AO28). */
const adviceSource = (tx: Tx, initiativeId: string, adviceId: string, index: number): ProposalSource => {
  const row = { advice_id: adviceId, proposal_index: index, initiative_id: initiativeId };
  const chosen = async (table: 'orientation_retained_proposal' | 'orientation_rejected_proposal') =>
    (await tx.selectFrom(table).select('proposal_index').where('advice_id', '=', adviceId).where('proposal_index', '=', index).executeTakeFirst()) !== undefined;
  return {
    offered: async () => {
      const advice = await tx
        .selectFrom('orientation_advice')
        .select(['guide_version', 'proposals'])
        .where('id', '=', adviceId)
        .where('initiative_id', '=', initiativeId)
        .executeTakeFirst();
      return advice && { proposals: advice.proposals, guideVersion: advice.guide_version };
    },
    choice: async () => proposalChoice({ retained: await chosen('orientation_retained_proposal'), rejected: await chosen('orientation_rejected_proposal') }),
    keepRetained: ({ kind, guideVersion, elementId }) =>
      tx.insertInto('orientation_retained_proposal').values({ ...row, kind, guide_version: guideVersion, element_id: elementId }).execute(),
    keepRejected: ({ kind, guideVersion, title }) =>
      tx
        .insertInto('orientation_rejected_proposal')
        .values({ ...row, kind, title, guide_version: guideVersion })
        .onConflict((oc) => oc.doNothing())
        .execute(),
    forgetRejected: ({ kind, title }) =>
      tx
        .deleteFrom('orientation_rejected_proposal')
        .where('initiative_id', '=', initiativeId)
        .where('kind', '=', kind)
        .where(sameTitle(title))
        .execute(),
  };
};

/** La conclusion d'une séance : la RLS n'en montre, ni n'en laisse toucher, que celles de l'utilisateur (AO28, AO32). */
const sessionSource = (tx: Tx, initiativeId: string, sessionId: string, index: number): ProposalSource => {
  const row = { session_id: sessionId, proposal_index: index, initiative_id: initiativeId };
  const chosen = async (table: 'session_retained_proposal' | 'session_rejected_proposal') =>
    (await tx.selectFrom(table).select('proposal_index').where('session_id', '=', sessionId).where('proposal_index', '=', index).executeTakeFirst()) !== undefined;
  return {
    offered: async () => {
      const conclusion = await tx
        .selectFrom('questioning_turn')
        .select(['guide_version', 'proposals'])
        .where('session_id', '=', sessionId)
        .where('initiative_id', '=', initiativeId)
        .where('kind', '=', 'conclusion')
        .where('status', '=', 'answered')
        .executeTakeFirst();
      // Toujours remplis pour une conclusion reçue (contraintes des migrations 0059 et 0065).
      return conclusion?.proposals && conclusion.guide_version
        ? { proposals: conclusion.proposals, guideVersion: conclusion.guide_version }
        : undefined;
    },
    choice: async () => proposalChoice({ retained: await chosen('session_retained_proposal'), rejected: await chosen('session_rejected_proposal') }),
    keepRetained: ({ kind, guideVersion, elementId }) =>
      tx.insertInto('session_retained_proposal').values({ ...row, kind, guide_version: guideVersion, element_id: elementId }).execute(),
    keepRejected: ({ kind, guideVersion, title }) =>
      tx
        .insertInto('session_rejected_proposal')
        .values({ ...row, kind, title, guide_version: guideVersion })
        .onConflict((oc) => oc.doNothing())
        .execute(),
    forgetRejected: ({ kind, title }) =>
      tx
        .deleteFrom('session_rejected_proposal')
        .where('initiative_id', '=', initiativeId)
        .where('kind', '=', kind)
        .where(sameTitle(title))
        .execute(),
  };
};

/**
 * La proposition, là où elle est encore proposée, et le choix déjà fait. Verrouillée
 * jusqu'à la fin de la transaction : retenir et écarter la même proposition au même
 * moment, le second attend le premier, puis voit son choix.
 */
export async function offeredProposal(tx: Tx, initiativeId: string, origin: ProposalOrigin) {
  const inAdvice = 'adviceId' in origin;
  const id = inAdvice ? origin.adviceId : origin.sessionId;
  await sql`SELECT pg_advisory_xact_lock(hashtextextended(${`${id}:${origin.index}`}, 0))`.execute(tx);
  const source = (inAdvice ? adviceSource : sessionSource)(tx, initiativeId, id, origin.index);
  const offered = await source.offered();
  const proposal = offered?.proposals[origin.index];
  if (!offered) throw proposalRefusal(inAdvice ? 'proposalNotOffered' : 'proposalSessionErased');
  if (!proposal) throw proposalRefusal('proposalNotOffered');
  return { proposal, guideVersion: offered.guideVersion, choice: await source.choice(), source };
}
