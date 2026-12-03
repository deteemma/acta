import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import {
  type AssistantRequestDto,
  type CreateAssistantRequest,
  createAssistantRequestSchema,
  type UnreadAdviceListDto,
} from '@app/shared';
import { type AuthenticatedUser, CurrentUser } from '../auth/authenticated-user.js';
import { InstallationSettingsService } from '../admin/installation-settings.service.js';
import { RequireInitiativeRole } from '../initiatives/initiative-role.guard.js';
import { ZodValidationPipe } from '../zod-validation.pipe.js';
import { AssistantRequestsService } from './assistant-requests.service.js';

/**
 * Demandes à l'assistant sur une initiative (AS1, AS9, AS40) : tout membre, lecteur
 * et initiative archivée compris, pose une demande et voit les siennes seulement.
 * Sans assistant installé, ces routes n'existent pas (AS25).
 */
@Controller('initiatives/:initiativeId/assistant-requests')
export class AssistantRequestsController {
  constructor(
    private readonly requests: AssistantRequestsService,
    private readonly installation: InstallationSettingsService,
  ) {}

  @Get()
  @RequireInitiativeRole('viewAssistantRequests')
  async list(
    @CurrentUser() user: AuthenticatedUser,
    @Param('initiativeId', ParseUUIDPipe) initiativeId: string,
  ): Promise<AssistantRequestDto[]> {
    await this.installation.requireAssistantInstalled();
    return this.requests.list(user.id, initiativeId);
  }

  @Post()
  @RequireInitiativeRole('askAssistant')
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Param('initiativeId', ParseUUIDPipe) initiativeId: string,
    @Body(new ZodValidationPipe(createAssistantRequestSchema)) body: CreateAssistantRequest,
  ): Promise<AssistantRequestDto> {
    await this.installation.requireAssistantInstalled();
    return this.requests.create(user.id, initiativeId, body);
  }

  /** Annuler sa demande non terminée (AS6) ; seul l'auteur la voit, donc l'annule (AS9). */
  @Post(':requestId/cancel')
  @RequireInitiativeRole('cancelAssistantRequest')
  async cancel(
    @CurrentUser() user: AuthenticatedUser,
    @Param('initiativeId', ParseUUIDPipe) initiativeId: string,
    @Param('requestId', ParseUUIDPipe) requestId: string,
  ): Promise<AssistantRequestDto> {
    await this.installation.requireAssistantInstalled();
    return this.requests.cancel(user.id, initiativeId, requestId);
  }

  /** Ouvrir la carte de son avis, ce qui le marque comme lu (AS23) ; seul l'auteur la voit (AS9). */
  @Post(':requestId/open')
  @HttpCode(204)
  @RequireInitiativeRole('openAssistantAdvice')
  async open(
    @CurrentUser() user: AuthenticatedUser,
    @Param('initiativeId', ParseUUIDPipe) initiativeId: string,
    @Param('requestId', ParseUUIDPipe) requestId: string,
  ): Promise<void> {
    await this.installation.requireAssistantInstalled();
    await this.requests.open(user.id, initiativeId, requestId);
  }

  /** Effacer définitivement sa demande, annulée d'abord si elle n'est pas terminée (AS9). */
  @Delete(':requestId')
  @HttpCode(204)
  @RequireInitiativeRole('eraseAssistantRequest')
  async erase(
    @CurrentUser() user: AuthenticatedUser,
    @Param('initiativeId', ParseUUIDPipe) initiativeId: string,
    @Param('requestId', ParseUUIDPipe) requestId: string,
  ): Promise<void> {
    await this.installation.requireAssistantInstalled();
    await this.requests.erase(user.id, initiativeId, requestId);
  }

  /** « Effacer toutes mes demandes de cette initiative » (AS9) : les siennes seulement. */
  @Delete()
  @HttpCode(204)
  @RequireInitiativeRole('eraseAssistantRequest')
  async eraseAll(
    @CurrentUser() user: AuthenticatedUser,
    @Param('initiativeId', ParseUUIDPipe) initiativeId: string,
  ): Promise<void> {
    await this.installation.requireAssistantInstalled();
    await this.requests.erase(user.id, initiativeId);
  }
}

/**
 * Compteur global des avis non lus (AS23), toutes initiatives confondues : les
 * siens seulement, sur les initiatives dont on est encore membre (RLS). Hors de
 * toute initiative, donc sans garde d'initiative, comme les alertes. Sans
 * assistant installé, la route n'existe pas (AS25).
 */
@Controller('assistant-requests')
export class UnreadAdviceController {
  constructor(
    private readonly requests: AssistantRequestsService,
    private readonly installation: InstallationSettingsService,
  ) {}

  @Get('unread')
  async unread(@CurrentUser() user: AuthenticatedUser): Promise<UnreadAdviceListDto> {
    await this.installation.requireAssistantInstalled();
    return this.requests.unread(user.id);
  }
}
