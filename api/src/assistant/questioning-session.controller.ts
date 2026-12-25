import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import {
  concludeSessionSchema,
  type EndedSessionDto,
  type InitiativeRole,
  type OpenQuestioningSessionDto,
  type ResendTurn,
  resendTurnSchema,
  type SendAnswers,
  sendAnswersSchema,
  type StartQuestioning,
  startQuestioningSchema,
} from '@app/shared';
import { InstallationSettingsService } from '../admin/installation-settings.service.js';
import { type AuthenticatedUser, CurrentUser } from '../auth/authenticated-user.js';
import { CurrentInitiativeRole, RequireInitiativeRole } from '../initiatives/initiative-role.guard.js';
import { ZodValidationPipe } from '../zod-validation.pipe.js';
import { QuestioningSessionService } from './questioning-session.service.js';
import { RejectedProposalsService } from './rejected-proposals.service.js';

/**
 * Séances de questionnement de l'utilisateur sur une initiative (AO33 à AO45, AO48, AO57) :
 * les siennes seulement. Sans assistant installé ou sans adresse d'Ollama, ces
 * routes n'existent pas (AO4).
 */
@Controller('initiatives/:initiativeId/questioning-session')
export class QuestioningSessionController {
  constructor(
    private readonly sessions: QuestioningSessionService,
    private readonly rejections: RejectedProposalsService,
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

  /** Ses séances conclues ou abandonnées sur l'initiative, pour les relire (décisions du 25.12.2026). */
  @Get('ended')
  @RequireInitiativeRole('viewQuestioningSession')
  async listEnded(
    @CurrentUser() user: AuthenticatedUser,
    @Param('initiativeId', ParseUUIDPipe) initiativeId: string,
  ): Promise<EndedSessionDto[]> {
    await this.installation.requireOrientation();
    return this.sessions.listEnded(user.id, initiativeId);
  }

  /** Une de ses séances, terminée comprise ; null si elle n'est pas la sienne ou n'existe plus. */
  @Get(':sessionId')
  @RequireInitiativeRole('viewQuestioningSession')
  async getById(
    @CurrentUser() user: AuthenticatedUser,
    @Param('initiativeId', ParseUUIDPipe) initiativeId: string,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
  ): Promise<OpenQuestioningSessionDto> {
    await this.installation.requireOrientation();
    return { session: await this.sessions.getById(user.id, initiativeId, sessionId) };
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
    return { session: await this.sessions.answer(user.id, initiativeId, sessionId, body, 'turn') };
  }

  /** « Conclure maintenant », avec les réponses en cours (AO36). */
  @Post(':sessionId/conclusion')
  @RequireInitiativeRole('conductQuestioningSession')
  async conclude(
    @CurrentUser() user: AuthenticatedUser,
    @Param('initiativeId', ParseUUIDPipe) initiativeId: string,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Body(new ZodValidationPipe(concludeSessionSchema)) body: SendAnswers,
  ): Promise<OpenQuestioningSessionDto> {
    await this.installation.requireOrientation();
    return { session: await this.sessions.answer(user.id, initiativeId, sessionId, body, 'conclusion') };
  }

  /** « Renvoyer » le tour ou la conclusion qui n'a pas abouti, ou conclure à la place du tour (AO42). */
  @Post(':sessionId/resend')
  @RequireInitiativeRole('conductQuestioningSession')
  async resend(
    @CurrentUser() user: AuthenticatedUser,
    @Param('initiativeId', ParseUUIDPipe) initiativeId: string,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Body(new ZodValidationPipe(resendTurnSchema)) body: ResendTurn,
  ): Promise<OpenQuestioningSessionDto> {
    await this.installation.requireOrientation();
    return { session: await this.sessions.resend(user.id, initiativeId, sessionId, body) };
  }

  /** « Abandonner la séance » (AO41). */
  @Post(':sessionId/abandon')
  @HttpCode(204)
  @RequireInitiativeRole('abandonQuestioningSession')
  async abandon(
    @CurrentUser() user: AuthenticatedUser,
    @Param('initiativeId', ParseUUIDPipe) initiativeId: string,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
  ): Promise<void> {
    await this.installation.requireOrientation();
    await this.sessions.abandon(user.id, initiativeId, sessionId);
  }

  /** « Effacer la séance », définitivement (AO45). */
  @Delete(':sessionId')
  @HttpCode(204)
  @RequireInitiativeRole('eraseQuestioningSession')
  async erase(
    @CurrentUser() user: AuthenticatedUser,
    @Param('initiativeId', ParseUUIDPipe) initiativeId: string,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
  ): Promise<void> {
    await this.installation.requireOrientation();
    await this.sessions.erase(user.id, initiativeId, sessionId);
  }

  /** Écarter une proposition de sa conclusion (AO28, AO32). */
  @Put(':sessionId/proposals/:index/rejection')
  @HttpCode(204)
  @RequireInitiativeRole('rejectProposal')
  async reject(
    @CurrentUser() user: AuthenticatedUser,
    @CurrentInitiativeRole() role: InitiativeRole,
    @Param('initiativeId', ParseUUIDPipe) initiativeId: string,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Param('index', ParseIntPipe) index: number,
  ): Promise<void> {
    await this.installation.requireOrientation();
    await this.rejections.reject(user.id, role, initiativeId, { sessionId, index });
  }

  /** « Revenir sur ce choix » (AO28, AO32). */
  @Delete(':sessionId/proposals/:index/rejection')
  @HttpCode(204)
  @RequireInitiativeRole('rejectProposal')
  async undoReject(
    @CurrentUser() user: AuthenticatedUser,
    @CurrentInitiativeRole() role: InitiativeRole,
    @Param('initiativeId', ParseUUIDPipe) initiativeId: string,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Param('index', ParseIntPipe) index: number,
  ): Promise<void> {
    await this.installation.requireOrientation();
    await this.rejections.undoReject(user.id, role, initiativeId, { sessionId, index });
  }

  /** « Effacer » sous la note de séance (AO48). */
  @Delete(':sessionId/note')
  @HttpCode(204)
  @RequireInitiativeRole('eraseSessionNote')
  async eraseNote(
    @CurrentUser() user: AuthenticatedUser,
    @Param('initiativeId', ParseUUIDPipe) initiativeId: string,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
  ): Promise<void> {
    await this.installation.requireOrientation();
    await this.sessions.eraseNote(user.id, initiativeId, sessionId);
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
