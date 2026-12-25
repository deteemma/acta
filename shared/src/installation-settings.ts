// Réglages d'installation (ADR-0029, spécification `.scratch/reglages-installation/spec.md`) :
// valeurs d'abord fournies par le fichier `.env`, qu'un administrateur remplace
// depuis l'Administration. Règles écrites une seule fois ici, appliquées par l'API
// et le web ; la base garde la valeur et l'historique (migration 0053).
import { z } from 'zod';
import type { IdentityProvider } from './access-requests.js';
import {
  integerWithin,
  NIGHTLY_TIME_BOUNDS,
  nightlyTimeWithin,
  ORIENTATION_ATTEMPTS_BOUNDS,
  ORIENTATION_RETRY_DELAY_BOUNDS,
} from './orientation-advice.js';

/** Réglages d'installation, et eux seuls (RI2 ; ceux du passage de nuit : ADR-0034, point 7). */
export const INSTALLATION_SETTINGS = [
  'assistantUrl',
  'assistantModel',
  'googleClientId',
  'googleClientSecret',
  'microsoftClientId',
  'microsoftClientSecret',
  'orientationNightlyTime',
  'orientationAttempts',
  'orientationRetryDelayMinutes',
] as const;
export type InstallationSetting = (typeof INSTALLATION_SETTINGS)[number];

export const isInstallationSetting = (value: unknown): value is InstallationSetting =>
  INSTALLATION_SETTINGS.some((s) => s === value);

/** Réglages montrés par l'onglet « Assistant » de l'Administration (RI9). */
export const ASSISTANT_INSTALLATION_SETTINGS = ['assistantUrl', 'assistantModel'] as const satisfies readonly InstallationSetting[];

/** Réglages du passage de nuit (AO53), dans le même onglet, seulement si les avis d'orientation sont proposés (AO4). */
export const NIGHTLY_RUN_SETTINGS = [
  'orientationNightlyTime',
  'orientationAttempts',
  'orientationRetryDelayMinutes',
] as const satisfies readonly InstallationSetting[];
export type NightlyRunSetting = (typeof NIGHTLY_RUN_SETTINGS)[number];

export const isNightlyRunSetting = (setting: InstallationSetting): setting is NightlyRunSetting => NIGHTLY_RUN_SETTINGS.some((s) => s === setting);

type NightlyRunBounds = Record<'start' | 'min' | 'max', string | number>;
interface NightlyRunRule {
  bounds: NightlyRunBounds;
  /** Valeur sous la forme où elle s'applique ; null hors bornes. */
  parse: (raw: string | undefined) => string | number | null;
  refusal: InstallationSettingRefusal;
}
const NIGHTLY_RUN_RULES: Record<NightlyRunSetting, NightlyRunRule> = {
  orientationNightlyTime: { bounds: NIGHTLY_TIME_BOUNDS, parse: nightlyTimeWithin, refusal: 'nightlyTimeOutOfBounds' },
  orientationAttempts: {
    bounds: ORIENTATION_ATTEMPTS_BOUNDS,
    parse: (raw) => integerWithin(raw, ORIENTATION_ATTEMPTS_BOUNDS),
    refusal: 'orientationAttemptsOutOfBounds',
  },
  orientationRetryDelayMinutes: {
    bounds: ORIENTATION_RETRY_DELAY_BOUNDS,
    parse: (raw) => integerWithin(raw, ORIENTATION_RETRY_DELAY_BOUNDS),
    refusal: 'orientationRetryDelayOutOfBounds',
  },
};

/** Bornes et valeur de départ d'un réglage du passage de nuit, pour ses textes. */
export const nightlyRunBounds = (setting: NightlyRunSetting): NightlyRunBounds => ({
  ...NIGHTLY_RUN_RULES[setting].bounds,
});

/** Bornes citées par le message d'un refus hors bornes ; aucune pour les autres refus. */
export function installationSettingRefusalParams(refusal: InstallationSettingRefusal): Record<string, string | number> {
  const setting = NIGHTLY_RUN_SETTINGS.find((s) => NIGHTLY_RUN_RULES[s].refusal === refusal);
  return setting ? nightlyRunBounds(setting) : {};
}

/** Identifiant et secret de chaque Fournisseur de connexion (`GOOGLE_CLIENT_ID`…). */
export const PROVIDER_CREDENTIAL_SETTINGS = {
  google: { clientId: 'googleClientId', clientSecret: 'googleClientSecret' },
  microsoft: { clientId: 'microsoftClientId', clientSecret: 'microsoftClientSecret' },
} as const satisfies Record<IdentityProvider, { clientId: InstallationSetting; clientSecret: InstallationSetting }>;

type ProviderCredentialSetting = (typeof PROVIDER_CREDENTIAL_SETTINGS)[IdentityProvider][keyof (typeof PROVIDER_CREDENTIAL_SETTINGS)[IdentityProvider]];

/** Réglages montrés par l'onglet « Connexions » de l'Administration (RI9). */
export const CONNECTIONS_INSTALLATION_SETTINGS: readonly ProviderCredentialSetting[] = Object.values(PROVIDER_CREDENTIAL_SETTINGS).flatMap(
  (credentials) => [credentials.clientId, credentials.clientSecret],
);

/** Secrets : jamais renvoyés par l'API ni réaffichés ; historique « valeur modifiée » (RI12). */
export const isSecretSetting = (setting: InstallationSetting): boolean =>
  Object.values(PROVIDER_CREDENTIAL_SETTINGS).some((credentials) => credentials.clientSecret === setting);

/** Un fournisseur est « configuré » dès que son identifiant client effectif est renseigné (RI15). */
export function isProviderConfigured(values: Readonly<Partial<Record<InstallationSetting, string>>>, alias: IdentityProvider): boolean {
  return (values[PROVIDER_CREDENTIAL_SETTINGS[alias].clientId] ?? '') !== '';
}

/** Fournisseur de connexion d'un identifiant ou d'un secret ; null pour les autres réglages. */
export function settingProvider(setting: InstallationSetting): IdentityProvider | null {
  for (const [alias, credentials] of Object.entries(PROVIDER_CREDENTIAL_SETTINGS)) {
    if (credentials.clientId === setting || credentials.clientSecret === setting) return alias as IdentityProvider;
  }
  return null;
}

/**
 * Valeur du fichier `.env`, sous la forme où elle s'applique : sans espaces
 * autour, et sans « / » final pour l'adresse de l'assistant ; vide si absente.
 * Un réglage du passage de nuit absent, vide ou hors bornes vaut sa valeur de départ (AO53).
 */
export function fileSettingValue(setting: InstallationSetting, raw: string | undefined): string {
  if (isNightlyRunSetting(setting)) {
    const { parse, bounds } = NIGHTLY_RUN_RULES[setting];
    return String(parse(raw) ?? bounds.start);
  }
  const value = raw?.trim() ?? '';
  return setting === 'assistantUrl' ? value.replace(/\/+$/, '') : value;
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

/** Refus du retour à la valeur du fichier : la saisie n'est pas en cause, l'état l'est. */
const REVERT_REFUSALS = ['assistantUrlMissingFromFile', 'assistantModelMissingFromFile', 'providerEnabledValueMissingFromFile'] as const;

/** Motifs de refus d'un Réglage d'installation, traduits (`installationSetting.refusal.*`). */
export const INSTALLATION_SETTING_REFUSALS = [
  'empty',
  'invalidUrl',
  ...REVERT_REFUSALS,
  'nightlyTimeOutOfBounds',
  'orientationAttemptsOutOfBounds',
  'orientationRetryDelayOutOfBounds',
] as const;
export type InstallationSettingRefusal = (typeof INSTALLATION_SETTING_REFUSALS)[number];

export const isRevertRefusal = (refusal: InstallationSettingRefusal): boolean => REVERT_REFUSALS.some((r) => r === refusal);

export const isInstallationSettingRefusal = (value: unknown): value is InstallationSettingRefusal =>
  INSTALLATION_SETTING_REFUSALS.some((r) => r === value);

/**
 * Contrôle de forme d'une valeur saisie (RI13), sans essai de connexion : champ
 * non vide, adresse de l'assistant en `http://` ou `https://`. La valeur
 * s'enregistre sans les espaces qui l'entourent ni « / » final. Un réglage du
 * passage de nuit hors bornes est refusé avec ses bornes (AO53).
 */
export function checkSettingValue(
  setting: InstallationSetting,
  value: string,
): { refusal: InstallationSettingRefusal } | { value: string } {
  const trimmed = value.trim();
  if (trimmed === '') return { refusal: 'empty' };
  if (setting === 'assistantUrl' && !isHttpUrl(trimmed)) return { refusal: 'invalidUrl' };
  if (isNightlyRunSetting(setting) && NIGHTLY_RUN_RULES[setting].parse(trimmed) === null) return { refusal: NIGHTLY_RUN_RULES[setting].refusal };
  return { value: fileSettingValue(setting, trimmed) };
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
 * (décision de la responsable fonctionnelle du 02.12.2026, ticket 02). De même
 * pour le modèle de l'assistant (décision du 04.12.2026, ticket 04). Refusé
 * aussi pour l'identifiant ou le secret d'un fournisseur activé quand le
 * fichier n'en donne pas : il faut d'abord le désactiver (RI17).
 */
export function checkRevertToFile(
  setting: InstallationSetting,
  fileHasValue: boolean,
  providerEnabled: boolean,
): InstallationSettingRefusal | null {
  if (fileHasValue) return null;
  if (setting === 'assistantUrl') return 'assistantUrlMissingFromFile';
  if (setting === 'assistantModel') return 'assistantModelMissingFromFile';
  return providerEnabled ? 'providerEnabledValueMissingFromFile' : null;
}

/**
 * Remplacer l'identifiant ou le secret d'un fournisseur activé demande une
 * confirmation : des valeurs fausses empêcheraient ses Utilisateurs de se
 * connecter. Sans blocage (RI18).
 */
export function needsReplaceConfirmation(setting: InstallationSetting, providerEnabled: boolean): boolean {
  return providerEnabled && settingProvider(setting) !== null;
}

/** Un Réglage d'installation vu par l'administrateur (RI7). */
export interface InstallationSettingDto {
  setting: InstallationSetting;
  /** Valeur effective ; vide si ni le fichier ni l'administrateur n'en donnent, et toujours vide pour un secret (RI12). */
  value: string;
  /** Une valeur effective existe : seul indice donné pour un secret (champ masqué). */
  hasValue: boolean;
  /** Le fichier `.env` donne une valeur (bouton « Revenir à la valeur du fichier » utilisable). */
  fileHasValue: boolean;
  /** Null : « valeur du fichier » ; sinon « remplacée le <date> par <administrateur> ». */
  replaced: { at: string; byName: string } | null;
}

/** Une ligne de l'historique (RI10), jamais modifiée ni effacée (RI11). */
export interface InstallationSettingChangeDto {
  id: string;
  setting: InstallationSetting;
  /** Valeur effective avant la modification ; vide si elle n'existait pas, et toujours pour un secret (RI12). */
  oldValue: string;
  /** Toujours vide pour un secret : l'historique indique seulement « valeur modifiée » (RI12). */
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
  /** Avis d'orientation et séances proposés (AO4) : réglages du passage de nuit et chiffres montrés. */
  orientation: boolean;
  settings: InstallationSettingDto[];
  history: InstallationSettingChangeDto[];
}

/** Onglet « Connexions » : identifiants et secrets des fournisseurs, et leur historique (ticket 03). */
export interface ConnectionsInstallationDto {
  settings: InstallationSettingDto[];
  history: InstallationSettingChangeDto[];
}
