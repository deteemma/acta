import { Body, Controller, Delete, Get, HttpCode, Param, Put } from '@nestjs/common';
import {
  APP_ADMIN_ROLE,
  type AssistantInstallationDto,
  type InstallationSettingInput,
  installationSettingInputSchema,
} from '@app/shared';
import { type AuthenticatedUser, CurrentUser, RequireAppRole } from '../auth/authenticated-user.js';
import { ZodValidationPipe } from '../zod-validation.pipe.js';
import { InstallationSettingsService } from './installation-settings.service.js';

/**
 * Réglages d'installation (ADR-0029, reglages-installation ticket 02) :
 * réservés à l'administrateur (RI8). Un réglage est désigné par son nom
 * (assistantUrl) ; un réglage inconnu, ou l'adresse de l'assistant sans sa clé
 * dans .env, n'existe pas (404).
 */
@Controller('admin/installation-settings')
@RequireAppRole(APP_ADMIN_ROLE)
export class InstallationSettingsController {
  constructor(private readonly settings: InstallationSettingsService) {}

  /** Onglet « Assistant » : réglages, origine de leur valeur et historique (RI7, RI10). */
  @Get('assistant')
  assistant(@CurrentUser() user: AuthenticatedUser): Promise<AssistantInstallationDto> {
    return this.settings.assistantTab(user.id);
  }

  @Put(':setting')
  @HttpCode(204)
  set(
    @CurrentUser() user: AuthenticatedUser,
    @Param('setting') setting: string,
    @Body(new ZodValidationPipe(installationSettingInputSchema)) body: InstallationSettingInput,
  ): Promise<void> {
    return this.settings.set(user.id, setting, body.value);
  }

  /** « Revenir à la valeur du fichier » (RI6). */
  @Delete(':setting')
  @HttpCode(204)
  revert(@CurrentUser() user: AuthenticatedUser, @Param('setting') setting: string): Promise<void> {
    return this.settings.revert(user.id, setting);
  }
}
