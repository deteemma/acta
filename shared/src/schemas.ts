// Schémas de validation partagés par l'API, le web et le mobile.
import { z } from 'zod';
import { LOCALES } from './i18n.js';
import { can, INITIATIVE_ROLES } from './roles.js';

export const initiativeRoleSchema = z.enum(INITIATIVE_ROLES);

export const initiativeNameSchema = z.string().trim().min(1).max(120);

/** Code d'initiative : 2 à 10 lettres majuscules ou chiffres, commençant par une lettre. */
export const INITIATIVE_CODE_PATTERN = /^[A-Z][A-Z0-9]{1,9}$/;
export const initiativeCodeSchema = z.string().trim().regex(INITIATIVE_CODE_PATTERN);

export const createInitiativeSchema = z.object({
  code: initiativeCodeSchema,
  name: initiativeNameSchema,
});
export type CreateInitiativeInput = z.infer<typeof createInitiativeSchema>;

/** Approche d'analyse d'une initiative (tâche BABOK 3.1). */
export const ANALYSIS_APPROACHES = ['predictive', 'adaptive'] as const;
export type AnalysisApproach = (typeof ANALYSIS_APPROACHES)[number];
export const analysisApproachSchema = z.enum(ANALYSIS_APPROACHES);

/** Texte libre facultatif, sans mise en forme ; vide = pas de description. */
export const INITIATIVE_DESCRIPTION_MAX_LENGTH = 4000;
export const initiativeDescriptionSchema = z
  .string()
  .trim()
  .max(INITIATIVE_DESCRIPTION_MAX_LENGTH)
  .transform((text) => text || null)
  .nullable();

/** Date sans heure, au format AAAA-MM-JJ. */
const optionalDateSchema = z.iso.date().nullable();

/**
 * Modification de la fiche : seuls les champs fournis changent (le mobile hors
 * ligne n'envoie que le nom). Le code n'est modifiable que par le propriétaire.
 */
export const updateInitiativeSchema = z
  .object({
    code: initiativeCodeSchema,
    name: initiativeNameSchema,
    description: initiativeDescriptionSchema,
    analysisApproach: analysisApproachSchema.nullable(),
    startDate: optionalDateSchema,
    plannedEndDate: optionalDateSchema,
    /** Extension Agile activée ; le propriétaire seul la change (Extension Agile, D11). */
    agileExtensionEnabled: z.boolean(),
  })
  .partial()
  // Si les deux dates sont fournies, la fin prévue ne précède pas le début ;
  // la base vérifie aussi le cas où une seule des deux change.
  .refine((i) => !i.startDate || !i.plannedEndDate || i.plannedEndDate >= i.startDate, {
    path: ['plannedEndDate'],
  });
export type UpdateInitiativeInput = z.infer<typeof updateInitiativeSchema>;

/** Invitation d'un utilisateur connecté au moins une fois (règles d'équipe : team.ts). */
export const addMemberSchema = z.object({
  email: z.email(),
  role: initiativeRoleSchema,
  isTeamBa: z.boolean().default(false),
});
export type AddMemberInput = z.infer<typeof addMemberSchema>;

/** Une modification de membre change soit son rôle, soit son indication « BA de l'équipe ». */
export const updateMemberSchema = z.union([
  z.strictObject({ role: initiativeRoleSchema }),
  z.strictObject({ isTeamBa: z.boolean() }),
]);
export type UpdateMemberInput = z.infer<typeof updateMemberSchema>;

/** Initiative telle que renvoyée par l'API, avec le rôle de l'utilisateur courant. */
export interface InitiativeDto {
  id: string;
  code: string;
  name: string;
  description: string | null;
  analysisApproach: AnalysisApproach | null;
  /** AAAA-MM-JJ */
  startDate: string | null;
  /** AAAA-MM-JJ */
  plannedEndDate: string | null;
  /** Date d'archivage ; null pour une initiative active. */
  archivedAt: string | null;
  createdAt: string;
  myRole: z.infer<typeof initiativeRoleSchema>;
  /** Une référence a déjà été attribuée dans l'initiative : son code ne change plus (ticket 09). */
  codeFrozen: boolean;
  /** Extension Agile activée ; désactivée à la création (Extension Agile, D10). */
  agileExtensionEnabled: boolean;
}

/**
 * Le code d'une initiative se modifie par le propriétaire seul, tant qu'aucune
 * référence n'a été attribuée (ticket 09) et que l'initiative n'est pas archivée.
 */
export const canEditInitiativeCode = (initiative: Pick<InitiativeDto, 'myRole' | 'codeFrozen' | 'archivedAt'>) =>
  can(initiative.myRole, 'editCode', { archived: initiative.archivedAt != null }) && !initiative.codeFrozen;

/**
 * L'Extension Agile s'active et se désactive par le propriétaire seul, jamais sur
 * une initiative archivée ; indépendamment de l'approche d'analyse (Extension Agile, D11, D12).
 */
export const canToggleAgileExtension = (initiative: Pick<InitiativeDto, 'myRole' | 'archivedAt'>) =>
  can(initiative.myRole, 'toggleAgileExtension', { archived: initiative.archivedAt != null });

/**
 * Refus de désactiver l'Extension Agile : des actions de l'initiative portent une
 * technique agile, quel que soit leur statut ; leur nombre est dans le corps (D13).
 */
export const AGILE_TECHNIQUES_IN_USE = 'agileTechniquesInUse';
export interface AgileTechniquesInUseBody {
  refusal: typeof AGILE_TECHNIQUES_IN_USE;
  count: number;
}

export interface InitiativeMemberDto {
  userId: string;
  email: string | null;
  displayName: string | null;
  role: z.infer<typeof initiativeRoleSchema>;
  /** Membre de l'équipe BA de l'initiative (ADR-0015). */
  isTeamBa: boolean;
  /** Vrai pour l'utilisateur courant. */
  isMe: boolean;
}

/** Désignation d'un propriétaire, tracée à chaque passage au rôle de propriétaire (ADR-0015). */
export interface OwnerDesignationDto {
  /** Nouveau propriétaire. */
  user: MemberNameDto;
  /** Auteur de la désignation ; null si faite hors de l'application. */
  designatedBy: MemberNameDto | null;
  designatedAt: string;
}

/** Nom d'un utilisateur, qu'il soit encore membre ou non. */
export interface MemberNameDto {
  userId: string;
  email: string | null;
  displayName: string | null;
}

/** Nom affiché d'un membre : son nom, à défaut son courriel, à défaut son identifiant. */
export const memberName = (member: MemberNameDto) => member.displayName ?? member.email ?? member.userId;

export const localeSchema = z.enum(LOCALES);

/**
 * Réglages du compte, modifiés un à un : langue (ADR-0013), bulles d'aide
 * (thèmes TH32) et repli de « Ce qui est attendu de vous » (thèmes TH20).
 * Un APK d'avant les thèmes n'envoie que la langue (TH39).
 */
export const updateMeSchema = z
  .object({
    locale: localeSchema.optional(),
    helpTipsEnabled: z.boolean().optional(),
    expectedOfYouCollapsed: z.boolean().optional(),
  })
  .refine((input) => Object.values(input).some((value) => value !== undefined), {
    message: 'Au moins un réglage à modifier',
  });
export type UpdateMeInput = z.infer<typeof updateMeSchema>;

/**
 * Utilisateur courant ; `locale` vaut null tant qu'il n'a pas choisi sa langue.
 * Les réglages jamais choisis valent leur valeur par défaut : bulles activées,
 * bloc déplié (thèmes TH20, TH32).
 */
export interface MeDto {
  id: string;
  email: string | null;
  displayName: string | null;
  locale: z.infer<typeof localeSchema> | null;
  /** Porte le rôle administrateur de l'application (ADR-0005). */
  isAdmin: boolean;
  /**
   * Dernière ouverture du panneau des alertes (ticket 15) ; avant la première,
   * date de référence : déploiement des alertes ou création du compte.
   */
  alertsSeenAt: string;
  /** Alertes (alertKey) de la liste à la dernière ouverture ; null avant la première. */
  alertsSeenKeys: string[] | null;
  /**
   * Bulles d'aide de la colonne de gauche activées (thèmes TH32). Absent d'un
   * serveur d'avant les thèmes (ADR-0031) : valoir alors true.
   */
  helpTipsEnabled?: boolean;
  /**
   * « Ce qui est attendu de vous » replié, pour tous les thèmes (thèmes TH20).
   * Absent d'un serveur d'avant les thèmes (ADR-0031) : valoir alors false.
   */
  expectedOfYouCollapsed?: boolean;
}

/** Ouverture du panneau des alertes : les alertes alors listées (alertKey). */
export const markAlertsSeenSchema = z.object({
  alertKeys: z.array(z.string().max(100)).max(1000),
});
export type MarkAlertsSeenInput = z.infer<typeof markAlertsSeenSchema>;

/**
 * Création d'un compte par l'administrateur (ticket 05). Le mot de passe est
 * temporaire : la personne le change à sa première connexion.
 */
export const TEMPORARY_PASSWORD_MIN_LENGTH = 6;
export const createAccountSchema = z.object({
  username: z.string().trim().min(1).max(255),
  email: z.email(),
  firstName: z.string().trim().min(1).max(255),
  lastName: z.string().trim().min(1).max(255),
  temporaryPassword: z.string().min(TEMPORARY_PASSWORD_MIN_LENGTH),
});
export type CreateAccountInput = z.infer<typeof createAccountSchema>;

/** Une modification de compte l'active ou le désactive, ou donne ou retire le rôle administrateur. */
export const updateAccountSchema = z.union([
  z.strictObject({ enabled: z.boolean() }),
  z.strictObject({ isAdmin: z.boolean() }),
]);
export type UpdateAccountInput = z.infer<typeof updateAccountSchema>;

/** Compte de l'application, tel que Keycloak le connaît. Jamais supprimé, seulement désactivé. */
export interface AccountDto {
  id: string;
  username: string;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  enabled: boolean;
  isAdmin: boolean;
  createdAt: string | null;
  /** Fournisseur de connexion dont le compte est né (CE17) ; null pour un compte à mot de passe. */
  provider: string | null;
  /** Acceptation de sa Demande d'accès (CE14) : auteur et date ; null sinon. */
  acceptedByName: string | null;
  acceptedAt: string | null;
}

/**
 * Initiative sans propriétaire actif, vue par l'administrateur : son nom, son
 * code et ses membres, rien d'autre de son contenu.
 */
export interface OrphanInitiativeDto {
  id: string;
  code: string;
  name: string;
  members: OrphanInitiativeMemberDto[];
}

export interface OrphanInitiativeMemberDto extends MemberNameDto {
  role: z.infer<typeof initiativeRoleSchema>;
  /** Compte non désactivé. */
  active: boolean;
}

export const designateOwnerSchema = z.object({ userId: z.string().min(1) });
export type DesignateOwnerInput = z.infer<typeof designateOwnerSchema>;

/** Configuration publique servie par l'API à /api/config (web et mobile). */
export interface PublicConfigDto {
  oidcIssuerUrl: string;
  webClientId: string;
  mobileClientId: string;
  /** Assistant installé (AS25) : faux, rien de l'assistant n'apparaît. */
  assistant: boolean;
  /** Avis d'orientation proposés : assistant installé et adresse d'Ollama connue (AO4). */
  orientation: boolean;
  /** Numéro du dernier APK publié (ADR-0031, décision 4) ; null : aucun APK publié (HL33). */
  latestApkVersion: string | null;
}
