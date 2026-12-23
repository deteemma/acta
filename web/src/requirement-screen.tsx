// Exigences (ticket 10) : liste d'une initiative, onglets d'une exigence dans
// l'écran de données (ADR-0021, N11 : Fiche, Scénarios, Traçabilité, Liens,
// Historique) et fenêtre de création (N15). Règles dans @app/shared
// (requirements.ts, requirement-statuses.ts, references.ts, roles.ts).
import {
  acceptsScenarios,
  memberName,
  can,
  createRequirementSchema,
  createsParentCycle,
  englishTermTooltip,
  isRequirementTypeLocked,
  type InitiativeDto,
  INITIAL_REQUIREMENT_STATUS,
  localDate,
  type NeedDto,
  REQUIREMENT_STATEMENT_MAX_LENGTH,
  REQUIREMENT_SUBTYPES,
  REQUIREMENT_TITLE_MAX_LENGTH,
  REQUIREMENT_TYPES,
  type RequirementChange,
  type RequirementDto,
  requirementHistory,
  requirementsFileName,
  requirementsWorkbook,
  requirementStatusLabel,
  type RequirementRefDto,
  type RequirementStatus,
  type RequirementTab,
  type RequirementSubtype,
  type RequirementType,
  type RequirementVersionDto,
  type FeatureContent,
  type FeatureDto,
  type Locale,
  type ScenarioDto,
  selectableStatuses,
  type StakeholderDto,
  subtypeForType,
} from '@app/shared';
import { Download } from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';
import { NewActionButton } from './actions';
import { LinkedTickets } from './link-sections';
import { api, ApiError } from './api';
import { saveFile } from './download';
import { ErrorMessage, toUiError, type UiError } from './errors';
import { useI18n } from './i18n';
import { NeedLink } from './need-screen';
import { Dialog, useCloseSilently } from './dialogs';
import { useOpenNode } from './references';
import { setRequirementStatuses, StatusLabel, useRequirementStatuses } from './requirement-statuses';
import { ProposalCancel, ProposalFormIntro, ProposedByAssistant, type RetainingProposal } from './retain-proposal';
import { RichText, RichTextEditor } from './rich-text';
import { NO_FEATURE, ScenariosSection } from './scenario-section';
import { StakeholderLink } from './stakeholder-screen';
import { formatDateTime } from './team-section';
import { useUnsavedForm } from './unsaved-changes';

export const canEditRequirements = (initiative: InitiativeDto) =>
  can(initiative.myRole, 'editRequirements', { archived: initiative.archivedAt != null });

/** Bouton qui ouvre la fiche d'une exigence : sa référence et son titre. */
export function RequirementLink({ initiativeId, requirement }: { initiativeId: string; requirement: RequirementRefDto }) {
  const openNode = useOpenNode();
  return (
    <button type="button" className="link" onClick={() => openNode(initiativeId, { kind: 'requirement', id: requirement.id })}>
      <strong>{requirement.reference}</strong> {requirement.title}
    </button>
  );
}

/** Type d'exigence (terme du BABOK, l'anglais en info-bulle), avec son sous-type. */
export function TypeLabel({ type, subtype }: { type: RequirementType; subtype: RequirementSubtype | null }) {
  const { t, locale } = useI18n();
  return (
    <span title={englishTermTooltip(locale, `requirementType.${type}`)}>
      {t(`requirementType.${type}`)}
      {subtype && ` (${t(`requirementSubtype.${subtype}`)})`}
    </span>
  );
}

/** Exigences, dans l'ordre reçu (par référence), avec leur type et leur statut. */
export function RequirementList({ requirements }: { requirements: RequirementDto[] }) {
  return (
    <ul className="links dense-list action-list">
      {requirements.map((r) => (
        <li key={r.id}>
          <RequirementLink initiativeId={r.initiativeId} requirement={r} />
          <span className="action-meta">
            <small>
              <TypeLabel type={r.type} subtype={r.subtype} />
            </small>
            <StatusLabel status={r.status} />
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Export tableur (ticket 16), pour tout membre : les exigences et les statuts
 * relus au clic, enregistrés dans un fichier Excel par le navigateur.
 */
export function ExportRequirementsButton({
  initiative,
  onError,
}: {
  initiative: InitiativeDto;
  onError: (error: UiError) => void;
}) {
  const { t, locale } = useI18n();
  const [busy, setBusy] = useState(false);

  const exportRequirements = async () => {
    setBusy(true);
    try {
      const [requirements, statuses] = await Promise.all([
        api.listRequirements(initiative.id),
        api.requirementStatuses(),
      ]);
      setRequirementStatuses(statuses);
      saveFile(
        requirementsWorkbook(requirements, statuses, locale),
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        requirementsFileName(initiative.code, locale, localDate(new Date().toISOString())),
      );
    } catch (e) {
      onError(toUiError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <button type="button" className="ghost" disabled={busy} onClick={() => void exportRequirements()}>
      <Download />
      {t('requirements.export')}
    </button>
  );
}

/**
 * Contenu de l'onglet affiché d'une exigence. L'exigence et les listes de
 * l'initiative viennent de l'écran de données ; les scénarios, la Fonctionnalité
 * et l'historique sont lus ici : la Fiche en a besoin pour figer le type (D2) et
 * confirmer la suppression (D3).
 */
export function RequirementTabContent({
  initiative,
  requirement,
  tab,
  scenarioId,
  stakeholders,
  needs,
  requirements,
  actionsVersion,
  onChanged,
  onDeleted,
  onScenariosChanged,
  onScenarioGone,
  onAddScenario,
  onLinksChanged,
}: {
  initiative: InitiativeDto;
  requirement: RequirementDto;
  /** Onglet affiché ; Scénarios seulement pour une exigence de solution fonctionnelle. */
  tab: RequirementTab;
  /** Scénario mis en évidence (arborescence, palette, référence citée : N16, D20). */
  scenarioId?: string;
  stakeholders: StakeholderDto[];
  needs: NeedDto[];
  /** Toutes les exigences de l'initiative : choix de la parente, exigences dérivées. */
  requirements: RequirementDto[];
  /** Change à chaque écriture sur un ticket ou un lien : les tickets liés se rechargent. */
  actionsVersion: number;
  /** Modifiée : les listes et l'arborescence se rechargent. */
  onChanged: () => void;
  onDeleted: () => void;
  /** Un scénario a été modifié, supprimé ou déplacé : l'arborescence se recharge. */
  onScenariosChanged: () => void;
  /** Le scénario mis en évidence vient d'être supprimé : l'adresse n'est plus la sienne. */
  onScenarioGone: () => void;
  /** « + Ajouter un scénario » : la fenêtre de création. */
  onAddScenario: (language: Locale) => void;
  /** Un lien avec un ticket a été créé ou retiré. */
  onLinksChanged: () => void;
}) {
  const initiativeId = initiative.id;
  const requirementId = requirement.id;
  const [versions, setVersions] = useState<RequirementVersionDto[]>([]);
  // Scénarios Gherkin (phase 3), seulement pour une exigence de solution fonctionnelle (D1, D18).
  const [loadedScenarios, setScenarios] = useState<ScenarioDto[]>([]);
  // Langue et Contexte de la Fonctionnalité (phase 3, ticket 02).
  const [loadedFeature, setFeature] = useState<FeatureDto>(NO_FEATURE);
  const [featureLoaded, setFeatureLoaded] = useState(false);
  const [error, setError] = useState<UiError | null>(null);

  useEffect(() => {
    if (tab !== 'history') return;
    api.requirementHistory(initiativeId, requirementId).then(setVersions, (e: unknown) => setError(toUiError(e)));
  }, [initiativeId, requirementId, requirement.updatedAt, tab]);

  const hasScenarios = acceptsScenarios(requirement);
  const scenarios = hasScenarios ? loadedScenarios : [];
  const feature = hasScenarios ? loadedFeature : NO_FEATURE;
  useEffect(() => {
    if (!hasScenarios) return;
    api.listScenarios(initiativeId, requirementId).then(setScenarios, (e: unknown) => setError(toUiError(e)));
    api.getFeature(initiativeId, requirementId).then(
      (next) => {
        setFeature(next);
        setFeatureLoaded(true);
      },
      (e: unknown) => setError(toUiError(e)),
    );
  }, [initiativeId, requirementId, hasScenarios]);
  const featureContent = { scenarioCount: scenarios.length, hasBackground: feature.background != null };
  const editable = canEditRequirements(initiative);
  const children = requirements.filter((r) => r.parent?.id === requirementId);

  return (
    <>
      <ErrorMessage error={error} />
      {tab === 'sheet' && (
        <>
          {requirement.proposedByAssistant && <ProposedByAssistant />}
          {editable ? (
            <RequirementForm
              initiativeId={initiativeId}
              requirement={requirement}
              stakeholders={stakeholders}
              needs={needs}
              requirements={requirements}
              typeLocked={isRequirementTypeLocked(featureContent)}
              onSaved={onChanged}
            />
          ) : (
            <RequirementDetails requirement={requirement} />
          )}
          {editable && <DeleteRequirement requirement={requirement} featureContent={featureContent} onDeleted={onDeleted} />}
        </>
      )}
      {tab === 'scenarios' && hasScenarios && (
        <ScenariosSection
          initiativeId={initiativeId}
          requirementId={requirementId}
          scenarios={scenarios}
          feature={feature}
          highlightedId={featureLoaded ? scenarioId : undefined}
          canEdit={can(initiative.myRole, 'editScenarios', { archived: initiative.archivedAt != null })}
          onChange={(next) => {
            setScenarios(next);
            onScenariosChanged();
            if (scenarioId && !next.some((s) => s.id === scenarioId)) onScenarioGone();
          }}
          onFeatureChange={setFeature}
          onAdd={onAddScenario}
        />
      )}
      {tab === 'trace' && <RequirementTrace requirement={requirement} derived={children} />}
      {tab === 'links' && (
        <LinkedTickets
          initiativeId={initiativeId}
          end={{ kind: 'requirement', id: requirementId }}
          canEdit={can(initiative.myRole, 'editLinks', { archived: initiative.archivedAt != null })}
          version={actionsVersion}
          onChanged={onLinksChanged}
          actions={<NewActionButton initiative={initiative} from={{ kind: 'requirement', id: requirementId }} />}
        />
      )}
      {tab === 'history' && <History versions={versions} />}
    </>
  );
}

/** Nouvelle exigence, en fenêtre de dialogue (N15) : les champs de création actuels. */
export function CreateRequirementDialog({
  initiativeId,
  stakeholders,
  needs,
  requirements,
  proposal,
  onCreated,
  onClose,
}: {
  initiativeId: string;
  stakeholders: StakeholderDto[];
  needs: NeedDto[];
  requirements: RequirementDto[];
  /** « Retenir » une proposition de l'assistant : le formulaire est prérempli (AO26). */
  proposal?: RetainingProposal<'requirement'>;
  /** Créée : les listes se rechargent, l'écran de données l'affiche. */
  onCreated: (requirement: RequirementDto) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const closeSilently = useCloseSilently();
  return (
    <Dialog title={t('requirements.new')} onClose={onClose}>
      <RequirementForm
        initiativeId={initiativeId}
        proposal={proposal}
        onCancel={onClose}
        stakeholders={stakeholders}
        needs={needs}
        requirements={requirements}
        typeLocked={false}
        onSaved={(created) => {
          // Saisie enregistrée : pas d'alerte.
          closeSilently();
          onCreated(created);
        }}
      />
    </Dialog>
  );
}

/** Onglet Traçabilité : besoins, exigence parente, exigences dérivées et sources. */
function RequirementTrace({ requirement, derived }: { requirement: RequirementDto; derived: RequirementDto[] }) {
  const { t } = useI18n();
  const none = (key: Parameters<typeof t>[0]) => <small>{t(key)}</small>;
  return (
    <dl>
      <dt>{t('requirement.needs')}</dt>
      <dd>
        {requirement.needs.length === 0 ? (
          none('requirement.noNeeds')
        ) : (
          <ul className="links">
            {requirement.needs.map((n) => (
              <li key={n.id}>
                <NeedLink initiativeId={requirement.initiativeId} need={n} />
              </li>
            ))}
          </ul>
        )}
      </dd>
      <dt>{t('requirement.parent')}</dt>
      <dd>
        {requirement.parent ? (
          <RequirementLink initiativeId={requirement.initiativeId} requirement={requirement.parent} />
        ) : (
          none('requirement.noParent')
        )}
      </dd>
      <dt>
        {t('requirement.children')} <span className="count">{derived.length}</span>
      </dt>
      <dd>{derived.length === 0 ? none('requirement.noChildren') : <RequirementList requirements={derived} />}</dd>
      <dt>{t('requirement.stakeholders')}</dt>
      <dd>
        {requirement.stakeholders.length === 0 ? (
          none('requirement.noStakeholders')
        ) : (
          <ul className="links">
            {requirement.stakeholders.map((s) => (
              <li key={s.id}>
                <StakeholderLink initiativeId={requirement.initiativeId} stakeholder={s} />
              </li>
            ))}
          </ul>
        )}
      </dd>
    </dl>
  );
}

/** Fiche en lecture seule : lecteur, ou initiative archivée ; besoins, parente et sources sont dans la Traçabilité. */
function RequirementDetails({ requirement }: { requirement: RequirementDto }) {
  const { t } = useI18n();
  return (
    <dl>
      <dt>{t('requirement.reference')}</dt>
      <dd>{requirement.reference}</dd>
      <dt>{t('requirement.type')}</dt>
      <dd>
        <TypeLabel type={requirement.type} subtype={requirement.subtype} />
      </dd>
      <dt>{t('requirement.status')}</dt>
      <dd>
        <StatusLabel status={requirement.status} />
      </dd>
      <dt>{t('requirement.statement')}</dt>
      <dd>
        <RichText source={requirement.statement} />
      </dd>
    </dl>
  );
}

function RequirementForm({
  initiativeId,
  requirement,
  proposal,
  onCancel,
  stakeholders,
  needs,
  requirements,
  typeLocked,
  onSaved,
}: {
  initiativeId: string;
  /** Absent à la création. */
  requirement?: RequirementDto;
  /** Création depuis une proposition de l'assistant (AO26). */
  proposal?: RetainingProposal<'requirement'>;
  /** « Annuler » du formulaire prérempli. */
  onCancel?: () => void;
  /** L'exigence a des scénarios : type et sous-type ne changent pas (phase 3, D2). */
  typeLocked: boolean;
  /** Parties prenantes de l'initiative, que l'on peut désigner comme sources. */
  stakeholders: StakeholderDto[];
  /** Besoins de l'initiative, par référence. */
  needs: NeedDto[];
  /** Exigences de l'initiative, par référence : parentes possibles. */
  requirements: RequirementDto[];
  onSaved: (requirement: RequirementDto) => void;
}) {
  const { t, locale } = useI18n();
  const statuses = useRequirementStatuses({ fresh: true });
  const proposed = proposal?.proposal;
  const [title, setTitle] = useState(requirement?.title ?? proposed?.title ?? '');
  const [type, setType] = useState<RequirementType>(requirement?.type ?? proposed?.type ?? 'business');
  const [subtype, setSubtype] = useState<RequirementSubtype>(requirement?.subtype ?? 'functional');
  const [status, setStatus] = useState<RequirementStatus>(requirement?.status ?? INITIAL_REQUIREMENT_STATUS);
  const [statement, setStatement] = useState(requirement?.statement ?? proposed?.text ?? '');
  const [stakeholderIds, setStakeholderIds] = useState<readonly string[]>(
    requirement?.stakeholders.map((s) => s.id) ?? proposed?.stakeholderIds ?? [],
  );
  const [needIds, setNeedIds] = useState<readonly string[]>(requirement?.needs.map((n) => n.id) ?? proposed?.needIds ?? []);
  const [parentId, setParentId] = useState(requirement?.parent?.id ?? proposed?.parentId ?? '');
  const [error, setError] = useState<UiError | null>(null);
  const [saved, setSaved] = useState(false);
  const submit = useUnsavedForm(
    {
      title,
      type,
      subtype: subtypeForType(type, subtype),
      status,
      statement,
      stakeholderIds,
      needIds,
      parentId,
    },
    save,
  );

  const toggle = (id: string) => (current: readonly string[]) =>
    current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
  // Parentes possibles : ni l'exigence elle-même, ni ses descendantes.
  const tree = requirements.map((r) => ({ id: r.id, parentId: r.parent?.id ?? null }));
  const parents = requirement ? requirements.filter((r) => !createsParentCycle(tree, requirement.id, r.id)) : requirements;

  async function save(): Promise<boolean> {
    setSaved(false);
    // Même schéma de validation que l'API (@app/shared) ; le formulaire envoie
    // tous les champs, la fiche complète vaut aussi pour une modification.
    const parsed = createRequirementSchema.safeParse({
      title,
      statement,
      type,
      subtype: subtypeForType(type, subtype),
      stakeholderIds,
      needIds,
      parentId: parentId || null,
      ...(proposal && { proposal: proposal.origin }),
    });
    if (!parsed.success) {
      setError({ key: 'requirement.invalid' });
      return false;
    }
    try {
      onSaved(
        requirement
          ? await api.updateRequirement(initiativeId, requirement.id, { ...parsed.data, status })
          : await api.createRequirement(initiativeId, parsed.data),
      );
      setError(null);
      setSaved(true);
      return true;
    } catch (e) {
      setError(e instanceof ApiError && e.status === 400 && !e.refusal ? { key: 'requirement.invalid' } : toUiError(e));
      return false;
    }
  }

  return (
    <form className="stacked" onSubmit={submit} onChange={() => setSaved(false)}>
      {proposal && <ProposalFormIntro />}
      {/* Référence et titre, puis type, sous-type et statut, sur une ligne (ticket 04, lot 1). */}
      <div className="field-row reference-title">
        {requirement && (
          <label>
            {t('requirement.reference')}
            <input value={requirement.reference} readOnly aria-readonly="true" />
          </label>
        )}
        <label>
          {t('requirement.title')}
          <input
            data-autofocus={requirement ? undefined : true}
            value={title}
            maxLength={REQUIREMENT_TITLE_MAX_LENGTH}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
      </div>
      <div className="field-row">
      <label>
        {t('requirement.type')}
        <select value={type} disabled={typeLocked} onChange={(e) => setType(e.target.value as RequirementType)}>
          {REQUIREMENT_TYPES.map((v) => (
            <option key={v} value={v}>
              {t(`requirementType.${v}`)}
            </option>
          ))}
        </select>
      </label>
      {type === 'solution' && (
        <label>
          {t('requirement.subtype')}
          <select value={subtype} disabled={typeLocked} onChange={(e) => setSubtype(e.target.value as RequirementSubtype)}>
            {REQUIREMENT_SUBTYPES.map((v) => (
              <option key={v} value={v}>
                {t(`requirementSubtype.${v}`)}
              </option>
            ))}
          </select>
        </label>
      )}
      {/* À la création, le statut est Proposée. Un statut désactivé n'est plus
          proposé, sauf celui que l'exigence porte. */}
      {requirement && (
        <label>
          {t('requirement.status')}
          <select value={status} onChange={(e) => setStatus(e.target.value as RequirementStatus)}>
            {selectableStatuses(statuses, requirement.status).map((s) => (
              <option key={s.code} value={s.code}>
                {s.labels[locale]}
              </option>
            ))}
          </select>
        </label>
      )}
      </div>
      {typeLocked && <small>{t('requirement.typeLockedHint')}</small>}
      <fieldset>
        <legend>{t('requirement.needs')}</legend>
        <small>{t('requirement.originHint')}</small>
        {needs.length === 0 && <small>{t('needs.sectionEmpty')}</small>}
        {needs.map((n) => (
          <label key={n.id} className="inline">
            <input type="checkbox" checked={needIds.includes(n.id)} onChange={() => setNeedIds(toggle(n.id))} />
            <strong>{n.reference}</strong> {n.title}
          </label>
        ))}
      </fieldset>
      <label>
        {t('requirement.parent')}
        <select value={parentId} onChange={(e) => setParentId(e.target.value)}>
          <option value="">{t('requirement.noParent')}</option>
          {parents.map((r) => (
            <option key={r.id} value={r.id}>
              {r.reference} {r.title}
            </option>
          ))}
        </select>
      </label>
      <fieldset>
        <legend>{t('requirement.stakeholders')}</legend>
        {stakeholders.length === 0 && <small>{t('stakeholders.sectionEmpty')}</small>}
        {stakeholders.map((s) => (
          <label key={s.id} className="inline">
            <input
              type="checkbox"
              checked={stakeholderIds.includes(s.id)}
              onChange={() => setStakeholderIds(toggle(s.id))}
            />
            {s.name}
          </label>
        ))}
      </fieldset>
      <RichTextEditor
        label={t('requirement.statement')}
        value={statement}
        maxLength={REQUIREMENT_STATEMENT_MAX_LENGTH}
        onChange={(value) => {
          setStatement(value);
          setSaved(false);
        }}
      />
      {proposal && <ProposedByAssistant />}
      <button type="submit">{requirement ? t('requirement.save') : t('requirement.create')}</button>
      {proposal && onCancel && <ProposalCancel onCancel={onCancel} />}
      <ErrorMessage error={error} />
      <p role="status">{saved && t('requirement.saved')}</p>
    </form>
  );
}

/** Historique complet : qui, quand, et pour chaque champ modifié l'ancienne et la nouvelle valeur. */
function History({ versions }: { versions: RequirementVersionDto[] }) {
  const { t, locale } = useI18n();
  return (
    // Frise chronologique, tableau Avant / Après par modification (validé le 01.11.2026).
    <section className="requirement-history" aria-label={t('requirement.history')}>
      <ol className="timeline">
        {requirementHistory(versions).map((entry) => (
          <li key={entry.changedAt + entry.kind}>
            <span className="timeline-when">
              {t(entry.kind === 'created' ? 'requirement.historyCreated' : 'requirement.historyUpdated', {
                date: formatDateTime(locale, entry.changedAt),
                name: memberName(entry.changedBy),
              })}
            </span>
            {entry.changes.length > 0 && (
              <table className="change-table">
                <thead>
                  <tr>
                    <td />
                    <th scope="col">{t('requirement.historyBefore')}</th>
                    <th scope="col">{t('requirement.historyAfter')}</th>
                  </tr>
                </thead>
                <tbody>
                  {entry.changes.map((change) => (
                    <ChangeLine key={change.field} change={change} />
                  ))}
                </tbody>
              </table>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Libellé du champ modifié, dans la langue de l'interface. */
const FIELD_LABELS = {
  title: 'requirement.title',
  statement: 'requirement.statement',
  type: 'requirement.type',
  subtype: 'requirement.subtype',
  status: 'requirement.status',
  stakeholders: 'requirement.stakeholders',
  needs: 'requirement.needs',
  parent: 'requirement.parent',
} as const satisfies Record<RequirementChange['field'], Parameters<ReturnType<typeof useI18n>['t']>[0]>;

function ChangeLine({ change }: { change: RequirementChange }) {
  const { t, locale } = useI18n();
  const statuses = useRequirementStatuses();
  const empty = <em>{t('requirement.historyEmpty')}</em>;
  const label = t(FIELD_LABELS[change.field]);
  // L'énoncé, souvent long, s'affiche en entier à la demande.
  if (change.field === 'statement') {
    return (
      <tr>
        <th scope="row">{label}</th>
        <td colSpan={2}>
          <details>
            <summary>{t('requirement.historyShowStatement')}</summary>
            <div className="change-statement">
              <div className="change-before">
                <RichText source={change.from} />
              </div>
              <div>
                <RichText source={change.to} />
              </div>
            </div>
          </details>
        </td>
      </tr>
    );
  }
  const value = (): [ReactNode, ReactNode] => {
    switch (change.field) {
      case 'title':
        return [change.from, change.to];
      case 'type':
        return [t(`requirementType.${change.from}`), t(`requirementType.${change.to}`)];
      case 'subtype':
        return [
          change.from ? t(`requirementSubtype.${change.from}`) : empty,
          change.to ? t(`requirementSubtype.${change.to}`) : empty,
        ];
      case 'status':
        return [requirementStatusLabel(statuses, change.from, locale), requirementStatusLabel(statuses, change.to, locale)];
      case 'stakeholders':
        return [
          change.from.length ? change.from.map((s) => s.name).join(', ') : empty,
          change.to.length ? change.to.map((s) => s.name).join(', ') : empty,
        ];
      case 'needs':
        return [
          change.from.length ? change.from.map((n) => n.reference).join(', ') : empty,
          change.to.length ? change.to.map((n) => n.reference).join(', ') : empty,
        ];
      case 'parent':
        return [change.from?.reference ?? empty, change.to?.reference ?? empty];
    }
  };
  const [from, to] = value();
  return (
    <tr>
      <th scope="row">{label}</th>
      <td className="change-before">{from}</td>
      <td>{to}</td>
    </tr>
  );
}

/**
 * Suppression après confirmation ; refusée si l'exigence est liée à une action ou a
 * des enfants. Ses scénarios et son Contexte partent avec elle : la confirmation
 * le dit et donne le nombre de scénarios (D3).
 */
function DeleteRequirement({
  requirement,
  featureContent: { scenarioCount, hasBackground },
  onDeleted,
}: {
  requirement: RequirementDto;
  featureContent: FeatureContent;
  onDeleted: () => void;
}) {
  const { t } = useI18n();
  const params = { reference: requirement.reference, title: requirement.title, count: scenarioCount };
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<UiError | null>(null);

  async function remove() {
    try {
      await api.deleteRequirement(requirement.initiativeId, requirement.id);
      onDeleted();
    } catch (e) {
      setConfirming(false);
      setError(toUiError(e));
    }
  }

  return (
    <section className="owner-actions">
      {confirming ? (
        <div role="alertdialog" aria-labelledby="requirement-delete-confirm" className="confirm">
          <p id="requirement-delete-confirm">
            {hasBackground
              ? t(scenarioCount > 0 ? 'requirement.deleteConfirmFeature' : 'requirement.deleteConfirmBackground', params)
              : scenarioCount > 0
                ? t('requirement.deleteConfirmScenarios', params)
                : t('requirement.deleteConfirm', params)}
          </p>
          <button type="button" autoFocus onClick={() => setConfirming(false)}>
            {t('common.cancel')}
          </button>{' '}
          <button type="button" className="danger" onClick={() => void remove()}>
            {t('requirement.deleteConfirmButton')}
          </button>
        </div>
      ) : (
        <>
          <button type="button" className="danger" onClick={() => setConfirming(true)}>
            {t('requirement.delete')}
          </button>
          <p>
            <small>{t('requirement.deleteHint')}</small>
          </p>
        </>
      )}
      <ErrorMessage error={error} />
    </section>
  );
}
