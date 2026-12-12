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
  JOURNEY_THEMES,
  journeyHome,
  OUTSIDE_THEMES,
  type PageTemplateDto,
  type Screen,
  suggestedPageTemplates,
  type ThemeContent,
  themeContents,
  themeCountsLabel,
  type ThemeElementKind,
  themeExpectedText,
  themeFullList,
  type ThemeGroup,
  themeName,
  themeNeighbours,
  type ThemeNumber,
  type ThemePlace,
  ticketTypeOfThemeElementKind,
  type TreeNodeRef,
} from '@app/shared';
import { Plus } from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { api } from './api';
import { BabokName } from './babok-screens';
import { ScreenLayout, useTreeCrumbs } from './data-screen';
import { type DialogContent, useDialogs } from './dialogs';
import { ErrorMessage, toUiError, type UiError } from './errors';
import { useI18n } from './i18n';
import { type InitiativeData, nodeDestination } from './initiative-tree';
import { canEditNeeds } from './need-screen';
import { canEditPages } from './page-screen';
import { canEditRequirements } from './requirement-screen';
import { StatusLabel } from './requirement-statuses';
import { useScreens } from './screens';
import { canEditStakeholders } from './stakeholder-screen';
import { TicketStatusLabel } from './ticket-parts';
import { useTicketLabels } from './ticket-types';

/**
 * Fenêtre qu'ouvre « Ajouter » dans la section d'une sorte (TH22, TH23, TH25) ;
 * null sans bouton : scénario Gherkin, autre ticket, page d'un thème (ses modèles
 * proposés à la place), ou personne qui ne peut pas créer cette sorte (lecteur,
 * initiative archivée, TH28).
 */
function addDialog(initiative: InitiativeDto, place: ThemePlace, taskIds: readonly string[], kind: ThemeElementKind): DialogContent | null {
  const initiativeId = initiative.id;
  switch (kind) {
    case 'action':
      return canCreateActionIn(initiative) ? { kind: 'createAction', initiativeId, taskIds } : null;
    case 'stakeholder':
      return canEditStakeholders(initiative) ? { kind: 'createStakeholder', initiativeId } : null;
    case 'need':
      return canEditNeeds(initiative) ? { kind: 'createNeed', initiativeId } : null;
    case 'requirement':
      return canEditRequirements(initiative) ? { kind: 'createRequirement', initiativeId } : null;
    case 'page':
      // Une page vierge depuis « Hors des thèmes » seulement (TH25).
      return place === OUTSIDE_THEMES && canEditPages(initiative) ? { kind: 'createPage', initiativeId, template: null } : null;
    case 'scenario':
    case 'otherTicket':
      return null;
    default: {
      // Question, Risque, Décision, Demande de changement, Epic : le type déjà choisi.
      const type = ticketTypeOfThemeElementKind(kind);
      return type && canCreateActionIn(initiative) ? { kind: 'createTicket', initiativeId, type } : null;
    }
  }
}

/** Modèles proposés dans un thème (TH8), pour qui peut créer une page ; vide sinon, ou pour « Hors des thèmes ». */
function useSuggestedTemplates(initiative: InitiativeDto, place: ThemePlace): { templates: PageTemplateDto[]; error: UiError | null } {
  const theme = place === OUTSIDE_THEMES || !canEditPages(initiative) ? null : place;
  const offered = theme !== null;
  const [templates, setTemplates] = useState<PageTemplateDto[] | null>(null);
  const [error, setError] = useState<UiError | null>(null);
  useEffect(() => {
    if (!offered) return;
    api.listPageTemplates().then(setTemplates, (e: unknown) => setError(toUiError(e)));
  }, [offered]);
  return {
    templates: theme !== null && templates ? suggestedPageTemplates(theme, templates) : [],
    error: offered ? error : null,
  };
}

/** Les huit thèmes puis « Hors des thèmes », d'après les listes de l'initiative. */
export function useThemeContents(data: InitiativeData): ThemeContent<InitiativeData>[] {
  return useMemo(() => themeContents(data), [data]);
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
  babok,
  collapsed,
  onCollapsedChange,
}: {
  data: InitiativeData;
  place: ThemePlace;
  babok: BabokDto | null;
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
  const openNode = (ref: TreeNodeRef) => go(nodeDestination(initiativeId, ref));
  const outside = place === OUTSIDE_THEMES;
  const taskIds = outside ? [] : (JOURNEY_THEMES.find((theme) => theme.number === place)?.taskIds ?? []);
  const { open } = useDialogs();
  const suggested = useSuggestedTemplates(initiative, place);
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
    >
      <details
        className="theme-expected"
        open={!collapsed}
        // Seul un geste de la personne fait différer l'état affiché du réglage.
        onToggle={(e) => e.currentTarget.open === collapsed && onCollapsedChange(!e.currentTarget.open)}
      >
        <summary>{t(outside ? 'theme.outsideBlock' : 'theme.expectedOfYou')}</summary>
        <p>{themeExpectedText(locale, place)}</p>
        {taskIds.length > 0 && (
          <ul className="theme-tasks">
            {taskIds.map((id) => {
              const task = babok?.tasks.find((candidate) => candidate.id === id);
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
        const dialog = addDialog(initiative, place, taskIds, group.kind);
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
      {!outside && <ThemeNeighbours theme={place} onOpen={(theme) => go({ kind: 'theme', initiativeId, theme })} />}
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
        <h2>
          {t(`theme.section.${group.kind}`)} <span className="tree-count">{rows.length}</span>
        </h2>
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
                {row.reference && <span className="code">{row.reference}</span>}
                <span className="theme-item-title">
                  {row.type && <span className="badge ticket-type">{row.type}</span>} {row.title}
                </span>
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
function ThemeNeighbours({ theme, onOpen }: { theme: ThemeNumber; onOpen: (theme: ThemeNumber) => void }) {
  const { t, locale } = useI18n();
  const { previous, next } = themeNeighbours(theme);
  return (
    <nav className="theme-neighbours" aria-label={t('journeyTab.themes')}>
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

/** Onglet « Thèmes » du Parcours (TH15) : ni pourcentage, ni total, ni alerte (TH12). */
export function JourneyThemes({ data, onOpenTheme }: { data: InitiativeData; onOpenTheme: (place: ThemePlace) => void }) {
  const { locale } = useI18n();
  const contents = useThemeContents(data);
  const themes = contents.filter((c) => c.place !== OUTSIDE_THEMES);
  const outside = contents.find((c) => c.place === OUTSIDE_THEMES);
  return (
    <>
      <ol className="journey-themes">
        {themes.map((content) => (
          <li key={content.place}>
            <button type="button" className="journey-theme" onClick={() => onOpenTheme(content.place)}>
              <ThemeNumberBadge content={content} />
              <span>
                <strong>{themeName(locale, content.place)}</strong>
                <ThemeCounts content={content} />
              </span>
            </button>
          </li>
        ))}
      </ol>
      {outside && (
        <p className="journey-outside">
          <button type="button" className="link" onClick={() => onOpenTheme(OUTSIDE_THEMES)}>
            {themeName(locale, OUTSIDE_THEMES)}
          </button>
          <ThemeCounts content={outside} />
        </p>
      )}
    </>
  );
}
