import { setTimeout as sleep } from 'node:timers/promises';
import { type BeforeApplicationShutdown, Injectable, Logger, NotFoundException, type OnApplicationBootstrap } from '@nestjs/common';
import {
  type AccountSignIn,
  becomesConfigured,
  checkProviderChange,
  checkRevertToFile,
  CONNECTIONS_INSTALLATION_SETTINGS,
  type DeactivationImpactDto,
  deactivationImpact,
  IDENTITY_PROVIDERS,
  type IdentityProvider,
  type IdentityProviderDto,
  type InstallationSetting,
  isIdentityProvider,
  isProviderConfigured,
  isProviderEnabled,
  PROVIDER_CREDENTIAL_SETTINGS,
  settingProvider,
} from '@app/shared';
import { sql } from 'kysely';
import { AppConfig } from '../config/app-config.js';
import { DatabaseService, type Tx } from '../db/database.service.js';
import { AdminService, adminRefusal } from './admin.service.js';
import { checkedValue, InstallationSettingsService, installationSettingRefusal } from './installation-settings.service.js';
import { KeycloakAdmin } from './keycloak-admin.service.js';

/** Verrou des réglages : un seul changement, ou une seule réapplication, à la fois. */
const LOCK_ID = 727_003;
/** Keycloak ou la base injoignable au démarrage : nouvel essai après ce délai. */
const RETRY_MS = 15_000;

interface ProviderChoice {
  alias: string;
  enabled: boolean;
}

type Credentials = Record<(typeof CONNECTIONS_INSTALLATION_SETTINGS)[number], string>;

/**
 * Activation des Fournisseurs de connexion (ADR-0027, connexion-externe
 * ticket 03) et leurs identifiants, Réglages d'installation (ADR-0029,
 * reglages-installation ticket 03) : règles de @app/shared. Le choix d'un
 * administrateur et les identifiants remplacés sont gardés en base
 * (migrations 0052 à 0054), appliqués aussitôt à Keycloak, et réappliqués au
 * démarrage de l'API (CE24, RI19). Un fournisseur est « configuré » dès que son
 * identifiant client effectif est renseigné, du fichier ou de l'Administration
 * (RI15). Rien d'autre ne change : comptes, Demandes d'accès et sessions en
 * cours restent (CE27).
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
    private readonly settings: InstallationSettingsService,
  ) {}

  onApplicationBootstrap(): void {
    void this.reapplyUntilDone();
  }

  beforeApplicationShutdown(): void {
    this.stopped = true;
  }

  async list(adminId: string): Promise<IdentityProviderDto[]> {
    const { rows, credentials } = await this.database.asAdmin(adminId, async (tx) => ({
      rows: await tx.selectFrom('identity_provider_setting').select(['alias', 'enabled', 'updated_by_name', 'updated_at']).execute(),
      credentials: await this.credentialsIn(tx),
    }));
    return IDENTITY_PROVIDERS.map((alias) => {
      const row = rows.find((r) => r.alias === alias);
      const configured = isProviderConfigured(credentials, alias);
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
    const enabled = await this.database.asAdmin(adminId, async (tx) =>
      enabledProviders(await storedChoices(tx), await this.credentialsIn(tx)),
    );
    const accounts = await this.signIns(adminId, (account) => account.provider === alias);
    return deactivationImpact(accounts, adminId, alias, enabled);
  }

  /**
   * Active ou désactive le fournisseur (CE21 à CE26). Si Keycloak échoue, le
   * choix n'est pas enregistré.
   */
  async setEnabled(adminId: string, aliasParam: string, enable: boolean): Promise<void> {
    const alias = known(aliasParam);
    await this.database.asAdmin(adminId, async (tx) => {
      await lock(tx);
      const credentials = await this.credentialsIn(tx);
      const enabled = enabledProviders(await storedChoices(tx), credentials);
      // État actuel dans Keycloak : le jeton de l'auteur peut dater d'avant le retrait de son rôle.
      const accounts = await this.signIns(adminId, (account) => account.isAdmin);
      const refusal = checkProviderChange(accounts, adminId, alias, isProviderConfigured(credentials, alias), enable, enabled);
      if (refusal) throw adminRefusal(refusal);
      await sql`SELECT admin_set_identity_provider(${alias}, ${enable})`.execute(tx);
      await this.keycloak.setIdentityProviderEnabled(alias, enable);
    });
  }

  /**
   * Remplace l'identifiant ou le secret d'un fournisseur (RI6, RI13) et le
   * transmet à Keycloak (RI19). La confirmation d'un remplacement sur un
   * fournisseur activé est demandée par l'écran, sans blocage ici (RI18). Si
   * Keycloak échoue, rien n'est enregistré.
   */
  async setCredential(adminId: string, setting: InstallationSetting, value: string): Promise<void> {
    const alias = providerOf(setting);
    const checked = checkedValue(setting, value);
    await this.database.asAdmin(adminId, async (tx) => {
      await lock(tx);
      const before = await this.credentialsIn(tx);
      await this.settings.writeIn(tx, setting, checked);
      await this.applyCredentials(tx, alias, before);
    });
  }

  /**
   * « Revenir à la valeur du fichier » pour un identifiant ou un secret (RI6) ;
   * refusé si le fichier n'en donne pas et que le fournisseur est activé (RI17).
   */
  async revertCredential(adminId: string, setting: InstallationSetting): Promise<void> {
    const alias = providerOf(setting);
    await this.database.asAdmin(adminId, async (tx) => {
      await lock(tx);
      const before = await this.credentialsIn(tx);
      const enabled = enabledProviders(await storedChoices(tx), before).includes(alias);
      const refused = checkRevertToFile(setting, this.config.fileSettings[setting] !== '', enabled);
      if (refused) throw installationSettingRefusal(refused);
      await this.settings.revertIn(tx, setting);
      await this.applyCredentials(tx, alias, before);
    });
  }

  /**
   * Après un changement d'identifiant ou de secret : un fournisseur qui devient
   * configuré reste désactivé, choix enregistré (RI16) ; puis Keycloak reçoit
   * l'identifiant, le secret et l'état effectifs (RI19).
   */
  private async applyCredentials(tx: Tx, alias: IdentityProvider, before: Credentials): Promise<void> {
    const after = await this.credentialsIn(tx);
    if (becomesConfigured(isProviderConfigured(before, alias), isProviderConfigured(after, alias))) {
      const choice = (await storedChoices(tx)).find((c) => c.alias === alias);
      if (choice?.enabled !== false) await sql`SELECT admin_set_identity_provider(${alias}, false)`.execute(tx);
    }
    const enabled = enabledProviders(await storedChoices(tx), after).includes(alias);
    await this.keycloak.setIdentityProvider(alias, { enabled, ...providerCredentials(after, alias) });
  }

  /** Identifiants et secrets effectifs, lus dans la transaction d'un administrateur. */
  private credentialsIn(tx: Tx): Promise<Credentials> {
    return this.settings.effectiveIn(tx, CONNECTIONS_INSTALLATION_SETTINGS);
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

  /**
   * Réapplique à Keycloak les choix et les identifiants et secrets remplacés
   * dans l'Administration (CE24, RI19), en réessayant tant que Keycloak ou la
   * base ne répondent pas. Les valeurs du fichier, Keycloak les tient déjà du
   * realm appliqué par le socle (ADR-0029) : elles ne sont pas renvoyées.
   */
  private async reapplyUntilDone(): Promise<void> {
    if (!this.config.keycloakAdmin) {
      this.logger.warn('KEYCLOAK_ADMIN_CLIENT_SECRET absent : Fournisseurs de connexion non réappliqués');
      return;
    }
    while (!this.stopped) {
      try {
        await this.database.asSystem(async (tx) => {
          await lock(tx);
          const { rows: choices } = await sql<ProviderChoice>`SELECT alias, enabled FROM identity_provider_choices()`.execute(tx);
          const { rows: stored } = await sql<{ setting: string; value: string }>`SELECT setting, value FROM identity_provider_credentials()`.execute(tx);
          const credentials = this.settings.effectiveFrom(CONNECTIONS_INSTALLATION_SETTINGS, stored);
          const enabled = enabledProviders(choices, credentials);
          for (const alias of IDENTITY_PROVIDERS) {
            const { clientId, clientSecret } = PROVIDER_CREDENTIAL_SETTINGS[alias];
            const replaced = (setting: string) => stored.find((s) => s.setting === setting)?.value;
            await this.keycloak.setIdentityProvider(alias, {
              enabled: enabled.includes(alias),
              clientId: replaced(clientId),
              clientSecret: replaced(clientSecret),
            });
          }
        });
        this.logger.log('Fournisseurs de connexion réappliqués à Keycloak');
        return;
      } catch (error) {
        this.logger.warn(`Fournisseurs de connexion non réappliqués, nouvel essai dans ${RETRY_MS / 1000} s : ${String(error)}`);
        await sleep(RETRY_MS, undefined, { ref: false });
      }
    }
  }
}


function providerCredentials(credentials: Credentials, alias: IdentityProvider): { clientId: string; clientSecret: string } {
  const settings = PROVIDER_CREDENTIAL_SETTINGS[alias];
  return { clientId: credentials[settings.clientId], clientSecret: credentials[settings.clientSecret] };
}

/** Fournisseurs activés d'après les choix enregistrés et les identifiants effectifs (CE24, RI15). */
function enabledProviders(choices: readonly ProviderChoice[], credentials: Credentials): IdentityProvider[] {
  return IDENTITY_PROVIDERS.filter((alias) =>
    isProviderEnabled(isProviderConfigured(credentials, alias), choices.find((c) => c.alias === alias)?.enabled ?? null),
  );
}

function storedChoices(tx: Tx): Promise<ProviderChoice[]> {
  return tx.selectFrom('identity_provider_setting').select(['alias', 'enabled']).execute();
}

function known(alias: string): IdentityProvider {
  if (!isIdentityProvider(alias)) throw new NotFoundException();
  return alias;
}

function providerOf(setting: InstallationSetting): IdentityProvider {
  const alias = settingProvider(setting);
  if (!alias) throw new NotFoundException();
  return alias;
}

async function lock(tx: Tx): Promise<void> {
  await sql`SELECT pg_advisory_xact_lock(${LOCK_ID})`.execute(tx);
}
