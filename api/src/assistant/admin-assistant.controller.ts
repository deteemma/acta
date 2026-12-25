import { Body, Controller, Get, Put } from '@nestjs/common';
import {
  APP_ADMIN_ROLE,
  type AssistantSettings,
  type AssistantStatisticsDto,
  assistantSettingsInputSchema,
  type OrientationStatisticsDto,
} from '@app/shared';
import { type AuthenticatedUser, CurrentUser, RequireAppRole } from '../auth/authenticated-user.js';
import { InstallationSettingsService } from '../admin/installation-settings.service.js';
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
    private readonly installation: InstallationSettingsService,
  ) {}

  @Get('settings')
  async settings(@CurrentUser() user: AuthenticatedUser): Promise<AssistantSettings> {
    await this.installation.requireAssistantInstalled();
    return this.assistant.settings(user.id);
  }

  @Put('settings')
  async setSettings(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(assistantSettingsInputSchema)) body: AssistantSettings,
  ): Promise<AssistantSettings> {
    await this.installation.requireAssistantInstalled();
    return this.assistant.setSettings(user.id, body);
  }

  @Get('statistics')
  async statistics(@CurrentUser() user: AuthenticatedUser): Promise<AssistantStatisticsDto> {
    await this.installation.requireAssistantInstalled();
    return this.assistant.statistics(user.id);
  }

  /** Avis d'orientation et guides (AO54, AO55) ; la route n'existe pas sans eux (AO4). */
  @Get('orientation-statistics')
  async orientationStatistics(@CurrentUser() user: AuthenticatedUser): Promise<OrientationStatisticsDto> {
    await this.installation.requireOrientation();
    return this.assistant.orientationStatistics(user.id);
  }
}
