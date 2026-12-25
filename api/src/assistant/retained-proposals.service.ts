import { Injectable } from '@nestjs/common';
import { type ProposalKind, type ProposalOrigin, type RetainedProposalDto, retainRefusal } from '@app/shared';
import { sql } from 'kysely';
import type { Tx } from '../db/database.service.js';
import { isUniqueViolation } from '../db/pg-errors.js';
import { offeredProposal, proposalRefusal } from './proposal-choice.js';

/** Proposition en train d'être retenue : sa version du guide, à poser sur l'élément, puis la trace à écrire. */
export interface RetainingProposal {
  guideVersion: string;
  /** Une fois l'élément inséré, dans la même transaction (la base le vérifie à la fin, migrations 0060 et 0065). */
  record: (elementId: string) => Promise<void>;
}

/**
 * Retenir une proposition de l'avis d'orientation, ou de la conclusion de sa séance
 * de questionnement (AO26, AO27, AO44) : l'élément est créé par sa route habituelle,
 * avec son droit ; ce service vérifie que la proposition est encore proposée, de la
 * sorte créée, et pas encore retenue, puis garde la trace qui fait passer la carte à
 * « Retenue ».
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
    const { proposal, guideVersion, choice, source } = await offeredProposal(tx, initiativeId, origin);
    if (proposal.kind !== kind) throw proposalRefusal('proposalNotOffered');
    // Déjà retenue, ou écartée, peut-être par un autre membre pendant que le formulaire était ouvert.
    const refusal = retainRefusal(choice);
    if (refusal) throw proposalRefusal(refusal);
    return {
      guideVersion,
      record: async (elementId) => {
        try {
          await source.keepRetained({ kind, guideVersion, elementId });
        } catch (error) {
          // Retenue au même moment par un autre membre.
          if (isUniqueViolation(error)) throw proposalRefusal('proposalAlreadyRetained');
          throw error;
        }
      },
    };
  }
}

/** Propositions retenues, avec l'élément créé tant qu'il existe (AO26). */
async function withElements(tx: Tx, rows: readonly { proposal_index: number; element_id: string }[]): Promise<RetainedProposalDto[]> {
  if (rows.length === 0) return [];
  // Ce qui désigne l'élément : sa référence, ou le nom d'une partie prenante ; aucune ligne s'il a été supprimé.
  const ids = rows.map((row) => row.element_id);
  const { rows: elements } = await sql<{ id: string; label: string }>`
    SELECT id, name AS label FROM stakeholder WHERE id = ANY(${ids}::uuid[])
    UNION ALL SELECT id, reference FROM need WHERE id = ANY(${ids}::uuid[])
    UNION ALL SELECT id, reference FROM requirement WHERE id = ANY(${ids}::uuid[])
    UNION ALL SELECT id, reference FROM ticket WHERE id = ANY(${ids}::uuid[])`.execute(tx);
  return rows.map((row) => ({ index: row.proposal_index, element: elements.find((e) => e.id === row.element_id) ?? null }));
}

/** Propositions retenues de l'avis (AO26). */
export async function retainedInAdvice(tx: Tx, adviceId: string): Promise<RetainedProposalDto[]> {
  const rows = await tx
    .selectFrom('orientation_retained_proposal')
    .select(['proposal_index', 'element_id'])
    .where('advice_id', '=', adviceId)
    .orderBy('proposal_index')
    .execute();
  return withElements(tx, rows);
}

/** Propositions retenues de la conclusion d'une séance, vues de son auteur seul (AO28). */
export async function retainedInSession(tx: Tx, sessionId: string): Promise<RetainedProposalDto[]> {
  const rows = await tx
    .selectFrom('session_retained_proposal')
    .select(['proposal_index', 'element_id'])
    .where('session_id', '=', sessionId)
    .orderBy('proposal_index')
    .execute();
  return withElements(tx, rows);
}
