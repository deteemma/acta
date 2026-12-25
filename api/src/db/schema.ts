// Types Kysely des tables (voir api/migrations). À tenir à jour avec les migrations.
import type { ColumnType, Generated } from 'kysely';
import type {
  ProposalKind,
  AccessRequestStatus,
  AnalysisApproach,
  AssistantCancellationReason,
  AssistantFailureReason,
  AssistantMode,
  AssistantProposal,
  AssistantRequestStatus,
  AssistantUsage,
  BackgroundSnapshot,
  ConclusionDecider,
  InitiativeRole,
  InstallationSetting,
  LinkKind,
  Locale,
  NeedNature,
  OrientationAdviceContent,
  OrientationFailureReason,
  PageDoc,
  PageTemplateOrigin,
  QuestioningFailureReason,
  QuestioningSessionStatus,
  QuestioningTurnKind,
  ReadElement,
  ReferenceCategory,
  RequirementSnapshot,
  RequirementStatus,
  RequirementSubtype,
  RequirementType,
  StakeholderKind,
  StakeholderLevel,
  StakeholderRole,
  RiskLevel,
  ScenarioSnapshot,
  TicketSnapshot,
  StatusTone,
  TicketStatus,
  TicketType,
} from '@app/shared';

type Timestamp = ColumnType<Date, Date | string | undefined, Date | string>;
/** Colonne facultative : absente à l'insertion. */
type Optional<T> = ColumnType<T | null, T | null | undefined, T | null>;
/**
 * Version du guide de l'assistant d'un élément créé en retenant une proposition
 * (migration 0060, AO27) : posée à la création seulement, null pour un élément créé à la main.
 */
type AssistantGuideVersion = ColumnType<string | null, string | null | undefined, never>;

/**
 * Demande d'accès d'une personne arrivée par Google ou Microsoft (migrations 0050
 * et 0051, ADR-0026). Décision écrite par les fonctions admin_* seulement.
 */
export interface AccessRequestTable {
  account_id: string;
  email: string | null;
  display_name: string | null;
  provider: string;
  status: ColumnType<AccessRequestStatus, 'pending' | undefined, never>;
  created_at: Generated<Date>;
  decided_by: ColumnType<string | null, undefined, never>;
  decided_by_name: ColumnType<string | null, undefined, never>;
  decided_at: ColumnType<Date | null, undefined, never>;
}

/**
 * Choix d'un administrateur pour un Fournisseur de connexion (migration 0052,
 * ADR-0027). Lu par l'administrateur seulement ; écrit par
 * admin_set_identity_provider.
 */
export interface IdentityProviderSettingTable {
  alias: ColumnType<string, never, never>;
  enabled: ColumnType<boolean, never, never>;
  updated_by: ColumnType<string, never, never>;
  updated_by_name: ColumnType<string, never, never>;
  updated_at: ColumnType<Date, never, never>;
}

/** Réglage d'installation remplacé par un administrateur (migration 0053) : écrit par les fonctions admin_* seulement. */
export interface InstallationSettingTable {
  setting: ColumnType<InstallationSetting, never, never>;
  value: ColumnType<string, never, never>;
  updated_by: ColumnType<string, never, never>;
  updated_by_name: ColumnType<string, never, never>;
  updated_at: ColumnType<Date, never, never>;
}

/** Historique des Réglages d'installation (migration 0053) : ni modifié ni effacé. */
export interface InstallationSettingChangeTable {
  id: ColumnType<string, never, never>;
  setting: ColumnType<InstallationSetting, never, never>;
  old_value: ColumnType<string, never, never>;
  new_value: ColumnType<string, never, never>;
  reverted_to_file: ColumnType<boolean, never, never>;
  changed_by: ColumnType<string, never, never>;
  changed_by_name: ColumnType<string, never, never>;
  changed_at: ColumnType<Date, never, never>;
}

export interface AppUserTable {
  id: string;
  email: string | null;
  display_name: string | null;
  locale: Generated<Locale | null>;
  /** Dernière ouverture du panneau des alertes, ou date de référence (migration 0016). */
  alerts_seen_at: Generated<Date>;
  /** Alertes listées à la dernière ouverture ; null avant la première. */
  alerts_seen_keys: Generated<string[] | null>;
  /** Bulles d'aide activées ; par défaut oui (migration 0057, thèmes TH32). */
  help_tips_enabled: Generated<boolean>;
  /** « Ce qui est attendu de vous » replié ; par défaut non (migration 0057, thèmes TH20). */
  expected_of_you_collapsed: Generated<boolean>;
  /** Compte désactivé dans Keycloak ; écrit par admin_set_user_deactivated (migration 0007). */
  deactivated_at: ColumnType<Date | null, undefined, never>;
  /** Acceptation de sa Demande d'accès ; écrits par admin_accept_access_request (migration 0051). */
  accepted_by_name: ColumnType<string | null, undefined, never>;
  accepted_at: ColumnType<Date | null, undefined, never>;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface InitiativeTable {
  id: string;
  code: string;
  name: string;
  description: Optional<string>;
  analysis_approach: Optional<AnalysisApproach>;
  /** Colonnes « date » : lues en texte AAAA-MM-JJ (voir InitiativesService). */
  start_date: Optional<string>;
  planned_end_date: Optional<string>;
  archived_at: ColumnType<Date | null, undefined, Date | string | null>;
  archived_by: Optional<string>;
  /** Extension Agile activée ; désactivée à la création (Extension Agile, D10). */
  agile_extension_enabled: Generated<boolean>;
  created_by: Generated<string>;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface InitiativeMemberTable {
  initiative_id: string;
  user_id: string;
  role: InitiativeRole;
  is_team_ba: Generated<boolean>;
  created_at: Timestamp;
}

/** Écrite seulement par un déclencheur (migration 0005). */
export interface OwnerDesignationTable {
  id: Generated<string>;
  initiative_id: string;
  user_id: string;
  designated_by: string | null;
  designated_at: Timestamp;
}

/** Ticket (migrations 0010, 0018, 0019) : référence, statut initial, auteurs et dates écrits par un déclencheur. */
export interface TicketTable {
  id: string;
  initiative_id: string;
  type: ColumnType<TicketType, TicketType, never>;
  reference: ColumnType<string, never, never>;
  title: string;
  description: Optional<string>;
  /** Action seulement ; obligatoire pour elle (contrainte ticket_action_fields). */
  task_id: Optional<string>;
  technique_id: Optional<string>;
  /** Technique agile (Extension Agile, D14) ; seulement si le module est activé sur l'initiative. */
  agile_technique_id: Optional<string>;
  /** Obligatoire pour l'Action, facultatif pour les autres types. */
  assignee_id: Optional<string>;
  /** Dernière attribution (migration 0016) : écrite par un déclencheur. */
  assigned_by: ColumnType<string, never, never>;
  assigned_at: ColumnType<Date, never, never>;
  /** Colonne « date » : lue en texte AAAA-MM-JJ (voir ActionsService). */
  due_date: Optional<string>;
  status: Generated<TicketStatus>;
  epic_id: Optional<string>;
  /** Risque seulement. */
  probability: Optional<RiskLevel>;
  impact: Optional<RiskLevel>;
  /** Suggestion d'où l'action est créée (migration 0015) ; fixée à la création. */
  suggestion_key: Optional<string>;
  assistant_guide_version: AssistantGuideVersion;
  created_by: ColumnType<string, never, never>;
  created_at: ColumnType<Date, never, never>;
  updated_by: ColumnType<string, never, never>;
  updated_at: ColumnType<Date, never, never>;
}

/** Page (migration 0020) : référence, auteurs et dates écrits par un déclencheur. */
export interface PageTable {
  id: string;
  initiative_id: string;
  reference: ColumnType<string, never, never>;
  title: string;
  /** JSON de Tiptap (ADR-0019), validé par pageContentSchema. */
  content: ColumnType<PageDoc | null, string | null, string | null>;
  parent_id: Optional<string>;
  position: number;
  created_by: ColumnType<string, never, never>;
  created_at: ColumnType<Date, never, never>;
  updated_by: ColumnType<string, never, never>;
  updated_at: ColumnType<Date, never, never>;
  /** Modèle d'origine et son nom à la création (migration 0025) : posés à l'insertion, figés ensuite. */
  template_id: ColumnType<string | null, string | null | undefined, never>;
  template_name: ColumnType<string | null, string | null | undefined, never>;
  /** Tâche du modèle, posée par la base à l'insertion. */
  task_id: ColumnType<string | null, never, never>;
}

/** Fonctionnalité d'une exigence (migration 0033, phase 3) : sa langue ; auteur posé par la base. */
export interface GherkinFeatureTable {
  requirement_id: ColumnType<string, string, never>;
  initiative_id: ColumnType<string, string, never>;
  language: Locale;
  created_by: ColumnType<string, never, never>;
  created_at: ColumnType<Date, never, never>;
}

/** Contexte d'une Fonctionnalité (migration 0033, phase 3) : auteurs et état posés par la base. */
export interface GherkinBackgroundTable {
  requirement_id: ColumnType<string, string, never>;
  initiative_id: ColumnType<string, string, never>;
  text: string;
  row_version: ColumnType<number, never, never>;
  created_by: ColumnType<string, never, never>;
  created_at: ColumnType<Date, never, never>;
  updated_by: ColumnType<string, never, never>;
  updated_at: ColumnType<Date, never, never>;
}

/** Historique d'un scénario (migration 0034) : écrit seulement par la base, en lecture seule. */
export interface GherkinScenarioVersionTable {
  id: ColumnType<string, never, never>;
  initiative_id: ColumnType<string, never, never>;
  scenario_id: ColumnType<string, never, never>;
  changed_by: ColumnType<string, never, never>;
  changed_at: ColumnType<Date, never, never>;
  snapshot_before: ColumnType<ScenarioSnapshot, never, never>;
  snapshot_after: ColumnType<ScenarioSnapshot, never, never>;
}

/** Historique du Contexte (migration 0034) : écrit seulement par la base, en lecture seule. */
export interface GherkinBackgroundVersionTable {
  id: ColumnType<string, never, never>;
  initiative_id: ColumnType<string, never, never>;
  requirement_id: ColumnType<string, never, never>;
  changed_by: ColumnType<string, never, never>;
  changed_at: ColumnType<Date, never, never>;
  snapshot_before: ColumnType<BackgroundSnapshot, never, never>;
  snapshot_after: ColumnType<BackgroundSnapshot, never, never>;
}

/** Scénario Gherkin d'une exigence (migration 0032, phase 3) : référence, place, auteurs et état posés par la base. */
export interface GherkinScenarioTable {
  id: string;
  initiative_id: string;
  requirement_id: string;
  reference: ColumnType<string, never, never>;
  title: string;
  text: string;
  position: ColumnType<number, never, number>;
  row_version: ColumnType<number, never, never>;
  created_by: ColumnType<string, never, never>;
  created_at: ColumnType<Date, never, never>;
  updated_by: ColumnType<string, never, never>;
  updated_at: ColumnType<Date, never, never>;
}

/** Modèle de page (migrations 0025 et 0030) : écrit seulement par les fonctions admin_* (ticket 30). */
export interface PageTemplateTable {
  id: ColumnType<string, never, never>;
  name_fr: string;
  name_en: string;
  content_fr: ColumnType<PageDoc, string, string>;
  content_en: ColumnType<PageDoc, string, string>;
  task_id: string | null;
  origin: PageTemplateOrigin;
  active: boolean;
  /** Une page a déjà été créée depuis ce modèle : il ne se supprime plus. */
  used: ColumnType<boolean, never, never>;
}

/**
 * Enregistrement de page (migration 0021) : écrit par la base à chaque changement
 * du titre ou du contenu ; seuls la version, sa note et la suppression changent.
 */
export interface PageRevisionTable {
  id: ColumnType<string, never, never>;
  sequence: ColumnType<string, never, never>;
  initiative_id: ColumnType<string, never, never>;
  page_id: ColumnType<string, never, never>;
  title: ColumnType<string | null, never, never>;
  content: ColumnType<PageDoc | null, never, never>;
  created_by: ColumnType<string, never, never>;
  created_at: ColumnType<Date, never, never>;
  version_number: ColumnType<number | null, never, number>;
  version_note: ColumnType<string | null, never, string | null>;
  deleted_by: ColumnType<string | null, never, never>;
  /** Écrire une date supprime l'enregistrement : la base pose l'auteur, la date et retire le contenu. */
  deleted_at: ColumnType<Date | null, never, Date>;
}

/** Commentaire d'un ticket ou d'une page (migration 0023) : auteur et dates écrits par la base. */
export interface CommentTable {
  id: ColumnType<string, string, never>;
  initiative_id: ColumnType<string, string, never>;
  ticket_id: ColumnType<string | null, string | null, never>;
  page_id: ColumnType<string | null, string | null, never>;
  /** Mettre le texte à null supprime le commentaire : la base pose l'auteur et la date de la suppression. */
  body: ColumnType<string | null, string, string | null>;
  created_by: ColumnType<string, never, never>;
  created_at: ColumnType<Date, never, never>;
  edited_at: ColumnType<Date | null, never, never>;
  deleted_by: ColumnType<string | null, never, never>;
  deleted_at: ColumnType<Date | null, never, never>;
}

/** Paramètres de l'application, une seule ligne (migration 0024) ; écrits seulement par admin_set_attachment_quota (migration 0031). */
export interface AppSettingsTable {
  id: ColumnType<boolean, never, never>;
  attachment_quota_mb: ColumnType<number, never, never>;
  /** Paramètres de l'assistant (migration 0038, AS32). */
  assistant_concurrency: ColumnType<number, never, never>;
  assistant_quick_timeout_minutes: ColumnType<number, never, never>;
  assistant_thorough_timeout_minutes: ColumnType<number, never, never>;
  assistant_max_data_tokens: ColumnType<number, never, never>;
}

/**
 * Demande à l'assistant (migration 0038) : privée à son auteur ; seul le
 * traitement de fond la fait avancer, la base pose la date de fin.
 */
export interface AssistantRequestTable {
  id: ColumnType<string, string, never>;
  initiative_id: ColumnType<string, string, never>;
  author_id: ColumnType<string, string | undefined, never>;
  usage: ColumnType<AssistantUsage, AssistantUsage, never>;
  element_ids: ColumnType<string[], string[] | undefined, never>;
  /** Références de l'élément choisi, écrites par la base à la création (migration 0041). */
  element_references: ColumnType<string[], never, never>;
  question: ColumnType<string | null, string | null | undefined, never>;
  mode: ColumnType<AssistantMode, AssistantMode, never>;
  /** L'initiative est transmise ; faux seulement pour Relire une page, la traçabilité et la question libre (migrations 0048 et 0049, AS41, AS42). */
  initiative_sent: ColumnType<boolean, boolean | undefined, never>;
  /** Question libre rangée sur la page jointe en premier (migration 0049, AS42). */
  placed_on_page: ColumnType<boolean, boolean | undefined, never>;
  locale: ColumnType<Locale, Locale, never>;
  status: ColumnType<AssistantRequestStatus, AssistantRequestStatus | undefined, AssistantRequestStatus>;
  created_at: ColumnType<Date, never, never>;
  read_at: ColumnType<Date | null, never, Date | string>;
  /** Empreintes des éléments transmis, au passage En cours (migration 0044, AS19). */
  read_elements: ColumnType<ReadElement[] | null, never, string>;
  finished_at: ColumnType<Date | null, never, never>;
  timeout_minutes: ColumnType<number | null, never, number>;
  hermes_run_id: ColumnType<string | null, never, string>;
  /** Adresse de l'assistant au passage En cours (migration 0053, RI5) ; null avant cette migration. */
  hermes_url: ColumnType<string | null, never, string>;
  advice: ColumnType<string | null, never, string>;
  failure_reason: ColumnType<AssistantFailureReason | null, never, AssistantFailureReason>;
  cancellation_reason: ColumnType<AssistantCancellationReason | null, never, AssistantCancellationReason>;
  /** Ouverture de la carte par l'auteur, datée par la base (migration 0046, AS23). */
  opened_at: ColumnType<Date | null, never, Date | string>;
}

/** Dernier avis d'orientation réussi d'une initiative (migration 0058, AO16) : écrit par le traitement de fond seul. */
export interface OrientationAdviceTable {
  initiative_id: ColumnType<string, string, never>;
  /** Renouvelé quand un nouvel avis remplace le précédent (migration 0060, AO26). */
  id: Generated<string>;
  read_at: ColumnType<Date, Date, Date>;
  locale: Locale;
  guide_version: string;
  situation: string;
  /** Thème du Parcours, de 1 à 8. */
  theme: number;
  theme_reason: string;
  to_do: ColumnType<OrientationAdviceContent['toDo'], string, string>;
  proposals: ColumnType<AssistantProposal[], string, string>;
  /** Empreintes des éléments lus (AO8, AO19). */
  read_elements: ColumnType<ReadElement[], string, string>;
}

/** Proposition retenue d'un avis d'orientation (migration 0060, AO26) : créée, jamais modifiée ni effacée. */
export interface OrientationRetainedProposalTable {
  advice_id: string;
  proposal_index: number;
  initiative_id: string;
  kind: ProposalKind;
  guide_version: string;
  /** Thème désigné par l'avis, inscrit par la base (migration 0067, AO55) ; null : avis remplacé avant elle. */
  theme: ColumnType<number | null, never, never>;
  element_id: string;
  retained_by: Generated<string>;
  retained_at: Generated<Date>;
}

/**
 * Proposition écartée d'un avis d'orientation (migration 0063, AO28, AO31) :
 * gardée quand l'avis est remplacé, effacée par « Revenir sur ce choix ».
 */
export interface OrientationRejectedProposalTable {
  advice_id: string;
  proposal_index: number;
  initiative_id: string;
  kind: ProposalKind;
  title: string;
  guide_version: string;
  /** Comme pour une proposition retenue (migration 0067, AO55). */
  theme: ColumnType<number | null, never, never>;
  rejected_by: Generated<string>;
  rejected_at: Generated<Date>;
}

/** Passage de nuit commencé (migration 0058, AO7) ; `night` au format AAAA-MM-JJ. */
export interface OrientationNightTable {
  night: ColumnType<Date, string, never>;
  started_at: ColumnType<Date, never, never>;
}

/** Avis d'orientation en file, en cours ou terminé (migration 0058, AO7, AO9) : traitement de fond seul. */
export interface OrientationJobTable {
  id: ColumnType<string, never, never>;
  initiative_id: ColumnType<string, string, never>;
  night: ColumnType<Date, string, never>;
  status: ColumnType<'pending' | 'running' | 'succeeded' | 'failed', never, 'pending' | 'running' | 'succeeded' | 'failed'>;
  created_at: ColumnType<Date, Date, never>;
  read_at: ColumnType<Date | null, never, Date | null>;
  finished_at: ColumnType<Date | null, never, Date>;
  timeout_minutes: ColumnType<number | null, never, number | null>;
  failure_reason: ColumnType<string | null, never, OrientationFailureReason>;
  /** Tentatives et délai fixés au début du passage (migration 0062, AO53). */
  attempts: ColumnType<number, number, never>;
  retry_delay_minutes: ColumnType<number, number, never>;
  failed_attempts: ColumnType<number, never, number>;
  /** Heure de la relance prévue (AO10) ; null avant tout échec. */
  retry_at: ColumnType<Date | null, never, Date>;
}

/** Séance de questionnement (migration 0059, AO33), privée à son auteur. */
export interface QuestioningSessionTable {
  id: ColumnType<string, never, never>;
  initiative_id: ColumnType<string, string, never>;
  author_id: ColumnType<string, string, never>;
  /** Thème du Parcours, de 1 à 8. */
  theme: ColumnType<number, number, never>;
  /** Conclue par le traitement de fond (migration 0065, AO44), ou abandonnée par son auteur (migration 0066, AO41). */
  status: ColumnType<QuestioningSessionStatus, never, 'concluded' | 'abandoned'>;
  /** Conclusion ou abandon, datée par la base (migration 0066) ; null tant que la séance est ouverte. */
  ended_at: ColumnType<Date | null, never, never>;
  created_at: ColumnType<Date, never, never>;
}

/** Note d'une séance conclue (migration 0065, AO46 à AO48) : écrite par le traitement de fond, effacée par son auteur. */
export interface SessionNoteTable {
  session_id: ColumnType<string, string, never>;
  initiative_id: ColumnType<string, string, never>;
  author_id: ColumnType<string, string, never>;
  text: ColumnType<string, string, never>;
  created_at: ColumnType<Date, never, never>;
}

/** Proposition retenue de la conclusion d'une séance (migration 0065, AO26, AO28) : la marque, vue de l'auteur seul. */
export interface SessionRetainedProposalTable {
  session_id: string;
  proposal_index: number;
  initiative_id: string;
  author_id: Generated<string>;
  kind: ProposalKind;
  guide_version: string;
  element_id: string;
  retained_at: Generated<Date>;
}

/** Proposition écartée de la conclusion d'une séance (migration 0065, AO28, AO32) : effacée par « Revenir sur ce choix ». */
export interface SessionRejectedProposalTable {
  session_id: string;
  proposal_index: number;
  initiative_id: string;
  author_id: Generated<string>;
  kind: ProposalKind;
  title: string;
  guide_version: string;
  rejected_at: Generated<Date>;
}

/** Tour d'une séance (migration 0059, AO36) : le traitement de fond le fait avancer, son auteur y répond. */
export interface QuestioningTurnTable {
  id: ColumnType<string, never, never>;
  session_id: ColumnType<string, string, never>;
  /** Ceux de la séance, vérifiés par la base. */
  initiative_id: ColumnType<string, string, never>;
  author_id: ColumnType<string, string, never>;
  number: ColumnType<number, number, never>;
  /** Tour, ou conclusion de la séance (migration 0065, AO44). */
  kind: ColumnType<QuestioningTurnKind, QuestioningTurnKind | undefined, 'conclusion'>;
  /** Qui a voulu la conclusion (AO36, AO55) ; null pour un tour. */
  decided_by: ColumnType<ConclusionDecider | null, 'author' | undefined, ConclusionDecider>;
  synthesis: ColumnType<string | null, never, string>;
  proposals: ColumnType<AssistantProposal[] | null, never, string>;
  locale: ColumnType<Locale, Locale, never>;
  status: ColumnType<AssistantRequestStatus, never, AssistantRequestStatus>;
  created_at: ColumnType<Date, never, never>;
  read_at: ColumnType<Date | null, never, Date>;
  finished_at: ColumnType<Date | null, never, never>;
  timeout_minutes: ColumnType<number | null, never, number>;
  /** Guide de l'assistant envoyé avec ce tour (AO51). */
  guide_version: ColumnType<string | null, never, string>;
  questions: ColumnType<string[] | null, never, string>;
  /** Une réponse par question, null si laissée sans réponse. */
  answers: ColumnType<(string | null)[] | null, never, string>;
  failure_reason: ColumnType<QuestioningFailureReason | null, never, QuestioningFailureReason>;
  cancellation_reason: ColumnType<AssistantCancellationReason | null, never, AssistantCancellationReason>;
  /** Ouverture du panneau par l'auteur, datée par la base (AO40). */
  opened_at: ColumnType<Date | null, never, Date | string>;
}

/** Pièce jointe d'un ticket ou d'une page (migration 0024) : auteur, dates et taille écrits par la base. */
export interface AttachmentTable {
  id: ColumnType<string, string, never>;
  initiative_id: ColumnType<string, string, never>;
  ticket_id: ColumnType<string | null, string | null, never>;
  page_id: ColumnType<string | null, string | null, never>;
  /** Renommer garde l'extension (vérifié par la base). */
  name: ColumnType<string, string, string>;
  size_bytes: ColumnType<number, never, never>;
  /** Mettre le contenu à null supprime le fichier : la base pose l'auteur et la date de la suppression. */
  content: ColumnType<Buffer | null, Buffer, null>;
  created_by: ColumnType<string, never, never>;
  created_at: ColumnType<Date, never, never>;
  deleted_by: ColumnType<string | null, never, never>;
  deleted_at: ColumnType<Date | null, never, never>;
}

/** Suggestion écartée par l'équipe (migration 0015). */
export interface SuggestionDismissalTable {
  initiative_id: string;
  suggestion_key: string;
  dismissed_by: Generated<string>;
  dismissed_at: Generated<Date>;
}

/** Partie prenante (migration 0011) : auteurs et dates écrits par un déclencheur. */
export interface StakeholderTable {
  id: string;
  initiative_id: string;
  name: string;
  kind: StakeholderKind;
  /** Tableau d'un type énuméré : lu par `roles::text[]` (voir StakeholdersService). */
  roles: StakeholderRole[];
  influence: Optional<StakeholderLevel>;
  interest: Optional<StakeholderLevel>;
  contact: Optional<string>;
  notes: Optional<string>;
  user_id: Optional<string>;
  assistant_guide_version: AssistantGuideVersion;
  created_by: ColumnType<string, never, never>;
  created_at: ColumnType<Date, never, never>;
  updated_by: ColumnType<string, never, never>;
  updated_at: ColumnType<Date, never, never>;
}

/** Partie prenante concernée par une action (migration 0011) : créé ou retiré, jamais modifié. */
export interface ActionStakeholderTable {
  initiative_id: string;
  ticket_id: string;
  stakeholder_id: string;
}

/** Partie prenante interrogée par une question (migration 0019) : créé ou retiré, jamais modifié. */
export interface QuestionStakeholderTable {
  initiative_id: string;
  ticket_id: string;
  ticket_type: Generated<'question'>;
  stakeholder_id: string;
}

/** Acronymes des références (migration 0012) : écrits seulement par admin_set_reference_acronym. */
export interface ReferenceCategoryTable {
  category: ReferenceCategory;
  acronym: string;
}

export interface ReferenceAcronymTable {
  acronym: string;
  category: ReferenceCategory;
}

/** Statut d'exigence (migration 0017) : écrit seulement par les fonctions admin_*. */
export interface TicketTypeTable {
  code: string;
  delivered: boolean;
  label_fr: string | null;
  label_en: string | null;
  active: boolean;
  created_at: Date | null;
  used: boolean;
}

export interface TicketStatusTable {
  type: string;
  code: string;
  position: number;
  delivered: boolean;
  label_fr: string | null;
  label_en: string | null;
  tone: StatusTone;
  closed: boolean;
  active: boolean;
  used: boolean;
}

export interface RequirementStatusTable {
  code: RequirementStatus;
  babok: boolean;
  label_fr: string | null;
  label_en: string | null;
  active: boolean;
  created_at: Date | null;
}

/** Besoin (migration 0012) : référence, auteurs et dates écrits par un déclencheur. */
export interface NeedTable {
  id: string;
  initiative_id: string;
  reference: ColumnType<string, never, never>;
  title: string;
  nature: NeedNature;
  description: Optional<string>;
  assistant_guide_version: AssistantGuideVersion;
  created_by: ColumnType<string, never, never>;
  created_at: ColumnType<Date, never, never>;
  updated_by: ColumnType<string, never, never>;
  updated_at: ColumnType<Date, never, never>;
}

/** Partie prenante à l'origine d'un besoin (migration 0012) : créé ou retiré, jamais modifié. */
export interface NeedStakeholderTable {
  initiative_id: string;
  need_id: string;
  stakeholder_id: string;
}

/** Lien ticket ↔ besoin (migrations 0012, 0018) : créé ou retiré, jamais modifié. */
export interface TicketNeedTable {
  initiative_id: string;
  ticket_id: string;
  need_id: string;
}

/** Liens d'une page, sans nature (migration 0027) : vers un ticket, un besoin ou une exigence. */
export interface PageTicketTable {
  initiative_id: string;
  page_id: string;
  ticket_id: string;
}

export interface PageNeedTable {
  initiative_id: string;
  page_id: string;
  need_id: string;
}

export interface PageRequirementTable {
  initiative_id: string;
  page_id: string;
  requirement_id: string;
}

/** Lien entre deux tickets (migration 0022) : la source « bloque » ou « duplique » la cible. */
export interface TicketLinkTable {
  initiative_id: string;
  source_id: string;
  target_id: string;
  kind: LinkKind;
}

/** Exigence (migration 0013) : référence, auteurs et dates écrits par un déclencheur. */
export interface RequirementTable {
  id: string;
  initiative_id: string;
  reference: ColumnType<string, never, never>;
  title: string;
  statement: string;
  type: RequirementType;
  subtype: Optional<RequirementSubtype>;
  status: Generated<RequirementStatus>;
  parent_id: Optional<string>;
  assistant_guide_version: AssistantGuideVersion;
  created_by: ColumnType<string, never, never>;
  created_at: ColumnType<Date, never, never>;
  updated_by: ColumnType<string, never, never>;
  updated_at: ColumnType<Date, never, never>;
}

/** Source d'une exigence (migration 0013) : créé ou retiré, jamais modifié. */
export interface RequirementStakeholderTable {
  initiative_id: string;
  requirement_id: string;
  stakeholder_id: string;
}

/** Besoin lié à une exigence (migration 0013) : créé ou retiré, jamais modifié. */
export interface RequirementNeedTable {
  initiative_id: string;
  requirement_id: string;
  need_id: string;
}

/** Lien ticket ↔ exigence (migrations 0013, 0018) : créé ou retiré, jamais modifié. */
export interface TicketRequirementTable {
  initiative_id: string;
  ticket_id: string;
  requirement_id: string;
}

/** Historique d'une exigence (migration 0013) : écrit seulement par la base, en lecture seule. */
export interface RequirementVersionTable {
  id: ColumnType<string, never, never>;
  initiative_id: ColumnType<string, never, never>;
  requirement_id: ColumnType<string, never, never>;
  changed_by: ColumnType<string, never, never>;
  changed_at: ColumnType<Date, never, never>;
  snapshot: ColumnType<RequirementSnapshot, never, never>;
}

/** Historique d'un ticket (migration 0018) : écrit seulement par la base, en lecture seule. */
export interface TicketVersionTable {
  id: ColumnType<string, never, never>;
  initiative_id: ColumnType<string, never, never>;
  ticket_id: ColumnType<string, never, never>;
  changed_by: ColumnType<string, never, never>;
  changed_at: ColumnType<Date, never, never>;
  snapshot_before: ColumnType<TicketSnapshot, never, never>;
  snapshot_after: ColumnType<TicketSnapshot, never, never>;
}

/** Référentiel BABOK (migration 0009) : lecture seule, aucune écriture possible. */
interface BabokElementColumns {
  id: string;
  section: string;
  position: number;
  name_en: string;
  name_fr: string;
  summary_en: string;
  summary_fr: string;
}

export type BabokKnowledgeAreaTable = BabokElementColumns;

export interface BabokTaskTable extends BabokElementColumns {
  knowledge_area_id: string;
}

export type BabokTechniqueTable = BabokElementColumns;

export interface BabokTaskTechniqueTable {
  task_id: string;
  technique_id: string;
}

/** Référentiel de l'Extension Agile (migration 0035) : lecture seule, aucune écriture possible. */
export type AgilePrincipleTable = BabokElementColumns;
export type AgileHorizonTable = BabokElementColumns;
export type AgileTechniqueTable = BabokElementColumns;

export interface AgileTechniqueHorizonTable {
  technique_id: string;
  horizon_id: string;
}

export interface Database {
  action_stakeholder: ActionStakeholderTable;
  agile_horizon: AgileHorizonTable;
  agile_principle: AgilePrincipleTable;
  agile_technique: AgileTechniqueTable;
  agile_technique_horizon: AgileTechniqueHorizonTable;
  access_request: AccessRequestTable;
  identity_provider_setting: IdentityProviderSettingTable;
  installation_setting: InstallationSettingTable;
  installation_setting_change: InstallationSettingChangeTable;
  app_settings: AppSettingsTable;
  app_user: AppUserTable;
  assistant_request: AssistantRequestTable;
  attachment: AttachmentTable;
  babok_knowledge_area: BabokKnowledgeAreaTable;
  babok_task: BabokTaskTable;
  babok_task_technique: BabokTaskTechniqueTable;
  babok_technique: BabokTechniqueTable;
  comment: CommentTable;
  initiative: InitiativeTable;
  initiative_member: InitiativeMemberTable;
  need: NeedTable;
  need_stakeholder: NeedStakeholderTable;
  orientation_advice: OrientationAdviceTable;
  orientation_job: OrientationJobTable;
  orientation_night: OrientationNightTable;
  orientation_retained_proposal: OrientationRetainedProposalTable;
  orientation_rejected_proposal: OrientationRejectedProposalTable;
  owner_designation: OwnerDesignationTable;
  questioning_session: QuestioningSessionTable;
  questioning_turn: QuestioningTurnTable;
  session_note: SessionNoteTable;
  session_retained_proposal: SessionRetainedProposalTable;
  session_rejected_proposal: SessionRejectedProposalTable;
  page: PageTable;
  gherkin_scenario: GherkinScenarioTable;
  gherkin_feature: GherkinFeatureTable;
  gherkin_background: GherkinBackgroundTable;
  gherkin_scenario_version: GherkinScenarioVersionTable;
  gherkin_background_version: GherkinBackgroundVersionTable;
  page_need: PageNeedTable;
  page_requirement: PageRequirementTable;
  page_ticket: PageTicketTable;
  page_template: PageTemplateTable;
  page_revision: PageRevisionTable;
  reference_acronym: ReferenceAcronymTable;
  reference_category: ReferenceCategoryTable;
  requirement: RequirementTable;
  requirement_need: RequirementNeedTable;
  requirement_status: RequirementStatusTable;
  requirement_stakeholder: RequirementStakeholderTable;
  requirement_version: RequirementVersionTable;
  stakeholder: StakeholderTable;
  suggestion_dismissal: SuggestionDismissalTable;
  question_stakeholder: QuestionStakeholderTable;
  ticket: TicketTable;
  ticket_status: TicketStatusTable;
  ticket_type: TicketTypeTable;
  ticket_link: TicketLinkTable;
  ticket_need: TicketNeedTable;
  ticket_requirement: TicketRequirementTable;
  ticket_version: TicketVersionTable;
}
