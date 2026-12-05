// Pastille de l'en-tête et feuille « Synchronisation » (spécification
// hors-ligne HL22, maquette du ticket 06, variante B). La pastille n'apparaît
// que s'il y a quelque chose à signaler ; un appui ouvre la feuille. Ouvrir la
// feuille ne change rien : un refus reste non lu jusqu'à « Compris » (HL23).
import { type PendingCreation, type SyncIndicator, syncedToday } from '@app/shared';
import { Cloud, CloudOff } from 'lucide-react-native';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { APP_VERSION } from './config';
import { useI18n } from './i18n';
import { type AppTheme, useStyles, useTheme } from './theme';
import { formatDateTime, initiativeLabel, PendingMark, Text, useUiStyles } from './ui';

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
 * Feuille « Synchronisation » : l'état, la dernière synchronisation, les
 * créations en attente ou « Tout est envoyé. », puis la partie « Application »
 * (la nouvelle version s'y ajoutera au ticket 17).
 *
 * @param syncedAt date de la copie affichée ; null si rien n'est encore sur le téléphone
 */
export function SyncSheet({
  visible,
  online,
  syncedAt,
  pending,
  onClose,
}: {
  visible: boolean;
  online: boolean;
  syncedAt: string | null;
  pending: readonly PendingCreation[];
  onClose: () => void;
}) {
  const { t, locale } = useI18n();
  const ui = useUiStyles();
  const styles = useStyles(makeStyles);
  const theme = useTheme();
  const Icon = online ? Cloud : CloudOff;
  const when =
    syncedAt &&
    (syncedToday(syncedAt, new Date())
      ? t('offline.today', {
          time: new Intl.DateTimeFormat(locale, { timeStyle: 'short' }).format(new Date(syncedAt)),
        })
      : formatDateTime(locale, syncedAt));
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose} accessible={false}>
        {/* Un appui dans la feuille ne la ferme pas. */}
        <Pressable style={styles.sheet} onPress={() => undefined} accessible={false}>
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
                    <View key={p.id} style={[styles.item, index > 0 && styles.separated]}>
                      <View style={styles.itemTitle}>
                        <PendingMark />
                        <Text style={styles.shrink}>{p.title}</Text>
                      </View>
                      <Text style={ui.muted}>{initiativeLabel(p.initiative)}</Text>
                    </View>
                  ))}
                </View>
              </>
            )}
            <Text style={styles.label}>{t('offline.app')}</Text>
            <View style={ui.card}>
              <Text>{t('app.installedVersion', { number: APP_VERSION })}</Text>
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
      top: -4,
      right: -4,
      minWidth: 18,
      height: 18,
      paddingHorizontal: 4,
      borderRadius: 9,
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
    itemTitle: { flexDirection: 'row', alignItems: 'center', gap: space[2], flexWrap: 'wrap' },
    shrink: { flexShrink: 1 },
  });
