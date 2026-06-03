import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { UsersModule } from './users/users.module';
import { AuthModule } from './auth/auth.module';
import { TicketsModule } from './tickets/tickets.module';
import { MessagesModule } from './messages/messages.module';
import { FirebaseModule } from './firebase/firebase.module';
import { UploadModule } from './upload/upload.module';

@Module({
  imports: [PrismaModule, UsersModule, AuthModule, TicketsModule, MessagesModule, FirebaseModule, UploadModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
