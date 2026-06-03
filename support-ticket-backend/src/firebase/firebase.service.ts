import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import * as admin from 'firebase-admin';
import * as path from 'path';

@Injectable()
export class FirebaseService implements OnModuleInit {
  private readonly logger = new Logger(FirebaseService.name);

  onModuleInit() {
    try {
      const serviceAccountPath = path.resolve(process.cwd(), 'firebase-service-account.json');
      admin.initializeApp({
        credential: admin.credential.cert(require(serviceAccountPath)),
      });
      this.logger.log('Firebase Admin SDK initialized successfully.');
    } catch (error: any) {
      this.logger.error('Failed to initialize Firebase Admin SDK', error?.message);
    }
  }

  async sendPushNotification(token: string, title: string, body: string, data?: { [key: string]: string }): Promise<void> {
    try {
      await admin.messaging().send({
        token,
        notification: {
          title,
          body,
        },
        data,
      });
      this.logger.log(`Push notification sent to token: ${token}`);
    } catch (error: any) {
      this.logger.error(`Failed to send push notification to token: ${token}`, error?.message);
    }
  }
}
