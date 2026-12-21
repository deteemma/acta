import { Injectable } from '@nestjs/common';
import { type Locale, questioningDataText, type ThemeNumber } from '@app/shared';
import { DatabaseService } from '../db/database.service.js';
import { AssistantContextService, type AuthorAccess, authorAccess } from './assistant-context.service.js';
import { readThemes } from './theme-reading.js';

/** Données d'un tour, telles que le modèle les reçoit, ou les droits perdus de l'auteur. */
export type QuestioningRead = { outcome: 'read'; text: string } | { outcome: Exclude<AuthorAccess, 'ok'> };

/**
 * Données d'une séance (AO37), relues à chaque tour avec les droits de son auteur
 * (ADR-0006), dans une seule transaction. Le texte est assemblé par @app/shared.
 */
@Injectable()
export class QuestioningReadingService {
  constructor(
    private readonly database: DatabaseService,
    private readonly context: AssistantContextService,
  ) {}

  read(authorId: string, initiativeId: string, theme: ThemeNumber, locale: Locale): Promise<QuestioningRead> {
    return this.database.asUser(authorId, async (tx) => {
      const access = await authorAccess(tx, initiativeId, 'conductQuestioningSession');
      if (access !== 'ok') return { outcome: access };
      const context = await this.context.readInitiative(tx, initiativeId, locale);
      const { contents } = await readThemes(tx, initiativeId);
      return { outcome: 'read', text: questioningDataText(locale, context, contents, theme) };
    });
  }
}
