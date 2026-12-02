import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import {
  ASSISTANT_INSTALLATION_SETTINGS,
  type AssistantConnection,
  assistantConnection,
  type AssistantInstallationDto,
  checkRevertToFile,
  checkSettingValue,
  effectiveSettingValue,
  type InstallationSetting,
  type InstallationSettingRefusal,
  isInstallationSetting,
} from '@app/shared';
import { sql } from 'kysely';
import { AppConfig } from '../config/app-config.js';
import { DatabaseService } from '../db/database.service.js';

/**
 * Réglages d'installation (ADR-0029, reglages-installation ticket 02) : la
 * valeur d'un administrateur, gardée en base (migration 0053), l'emporte sur
 * celle de .env (RI4). Lue à chaque usage, sans mémoire dans l'API : une
 * modification s'applique dès la demande suivante, sans redémarrage (RI5).
 */
@Injectable()
export class InstallationSettingsService {
  constructor(
    private readonly config: AppConfig,
    private readonly database: DatabaseService,
  ) {}

  /** Valeur effective d'un réglage, hors de toute requête d'administrateur. */
  async effective(setting: InstallationSetting): Promise<string> {
    const stored = await this.database.asSystem(async (tx) => {
      const { rows } = await sql<{ value: string | null }>`SELECT installation_setting_value(${setting}) AS value`.execute(tx);
      return rows[0]?.value ?? null;
    });
    return effectiveSettingValue(this.config.fileSettings[setting], stored);
  }

  /** Assistant installé (AS25) : adresse effective et clé du fichier ; sinon null. */
  async assistantConnection(): Promise<AssistantConnection | null> {
    if (!this.config.assistantApiKey) return null;
    return assistantConnection(await this.effective('assistantUrl'), this.config.assistantApiKey);
  }

  /** Routes de l'assistant : elles n'existent pas sans assistant installé (AS25). */
  async requireAssistantInstalled(): Promise<void> {
    if (!(await this.assistantConnection())) throw new NotFoundException();
  }

  /**
   * Onglet « Assistant » (RI7, RI9, RI10) : ouvert dès que la clé de Hermes est
   * dans .env, même sans adresse, pour que l'administrateur puisse la saisir
   * (décision de la responsable fonctionnelle du 02.12.2026).
   */
  async assistantTab(adminId: string): Promise<AssistantInstallationDto> {
    this.requireAssistantKey();
    const settings = ASSISTANT_INSTALLATION_SETTINGS;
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
    const dtos = settings.map((setting) => {
      const row = stored.find((r) => r.setting === setting);
      const fileValue = this.config.fileSettings[setting];
      return {
        setting,
        value: effectiveSettingValue(fileValue, row?.value ?? null),
        fileHasValue: fileValue !== '',
        replaced: row ? { at: row.updated_at.toISOString(), byName: row.updated_by_name } : null,
      };
    });
    return {
      installed: assistantConnection(dtos.find((s) => s.setting === 'assistantUrl')?.value, this.config.assistantApiKey ?? undefined) !== null,
      settings: dtos,
      history: history.map((h) => ({
        id: String(h.id),
        setting: h.setting,
        oldValue: h.old_value,
        newValue: h.new_value,
        revertedToFile: h.reverted_to_file,
        changedByName: h.changed_by_name,
        changedAt: h.changed_at.toISOString(),
      })),
    };
  }

  /** Remplacement par un administrateur, tracé dans l'historique (RI4, RI10, RI13). */
  async set(adminId: string, settingParam: string, value: string): Promise<void> {
    const setting = this.known(settingParam);
    const checked = checkSettingValue(setting, value);
    if ('refusal' in checked) throw refusal(checked.refusal);
    await this.database.asAdmin(adminId, async (tx) => {
      await sql`SELECT admin_set_installation_setting(${setting}, ${checked.value}, ${this.config.fileSettings[setting]})`.execute(tx);
    });
  }

  /** « Revenir à la valeur du fichier » (RI6), tracé dans l'historique (RI10). */
  async revert(adminId: string, settingParam: string): Promise<void> {
    const setting = this.known(settingParam);
    const fileValue = this.config.fileSettings[setting];
    const refused = checkRevertToFile(setting, fileValue !== '');
    if (refused) throw refusal(refused);
    await this.database.asAdmin(adminId, async (tx) => {
      await sql`SELECT admin_revert_installation_setting(${setting}, ${fileValue})`.execute(tx);
    });
  }

  /** Réglage connu et montré : l'adresse de l'assistant n'existe pas sans sa clé (AS25). */
  private known(setting: string): InstallationSetting {
    if (!isInstallationSetting(setting)) throw new NotFoundException();
    if (setting === 'assistantUrl') this.requireAssistantKey();
    return setting;
  }

  private requireAssistantKey(): void {
    if (!this.config.assistantApiKey) throw new NotFoundException();
  }
}

/** Réponse HTTP d'un refus : saisie invalide (400) ou retour impossible (409). */
function refusal(reason: InstallationSettingRefusal) {
  return reason === 'assistantUrlMissingFromFile'
    ? new ConflictException({ statusCode: 409, refusal: reason })
    : new BadRequestException({ statusCode: 400, refusal: reason });
}
