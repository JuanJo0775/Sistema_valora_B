import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import { DEFAULT_QUEUE_LIMIT, type QueueReason } from '../application/moderation-queue';

const QUEUE_REASONS: QueueReason[] = [
  'apelacion',
  'desviacion',
  'sin_referencia',
  'rafaga',
  'marcado',
];

// Parámetros de GET /v1/moderation/queue (grill de la #32, pregunta 6).
export class QueueQueryDto {
  // verificacion_comercio sigue en el contrato sin uso; discrepancia_oficial se retiró (enmienda de
  // ADR-024 del 28-nov-2026).
  @IsOptional()
  @IsIn(QUEUE_REASONS, {
    message: 'debe ser apelacion, desviacion, sin_referencia, rafaga o marcado',
  })
  reason?: QueueReason;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'debe estar entre 1 y 50' })
  @Min(1, { message: 'debe estar entre 1 y 50' })
  @Max(50, { message: 'debe estar entre 1 y 50' })
  limit = DEFAULT_QUEUE_LIMIT;
}
