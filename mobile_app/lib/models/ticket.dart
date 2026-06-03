import 'user.dart';
import 'message.dart';

class Ticket {
  final String id;
  final String title;
  final String description;
  String status;
  String priority;
  final DateTime createdAt;
  final User? user;
  final List<Message>? messages;
  String? latestMessageText;
  DateTime? latestMessageTime;
  bool hasUnseenMessages;

  Ticket({
    required this.id,
    required this.title,
    required this.description,
    required this.status,
    this.priority = 'LOW',
    required this.createdAt,
    this.user,
    this.messages,
    this.latestMessageText,
    this.latestMessageTime,
    this.hasUnseenMessages = false,
  });

  factory Ticket.fromJson(Map<String, dynamic> json) {
    return Ticket(
      id: json['id'] as String,
      title: json['title'] as String,
      description: json['description'] as String,
      status: json['status'] as String,
      priority: json['priority'] as String? ?? 'LOW',
      createdAt: DateTime.parse(json['createdAt'] as String),
      user: json['user'] != null ? User.fromJson(json['user']) : null,
      messages: json['messages'] != null
          ? (json['messages'] as List).map((i) => Message.fromJson(i)).toList()
          : null,
      latestMessageText: (json['messages'] != null && (json['messages'] as List).isNotEmpty)
          ? json['messages'][0]['content'] as String
          : json['description'] as String,
      latestMessageTime: (json['messages'] != null && (json['messages'] as List).isNotEmpty)
          ? DateTime.parse(json['messages'][0]['createdAt'] as String).toLocal()
          : DateTime.parse(json['createdAt'] as String).toLocal(),
      hasUnseenMessages: json['hasUnseenMessages'] as bool? ?? false,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'title': title,
      'description': description,
      'status': status,
      'priority': priority,
      'createdAt': createdAt.toIso8601String(),
      'user': user?.toJson(),
      'messages': messages?.map((m) => m.toJson()).toList(),
    };
  }
}
