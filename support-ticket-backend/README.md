# ⚙️ Customer Support Backend (NestJS)

This is the central nervous system of the Customer Support ecosystem. Built with **NestJS** and **TypeScript**, this API acts as a secure, high-performance bridge between the PostgreSQL database, the real-time WebSocket layer, and Cloudinary media storage.

## ✨ Key Features
- **Robust Architecture**: Modular NestJS architecture separating Controllers, Services, and Gateways.
- **Prisma ORM**: Strongly typed PostgreSQL database interactions and automated schema migrations.
- **WebSocket Gateway**: Real-time event broadcasting using `@nestjs/platform-socket.io`.
- **JWT Protection**: Stateless authentication strategies guarded by Passport.js.
- **Cloudinary Integration**: Direct, secure stream-piping for instant media uploads via `multer`.

## 🚀 Getting Started

### Prerequisites
- Node.js (v16+)
- PostgreSQL (v13+)
- Cloudinary Account (for media uploads)

### Installation
```bash
# Navigate to the backend directory
cd support-ticket-backend

# Install dependencies
npm install
```

### Environment Setup
Create a `.env` file in this directory with the following variables:
```env
DATABASE_URL="postgresql://USER:PASSWORD@HOST:PORT/DATABASE?schema=public"
JWT_SECRET="your_secret_key"
CLOUDINARY_CLOUD_NAME="your_cloud_name"
CLOUDINARY_API_KEY="your_api_key"
CLOUDINARY_API_SECRET="your_api_secret"
```

### Database Initialization
```bash
# Sync the Prisma schema with your PostgreSQL database
npx prisma db push

# (Optional) Generate the Prisma Client locally if needed
npx prisma generate
```

### Running the Server
```bash
# Start the NestJS application in watch mode
npm run start:dev
# The API will be available at http://localhost:3001
```

## 🏗️ Architecture
- **`/src/auth/`**: JWT strategies, guards, and authentication controllers.
- **`/src/tickets/`**: CRUD operations for managing customer tickets.
- **`/src/messages/`**: Real-time Socket.io Gateway and message history APIs.
- **`/src/upload/`**: Secure endpoints for handling multi-part form data and Cloudinary streaming.
