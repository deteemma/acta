import { Controller, Get } from '@nestjs/common';
import type { AdmissionDto } from '@app/shared';
import { AllowPending, CurrentAdmission } from '../auth/authenticated-user.js';

/**
 * Admission de la personne connectée (ADR-0026, CE6) : le web et le mobile y
 * lisent, au démarrage, s'ils affichent ACTA ou la page d'attente. Seule route
 * ouverte à la personne en attente.
 */
@Controller('admission')
export class AdmissionController {
  @Get()
  @AllowPending()
  admission(@CurrentAdmission() admission: AdmissionDto): AdmissionDto {
    return admission;
  }
}
