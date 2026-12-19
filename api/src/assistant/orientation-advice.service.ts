import { Injectable } from '@nestjs/common';
import { isThemeNumber, type OrientationAdviceDto } from '@app/shared';
import { DatabaseService } from '../db/database.service.js';
import { OrientationReadingService } from './orientation-reading.service.js';

/** L'avis d'orientation tel que le lit un membre de l'initiative (AO16, AO18, AO19). */
@Injectable()
export class OrientationAdviceService {
  constructor(
    private readonly database: DatabaseService,
    private readonly reading: OrientationReadingService,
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
        readAt: row.read_at.toISOString(),
        changed: await this.reading.changedIn(tx, initiativeId, row),
        renewable: row.archived_at === null,
        situation: row.situation,
        theme: row.theme,
        themeReason: row.theme_reason,
        toDo: row.to_do,
        proposals: row.proposals,
      };
    });
  }
}
