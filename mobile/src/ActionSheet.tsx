// Fiche d'une action (ticket 17) : plein écran, glissée depuis le bas, en
// consultation. Libellés et règles de @app/shared, comme sur le web. En-tête
// et carte des informations : refonte du design, ticket 06. La fiche vient des
// données du téléphone : la réponse de « Mes actions », ou sa copie hors ligne.
import {
  type ActionDto,
  type BabokDto,
  findBabokElement,
  offersAgileTechnique,
  memberName,
  type TicketTypeDto,
  ticketStatusLabel,
  ticketStatusTone,
} from '@app/shared';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import type { Api } from './api';
import { describeError, useI18n } from './i18n';
import { RichText } from './RichText';
import { type AppTheme, useStyles } from './theme';
import { babokLabel, formatDate, formatDateTime, PendingMark, Sheet, StatusBadge, Text, useUiStyles } from './ui';

export function ActionSheet({
  api,
  actions,
  pendingIds,
  babok,
  ticketTypes,
  online,
  initiativeId,
  actionId,
  onClose,
}: {
  api: Api;
  /** Actions des données du téléphone, créations en attente comprises, où la fiche est cherchée d'abord. */
  actions: ActionDto[];
  /** Identifiants des créations en attente. */
  pendingIds: ReadonlySet<string>;
  babok: BabokDto | null;
  ticketTypes: TicketTypeDto[];
  online: boolean;
  initiativeId: string;
  actionId: string;
  onClose: () => void;
}) {
  const { t, locale } = useI18n();
  const ui = useUiStyles();
  const known = actions.find((a) => a.id === actionId);
  // Absente des données (action tout juste créée, avant le rafraîchissement) : lue à l'API.
  const [fetched, setFetched] = useState<ActionDto | null>(null);
  const [error, setError] = useState<unknown>(null);
  const missing = !known && online;

  useEffect(() => {
    if (missing) api.getAction(initiativeId, actionId).then(setFetched, setError);
  }, [api, missing, initiativeId, actionId]);

  const action = known ?? (fetched?.id === actionId ? fetched : null);
  const pending = action != null && pendingIds.has(action.id);

  return (
    <Sheet
      kicker={
        action &&
        (pending ? (
          t('action.kicker')
        ) : (
          <>
            {t('action.kicker')} <Text style={ui.code}>{action.reference}</Text>
          </>
        ))
      }
      title={action ? action.title : t('common.loading')}
      badges={
        action && (
          <>
            {pending && <PendingMark />}
            <StatusBadge
              tone={ticketStatusTone(ticketTypes, 'action', action.status)}
              label={ticketStatusLabel(ticketTypes, 'action', action.status, locale)}
            />
          </>
        )
      }
      onClose={onClose}
    >
      {!action && error != null && <Text style={ui.error}>{describeError(t, error)}</Text>}
      {!action && missing && error == null && <ActivityIndicator />}
      {action && (pending ? <PendingDetails action={action} babok={babok} /> : <ActionDetails action={action} babok={babok} />)}
    </Sheet>
  );
}

/**
 * Fiche d'une création en attente : ce qui a été saisi (HL17). L'initiative
 * garde le code et le nom du moment de la saisie ; le statut de départ est
 * dans les badges. Rien ne s'y modifie.
 */
function PendingDetails({ action, babok }: { action: ActionDto; babok: BabokDto | null }) {
  const { t, locale } = useI18n();
  const ui = useUiStyles();
  const task = babok && findBabokElement(babok, action.taskId);
  return (
    <View style={ui.card}>
      <Field label={t('action.initiative')} value={`${action.initiative.code} · ${action.initiative.name}`} />
      <Field label={t('action.task')} value={task ? babokLabel(task, locale) : action.taskId} />
      <Field label={t('action.assignee')} value={memberName(action.assignee)} />
    </View>
  );
}

function ActionDetails({ action, babok }: { action: ActionDto; babok: BabokDto | null }) {
  const { t, locale } = useI18n();
  const ui = useUiStyles();
  const babokName = (id: string) => {
    const element = babok && findBabokElement(babok, id);
    return element ? babokLabel(element, locale) : id;
  };
  const lines = (list: string[], none: string) => (list.length === 0 ? none : list.join('\n'));
  const references = (list: { reference: string; title: string }[]) => list.map((item) => `${item.reference} ${item.title}`);

  return (
    <>
      {action.initiative.archived && <Text style={ui.muted}>{t('initiative.archived')}</Text>}
      <View style={ui.card}>
        <Field label={t('action.task')} value={babokName(action.taskId)} />
        <Field label={t('action.technique')} value={action.techniqueId ? babokName(action.techniqueId) : t('initiative.notSet')} />
        {/* En lecture seule, comme la technique BABOK ; seulement si l'Extension Agile est activée (D14, D17). */}
        {offersAgileTechnique(action.initiative) && (
          <Field
            label={t('babok.agileTechnique')}
            value={action.agileTechniqueId ? babokName(action.agileTechniqueId) : t('initiative.notSet')}
          />
        )}
        <Field
          label={t('action.assignee')}
          value={memberName(action.assignee) + (action.assignee.eligible ? '' : ` · ${t('action.assigneeNotEligible')}`)}
        />
        <Field label={t('action.dueDate')} value={action.dueDate ? formatDate(locale, action.dueDate) : t('action.noDueDate')} />
        <Field label={t('action.stakeholders')} value={lines(action.stakeholders.map((s) => s.name), t('action.noStakeholders'))} />
        <Field label={t('action.needs')} value={lines(references(action.needs), t('action.noNeeds'))} />
        <Field label={t('action.requirements')} value={lines(references(action.requirements), t('action.noRequirements'))} />
      </View>
      <Text style={ui.label}>{t('action.description')}</Text>
      {action.description ? <RichText source={action.description} /> : <Text style={ui.muted}>{t('initiative.notSet')}</Text>}
      <Text style={ui.muted}>
        {t('action.created', { date: formatDateTime(locale, action.createdAt), name: memberName(action.createdBy) })}
        {'\n'}
        {t('action.updated', { date: formatDateTime(locale, action.updatedAt), name: memberName(action.updatedBy) })}
      </Text>
    </>
  );
}

/** Une information de la carte : libellé à gauche, valeur à droite. */
function Field({ label, value }: { label: string; value: string }) {
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <Text style={styles.fieldValue}>{value}</Text>
    </View>
  );
}

const makeStyles = ({ colors, space, text }: AppTheme) =>
  StyleSheet.create({
    field: { flexDirection: 'row', gap: space[3] },
    fieldLabel: { width: 112, color: colors.muted, fontSize: text.small },
    fieldValue: { flex: 1, fontSize: text.body },
  });
