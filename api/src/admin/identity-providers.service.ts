import { setTimeout as sleep } from 'node:timers/promises';
import { type BeforeApplicationShutdown, Injectable, Logger, NotFoundException, type OnApplicationBootstrap } from '@nestjs/common';
import {
  type AccountSignIn,
  checkProviderChange,
  type DeactivationImpactDto,
  deactivationImpact,
  IDENTITY_PROVIDERS,
  type IdentityProvider,
  type IdentityProviderDto,
  isIdentityProvider,
  isProviderEnabled,
} from '@app/shared';
import { sql } from 'kysely';
import { AppConfig } from '../config/app-config.js';
import { DatabaseService, type Tx } from '../db/database.service.js';
import { AdminService, adminRefusal } from './admin.service.js';
import { KeycloakAdmin } from './keycloak-admin.service.js';

/** Verrou des réglages : un seul changement, ou une seule réapplication, à la fois. */
const LOCK_ID = 727_003;
/** Keycloak ou la base injoignable au démarrage : nouvel essai après ce délai. */
const RETRY_MS = 15_000;

interface ProviderChoice {
  alias: string;
  enabled: boolean;
}

/**
 * Activation des Fournisseurs de connexion (ADR-0027, connexion-externe
 * ticket 03) : règles de @app/shared (identity-providers.ts). Le choix d'un
 * administrateur est gardé en base (migration 0052), appliqué aussitôt à
 * Keycloak, et réappliqué au démarrage de l'API (CE24). Rien d'autre ne change :
 * comptes, Demandes d'accès et sessions en cours restent (CE27).
 */
@Injectable()
export class IdentityProvidersService implements OnApplicationBootstrap, BeforeApplicationShutdown {
  private readonly logger = new Logger(IdentityProvidersService.name);
  private stopped = false;

  constructor(
    private readonly config: AppConfig,
    private readonly database: DatabaseService,
    private readonly keycloak: KeycloakAdmin,
    private readonly admin: AdminService,
  ) {}

  onApplicationBootstrap(): void {
    void this.reapplyUntilDone();
  }

  beforeApplicationShutdown(): void {
    this.stopped = true;
  }

  async list(adminId: string): Promise<IdentityProviderDto[]> {
    const rows = await this.database.asAdmin(adminId, (tx) =>
      tx.selectFrom('identity_provider_setting').select(['alias', 'enabled', 'updated_by_name', 'updated_at']).execute(),
    );
    return IDENTITY_PROVIDERS.map((alias) => {
      const row = rows.find((r) => r.alias === alias);
      const configured = this.config.configuredProviders.has(alias);
      return {
        alias,
        configured,
        enabled: isProviderEnabled(configured, row?.enabled ?? null),
        updatedByName: row?.updated_by_name ?? null,
        updatedAt: row?.updated_at.toISOString() ?? null,
      };
    });
  }

  /** Ce qu'annonce la confirmation d'une désactivation (CE25). */
  async deactivationImpact(adminId: string, aliasParam: string): Promise<DeactivationImpactDto> {
    const alias = known(aliasParam);
    const choices = await this.database.asAdmin(adminId, (tx) => storedChoices(tx));
    const accounts = await this.signIns(adminId, (account) => account.provider === alias);
    return deactivationImpact(accounts, adminId, alias, this.enabledProviders(choices));
  }

  /**
   * Active ou désactive le fournisseur (CE21 à CE26). Si Keycloak échoue, le
   * choix n'est pas enregistré.
   */
  async setEnabled(adminId: string, aliasParam: string, enable: boolean): Promise<void> {
    const alias = known(aliasParam);
    await this.database.asAdmin(adminId, async (tx) => {
      await lock(tx);
      const enabledProviders = this.enabledProviders(await storedChoices(tx));
      // État actuel dans Keycloak : le jeton de l'auteur peut dater d'avant le retrait de son rôle.
      const accounts = await this.signIns(adminId, (account) => account.isAdmin);
      const refusal = checkProviderChange(accounts, adminId, alias, this.config.configuredProviders.has(alias), enable, enabledProviders);
      if (refusal) throw adminRefusal(refusal);
      await sql`SELECT admin_set_identity_provider(${alias}, ${enable})`.execute(tx);
      await this.keycloak.setIdentityProviderEnabled(alias, enable);
    });
  }

  /**
   * Utilisateurs (sans les Demandes d'accès), avec leur mot de passe pour ceux
   * que retient `relevant` ; pour les autres, la réponse n'importe pas à la règle.
   */
  private async signIns(adminId: string, relevant: (account: AccountSignIn) => boolean): Promise<AccountSignIn[]> {
    const accounts = await this.admin.listAccounts(adminId);
    return Promise.all(
      accounts.map(async (a) => {
        const account = { id: a.id, enabled: a.enabled, isAdmin: a.isAdmin, provider: a.provider, hasPassword: false };
        return relevant(account) ? { ...account, hasPassword: await this.keycloak.hasPassword(a.id) } : account;
      }),
    );
  }

  /** Réapplique les choix à Keycloak, en réessayant tant que Keycloak ou la base ne répondent pas. */
  private async reapplyUntilDone(): Promise<void> {
    if (!this.config.keycloakAdmin) {
      this.logger.warn('KEYCLOAK_ADMIN_CLIENT_SECRET absent : Fournisseurs de connexion non réappliqués');
      return;
    }
    while (!this.stopped) {
      try {
        await this.database.asSystem(async (tx) => {
          await lock(tx);
          const { rows } = await sql<ProviderChoice>`SELECT alias, enabled FROM identity_provider_choices()`.execute(tx);
          const enabled = this.enabledProviders(rows);
          for (const alias of IDENTITY_PROVIDERS) await this.keycloak.setIdentityProviderEnabled(alias, enabled.includes(alias));
        });
        this.logger.log('Fournisseurs de connexion réappliqués à Keycloak');
        return;
      } catch (error) {
        this.logger.warn(`Fournisseurs de connexion non réappliqués, nouvel essai dans ${RETRY_MS / 1000} s : ${String(error)}`);
        await sleep(RETRY_MS, undefined, { ref: false });
      }
    }
  }

  /** Fournisseurs activés d'après les choix enregistrés et `.env` (CE24). */
  private enabledProviders(choices: readonly ProviderChoice[]): IdentityProvider[] {
    return IDENTITY_PROVIDERS.filter((alias) =>
      isProviderEnabled(this.config.configuredProviders.has(alias), choices.find((c) => c.alias === alias)?.enabled ?? null),
    );
  }
}

function storedChoices(tx: Tx): Promise<ProviderChoice[]> {
  return tx.selectFrom('identity_provider_setting').select(['alias', 'enabled']).execute();
}

function known(alias: string): IdentityProvider {
  if (!isIdentityProvider(alias)) throw new NotFoundException();
  return alias;
}

async function lock(tx: Tx): Promise<void> {
  await sql`SELECT pg_advisory_xact_lock(${LOCK_ID})`.execute(tx);
}

