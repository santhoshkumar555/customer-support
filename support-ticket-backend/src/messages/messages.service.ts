import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Message } from '../generated/prisma/client';
import { SendMessageDto } from './dto/send-message.dto';

@Injectable()
export class MessagesService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Persists a new message to the database.
   * Validates that the referenced ticket exists first.
   * Returns the saved message with the sender's public info included.
   */
  async create(dto: SendMessageDto): Promise<
    Message & {
      sender: { id: string; email: string; role: string };
    }
  > {
    // Guard: ensure the ticket exists before attaching a message
    const ticket = await this.prisma.ticket.findUnique({
      where: { id: dto.ticketId },
      select: { id: true },
    });

    if (!ticket) {
      throw new NotFoundException(`Ticket "${dto.ticketId}" not found`);
    }

    return this.prisma.message.create({
      data: {
        content: dto.content ?? '',
        imageUrl: dto.imageUrl,
        ticketId: dto.ticketId,
        senderId: dto.senderId,
      },
      include: {
        sender: {
          select: { id: true, email: true, role: true },
        },
      },
    });
  }

  /**
   * Returns all messages for a given ticket, ordered chronologically.
   */
  async findByTicket(ticketId: string): Promise<Message[]> {
    return this.prisma.message.findMany({
      where: { ticketId },
      orderBy: { createdAt: 'asc' },
      include: {
        sender: {
          select: { id: true, email: true, role: true },
        },
      },
    });
  }
}
