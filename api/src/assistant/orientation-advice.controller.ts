import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import type { OrientationAdviceResponse } from '@app/shared';
import { InstallationSettingsService } from '../admin/installation-settings.service.js';
import { type AuthenticatedUser, CurrentUser } from '../auth/authenticated-user.js';
import { RequireInitiativeRole } from '../initiatives/initiative-role.guard.js';
import { OrientationAdviceService } from './orientation-advice.service.js';

/**
 * Avis d'orientation d'une initiative, visible de tous ses membres (AO16, AO57).
 * Sans assistant installé ou sans adresse d'Ollama, cette route n'existe pas (AO4).
 */
@Controller('initiatives/:initiativeId/orientation-advice')
export class OrientationAdviceController {
  constructor(
    private readonly orientation: OrientationAdviceService,
    private readonly installation: InstallationSettingsService,
  ) {}

  @Get()
  @RequireInitiativeRole('viewOrientationAdvice')
  async get(
    @CurrentUser() user: AuthenticatedUser,
    @Param('initiativeId', ParseUUIDPipe) initiativeId: string,
  ): Promise<OrientationAdviceResponse> {
    await this.installation.requireOrientation();
    return { advice: await this.orientation.get(user.id, initiativeId) };
  }
}
