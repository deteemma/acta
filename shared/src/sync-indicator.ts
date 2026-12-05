// Pastille de l'en-tête du mobile (spécification hors-ligne HL22, maquette du
// ticket 06, variante B) : elle n'apparaît que s'il y a quelque chose à signaler.

/** Pastille affichée : l'état du réseau et le compteur (0 : pas de compteur). */
export interface SyncIndicator {
  state: 'offline' | 'online';
  count: number;
}

/**
 * Pastille de l'en-tête, ou null s'il n'y a rien à signaler (HL22) :
 * - hors ligne : « Hors ligne » ;
 * - en ligne, avec des créations en attente ou un refus non lu : « En ligne » ;
 * - en ligne, avec une nouvelle version à annoncer (HL33) : « En ligne » ;
 * - le compteur additionne créations en attente et refus non lus, et compte 1
 *   pour une nouvelle version (choix de la responsable du 05.12.2026).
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
}): SyncIndicator | null {
  const count = pending + unreadRefusals + (newVersion ? 1 : 0);
  if (online === false) return { state: 'offline', count };
  return count > 0 ? { state: 'online', count } : null;
}

/** La dernière synchronisation a eu lieu aujourd'hui, à l'heure du téléphone. */
export function syncedToday(syncedAt: string, now: Date): boolean {
  return new Date(syncedAt).toDateString() === now.toDateString();
}
