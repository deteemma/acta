// Écran d'accueil « Mes actions » (ticket 17) : mêmes filtres que sur le web,
// filtrage et tri par @app/shared (selectMyActions). Présentation : refonte du
// design, ticket 06. Hors ligne, la liste vient de la copie du téléphone, et le
// filtre sur une initiative archivée est grisé (HL24).
import {
  type ActionDto,
  type ActionStatus,
  actionStatuses,
  type BabokDto,
  defaultMyActionsStatuses,
  findBabokElement,
  type InitiativeDto,
  initiativeFilterNeedsNetwork,
  type PendingMarkKind,
  selectMyActions,
  type TicketTypeDto,
  ticketStatusLabel,
  ticketStatusTone,
  toggleActionStatus,
} from '@app/shared';
import { ListChecks } from 'lucide-react-native';
import { useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useI18n } from './i18n';
import { type AppTheme, useStyles } from './theme';
import { babokLabel, Chip, EmptyState, formatDate, initiativeLabel, PendingMark, StatusBadge, Text, useUiStyles } from './ui';

export function MyActions({
  actions,
  marks,
  initiatives,
  ticketTypes,
  babok,
  online,
  refreshing,
  onRefresh,
  onOpen,
}: {
  /** Actions du téléphone, modifications en attente par-dessus, créations en attente comprises (HL17, HL44). */
  actions: ActionDto[];
  /** Marque des actions qui attendent un envoi, par identifiant. */
  marks: ReadonlyMap<string, PendingMarkKind>;
  initiatives: InitiativeDto[];
  ticketTypes: TicketTypeDto[];
  babok: BabokDto | null;
  online: boolean;
  refreshing: boolean;
  /** Écran tiré vers le bas : tout est relu et la copie remplacée (HL4). */
  onRefresh: () => void;
  onOpen: (action: ActionDto) => void;
}) {
  const { t, locale } = useI18n();
  const ui = useUiStyles();
  const styles = useStyles(makeStyles);
  // null : statuts par défaut (non fermés), y compris ceux qu'ajoute l'administration.
  const [chosen, setChosen] = useState<readonly ActionStatus[] | null>(null);
  const statuses = chosen ?? defaultMyActionsStatuses(ticketTypes);
  const statusLabel = (status: ActionStatus) => ticketStatusLabel(ticketTypes, 'action', status, locale);
  const statusTone = (status: ActionStatus) => ticketStatusTone(ticketTypes, 'action', status);
  const [chosenInitiative, setChosenInitiative] = useState<string | null>(null);
  const needsNetwork = (initiative: InitiativeDto) => !online && initiativeFilterNeedsNetwork(initiative);
  // Filtre posé en ligne sur une initiative archivée : hors ligne, retour à toutes les initiatives.
  const initiativeId = initiatives.some((i) => i.id === chosenInitiative && !needsNetwork(i)) ? chosenInitiative : null;

  const shown = selectMyActions(ticketTypes, actions, { statuses, initiativeId });

  return (
    <FlatList
      data={shown}
      keyExtractor={(a) => a.id}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      ListHeaderComponent={
        <View style={styles.filters}>
          <Text style={ui.label}>{t('actions.filterStatuses')}</Text>
          <View style={ui.chips}>
            {actionStatuses(ticketTypes).map((s) => (
              <Chip
                key={s}
                label={statusLabel(s)}
                selected={statuses.includes(s)}
                onPress={() => setChosen(toggleActionStatus(ticketTypes, statuses, s))}
              />
            ))}
          </View>
          <Text style={ui.label}>{t('actions.filterInitiative')}</Text>
          <ScrollView horizontal contentContainerStyle={styles.row} showsHorizontalScrollIndicator={false}>
            <Chip label={t('actions.allInitiatives')} selected={!initiativeId} onPress={() => setChosenInitiative(null)} />
            {initiatives.map((i) => (
              <Chip
                key={i.id}
                label={`${initiativeLabel(i)}${i.archivedAt ? ` (${t('initiative.archived')})` : ''}`}
                selected={initiativeId === i.id}
                disabled={needsNetwork(i)}
                onPress={() => setChosenInitiative(i.id)}
              />
            ))}
          </ScrollView>
          {initiatives.some(needsNetwork) && <Text style={ui.muted}>{t('offline.archivedFilter')}</Text>}
        </View>
      }
      renderItem={({ item, index }) => {
        const task = babok && findBabokElement(babok, item.taskId);
        return (
          <Pressable
            style={[styles.item, index === 0 && styles.first, index === shown.length - 1 && styles.last]}
            onPress={() => onOpen(item)}
            accessibilityRole="button"
          >
            {marks.get(item.id) === 'creation' ? (
              // Création en attente : la marque à la place de la référence (HL17).
              <View style={styles.pendingTitle}>
                <PendingMark />
                <Text style={[styles.itemTitle, styles.shrink]}>{item.title}</Text>
              </View>
            ) : (
              <Text style={styles.itemTitle}>
                <Text style={ui.code}>{item.reference}</Text> {item.title}
              </Text>
            )}
            <View style={styles.meta}>
              <Text style={ui.code}>{item.initiative.code}</Text>
              <Text style={ui.code}>{item.dueDate ? formatDate(locale, item.dueDate) : t('action.noDueDate')}</Text>
              <StatusBadge tone={statusTone(item.status)} label={statusLabel(item.status)} />
              {/* Modification en attente : la marque à côté du statut, la référence gardée (HL44). */}
              {marks.get(item.id) === 'modification' && <PendingMark kind="modification" />}
              {item.initiative.archived && <Text style={ui.muted}>{t('initiative.archived')}</Text>}
            </View>
            {task && <Text style={ui.muted}>{babokLabel(task, locale)}</Text>}
          </Pressable>
        );
      }}
      ListEmptyComponent={<EmptyState icon={ListChecks} title={t('actions.empty')} hint={t('empty.actionsHint')} />}
      ListFooterComponent={
        online && !initiativeId && actions.some((a) => a.initiative.archived) ? (
          <Text style={[ui.muted, styles.footer]}>{t('actions.archivedHidden')}</Text>
        ) : undefined
      }
      // Laisse le bouton « + Action » au-dessus de la dernière ligne.
      contentContainerStyle={styles.list}
    />
  );
}

const makeStyles = ({ colors, space, radius, text, fonts }: AppTheme) =>
  StyleSheet.create({
    filters: { gap: space[2], marginBottom: space[3] },
    row: { flexDirection: 'row', gap: space[2] },
    // Lignes dans une carte : bordure commune, coins arrondis aux extrémités.
    item: {
      gap: space[1],
      paddingVertical: space[3],
      paddingHorizontal: space[3],
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderTopWidth: 0,
      borderColor: colors.border,
    },
    first: { borderTopWidth: 1, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg },
    last: { borderBottomLeftRadius: radius.lg, borderBottomRightRadius: radius.lg },
    itemTitle: { fontFamily: fonts.medium, fontSize: text.sectionTitle },
    pendingTitle: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[2] },
    shrink: { flexShrink: 1 },
    meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[2] },
    footer: { marginTop: space[3] },
    list: { paddingBottom: 96 },
  });
