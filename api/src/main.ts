import 'reflect-metadata';
import { createReadStream, existsSync } from 'node:fs';
import { ATTACHMENT_MAX_BYTES, LATEST_APK_PATH, PAGE_SAVE_WITH_IMAGES_TYPE } from '@app/shared';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { AppModule } from './app.module.js';
import { AppConfig } from './config/app-config.js';
import { APK_FILE, latestApkFile } from './health/latest-apk.js';
import { SpaFallbackFilter } from './spa-fallback.filter.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    // Une page de 200 000 caractères (PAGE_TEXT_MAX_LENGTH), avec sa mise en forme
    // en JSON, dépasse le 1 Mo par défaut de Fastify.
    new FastifyAdapter({ trustProxy: true, bodyLimit: 8 * 1024 * 1024 }),
  );
  const config = app.get(AppConfig);
  // Pièces jointes (ticket 21) : contenu brut, 10 Mo au plus ; au-delà, 413 avant
  // toute lecture complète.
  const fastify = app.getHttpAdapter().getInstance();
  fastify.addContentTypeParser('application/octet-stream', { parseAs: 'buffer', bodyLimit: ATTACHMENT_MAX_BYTES }, (_request, body, done) =>
    done(null, body),
  );
  // Page enregistrée avec ses images (ticket 26) : le flux lui-même, lu fichier par
  // fichier par l'API (PageSaveStream), qui en vérifie chaque taille.
  fastify.addContentTypeParser(PAGE_SAVE_WITH_IMAGES_TYPE, (_request, payload, done) => done(null, payload));
  // Dernier APK publié, à une adresse publique fixe, sans connexion (HL30, ADR-0031,
  // décision 4) ; lu à chaque demande : un APK déposé se télécharge sans redémarrer.
  fastify.get(LATEST_APK_PATH, async (_request, reply) => {
    const apk = await latestApkFile(config.apkDir);
    if (!apk) return reply.status(404).type('text/plain; charset=utf-8').send('Aucun APK publié.');
    return reply
      .type('application/vnd.android.package-archive')
      .header('content-length', apk.size)
      .header('content-disposition', `attachment; filename="${APK_FILE}"`)
      .header('cache-control', 'no-cache')
      .send(createReadStream(apk.path));
  });

  app.setGlobalPrefix('api');
  app.enableShutdownHooks();

  const webEnabled = !!config.webDistDir && existsSync(config.webDistDir);
  if (webEnabled && config.webDistDir) {
    app.useStaticAssets({ root: config.webDistDir, prefix: '/' });
  }
  app.useGlobalFilters(new SpaFallbackFilter(webEnabled));

  await app.listen(config.port, '0.0.0.0');
}

void bootstrap();
