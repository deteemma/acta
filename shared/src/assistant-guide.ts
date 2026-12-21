// Guide de l'assistant (AO49 à AO51) : texte de l'équipe, versé au dépôt, envoyé
// par ACTA en instructions système. Une partie commune et une partie par thème.
import type { ThemeNumber } from './themes.js';

export interface AssistantGuide {
  version: string;
  common: string;
  themes: ReadonlyMap<ThemeNumber, string>;
}

const COMMON_HEADING = 'Partie commune';
const THEME_HEADING = /^Thème ([1-8]) /;

/**
 * Lit un guide : en-tête `version:`, puis des sections `## Partie commune` et
 * `## Thème n — nom`, une par thème de 1 à 8. Un guide mal découpé est refusé.
 */
export function parseAssistantGuide(text: string): AssistantGuide {
  const version = /^---\r?\nversion: (.+)\r?\n---/.exec(text)?.[1]?.trim();
  if (!version) throw new Error('Guide de l’assistant sans version');
  let common = '';
  const themes = new Map<ThemeNumber, string>();
  for (const section of text.split(/^## /m).slice(1)) {
    const block = `## ${section.trim()}`;
    if (section.startsWith(COMMON_HEADING)) common = block;
    const theme = THEME_HEADING.exec(section);
    if (!theme) continue;
    const number = Number(theme[1]) as ThemeNumber;
    if (themes.has(number)) throw new Error(`Guide de l’assistant : « Thème ${number} » en double`);
    themes.set(number, block);
  }
  if (!common) throw new Error('Guide de l’assistant sans « Partie commune »');
  for (let n = 1; n <= 8; n++)
    if (!themes.has(n as ThemeNumber)) throw new Error(`Guide de l’assistant sans « Thème ${n} »`);
  return { version, common, themes };
}

/** Ce que l'avis d'orientation envoie (AO13, AO49) : le guide entier. */
export function adviceGuideText(guide: AssistantGuide): string {
  return [guide.common, ...guide.themes.values()].join('\n\n');
}

/** Ce qu'une séance envoie (AO38, AO49) : la partie commune et celle de son thème. */
export function sessionGuideText(guide: AssistantGuide, theme: ThemeNumber): string {
  return `${guide.common}\n\n${guide.themes.get(theme) ?? ''}`;
}
