import { Controller, Delete, Get, HttpCode, Param, ParseIntPipe, ParseUUIDPipe, Put } from '@nestjs/common';
import type { InitiativeRole, OrientationAdviceResponse } from '@app/shared';
import { InstallationSettingsService } from '../admin/installation-settings.service.js';
import { type AuthenticatedUser, CurrentUser } from '../auth/authenticated-user.js';
import { CurrentInitiativeRole, RequireInitiativeRole } from '../initiatives/initiative-role.guard.js';
import { OrientationAdviceService } from './orientation-advice.service.js';
import { RejectedProposalsService } from './rejected-proposals.service.js';

/**
 * Avis d'orientation d'une initiative, visible de tous ses membres (AO16, AO57) ;
 * ses propositions s'écartent, ou l'on revient sur ce choix (AO28, AO29).
 * Sans assistant installé ou sans adresse d'Ollama, ces routes n'existent pas (AO4).
 */
@Controller('initiatives/:initiativeId/orientation-advice')
export class OrientationAdviceController {
  constructor(
    private readonly orientation: OrientationAdviceService,
    private readonly rejections: RejectedProposalsService,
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

  @Put(':adviceId/proposals/:index/rejection')
  @HttpCode(204)
  @RequireInitiativeRole('rejectProposal')
  async reject(
    @CurrentUser() user: AuthenticatedUser,
    @CurrentInitiativeRole() role: InitiativeRole,
    @Param('initiativeId', ParseUUIDPipe) initiativeId: string,
    @Param('adviceId', ParseUUIDPipe) adviceId: string,
    @Param('index', ParseIntPipe) index: number,
  ): Promise<void> {
    await this.installation.requireOrientation();
    await this.rejections.reject(user.id, role, initiativeId, { adviceId, index });
  }

  @Delete(':adviceId/proposals/:index/rejection')
  @HttpCode(204)
  @RequireInitiativeRole('rejectProposal')
  async undoReject(
    @CurrentUser() user: AuthenticatedUser,
    @CurrentInitiativeRole() role: InitiativeRole,
    @Param('initiativeId', ParseUUIDPipe) initiativeId: string,
    @Param('adviceId', ParseUUIDPipe) adviceId: string,
    @Param('index', ParseIntPipe) index: number,
  ): Promise<void> {
    await this.installation.requireOrientation();
    await this.rejections.undoReject(user.id, role, initiativeId, { adviceId, index });
  }
}
