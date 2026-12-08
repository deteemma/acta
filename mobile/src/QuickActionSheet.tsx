// Création rapide d'une action (ticket 17) : initiative, titre, statut de
// départ (HL51), tâche BABOK. Initiatives proposées, statuts, tâche
// présélectionnée et validation viennent de @app/shared, comme sur le web ; le
// responsable est la personne qui crée. Même formulaire hors ligne : l'action
// est alors gardée comme création en attente, sans tâche suggérée
// (spécification hors-ligne HL15, HL16). Une création en attente se corrige
// avec ce même formulaire, « Corriger l'action » (HL50).
import {
  ACTION_TITLE_MAX_LENGTH,
  type ActionDto,
  type ActionStatus,
  type BabokDto,
  canCreateActionIn,
  chosenValue,
  createActionSchema,
  type CreationCorrection,
  creationFailureOutcome,
  creationRequest,
  DEFAULT_ACTION_STATUS,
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
import { alreadySent, type FormFailure, invalidInput, sendError } from './form-failure';
import { describeError, useI18n } from './i18n';
import { type AppTheme, useStyles, useTheme } from './theme';
import { babokLabel, Chip, initiativeLabel, PendingMark, Sheet, Text, useUiStyles } from './ui';
import { useUnsavedForm } from './unsaved-changes';

export function QuickActionSheet({
  api,
  babok,
  initiatives,
  ticketTypes,
  online,
  mode,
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
  mode:
    | {
        kind: 'create';
        onCreated: (action: ActionDto) => void;
        /** Création gardée sur le téléphone, sans réseau ou faute de réseau (HL15) ; rejette si elle n'a pas pu l'être. */
        onPending: (creation: PendingCreation) => Promise<void>;
      }
    | {
        /** « Corriger l'action » (HL50) : le formulaire rempli avec les valeurs saisies. */
        kind: 'correct';
        creation: PendingCreation;
        /**
         * Correction à garder : faux si la création n'est plus en attente, rien
         * n'est alors corrigé ; rejette si elle n'a pas pu l'être.
         */
        onCorrected: (correction: CreationCorrection) => Promise<boolean>;
      };
  onClose: () => void;
}) {
  // Création en attente à corriger ; absente pour une nouvelle action.
  const correcting = mode.kind === 'correct' ? mode.creation : undefined;
  const { t, locale } = useI18n();
  const ui = useUiStyles();
  const styles = useStyles(makeStyles);
  const theme = useTheme();
  const proposed = initiatives.filter(canCreateActionIn);
  // L'initiative d'une création à corriger reste proposée, avec le code et le nom de la saisie,
  // même si elle n'est plus parmi celles où je peux créer une action (HL50).
  const kept = correcting && !proposed.some((i) => i.id === correcting.initiative.id) ? correcting.initiative : null;
  const offered: Pick<InitiativeDto, 'id' | 'code' | 'name'>[] = kept ? [...proposed, kept] : proposed;
  // Initiative choisie ; à défaut, la première proposée (la liste peut arriver après l'ouverture).
  const [initiativeChoice, setChosenInitiative] = useState<string | null>(correcting?.initiative.id ?? null);
  const chosenInitiative = initiativeChoice ?? offered[0]?.id ?? '';
  const [title, setTitle] = useState(correcting?.title ?? '');
  // Statut de départ : « À faire » choisi d'avance (HL51).
  const [status, setStatus] = useState<ActionStatus>(correcting?.status ?? DEFAULT_ACTION_STATUS);
  // Tâche choisie par le BA ; à défaut, la première tâche proposée est présélectionnée.
  const [chosenTask, setChosenTask] = useState<string | null>(correcting?.taskId ?? null);
  const [loadedActions, setLoadedActions] = useState<{ initiativeId: string; hasActions: boolean } | null>(null);
  const [saving, setSaving] = useState(false);
  // Erreur gardée telle quelle pour suivre un changement de langue.
  const [failure, setFailure] = useState<FormFailure | null>(null);

  // Aucune tâche n'est suggérée hors ligne : elle se choisit dans le BABOK (HL16). En
  // correction, la tâche est déjà choisie : rien n'est suggéré (maquette du ticket 02, situation 9).
  const suggesting = online === true && !correcting;
  useEffect(() => {
    if (!chosenInitiative || !suggesting) return;
    api.listActions(chosenInitiative).then(
      (actions) => setLoadedActions({ initiativeId: chosenInitiative, hasActions: actions.length > 0 }),
      (e) => setFailure(sendError(e)),
    );
  }, [api, chosenInitiative, suggesting]);

  const hasActions = suggesting && loadedActions?.initiativeId === chosenInitiative ? loadedActions.hasActions : null;
  const suggestions = hasActions == null ? [] : suggestTasks({ kind: 'initiative', hasActions });
  const taskId = chosenTask ?? suggestions[0]?.taskId ?? '';
  // L'initiative et la tâche proposées font partie des valeurs de départ, même si elles arrivent après
  // l'ouverture ; en correction, les valeurs de départ sont celles de la saisie (HL50).
  const submit = useUnsavedForm(
    {
      initiative: correcting ? chosenInitiative : chosenValue(chosenInitiative, offered[0]?.id),
      title,
      status,
      task: correcting ? taskId : chosenValue(taskId, suggestions[0]?.taskId),
    },
    correcting ? correct : create,
  );

  /** Valeurs saisies, vérifiées par le même schéma que l'API (@app/shared) ; null si elles ne le passent pas. */
  function validInput(): Omit<CreationCorrection, 'id'> | null {
    const parsed = createActionSchema.safeParse({ title, status, taskId });
    const initiative = offered.find((i) => i.id === chosenInitiative);
    if (!parsed.success || !initiative) {
      setFailure(invalidInput);
      return null;
    }
    return {
      // Code et nom au moment de la saisie (HL17).
      initiative: { id: initiative.id, code: initiative.code, name: initiative.name },
      title: parsed.data.title,
      status,
      taskId: parsed.data.taskId,
    };
  }

  async function correct(): Promise<boolean> {
    const input = validInput();
    if (!input || mode.kind !== 'correct') return false;
    setSaving(true);
    try {
      // Même identifiant et même place dans la file (HL50).
      if (await mode.onCorrected({ id: mode.creation.id, ...input })) return true;
      // Partie ou refusée entre-temps : rien n'est corrigé (décision de la responsable du 07.12.2026).
      setFailure(alreadySent);
    } catch (e) {
      setFailure(sendError(e));
    }
    setSaving(false);
    return false;
  }

  async function create(): Promise<boolean> {
    const input = validInput();
    if (!input || mode.kind !== 'create') return false;
    const { onCreated, onPending } = mode;
    setSaving(true);
    // Même saisie, qu'elle parte aussitôt ou qu'elle reste en attente (HL15, HL51).
    const creation: PendingCreation = {
      // Identifiant donné par le téléphone : un second envoi de la même création est reconnu (HL18).
      id: randomUUID(),
      ...input,
      savedAt: new Date().toISOString(),
    };
    // Avec du réseau, la création part aussitôt, et un refus s'affiche ici, comme avant (HL15).
    if (online !== false) {
      try {
        onCreated(await api.createAction(creation.initiative.id, creationRequest(creation)));
        return true;
      } catch (e) {
        if (creationFailureOutcome(sendFailure(e)).kind === 'refused') {
          setFailure(e instanceof ApiError && e.status === 400 && !e.refusal ? invalidInput : sendError(e));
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
      setFailure(sendError(e));
      setSaving(false);
      return false;
    }
  }

  return (
    <Sheet
      title={t(correcting ? 'correction.title' : 'actions.new')}
      // Sous le titre, la marque de la création en attente (maquette du ticket 02, situation 9).
      badges={correcting && <PendingMark />}
      scrollToEndOn={failure}
      onClose={onClose}
    >
      {offered.length === 0 ? (
        <Text>{t('actions.noEditableInitiative')}</Text>
      ) : (
        <>
          <Text style={ui.label}>{t('action.initiative')}</Text>
          <View style={ui.chips}>
            {offered.map((i) => (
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
            autoFocus={!correcting}
            accessibilityLabel={t('action.title')}
          />
          <Text style={ui.label}>{t('action.startingStatus')}</Text>
          <View style={ui.chips}>
            {/* En correction, le statut saisi reste proposé même désactivé depuis, comme en HL37. */}
            {selectableTicketStatuses(ticketTypes, 'action', correcting?.status ?? null).map((s) => (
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
            <Text style={ui.error}>{failureText(t, failure)}</Text>
          )}
          <Pressable
            style={[ui.primary, saving && ui.primaryDisabled]}
            disabled={saving}
            onPress={() => void submit()}
            accessibilityRole="button"
          >
            <Text style={ui.primaryText}>{t(correcting ? 'action.save' : 'action.create')}</Text>
          </Pressable>
        </>
      )}
    </Sheet>
  );
}

function failureText(t: ReturnType<typeof useI18n>['t'], failure: FormFailure): string {
  switch (failure.kind) {
    case 'invalid':
      return t('action.invalid');
    case 'alreadySent':
      return t('correction.alreadySent');
    case 'error':
      return describeError(t, failure.error);
  }
}

const makeStyles = ({ space }: AppTheme) =>
  StyleSheet.create({
    suggestion: { gap: space[1] },
    area: { gap: space[1] },
  });
