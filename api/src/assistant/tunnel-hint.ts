/**
 * Suite d'un message « injoignable » du journal, sur un poste de développement :
 * Hermes et Ollama y sont ceux du serveur, par un tunnel SSH (INSTALL.md, § 7.4).
 * Vide pour toute autre adresse, en production notamment.
 */
export const tunnelHint = (url: string): string =>
  URL.canParse(url) && new URL(url).hostname === 'host.docker.internal'
    ? '. Le tunnel vers le serveur est sans doute fermé ; pour l’ouvrir : bash scripts/ouvrir-acces-assistant.sh'
    : '';
