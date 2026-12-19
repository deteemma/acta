import { Controller, Get } from '@nestjs/common';
import type { PublicConfigDto } from '@app/shared';
import { Public } from '../auth/authenticated-user.js';
import { InstallationSettingsService } from '../admin/installation-settings.service.js';
import { AppConfig } from '../config/app-config.js';
import { DatabaseService } from '../db/database.service.js';
import { readLatestApkVersion } from './latest-apk.js';

@Controller()
export class HealthController {
  constructor(
    private readonly config: AppConfig,
    private readonly database: DatabaseService,
    private readonly installation: InstallationSettingsService,
  ) {}

  @Public()
  @Get('health')
  async health(): Promise<{ status: 'ok' }> {
    await this.database.ping();
    return { status: 'ok' };
  }

  /** Paramètres de connexion lus au démarrage par le web et le mobile. */
  @Public()
  @Get('config')
  async publicConfig(): Promise<PublicConfigDto> {
    return {
      oidcIssuerUrl: this.config.oidcIssuerUrl,
      webClientId: 'web',
      mobileClientId: 'mobile',
      // Adresse effective, Réglage d'installation (ADR-0029, RI4).
      assistant: (await this.installation.assistantConnection()) !== null,
      orientation: await this.installation.hasOrientation(),
      // Lu sans connexion par le mobile (HL33).
      latestApkVersion: await readLatestApkVersion(this.config.apkDir),
    };
  }
}
