import { Controller, Delete, Get, HttpCode, Param, Put } from '@nestjs/common';
import { APP_ADMIN_ROLE, type DeactivationImpactDto, type IdentityProviderDto } from '@app/shared';
import { type AuthenticatedUser, CurrentUser, RequireAppRole } from '../auth/authenticated-user.js';
import { IdentityProvidersService } from './identity-providers.service.js';

/**
 * Onglet « Connexions » de l'administration (ADR-0027, connexion-externe
 * ticket 03). Un fournisseur est désigné par son alias Keycloak (google, microsoft).
 */
@Controller('admin/identity-providers')
@RequireAppRole(APP_ADMIN_ROLE)
export class IdentityProvidersController {
  constructor(private readonly providers: IdentityProvidersService) {}

  @Get()
  list(@CurrentUser() user: AuthenticatedUser): Promise<IdentityProviderDto[]> {
    return this.providers.list(user.id);
  }

  /** Ce qu'annonce la confirmation d'une désactivation (CE25). */
  @Get(':alias/impact')
  impact(@CurrentUser() user: AuthenticatedUser, @Param('alias') alias: string): Promise<DeactivationImpactDto> {
    return this.providers.deactivationImpact(user.id, alias);
  }

  @Put(':alias/enabled')
  @HttpCode(204)
  enable(@CurrentUser() user: AuthenticatedUser, @Param('alias') alias: string): Promise<void> {
    return this.providers.setEnabled(user.id, alias, true);
  }

  @Delete(':alias/enabled')
  @HttpCode(204)
  disable(@CurrentUser() user: AuthenticatedUser, @Param('alias') alias: string): Promise<void> {
    return this.providers.setEnabled(user.id, alias, false);
  }
}
