import 'user.dart';

class Message {
  final String id;
  final String content;
  final String ticketId;
  final String senderId;
  final DateTime createdAt;
  final User? sender;
  final String? senderRole;
  final String? imageUrl;
  String status;

  Message({
    required this.id,
    required this.content,
    required this.ticketId,
    required this.senderId,
    required this.createdAt,
    this.sender,
    this.senderRole,
    this.imageUrl,
    this.status = 'SENT',
  });

  factory Message.fromJson(Map<String, dynamic> json) {
    return Message(
      id: json['id'] as String,
      content: json['content'] as String,
      ticketId: json['ticketId'] as String,
      senderId: json['senderId'] as String,
      createdAt: DateTime.parse(json['createdAt'] as String).toLocal(),
      sender: json['sender'] != null ? User.fromJson(json['sender']) : null,
      senderRole: json['senderRole'] ?? json['user']?['role'] ?? 'user',
      imageUrl: json['imageUrl'] as String?,
      status: json['status'] ?? 'SENT',
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'content': content,
      'ticketId': ticketId,
      'senderId': senderId,
      'createdAt': createdAt.toIso8601String(),
      'sender': sender?.toJson(),
      'imageUrl': imageUrl,
      'status': status,
    };
  }
}
