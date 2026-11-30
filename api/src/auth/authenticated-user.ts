import { createParamDecorator, type ExecutionContext, SetMetadata } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import type { AdmissionDto } from '@app/shared';

/** Utilisateur extrait d'un jeton OIDC vérifié. */
export interface AuthenticatedUser {
  id: string;
  email: string | null;
  displayName: string | null;
  appRoles: string[];
}

declare module 'fastify' {
  interface FastifyRequest {
    user?: AuthenticatedUser;
    /** Admission de la personne du jeton, calculée par le guard global (ADR-0026). */
    admission?: AdmissionDto;
  }
}

export const IS_PUBLIC = 'isPublic';
/** Route accessible sans jeton. */
export const Public = () => SetMetadata(IS_PUBLIC, true);

export const PENDING_ALLOWED = 'pendingAllowed';
/**
 * Route ouverte à la personne dont la Demande d'accès n'est pas acceptée
 * (ADR-0026, CE6) : toute autre route lui répond 403.
 */
export const AllowPending = () => SetMetadata(PENDING_ALLOWED, true);

export const CurrentAdmission = createParamDecorator((_data: unknown, ctx: ExecutionContext): AdmissionDto => {
  const admission = ctx.switchToHttp().getRequest<FastifyRequest>().admission;
  if (!admission) throw new Error('CurrentAdmission utilisé sur une route publique');
  return admission;
});

export const APP_ROLES = 'appRoles';
/** Route réservée aux porteurs d'un rôle d'application (ex. « administrateur »). */
export const RequireAppRole = (...roles: string[]) => SetMetadata(APP_ROLES, roles);

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedUser => {
    const user = ctx.switchToHttp().getRequest<FastifyRequest>().user;
    if (!user) throw new Error('CurrentUser utilisé sur une route publique');
    return user;
  },
);
