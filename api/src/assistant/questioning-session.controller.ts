import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import {
  type OpenQuestioningSessionDto,
  type SendAnswers,
  sendAnswersSchema,
  type StartQuestioning,
  startQuestioningSchema,
} from '@app/shared';
import { InstallationSettingsService } from '../admin/installation-settings.service.js';
import { type AuthenticatedUser, CurrentUser } from '../auth/authenticated-user.js';
import { RequireInitiativeRole } from '../initiatives/initiative-role.guard.js';
import { ZodValidationPipe } from '../zod-validation.pipe.js';
import { QuestioningSessionService } from './questioning-session.service.js';

/**
 * Séance de questionnement de l'utilisateur sur une initiative (AO33 à AO40, AO57) :
 * la sienne seulement. Sans assistant installé ou sans adresse d'Ollama, ces
 * routes n'existent pas (AO4).
 */
@Controller('initiatives/:initiativeId/questioning-session')
export class QuestioningSessionController {
  constructor(
    private readonly sessions: QuestioningSessionService,
    private readonly installation: InstallationSettingsService,
  ) {}

  @Get()
  @RequireInitiativeRole('viewQuestioningSession')
  async get(
    @CurrentUser() user: AuthenticatedUser,
    @Param('initiativeId', ParseUUIDPipe) initiativeId: string,
  ): Promise<OpenQuestioningSessionDto> {
    await this.installation.requireOrientation();
    return { session: await this.sessions.get(user.id, initiativeId) };
  }

  /** « Être questionné sur ce thème » : rend la séance déjà ouverte s'il y en a une (AO34). */
  @Post()
  @RequireInitiativeRole('conductQuestioningSession')
  async start(
    @CurrentUser() user: AuthenticatedUser,
    @Param('initiativeId', ParseUUIDPipe) initiativeId: string,
    @Body(new ZodValidationPipe(startQuestioningSchema)) body: StartQuestioning,
  ): Promise<OpenQuestioningSessionDto> {
    await this.installation.requireOrientation();
    return { session: await this.sessions.start(user.id, initiativeId, body) };
  }

  /** « Envoyer mes réponses » (AO36). */
  @Post(':sessionId/answers')
  @RequireInitiativeRole('conductQuestioningSession')
  async answer(
    @CurrentUser() user: AuthenticatedUser,
    @Param('initiativeId', ParseUUIDPipe) initiativeId: string,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Body(new ZodValidationPipe(sendAnswersSchema)) body: SendAnswers,
  ): Promise<OpenQuestioningSessionDto> {
    await this.installation.requireOrientation();
    return { session: await this.sessions.answer(user.id, initiativeId, sessionId, body) };
  }

  /** Panneau ouvert, ce qui marque ses tours comme lus (AO40). */
  @Post(':sessionId/open')
  @HttpCode(204)
  @RequireInitiativeRole('viewQuestioningSession')
  async open(
    @CurrentUser() user: AuthenticatedUser,
    @Param('initiativeId', ParseUUIDPipe) initiativeId: string,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
  ): Promise<void> {
    await this.installation.requireOrientation();
    await this.sessions.open(user.id, initiativeId, sessionId);
  }
}
