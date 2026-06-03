<div align="center">
  <h1>🚀 Real-Time Customer Support System</h1>
  <p>A full-stack, cross-platform ticketing system with real-time WebSocket synchronization.</p>

  ![NestJS](https://img.shields.io/badge/nestjs-E0234E?style=for-the-badge&logo=nestjs&logoColor=white)
  ![Next.js](https://img.shields.io/badge/next.js-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)
  ![Flutter](https://img.shields.io/badge/flutter-02569B?style=for-the-badge&logo=flutter&logoColor=white)
  ![PostgreSQL](https://img.shields.io/badge/postgresql-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
  ![Cloudinary](https://img.shields.io/badge/cloudinary-3448C5?style=for-the-badge&logo=cloudinary&logoColor=white)
</div>

## 📖 Description
This robust Customer Support System empowers businesses to manage support tickets efficiently and seamlessly across multiple devices. It features real-time, bi-directional chat communication powered by WebSockets, allowing instant updates between the backend, the Next.js web admin console, and the cross-platform Flutter mobile application.

## 🏗️ Architecture & Tech Stack

| Component | Technology Stack |
| --- | --- |
| **Backend** | NestJS, PostgreSQL, Prisma ORM, Socket.io, JWT Authentication |
| **Web Admin Panel** | Next.js, React, Tailwind CSS, Axios |
| **Mobile App** | Flutter, Dart, Dio |
| **Cloud Integrations**| Cloudinary (Media Uploads) |

## ✨ Key Features
- **Real-Time Multi-Device Chat**: Lightning-fast message delivery and ticket status synchronization via Socket.io.
- **JWT Stateless Authentication**: Secure API endpoints and socket connections protected by robust JWT strategies.
- **Dynamic UI Locking**: Cross-platform interfaces that automatically lock interactions when a ticket is closed.
- **Cloudinary Media Uploading**: Seamless image uploading directly within the chat interface, integrated securely via the backend.
- **Beautiful Modern Design**: Premium glassmorphism, responsive limits, and dynamic micro-interactions inside the admin dashboard.

## 🛠️ Prerequisites
Before getting started, ensure you have the following installed on your local development environment:
- **Node.js** (v16 or higher)
- **PostgreSQL** (v13 or higher)
- **Flutter SDK** (v3.0 or higher) & **Dart**
- A **Cloudinary** Account (for media uploads)

## 🔐 Environment Variables Reference

To run the backend, create a `.env` file in the `support-ticket-backend` directory and add the following variables. **Never commit your actual secret keys!**

```env
# PostgreSQL Database Connection String
DATABASE_URL="postgresql://USER:PASSWORD@HOST:PORT/DATABASE?schema=public"

# JWT Authentication
JWT_SECRET="your_super_secret_jwt_key_here"

# Cloudinary Integration (for Image Uploads)
CLOUDINARY_CLOUD_NAME="your_cloud_name"
CLOUDINARY_API_KEY="your_api_key"
CLOUDINARY_API_SECRET="your_api_secret"
```

## 🚀 Installation & Run Guide

Follow these step-by-step instructions to get the entire ecosystem running locally.

### 1. Backend (NestJS API)
```bash
cd support-ticket-backend
# Install dependencies
npm install

# Push the Prisma schema to your PostgreSQL database
npx prisma db push

# Start the NestJS development server
npm run start:dev
```

### 2. Web App (Next.js Admin Console)
```bash
cd admin-panel
# Install dependencies
npm install

# Start the Next.js development server
npm run dev
```

### 3. Mobile App (Flutter Client)
```bash
cd mobile_app
# Install dependencies
flutter pub get

# Run the app on an emulator or connected device
flutter run
```

## 📂 Project Structure

```text
customer-support/
├── admin-panel/             # Next.js web application (Admin Console)
│   ├── src/app/             # App router pages and layouts
│   └── tailwind.config.ts   # Tailwind CSS configuration
├── mobile_app/              # Flutter cross-platform mobile application
│   ├── lib/                 # Dart source code (screens, widgets, providers)
│   └── pubspec.yaml         # Flutter dependencies
├── support-ticket-backend/  # NestJS backend API & WebSocket server
│   ├── prisma/              # Prisma schema and migrations
│   └── src/                 # Controllers, Services, and Gateways
└── README.md                # This file
```

---
<div align="center">
  <i>Engineered for reliability, speed, and cross-platform synergy.</i>
</div>
