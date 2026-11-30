import { translate } from '@app/shared';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { api } from './api';
import { currentUser, initAuth } from './auth';
import { browserLocale } from './i18n';
import './styles.css';
import { restoreWidth } from './resize';
import { installDesignTokens } from './theme';

installDesignTokens();
restoreWidth();
const root = createRoot(document.getElementById('root')!);

initAuth()
  .then(currentUser)
  .then(async (user) => {
    // Demande d'accès non acceptée (ADR-0026) : la page d'attente seule.
    const admission = user ? await api.admission() : null;
    root.render(
      <StrictMode>
        <App user={user} admission={admission} />
      </StrictMode>,
    );
  })
  .catch((error: unknown) => {
    root.render(<p className="error">{translate(browserLocale(), 'app.startFailed', { error: String(error) })}</p>);
  });
