// Création rapide d'une action (ticket 17) : initiative, titre, statut de
// départ (HL51), tâche BABOK. Initiatives proposées, statuts, tâche
// présélectionnée et validation viennent de @app/shared, comme sur le web ; le
// responsable est la personne qui crée. Même formulaire hors ligne : l'action
// est alors gardée comme création en attente, sans tâche suggérée
// (spécification hors-ligne HL15, HL16).
import {
  ACTION_STATUSES,
  ACTION_TITLE_MAX_LENGTH,
  type ActionDto,
  type ActionStatus,
  type BabokDto,
  canCreateActionIn,
  chosenValue,
  createActionSchema,
  creationFailureOutcome,
  creationRequest,
  findBabokElement,
  type InitiativeDto,
  type PendingCreation,
  selectableTicketStatuses,
  suggestTasks,
  tasksOfKnowledgeArea,
  ticketStatusLabel,
  type TicketTypeDto,
} from '@app/shared';
import { randomUUID } from 'expo-crypto';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { type Api, ApiError } from './api';
import { sendFailure } from './api-error';
import { describeError, useI18n } from './i18n';
import { type AppTheme, useStyles, useTheme } from './theme';
import { babokLabel, Chip, initiativeLabel, Sheet, Text, useUiStyles } from './ui';
import { useUnsavedForm } from './unsaved-changes';

export function QuickActionSheet({
  api,
  babok,
  initiatives,
  ticketTypes,
  online,
  onCreated,
  onPending,
  onClose,
}: {
  api: Api;
  babok: BabokDto | null;
  /** Initiatives des données du téléphone : hors ligne, celles de la copie (HL16). */
  initiatives: InitiativeDto[];
  /** Types de ticket des données du téléphone : statuts proposés (HL37, HL51). */
  ticketTypes: TicketTypeDto[];
  /** Réseau présent ; null tant qu'il n'est pas connu. */
  online: boolean | null;
  onCreated: (action: ActionDto) => void;
  /** Création gardée sur le téléphone, sans réseau ou faute de réseau (HL15) ; rejette si elle n'a pas pu l'être. */
  onPending: (creation: PendingCreation) => Promise<void>;
  onClose: () => void;
}) {
  const { t, locale } = useI18n();
  const ui = useUiStyles();
  const styles = useStyles(makeStyles);
  const theme = useTheme();
  const editable = initiatives.filter(canCreateActionIn);
  // Initiative choisie ; à défaut, la première proposée (la liste peut arriver après l'ouverture).
  const [initiativeChoice, setChosenInitiative] = useState<string | null>(null);
  const chosenInitiative = initiativeChoice ?? editable[0]?.id ?? '';
  const [title, setTitle] = useState('');
  // Statut de départ : « À faire » choisi d'avance (HL51).
  const [status, setStatus] = useState<ActionStatus>(ACTION_STATUSES[0]);
  // Tâche choisie par le BA ; à défaut, la première tâche proposée est présélectionnée.
  const [chosenTask, setChosenTask] = useState<string | null>(null);
  const [loadedActions, setLoadedActions] = useState<{ initiativeId: string; hasActions: boolean } | null>(null);
  const [saving, setSaving] = useState(false);
  // Erreur gardée telle quelle pour suivre un changement de langue.
  const [failure, setFailure] = useState<unknown>(null);

  // Aucune tâche n'est suggérée hors ligne : elle se choisit dans le BABOK (HL16).
  const suggesting = online === true;
  useEffect(() => {
    if (!chosenInitiative || !suggesting) return;
    api.listActions(chosenInitiative).then(
      (actions) => setLoadedActions({ initiativeId: chosenInitiative, hasActions: actions.length > 0 }),
      setFailure,
    );
  }, [api, chosenInitiative, suggesting]);

  const hasActions = suggesting && loadedActions?.initiativeId === chosenInitiative ? loadedActions.hasActions : null;
  const suggestions = hasActions == null ? [] : suggestTasks({ kind: 'initiative', hasActions });
  const taskId = chosenTask ?? suggestions[0]?.taskId ?? '';
  // L'initiative et la tâche proposées font partie des valeurs de départ, même si elles arrivent après l'ouverture.
  const submit = useUnsavedForm(
    {
      initiative: chosenValue(chosenInitiative, editable[0]?.id),
      title,
      status,
      task: chosenValue(taskId, suggestions[0]?.taskId),
    },
    create,
  );

  async function create(): Promise<boolean> {
    // Même schéma de validation que l'API (@app/shared).
    const parsed = createActionSchema.safeParse({ title, status, taskId });
    const initiative = editable.find((i) => i.id === chosenInitiative);
    if (!parsed.success || !initiative) {
      setFailure({ invalid: true });
      return false;
    }
    setSaving(true);
    // Même saisie, qu'elle parte aussitôt ou qu'elle reste en attente (HL15, HL51).
    const creation: PendingCreation = {
      // Identifiant donné par le téléphone : un second envoi de la même création est reconnu (HL18).
      id: randomUUID(),
      // Code et nom au moment de la saisie (HL17).
      initiative: { id: initiative.id, code: initiative.code, name: initiative.name },
      title: parsed.data.title,
      status,
      taskId: parsed.data.taskId,
      savedAt: new Date().toISOString(),
    };
    // Avec du réseau, la création part aussitôt, et un refus s'affiche ici, comme avant (HL15).
    if (online !== false) {
      try {
        onCreated(await api.createAction(initiative.id, creationRequest(creation)));
        return true;
      } catch (e) {
        if (creationFailureOutcome(sendFailure(e)).kind === 'refused') {
          setFailure(e instanceof ApiError && e.status === 400 && !e.refusal ? { invalid: true } : e);
          setSaving(false);
          return false;
        }
        // Échec faute de réseau (ou serveur indisponible, HL18) : l'action est gardée sur le téléphone.
      }
    }
    try {
      await onPending(creation);
      return true;
    } catch (e) {
      setFailure(e);
      setSaving(false);
      return false;
    }
  }

  return (
    <Sheet title={t('actions.new')} scrollToEndOn={failure} onClose={onClose}>
      {editable.length === 0 ? (
        <Text>{t('actions.noEditableInitiative')}</Text>
      ) : (
        <>
          <Text style={ui.label}>{t('action.initiative')}</Text>
          <View style={ui.chips}>
            {editable.map((i) => (
              <Chip
                key={i.id}
                label={initiativeLabel(i)}
                selected={chosenInitiative === i.id}
                onPress={() => setChosenInitiative(i.id)}
              />
            ))}
          </View>
          <Text style={ui.label}>{t('action.title')}</Text>
          <TextInput
            style={ui.input}
            placeholderTextColor={theme.colors.muted}
            value={title}
            onChangeText={setTitle}
            maxLength={ACTION_TITLE_MAX_LENGTH}
            autoFocus
            accessibilityLabel={t('action.title')}
          />
          <Text style={ui.label}>{t('action.startingStatus')}</Text>
          <View style={ui.chips}>
            {selectableTicketStatuses(ticketTypes, 'action', null).map((s) => (
              <Chip
                key={s.code}
                label={ticketStatusLabel(ticketTypes, 'action', s.code, locale)}
                selected={status === s.code}
                onPress={() => setStatus(s.code)}
              />
            ))}
          </View>
          {suggestions.length > 0 && (
            <>
              <Text style={ui.label}>{t('suggestion.tasks')}</Text>
              {suggestions.map((s) => {
                const suggested = babok && findBabokElement(babok, s.taskId);
                return (
                  suggested && (
                    <View key={s.taskId} style={styles.suggestion}>
                      <Chip
                        label={babokLabel(suggested, locale)}
                        selected={taskId === s.taskId}
                        onPress={() => setChosenTask(s.taskId)}
                      />
                      <Text style={ui.muted}>{t(`suggestion.task.${s.reason}`)}</Text>
                    </View>
                  )
                );
              })}
            </>
          )}
          <Text style={ui.label}>{t('action.task')}</Text>
          {!babok ? (
            <ActivityIndicator />
          ) : (
            babok.knowledgeAreas.map((area) => (
              <View key={area.id} style={styles.area}>
                <Text style={ui.muted}>
                  {area.section} {area.name[locale]}
                </Text>
                <View style={ui.chips}>
                  {tasksOfKnowledgeArea(babok, area.id).map((task) => (
                    <Chip
                      key={task.id}
                      label={babokLabel(task, locale)}
                      selected={taskId === task.id}
                      onPress={() => setChosenTask(task.id)}
                    />
                  ))}
                </View>
              </View>
            ))
          )}
          {failure != null && (
            <Text style={ui.error}>{isInvalid(failure) ? t('action.invalid') : describeError(t, failure)}</Text>
          )}
          <Pressable
            style={[ui.primary, saving && ui.primaryDisabled]}
            disabled={saving}
            onPress={() => void submit()}
            accessibilityRole="button"
          >
            <Text style={ui.primaryText}>{t('action.create')}</Text>
          </Pressable>
        </>
      )}
    </Sheet>
  );
}

const isInvalid = (failure: unknown) => (failure as { invalid?: boolean }).invalid === true;

const makeStyles = ({ space }: AppTheme) =>
  StyleSheet.create({
    suggestion: { gap: space[1] },
    area: { gap: space[1] },
  });
