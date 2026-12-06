// Pastille de l'en-tête du mobile (spécification hors-ligne HL22, maquette du
// ticket 06, variante B), toujours affichée depuis le 06.12.2026.

/** Pastille affichée : l'état du réseau et le compteur (0 : pas de compteur). */
export interface SyncIndicator {
  state: 'offline' | 'online';
  count: number;
}

/**
 * Pastille de l'en-tête, toujours affichée (HL22, choix de la responsable du
 * 06.12.2026 : la feuille « Synchronisation », avec « version x », reste
 * accessible une fois connecté) :
 * - hors ligne : « Hors ligne » ;
 * - en ligne : « En ligne » ;
 * - le compteur additionne créations en attente et refus non lus, et compte 1
 *   pour une nouvelle version (choix de la responsable du 05.12.2026) ; 0 : pas de compteur.
 * Tant que le réseau n'est pas connu (`null`), le téléphone n'est pas dit hors ligne.
 */
export function syncIndicator({
  online,
  pending,
  unreadRefusals,
  newVersion = false,
}: {
  online: boolean | null;
  pending: number;
  unreadRefusals: number;
  /** Une nouvelle version est à annoncer (`newMobileVersion`). */
  newVersion?: boolean;
}): SyncIndicator {
  const count = pending + unreadRefusals + (newVersion ? 1 : 0);
  return { state: online === false ? 'offline' : 'online', count };
}

/** La dernière synchronisation a eu lieu aujourd'hui, à l'heure du téléphone. */
export function syncedToday(syncedAt: string, now: Date): boolean {
  return new Date(syncedAt).toDateString() === now.toDateString();
}
