import { IBMPlexMono_400Regular } from '@expo-google-fonts/ibm-plex-mono';
import {
  IBMPlexSans_400Regular,
  IBMPlexSans_500Medium,
  IBMPlexSans_600SemiBold,
  IBMPlexSans_700Bold,
  useFonts,
} from '@expo-google-fonts/ibm-plex-sans';
import {
  type ActionDto,
  actionsWithPendingSends,
  buildOfflineCopy,
  creationRequest,
  deliveredTicketTypes,
  type MemberNameDto,
  updateRequest,
  newMobileVersion,
  type PendingCreation,
  pendingSendCount,
  pluralForm,
  type PublicConfigDto,
  syncIndicator,
} from '@app/shared';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { CloudOff, LogOut, Plus } from 'lucide-react-native';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  Platform,
  Pressable,
  StyleSheet,
  ToastAndroid,
  View,
} from 'react-native';
import { ActionSheet, type SheetLeave } from './src/ActionSheet';
import { ApiError, createApi } from './src/api';
import { useLogin } from './src/auth';
import { APP_VERSION, fetchPublicConfig, readKeptConfig } from './src/config';
import { describeError, I18nProvider, LanguageSelector, useI18n } from './src/i18n';
import { Initiatives } from './src/Initiatives';
import { MyActions } from './src/MyActions';
import { useOnline } from './src/network';
import { eraseStoredCopy } from './src/offline-store';
import {
  acknowledgePendingRefusals,
  erasePendingSends,
  correctKeptCreation,
  keepPendingCreation,
  keepPendingUpdate,
  loadPendingSends,
  pendingUpdateOutcome,
  sendPendingQueue,
  usePendingSends,
} from './src/pending-store';
import { usePhoneData } from './src/phone-data';
import { QuickActionSheet } from './src/QuickActionSheet';
import { RefusalsDialog } from './src/RefusalsDialog';
import { NewVersionNotice, SyncPill, SyncSheet } from './src/SyncSheet';
import { getAccessToken, keepAdmission, renewAccessToken } from './src/session';
import { type AppTheme, useStyles, useTheme } from './src/theme';
import { EmptyState, SheetModal, Text, useUiStyles } from './src/ui';
import { FormScopeContext, useFormScope } from './src/unsaved-changes';

/** Avant la première lecture : les types de ticket livrés, dont les libellés sont connus. */
const DELIVERED_TICKET_TYPES = deliveredTicketTypes();

export default function App() {
  // Polices d'ACTA (refonte du design, ticket 06) ; en cas d'échec, celles du téléphone.
  const [fontsLoaded, fontsError] = useFonts({
    IBMPlexSans_400Regular,
    IBMPlexSans_500Medium,
    IBMPlexSans_600SemiBold,
    IBMPlexSans_700Bold,
    IBMPlexMono_400Regular,
  });
  if (!fontsLoaded && !fontsError) return null;
  // Android affiche l'application sous les barres d'état et de navigation
  // (bord à bord) : les marges du téléphone viennent de SafeAreaProvider.
  return (
    <SafeAreaProvider>
      <I18nProvider>
        <Root />
      </I18nProvider>
    </SafeAreaProvider>
  );
}

function Root() {
  const { t } = useI18n();
  const styles = useStyles(makeStyles);
  const ui = useUiStyles();
  const [config, setConfig] = useState<PublicConfigDto | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [keptRead, setKeptRead] = useState(false);
  const [fetched, setFetched] = useState(false);
  const online = useOnline();

  // La dernière configuration gardée sur le téléphone ouvre l'application sans
  // attendre le réseau (HL8) ; celle du serveur la remplace dès qu'elle arrive.
  useEffect(() => {
    void readKeptConfig().then((kept) => {
      if (kept) setConfig((current) => current ?? kept);
      setKeptRead(true);
    });
  }, []);
  // Lue au serveur à l'ouverture ; en cas d'échec, de nouveau au retour du réseau.
  useEffect(() => {
    if (fetched || online === false) return;
    fetchPublicConfig().then(
      (fresh) => {
        setFetched(true);
        setError(null);
        setConfig((current) => (current && JSON.stringify(current) === JSON.stringify(fresh) ? current : fresh));
      },
      setError,
    );
  }, [fetched, online]);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="auto" />
      {!config && keptRead && online === false ? (
        // Première ouverture, sans connexion et sans réseau (HL27).
        <Welcome>
          <Text style={styles.tagline}>{t('app.tagline')}</Text>
          <Text style={ui.error}>{t('offline.signInNeedsNetwork')}</Text>
        </Welcome>
      ) : (
        error != null &&
        !config && (
          <Text style={ui.error}>
            {error instanceof ApiError ? t('app.configUnavailable', { status: error.status }) : String(error)}
          </Text>
        )
      )}
      {!config && error == null && !(keptRead && online === false) && <ActivityIndicator />}
      {/* Le dernier APK publié n'est connu que lu au serveur : pas de comparaison sans réseau (HL33).
          Un serveur antérieur à la 1.6.0 ne donne pas ce numéro : rien à annoncer. */}
      {config && <Main config={config} latestApkVersion={fetched ? (config.latestApkVersion ?? null) : null} />}
    </SafeAreaView>
  );
}

type Tab = 'actions' | 'initiatives';
/** Écran plein écran ouvert : création rapide, ou fiche d'une action. */
type OpenSheet =
  | { kind: 'create' }
  | { kind: 'action'; initiativeId: string; actionId: string }
  /** « Corriger l'action », ouverte depuis la fiche d'une création en attente (HL50). */
  | { kind: 'correct'; creation: PendingCreation };

function Main({ config, latestApkVersion }: { config: PublicConfigDto; latestApkVersion: string | null }) {
  const { t, locale, linkAccount, unlinkAccount } = useI18n();
  const styles = useStyles(makeStyles);
  const ui = useUiStyles();
  const theme = useTheme();
  const online = useOnline();
  const isOnline = online === true;
  // Nouvelle version à annoncer, sans rien bloquer (HL33, ADR-0031, décisions 5 et 6).
  const newVersion = newMobileVersion({ installed: APP_VERSION, latest: latestApkVersion, online });
  // Envois en attente gardés sur le téléphone (HL15 à HL21, HL46), relus à l'ouverture.
  useEffect(() => {
    void loadPendingSends();
  }, []);
  const pendingStore = usePendingSends();
  // Ceux de l'utilisateur dont le téléphone garde le contenu : annoncés sur l'écran
  // de session expirée (HL28, HL54) et avant la connexion d'un autre utilisateur (HL26, HL54).
  const pendingCount = pendingSendCount(pendingStore ?? null);
  // Le contenu du téléphone, effacé quand un autre utilisateur se connecte (HL12) :
  // la copie et les envois en attente.
  const auth = useLogin(config.oidcIssuerUrl, config.mobileClientId, online, pendingCount, eraseContent);
  const api = useMemo(() => createApi(getAccessToken, renewAccessToken), []);
  // Envoi de la file des envois en attente, avant chaque remplacement de la copie (HL4, HL46) :
  // une création par la création d'action, une modification par la modification d'action (seuls les champs changés).
  const sendPending = useCallback(
    (sub: string) =>
      sendPendingQueue(sub, (pending) =>
        pending.kind === 'creation'
          ? api.createAction(pending.initiative.id, creationRequest(pending))
          : api.updateAction(pending.initiative.id, pending.id, updateRequest(pending)),
      ),
    [api],
  );
  // « Mes actions » est l'écran d'accueil (ticket 17).
  const [tab, setTab] = useState<Tab>('actions');
  const [sheet, setSheet] = useState<OpenSheet | null>(null);
  // Feuille « Synchronisation », ouverte par la pastille (HL22).
  const [syncOpen, setSyncOpen] = useState(false);
  // Échec de la lecture de l'admission.
  const [loadError, setLoadError] = useState<unknown>(null);
  // « Corriger l'action » se ferme sur la fiche de la création (maquette du ticket 02, situation 9).
  const closeSheet = () =>
    setSheet((open) =>
      open?.kind === 'correct'
        ? { kind: 'action', initiativeId: open.creation.initiative.id, actionId: open.creation.id }
        : null,
    );
  // Modifications non enregistrées (ticket 15) : la feuille, et sous elle l'écran en cours.
  const screenForms = useFormScope();
  const sheetForms = useFormScope();
  // Fiche en formulaire : ✕ ou retour, avec des changements, y reviennent à la consultation (HL38).
  const sheetLeave = useRef<SheetLeave | null>(null);
  const leaveSheet = () => (sheetLeave.current ?? sheetForms.leave)(closeSheet);

  // Retour d'Android sur l'écran principal : il quitte l'application. Une feuille
  // ouverte le reçoit d'abord (onRequestClose de SheetModal).
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!screenForms.isDirty()) return false;
      screenForms.leave(() => BackHandler.exitApp());
      return true;
    });
    return () => subscription.remove();
  }, [screenForms]);

  // Un autre utilisateur se connecte alors que des envois attendent : avertissement (HL26, HL54).
  const pendingSwitch = auth.pendingSwitch;
  useEffect(() => {
    if (!pendingSwitch) return;
    const { count, confirm, cancel } = pendingSwitch;
    Alert.alert(
      t('offline.eraseTitle'),
      t(`offline.eraseMessage.${pluralForm(locale, count)}`, { count }),
      [
        { text: t('common.cancel'), style: 'cancel', onPress: cancel },
        { text: t('offline.eraseConfirm'), style: 'destructive', onPress: confirm },
      ],
      // Toucher hors de la fenêtre ou le bouton retour valent « Annuler ».
      { cancelable: true, onDismiss: cancel },
    );
    // La langue changée pendant l'avertissement ne le rouvre pas.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingSwitch]);

  // Connecté : connexion gardée (HL8), une fois le jeton éprouvé. Session expirée : son contenu est caché (HL10).
  const signedIn = auth.state === 'signedIn';
  const owner = signedIn && auth.checked ? (auth.kept?.owner ?? null) : null;
  // Admission (ADR-0026) relue à l'ouverture et au retour du réseau, et gardée
  // pour rouvrir sans réseau ; sans elle, rien d'autre n'est demandé à l'API.
  useEffect(() => {
    if (!owner || !isOnline) return;
    api.admission().then((admission) => {
      setLoadError(null);
      return keepAdmission(owner, admission);
    }, setLoadError);
  }, [owner, isOnline, api]);
  // La feuille « Synchronisation » se ferme quand la connexion change (déconnexion,
  // session expirée) : elle ne se rouvre pas d'elle-même après la reconnexion.
  const [syncOwner, setSyncOwner] = useState(owner);
  if (syncOwner !== owner) {
    setSyncOwner(owner);
    setSyncOpen(false);
  }
  const admission = owner ? (auth.kept?.admission ?? null) : null;
  const admitted = admission?.status === 'admitted';

  useEffect(() => {
    if (admitted) linkAccount(api);
    else unlinkAccount();
  }, [admitted, api, linkAccount, unlinkAccount]);

  // Données du téléphone (ADR-0030) : mes actions, les initiatives, le BABOK et
  // les types de tickets, lus à l'API et gardés en copie pour le hors-ligne.
  const phone = usePhoneData(api, admitted ? owner : null, online, sendPending);
  // Hors ligne, on montre ce que garde la copie, même si la réponse complète est encore en mémoire (HL3, HL7).
  const data = phone.data && !isOnline ? buildOfflineCopy(phone.data) : phone.data;
  const ticketTypes = data?.ticketTypes ?? DELIVERED_TICKET_TYPES;
  // Mes envois en attente dans « Mes actions » : les modifications par-dessus la copie (HL44), les
  // créations à leur place habituelle, avec moi comme responsable (HL17) ; chacune avec sa marque.
  const myPending = owner && pendingStore?.owner === owner ? pendingStore : null;
  const { actions: myActions, marks } = useMemo(() => {
    if (!data || !owner) return { actions: [], marks: new Map() };
    const me = auth.kept?.member ?? memberIn(data.actions, owner);
    return actionsWithPendingSends(myPending, data.actions, me);
  }, [data, owner, myPending, auth.kept?.member]);
  // Déconnexion : la copie et les envois en attente sont effacés avec la connexion (HL11).
  const logout = () => {
    try {
      try {
        erasePendingSends();
      } finally {
        phone.erase();
      }
    } finally {
      auth.logout();
    }
  };
  // Avertissement seulement s'il reste des envois en attente, qui seraient perdus (HL25, HL54).
  // Il compte tous ceux du téléphone (`pendingCount`), puisque la déconnexion les efface tous.
  const confirmLogout = () => {
    if (pendingCount === 0) {
      logout();
      return;
    }
    const form = pluralForm(locale, pendingCount);
    Alert.alert(
      t('offline.logoutTitle'),
      t(`offline.logoutMessage.${form}`, { count: pendingCount }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t(`offline.logoutConfirm.${form}`), style: 'destructive', onPress: logout },
      ],
      // Toucher hors de la fenêtre ou le bouton retour valent « Annuler ».
      { cancelable: true },
    );
  };
  // Pastille de l'en-tête, toujours affichée (HL22).
  const indicator = syncIndicator({
    online,
    pending: pendingSendCount(myPending),
    unreadRefusals: myPending?.refused.length ?? 0,
    newVersion: newVersion !== null,
  });

  // Relecture de la connexion gardée, puis renouvellement du jeton à la relance avec réseau.
  if (auth.loading || (signedIn && !owner)) return <ActivityIndicator />;

  if (!owner) {
    // Accueil : logotype, accroche, connexion, langue (comme sur le web, ticket 05) ;
    // après une session expirée, son message (HL28).
    const expired = auth.state === 'expired';
    const canSignIn = auth.ready && isOnline && !pendingSwitch;
    return (
      <Welcome>
        {expired ? (
          <>
            <Text style={styles.waitingTitle} accessibilityRole="header">
              {t('offline.sessionExpired')}
            </Text>
            <Text>{t('offline.sessionExpiredHint')}</Text>
            {pendingCount > 0 && (
              <Text>{t(`offline.pendingAfterSignIn.${pluralForm(locale, pendingCount)}`, { count: pendingCount })}</Text>
            )}
          </>
        ) : (
          <Text style={styles.tagline}>{t('app.tagline')}</Text>
        )}
        {/* Sans réseau, la connexion est impossible (HL27). */}
        {online === false && <Text style={ui.error}>{t('offline.signInNeedsNetwork')}</Text>}
        <Pressable
          style={[ui.primary, !canSignIn && ui.primaryDisabled]}
          disabled={!canSignIn}
          onPress={() => void auth.login()}
          accessibilityRole="button"
        >
          <Text style={ui.primaryText}>{t('auth.login')}</Text>
        </Pressable>
        {auth.error && <Text style={ui.error}>{t('auth.loginFailed', { error: auth.error })}</Text>}
      </Welcome>
    );
  }

  if (!admission) {
    // Connecté, admission jamais lue, et pas de réseau : rien encore sur le téléphone (HL27).
    if (online === false) {
      return <EmptyState icon={CloudOff} title={t('offline.emptyTitle')} hint={t('offline.emptyHint')} />;
    }
    return loadError != null ? (
      <Text style={[ui.error, styles.padded]}>{describeError(t, loadError)}</Text>
    ) : (
      <ActivityIndicator />
    );
  }

  if (admission.status !== 'admitted') {
    // Page d'attente (CE6) ou de refus (CE15) : même présentation que l'accueil, avec « Se déconnecter ».
    return (
      <View style={styles.signedOut}>
        <Logotype large />
        <Text style={styles.waitingTitle} accessibilityRole="header">
          {t(`admission.${admission.status}.title`)}
        </Text>
        <Text>{t(`admission.${admission.status}.message`)}</Text>
        {admission.email && <Text style={styles.tagline}>{t('admission.email', { email: admission.email })}</Text>}
        <Pressable style={ui.primary} onPress={confirmLogout} accessibilityRole="button">
          <Text style={ui.primaryText}>{t('auth.logout')}</Text>
        </Pressable>
        <LanguageSelector />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* En-tête validé le 01.11.2026 : logotype, langue et déconnexion en icônes, onglets en deux segments. */}
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <Logotype />
          <SyncPill indicator={indicator} onPress={() => setSyncOpen(true)} />
          <LanguageSelector />
          <Pressable
            onPress={() => screenForms.leave(confirmLogout)}
            accessibilityRole="button"
            accessibilityLabel={t('auth.logout')}
            style={ui.iconButton}
          >
            <LogOut color={theme.colors.text} size={22} strokeWidth={1.75} />
          </Pressable>
        </View>
        <View style={styles.segments} accessibilityRole="tablist">
          {(['actions', 'initiatives'] as const).map((value) => (
            <Pressable
              key={value}
              onPress={() => {
                if (value !== tab) screenForms.leave(() => setTab(value));
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === value }}
              style={[styles.segment, tab === value && styles.segmentSelected]}
            >
              <Text style={tab === value ? styles.segmentTextSelected : styles.segmentText}>
                {t(value === 'actions' ? 'actions.title' : 'initiatives.title')}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
      {/* Sans réseau, un rafraîchissement manqué n'est pas une erreur : la copie reste affichée. */}
      {isOnline && phone.error != null && (
        <Text style={[ui.error, styles.padded]}>{describeError(t, phone.error)}</Text>
      )}
      <FormScopeContext.Provider value={screenForms}>
        <View style={styles.body}>
          {!data ? (
            // Connecté, rien encore sur le téléphone, et pas de réseau (HL27).
            phone.loaded && online === false ? (
              <EmptyState icon={CloudOff} title={t('offline.emptyTitle')} hint={t('offline.emptyHint')} />
            ) : (
              // Premier chargement en cours ; en cas d'échec, le message d'erreur est affiché au-dessus.
              phone.error == null && <ActivityIndicator />
            )
          ) : tab === 'actions' ? (
            <MyActions
              actions={myActions}
              marks={marks}
              initiatives={data.initiatives}
              ticketTypes={ticketTypes}
              babok={data.babok}
              online={isOnline}
              refreshing={phone.refreshing}
              onRefresh={() => void phone.refresh()}
              onOpen={(a) => setSheet({ kind: 'action', initiativeId: a.initiative.id, actionId: a.id })}
            />
          ) : (
            <Initiatives
              initiatives={data.initiatives}
              online={isOnline}
              refreshing={phone.refreshing}
              onRefresh={() => void phone.refresh()}
              onCreate={async (code, name) => {
                await api.createInitiative({ code, name });
                // Création réussie : la copie est remplacée (HL4).
                await phone.refresh();
              }}
            />
          )}
        </View>
      </FormScopeContext.Provider>
      {/* En bas de l'écran : la nouvelle version, au-dessus de « + Action » (maquette du ticket 06). */}
      <View style={styles.bottom} pointerEvents="box-none">
        {newVersion && (
          <View style={[ui.card, styles.newVersion]}>
            <NewVersionNotice version={newVersion} />
          </View>
        )}
        <Pressable
          style={styles.fab}
          onPress={() => setSheet({ kind: 'create' })}
          accessibilityRole="button"
          accessibilityLabel={t('actions.new')}
        >
          <Plus color={theme.colors.onAccent} size={22} strokeWidth={2} />
          <Text style={styles.fabText}>{t('actions.fab')}</Text>
        </Pressable>
      </View>
      <SheetModal visible={sheet != null} onClose={leaveSheet}>
        {sheet?.kind === 'create' && (
          <FormScopeContext.Provider value={sheetForms}>
            <QuickActionSheet
              api={api}
              babok={data?.babok ?? null}
              initiatives={data?.initiatives ?? []}
              ticketTypes={ticketTypes}
              online={online}
              mode={{
                kind: 'create',
                onCreated: (action) => {
                  // Création réussie : la copie est remplacée (HL4).
                  void phone.refresh();
                  setSheet({ kind: 'action', initiativeId: action.initiative.id, actionId: action.id });
                },
                onPending: async (creation) => {
                  // Gardée sur le téléphone, puis retour à « Mes actions », où elle figure (HL15, HL17).
                  await keepPendingCreation(owner, creation);
                  closeSheet();
                  showMessage(t('pending.saved'));
                },
              }}
              onClose={leaveSheet}
            />
          </FormScopeContext.Provider>
        )}
        {sheet?.kind === 'action' && (
          // Le formulaire de la fiche est gardé par l'alerte « Modification non enregistrée » (HL38).
          <FormScopeContext.Provider value={sheetForms}>
            <ActionSheet
              api={api}
              actions={myActions}
              marks={marks}
              babok={data?.babok ?? null}
              ticketTypes={ticketTypes}
              online={isOnline}
              initiativeId={sheet.initiativeId}
              actionId={sheet.actionId}
              leaveRef={sheetLeave}
              onSaved={() => {
                // Modification réussie : retour à la fiche, puis la copie est remplacée (HL4, HL40).
                showMessage(t('action.saved'));
                void phone.refresh();
              }}
              onPending={async (action, draft) => {
                // Comparée à la copie, telle que la dernière synchronisation l'a gardée (HL42).
                const copied = data?.actions.find((a) => a.id === action.id) ?? action;
                const merged = marks.get(action.id) === 'update';
                const refusedBefore = myPending?.refused.length ?? 0;
                await keepPendingUpdate(owner, copied, draft);
                if (!isOnline || !merged) {
                  // Sans réseau, ou échec faute de réseau : gardée (HL41) ; avec du réseau, la file
                  // part tout de même, puis la copie est remplacée (HL46).
                  showMessage(t('modification.saved'));
                  if (isOnline) void phone.refresh();
                  return;
                }
                // Avec du réseau, sur une action qui portait une modification en attente : fusion, puis
                // la file part et la copie est remplacée (HL45, HL46). Partie : comme en ligne (HL40) ;
                // refusée : la fenêtre des refus le dit (HL47) ; encore en attente : gardée (HL41).
                void phone.refresh().then(() => {
                  const outcome = pendingUpdateOutcome(owner, action.id, refusedBefore);
                  if (outcome !== 'refused') showMessage(t(outcome === 'sent' ? 'action.saved' : 'modification.saved'));
                });
              }}
              onCorrect={(actionId) => {
                const creation = myPending?.queue.find((p) => p.kind === 'creation' && p.id === actionId);
                if (creation?.kind === 'creation') setSheet({ kind: 'correct', creation });
              }}
              onClose={leaveSheet}
            />
          </FormScopeContext.Provider>
        )}
        {sheet?.kind === 'correct' && (
          <FormScopeContext.Provider value={sheetForms}>
            <QuickActionSheet
              api={api}
              babok={data?.babok ?? null}
              initiatives={data?.initiatives ?? []}
              ticketTypes={ticketTypes}
              online={online}
              mode={{
                kind: 'correct',
                creation: sheet.creation,
                onCorrected: async (correction) => {
                  if (!(await correctKeptCreation(owner, correction))) return false;
                  // Retour à « Mes actions », où elle figure corrigée ; avec du réseau, la file part aussitôt (HL50).
                  setSheet(null);
                  if (isOnline) void phone.refresh();
                  return true;
                },
              }}
              onClose={leaveSheet}
            />
          </FormScopeContext.Provider>
        )}
      </SheetModal>
      <SyncSheet
        visible={syncOpen}
        online={online !== false}
        syncedAt={data?.syncedAt ?? null}
        pending={myPending?.queue ?? []}
        newVersion={newVersion}
        onClose={() => setSyncOpen(false)}
      />
      {/* Refus non lus : affichés jusqu'à « Compris » (HL23). */}
      {myPending && myPending.refused.length > 0 && (
        <RefusalsDialog refused={myPending.refused} sent={myPending.sent} onAcknowledge={acknowledgePendingRefusals} />
      )}
    </View>
  );
}

/** Message bref en bas de l'écran (Android, HL29), comme dans la maquette du ticket 06. */
function showMessage(message: string) {
  if (Platform.OS === 'android') ToastAndroid.show(message, ToastAndroid.LONG);
  else Alert.alert(message);
}

/**
 * Nom de l'utilisateur d'après ses actions de la copie, quand la connexion
 * gardée ne le donne pas encore (gardée avant le ticket 15) ; à défaut, son identifiant.
 */
function memberIn(actions: readonly ActionDto[], userId: string): MemberNameDto {
  const assignee = actions.find((a) => a.assignee.userId === userId)?.assignee;
  return { userId, email: assignee?.email ?? null, displayName: assignee?.displayName ?? null };
}

/** Efface tout le contenu du téléphone : les envois en attente et la copie (autre utilisateur, HL12). */
function eraseContent() {
  try {
    erasePendingSends();
  } finally {
    eraseStoredCopy();
  }
}

/**
 * Accueil hors connexion : logotype, contenu, puis la langue (ticket 05), et
 * « version x » en bas de l'écran (ADR-0031, décision 3).
 */
function Welcome({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const styles = useStyles(makeStyles);
  const ui = useUiStyles();
  return (
    <View style={styles.container}>
      <View style={styles.signedOut}>
        <Logotype large />
        {children}
        <LanguageSelector />
      </View>
      <Text style={[ui.muted, styles.version]}>{t('app.installedVersion', { number: APP_VERSION })}</Text>
    </View>
  );
}

/** « ACTA » espacé, précédé d'une barre d'accent, comme sur le web. */
function Logotype({ large = false }: { large?: boolean }) {
  const { t } = useI18n();
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.logotype} accessibilityRole="header">
      <View style={[styles.logotypeBar, large && styles.logotypeBarLarge]} />
      <Text style={[styles.logotypeText, large && styles.logotypeTextLarge]}>{t('app.title')}</Text>
    </View>
  );
}

const makeStyles = ({ colors, space, radius, text, fonts, shadows }: AppTheme) =>
  StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  padded: { paddingHorizontal: space[4] },
  body: { flex: 1, paddingHorizontal: space[4], paddingTop: space[4] },
  header: {
    gap: space[3],
    paddingHorizontal: space[4],
    paddingTop: space[3],
    paddingBottom: space[3],
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: space[1] },
  logotype: { flexDirection: 'row', alignItems: 'center', gap: space[2], marginRight: 'auto' },
  logotypeBar: { width: 6, height: 18, borderRadius: 2, backgroundColor: colors.accent },
  logotypeBarLarge: { width: 10, height: 30 },
  logotypeText: { fontFamily: fonts.bold, fontSize: text.sectionTitle, letterSpacing: 3, color: colors.accentStrong },
  logotypeTextLarge: { fontSize: text.pageTitle, letterSpacing: 5 },
  segments: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
  },
  segment: { flex: 1, minHeight: 36, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md },
  segmentSelected: { backgroundColor: colors.surface, boxShadow: shadows.shadowPopover },
  segmentText: { color: colors.muted, fontSize: text.body },
  segmentTextSelected: { fontFamily: fonts.semibold, fontSize: text.body },
  signedOut: { flex: 1, justifyContent: 'center', gap: space[4], padding: space[6] },
  tagline: { color: colors.muted, fontSize: text.sectionTitle },
  version: { textAlign: 'center', paddingBottom: space[4] },
  waitingTitle: { fontFamily: fonts.semibold, fontSize: text.sectionTitle },
  bottom: {
    position: 'absolute',
    left: space[4],
    right: space[4],
    bottom: space[6],
    alignItems: 'flex-end',
    gap: space[3],
  },
  newVersion: { alignSelf: 'stretch', boxShadow: shadows.shadowPopover },
  fab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    minHeight: 56,
    paddingHorizontal: space[6],
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    boxShadow: shadows.shadowFab,
  },
  fabText: { color: colors.onAccent, fontFamily: fonts.semibold, fontSize: text.sectionTitle },
  });
