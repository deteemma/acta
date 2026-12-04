// Onglet « Connexions » de l'administration (ADR-0027, connexion-externe
// ticket 03) : un interrupteur par Fournisseur de connexion, avec l'auteur et la
// date de la dernière modification (CE21). Sans identifiants dans .env :
// « non configuré », interrupteur grisé (CE22). La désactivation passe par une
// confirmation chiffrée (CE25) ; l'activation, non. Les refus suivent
// @app/shared (identity-providers.ts). Sous les interrupteurs, l'identifiant et le
// secret de chaque fournisseur, Réglages d'installation (ADR-0029,
// reglages-installation ticket 03), et leur historique.
import {
  type ConnectionsInstallationDto,
  type DeactivationImpactDto,
  type IdentityProviderDto,
  settingProvider,
} from '@app/shared';
import { useCallback, useEffect, useState } from 'react';
import { InstallationSettingForm, InstallationSettingHistory } from './admin-installation-settings';
import { api } from './api';
import { ErrorMessage, toUiError, type UiError } from './errors';
import { useI18n } from './i18n';
import { formatDateTime } from './team-section';

export function ConnectionsSection() {
  const { t } = useI18n();
  const [providers, setProviders] = useState<IdentityProviderDto[] | null>(null);
  const [installation, setInstallation] = useState<ConnectionsInstallationDto | null>(null);
  const [error, setError] = useState<UiError | null>(null);

  // Un identifiant change l'état « configuré » (RI15) : interrupteurs et réglages relus ensemble.
  const load = useCallback(
    () =>
      Promise.all([api.listIdentityProviders(), api.getConnectionsInstallation()]).then(
        ([list, dto]) => {
          setProviders(list);
          setInstallation(dto);
        },
        (e: unknown) => setError(toUiError(e)),
      ),
    [],
  );
  useEffect(() => {
    void load();
  }, [load]);

  /** Après un succès comme après un refus : l'état à jour. */
  async function change(provider: IdentityProviderDto, enabled: boolean) {
    try {
      await api.setIdentityProviderEnabled(provider.alias, enabled);
      setError(null);
    } catch (e) {
      setError(toUiError(e));
    }
    await load();
  }

  return (
    <section>
      <h2 className="visually-hidden">{t('admin.connections')}</h2>
      <p>
        <small>{t('admin.connectionsHint')}</small>
      </p>
      <ErrorMessage error={error} />
      {providers === null ? (
        !error && <p>{t('common.loading')}</p>
      ) : (
        <ul className="links dense-list team-members">
          {providers.map((provider) => (
            <ProviderItem
              key={provider.alias}
              provider={provider}
              onChange={(enabled) => change(provider, enabled)}
              onError={(e) => setError(toUiError(e))}
            />
          ))}
        </ul>
      )}
      {providers && installation && (
        <>
          <h3>{t('admin.connections.credentialsTitle')}</h3>
          {providers.map((provider) => {
            return (
              <div key={provider.alias}>
                <h4>{t(`provider.${provider.alias}`)}</h4>
                {installation.settings
                  .filter((s) => settingProvider(s.setting) === provider.alias)
                  .map((setting) => (
                    // Valeur enregistrée : le champ repart de la valeur effective.
                    <InstallationSettingForm
                      key={`${setting.setting}:${setting.value}:${setting.replaced?.at ?? ''}`}
                      setting={setting}
                      providerEnabled={provider.enabled}
                      onChanged={load}
                    />
                  ))}
              </div>
            );
          })}
          <InstallationSettingHistory history={installation.history} />
        </>
      )}
    </section>
  );
}

function ProviderItem({
  provider,
  onChange,
  onError,
}: {
  provider: IdentityProviderDto;
  onChange: (enabled: boolean) => Promise<void>;
  onError: (error: unknown) => void;
}) {
  const { t, locale } = useI18n();
  const [busy, setBusy] = useState(false);
  // Désactivation en attente de confirmation, avec ce qu'elle annonce.
  const [impact, setImpact] = useState<DeactivationImpactDto | null>(null);
  const name = t(`provider.${provider.alias}`);
  const confirmId = `connection-disable-${provider.alias}`;

  async function run(work: () => Promise<void>) {
    setBusy(true);
    try {
      await work();
    } finally {
      setBusy(false);
    }
  }

  const askDeactivation = () =>
    run(async () => {
      try {
        setImpact(await api.identityProviderImpact(provider.alias));
      } catch (e) {
        onError(e);
      }
    });

  const status = !provider.configured
    ? 'admin.connections.notConfigured'
    : provider.enabled
      ? 'admin.connections.enabled'
      : 'admin.connections.disabled';

  return (
    <li>
      <span>
        {name}{' '}
        <small className="badge">{t(status)}</small>
        {provider.updatedAt && (
          <small>
            {' '}
            {t('admin.connections.updated', {
              date: formatDateTime(locale, provider.updatedAt),
              name: provider.updatedByName ?? '',
            })}
          </small>
        )}
      </span>
      {impact ? (
        <span role="alertdialog" aria-labelledby={confirmId} className="confirm team-controls">
          <span id={confirmId}>
            {t('admin.connections.deactivateConfirm', { provider: name, count: impact.users })}
            {impact.includesYou && <> {t('admin.connections.deactivateConfirmYou', { provider: name })}</>}
          </span>
          <button type="button" autoFocus onClick={() => setImpact(null)}>
            {t('common.cancel')}
          </button>
          <button
            type="button"
            className="danger"
            onClick={() => {
              setImpact(null);
              void run(() => onChange(false));
            }}
          >
            {t('admin.connections.deactivateConfirmButton', { provider: name })}
          </button>
        </span>
      ) : (
        <span className="team-controls">
          <label className="inline">
            <input
              type="checkbox"
              role="switch"
              checked={provider.enabled}
              disabled={!provider.configured || busy}
              aria-label={t('admin.connections.toggle', { provider: name })}
              onChange={(event) => void (event.target.checked ? run(() => onChange(true)) : askDeactivation())}
            />
            {t('admin.connections.toggle', { provider: name })}
          </label>
        </span>
      )}
    </li>
  );
}
