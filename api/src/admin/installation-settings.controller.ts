import { Body, Controller, Delete, Get, HttpCode, Param, Put } from '@nestjs/common';
import {
  APP_ADMIN_ROLE,
  type AssistantInstallationDto,
  type ConnectionsInstallationDto,
  type InstallationSettingInput,
  installationSettingInputSchema,
  settingProvider,
} from '@app/shared';
import { type AuthenticatedUser, CurrentUser, RequireAppRole } from '../auth/authenticated-user.js';
import { ZodValidationPipe } from '../zod-validation.pipe.js';
import { IdentityProvidersService } from './identity-providers.service.js';
import { InstallationSettingsService } from './installation-settings.service.js';

/**
 * Réglages d'installation (ADR-0029, reglages-installation tickets 02 et 03) :
 * réservés à l'administrateur (RI8). Un réglage est désigné par son nom
 * (assistantUrl, googleClientId…) ; un réglage inconnu, ou l'adresse de
 * l'assistant sans sa clé dans .env, n'existe pas (404). Les identifiants et
 * secrets des fournisseurs passent par IdentityProvidersService, qui applique
 * les règles de l'ADR-0027 et les transmet à Keycloak (RI16 à RI19).
 */
@Controller('admin/installation-settings')
@RequireAppRole(APP_ADMIN_ROLE)
export class InstallationSettingsController {
  constructor(
    private readonly settings: InstallationSettingsService,
    private readonly providers: IdentityProvidersService,
  ) {}

  /** Onglet « Assistant » : réglages, origine de leur valeur et historique (RI7, RI10). */
  @Get('assistant')
  assistant(@CurrentUser() user: AuthenticatedUser): Promise<AssistantInstallationDto> {
    return this.settings.assistantTab(user.id);
  }

  /** Onglet « Connexions » : identifiants, secrets masqués, et historique (RI7, RI10, RI12). */
  @Get('connections')
  connections(@CurrentUser() user: AuthenticatedUser): Promise<ConnectionsInstallationDto> {
    return this.settings.connectionsTab(user.id);
  }

  @Put(':setting')
  @HttpCode(204)
  async set(
    @CurrentUser() user: AuthenticatedUser,
    @Param('setting') param: string,
    @Body(new ZodValidationPipe(installationSettingInputSchema)) body: InstallationSettingInput,
  ): Promise<void> {
    const setting = await this.settings.known(param);
    return settingProvider(setting)
      ? this.providers.setCredential(user.id, setting, body.value)
      : this.settings.set(user.id, setting, body.value);
  }

  /** « Revenir à la valeur du fichier » (RI6). */
  @Delete(':setting')
  @HttpCode(204)
  async revert(@CurrentUser() user: AuthenticatedUser, @Param('setting') param: string): Promise<void> {
    const setting = await this.settings.known(param);
    return settingProvider(setting) ? this.providers.revertCredential(user.id, setting) : this.settings.revert(user.id, setting);
  }
}
