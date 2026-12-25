// Le Parcours, écran d'accueil de l'initiative (spécification « thèmes », TH13
// à TH15 ; ADR-0033) : onglet « Thèmes », les huit thèmes dans l'ordre, reliés
// par un fil, puis « Hors des thèmes ». Contenu des thèmes calculé par
// @app/shared (themes.ts) à partir des listes de l'initiative, rechargées comme
// l'arborescence. Écran d'un thème et de « Hors des thèmes » (TH19 à TH26), et
// création depuis ces écrans (TH23, TH25, TH28).
import {
  type BabokDto,
  canCreateActionIn,
  type InitiativeDto,
  isThemeUsed,
  journeyHome,
  OUTSIDE_THEMES,
  type PageTemplateDto,
  type Screen,
  type SessionPanel,
  suggestedPageTemplates,
  type ThemeContent,
  themeAddition,
  themeContents,
  themeCountsLabel,
  themeDefinition,
  type ThemeElementKind,
  themeExpectedText,
  themeFullList,
  type ThemeGroup,
  themeName,
  themeNeighbors,
  type ThemeNumber,
  type ThemePlace,
  type TreeNodeRef,
} from '@app/shared';
import { ChevronDown, ChevronUp, Plus } from 'lucide-react';
import { type ReactNode, useEffect, useId, useMemo, useState } from 'react';
import { api } from './api';
import { BabokName } from './babok-screens';
import { ScreenLayout, useTreeCrumbs } from './data-screen';
import { type DialogContent, useDialogs } from './dialogs';
import { ErrorMessage, toUiError, type UiError } from './errors';
import { useI18n } from './i18n';
import type { InitiativeData } from './initiative-tree';
import { canEditNeeds } from './need-screen';
import { DesignatedThemeReminder, useOrientationAdvice } from './orientation-advice';
import { canEditPages } from './page-screen';
import { canBeQuestioned, MySessions, QuestioningButton, QuestioningPanel, useQuestioningSession } from './questioning-session';
import { canEditRequirements } from './requirement-screen';
import { useOpenNode } from './references';
import { StatusLabel } from './requirement-statuses';
import { useScreens } from './screens';
import { canEditStakeholders } from './stakeholder-screen';
import { TicketStatusLabel } from './ticket-parts';
import { useTicketLabels } from './ticket-types';

/**
 * Fenêtre qu'ouvre « Ajouter » dans la section d'une sorte (themeAddition, TH23,
 * TH25), avec le droit du bouton de création habituel de cette sorte ; null sans
 * bouton, notamment pour un lecteur ou dans une initiative archivée (TH28).
 */
function addDialog(initiative: InitiativeDto, place: ThemePlace, kind: ThemeElementKind): DialogContent | null {
  const addition = themeAddition(place, kind);
  const initiativeId = initiative.id;
  switch (addition?.create) {
    case 'action':
      return canCreateActionIn(initiative) ? { kind: 'createAction', initiativeId, taskIds: addition.taskIds } : null;
    case 'ticket':
      return canCreateActionIn(initiative) ? { kind: 'createTicket', initiativeId, type: addition.type } : null;
    case 'stakeholder':
      return canEditStakeholders(initiative) ? { kind: 'createStakeholder', initiativeId } : null;
    case 'need':
      return canEditNeeds(initiative) ? { kind: 'createNeed', initiativeId } : null;
    case 'requirement':
      return canEditRequirements(initiative) ? { kind: 'createRequirement', initiativeId } : null;
    case 'blankPage':
      return canEditPages(initiative) ? { kind: 'createPage', initiativeId, template: null } : null;
    case undefined:
      return null;
  }
}

/**
 * Modèles proposés dans un thème (TH8), pour qui peut créer une page ; vide sinon,
 * ou pour « Hors des thèmes ». Relus à l'ouverture de chaque thème : un modèle
 * désactivé entre-temps n'y est plus proposé.
 */
function useSuggestedTemplates(initiative: InitiativeDto, place: ThemePlace): { templates: PageTemplateDto[]; error: UiError | null } {
  const theme = place === OUTSIDE_THEMES || !canEditPages(initiative) ? null : place;
  const [loaded, setLoaded] = useState<{ theme: ThemeNumber; templates: PageTemplateDto[] } | null>(null);
  const [error, setError] = useState<UiError | null>(null);
  useEffect(() => {
    if (theme === null) return;
    api.listPageTemplates().then(
      (templates) => setLoaded({ theme, templates }),
      (e: unknown) => setError(toUiError(e)),
    );
  }, [theme]);
  if (theme === null) return { templates: [], error: null };
  return { templates: loaded?.theme === theme ? suggestedPageTemplates(theme, loaded.templates) : [], error };
}

/** Les huit thèmes puis « Hors des thèmes », d'après les listes de l'initiative. */
export function useThemeContents(data: InitiativeData): ThemeContent<InitiativeData>[] {
  return useMemo(() => themeContents(data), [data]);
}

/** Ouvre un élément d'un thème dans son écran de données, comme depuis l'arborescence (TH26). */
function useOpenThemeItem(initiativeId: string): (ref: TreeNodeRef) => void {
  const openNode = useOpenNode();
  return (ref) => openNode(initiativeId, ref);
}

/** Numéro d'un thème : plein s'il est utilisé, au trait sinon (TH15). */
function ThemeNumberBadge({ content }: { content: ThemeContent }) {
  return <span className={`theme-number${isThemeUsed(content) ? ' is-used' : ''}`}>{content.place}</span>;
}

/** Nombres d'un thème, ou « Rien pour l'instant » s'il n'est pas utilisé, sans alerte (TH11, TH15). */
export function ThemeCounts({ content }: { content: ThemeContent }) {
  const { t, locale } = useI18n();
  return <span className="theme-counts">{isThemeUsed(content) ? themeCountsLabel(locale, content) : t('theme.nothingYet')}</span>;
}

/**
 * Écran d'un thème ou de « Hors des thèmes » (TH19 à TH22, TH24 à TH26) : ce qui
 * est attendu, une section par sorte d'élément, puis les thèmes voisins. Un
 * élément s'ouvre dans son écran de données, avec son fil d'Ariane de
 * l'arborescence ; « Précédent » ramène au thème (TH26).
 */
export function ThemeScreen({
  data,
  place,
  session,
  babok,
  myId,
  collapsed,
  onCollapsedChange,
}: {
  data: InitiativeData;
  place: ThemePlace;
  /** Panneau de la séance de questionnement par-dessus (AO35) : `true`, la séance ouverte ; sinon l'identifiant d'une séance terminée (AO44). */
  session: SessionPanel | undefined;
  babok: BabokDto | null;
  /** Pour la marque « Écartée par vous » de la conclusion (AO28). */
  myId: string | null;
  /** « Ce qui est attendu de vous » replié : réglage de la personne, pour tous les thèmes (TH20). */
  collapsed: boolean;
  onCollapsedChange: (collapsed: boolean) => void;
}) {
  const { t, locale } = useI18n();
  const { goTo } = useScreens();
  const treeCrumbs = useTreeCrumbs();
  const content = useThemeContents(data).find((c) => c.place === place);
  const { initiative, tree } = data;
  const initiativeId = initiative.id;
  const go = (screen: Screen) => void goTo(screen);
  const openNode = useOpenThemeItem(initiativeId);
  const outside = place === OUTSIDE_THEMES;
  const taskIds = outside ? [] : themeDefinition(place).taskIds;
  const { open } = useDialogs();
  const suggested = useSuggestedTemplates(initiative, place);
  const { advice } = useOrientationAdvice(initiative);
  const questioning = useQuestioningSession(initiativeId);
  return (
    <ScreenLayout
      // « {initiative} › Parcours » : la fiche de l'initiative, puis le Parcours, onglet « Thèmes » (TH19).
      crumbs={[
        ...treeCrumbs([tree], (node) => openNode(node.ref)),
        { key: 'journey', label: t('journey.title'), onSelect: () => go(journeyHome(initiativeId)) },
      ]}
      // « Hors des thèmes » n'a pas de surtitre (TH25).
      kind={outside ? undefined : t('theme.kicker', { n: place })}
      title={themeName(locale, place)}
      actions={!outside && canBeQuestioned(initiative) && <QuestioningButton key={place} initiative={initiative} theme={place} state={questioning} />}
    >
      {advice?.theme === place && <DesignatedThemeReminder advice={advice} />}
      <details
        className="theme-expected"
        open={!collapsed}
        // Seul un geste de la personne fait différer l'état affiché du réglage.
        onToggle={(e) => e.currentTarget.open === collapsed && onCollapsedChange(!e.currentTarget.open)}
      >
        <summary>{t(outside ? 'theme.outsideBlock' : 'theme.expectedOfYou')}</summary>
        <p>{themeExpectedText(locale, place)}</p>
        {/* Tant que le référentiel n'est pas chargé, les tâches attendent leur nom (maquette du ticket 04). */}
        {taskIds.length > 0 && babok && (
          <ul className="theme-tasks">
            {taskIds.map((id) => {
              const task = babok.tasks.find((candidate) => candidate.id === id);
              return (
                <li key={id}>
                  <button type="button" className="link" onClick={() => go({ kind: 'babokElement', elementId: id })}>
                    <span className="code">{id}</span> {task && <BabokName element={task} />}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </details>
      {place === 1 && (
        <p className="theme-links">
          <button type="button" onClick={() => openNode({ kind: 'initiative' })}>
            {t('theme.initiativeRecord')}
          </button>
          <button type="button" onClick={() => openNode({ kind: 'team' })}>
            {t('tree.team')}
          </button>
        </p>
      )}
      {content?.groups.map((group) => {
        const dialog = addDialog(initiative, place, group.kind);
        return (
          <ThemeSection
            key={group.kind}
            group={group}
            onOpen={openNode}
            onFullList={() => go(themeFullList(initiativeId, group.kind))}
            onAdd={dialog && (() => open(dialog))}
          >
            {group.kind === 'page' && (
              <SuggestedTemplates
                {...suggested}
                onChoose={(template) => open({ kind: 'createPage', initiativeId, template })}
              />
            )}
          </ThemeSection>
        );
      })}
      {!outside && <MySessions initiative={initiative} theme={place} state={questioning} />}
      {!outside && <ThemeNeighbors theme={place} onOpen={(theme) => go({ kind: 'theme', initiativeId, theme })} />}
      {session && !outside && (
        <QuestioningPanel session={session} data={data} theme={place} state={questioning} babok={babok} myId={myId} />
      )}
    </ScreenLayout>
  );
}

/**
 * Section d'une sorte d'élément (TH22) : son nombre, ses éléments (référence,
 * titre, statut), « Ouvrir la liste complète », « Ajouter » avec `onAdd` ; une
 * liste vide le dit. `children` vient sous la liste (modèles proposés des pages).
 */
function ThemeSection({
  group,
  onOpen,
  onFullList,
  onAdd,
  children,
}: {
  group: ThemeGroup<InitiativeData>;
  onOpen: (ref: TreeNodeRef) => void;
  onFullList: () => void;
  onAdd: (() => void) | null;
  children?: ReactNode;
}) {
  const { t } = useI18n();
  const rows = useItemRows(group);
  return (
    <section className="theme-section">
      <header>
        <ThemeGroupHeading level="h2" kind={group.kind} count={rows.length} />
        {rows.length > 0 && (
          <button type="button" className="link theme-full-list" onClick={onFullList}>
            {t(group.kind === 'stakeholder' ? 'theme.stakeholdersFullList' : 'theme.openFullList')}
          </button>
        )}
        {onAdd && (
          <button type="button" className="ghost theme-add" onClick={onAdd}>
            <Plus /> {t('theme.add')}
          </button>
        )}
      </header>
      {rows.length === 0 ? (
        <p className="muted">{t(group.kind === 'action' ? 'theme.noActions' : 'theme.nothingYet')}</p>
      ) : (
        <ul className="theme-items">
          {rows.map((row) => (
            <li key={row.key}>
              <button type="button" className="theme-item" onClick={() => onOpen(row.ref)}>
                <ItemRowLabel row={row} />
                {row.status}
              </button>
            </li>
          ))}
        </ul>
      )}
      {children}
    </section>
  );
}

/**
 * Sous les pages d'un thème (TH8, TH23) : un bouton par modèle proposé, qui ouvre
 * la création d'une page avec ce modèle ; rien sans modèle proposé (thème 6 tel que livré).
 */
function SuggestedTemplates({
  templates,
  error,
  onChoose,
}: {
  templates: readonly PageTemplateDto[];
  error: UiError | null;
  onChoose: (template: PageTemplateDto) => void;
}) {
  const { t, locale } = useI18n();
  if (error) return <ErrorMessage error={error} />;
  if (templates.length === 0) return null;
  return (
    <div className="theme-templates">
      <small>{t('theme.suggestedTemplates')}</small>
      {templates.map((template) => (
        <button key={template.id} type="button" className="ghost" onClick={() => onChoose(template)}>
          <Plus /> {template.name[locale]}
        </button>
      ))}
    </div>
  );
}

/** Ligne d'un élément dans la section d'un thème. */
interface ItemRow {
  key: string;
  ref: TreeNodeRef;
  reference: string | null;
  title: string;
  /** Type, avant le titre, d'un ticket de « Autres tickets » (TH25). */
  type?: string;
  /** Statut d'une exigence ou d'un ticket (TH22). */
  status?: ReactNode;
}

/** En-tête d'une sorte d'élément, sur l'écran d'un thème (h2) comme dans son aperçu (h3) : son nom et son nombre. */
function ThemeGroupHeading({ level: Heading, kind, count }: { level: 'h2' | 'h3'; kind: ThemeElementKind; count: number }) {
  const { t } = useI18n();
  return (
    <Heading>
      {t(`theme.section.${kind}`)} <span className="tree-count">{count}</span>
    </Heading>
  );
}

/** Référence et titre d'un élément, précédé de son type pour un ticket de « Autres tickets » (TH25). */
function ItemRowLabel({ row }: { row: ItemRow }) {
  return (
    <>
      {row.reference && <span className="code">{row.reference}</span>}{' '}
      <span className="theme-item-title">
        {row.type && <span className="badge ticket-type">{row.type}</span>} {row.title}
      </span>
    </>
  );
}

function useItemRows(group: ThemeGroup<InitiativeData>): ItemRow[] {
  const { typeLabel } = useTicketLabels();
  switch (group.kind) {
    case 'stakeholder':
      return group.items.map((s) => ({ key: s.id, ref: { kind: 'stakeholder', id: s.id }, reference: null, title: s.name }));
    case 'need':
      return group.items.map((n) => ({ key: n.id, ref: { kind: 'need', id: n.id }, reference: n.reference, title: n.title }));
    case 'requirement':
      return group.items.map((r) => ({
        key: r.id,
        ref: { kind: 'requirement', id: r.id },
        reference: r.reference,
        title: r.title,
        status: <StatusLabel status={r.status} />,
      }));
    case 'scenario':
      return group.items.map((s) => ({
        key: s.id,
        ref: { kind: 'scenario', id: s.id, requirementId: s.requirementId },
        reference: s.reference,
        title: s.title,
      }));
    case 'page':
      return group.items.map((p) => ({ key: p.id, ref: { kind: 'page', id: p.id }, reference: p.reference, title: p.title }));
    default:
      // Tickets de tout type, fermés compris (TH11, TH22).
      return group.items.map((ticket) => ({
        key: ticket.id,
        ref: { kind: 'ticket', id: ticket.id },
        reference: ticket.reference,
        title: ticket.title,
        ...(group.kind === 'otherTicket' && { type: typeLabel(ticket.type) }),
        status: <TicketStatusLabel type={ticket.type} status={ticket.status} />,
      }));
  }
}

/** Bas de l'écran d'un thème : le précédent et le suivant (TH24). */
function ThemeNeighbors({ theme, onOpen }: { theme: ThemeNumber; onOpen: (theme: ThemeNumber) => void }) {
  const { t, locale } = useI18n();
  const { previous, next } = themeNeighbors(theme);
  return (
    <nav className="theme-neighbors" aria-label={t('journeyTab.themes')}>
      {previous && (
        <button type="button" className="link" onClick={() => onOpen(previous)}>
          ← {previous}. {themeName(locale, previous)}
        </button>
      )}
      {next && (
        <button type="button" className="link theme-next" onClick={() => onOpen(next)}>
          {next}. {themeName(locale, next)} →
        </button>
      )}
    </nav>
  );
}

const isTheme = (content: ThemeContent<InitiativeData>): content is ThemeContent<InitiativeData> & { place: ThemeNumber } =>
  content.place !== OUTSIDE_THEMES;

/**
 * Onglet « Thèmes » du Parcours (TH15) : ni pourcentage, ni total, ni alerte (TH12).
 * Liste au passage (TH16) : le thème survolé à la souris, ou qui reçoit le focus,
 * montre son aperçu à droite de la liste, placé juste après lui pour que la
 * tabulation y passe ; sur un écran tactile ou étroit, un chevron déplie le même
 * aperçu sous le thème. Le thème 1 est montré tant qu'aucun n'a été survolé (maquette du ticket 04).
 */
export function JourneyThemes({ data, onOpenTheme }: { data: InitiativeData; onOpenTheme: (place: ThemePlace) => void }) {
  const { t, locale } = useI18n();
  const contents = useThemeContents(data);
  const themes = contents.filter(isTheme);
  const outside = contents.find((c) => c.place === OUTSIDE_THEMES);
  const [active, setActive] = useState<ThemeNumber>(1);
  const [unfolded, setUnfolded] = useState<ThemeNumber | null>(null);
  const previewTitleId = useId();
  // Un élément s'ouvre comme depuis l'écran d'un thème (TH26).
  const openNode = useOpenThemeItem(data.initiative.id);
  return (
    <div className="journey-overview">
      <ol className="journey-themes">
        {themes.map((content) => {
          const { place } = content;
          const name = themeName(locale, place);
          return (
            <li key={place} className={place === active ? 'is-active' : undefined}>
              <div className="journey-theme-row">
                <button
                  type="button"
                  className="journey-theme"
                  onPointerEnter={(e) => e.pointerType === 'mouse' && setActive(place)}
                  onFocus={() => setActive(place)}
                  onClick={() => onOpenTheme(place)}
                >
                  <ThemeNumberBadge content={content} />
                  <span>
                    <strong>{name}</strong>
                    <ThemeCounts content={content} />
                  </span>
                </button>
                <button
                  type="button"
                  className="ghost icon-only journey-unfold"
                  aria-expanded={unfolded === place}
                  aria-label={t('theme.showItems', { name })}
                  title={t('theme.showItems', { name })}
                  onClick={() => setUnfolded(unfolded === place ? null : place)}
                >
                  {unfolded === place ? <ChevronUp /> : <ChevronDown />}
                </button>
              </div>
              {unfolded === place && (
                <div className="journey-inline">
                  <ThemePreview content={content} onOpen={openNode} />
                </div>
              )}
              {place === active && (
                <aside className="journey-preview" aria-labelledby={previewTitleId}>
                  <h2 id={previewTitleId}>{name}</h2>
                  <ThemePreview content={content} onOpen={openNode} />
                  <button type="button" className="primary" onClick={() => onOpenTheme(place)}>
                    {t('theme.openThis')}
                  </button>
                </aside>
              )}
            </li>
          );
        })}
      </ol>
      {outside && (
        <p className="journey-outside">
          <button type="button" className="link" onClick={() => onOpenTheme(OUTSIDE_THEMES)}>
            {themeName(locale, OUTSIDE_THEMES)}
          </button>
          <ThemeCounts content={outside} />
        </p>
      )}
    </div>
  );
}

/** Aperçu d'un thème (TH16) : ce qui est attendu, puis ses éléments par sorte, chacun cliquable. */
function ThemePreview({ content, onOpen }: { content: ThemeContent<InitiativeData>; onOpen: (ref: TreeNodeRef) => void }) {
  const { t, locale } = useI18n();
  const groups = content.groups.filter((group) => group.items.length > 0);
  return (
    <div className="theme-preview">
      <p>{themeExpectedText(locale, content.place)}</p>
      {groups.length === 0 ? (
        <p className="muted">{t('theme.nothingYet')}</p>
      ) : (
        groups.map((group) => <ThemePreviewGroup key={group.kind} group={group} onOpen={onOpen} />)
      )}
    </div>
  );
}

function ThemePreviewGroup({ group, onOpen }: { group: ThemeGroup<InitiativeData>; onOpen: (ref: TreeNodeRef) => void }) {
  const rows = useItemRows(group);
  return (
    <section>
      <ThemeGroupHeading level="h3" kind={group.kind} count={rows.length} />
      <ul>
        {rows.map((row) => (
          <li key={row.key}>
            <button type="button" className="link" onClick={() => onOpen(row.ref)}>
              <ItemRowLabel row={row} />
            </button>
            {row.status}
          </li>
        ))}
      </ul>
    </section>
  );
}
