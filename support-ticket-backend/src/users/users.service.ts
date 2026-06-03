import {
  ConflictException,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import { AdminCreateUserDto } from './dto/admin-create-user.dto';
import { User, Role } from '../generated/prisma/client';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Creates a new user after hashing the password.
   * Throws ConflictException if the email is already registered.
   */
  async create(dto: CreateUserDto): Promise<Omit<User, 'password'>> {
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (existing) {
      throw new ConflictException('A user with this email already exists');
    }

    const saltRounds = 10;
    const hashedPassword = await bcrypt.hash(dto.password, saltRounds);

    try {
      const user = await this.prisma.user.create({
        data: {
          email: dto.email,
          password: hashedPassword,
        },
      });

      // Strip the password before returning
      const { password: _pw, ...safeUser } = user;
      return safeUser;
    } catch {
      throw new InternalServerErrorException('Failed to create user');
    }
  }

  /**
   * Admin: Create a new user with specific role.
   */
  async adminCreate(dto: AdminCreateUserDto): Promise<Omit<User, 'password'>> {
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (existing) {
      throw new ConflictException('A user with this email already exists');
    }

    const saltRounds = 10;
    const hashedPassword = await bcrypt.hash(dto.password, saltRounds);

    try {
      const user = await this.prisma.user.create({
        data: {
          email: dto.email,
          password: hashedPassword,
          name: dto.name,
          role: dto.role,
        },
      });

      const { password: _pw, ...safeUser } = user;
      return safeUser;
    } catch {
      throw new InternalServerErrorException('Failed to create user');
    }
  }

  /**
   * Admin: Fetch all users.
   */
  async findAll(): Promise<Omit<User, 'password'>[]> {
    const users = await this.prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
    });
    return users.map(user => {
      const { password: _pw, ...safeUser } = user;
      return safeUser;
    });
  }

  /**
   * Admin: Delete a user by ID.
   */
  async deleteUser(id: string): Promise<{ message: string }> {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new ConflictException('User not found');
    }

    // Since we have ON DELETE CASCADE on tickets and messages implicitly or explicitly,
    // deleting the user will remove their messages and tickets.
    // Ensure you also delete tickets created by this user manually if prisma doesn't cascade
    // Wait, the schema.prisma has @relation("UserTickets") without cascade, but prisma
    // usually handles it or throws error. Let's just do a transaction if needed,
    // or let Prisma handle it if we have cascade. We didn't add cascade to User->Ticket.
    // Let's just delete the user, and if it fails due to foreign keys, we'll delete tickets first.
    
    // Deleting related records first to prevent foreign key constraint violations
    await this.prisma.message.deleteMany({ where: { senderId: id } });
    await this.prisma.ticket.deleteMany({ where: { userId: id } });
    
    await this.prisma.user.delete({ where: { id } });
    return { message: 'User deleted successfully' };
  }

  /**
   * Finds a user by email — returns the full record including password
   * (used internally by AuthService for credential validation).
   */
  async findByEmail(email: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { email } });
  }

  /**
   * Finds a user by ID — returns a safe record without the password.
   */
  async findById(id: string): Promise<Omit<User, 'password'> | null> {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) return null;
    const { password: _pw, ...safeUser } = user;
    return safeUser;
  }

  /**
   * Updates the FCM token for a specific user.
   */
  async updateFcmToken(userId: string, fcmToken: string): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: { fcmToken },
    });
  }

  /**
   * Fetch the user profile and ticket stats.
   */
  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new InternalServerErrorException('User not found');
    }

    const whereClause = user.role === 'ADMIN' ? {} : { userId: user.id };

    const totalTickets = await this.prisma.ticket.count({ where: whereClause });
    const openTickets = await this.prisma.ticket.count({
      where: { ...whereClause, status: 'OPEN' },
    });
    const closedTickets = await this.prisma.ticket.count({
      where: { ...whereClause, status: 'CLOSED' },
    });

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      stats: {
        totalTickets,
        openTickets,
        closedTickets,
      },
    };
  }
}
