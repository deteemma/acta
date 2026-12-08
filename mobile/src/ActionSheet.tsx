// Fiche d'une action (ticket 17) : plein écran, glissée depuis le bas, en
// consultation ; « Modifier » la passe en formulaire (modification hors ligne
// HL36 à HL40, maquette du ticket 02, variante B). Libellés et règles de
// @app/shared, comme sur le web. En-tête et carte des informations : refonte
// du design, ticket 06. La fiche vient des données du téléphone : la réponse
// de « Mes actions », ou sa copie hors ligne.
import {
  ACTION_DESCRIPTION_MAX_LENGTH,
  ACTION_TITLE_MAX_LENGTH,
  actionChanges,
  actionEditAccess,
  actionEditDraft,
  type ActionDto,
  type ActionEditDraft,
  type BabokDto,
  findBabokElement,
  localDate,
  modificationFailureOutcome,
  offersAgileTechnique,
  memberName,
  type PendingMarkKind,
  selectableTicketStatuses,
  type TicketTypeDto,
  ticketStatusLabel,
  ticketStatusTone,
  updateActionSchema,
} from '@app/shared';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Calendar, Eye, Pencil } from 'lucide-react-native';
import { type RefObject, useContext, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';
import type { Api } from './api';
import { sendFailure } from './api-error';
import { type InvalidInput, invalidInput, type SendError, sendError } from './form-failure';
import { describeError, useI18n } from './i18n';
import { RichText } from './RichText';
import { type AppTheme, useStyles, useTheme } from './theme';
import {
  babokLabel,
  Chip,
  formatDate,
  formatDateTime,
  initiativeLabel,
  PendingMark,
  Sheet,
  StatusBadge,
  Text,
  useUiStyles,
} from './ui';
import { FormScopeContext, useUnsavedForm } from './unsaved-changes';

/** Sortie de la feuille (✕, retour) : `close` la ferme. */
export type SheetLeave = (close: () => void) => void;

export function ActionSheet({
  api,
  actions,
  marks,
  babok,
  ticketTypes,
  online,
  initiativeId,
  actionId,
  leaveRef,
  onSaved,
  onPending,
  onCorrect,
  onClose,
}: {
  api: Api;
  /**
   * Actions des données du téléphone, modifications en attente par-dessus et
   * créations en attente comprises (HL17, HL44), où la fiche est cherchée d'abord.
   */
  actions: ActionDto[];
  /** Marque des actions qui attendent un envoi, par identifiant. */
  marks: ReadonlyMap<string, PendingMarkKind>;
  babok: BabokDto | null;
  ticketTypes: TicketTypeDto[];
  online: boolean;
  initiativeId: string;
  actionId: string;
  /** Sortie de la feuille, remplacée par la fiche tant que le formulaire est ouvert. */
  leaveRef: RefObject<SheetLeave | null>;
  /** Modification reçue par le serveur : la copie est à remplacer (HL40). */
  onSaved: (action: ActionDto) => void;
  /**
   * Modification à garder sur le téléphone (HL41, HL45) : sans réseau, faute
   * de réseau, ou sur une action qui en porte déjà une ; rejette si elle n'a
   * pas pu l'être.
   *
   * @param draft l'état voulu de l'action
   */
  onPending: (action: ActionDto, draft: ActionEditDraft) => Promise<void>;
  /** « Modifier » sur une création en attente : ouvre « Corriger l'action » (HL50). */
  onCorrect: (actionId: string) => void;
  onClose: () => void;
}) {
  const { t, locale } = useI18n();
  const ui = useUiStyles();
  const styles = useStyles(makeStyles);
  const theme = useTheme();
  const scope = useContext(FormScopeContext);
  // Dernière réponse du serveur à une modification : elle prime sur les données
  // du téléphone tant que le remplacement de la copie ne l'a pas rattrapée.
  const [saved, setSaved] = useState<ActionDto | null>(null);
  const fresh = saved?.id === actionId ? saved : null;
  const listed = actions.find((a) => a.id === actionId);
  const mark = marks.get(actionId);
  // Une modification en attente se montre par-dessus la copie (HL44) : elle prime sur la réponse.
  const known =
    fresh && mark !== 'update' && (!listed || listed.updatedAt < fresh.updatedAt) ? fresh : listed;
  // Absente des données (action tout juste créée, avant le rafraîchissement) : lue à l'API.
  const [fetched, setFetched] = useState<ActionDto | null>(null);
  const [error, setError] = useState<unknown>(null);
  const missing = !known && online;

  useEffect(() => {
    if (missing) api.getAction(initiativeId, actionId).then(setFetched, setError);
  }, [api, missing, initiativeId, actionId]);

  const action = known ?? (fetched?.id === actionId ? fetched : null);
  const pending = action != null && mark === 'creation';
  const modified = action != null && mark === 'update';
  // Une création en attente se corrige avec le formulaire de la création rapide (HL50).
  const access = action && !pending ? actionEditAccess(action) : 'none';
  // Formulaire ouvert : ses valeurs ; null en consultation.
  const [draft, setDraft] = useState<ActionEditDraft | null>(null);
  const editing = draft != null && action != null && access === 'edit';
  const shownStatus = editing ? draft.status : action?.status;

  // ✕ ou retour en formulaire : sans changement, la feuille se ferme ; avec,
  // l'alerte s'ouvre, et « Abandonner » ou « Enregistrer » reviennent à la fiche
  // (décision de la responsable du 07.12.2026, comme la maquette du ticket 02).
  useEffect(() => {
    if (!editing || !scope) return;
    leaveRef.current = (close) => (scope.isDirty() ? scope.leave(() => setDraft(null)) : close());
    return () => {
      leaveRef.current = null;
    };
  }, [editing, scope, leaveRef]);

  return (
    <Sheet
      headerAction={
        action &&
        ((access === 'edit' && !editing) || pending) && (
          <Pressable
            // Même bouton sur une création en attente : il ouvre « Corriger l'action » (HL50).
            onPress={() => (pending ? onCorrect(action.id) : setDraft(actionEditDraft(action)))}
            accessibilityRole="button"
            style={styles.edit}
          >
            <Pencil color={theme.colors.text} size={18} strokeWidth={1.75} />
            <Text>{t('action.edit')}</Text>
          </Pressable>
        )
      }
      footer={
        editing && (
          <EditFooter
            api={api}
            action={action}
            draft={draft}
            online={online}
            modified={modified}
            onSaved={(updated) => {
              setSaved(updated);
              setDraft(null);
              onSaved(updated);
            }}
            onPending={async () => {
              await onPending(action, draft);
              setDraft(null);
            }}
            onCancel={() => (scope ? scope.leave(() => setDraft(null)) : setDraft(null))}
          />
        )
      }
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
      // En formulaire, l'en-tête suit la saisie (maquette du ticket 02).
      title={editing ? draft.title : action ? action.title : t('common.loading')}
      badges={
        shownStatus && (
          <>
            {pending && <PendingMark />}
            <StatusBadge
              tone={ticketStatusTone(ticketTypes, 'action', shownStatus)}
              label={ticketStatusLabel(ticketTypes, 'action', shownStatus, locale)}
            />
            {/* À côté du statut, la référence restant dans l'en-tête (HL44). */}
            {modified && <PendingMark kind="update" />}
          </>
        )
      }
      onClose={onClose}
    >
      {!action && error != null && <Text style={ui.error}>{describeError(t, error)}</Text>}
      {!action && missing && error == null && <ActivityIndicator />}
      {access === 'readerNote' && (
        <View style={[styles.note, { backgroundColor: theme.tone('neutral').background }]}>
          <Eye color={theme.tone('neutral').color} size={16} strokeWidth={1.75} />
          <Text style={[styles.noteText, { color: theme.tone('neutral').color }]}>{t('action.readerNote')}</Text>
        </View>
      )}
      {action &&
        (pending ? (
          <PendingDetails action={action} babok={babok} />
        ) : editing ? (
          <EditFields action={action} ticketTypes={ticketTypes} draft={draft} onChange={setDraft} />
        ) : (
          <ActionDetails action={action} babok={babok} />
        ))}
    </Sheet>
  );
}

/** Champs du formulaire (HL36, HL37) : titre, statut, échéance, description. */
function EditFields({
  action,
  ticketTypes,
  draft,
  onChange,
}: {
  action: ActionDto;
  ticketTypes: TicketTypeDto[];
  draft: ActionEditDraft;
  onChange: (draft: ActionEditDraft) => void;
}) {
  const { t, locale } = useI18n();
  const ui = useUiStyles();
  const styles = useStyles(makeStyles);
  const theme = useTheme();
  const change = (fields: Partial<ActionEditDraft>) => onChange({ ...draft, ...fields });
  const accent = draft.dueDate ? theme.colors.accentStrong : theme.colors.text;

  function pickDate() {
    // Calendrier d'Android, en UTC : la date choisie est celle qui s'enregistre.
    const shown = draft.dueDate ?? localDate(new Date().toISOString());
    DateTimePickerAndroid.open({
      value: new Date(`${shown}T00:00:00Z`),
      mode: 'date',
      timeZoneName: 'UTC',
      // Appelé seulement quand une date est choisie ; « Annuler » ne change rien.
      onValueChange: (_event, date) => change({ dueDate: date.toISOString().slice(0, 10) }),
    });
  }

  return (
    <>
      <Text style={ui.label}>{t('action.title')}</Text>
      <TextInput
        style={ui.input}
        placeholderTextColor={theme.colors.muted}
        value={draft.title}
        onChangeText={(title) => change({ title })}
        maxLength={ACTION_TITLE_MAX_LENGTH}
        accessibilityLabel={t('action.title')}
      />
      <Text style={ui.label}>{t('action.status')}</Text>
      <View style={ui.chips}>
        {/* Statuts d'une action, comme sur le web ; l'actuel reste proposé même désactivé (HL37). */}
        {selectableTicketStatuses(ticketTypes, 'action', action.status).map((s) => (
          <Chip
            key={s.code}
            label={ticketStatusLabel(ticketTypes, 'action', s.code, locale)}
            selected={draft.status === s.code}
            onPress={() => change({ status: s.code })}
          />
        ))}
      </View>
      <Text style={ui.label}>{t('action.dueDate')}</Text>
      <View style={ui.chips}>
        <Chip label={t('action.noDueDate')} selected={draft.dueDate == null} onPress={() => change({ dueDate: null })} />
        <Pressable
          onPress={pickDate}
          accessibilityRole="button"
          accessibilityState={{ selected: draft.dueDate != null }}
          style={[ui.chip, styles.dateChip, draft.dueDate != null && ui.chipSelected]}
        >
          <Calendar color={accent} size={16} strokeWidth={1.75} />
          <Text style={draft.dueDate ? ui.chipTextSelected : ui.chipText}>
            {draft.dueDate ? formatDate(locale, draft.dueDate) : t('action.pickDate')}
          </Text>
        </Pressable>
      </View>
      <Text style={ui.label}>{t('action.description')}</Text>
      {/* Texte brut, dans sa forme enregistrée (HL37). */}
      <TextInput
        style={[ui.input, styles.description]}
        placeholderTextColor={theme.colors.muted}
        value={draft.description}
        onChangeText={(description) => change({ description })}
        maxLength={ACTION_DESCRIPTION_MAX_LENGTH}
        multiline
        textAlignVertical="top"
        accessibilityLabel={t('action.description')}
      />
    </>
  );
}

/**
 * Pied du formulaire : la raison d'un refus au-dessus des boutons (HL40),
 * « Annuler » et « Enregistrer », grisé tant que rien ne diffère (HL38). Il
 * déclare le formulaire à l'alerte « Modification non enregistrée ».
 */
function EditFooter({
  api,
  action,
  draft,
  online,
  modified,
  onSaved,
  onPending,
  onCancel,
}: {
  api: Api;
  action: ActionDto;
  draft: ActionEditDraft;
  online: boolean;
  /** L'action porte une modification en attente : la saisie s'y fond (HL45). */
  modified: boolean;
  onSaved: (action: ActionDto) => void;
  /** Garde la modification sur le téléphone ; rejette si elle n'a pas pu l'être. */
  onPending: () => Promise<void>;
  onCancel: () => void;
}) {
  const { t } = useI18n();
  const ui = useUiStyles();
  const styles = useStyles(makeStyles);
  const [saving, setSaving] = useState(false);
  // Échec gardé tel quel pour suivre un changement de langue, avec la saisie
  // qui l'a provoqué : il s'efface dès qu'un champ change (maquette du ticket 02).
  const [failed, setFailed] = useState<{ draft: ActionEditDraft; failure: InvalidInput | SendError } | null>(null);
  const failure = failed?.draft === draft ? failed.failure : null;
  const setFailure = (failure: InvalidInput | SendError) => setFailed({ draft, failure });
  const changes = actionChanges(action, draft);
  const unchanged = Object.keys(changes).length === 0;
  // Valeurs de départ : celles de l'action à l'ouverture du formulaire (HL38).
  const submit = useUnsavedForm({ ...draft }, save);

  async function save(): Promise<boolean> {
    if (unchanged) return true;
    // Mêmes limites que l'API (@app/shared) ; même texte que la création rapide (HL37).
    const parsed = updateActionSchema.safeParse(changes);
    if (!parsed.success) {
      setFailure(invalidInput);
      return false;
    }
    setSaving(true);
    // Avec du réseau, sur une action sans modification en attente, la modification part aussitôt (HL40).
    if (online && !modified) {
      try {
        // Seuls les champs changés partent (HL40, HL48).
        const updated = await api.updateAction(action.initiative.id, action.id, parsed.data);
        onSaved(updated);
        return true;
      } catch (e) {
        if (modificationFailureOutcome(sendFailure(e)).kind === 'refused') {
          // Refus : la raison ici, les valeurs saisies restent, rien n'est gardé en attente (HL40).
          setFailure(sendError(e));
          setSaving(false);
          return false;
        }
        // Échec faute de réseau (pas de réponse, 401, serveur indisponible, erreur interne) : gardée (HL41).
      }
    }
    try {
      await onPending();
      return true;
    } catch (e) {
      setFailure(sendError(e));
      setSaving(false);
      return false;
    }
  }

  const message =
    failure == null
      ? null
      : failure.kind === 'invalid'
        ? t('action.invalid')
        : refusalText(t, action, failure.error);

  return (
    <>
      {message != null && <Text style={[ui.error, styles.footerError]}>{message}</Text>}
      <View style={styles.buttons}>
        <Pressable style={[ui.secondary, styles.cancel]} onPress={onCancel} accessibilityRole="button">
          <Text style={ui.secondaryText}>{t('common.cancel')}</Text>
        </Pressable>
        <Pressable
          style={[ui.primary, styles.save, (saving || unchanged) && ui.primaryDisabled]}
          disabled={saving || unchanged}
          onPress={() => void submit()}
          accessibilityRole="button"
          accessibilityState={{ disabled: saving || unchanged }}
        >
          <Text style={ui.primaryText}>{t('action.save')}</Text>
        </Pressable>
      </View>
    </>
  );
}

/** Raison d'un refus, avec les textes de HL47 ; sinon le message de l'erreur (modification qui n'a pas pu être gardée). */
function refusalText(t: ReturnType<typeof useI18n>['t'], action: ActionDto, failure: unknown): string {
  const outcome = modificationFailureOutcome(sendFailure(failure));
  if (outcome.kind === 'refused') {
    return t(`modification.refusal.${outcome.reason}`, { initiative: initiativeLabel(action.initiative) });
  }
  return describeError(t, failure);
}

/**
 * Fiche d'une création en attente : ce qui a été saisi (HL17). L'initiative
 * garde le code et le nom du moment de la saisie ; le statut de départ est
 * dans les badges. « Modifier » ouvre « Corriger l'action » (HL50).
 */
function PendingDetails({ action, babok }: { action: ActionDto; babok: BabokDto | null }) {
  const { t, locale } = useI18n();
  const ui = useUiStyles();
  const task = babok && findBabokElement(babok, action.taskId);
  return (
    <View style={ui.card}>
      <Field label={t('action.initiative')} value={initiativeLabel(action.initiative)} />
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

const makeStyles = ({ colors, space, radius, text }: AppTheme) =>
  StyleSheet.create({
    edit: {
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      gap: space[1],
      paddingHorizontal: space[2],
      borderRadius: radius.md,
    },
    note: { flexDirection: 'row', alignItems: 'flex-start', gap: space[2], padding: space[3], borderRadius: radius.md },
    noteText: { flex: 1, fontSize: text.small },
    dateChip: { flexDirection: 'row', alignItems: 'center', gap: space[1] },
    // Hauteur bornée : une longue description défile dans le champ, au-dessus du clavier.
    description: { minHeight: 120, maxHeight: 200, paddingVertical: space[3] },
    footerError: { marginVertical: 0 },
    buttons: { flexDirection: 'row', gap: space[2] },
    cancel: { flex: 1 },
    save: { flex: 2 },
    field: { flexDirection: 'row', gap: space[3] },
    fieldLabel: { width: 112, color: colors.muted, fontSize: text.small },
    fieldValue: { flex: 1, fontSize: text.body },
  });
