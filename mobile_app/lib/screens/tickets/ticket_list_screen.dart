import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../providers/auth_provider.dart';
import '../../services/api_service.dart';
import '../../models/ticket.dart';
import 'create_ticket_screen.dart';
import '../profile/profile_screen.dart';
import 'chat_screen.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:socket_io_client/socket_io_client.dart' as io;

class TicketListScreen extends StatefulWidget {
  const TicketListScreen({super.key});

  @override
  State<TicketListScreen> createState() => _TicketListScreenState();
}

class _TicketListScreenState extends State<TicketListScreen> {
  List<Ticket> _tickets = [];
  bool _isLoading = true;
  String? _errorMessage;
  io.Socket? _socket;

  @override
  void initState() {
    super.initState();
    _fetchTickets().then((_) => _initWebSocket());
  }

  Future<void> _initWebSocket() async {
    const storage = FlutterSecureStorage();
    final token = await storage.read(key: 'jwt_token');

    _socket = io.io('${ApiService.baseUrl}/messages', io.OptionBuilder()
        .setTransports(['websocket'])
        .setExtraHeaders({'Authorization': 'Bearer $token'})
        .disableAutoConnect()
        .build());

    _socket!.connect();

    _socket!.onConnect((_) {
      for (var ticket in _tickets) {
        _socket!.emit('joinTicketRoom', {'ticketId': ticket.id});
      }
    });

    _socket!.on('ticketStatusChanged', (data) {
      if (mounted) {
        setState(() {
          int index = _tickets.indexWhere((t) => t.id == data['ticketId']);
          if (index != -1) {
            _tickets[index].status = data['status'];
            _sortTickets();
          }
        });
      }
    });

    _socket!.on('ticketUpdated', (data) {
      if (mounted) {
        int index = _tickets.indexWhere((t) => t.id == data['id']);
        if (index != -1) {
          _tickets[index].priority = data['priority'] ?? 'LOW';
          if (data['status'] != null) {
            _tickets[index].status = data['status'];
          }
          _sortTickets();
          setState(() {});
        }
      }
    });

    _socket!.on('newTicket', (data) {
      if (mounted) {
        setState(() {
          _tickets.add(Ticket.fromJson(data));
          _sortTickets();
        });
      }
    });

    _socket!.on('newMessage', (data) {
      // Instantly acknowledge delivery for the sender's UI
      _socket!.emit('message_delivered', {'messageId': data['id']});
      
      if (mounted) {
        int index = _tickets.indexWhere((t) => t.id == data['ticketId']);
        if (index != -1) {
          final ticket = _tickets.removeAt(index);
          ticket.latestMessageText = data['content'];
          ticket.latestMessageTime = DateTime.parse(data['createdAt']).toLocal();
          ticket.hasUnseenMessages = true;
          _tickets.add(ticket);
          _sortTickets();
          setState(() {});
        }
      }
    });
  }

  @override
  void dispose() {
    if (_socket != null) {
      for (var ticket in _tickets) {
        _socket!.emit('leaveTicketRoom', {'ticketId': ticket.id});
      }
      _socket!.disconnect();
      _socket!.dispose();
    }
    super.dispose();
  }

  Future<void> _fetchTickets() async {
    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    try {
      final response = await dio.get('/tickets/my-tickets');
      final List<dynamic> data = response.data;
      setState(() {
        _tickets = data.map((json) => Ticket.fromJson(json)).toList();
        _sortTickets();
      });
    } catch (e) {
      setState(() {
        _errorMessage = 'Failed to load tickets. Please try again.';
      });
    } finally {
      setState(() {
        _isLoading = false;
      });
    }
  }

  void _sortTickets() {
    _tickets.sort((a, b) {
      // Primary Sort: OPEN tickets come first
      if (a.status == 'OPEN' && b.status != 'OPEN') return -1;
      if (a.status != 'OPEN' && b.status == 'OPEN') return 1;

      // Secondary Sort: Newest messages/updates come first
      DateTime timeA = a.latestMessageTime ?? a.createdAt; 
      DateTime timeB = b.latestMessageTime ?? b.createdAt;
      return timeB.compareTo(timeA);
    });
  }

  // Simple date formatter without external intl dependency
  String _formatDate(DateTime date) {
    return '${date.day.toString().padLeft(2, '0')}/${date.month.toString().padLeft(2, '0')}/${date.year}';
  }

  String _formatTime(DateTime date) {
    int hour = date.hour;
    int minute = date.minute;
    String period = hour >= 12 ? 'PM' : 'AM';
    hour = hour % 12;
    if (hour == 0) hour = 12;
    String minuteStr = minute.toString().padLeft(2, '0');
    return '$hour:$minuteStr $period';
  }

  Color _getPriorityColor(String priority) {
    switch (priority.toUpperCase()) {
      case 'URGENT':
        return Colors.red;
      case 'HIGH':
        return Colors.orange;
      case 'MEDIUM':
        return Colors.blue;
      case 'LOW':
      default:
        return Colors.grey;
    }
  }

  void _navigateToCreateTicket() async {
    // Wait for the result from CreateTicketScreen
    final result = await Navigator.push(
      context,
      MaterialPageRoute(builder: (context) => const CreateTicketScreen()),
    );

    // If result is true, a new ticket was successfully created
    if (result == true) {
      _fetchTickets();
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Theme.of(context).scaffoldBackgroundColor,
      appBar: AppBar(
        title: const Text('My Tickets'),
        actions: [
          IconButton(
            icon: const Icon(Icons.account_circle, size: 28),
            tooltip: 'Profile',
            onPressed: () {
              Navigator.push(
                context,
                MaterialPageRoute(
                  builder: (context) => const ProfileScreen(),
                ),
              );
            },
          ),
        ],
      ),
      body: SafeArea(child: _buildBody()),
      floatingActionButton: FloatingActionButton(
        onPressed: _navigateToCreateTicket,
        tooltip: 'Create New Ticket',
        child: const Icon(Icons.add),
      ),
    );
  }

  Widget _buildBody() {
    if (_isLoading) {
      return const Center(child: CircularProgressIndicator(color: Colors.indigo));
    }
    if (_errorMessage != null) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.error_outline, size: 48, color: Colors.red.shade300),
            const SizedBox(height: 16),
            Text(_errorMessage!, style: const TextStyle(color: Colors.red)),
            const SizedBox(height: 16),
            FilledButton.tonal(
              onPressed: _fetchTickets,
              child: const Text('Retry'),
            ),
          ],
        ),
      );
    }

    if (_tickets.isEmpty) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.inbox_rounded, size: 64, color: Colors.indigo.shade200),
            const SizedBox(height: 16),
            Text(
              'No active tickets',
              style: Theme.of(context).textTheme.titleLarge?.copyWith(
                    color: Colors.grey.shade800,
                    fontWeight: FontWeight.w600,
                  ),
            ),
            const SizedBox(height: 8),
            Text(
              'Create one to get started!',
              style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                    color: Colors.grey.shade500,
                  ),
            ),
          ],
        ),
      );
    }

    return RefreshIndicator(
      onRefresh: _fetchTickets,
      child: ListView.builder(
        padding: const EdgeInsets.symmetric(horizontal: 12.0, vertical: 8.0),
        itemCount: _tickets.length,
        itemBuilder: (context, index) {
          final ticket = _tickets[index];
          final isOpen = ticket.status.toUpperCase() == 'OPEN';

          return Card(
            elevation: 1,
            margin: const EdgeInsets.symmetric(vertical: 6.0),
            clipBehavior: Clip.antiAlias,
            child: InkWell(
              onTap: () {
                setState(() {
                  ticket.hasUnseenMessages = false;
                });
                Navigator.push(
                  context,
                  MaterialPageRoute(
                    builder: (context) => ChatScreen(ticketId: ticket.id),
                  ),
                );
              },
              child: ListTile(
                contentPadding: const EdgeInsets.symmetric(horizontal: 16.0, vertical: 8.0),
                title: Text(
                  ticket.title,
                  style: const TextStyle(fontWeight: FontWeight.bold),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                subtitle: Padding(
                  padding: const EdgeInsets.only(top: 4.0),
                  child: Text(
                    ticket.latestMessageText ?? ticket.description,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(color: Colors.grey.shade600),
                  ),
                ),
                trailing: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  crossAxisAlignment: CrossAxisAlignment.end,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      _formatTime(ticket.latestMessageTime ?? ticket.createdAt),
                      style: TextStyle(color: Colors.grey.shade500, fontSize: 12),
                    ),
                    const SizedBox(height: 6),
                    Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        if (ticket.hasUnseenMessages)
                          Container(
                            width: 10,
                            height: 10,
                            margin: const EdgeInsets.only(right: 8),
                            decoration: const BoxDecoration(
                              color: Colors.green, // Bright accent green dot
                              shape: BoxShape.circle,
                            ),
                          ),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                          decoration: BoxDecoration(
                            color: _getPriorityColor(ticket.priority).withOpacity(0.1),
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(color: _getPriorityColor(ticket.priority).withOpacity(0.3)),
                          ),
                          child: Text(
                            ticket.priority.toUpperCase(),
                            style: TextStyle(
                              fontSize: 10,
                              fontWeight: FontWeight.w700,
                              color: _getPriorityColor(ticket.priority),
                            ),
                          ),
                        ),
                        const SizedBox(width: 4),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                          decoration: BoxDecoration(
                            color: isOpen ? Colors.green.shade100 : Colors.grey.shade200,
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: Text(
                            ticket.status.toUpperCase(),
                            style: TextStyle(
                              fontSize: 10,
                              fontWeight: FontWeight.w700,
                              color: isOpen ? Colors.green.shade800 : Colors.grey.shade700,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          );
        },
      ),
    );
  }
}
