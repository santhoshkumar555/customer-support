import { IsEnum, IsOptional } from 'class-validator';
import { Priority } from '../../generated/prisma/client';

export enum TicketStatus {
  OPEN = 'OPEN',
  CLOSED = 'CLOSED',
}

export class UpdateTicketStatusDto {
  @IsOptional()
  @IsEnum(TicketStatus, {
    message: 'Status must be either OPEN or CLOSED',
  })
  status?: TicketStatus;

  @IsOptional()
  @IsEnum(['LOW', 'MEDIUM', 'HIGH', 'URGENT'])
  priority?: Priority;
}
