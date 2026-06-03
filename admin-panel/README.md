# 💻 Customer Support Admin Console (Next.js)

This is the front-end web application for the Customer Support Ticketing System, built with **Next.js**, **React**, and **Tailwind CSS**. It provides a sleek, real-time interface for support agents to manage tickets, chat with customers, and update ticket priorities.

## ✨ Key Features
- **Real-Time WebSockets**: Instant chat synchronization and live status updates using `socket.io-client`.
- **Glassmorphic UI**: Beautiful, modern dashboard aesthetic with fluid flexbox layouts and dynamic visual feedback.
- **Media Uploads**: Seamless integration with the NestJS backend for uploading support images to Cloudinary.
- **Responsive Layout**: Engineered to look perfect on both mobile devices and ultra-wide desktop monitors.

## 🚀 Getting Started

### Prerequisites
- Node.js (v16+)
- npm or yarn

### Installation
```bash
# Navigate to the admin-panel directory
cd admin-panel

# Install dependencies
npm install
```

### Running the Development Server
```bash
npm run dev
# The application will be available at http://localhost:3000 (or the next available port)
```

## 🏗️ Architecture
- **`/src/app/`**: Contains the Next.js App Router pages (e.g., `/dashboard/ticket/[id]`).
- **`/src/components/`**: Reusable UI components.
- **State Management**: Built-in React Hooks (`useState`, `useEffect`, `useRef`) synchronized with WebSockets.
