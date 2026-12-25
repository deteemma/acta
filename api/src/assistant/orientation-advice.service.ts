import { Injectable } from '@nestjs/common';
import { isThemeNumber, type OrientationAdviceDto, orientationAdviceRenewable } from '@app/shared';
import { InstallationSettingsService } from '../admin/installation-settings.service.js';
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
    private readonly settings: InstallationSettingsService,
  ) {}

  /** Null tant qu'aucun avis n'a réussi (AO20). */
  async get(userId: string, initiativeId: string): Promise<OrientationAdviceDto | null> {
    // Tentatives en vigueur aujourd'hui (AO53) : à 0, aucun nouvel avis n'est annoncé (AO19).
    const { attempts } = await this.settings.attemptPolicy();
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
        renewable: orientationAdviceRenewable({ archived: row.archived_at !== null, attempts }),
        situation: row.situation,
        theme: row.theme,
        themeReason: row.theme_reason,
        toDo: row.to_do,
        proposals: row.proposals,
      };
    });
  }
}
