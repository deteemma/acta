// Fenêtre des refus au retour du réseau (spécification hors-ligne HL23 ;
// modification hors ligne HL53, maquette du ticket 02, variante B) : chaque
// envoi refusé, avec son titre, son initiative et la raison (HL20), puis le
// nombre d'envois effectués. Elle reste affichée jusqu'à « Compris » : ni le
// bouton retour ni un appui à côté ne la ferment.
import { pluralForm, type RefusedSend } from '@app/shared';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useI18n } from './i18n';
import { type AppTheme, useStyles, useTheme } from './theme';
import { initiativeLabel, Text, useUiStyles } from './ui';

export function RefusalsDialog({
  refused,
  sent,
  onAcknowledge,
}: {
  refused: RefusedSend[];
  sent: number;
  onAcknowledge: () => void;
}) {
  const { t, locale } = useI18n();
  const ui = useUiStyles();
  const styles = useStyles(makeStyles);
  const negative = useTheme().tone('negative');
  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => undefined}>
      <View style={styles.overlay}>
        <View style={styles.dialog}>
          <Text style={styles.title} accessibilityRole="header">
            {t(`pending.refusedTitle.${pluralForm(locale, refused.length)}`, { count: refused.length })}
          </Text>
          <ScrollView contentContainerStyle={styles.list}>
            {refused.map((r) => {
              const initiative = initiativeLabel(r.initiative);
              return (
                <View key={r.id} style={[styles.refusal, { backgroundColor: negative.background }]}>
                  <Text style={[styles.recall, { color: negative.color }]}>
                    {t('pending.recall', { title: r.title, initiative })}
                  </Text>
                  <Text style={{ color: negative.color }}>{t(`pending.refusal.${r.reason}`, { initiative })}</Text>
                </View>
              );
            })}
            {sent > 0 && <Text style={ui.muted}>{t(`pending.sent.${pluralForm(locale, sent)}`, { count: sent })}</Text>}
          </ScrollView>
          <Pressable style={ui.primary} onPress={onAcknowledge} accessibilityRole="button">
            <Text style={ui.primaryText}>{t('pending.acknowledge')}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const makeStyles = ({ colors, space, radius, text, fonts }: AppTheme) =>
  StyleSheet.create({
    overlay: { flex: 1, justifyContent: 'center', padding: space[6], backgroundColor: colors.backdrop },
    dialog: { maxHeight: '85%', gap: space[4], padding: space[6], borderRadius: radius.lg, backgroundColor: colors.surface },
    title: { fontFamily: fonts.semibold, fontSize: text.sectionTitle },
    list: { gap: space[3] },
    refusal: { gap: space[1], padding: space[3], borderRadius: radius.md },
    recall: { fontFamily: fonts.semibold },
  });
