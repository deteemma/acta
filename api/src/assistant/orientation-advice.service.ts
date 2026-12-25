import { Injectable } from '@nestjs/common';
import { isThemeNumber, type OrientationAdviceDto, orientationAdviceRenewable, type RetainedProposalDto } from '@app/shared';
import { sql } from 'kysely';
import { AppConfig } from '../config/app-config.js';
import { DatabaseService, type Tx } from '../db/database.service.js';
import { OrientationReadingService } from './orientation-reading.service.js';
import { rejectedInAdvice } from './rejected-proposals.service.js';

/** L'avis d'orientation tel que le lit un membre de l'initiative (AO16, AO18, AO19, AO26, AO28). */
@Injectable()
export class OrientationAdviceService {
  constructor(
    private readonly database: DatabaseService,
    private readonly reading: OrientationReadingService,
    private readonly config: AppConfig,
  ) {}

  /** Null tant qu'aucun avis n'a réussi (AO20). */
  get(userId: string, initiativeId: string): Promise<OrientationAdviceDto | null> {
    return this.database.asUser(userId, async (tx) => {
      const row = await tx
        .selectFrom('orientation_advice as a')
        .innerJoin('initiative as i', 'i.id', 'a.initiative_id')
        .selectAll('a')
        .select('i.archived_at')
        .where('a.initiative_id', '=', initiativeId)
        .executeTakeFirst();
      // Thème toujours de 1 à 8 (contrainte de la migration 0058).
      if (!row || !isThemeNumber(row.theme)) return null;
      return {
        id: row.id,
        retained: await retainedProposals(tx, row.id),
        rejected: await rejectedInAdvice(tx, row.id),
        readAt: row.read_at.toISOString(),
        changed: await this.reading.changedIn(tx, initiativeId, row),
        // Tentatives du fichier aujourd'hui ; réglables par l'administrateur au ticket 21 (AO53).
        renewable: orientationAdviceRenewable({ archived: row.archived_at !== null, attempts: this.config.attemptPolicy.attempts }),
        situation: row.situation,
        theme: row.theme,
        themeReason: row.theme_reason,
        toDo: row.to_do,
        proposals: row.proposals,
      };
    });
  }
}

/** Propositions retenues de l'avis, avec l'élément créé tant qu'il existe (AO26). */
async function retainedProposals(tx: Tx, adviceId: string): Promise<RetainedProposalDto[]> {
  const rows = await tx
    .selectFrom('orientation_retained_proposal as r')
    .leftJoin('stakeholder as s', 's.id', 'r.element_id')
    .leftJoin('need as n', 'n.id', 'r.element_id')
    .leftJoin('requirement as q', 'q.id', 'r.element_id')
    .leftJoin('ticket as t', 't.id', 'r.element_id')
    .select(['r.proposal_index', 'r.element_id'])
    // Ce qui désigne l'élément : sa référence, ou le nom d'une partie prenante ; null s'il a été supprimé.
    .select(sql<string | null>`coalesce(s.name, n.reference, q.reference, t.reference)`.as('label'))
    .where('r.advice_id', '=', adviceId)
    .orderBy('r.proposal_index')
    .execute();
  return rows.map((r) => ({ index: r.proposal_index, element: r.label === null ? null : { id: r.element_id, label: r.label } }));
}
