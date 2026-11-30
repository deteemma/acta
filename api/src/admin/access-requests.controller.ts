import { Controller, Delete, Get, HttpCode, Param, Post } from '@nestjs/common';
import { APP_ADMIN_ROLE, type AccessRequestListDto } from '@app/shared';
import { type AuthenticatedUser, CurrentUser, RequireAppRole } from '../auth/authenticated-user.js';
import { AccessRequestsService } from './access-requests.service.js';

/** Onglet « Demandes d'accès » de l'administration (ADR-0026, connexion-externe ticket 02). */
@Controller('admin/access-requests')
@RequireAppRole(APP_ADMIN_ROLE)
export class AccessRequestsController {
  constructor(private readonly requests: AccessRequestsService) {}

  @Get()
  list(@CurrentUser() user: AuthenticatedUser): Promise<AccessRequestListDto> {
    return this.requests.list(user.id);
  }

  @Post(':accountId/accept')
  @HttpCode(204)
  accept(@CurrentUser() user: AuthenticatedUser, @Param('accountId') accountId: string): Promise<void> {
    return this.requests.decide(user.id, accountId, 'accept');
  }

  @Post(':accountId/refuse')
  @HttpCode(204)
  refuse(@CurrentUser() user: AuthenticatedUser, @Param('accountId') accountId: string): Promise<void> {
    return this.requests.decide(user.id, accountId, 'refuse');
  }

  /** Seulement une demande refusée : son compte Keycloak est supprimé avec elle (CE16). */
  @Delete(':accountId')
  @HttpCode(204)
  remove(@CurrentUser() user: AuthenticatedUser, @Param('accountId') accountId: string): Promise<void> {
    return this.requests.decide(user.id, accountId, 'delete');
  }
}
