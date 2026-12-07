// Pastille de l'en-tête et feuille « Synchronisation » (spécification
// hors-ligne HL22, maquette du ticket 06, variante B). La pastille est toujours
// affichée ; un appui ouvre la feuille. Ouvrir la feuille ne change rien : un
// refus reste non lu jusqu'à « Compris » (HL23).
import { type PendingSend, type SyncIndicator, syncedToday } from '@app/shared';
import { Cloud, CloudOff } from 'lucide-react-native';
import { Linking, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { APK_URL, APP_VERSION } from './config';
import { useI18n } from './i18n';
import { type AppTheme, useStyles, useTheme } from './theme';
import { formatDateTime, formatTime, initiativeLabel, Text, useUiStyles } from './ui';

/** Pastille : nuage barré et « Hors ligne », ou nuage et « En ligne », et le compteur. */
export function SyncPill({ indicator, onPress }: { indicator: SyncIndicator; onPress: () => void }) {
  const { t } = useI18n();
  const styles = useStyles(makeStyles);
  const neutral = useTheme().tone('neutral');
  const Icon = indicator.state === 'offline' ? CloudOff : Cloud;
  const label = t(indicator.state === 'offline' ? 'offline.offline' : 'offline.online');
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={indicator.count > 0 ? `${label} (${indicator.count})` : label}
      style={[styles.pill, { backgroundColor: neutral.background }]}
    >
      <Icon color={neutral.color} size={16} strokeWidth={2} />
      <Text style={[styles.pillText, { color: neutral.color }]}>{label}</Text>
      {indicator.count > 0 && (
        <View style={styles.counter}>
          <Text style={styles.counterText}>{indicator.count}</Text>
        </View>
      )}
    </Pressable>
  );
}

/**
 * « Une nouvelle version d'ACTA est disponible ({v}). » et le lien
 * « Télécharger » vers le dernier APK publié (HL33, ADR-0031, décision 5).
 * Le message ne bloque rien.
 */
export function NewVersionNotice({ version }: { version: string }) {
  const { t } = useI18n();
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.notice}>
      <Text style={styles.shrink}>{t('app.newVersion', { version })}</Text>
      <Pressable onPress={() => void Linking.openURL(APK_URL)} accessibilityRole="link" hitSlop={8}>
        <Text style={styles.link}>{t('app.download')}</Text>
      </Pressable>
    </View>
  );
}

/**
 * Feuille « Synchronisation » : l'état, la dernière synchronisation, les
 * envois en attente (HL52) ou « Tout est envoyé. », puis la partie « Application »,
 * avec la nouvelle version s'il y en a une à annoncer.
 *
 * @param syncedAt date de la copie affichée ; null si rien n'est encore sur le téléphone
 * @param newVersion numéro de la nouvelle version (`newMobileVersion`) ; null : rien à annoncer
 */
export function SyncSheet({
  visible,
  online,
  syncedAt,
  pending,
  newVersion,
  onClose,
}: {
  visible: boolean;
  online: boolean;
  syncedAt: string | null;
  pending: readonly PendingSend[];
  newVersion: string | null;
  onClose: () => void;
}) {
  const { t, locale } = useI18n();
  const ui = useUiStyles();
  const styles = useStyles(makeStyles);
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const Icon = online ? Cloud : CloudOff;
  const when =
    syncedAt &&
    (syncedToday(syncedAt, new Date())
      ? t('offline.today', { time: formatTime(locale, syncedAt) })
      : formatDateTime(locale, syncedAt));
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose} accessible={false}>
        {/* Un appui dans la feuille ne la ferme pas. */}
        <Pressable
          // Au-dessus de la barre de navigation d'Android (bord à bord).
          style={[styles.sheet, { paddingBottom: theme.space[4] + insets.bottom }]}
          onPress={() => undefined}
          accessible={false}
        >
          <View style={styles.titleRow}>
            <Text style={styles.title} accessibilityRole="header">
              {t('offline.syncTitle')}
            </Text>
            <Pressable onPress={onClose} accessibilityRole="button" hitSlop={8}>
              <Text style={styles.link}>{t('offline.close')}</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.body}>
            <View style={ui.card}>
              <View style={styles.state}>
                <Icon color={theme.colors.text} size={18} strokeWidth={2} />
                <Text style={styles.stateText}>{t(online ? 'offline.online' : 'offline.offline')}</Text>
              </View>
              {when && <Text style={ui.muted}>{t('offline.lastSync', { when })}</Text>}
              {pending.length === 0 && <Text style={ui.muted}>{t('offline.allSent')}</Text>}
            </View>
            {pending.length > 0 && (
              <>
                <Text style={styles.label}>{t('offline.pendingTitle', { count: pending.length })}</Text>
                <View style={[ui.card, styles.list]}>
                  {pending.map((p, index) => (
                    // Sorte de l'envoi en petites capitales, au-dessus de la référence (pour une
                    // modification) et du titre, puis l'initiative (HL52).
                    <View key={`${p.kind} ${p.id}`} style={[styles.item, index > 0 && styles.separated]}>
                      <Text style={[ui.label, styles.kind]}>{t(`offline.kind.${p.kind}`)}</Text>
                      <Text style={styles.itemTitle}>
                        {p.kind === 'modification' && <Text style={ui.code}>{`${p.reference} `}</Text>}
                        {p.title}
                      </Text>
                      <Text style={ui.muted}>{initiativeLabel(p.initiative)}</Text>
                    </View>
                  ))}
                </View>
              </>
            )}
            <Text style={styles.label}>{t('offline.app')}</Text>
            <View style={ui.card}>
              <Text>{t('app.installedVersion', { number: APP_VERSION })}</Text>
              {newVersion && <NewVersionNotice version={newVersion} />}
            </View>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const makeStyles = ({ colors, space, radius, text, fonts }: AppTheme) =>
  StyleSheet.create({
    pill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space[1],
      minHeight: 32,
      paddingHorizontal: space[3],
      marginRight: space[1],
      borderRadius: radius.pill,
    },
    pillText: { fontFamily: fonts.semibold, fontSize: text.small },
    counter: {
      position: 'absolute',
      top: -space[1],
      right: -space[1],
      minWidth: 18,
      height: 18,
      paddingHorizontal: space[1],
      borderRadius: radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.toneAttentionFg,
    },
    counterText: { color: colors.surface, fontFamily: fonts.semibold, fontSize: text.badge },
    overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.backdrop },
    sheet: {
      maxHeight: '85%',
      gap: space[3],
      padding: space[4],
      borderTopLeftRadius: radius.lg,
      borderTopRightRadius: radius.lg,
      backgroundColor: colors.bg,
    },
    titleRow: { flexDirection: 'row', alignItems: 'center' },
    title: { flex: 1, fontFamily: fonts.semibold, fontSize: text.sectionTitle },
    link: { color: colors.accentStrong, fontFamily: fonts.semibold },
    body: { gap: space[3], paddingBottom: space[2] },
    state: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
    stateText: { fontFamily: fonts.semibold },
    label: { color: colors.muted, fontSize: text.small, fontFamily: fonts.medium },
    list: { padding: 0, gap: 0 },
    item: { gap: space[1], padding: space[3] },
    separated: { borderTopWidth: 1, borderTopColor: colors.border },
    kind: { marginTop: 0 },
    itemTitle: { fontFamily: fonts.medium },
    shrink: { flexShrink: 1 },
    notice: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  });
