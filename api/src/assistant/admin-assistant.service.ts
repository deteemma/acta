import { Injectable } from '@nestjs/common';
import {
  ASSISTANT_STATISTICS_RECENT_DAYS,
  type AssistantFailureReason,
  type AssistantMode,
  type AssistantRequestStatus,
  type AssistantSettings,
  type AssistantStatisticsDto,
  type AssistantUsage,
  assistantStatistics,
  type OrientationAggregates,
  type OrientationStatisticsDto,
  orientationStatistics,
} from '@app/shared';
import { sql } from 'kysely';
import { DatabaseService } from '../db/database.service.js';
import { loadAssistantSettings } from './assistant-requests.service.js';

interface StatisticsRow {
  recent: boolean;
  status: AssistantRequestStatus;
  usage: AssistantUsage;
  mode: AssistantMode;
  failure_reason: AssistantFailureReason | null;
  request_count: number;
  processed_count: number;
  processing_seconds: number;
  waited_count: number;
  waiting_seconds: number;
}

/**
 * Administration de l'assistant (AS32 à AS34, AS40) : les quatre paramètres et
 * les chiffres globaux, jamais une demande. Bornes de @app/shared (première
 * barrière, à la validation du corps) ; fonctions admin_set_assistant_settings et
 * admin_assistant_statistics de la base (seconde barrière, migration 0047, ADR-0025).
 * Le traitement de fond relit les paramètres à chaque passage : le parallélisme
 * vaut pour les demandes suivantes, les délais et le plafond pour celles qui
 * passent En cours ensuite, le plafond aussi pour celles créées ensuite (AS5, AS20).
 */
@Injectable()
export class AdminAssistantService {
  constructor(private readonly database: DatabaseService) {}

  settings(adminId: string): Promise<AssistantSettings> {
    return this.database.asAdmin(adminId, (tx) => loadAssistantSettings(tx));
  }

  setSettings(adminId: string, input: AssistantSettings): Promise<AssistantSettings> {
    return this.database.asAdmin(adminId, async (tx) => {
      await sql`SELECT admin_set_assistant_settings(
        ${input.concurrency}, ${input.quickTimeoutMinutes}, ${input.thoroughTimeoutMinutes}, ${input.maxDataTokens}
      )`.execute(tx);
      return loadAssistantSettings(tx);
    });
  }

  statistics(adminId: string): Promise<AssistantStatisticsDto> {
    return this.database.asAdmin(adminId, async (tx) => {
      const { rows } = await sql<StatisticsRow>`
        SELECT * FROM admin_assistant_statistics(${ASSISTANT_STATISTICS_RECENT_DAYS}::integer)`.execute(tx);
      return assistantStatistics(
        rows.map((row) => ({
          recent: row.recent,
          status: row.status,
          usage: row.usage,
          mode: row.mode,
          failureReason: row.failure_reason,
          requestCount: row.request_count,
          processedCount: row.processed_count,
          processingSeconds: row.processing_seconds,
          waitedCount: row.waited_count,
          waitingSeconds: row.waiting_seconds,
        })),
      );
    });
  }

  /**
   * Chiffres de l'avis d'orientation et des guides (AO54 à AO56, ADR-0034) : la base
   * ne livre que des agrégats (admin_orientation_statistics, migration 0068), sur la
   * même période récente que les demandes.
   */
  orientationStatistics(adminId: string): Promise<OrientationStatisticsDto> {
    return this.database.asAdmin(adminId, async (tx) => {
      const { rows } = await sql<{ aggregates: OrientationAggregates }>`
        SELECT admin_orientation_statistics(${ASSISTANT_STATISTICS_RECENT_DAYS}::integer) AS aggregates`.execute(tx);
      return orientationStatistics(rows[0]!.aggregates);
    });
  }
}
