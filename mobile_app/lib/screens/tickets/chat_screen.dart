import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:intl/intl.dart';
import 'package:socket_io_client/socket_io_client.dart' as io;
import 'package:dio/dio.dart';
import 'package:image_picker/image_picker.dart';
import '../../models/message.dart';
import '../../models/ticket.dart';
import '../../services/api_service.dart';

class ChatScreen extends StatefulWidget {
  final String ticketId;

  const ChatScreen({super.key, required this.ticketId});

  @override
  State<ChatScreen> createState() => _ChatScreenState();
}

class _ChatScreenState extends State<ChatScreen> {
  late io.Socket _socket;
  final TextEditingController _messageController = TextEditingController();
  final ScrollController _scrollController = ScrollController();

  Ticket? _ticket;
  List<Message> _messages = [];
  bool _isLoading = true;
  String? _currentUserId;

  @override
  void initState() {
    super.initState();
    _fetchChatHistory();
    _initWebSocket();
  }

  // 1. Fetch historical data via typical HTTP rest endpoints
  Future<void> _fetchChatHistory() async {
    try {
      final response = await ApiService().dio.get(
        '/tickets/${widget.ticketId}',
      );
      if (response.statusCode == 200) {
        setState(() {
          _ticket = Ticket.fromJson(response.data);
          _messages = _ticket?.messages ?? [];
          _isLoading = false;
        });
        _scrollToBottom();
      }
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text('Failed loading history: $e')));
      setState(() => _isLoading = false);
    }
  }

  // 2. Establish persistent, room-isolated Socket connections
  Future<void> _initWebSocket() async {
    const storage = FlutterSecureStorage();
    final token = await storage.read(key: 'jwt_token');

    if (token != null) {
      try {
        final payloadBase64 = token.split('.')[1];
        final normalized = base64Url.normalize(payloadBase64);
        final decoded = json.decode(utf8.decode(base64Url.decode(normalized)));
        _currentUserId = decoded['sub'];
      } catch (e) {
        print('Error decoding token: $e');
      }
    }

    // ApiService.baseUrl automatically routes to 10.0.2.2 on Android or localhost on Web
    _socket = io.io(
      '${ApiService.baseUrl}/messages',
      io.OptionBuilder()
          .setTransports(['websocket'])
          .setExtraHeaders({'Authorization': 'Bearer $token'})
          .disableAutoConnect()
          .build(),
    );

    _socket.connect();

    _socket.onConnect((_) {
      // Instantly register presence inside the target ticket room
      _socket.emit('joinTicketRoom', {'ticketId': widget.ticketId});
      
      if (_currentUserId != null) {
        _socket.emit('mark_ticket_read', {'ticketId': widget.ticketId, 'userId': _currentUserId});
      }
    });

    // Listen for streaming incoming events from the NestJS gateway
    _socket.on('newMessage', (data) {
      if (mounted) {
        final newMsg = Message.fromJson(data);
        setState(() {
          _messages.add(newMsg);
        });
        _scrollToBottom();
        
        // Mark as read immediately if it's from someone else and we are viewing the chat
        if (newMsg.senderId != _currentUserId && _currentUserId != null) {
          _socket.emit('mark_ticket_read', {'ticketId': widget.ticketId, 'userId': _currentUserId});
        }
      }
    });

    _socket.on('message_status_updated', (data) {
      if (mounted) {
        setState(() {
          int index = _messages.indexWhere((m) => m.id == data['messageId']);
          if (index != -1) {
            _messages[index].status = data['status'];
          }
        });
      }
    });

    _socket.on('ticket_messages_read', (data) {
      if (mounted) {
        setState(() {
          for (var message in _messages) {
            if (message.senderId == _currentUserId && message.status != 'READ') {
              message.status = 'READ';
            }
          }
        });
      }
    });

    _socket.on('ticketUpdated', (data) {
      print('DEBUG SOCKET: Ticket updated payload received: $data');
      if (mounted && _ticket != null) {
        setState(() {
          _ticket!.status = data['status'] ?? _ticket!.status;
          if (data['priority'] != null) {
            _ticket!.priority = data['priority'];
          }
        });
      }
    });

    _socket.on('exception', (error) {
      print('NESTJS SOCKET EXCEPTION: $error');
      if (mounted) {
        final errMsg = error is Map ? error['message'] ?? error.toString() : error.toString();
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Validation Error: $errMsg'), backgroundColor: Colors.red));
      }
    });

    _socket.on('error', (err) => print('SOCKET ERROR: $err'));
    _socket.on('connect_error', (err) => print('CONNECT ERROR: $err'));
  }

  void _sendMessage() {
    if (_messageController.text.trim().isEmpty) return;

    final Map<String, dynamic> payload = {
      'ticketId': widget.ticketId.toString(),
      'content': _messageController.text.trim(),
      'senderId': _currentUserId.toString(),
    };

    // Emit live event straight to the WebSocket server
    _socket.emit('sendMessage', payload);
    _messageController.clear();
  }

  Future<void> _pickAndUploadImage() async {
    final ImagePicker picker = ImagePicker();
    final XFile? image = await picker.pickImage(source: ImageSource.gallery);

    if (image != null) {
      setState(() => _isLoading = true);
      try {
        final bytes = await image.readAsBytes();
        final formData = FormData.fromMap({
          'file': MultipartFile.fromBytes(bytes, filename: image.name),
        });

        final response = await ApiService().dio.post('/upload', data: formData);
        final imageUrl = response.data['url'];

        final Map<String, dynamic> payload = {
          'ticketId': widget.ticketId.toString(),
          'content': '',
          'imageUrl': imageUrl,
          'senderId': _currentUserId.toString(),
        };

        _socket.emit('sendMessage', payload);
      } catch (e) {
        if (!mounted) return;
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Failed to upload image: $e')));
      } finally {
        if (mounted) setState(() => _isLoading = false);
      }
    }
  }

  void _scrollToBottom() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_scrollController.hasClients) {
        _scrollController.animateTo(
          _scrollController.position.maxScrollExtent,
          duration: const Duration(milliseconds: 300),
          curve: Curves.easeOut,
        );
      }
    });
  }

  @override
  void dispose() {
    _messageController.dispose();
    _scrollController.dispose();
    // CRITICAL: Explicit teardown to prevent hanging socket instances
    _socket.emit('leaveTicketRoom', {'ticketId': widget.ticketId});
    _socket.disconnect();
    _socket.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Theme.of(context).scaffoldBackgroundColor,
      resizeToAvoidBottomInset: true,
      appBar: AppBar(
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(_ticket?.title ?? 'Ticket Chat'),
            if (_ticket != null)
              Text(
                'Status: ${_ticket!.status.toUpperCase()}',
                style: const TextStyle(fontSize: 12),
              ),
          ],
        ),
      ),
      body: SafeArea(
        child: _isLoading
          ? const Center(child: CircularProgressIndicator(color: Colors.indigo))
          : Column(
              children: [
                Expanded(
                  child: _messages.isEmpty
                      ? const Center(
                          child: Text(
                            'No messages yet. Describe your issue below.',
                          ),
                        )
                      : ListView.builder(
                          physics: const BouncingScrollPhysics(),
                          controller: _scrollController,
                          padding: const EdgeInsets.only(left: 16.0, right: 16.0, top: 16.0, bottom: 24.0),
                          itemCount: _messages.length,
                          itemBuilder: (context, index) {
                            final msg = _messages[index];
                            // Determine if current message aligns to user vs support representative
                            final bool isMe =
                                msg.senderRole == 'customer' ||
                                msg.senderRole == 'user';

                            return Align(
                              alignment: isMe
                                  ? Alignment.centerRight
                                  : Alignment.centerLeft,
                                  child: ConstrainedBox(
                                    constraints: BoxConstraints(
                                      maxWidth: MediaQuery.of(context).size.width * 0.8,
                                    ),
                                    child: Container(
                                      margin: const EdgeInsets.symmetric(vertical: 4.0),
                                      padding: const EdgeInsets.all(16.0),
                                      decoration: BoxDecoration(
                                        gradient: isMe ? const LinearGradient(colors: [Colors.indigo, Colors.purple]) : null,
                                        color: isMe ? null : Theme.of(context).cardColor,
                                        border: isMe ? null : Border.all(color: Theme.of(context).dividerColor.withOpacity(0.1)),
                                        borderRadius: BorderRadius.circular(16.0),
                                        boxShadow: isMe ? [
                                          BoxShadow(color: Colors.indigo.withOpacity(0.2), blurRadius: 8, offset: const Offset(0, 4))
                                        ] : [],
                                      ),
                                      child: Column(
                                        crossAxisAlignment: isMe ? CrossAxisAlignment.end : CrossAxisAlignment.start,
                                        children: [
                                          if (msg.imageUrl != null)
                                            Padding(
                                              padding: EdgeInsets.only(bottom: msg.content.isNotEmpty ? 8.0 : 0.0),
                                              child: ClipRRect(
                                                borderRadius: BorderRadius.circular(12),
                                                child: Image.network(
                                                  msg.imageUrl!,
                                                  fit: BoxFit.cover,
                                                ),
                                              ),
                                            ),
                                          if (msg.content.isNotEmpty)
                                            Text(
                                              msg.content,
                                              style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                                                color: isMe ? Colors.white : Theme.of(context).textTheme.bodyLarge?.color,
                                                fontWeight: FontWeight.w500,
                                                height: 1.3,
                                              ),
                                            ),
                                    const SizedBox(height: 4),
                                    Row(
                                      mainAxisAlignment: isMe
                                          ? MainAxisAlignment.end
                                          : MainAxisAlignment.start,
                                      mainAxisSize: MainAxisSize.min,
                                      children: [
                                        Text(
                                          DateFormat('h:mm a').format(msg.createdAt),
                                          style: TextStyle(
                                            fontSize: 10,
                                            color: isMe ? Colors.white70 : Colors.grey.shade500,
                                          ),
                                        ),
                                        const SizedBox(width: 4),
                                        Text(
                                          isMe ? 'You' : 'Support',
                                          style: TextStyle(
                                            fontSize: 10,
                                            fontWeight: FontWeight.w600,
                                            color: isMe ? Colors.white70 : Colors.grey.shade500,
                                          ),
                                        ),
                                        if (isMe) ...[
                                          const SizedBox(width: 4),
                                          if (msg.status == 'SENT')
                                            Icon(Icons.check, size: 14, color: Colors.white.withOpacity(0.7))
                                          else if (msg.status == 'DELIVERED')
                                            Icon(Icons.done_all, size: 14, color: Colors.white.withOpacity(0.7))
                                          else if (msg.status == 'READ')
                                            Icon(Icons.done_all, size: 14, color: Colors.blue.shade200)
                                          else
                                            Icon(Icons.check, size: 14, color: Colors.white.withOpacity(0.7)),
                                        ],
                                      ],
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          );
                          },
                        ),
                ),
                if (_ticket?.status.toUpperCase() == 'CLOSED')
                  Padding(
                    padding: const EdgeInsets.only(left: 16.0, right: 16.0, bottom: 24.0, top: 8.0),
                    child: Text(
                      'This ticket is closed.',
                      style: TextStyle(color: Colors.grey.shade500, fontStyle: FontStyle.italic),
                      textAlign: TextAlign.center,
                    ),
                  )
                else
                  SafeArea(
                    child: Container(
                      margin: const EdgeInsets.only(left: 16, right: 16, bottom: 16, top: 8),
                      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
                      decoration: BoxDecoration(
                        color: Theme.of(context).cardColor,
                        borderRadius: BorderRadius.circular(30),
                        boxShadow: [
                          BoxShadow(
                            color: Colors.black.withOpacity(0.05),
                            blurRadius: 10,
                            offset: const Offset(0, -2),
                          ),
                        ],
                        border: Border.all(color: Theme.of(context).dividerColor.withOpacity(0.1)),
                      ),
                      child: Row(
                        children: [
                          Expanded(
                            child: TextField(
                              controller: _messageController,
                              decoration: InputDecoration(
                                hintText: 'Type your message...',
                                hintStyle: TextStyle(color: Theme.of(context).textTheme.bodySmall?.color),
                                border: InputBorder.none,
                                contentPadding: const EdgeInsets.symmetric(vertical: 12),
                              ),
                              onSubmitted: (_) => _sendMessage(),
                            ),
                          ),
                          Container(
                            margin: const EdgeInsets.only(left: 4),
                            child: IconButton(
                              icon: const Icon(Icons.image, size: 22),
                              color: Colors.grey.shade600,
                              onPressed: _pickAndUploadImage,
                            ),
                          ),
                          Container(
                            margin: const EdgeInsets.only(left: 8),
                            decoration: const BoxDecoration(
                              color: Colors.indigo,
                              shape: BoxShape.circle,
                            ),
                            child: IconButton(
                              icon: const Icon(Icons.send, size: 20),
                              color: Colors.white,
                              onPressed: _sendMessage,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
              ],
            ),
      ),
    );
  }
}
