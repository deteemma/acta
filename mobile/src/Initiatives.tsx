// Liste des initiatives : celles des données du téléphone (réponse de l'API, ou
// copie locale hors ligne). La création d'une initiative demande du réseau :
// hors ligne, le formulaire reste visible mais grisé (HL24).
import type { InitiativeDto } from '@app/shared';
import { Folder } from 'lucide-react-native';
import { FlatList, RefreshControl } from 'react-native';
import { useI18n } from './i18n';
import { InitiativeForm, InitiativeRow } from './InitiativeForm';
import { EmptyState } from './ui';

export function Initiatives({
  initiatives,
  online,
  refreshing,
  onRefresh,
  onCreate,
}: {
  initiatives: InitiativeDto[];
  online: boolean;
  refreshing: boolean;
  /** Écran tiré vers le bas : tout est relu et la copie remplacée (HL4). */
  onRefresh: () => void;
  onCreate: (code: string, name: string) => Promise<void>;
}) {
  const { t } = useI18n();
  return (
    <>
      <InitiativeForm onCreate={onCreate} disabled={!online} />
      <FlatList
        data={initiatives}
        keyExtractor={(p) => p.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        renderItem={({ item, index }) => (
          <InitiativeRow
            initiative={item}
            role={item.archivedAt ? `${t(`role.${item.myRole}`)} · ${t('initiative.archived')}` : t(`role.${item.myRole}`)}
            first={index === 0}
            last={index === initiatives.length - 1}
          />
        )}
        ListEmptyComponent={<EmptyState icon={Folder} title={t('initiatives.empty')} hint={t('empty.initiativesHint')} />}
      />
    </>
  );
}
