// Réglages d'installation (ADR-0029, spécification `.scratch/reglages-installation/spec.md`) :
// valeurs d'abord fournies par le fichier `.env`, qu'un administrateur remplace
// depuis l'Administration. Règles écrites une seule fois ici, appliquées par l'API
// et le web ; la base garde la valeur et l'historique (migration 0053).
import { z } from 'zod';

/** Réglages d'installation ; ceux des tickets 03 et 04 s'ajouteront ici (RI2). */
export const INSTALLATION_SETTINGS = ['assistantUrl'] as const;
export type InstallationSetting = (typeof INSTALLATION_SETTINGS)[number];

export const isInstallationSetting = (value: unknown): value is InstallationSetting =>
  INSTALLATION_SETTINGS.some((s) => s === value);

/** Réglages montrés par l'onglet « Assistant » de l'Administration (RI9). */
export const ASSISTANT_INSTALLATION_SETTINGS = ['assistantUrl'] as const satisfies readonly InstallationSetting[];

/**
 * Valeur du fichier `.env`, sous la forme où elle s'applique : sans espaces
 * autour, et sans « / » final pour l'adresse de l'assistant ; vide si absente.
 */
export function fileSettingValue(setting: InstallationSetting, raw: string | undefined): string {
  const value = raw?.trim() ?? '';
  switch (setting) {
    case 'assistantUrl':
      return value.replace(/\/+$/, '');
  }
}

/**
 * Valeur effective (RI4) : celle de l'administrateur si elle existe, sinon
 * celle du fichier `.env`, même après une modification ultérieure du fichier.
 */
export function effectiveSettingValue(fileValue: string, storedValue: string | null): string {
  return storedValue ?? fileValue;
}

/** Corps d'un remplacement ; la forme de la valeur est contrôlée par checkSettingValue. */
export const installationSettingInputSchema = z.object({ value: z.string() });
export type InstallationSettingInput = z.infer<typeof installationSettingInputSchema>;

/** Motifs de refus d'un Réglage d'installation, traduits (`installationSetting.refusal.*`). */
export const INSTALLATION_SETTING_REFUSALS = ['empty', 'invalidUrl', 'assistantUrlMissingFromFile'] as const;
export type InstallationSettingRefusal = (typeof INSTALLATION_SETTING_REFUSALS)[number];

export const isInstallationSettingRefusal = (value: unknown): value is InstallationSettingRefusal =>
  INSTALLATION_SETTING_REFUSALS.some((r) => r === value);

/**
 * Contrôle de forme d'une valeur saisie (RI13), sans essai de connexion : champ
 * non vide, adresse de l'assistant en `http://` ou `https://`. La valeur
 * s'enregistre sans les espaces qui l'entourent ni « / » final.
 */
export function checkSettingValue(
  setting: InstallationSetting,
  value: string,
): { refusal: InstallationSettingRefusal } | { value: string } {
  const trimmed = value.trim();
  if (trimmed === '') return { refusal: 'empty' };
  switch (setting) {
    case 'assistantUrl':
      return isHttpUrl(trimmed) ? { value: fileSettingValue(setting, trimmed) } : { refusal: 'invalidUrl' };
  }
}

function isHttpUrl(value: string): boolean {
  if (!/^https?:\/\//i.test(value)) return false;
  try {
    return new URL(value).hostname !== '';
  } catch {
    return false;
  }
}

/**
 * « Revenir à la valeur du fichier » (RI6). Refusé pour l'adresse de
 * l'assistant quand le fichier n'en donne pas : l'assistant disparaîtrait
 * (décision de la responsable fonctionnelle du 02.12.2026, ticket 02).
 */
export function checkRevertToFile(setting: InstallationSetting, fileHasValue: boolean): InstallationSettingRefusal | null {
  switch (setting) {
    case 'assistantUrl':
      return fileHasValue ? null : 'assistantUrlMissingFromFile';
  }
}

/** Un Réglage d'installation vu par l'administrateur (RI7). */
export interface InstallationSettingDto {
  setting: InstallationSetting;
  /** Valeur effective ; vide si ni le fichier ni l'administrateur n'en donnent. */
  value: string;
  /** Le fichier `.env` donne une valeur (bouton « Revenir à la valeur du fichier » utilisable). */
  fileHasValue: boolean;
  /** Null : « valeur du fichier » ; sinon « remplacée le <date> par <administrateur> ». */
  replaced: { at: string; byName: string } | null;
}

/** Une ligne de l'historique (RI10), jamais modifiée ni effacée (RI11). */
export interface InstallationSettingChangeDto {
  id: string;
  setting: InstallationSetting;
  /** Valeur effective avant la modification ; vide si elle n'existait pas. */
  oldValue: string;
  newValue: string;
  /** Retour à la valeur du fichier (RI6). */
  revertedToFile: boolean;
  changedByName: string;
  changedAt: string;
}

/** Onglet « Assistant » : ses réglages et leur historique, le plus récent d'abord. */
export interface AssistantInstallationDto {
  /** Adresse effective et clé présentes : l'assistant est là (AS25). */
  installed: boolean;
  settings: InstallationSettingDto[];
  history: InstallationSettingChangeDto[];
}
