import { Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import { Kysely, PostgresDialect, sql, type Transaction } from 'kysely';
import pg from 'pg';
import { AppConfig } from '../config/app-config.js';
import type { Database } from './schema.js';

export type Tx = Transaction<Database>;

/**
 * Connexions à la base. PostgreSQL peut les couper à tout moment (redémarrage,
 * mise à jour) : elles sont signalées par un événement `error` qui, sans écouteur,
 * arrête l'API. Ici, la perte est journalisée ; la connexion est abandonnée et la
 * requête suivante en ouvre une nouvelle.
 */
export function createPool(connectionString: string, onConnectionLost: (message: string) => void): pg.Pool {
  const pool = new pg.Pool({ connectionString, max: 10 });
  // Sur chaque connexion, et pas seulement sur le pool : lui n'écoute que les inactives.
  pool.on('connect', (client) => client.on('error', (error) => onConnectionLost(error.message)));
  // Même perte, relayée par le pool et déjà journalisée ci-dessus.
  pool.on('error', () => undefined);
  return pool;
}

/**
 * Accès à la base avec le compte applicatif, soumis à la RLS (ADR-0003).
 * Toute requête métier passe par `asUser` : l'utilisateur courant est transmis
 * à PostgreSQL pour la durée de la transaction, et les politiques RLS filtrent.
 */
@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private readonly logger = new Logger(DatabaseService.name);
  private readonly db: Kysely<Database>;

  constructor(config: AppConfig) {
    this.db = new Kysely<Database>({
      dialect: new PostgresDialect({
        pool: createPool(config.databaseUrl, (message) => this.logger.warn(`Connexion à la base perdue : ${message}`)),
      }),
    });
  }

  asUser<T>(userId: string, work: (tx: Tx) => Promise<T>): Promise<T> {
    return this.db.transaction().execute(async (tx) => {
      await sql`SELECT set_config('app.user_id', ${userId}, true)`.execute(tx);
      return work(tx);
    });
  }

  /**
   * Transaction d'un administrateur, pour les seules routes `@RequireAppRole` :
   * la base l'autorise à appeler les fonctions admin_* (migration 0007). Aucune
   * politique RLS ne lui ouvre pour autant le contenu des initiatives.
   */
  asAdmin<T>(userId: string, work: (tx: Tx) => Promise<T>): Promise<T> {
    return this.asUser(userId, async (tx) => {
      await sql`SELECT set_config('app.is_admin', 'true', true)`.execute(tx);
      return work(tx);
    });
  }

  /**
   * Transaction du traitement de fond de l'assistant (ADR-0022, point 3), sans
   * utilisateur : elle lit la file et fait avancer les demandes (migration 0038).
   * Aucune politique ne lui ouvre le contenu des initiatives : les données lues
   * le sont par `asUser`, avec l'identité de l'auteur de la demande.
   */
  asAssistantWorker<T>(work: (tx: Tx) => Promise<T>): Promise<T> {
    return this.db.transaction().execute(async (tx) => {
      await sql`SELECT set_config('app.is_assistant_worker', 'true', true)`.execute(tx);
      return work(tx);
    });
  }

  /**
   * Transaction qui lit une initiative pour l'avis d'orientation (ADR-0034), sans
   * utilisateur : la base lui donne les droits d'un lecteur de cette seule
   * initiative (migration 0058), et rien de ce qui appartient à une personne.
   * En lecture seule, quoi que fasse `work`.
   */
  asOrientationReader<T>(initiativeId: string, work: (tx: Tx) => Promise<T>): Promise<T> {
    return this.db.transaction().execute(async (tx) => {
      await sql`SET TRANSACTION READ ONLY`.execute(tx);
      await sql`SELECT set_config('app.orientation_initiative_id', ${initiativeId}, true)`.execute(tx);
      return work(tx);
    });
  }

  /**
   * Transaction de l'API elle-même, sans utilisateur (démarrage) : aucune
   * politique RLS ne lui ouvre de donnée ; elle n'appelle que des fonctions
   * prévues pour elle (ex. identity_provider_choices, migration 0052).
   */
  asSystem<T>(work: (tx: Tx) => Promise<T>): Promise<T> {
    return this.db.transaction().execute(work);
  }

  async ping(): Promise<void> {
    await sql`SELECT 1`.execute(this.db);
  }

  async onModuleDestroy(): Promise<void> {
    await this.db.destroy();
  }
}
