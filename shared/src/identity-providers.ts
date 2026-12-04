// Activation des Fournisseurs de connexion (ADR-0027, connexion-externe ticket 03) :
// règles écrites une seule fois ici, appliquées par l'API ; l'onglet
// « Connexions » les présente. La base n'en garde que le choix (migration 0052).
import type { IdentityProvider } from './access-requests.js';
import type { AccountState, AdminRefusal } from './admin.js';

/**
 * État effectif d'un fournisseur (CE24) : à l'installation, activé si ses
 * identifiants sont dans `.env` ; ensuite, le choix d'un administrateur
 * (`null` tant qu'il n'y en a pas) l'emporte. Sans identifiants, il reste
 * désactivé (CE22).
 */
export function isProviderEnabled(configured: boolean, choice: boolean | null): boolean {
  return configured && (choice ?? true);
}

/**
 * Le fournisseur devient « configuré » (identifiant client renseigné, du
 * fichier ou de l'Administration, RI15) : il reste désactivé jusqu'à une
 * activation explicite, et l'API enregistre ce choix (RI16).
 */
export function becomesConfigured(configuredBefore: boolean, configuredAfter: boolean): boolean {
  return !configuredBefore && configuredAfter;
}

/** Compte vu sous l'angle de sa connexion : état Keycloak, mot de passe, fournisseur d'origine. */
export interface AccountSignIn extends AccountState {
  /** Mot de passe, même temporaire : la connexion par mot de passe est toujours proposée (CE23). */
  hasPassword: boolean;
  /** Fournisseur dont le compte est né ; null pour un compte à mot de passe. */
  provider: string | null;
}

/** Vrai si le compte, actif, peut se connecter : mot de passe, ou fournisseur d'origine activé (CE26). */
function canSignIn(account: AccountSignIn, enabledProviders: readonly IdentityProvider[]): boolean {
  if (!account.enabled) return false;
  return account.hasPassword || enabledProviders.some((p) => p === account.provider);
}

const without = (providers: readonly IdentityProvider[], alias: IdentityProvider) => providers.filter((p) => p !== alias);

/**
 * Vérifie l'activation (`enable` vrai) ou la désactivation du fournisseur
 * `alias` par `actorId`, d'après l'état actuel des comptes et les fournisseurs
 * activés avant le changement ; null s'il est permis.
 * - l'auteur doit être encore administrateur actif (son jeton peut dater d'avant
 *   le retrait de son rôle) ;
 * - un fournisseur non configuré ne se change pas (CE22) ;
 * - une désactivation qui ne laisse aucun administrateur actif capable de se
 *   connecter est refusée (CE26). Les deux fournisseurs peuvent être désactivés
 *   ensemble (CE23).
 */
export function checkProviderChange(
  accounts: readonly AccountSignIn[],
  actorId: string,
  alias: IdentityProvider,
  configured: boolean,
  enable: boolean,
  enabledProviders: readonly IdentityProvider[],
): AdminRefusal | null {
  const actor = accounts.find((a) => a.id === actorId);
  if (!actor?.enabled || !actor.isAdmin) return 'forbidden';
  if (!configured) return 'providerNotConfigured';
  if (enable) return null;
  const remaining = without(enabledProviders, alias);
  return accounts.some((a) => a.isAdmin && canSignIn(a, remaining)) ? null : 'noAdminCanSignIn';
}

/** Ce qu'annonce la confirmation d'une désactivation (CE25). */
export interface DeactivationImpactDto {
  /** Utilisateurs qui ne pourront plus se connecter : nés du fournisseur, au compte actif, sans mot de passe. */
  users: number;
  /** L'administrateur qui désactive en fait partie. */
  includesYou: boolean;
}

/**
 * Utilisateurs (`accounts`, sans les Demandes d'accès) qui peuvent se connecter
 * aujourd'hui et ne le pourront plus une fois `alias` désactivé (CE25).
 */
export function deactivationImpact(
  accounts: readonly AccountSignIn[],
  actorId: string,
  alias: IdentityProvider,
  enabledProviders: readonly IdentityProvider[],
): DeactivationImpactDto {
  const remaining = without(enabledProviders, alias);
  const losing = accounts.filter((a) => canSignIn(a, enabledProviders) && !canSignIn(a, remaining));
  return { users: losing.length, includesYou: losing.some((a) => a.id === actorId) };
}

/** Un fournisseur tel que le présente l'onglet « Connexions » (CE21, CE22). */
export interface IdentityProviderDto {
  alias: IdentityProvider;
  /** Identifiants présents dans `.env` ; sinon « non configuré », interrupteur grisé. */
  configured: boolean;
  enabled: boolean;
  /** Dernière modification par un administrateur ; null sans modification. Pas d'historique. */
  updatedByName: string | null;
  updatedAt: string | null;
}
