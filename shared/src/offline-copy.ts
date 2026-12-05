// Copie locale du mobile (ADR-0030, spécification hors-ligne HL2 à HL7) : ce que
// le téléphone garde de la dernière réponse de l'API, pour consulter sans réseau.
import type { ActionDto } from './actions.js';
import type { BabokDto } from './babok.js';
import type { InitiativeDto } from './schemas.js';
import type { TicketTypeDto } from './ticket-type-catalog.js';

export interface OfflineCopy {
  /** Utilisateur à qui appartient la copie (`sub` du jeton). */
  owner: string;
  /** Date de la dernière synchronisation (HL6). */
  syncedAt: string;
  actions: ActionDto[];
  initiatives: InitiativeDto[];
  babok: BabokDto;
  ticketTypes: TicketTypeDto[];
}

/**
 * Copie à garder, tirée de la réponse complète de l'API : tout, sauf les
 * actions des initiatives archivées (HL3). L'initiative archivée reste, avec
 * sa marque. Remplace en entier la copie précédente (HL4, HL5).
 */
export function buildOfflineCopy(response: OfflineCopy): OfflineCopy {
  return { ...response, actions: response.actions.filter((a) => !a.initiative.archived) };
}

/**
 * Filtre de « Mes actions » sur cette initiative : disponible en ligne
 * seulement si elle est archivée, puisque ses actions ne sont pas dans la
 * copie (HL3). Hors ligne, il reste visible mais grisé (HL24).
 */
export function initiativeFilterNeedsNetwork(initiative: Pick<InitiativeDto, 'archivedAt'>): boolean {
  return initiative.archivedAt != null;
}

/**
 * Copie enregistrée sur le téléphone, relue pour l'utilisateur connecté :
 * null si elle est illisible, incomplète, ou d'un autre utilisateur.
 */
export function readOfflineCopy(stored: string, owner: string): OfflineCopy | null {
  let copy: Partial<OfflineCopy> | null;
  try {
    copy = JSON.parse(stored) as Partial<OfflineCopy> | null;
  } catch {
    return null;
  }
  const complete =
    copy != null &&
    typeof copy.syncedAt === 'string' &&
    Array.isArray(copy.actions) &&
    Array.isArray(copy.initiatives) &&
    Array.isArray(copy.ticketTypes) &&
    copy.babok != null;
  return complete && copy!.owner === owner ? (copy as OfflineCopy) : null;
}
