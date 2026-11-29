import { Body, Controller, Get, NotFoundException, Put } from '@nestjs/common';
import {
  APP_ADMIN_ROLE,
  type AssistantSettings,
  type AssistantStatisticsDto,
  assistantSettingsInputSchema,
} from '@app/shared';
import { type AuthenticatedUser, CurrentUser, RequireAppRole } from '../auth/authenticated-user.js';
import { AppConfig } from '../config/app-config.js';
import { ZodValidationPipe } from '../zod-validation.pipe.js';
import { AdminAssistantService } from './admin-assistant.service.js';

/**
 * Onglet « Assistant » de l'administration (AS32 à AS34, AS40) : réservé à
 * l'administrateur ; une valeur hors bornes, ou un délai approfondi inférieur au
 * délai rapide, est refusé (400). Sans assistant installé, ces routes n'existent pas (AS25).
 */
@Controller('admin/assistant')
@RequireAppRole(APP_ADMIN_ROLE)
export class AdminAssistantController {
  constructor(
    private readonly assistant: AdminAssistantService,
    private readonly config: AppConfig,
  ) {}

  @Get('settings')
  settings(@CurrentUser() user: AuthenticatedUser): Promise<AssistantSettings> {
    this.requireInstalled();
    return this.assistant.settings(user.id);
  }

  @Put('settings')
  setSettings(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(assistantSettingsInputSchema)) body: AssistantSettings,
  ): Promise<AssistantSettings> {
    this.requireInstalled();
    return this.assistant.setSettings(user.id, body);
  }

  @Get('statistics')
  statistics(@CurrentUser() user: AuthenticatedUser): Promise<AssistantStatisticsDto> {
    this.requireInstalled();
    return this.assistant.statistics(user.id);
  }

  private requireInstalled(): void {
    if (!this.config.assistant) throw new NotFoundException();
  }
}
