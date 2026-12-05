import { IBMPlexMono_400Regular } from '@expo-google-fonts/ibm-plex-mono';
import {
  IBMPlexSans_400Regular,
  IBMPlexSans_500Medium,
  IBMPlexSans_600SemiBold,
  IBMPlexSans_700Bold,
  useFonts,
} from '@expo-google-fonts/ibm-plex-sans';
import { type AdmissionDto, buildOfflineCopy, deliveredTicketTypes, type PublicConfigDto } from '@app/shared';
import { StatusBar } from 'expo-status-bar';
import { CloudOff, LogOut, Plus } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, BackHandler, Pressable, SafeAreaView, StyleSheet, View } from 'react-native';
import { ActionSheet } from './src/ActionSheet';
import { ApiError, createApi } from './src/api';
import { useLogin } from './src/auth';
import { fetchPublicConfig } from './src/config';
import { describeError, I18nProvider, LanguageSelector, useI18n } from './src/i18n';
import { Initiatives } from './src/Initiatives';
import { MyActions } from './src/MyActions';
import { useOnline } from './src/network';
import { usePhoneData } from './src/phone-data';
import { QuickActionSheet } from './src/QuickActionSheet';
import { getAccessToken, tokenSubject } from './src/session';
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
  return (
    <I18nProvider>
      <Root />
    </I18nProvider>
  );
}

function Root() {
  const { t } = useI18n();
  const styles = useStyles(makeStyles);
  const ui = useUiStyles();
  const [config, setConfig] = useState<PublicConfigDto | null>(null);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    fetchPublicConfig().then(setConfig, setError);
  }, []);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="auto" />
      {error != null && (
        <Text style={ui.error}>
          {error instanceof ApiError ? t('app.configUnavailable', { status: error.status }) : String(error)}
        </Text>
      )}
      {!config && error == null && <ActivityIndicator />}
      {config && <Main config={config} />}
    </SafeAreaView>
  );
}

type Tab = 'actions' | 'initiatives';
/** Écran plein écran ouvert : création rapide, ou fiche d'une action. */
type OpenSheet = { kind: 'create' } | { kind: 'action'; initiativeId: string; actionId: string };

function Main({ config }: { config: PublicConfigDto }) {
  const { t, linkAccount, unlinkAccount } = useI18n();
  const styles = useStyles(makeStyles);
  const ui = useUiStyles();
  const theme = useTheme();
  const auth = useLogin(config.oidcIssuerUrl, config.mobileClientId);
  const api = useMemo(() => createApi(getAccessToken), []);
  // « Mes actions » est l'écran d'accueil (ticket 17).
  const [tab, setTab] = useState<Tab>('actions');
  const [sheet, setSheet] = useState<OpenSheet | null>(null);
  // Échec de la lecture de l'admission.
  const [loadError, setLoadError] = useState<unknown>(null);
  const online = useOnline();
  const isOnline = online === true;
  const closeSheet = () => setSheet(null);
  // Modifications non enregistrées (ticket 15) : la feuille, et sous elle l'écran en cours.
  const screenForms = useFormScope();
  const sheetForms = useFormScope();
  const leaveSheet = () => sheetForms.leave(closeSheet);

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

  // Admission lue à la connexion (ADR-0026) : sans elle, rien d'autre n'est demandé à l'API.
  // Rattachée à sa session : après une reconnexion, l'ancienne ne vaut plus.
  const [read, setRead] = useState<{ session: unknown; admission: AdmissionDto } | null>(null);
  const session = auth.session;
  useEffect(() => {
    if (session) api.admission().then((admission) => setRead({ session, admission }), setLoadError);
  }, [session, api]);
  const admission = session && read?.session === session ? read.admission : null;
  const admitted = admission?.status === 'admitted';

  useEffect(() => {
    if (admitted) linkAccount(api);
    else unlinkAccount();
  }, [admitted, api, linkAccount, unlinkAccount]);

  // Données du téléphone (ADR-0030) : mes actions, les initiatives, le BABOK et
  // les types de tickets, lus à l'API et gardés en copie pour le hors-ligne.
  const phone = usePhoneData(api, admitted && session ? tokenSubject(session.accessToken) : null, online);
  // Hors ligne, on montre ce que garde la copie, même si la réponse complète est encore en mémoire (HL3, HL7).
  const data = phone.data && !isOnline ? buildOfflineCopy(phone.data) : phone.data;
  const ticketTypes = data?.ticketTypes ?? DELIVERED_TICKET_TYPES;
  // Déconnexion : la copie est effacée avec la connexion (HL11).
  const logout = () => {
    try {
      phone.erase();
    } finally {
      auth.logout();
    }
  };

  if (!auth.session) {
    // Accueil : logotype, accroche, connexion, langue (comme sur le web, ticket 05).
    return (
      <View style={styles.signedOut}>
        <Logotype large />
        <Text style={styles.tagline}>{t('app.tagline')}</Text>
        <Pressable
          style={[ui.primary, !auth.ready && ui.primaryDisabled]}
          disabled={!auth.ready}
          onPress={() => void auth.login()}
          accessibilityRole="button"
        >
          <Text style={ui.primaryText}>{t('auth.login')}</Text>
        </Pressable>
        <LanguageSelector />
        {auth.error && <Text style={ui.error}>{auth.error}</Text>}
      </View>
    );
  }

  if (!admission) {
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
        <Pressable style={ui.primary} onPress={logout} accessibilityRole="button">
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
          <LanguageSelector />
          <Pressable
            onPress={() => screenForms.leave(logout)}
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
              actions={data.actions}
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
      <Pressable
        style={styles.fab}
        onPress={() => setSheet({ kind: 'create' })}
        accessibilityRole="button"
        accessibilityLabel={t('actions.new')}
      >
        <Plus color={theme.colors.onAccent} size={22} strokeWidth={2} />
        <Text style={styles.fabText}>{t('actions.fab')}</Text>
      </Pressable>
      <SheetModal visible={sheet != null} onClose={leaveSheet}>
        {sheet?.kind === 'create' && (
          <FormScopeContext.Provider value={sheetForms}>
            <QuickActionSheet
              api={api}
              babok={data?.babok ?? null}
              initiatives={data?.initiatives ?? []}
              onCreated={(action) => {
                // Création réussie : la copie est remplacée (HL4).
                void phone.refresh();
                setSheet({ kind: 'action', initiativeId: action.initiative.id, actionId: action.id });
              }}
              onClose={leaveSheet}
            />
          </FormScopeContext.Provider>
        )}
        {sheet?.kind === 'action' && (
          <ActionSheet
            api={api}
            actions={data?.actions ?? []}
            babok={data?.babok ?? null}
            ticketTypes={ticketTypes}
            online={isOnline}
            initiativeId={sheet.initiativeId}
            actionId={sheet.actionId}
            onClose={closeSheet}
          />
        )}
      </SheetModal>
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
  waitingTitle: { fontFamily: fonts.semibold, fontSize: text.sectionTitle },
  fab: {
    position: 'absolute',
    right: space[4],
    bottom: space[6],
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
