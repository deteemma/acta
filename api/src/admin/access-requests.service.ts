import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import {
  type AccessRequestDecision,
  type AccessRequestDto,
  type AccessRequestListDto,
  type AccessRequestStatus,
  type AdminRefusal,
  checkAccessRequestDecision,
  sortAccessRequests,
} from '@app/shared';
import { sql } from 'kysely';
import { DatabaseService } from '../db/database.service.js';
import { isConstraintViolation } from '../db/pg-errors.js';
import { KeycloakAdmin } from './keycloak-admin.service.js';

/**
 * Décision de l'administrateur sur les Demandes d'accès (ADR-0026, connexion-
 * externe ticket 02) : règles de @app/shared (première barrière), fonctions
 * admin_* de la base (seconde barrière, migration 0051).
 * - acceptation : la personne devient Utilisateur ; elle entre à sa requête suivante ;
 * - refus : la demande reste, refusée ;
 * - suppression d'une demande refusée : la demande, puis le compte Keycloak.
 */
@Injectable()
export class AccessRequestsService {
  constructor(
    private readonly database: DatabaseService,
    private readonly keycloak: KeycloakAdmin,
  ) {}

  async list(adminId: string): Promise<AccessRequestListDto> {
    const rows = await this.database.asAdmin(adminId, (tx) =>
      tx
        .selectFrom('access_request')
        .select(['account_id', 'email', 'display_name', 'provider', 'status', 'created_at', 'decided_by_name', 'decided_at'])
        .execute(),
    );
    return sortAccessRequests(
      rows.map(
        (row): AccessRequestDto => ({
          accountId: row.account_id,
          email: row.email,
          displayName: row.display_name,
          provider: row.provider,
          status: row.status,
          createdAt: row.created_at.toISOString(),
          decidedByName: row.decided_by_name,
          decidedAt: row.decided_at?.toISOString() ?? null,
        }),
      ),
    );
  }

  async decide(adminId: string, accountId: string, decision: AccessRequestDecision): Promise<void> {
    // État actuel dans Keycloak : le jeton de l'auteur peut dater d'avant le retrait de son rôle (CE13).
    const [accounts, status] = await Promise.all([this.keycloak.listAccounts(), this.statusOf(adminId, accountId)]);
    const refusal = checkAccessRequestDecision(accounts, adminId, status, decision);
    if (refusal) throw decisionRefusal(refusal);
    try {
      await this.database.asAdmin(adminId, async (tx) => {
        await sql`SELECT ${sql.raw(FUNCTIONS[decision])}(${accountId})`.execute(tx);
        // Dans la transaction : si Keycloak échoue, la demande reste.
        if (decision === 'delete') await this.keycloak.deleteAccount(accountId);
      });
    } catch (error) {
      // Décision concurrente d'un autre administrateur entre la lecture et l'écriture.
      if (isConstraintViolation(error, 'access_request_unknown')) throw new NotFoundException();
      if (isConstraintViolation(error, 'access_request_not_pending')) throw decisionRefusal('requestNotPending');
      if (isConstraintViolation(error, 'access_request_not_refused')) throw decisionRefusal('requestNotRefused');
      if (isConstraintViolation(error, 'app_user_email_key')) throw decisionRefusal('accountExists');
      throw error;
    }
  }

  private async statusOf(adminId: string, accountId: string): Promise<AccessRequestStatus> {
    const row = await this.database.asAdmin(adminId, (tx) =>
      tx.selectFrom('access_request').select('status').where('account_id', '=', accountId).executeTakeFirst(),
    );
    if (!row) throw new NotFoundException();
    return row.status;
  }
}

const FUNCTIONS = {
  accept: 'admin_accept_access_request',
  refuse: 'admin_refuse_access_request',
  delete: 'admin_delete_access_request',
} as const satisfies Record<AccessRequestDecision, string>;

function decisionRefusal(refusal: AdminRefusal) {
  return refusal === 'forbidden'
    ? new ForbiddenException({ statusCode: 403, refusal })
    : new ConflictException({ statusCode: 409, refusal });
}
