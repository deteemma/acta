// Le module ne connaît le socle que par ses variables d'environnement (ADR-0007).
import {
  assistantApiKey,
  fileSettingValue,
  INSTALLATION_SETTINGS,
  type InstallationSetting,
  nightlyTime,
  type OrientationAttemptPolicy,
  orientationAttempts,
  orientationRetryDelayMinutes,
} from '@app/shared';
import { z } from 'zod';

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.url(),
  PUBLIC_URL: z.url(),
  OIDC_ISSUER_URL: z.url(),
  // Adresse interne des clés de Keycloak ; par défaut, celle de l'émetteur.
  OIDC_JWKS_URL: z.url().optional(),
  OIDC_AUDIENCE: z.string().min(1).default('api'),
  // Secret du compte technique « api-admin » (administration des comptes, ticket 05).
  KEYCLOAK_ADMIN_CLIENT_SECRET: z.string().optional(),
  // Identifiants des Fournisseurs de connexion (ADR-0027) : valeurs du fichier de
  // Réglages d'installation (ADR-0029). Identifiant vide = « non configuré », comme
  // le décide scripts/appliquer-realm.sh du socle.
  GOOGLE_CLIENT_ID: z.string().default(''),
  GOOGLE_CLIENT_SECRET: z.string().default(''),
  MICROSOFT_CLIENT_ID: z.string().default(''),
  MICROSOFT_CLIENT_SECRET: z.string().default(''),
  WEB_DIST_DIR: z.string().optional(),
  // Dossier du dernier APK publié et de son numéro, monté hors de l'image (ADR-0031).
  APK_DIR: z.string().optional(),
  // Instance Hermes d'ACTA (AS35, ADR-0022) ; vides = assistant absent (AS25).
  // HERMES_URL est la valeur du fichier d'un Réglage d'installation (ADR-0029).
  HERMES_URL: z.string().optional(),
  HERMES_API_KEY: z.string().optional(),
  // Modèle d'Ollama, valeur du fichier d'un Réglage d'installation (ADR-0029) ;
  // compose.yaml donne à l'API la même valeur par défaut qu'à l'assistant.
  OLLAMA_MODEL: z.string().optional(),
  // Adresse d'Ollama pour les appels directs (ADR-0035) ; vide = pas d'avis d'orientation (AO4).
  OLLAMA_URL: z.union([z.literal(''), z.url()]).optional(),
  // Heure du passage de nuit, HH:MM ; toute autre valeur vaut 02:00 (AO53).
  ORIENTATION_NIGHTLY_TIME: z.string().optional(),
  // Tentatives d'un avis (0 à 3) et délai entre deux (5 à 180 min) ; toute autre valeur : 1 et 30 (AO53).
  ORIENTATION_ATTEMPTS: z.string().optional(),
  ORIENTATION_RETRY_DELAY_MINUTES: z.string().optional(),
});

/** Accès à l'API d'administration de Keycloak par le compte technique « api-admin ». */
export interface KeycloakAdminConfig {
  /** Ex. http://keycloak:8080/admin/realms/acta */
  adminUrl: string;
  tokenUrl: string;
  clientId: string;
  clientSecret: string;
}

export class AppConfig {
  readonly port: number;
  readonly databaseUrl: string;
  readonly publicUrl: string;
  readonly oidcIssuerUrl: string;
  readonly oidcJwksUrl: string;
  readonly oidcAudience: string;
  readonly webDistDir: string | undefined;
  /** Dossier du dernier APK publié (ADR-0031, décision 4) ; absent hors de l'image. */
  readonly apkDir: string | undefined;
  /** Null tant que le secret du compte technique n'est pas dans .env : administration indisponible. */
  readonly keycloakAdmin: KeycloakAdminConfig | null;
  /**
   * Clé de Hermes (AS35) ; null : assistant non installé (AS25). L'adresse est un
   * Réglage d'installation : InstallationSettingsService.assistantConnection().
   */
  readonly assistantApiKey: string | null;
  /** Adresse d'Ollama pour les appels directs (ADR-0035) ; null : pas d'avis d'orientation (AO4). */
  readonly ollamaUrl: string | null;
  /** Heure du passage de nuit, HH:MM, à l'heure du serveur (AO7, AO53). */
  readonly nightlyTime: string;
  /** Tentatives d'un avis d'orientation et délai entre deux (AO10, AO53). */
  readonly attemptPolicy: OrientationAttemptPolicy;
  /** Valeurs des Réglages d'installation données par .env (RI4) ; vide si absente. */
  readonly fileSettings: Readonly<Record<InstallationSetting, string>>;

  constructor(env: NodeJS.ProcessEnv = process.env) {
    const parsed = envSchema.parse(env);
    this.port = parsed.PORT;
    this.databaseUrl = parsed.DATABASE_URL;
    this.publicUrl = parsed.PUBLIC_URL.replace(/\/$/, '');
    this.oidcIssuerUrl = parsed.OIDC_ISSUER_URL.replace(/\/$/, '');
    this.oidcJwksUrl =
      parsed.OIDC_JWKS_URL ?? `${this.oidcIssuerUrl}/protocol/openid-connect/certs`;
    this.oidcAudience = parsed.OIDC_AUDIENCE;
    this.webDistDir = parsed.WEB_DIST_DIR;
    this.apkDir = parsed.APK_DIR;
    this.keycloakAdmin = parsed.KEYCLOAK_ADMIN_CLIENT_SECRET
      ? keycloakAdminConfig(this.oidcJwksUrl, parsed.KEYCLOAK_ADMIN_CLIENT_SECRET)
      : null;
    this.assistantApiKey = assistantApiKey(parsed.HERMES_API_KEY);
    this.ollamaUrl = parsed.OLLAMA_URL || null;
    this.nightlyTime = nightlyTime(parsed.ORIENTATION_NIGHTLY_TIME);
    this.attemptPolicy = {
      attempts: orientationAttempts(parsed.ORIENTATION_ATTEMPTS),
      retryDelayMinutes: orientationRetryDelayMinutes(parsed.ORIENTATION_RETRY_DELAY_MINUTES),
    };
    const raw = {
      assistantUrl: parsed.HERMES_URL,
      assistantModel: parsed.OLLAMA_MODEL,
      googleClientId: parsed.GOOGLE_CLIENT_ID,
      googleClientSecret: parsed.GOOGLE_CLIENT_SECRET,
      microsoftClientId: parsed.MICROSOFT_CLIENT_ID,
      microsoftClientSecret: parsed.MICROSOFT_CLIENT_SECRET,
    } satisfies Record<InstallationSetting, string | undefined>;
    this.fileSettings = Object.fromEntries(
      INSTALLATION_SETTINGS.map((setting) => [setting, fileSettingValue(setting, raw[setting])]),
    ) as Record<InstallationSetting, string>;
  }
}

/**
 * Adresses déduites de celle des clés (interne au réseau « socle ») :
 * <keycloak>/realms/<realm>/protocol/openid-connect/certs.
 */
function keycloakAdminConfig(jwksUrl: string, clientSecret: string): KeycloakAdminConfig {
  const match = /^(.+)\/realms\/([^/]+)\/protocol\/openid-connect\/certs$/.exec(jwksUrl);
  if (!match) throw new Error(`OIDC_JWKS_URL inattendue : ${jwksUrl}`);
  const [, base, realm] = match;
  return {
    adminUrl: `${base}/admin/realms/${realm}`,
    tokenUrl: `${base}/realms/${realm}/protocol/openid-connect/token`,
    clientId: 'api-admin',
    clientSecret,
  };
}
