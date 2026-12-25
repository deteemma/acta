import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import {
  ASSISTANT_INSTALLATION_SETTINGS,
  type AssistantConnection,
  assistantConnection,
  type AssistantInstallationDto,
  checkRevertToFile,
  checkSettingValue,
  CONNECTIONS_INSTALLATION_SETTINGS,
  type ConnectionsInstallationDto,
  effectiveSettingValue,
  type InstallationSetting,
  type InstallationSettingRefusal,
  isInstallationSetting,
  isNightlyRunSetting,
  isRevertRefusal,
  isSecretSetting,
  NIGHTLY_RUN_SETTINGS,
  type NightlyRunSetting,
  nightlyTime,
  type OrientationAttemptPolicy,
  orientationAttempts,
  orientationRetryDelayMinutes,
} from '@app/shared';
import { sql } from 'kysely';
import { AppConfig } from '../config/app-config.js';
import { DatabaseService, type Tx } from '../db/database.service.js';

/**
 * Réglages d'installation (ADR-0029, reglages-installation tickets 02 à 04) :
 * la valeur d'un administrateur, gardée en base (migrations 0053 à 0055 et 0067),
 * l'emporte sur celle de .env (RI4). Lue à chaque usage, sans mémoire dans
 * l'API : une modification s'applique dès la demande suivante, sans
 * redémarrage (RI5). Les identifiants des fournisseurs passent par
 * IdentityProvidersService, qui les transmet à Keycloak (RI19) ; un secret
 * n'est jamais renvoyé (RI12).
 */
@Injectable()
export class InstallationSettingsService {
  constructor(
    private readonly config: AppConfig,
    private readonly database: DatabaseService,
  ) {}

  /** Valeur effective d'un réglage de l'assistant, hors de toute requête d'administrateur. */
  async effective(setting: (typeof ASSISTANT_INSTALLATION_SETTINGS)[number] | NightlyRunSetting): Promise<string> {
    const stored = await this.database.asSystem(async (tx) => {
      const { rows } = await sql<{ value: string | null }>`SELECT installation_setting_value(${setting}) AS value`.execute(tx);
      return rows[0]?.value ?? null;
    });
    return effectiveSettingValue(this.config.fileSettings[setting], stored);
  }

  /** Valeurs effectives, lues dans la transaction d'un administrateur. */
  async effectiveIn<S extends InstallationSetting>(tx: Tx, settings: readonly S[]): Promise<Record<S, string>> {
    const stored = await tx.selectFrom('installation_setting').select(['setting', 'value']).where('setting', 'in', settings).execute();
    return this.effectiveFrom(settings, stored);
  }

  /** Valeurs effectives d'après les valeurs remplacées `stored` et .env (RI4). */
  effectiveFrom<S extends InstallationSetting>(
    settings: readonly S[],
    stored: readonly { setting: string; value: string }[],
  ): Record<S, string> {
    return Object.fromEntries(
      settings.map((s) => [s, effectiveSettingValue(this.config.fileSettings[s], stored.find((r) => r.setting === s)?.value ?? null)]),
    ) as Record<S, string>;
  }

  /** Assistant installé (AS25) : adresse effective et clé du fichier ; sinon null. */
  async assistantConnection(): Promise<AssistantConnection | null> {
    if (!this.config.assistantApiKey) return null;
    return assistantConnection(await this.effective('assistantUrl'), this.config.assistantApiKey);
  }

  /**
   * Modèle effectif de l'assistant, indiqué à Hermes à chaque demande (ticket 04) ;
   * vide : Hermes garde celui de sa configuration.
   */
  assistantModel(): Promise<string> {
    return this.effective('assistantModel');
  }

  /** Heure effective du passage de nuit, HH:MM, à l'heure du serveur (AO7, AO53). */
  async nightlyTime(): Promise<string> {
    return nightlyTime(await this.effective('orientationNightlyTime'));
  }

  /** Tentatives effectives d'un avis d'orientation et délai entre deux (AO10, AO53). */
  async attemptPolicy(): Promise<OrientationAttemptPolicy> {
    return {
      attempts: orientationAttempts(await this.effective('orientationAttempts')),
      retryDelayMinutes: orientationRetryDelayMinutes(await this.effective('orientationRetryDelayMinutes')),
    };
  }

  /** Routes de l'assistant : elles n'existent pas sans assistant installé (AS25). */
  async requireAssistantInstalled(): Promise<void> {
    if (!(await this.assistantConnection())) throw new NotFoundException();
  }

  /** Avis d'orientation proposés : assistant installé et adresse d'Ollama donnée à l'API (AO4). */
  async hasOrientation(): Promise<boolean> {
    return this.config.ollamaUrl !== null && (await this.assistantConnection()) !== null;
  }

  /** Routes de l'avis d'orientation : elles n'existent pas sans ces deux conditions (AO4). */
  async requireOrientation(): Promise<void> {
    if (!(await this.hasOrientation())) throw new NotFoundException();
  }

  /**
   * Onglet « Assistant » (RI7, RI9, RI10) : ouvert dès que la clé de Hermes est
   * dans .env, même sans adresse, pour que l'administrateur puisse la saisir
   * (décision de la responsable fonctionnelle du 02.12.2026). Les réglages du
   * passage de nuit, historique compris, seulement si les avis sont proposés (AO4, AO53).
   */
  async assistantTab(adminId: string): Promise<AssistantInstallationDto> {
    this.requireAssistantKey();
    const orientation = await this.hasOrientation();
    const tab = await this.tab(adminId, [...ASSISTANT_INSTALLATION_SETTINGS, ...(orientation ? NIGHTLY_RUN_SETTINGS : [])]);
    return {
      installed: assistantConnection(tab.settings.find((s) => s.setting === 'assistantUrl')?.value, this.config.assistantApiKey ?? undefined) !== null,
      orientation,
      ...tab,
    };
  }

  /** Onglet « Connexions » : identifiants et secrets des fournisseurs (ticket 03, RI9). */
  connectionsTab(adminId: string): Promise<ConnectionsInstallationDto> {
    return this.tab(adminId, CONNECTIONS_INSTALLATION_SETTINGS);
  }

  /** Réglages d'un onglet, origine de leur valeur, et leur historique, le plus récent d'abord ; secrets masqués (RI12). */
  private async tab(adminId: string, settings: readonly InstallationSetting[]): Promise<ConnectionsInstallationDto> {
    const { stored, history } = await this.database.asAdmin(adminId, async (tx) => ({
      stored: await tx
        .selectFrom('installation_setting')
        .select(['setting', 'value', 'updated_by_name', 'updated_at'])
        .where('setting', 'in', settings)
        .execute(),
      history: await tx
        .selectFrom('installation_setting_change')
        .selectAll()
        .where('setting', 'in', settings)
        .orderBy('id', 'desc')
        .execute(),
    }));
    return {
      settings: settings.map((setting) => {
        const row = stored.find((r) => r.setting === setting);
        const fileValue = this.config.fileSettings[setting];
        const value = effectiveSettingValue(fileValue, row?.value ?? null);
        return {
          setting,
          value: isSecretSetting(setting) ? '' : value,
          hasValue: value !== '',
          fileHasValue: fileValue !== '',
          replaced: row ? { at: row.updated_at.toISOString(), byName: row.updated_by_name } : null,
        };
      }),
      // Un secret n'entre jamais dans l'historique (migration 0054) ; vidé ici aussi par prudence.
      history: history.map((h) => {
        const secret = isSecretSetting(h.setting);
        return {
          id: String(h.id),
          setting: h.setting,
          oldValue: secret ? '' : h.old_value,
          newValue: secret ? '' : h.new_value,
          revertedToFile: h.reverted_to_file,
          changedByName: h.changed_by_name,
          changedAt: h.changed_at.toISOString(),
        };
      }),
    };
  }

  /** Remplacement d'un réglage de l'onglet « Assistant », tracé dans l'historique (RI4, RI10, RI13, RI14). */
  async set(adminId: string, setting: InstallationSetting, value: string): Promise<void> {
    const checked = checkedValue(setting, value);
    await this.database.asAdmin(adminId, (tx) => this.writeIn(tx, setting, checked));
  }

  /** « Revenir à la valeur du fichier » pour un réglage de l'onglet « Assistant » (RI6), tracé (RI10). */
  async revert(adminId: string, setting: InstallationSetting): Promise<void> {
    const refused = checkRevertToFile(setting, this.config.fileSettings[setting] !== '', false);
    if (refused) throw installationSettingRefusal(refused);
    await this.database.asAdmin(adminId, (tx) => this.revertIn(tx, setting));
  }

  /** Enregistre une valeur déjà contrôlée, dans la transaction d'un administrateur. */
  async writeIn(tx: Tx, setting: InstallationSetting, value: string): Promise<void> {
    await sql`SELECT admin_set_installation_setting(${setting}, ${value}, ${this.config.fileSettings[setting]})`.execute(tx);
  }

  /** Rétablit la valeur du fichier, dans la transaction d'un administrateur. */
  async revertIn(tx: Tx, setting: InstallationSetting): Promise<void> {
    await sql`SELECT admin_revert_installation_setting(${setting}, ${this.config.fileSettings[setting]})`.execute(tx);
  }

  /** Réglage connu et montré : ceux de l'assistant n'existent pas sans sa clé (AS25), ceux du passage de nuit sans avis proposés (AO4). */
  async known(setting: string): Promise<InstallationSetting> {
    if (!isInstallationSetting(setting)) throw new NotFoundException();
    if (ASSISTANT_INSTALLATION_SETTINGS.some((s) => s === setting)) this.requireAssistantKey();
    if (isNightlyRunSetting(setting)) await this.requireOrientation();
    return setting;
  }

  private requireAssistantKey(): void {
    if (!this.config.assistantApiKey) throw new NotFoundException();
  }
}

/** Valeur saisie, sous sa forme enregistrée ; refus de forme sinon (RI13). */
export function checkedValue(setting: InstallationSetting, value: string): string {
  const checked = checkSettingValue(setting, value);
  if ('refusal' in checked) throw installationSettingRefusal(checked.refusal);
  return checked.value;
}

/** Réponse HTTP d'un refus : saisie invalide (400) ou retour impossible (409). */
export function installationSettingRefusal(reason: InstallationSettingRefusal) {
  return isRevertRefusal(reason)
    ? new ConflictException({ statusCode: 409, refusal: reason })
    : new BadRequestException({ statusCode: 400, refusal: reason });
}
