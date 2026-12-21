import { readFileSync } from 'node:fs';
import { type AssistantGuide, parseAssistantGuide } from '@app/shared';

/**
 * Guide de l'assistant pour le questionnement (AO49, ticket 13), lu une fois dans
 * le paquet `shared`, versé au dépôt et installé avec l'API : un guide absent ou mal
 * découpé empêche l'API de démarrer plutôt que de laisser partir un tour sans lui.
 */
export const QUESTIONING_GUIDE: AssistantGuide = parseAssistantGuide(
  readFileSync(new URL('../assistant-guides/questionnement.md', import.meta.resolve('@app/shared')), 'utf8'),
);
