# 📱 Customer Support Mobile App (Flutter)

This is the cross-platform mobile application for the Customer Support Ticketing System, built entirely in **Flutter** and **Dart**. It provides a native, robust experience for customers to submit support tickets, attach images, and chat with agents in real-time.

## ✨ Key Features
- **Cross-Platform**: Compiles natively to iOS and Android from a single codebase.
- **Real-Time Sockets**: Powered by `socket_io_client` for instantaneous chat message delivery.
- **Native Image Picker**: Deep integration with device galleries to seamlessly attach and upload images.
- **Secure Authentication**: Stateless JWT token management via `flutter_secure_storage`.

## 🚀 Getting Started

### Prerequisites
- Flutter SDK (v3.0+)
- Dart
- Android Studio / Xcode (for device emulation)

### Installation
```bash
# Navigate to the mobile_app directory
cd mobile_app

# Fetch dependencies
flutter pub get
```

### Running the App
```bash
# Start the app on your connected device or emulator
flutter run
```

## 🏗️ Architecture
- **`/lib/screens/`**: Contains the main UI views (e.g., `ticket_list_screen.dart`, `chat_screen.dart`).
- **`/lib/models/`**: Dart data classes (e.g., `Message`, `Ticket`) for type-safe JSON serialization.
- **`/lib/services/`**: Network abstraction layers handling HTTP requests and Socket integrations.
