import { Injectable } from '@nestjs/common';
import { isThemeNumber, type OrientationAdviceDto, orientationAdviceRenewable } from '@app/shared';
import { AppConfig } from '../config/app-config.js';
import { DatabaseService } from '../db/database.service.js';
import { OrientationReadingService } from './orientation-reading.service.js';
import { rejectedInAdvice } from './rejected-proposals.service.js';
import { retainedInAdvice } from './retained-proposals.service.js';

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
        retained: await retainedInAdvice(tx, row.id),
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
