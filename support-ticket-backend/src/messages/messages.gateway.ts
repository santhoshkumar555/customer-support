import { Logger } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  WsException,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { MessagesService } from './messages.service';
import { SendMessageDto } from './dto/send-message.dto';
import { PrismaService } from '../prisma/prisma.service';
import { FirebaseService } from '../firebase/firebase.service';

/**
 * WebSocket gateway for real-time ticket messaging.
 *
 * Namespace : /messages
 * CORS      : all origins (tighten in production via env var)
 *
 * Rooms     : clients join rooms keyed by ticketId.
 *             e.g.  socket.join("ticket-a3f2...")
 *
 * Events (client → server):
 *   joinTicketRoom  { ticketId: string }
 *   sendMessage     { ticketId, content, senderId }
 *
 * Events (server → client room):
 *   newMessage      <persisted Message with sender>
 *   error           <{ message: string }>
 */
@WebSocketGateway({
  namespace: '/messages',
  cors: { 
    origin: '*', 
    methods: ['GET', 'POST', 'OPTIONS'],
    credentials: true
  },
  transports: ['websocket', 'polling']
})
export class MessagesGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(MessagesGateway.name);
  private readonly connectedUsers = new Map<string, string>(); // socketId -> userId

  constructor(
    private readonly messagesService: MessagesService,
    private readonly prisma: PrismaService,
    private readonly firebaseService: FirebaseService,
  ) {}

  // ─── Lifecycle Hooks ──────────────────────────────────────────────────────

  afterInit(server: Server): void {
    this.logger.log(`WebSocket gateway initialised — namespace: /messages`);
  }

  handleConnection(client: Socket): void {
    const authHeader = client.handshake.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      try {
        const token = authHeader.split(' ')[1];
        const payloadBase64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
        const decoded = JSON.parse(Buffer.from(payloadBase64, 'base64').toString('utf-8'));
        if (decoded && decoded.sub) {
          this.connectedUsers.set(client.id, decoded.sub);
        }
      } catch (e) {
        // Silently ignore invalid tokens during handshake
      }
    }
    this.logger.log(`Client connected    → id: ${client.id}, userId: ${this.connectedUsers.get(client.id) || 'anonymous'}`);
  }

  handleDisconnect(client: Socket): void {
    this.connectedUsers.delete(client.id);
    this.logger.log(`Client disconnected → id: ${client.id}`);
  }

  // ─── Event: joinTicketRoom ────────────────────────────────────────────────

  /**
   * Subscribes the calling socket to the room for the given ticketId.
   * The room name format is:  ticket-<ticketId>
   *
   * Client emits:
   *   socket.emit('joinTicketRoom', { ticketId: 'uuid...' })
   */
  @SubscribeMessage('joinTicketRoom')
  async handleJoinRoom(
    @MessageBody() payload: { ticketId: string },
    @ConnectedSocket() client: Socket,
  ): Promise<void> {
    const { ticketId } = payload ?? {};

    if (!ticketId || typeof ticketId !== 'string') {
      client.emit('error', { message: 'ticketId is required to join a room' });
      return;
    }

    const roomName = this.roomName(ticketId);
    await client.join(roomName);
    this.logger.log(`Socket ${client.id} joined room "${roomName}"`);

    // Acknowledge the join
    client.emit('joinedRoom', { room: roomName });
  }

  // ─── Event: sendMessage ───────────────────────────────────────────────────

  /**
   * Validates the payload, persists the message via MessagesService,
   * and broadcasts the saved message to everyone in the ticket room.
   *
   * Client emits:
   *   socket.emit('sendMessage', { ticketId, content, senderId })
   *
   * Room receives:
   *   socket.on('newMessage', savedMessage)
   */
  @SubscribeMessage('sendMessage')
  async handleSendMessage(
    @MessageBody() payload: SendMessageDto,
    @ConnectedSocket() client: Socket,
  ): Promise<void> {
    // ── Extract User ID from Auth Header ───────────────────────────────────
    const authHeader = client.handshake.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      try {
        const token = authHeader.split(' ')[1];
        const payloadBase64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
        const decoded = JSON.parse(Buffer.from(payloadBase64, 'base64').toString('utf-8'));
        if (decoded && decoded.sub) {
          payload.senderId = decoded.sub; // Inject securely from token
        }
      } catch (e) {
        this.logger.error('Failed to parse WebSocket token', e);
      }
    }

    // ── Manual DTO validation (class-validator) ────────────────────────────
    // Gateways don't use HTTP pipes, so we validate manually here.
    const dto = plainToInstance(SendMessageDto, payload);
    const errors = await validate(dto);

    if (errors.length > 0) {
      const messages = errors.flatMap((e) =>
        Object.values(e.constraints ?? {}),
      );
      client.emit('error', { message: messages.join('; ') });
      return;
    }

    // ── Persist to DB ──────────────────────────────────────────────────────
    try {
      const savedMessage = await this.messagesService.create(dto);

      const broadcastPayload = {
        ...savedMessage,
        senderRole: savedMessage.sender.role.toLowerCase(), // e.g. 'admin' or 'user'
        senderId: savedMessage.senderId,
        status: savedMessage.status || 'SENT',
      };

      // ── Broadcast to the ticket room ───────────────────────────────────
      const roomName = this.roomName(dto.ticketId);
      this.server.to(roomName).emit('newMessage', broadcastPayload);

      this.logger.log(
        `Message saved (id: ${savedMessage.id}) → broadcast to room "${roomName}"`,
      );

      // ── FCM Fallback for Offline Users ─────────────────────────────────
      if (broadcastPayload.senderRole === 'admin') {
        const ticket = await this.prisma.ticket.findUnique({
          where: { id: dto.ticketId },
          include: { user: true },
        });

        if (ticket && ticket.user) {
          const customerUserId = ticket.userId;
          const isConnected = this.isUserConnected(customerUserId);
          
          console.log(`User connected status: ${isConnected}`);
          if (!isConnected && ticket.user.fcmToken) {
            console.log(`Attempting to send FCM to token: ${ticket.user.fcmToken}`);
            await this.firebaseService.sendPushNotification(
              ticket.user.fcmToken,
              'Support Ticket Update',
              savedMessage.content,
              { ticketId: dto.ticketId.toString() }
            );
            console.log('FCM Send Success!');
          } else {
            console.log('Skipped FCM. User is connected or missing token.');
          }
        }
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Failed to send message';
      this.logger.error(`sendMessage error: ${message}`);
      client.emit('error', { message });
    }
  }

  // ─── Event: message_delivered ─────────────────────────────────────────────

  @SubscribeMessage('message_delivered')
  async handleMessageDelivered(
    @MessageBody() payload: { messageId: string },
    @ConnectedSocket() client: Socket,
  ): Promise<void> {
    const { messageId } = payload;
    if (!messageId) return;

    try {
      const message = await this.prisma.message.findUnique({ where: { id: messageId } });
      if (message && message.status === 'SENT') {
        const updated = await this.prisma.message.update({
          where: { id: messageId },
          data: { status: 'DELIVERED' },
        });

        const roomName = this.roomName(updated.ticketId);
        this.server.to(roomName).emit('message_status_updated', {
          messageId: updated.id,
          status: 'DELIVERED',
        });
      }
    } catch (err) {
      this.logger.error(`Failed to update message delivery status: ${err}`);
    }
  }

  // ─── Event: mark_ticket_read ──────────────────────────────────────────────

  @SubscribeMessage('mark_ticket_read')
  async handleMarkTicketRead(
    @MessageBody() payload: { ticketId: string; userId: string },
    @ConnectedSocket() client: Socket,
  ): Promise<void> {
    const { ticketId, userId } = payload;
    if (!ticketId || !userId) return;

    try {
      await this.prisma.message.updateMany({
        where: {
          ticketId,
          senderId: { not: userId },
          status: { not: 'READ' },
        },
        data: { status: 'READ' },
      });

      const roomName = this.roomName(ticketId);
      this.server.to(roomName).emit('ticket_messages_read', {
        ticketId,
        readByUserId: userId,
      });
    } catch (err) {
      this.logger.error(`Failed to mark ticket messages as read: ${err}`);
    }
  }

  // ─── Helpers ──────────────────────────────────────────────────────────────

  private roomName(ticketId: string): string {
    return `ticket-${ticketId}`;
  }

  broadcastTicketStatus(ticketId: string, status: string): void {
    const roomName = this.roomName(ticketId);
    this.server.to(roomName).emit('ticket_status_changed', { ticketId, status });
    this.logger.log(`Ticket status broadcasted to room "${roomName}": ${status}`);
  }

  isUserConnected(userId: string): boolean {
    return Array.from(this.connectedUsers.values()).includes(userId);
  }
}
