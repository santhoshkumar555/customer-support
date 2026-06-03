import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTicketDto } from './dto/create-ticket.dto';
import { UpdateTicketStatusDto } from './dto/update-ticket-status.dto';
import { Ticket } from '../generated/prisma/client';
import { MessagesGateway } from '../messages/messages.gateway';

@Injectable()
export class TicketsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly messagesGateway: MessagesGateway,
  ) {}

  // ─── User: Create Ticket ───────────────────────────────────────────────────

  async create(dto: CreateTicketDto, userId: string) {
    const newTicket = await this.prisma.ticket.create({
      data: {
        title: dto.title,
        description: dto.description,
        priority: dto.priority,
        userId,
      },
      include: {
        user: {
          select: { id: true, email: true, role: true },
        },
      },
    });

    // Broadcast the new ticket to the admin dashboard
    this.messagesGateway.server.emit('newTicket', newTicket);

    return newTicket;
  }

  // ─── User: View Own Tickets ────────────────────────────────────────────────

  async findMyTickets(userId: string): Promise<Ticket[]> {
    return this.prisma.ticket.findMany({
      where: { userId },
      orderBy: [
        { status: 'desc' },
        { updatedAt: 'desc' },
      ],
      include: {
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });
  }

  // ─── Admin: View All Tickets ───────────────────────────────────────────────

  async findAll(adminUserId: string): Promise<(Ticket & { unreadCount: number })[]> {
    const tickets = await this.prisma.ticket.findMany({
      orderBy: [
        { status: 'desc' },
        { updatedAt: 'desc' },
      ],
      include: {
        user: {
          select: { id: true, email: true, role: true },
        },
        _count: {
          select: {
            messages: {
              where: {
                senderId: { not: adminUserId },
                status: { not: 'READ' },
              },
            },
          },
        },
      },
    });

    return tickets.map(ticket => {
      const { _count, ...rest } = ticket as any;
      return {
        ...rest,
        unreadCount: _count?.messages || 0,
      };
    });
  }

  // ─── Admin: View One Ticket With Messages ─────────────────────────────────

  async findOneWithMessages(id: string) {
    const ticket = await this.prisma.ticket.findUnique({
      where: { id },
      include: {
        user: {
          select: { id: true, email: true, role: true },
        },
        messages: {
          orderBy: { createdAt: 'asc' },
          include: {
            sender: {
              select: { id: true, email: true, role: true },
            },
          },
        },
      },
    });

    if (!ticket) {
      throw new NotFoundException(`Ticket with ID "${id}" not found`);
    }

    // Map the historical messages to explicitly include senderRole for mobile apps
    return {
      ...ticket,
      messages: ticket.messages.map((msg) => ({
        ...msg,
        senderRole: msg.sender.role.toLowerCase(),
      })),
    };
  }

  // ─── Admin: Update Ticket Status ──────────────────────────────────────────

  async updateStatus(
    id: string,
    dto: UpdateTicketStatusDto,
  ): Promise<Ticket> {
    await this.assertTicketExists(id);

    const updateData: any = {};
    if (dto.status) updateData.status = dto.status;
    if (dto.priority) updateData.priority = dto.priority;

    const updatedTicket = await this.prisma.ticket.update({
      where: { id },
      data: updateData,
    });

    // Broadcast globally so the main dashboard roster updates instantly
    this.messagesGateway.server.emit('ticketUpdated', updatedTicket);
    // Broadcast to the specific ticket room so mobile chat/detail views catch it
    this.messagesGateway.server.to(`ticket-${id}`).emit('ticketUpdated', updatedTicket);

    return updatedTicket;
  }

  // ─── Admin: Delete Ticket ─────────────────────────────────────────────────

  async deleteTicket(id: string): Promise<{ message: string }> {
    await this.assertTicketExists(id);
    
    await this.prisma.ticket.delete({
      where: { id },
    });

    return { message: 'Ticket successfully deleted' };
  }

  // ─── Dashboard: Stats ─────────────────────────────────────────────────────

  async getStats(): Promise<{
    totalUsers: number;
    totalTickets: number;
    openTickets: number;
    closedTickets: number;
  }> {
    const [totalUsers, totalTickets, openTickets, closedTickets] =
      await Promise.all([
        this.prisma.user.count({ where: { role: 'USER' } }),
        this.prisma.ticket.count(),
        this.prisma.ticket.count({ where: { status: 'OPEN' } }),
        this.prisma.ticket.count({ where: { status: 'CLOSED' } }),
      ]);

    return { totalUsers, totalTickets, openTickets, closedTickets };
  }

  // ─── Internal Helpers ─────────────────────────────────────────────────────

  private async assertTicketExists(id: string): Promise<void> {
    const ticket = await this.prisma.ticket.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!ticket) {
      throw new NotFoundException(`Ticket with ID "${id}" not found`);
    }
  }
}
