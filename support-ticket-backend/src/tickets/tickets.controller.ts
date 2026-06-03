import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Delete,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { JwtPayload } from '../auth/strategies/jwt.strategy';
import { TicketsService } from './tickets.service';
import { CreateTicketDto } from './dto/create-ticket.dto';
import { UpdateTicketStatusDto } from './dto/update-ticket-status.dto';

@Controller('tickets')
@UseGuards(JwtAuthGuard)  // All routes in this controller require a valid JWT
export class TicketsController {
  constructor(private readonly ticketsService: TicketsService) {}

  // ─── User Endpoints ───────────────────────────────────────────────────────

  /**
   * POST /tickets
   * Creates a new support ticket for the authenticated user.
   */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(
    @Body() dto: CreateTicketDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.ticketsService.create(dto, user.sub);
  }

  /**
   * GET /tickets/my-tickets
   * Returns only the tickets belonging to the authenticated user.
   *
   * IMPORTANT: This route must be declared BEFORE `:id` to avoid being
   * matched as an ID lookup.
   */
  @Get('my-tickets')
  getMyTickets(@CurrentUser() user: JwtPayload) {
    return this.ticketsService.findMyTickets(user.sub);
  }

  // ─── Admin Endpoints ──────────────────────────────────────────────────────

  /**
   * GET /tickets/stats
   * Returns a dashboard summary: total users, total tickets, open, closed.
   * Admin only.
   */
  @Get('stats')
  @UseGuards(RolesGuard)
  @Roles('ADMIN')
  getStats() {
    return this.ticketsService.getStats();
  }

  /**
   * GET /tickets
   * Returns all tickets with their owner info. Admin only.
   */
  @Get()
  @UseGuards(RolesGuard)
  @Roles('ADMIN')
  findAll(@CurrentUser() user: JwtPayload) {
    return this.ticketsService.findAll(user.sub);
  }

  /**
   * GET /tickets/:id
   * Returns a specific ticket with all its messages. Admin only.
   */
  @Get(':id')
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'USER')
  findOne(@Param('id') id: string) {
    return this.ticketsService.findOneWithMessages(id);
  }

  /**
   * PATCH /tickets/:id/status
   * Updates the status of a ticket to OPEN or CLOSED. Admin only.
   */
  @Patch(':id/status')
  @UseGuards(RolesGuard)
  @Roles('ADMIN')
  updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateTicketStatusDto,
  ) {
    return this.ticketsService.updateStatus(id, dto);
  }

  /**
   * DELETE /tickets/:id
   * Deletes a ticket and its cascading messages. Admin only.
   */
  @Delete(':id')
  @UseGuards(RolesGuard)
  @Roles('ADMIN')
  deleteTicket(@Param('id') id: string) {
    return this.ticketsService.deleteTicket(id);
  }
}
