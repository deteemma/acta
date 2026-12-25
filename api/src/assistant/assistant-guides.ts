import { readFileSync } from 'node:fs';
import { type AssistantGuide, parseAssistantGuide } from '@app/shared';

/**
 * Guides de l'assistant (AO49), lus une fois dans le paquet `shared`, versés au
 * dépôt et installés avec l'API : un guide absent ou mal découpé empêche l'API de
 * démarrer plutôt que de laisser partir un avis ou un tour sans lui.
 */
const readGuide = (file: string): AssistantGuide =>
  parseAssistantGuide(readFileSync(new URL(`../assistant-guides/${file}`, import.meta.resolve('@app/shared')), 'utf8'));

export const ORIENTATION_GUIDE = readGuide('avis-d-orientation.md');
export const QUESTIONING_GUIDE = readGuide('questionnement.md');
