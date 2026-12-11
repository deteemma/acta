import { Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import {
  APP_ADMIN_ROLE,
  type AdmissionDto,
  arrivalOf,
  type MarkAlertsSeenInput,
  type MeDto,
  type UpdateMeInput,
} from '@app/shared';
import { sql } from 'kysely';
import { KeycloakAdmin } from '../admin/keycloak-admin.service.js';
import type { AuthenticatedUser } from '../auth/authenticated-user.js';
import { DatabaseService, type Tx } from '../db/database.service.js';

const REFRESH_MS = 5 * 60 * 1000;
const ADMITTED: AdmissionDto = { status: 'admitted' };

/**
 * Admission des personnes qui se connectent (ADR-0026), et recopie dans
 * app_user du nom et du courriel des Utilisateurs.
 */
@Injectable()
export class UsersService {
  // Utilisateurs admis récemment : leur ligne n'est recopiée qu'une fois par période.
  private readonly lastSeen = new Map<string, number>();

  constructor(
    private readonly database: DatabaseService,
    private readonly keycloak: KeycloakAdmin,
  ) {}

  /**
   * Admission de la personne du jeton :
   * - Utilisateur connu : sa ligne est remise à jour ; admis ;
   * - Demande d'accès déjà enregistrée : en attente ;
   * - compte inconnu : selon `arrivalOf`, Demande d'accès en attente (arrivé par
   *   Google ou Microsoft, CE5) ou Utilisateur créé (compte à mot de passe, CE19) ;
   * - compte absent de Keycloak (jeton encore valide) : 401, jamais admis.
   * Seule l'admission est retenue : une personne en attente est relue à chaque
   * requête, et entre dès que sa demande est acceptée.
   */
  async admit(user: AuthenticatedUser): Promise<AdmissionDto> {
    const seen = this.lastSeen.get(user.id);
    if (seen && Date.now() - seen < REFRESH_MS) return ADMITTED;

    const admission = await this.database.asUser(user.id, async (tx) => {
      const values = { email: user.email, display_name: user.displayName };
      const updated = await tx
        .updateTable('app_user')
        .set({ ...values, updated_at: sql`now()` })
        .where('id', '=', user.id)
        .executeTakeFirst();
      if (updated.numUpdatedRows > 0n) return ADMITTED;

      const request = await tx
        .selectFrom('access_request')
        .select(['email', 'status'])
        .where('account_id', '=', user.id)
        .executeTakeFirst();
      if (request) return { status: request.status, email: request.email };

      const providers = await this.keycloak.linkedProviders(user.id);
      if (providers === null) throw new UnauthorizedException();
      const arrival = arrivalOf(providers);
      if (arrival.kind === 'accessRequest') {
        // Requêtes simultanées du même premier jeton : une seule demande.
        await tx
          .insertInto('access_request')
          .values({ account_id: user.id, email: user.email, display_name: user.displayName, provider: arrival.provider })
          .onConflict((oc) => oc.column('account_id').doNothing())
          .execute();
        return { status: 'pending' as const, email: user.email };
      }
      await tx
        .insertInto('app_user')
        .values({ id: user.id, ...values })
        .onConflict((oc) => oc.column('id').doUpdateSet({ ...values, updated_at: sql`now()` }))
        .execute();
      return ADMITTED;
    });
    if (admission.status === 'admitted') this.lastSeen.set(user.id, Date.now());
    return admission;
  }

  me(user: AuthenticatedUser): Promise<MeDto> {
    return this.database.asUser(user.id, (tx) => this.selectMe(tx, user));
  }

  updateMe(user: AuthenticatedUser, input: UpdateMeInput): Promise<MeDto> {
    return this.database.asUser(user.id, async (tx) => {
      await tx
        .updateTable('app_user')
        .set({
          locale: input.locale,
          help_tips_enabled: input.helpTipsEnabled,
          expected_of_you_collapsed: input.expectedOfYouCollapsed,
          updated_at: sql`now()`,
        })
        .where('id', '=', user.id)
        .execute();
      return this.selectMe(tx, user);
    });
  }

  /** Ouverture du panneau des alertes : elles ne sont plus nouvelles (ticket 15). */
  markAlertsSeen(user: AuthenticatedUser, input: MarkAlertsSeenInput): Promise<MeDto> {
    return this.database.asUser(user.id, async (tx) => {
      await tx
        .updateTable('app_user')
        .set({ alerts_seen_at: sql`now()`, alerts_seen_keys: input.alertKeys })
        .where('id', '=', user.id)
        .execute();
      return this.selectMe(tx, user);
    });
  }

  private async selectMe(tx: Tx, user: AuthenticatedUser): Promise<MeDto> {
    const row = await tx
      .selectFrom('app_user')
      .select([
        'id',
        'email',
        'display_name',
        'locale',
        'alerts_seen_at',
        'alerts_seen_keys',
        'help_tips_enabled',
        'expected_of_you_collapsed',
      ])
      .where('id', '=', user.id)
      .executeTakeFirst();
    if (!row) throw new NotFoundException();
    return {
      id: row.id,
      email: row.email,
      displayName: row.display_name,
      locale: row.locale,
      isAdmin: user.appRoles.includes(APP_ADMIN_ROLE),
      alertsSeenAt: row.alerts_seen_at.toISOString(),
      alertsSeenKeys: row.alerts_seen_keys,
      helpTipsEnabled: row.help_tips_enabled,
      expectedOfYouCollapsed: row.expected_of_you_collapsed,
    };
  }
}
