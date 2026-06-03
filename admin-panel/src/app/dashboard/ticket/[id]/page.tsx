'use client';

import { useEffect, useState, useRef, FormEvent } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { io, Socket } from 'socket.io-client';
import { Loader2, Send, CheckCircle, RotateCcw, ArrowLeft, User, CheckCheck, Check, Trash2, Image as ImageIcon } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { API_BASE_URL } from '@/lib/config';

interface TicketDetails {
  id: string;
  title: string;
  description: string;
  status: 'OPEN' | 'CLOSED';
  priority?: string;
  createdAt: string;
  user: {
    id: string;
    email: string;
    role: string;
  };
}

interface Message {
  id: string;
  content: string;
  imageUrl?: string;
  ticketId: string;
  senderId: string;
  createdAt: string;
  sender: {
    id: string;
    email: string;
    role: string;
  };
  senderRole?: string;
  status?: string;
}

export default function TicketDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { getToken, getUser } = useAuth();

  const [ticket, setTicket] = useState<TicketDetails | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const [newMessage, setNewMessage] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [socket, setSocket] = useState<Socket | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const authUser = getUser();
  const ticketId = params?.id;

  // Initial Fetch & Socket Setup
  useEffect(() => {
    if (!ticketId) return;

    const token = getToken();
    if (!token) {
      router.push('/login');
      return;
    }

    async function fetchTicket() {
      try {
        const res = await fetch(`${API_BASE_URL}/tickets/${ticketId}`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (!res.ok) {
          if (res.status === 404) throw new Error('Ticket not found');
          throw new Error('Failed to load ticket details');
        }

        const data = await res.json();
        setTicket(data);
        setMessages(data.messages || []);
      } catch (err: any) {
        setError(err.message || 'Error fetching ticket');
      } finally {
        setLoading(false);
      }
    }

    fetchTicket();

    // Socket Initialization
    // Assumes backend is running on the same host as API_BASE_URL
    // We strip the /api or just use the base URL for the WebSocket namespace
    const socketUrl = API_BASE_URL.replace('/api', '') + '/messages';
    const newSocket = io(socketUrl, { transports: ['websocket'] });

    newSocket.on('connect', () => {
      newSocket.emit('joinTicketRoom', { ticketId });
      if (authUser?.id) {
        newSocket.emit('mark_ticket_read', { ticketId, userId: authUser.id });
      }
    });

    newSocket.on('joinedRoom', (data) => {
      console.log(`Socket joined room:`, data);
    });

    newSocket.on('newMessage', (msg: Message) => {
      setMessages((prev) => [...prev, msg]);
      
      const role = msg.senderRole?.toLowerCase();
      if (role !== 'admin' && authUser?.id) {
        newSocket.emit('mark_ticket_read', { ticketId, userId: authUser.id });
      }
    });

    newSocket.on('ticket_messages_read', (data: { ticketId: string; readByUserId: string }) => {
      if (data.ticketId === ticketId) {
        setMessages((prev) =>
          prev.map((msg) =>
            msg.senderId === authUser?.id && msg.status !== 'READ'
              ? { ...msg, status: 'READ' }
              : msg
          )
        );
      }
    });

    newSocket.on('message_status_updated', (data: { messageId: string; status: string }) => {
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === data.messageId ? { ...msg, status: data.status } : msg
        )
      );
    });

    newSocket.on('ticket_status_changed', (data: { ticketId: string; status: 'OPEN' | 'CLOSED' }) => {
      if (data.ticketId === ticketId) {
        setTicket((prev) => prev ? { ...prev, status: data.status } : null);
      }
    });

    newSocket.on('ticketUpdated', (data: any) => {
      if (data.id === ticketId) {
        setTicket((prev) => prev ? { ...prev, priority: data.priority, status: data.status } : null);
      }
    });

    newSocket.on('error', (err) => {
      console.error('Socket error:', err);
    });

    setSocket(newSocket);

    return () => {
      newSocket.disconnect();
    };
  }, [ticketId, getToken, router]);

  // Auto-scroll to bottom of chat when messages update
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  // Handlers
  async function toggleStatus() {
    if (!ticket || !ticketId) return;
    const newStatus = ticket.status === 'OPEN' ? 'CLOSED' : 'OPEN';
    const token = getToken();
    
    try {
      const res = await fetch(`${API_BASE_URL}/tickets/${ticketId}/status`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: newStatus }),
      });

      if (!res.ok) throw new Error('Failed to update status');

      const updated = await res.json();
      setTicket((prev) => (prev ? { ...prev, status: updated.status } : null));
    } catch (err) {
      console.error(err);
      alert('Failed to update ticket status');
    }
  }

  async function updatePriority(newPriority: string) {
    if (!ticket || !ticketId) return;
    const token = getToken();
    
    try {
      const res = await fetch(`${API_BASE_URL}/tickets/${ticketId}/status`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ priority: newPriority }),
      });

      if (!res.ok) throw new Error('Failed to update priority');

      const updated = await res.json();
      setTicket((prev) => (prev ? { ...prev, priority: updated.priority } : null));
    } catch (err) {
      console.error(err);
      alert('Failed to update ticket priority');
    }
  }

  async function handleDelete() {
    if (!ticketId || !confirm('Are you sure you want to delete this ticket and all its messages? This cannot be undone.')) return;
    const token = getToken();
    
    try {
      const res = await fetch(`${API_BASE_URL}/tickets/${ticketId}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!res.ok) throw new Error('Failed to delete ticket');

      router.push('/dashboard');
    } catch (err) {
      console.error(err);
      alert('Failed to delete ticket');
    }
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !socket || !authUser || !ticketId) return;

    setIsUploading(true);
    const formData = new FormData();
    formData.append('file', file);

    const token = getToken();

    try {
      const res = await fetch(`${API_BASE_URL}/upload`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      if (!res.ok) throw new Error('Upload failed');

      const data = await res.json();

      socket.emit('sendMessage', {
        ticketId,
        content: '',
        imageUrl: data.url,
        senderId: authUser.id,
      });
    } catch (err) {
      console.error(err);
      alert('Failed to upload image');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  function handleSendMessage(e: FormEvent) {
    e.preventDefault();
    if (!newMessage.trim() || !socket || !authUser || !ticketId) return;

    socket.emit('sendMessage', {
      ticketId,
      content: newMessage.trim(),
      senderId: authUser.id,
    });

    setNewMessage('');
  }

  // Render States
  if (loading) {
    return (
      <main className="min-h-screen bg-zinc-950 text-white flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
      </main>
    );
  }

  if (error || !ticket) {
    return (
      <main className="min-h-screen bg-zinc-950 text-white flex items-center justify-center">
        <div className="text-center p-6 bg-red-500/10 border border-red-500/30 rounded-lg">
          <h2 className="text-red-400 font-semibold mb-2">Error</h2>
          <p className="text-red-300/80 mb-4">{error}</p>
          <button
            onClick={() => router.push('/dashboard')}
            className="text-sm text-indigo-400 hover:text-indigo-300 underline"
          >
            Return to Dashboard
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="bg-zinc-950 text-zinc-100 flex flex-col h-screen overflow-hidden">
      {/* Top Navigation */}
      <div className="flex-none p-4 border-b border-white/10 bg-zinc-950">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <button
            onClick={() => router.push('/dashboard')}
            className="flex items-center gap-2 text-sm text-zinc-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Tickets
          </button>
        </div>
      </div>

      <div className="flex h-[calc(100vh-4rem)] w-full overflow-hidden">
        
        {/* Left Panel: Ticket Details */}
        <div className="w-80 lg:w-96 flex-shrink-0 flex flex-col border-r border-gray-800 bg-[#0A0E1A]/50 p-6 overflow-y-auto hidden md:flex">
          <div className="space-y-6">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <span className="font-mono text-xs text-zinc-500 uppercase">
                  {ticket.id.split('-')[0]}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                    ticket.status === 'OPEN'
                      ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                      : 'bg-slate-500/10 text-slate-400 border border-slate-500/20'
                  }`}
                >
                  {ticket.status}
                </span>
              </div>
              <h1 className="text-xl font-bold text-white mb-2">{ticket.title}</h1>
              <p className="text-sm text-zinc-400 leading-relaxed whitespace-pre-wrap">
                {ticket.description}
              </p>
            </div>

            <hr className="border-gray-800 my-6" />

            <div>
              <h3 className="text-xs font-medium text-zinc-500 uppercase tracking-wider mb-3">
                Customer Details
              </h3>
              <div className="flex items-center gap-3 bg-white/5 p-3 rounded-lg border border-white/5">
                <div className="w-8 h-8 rounded-full bg-indigo-500/20 flex items-center justify-center text-indigo-400">
                  <User className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-sm font-medium text-white">{ticket.user.email}</p>
                  <p className="text-xs text-zinc-500">Requested {new Date(ticket.createdAt).toLocaleDateString()}</p>
                </div>
              </div>
            </div>

            <hr className="border-gray-800 my-6" />

            <div>
              <div className="mb-4">
                <label className="block text-xs font-medium text-zinc-500 uppercase tracking-wider mb-3">
                  Priority
                </label>
                <div className="flex flex-wrap gap-2">
                  {['LOW', 'MEDIUM', 'HIGH', 'URGENT'].map((level) => (
                    <button
                      key={level}
                      onClick={() => updatePriority(level)}
                      className={`flex-1 px-3 py-2 rounded-lg text-xs font-semibold transition-all border ${
                        (ticket.priority || 'LOW') === level
                          ? level === 'URGENT' ? 'bg-red-500/20 text-red-400 border-red-500/50 shadow-[0_0_10px_rgba(239,68,68,0.2)]'
                            : level === 'HIGH' ? 'bg-orange-500/20 text-orange-400 border-orange-500/50 shadow-[0_0_10px_rgba(249,115,22,0.2)]'
                            : level === 'MEDIUM' ? 'bg-blue-500/20 text-blue-400 border-blue-500/50 shadow-[0_0_10px_rgba(59,130,246,0.2)]'
                            : 'bg-emerald-500/20 text-emerald-400 border-emerald-500/50 shadow-[0_0_10px_rgba(16,185,129,0.2)]'
                          : 'bg-zinc-900/50 text-zinc-400 border-zinc-800 hover:bg-zinc-800 hover:text-zinc-200'
                      }`}
                    >
                      {level.charAt(0) + level.slice(1).toLowerCase()}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-8 flex flex-col gap-3">
                <span className="text-xs font-semibold text-gray-500 mb-2">DANGER ZONE</span>
                <button
                  onClick={toggleStatus}
                  className={`w-full flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 focus:ring-offset-zinc-950 ${
                    ticket.status === 'OPEN'
                      ? 'bg-slate-800 hover:bg-slate-700 text-white'
                      : 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400'
                  }`}
                >
                  {ticket.status === 'OPEN' ? (
                    <>
                      <CheckCircle className="w-4 h-4" />
                      Close Ticket
                    </>
                  ) : (
                    <>
                      <RotateCcw className="w-4 h-4" />
                      Reopen Ticket
                    </>
                  )}
                </button>
                
                <button
                  onClick={handleDelete}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all bg-red-500/10 hover:bg-red-500/20 text-red-400 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 focus:ring-offset-zinc-950"
                >
                  <Trash2 className="w-4 h-4" />
                  Delete Ticket
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right Panel: Chat Interface */}
        <div className="flex-1 flex flex-col bg-[#0A0E1A] items-center relative">
          
          {/* Mobile Header (Hidden on Desktop) */}
          <div className="md:hidden p-4 border-b border-white/10 flex justify-between items-center w-full">
             <div>
               <h2 className="font-semibold text-white truncate max-w-[200px]">{ticket.title}</h2>
               <span className={`text-xs ${ticket.status === 'OPEN' ? 'text-emerald-400' : 'text-slate-400'}`}>
                 {ticket.status}
               </span>
             </div>
             <button
               onClick={toggleStatus}
               className="text-xs px-3 py-1.5 rounded-md bg-white/10 hover:bg-white/20 focus:outline-none focus:ring-2 focus:ring-indigo-500"
             >
               {ticket.status === 'OPEN' ? 'Close' : 'Reopen'}
             </button>
          </div>

          <div className="w-full max-w-4xl flex flex-col flex-1 mx-auto overflow-hidden">
          {/* Messages Timeline */}
          <div className="flex-1 overflow-y-auto no-scrollbar p-4 space-y-4">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-zinc-500 text-sm">
                <p>No messages yet.</p>
                <p>Send a message to start the conversation.</p>
              </div>
            ) : (
              messages.map((msg) => {
                const role = msg.senderRole?.toLowerCase() || msg.sender?.role?.toLowerCase();
                const isMe = role === 'admin';
                const isAdmin = role === 'admin';

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                  >
                    <div className="flex items-center gap-2 mb-1.5 px-1">
                      <span className="text-xs font-medium text-zinc-400">
                        {isMe ? 'You' : isAdmin ? 'Support Agent' : 'Customer'}
                      </span>
                    </div>
                    
                    <div
                      className={`max-w-[85%] md:max-w-md lg:max-w-lg rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap leading-relaxed flex flex-col ${
                        isMe
                          ? 'bg-indigo-600 text-white rounded-tr-none shadow-sm shadow-indigo-900/50'
                          : isAdmin
                          ? 'bg-zinc-800 text-zinc-100 rounded-tl-none border border-zinc-700/50'
                          : 'bg-zinc-800/60 text-zinc-200 rounded-tl-none border border-zinc-700/30'
                      }`}
                    >
                      {msg.imageUrl && (
                        <img src={msg.imageUrl} alt="attachment" className="max-w-full max-h-64 object-contain rounded-lg mb-2" />
                      )}
                      {msg.content && <div>{msg.content}</div>}
                      <div className={`flex items-center gap-1 mt-1 text-[10px] ${isMe ? 'text-indigo-200 justify-end' : 'text-zinc-400 justify-start'}`}>
                        <span>
                          {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                        {isMe && (
                          <div className="flex items-center">
                            {msg.status === 'READ' ? (
                              <CheckCheck size={14} className="text-[#34B7F1]" />
                            ) : msg.status === 'DELIVERED' ? (
                              <CheckCheck size={14} className="text-zinc-400" />
                            ) : (
                              <Check size={14} className="text-zinc-400" />
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Chat Input */}
          <div className="flex-shrink-0 p-4 bg-[#0A0E1A] border-t border-gray-800 w-full">
            {ticket.status === 'CLOSED' ? (
              <div className="text-center py-3 px-4 bg-zinc-900 rounded-lg text-sm text-zinc-400 border border-zinc-800">
                This ticket is closed.
              </div>
            ) : (
              <form onSubmit={handleSendMessage} className="flex items-end gap-2">
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  ref={fileInputRef}
                  onChange={handleImageUpload}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploading}
                  className="p-3 bg-zinc-800/50 text-zinc-400 rounded-xl hover:bg-zinc-800 hover:text-white transition-colors shrink-0 focus:outline-none"
                >
                  {isUploading ? <Loader2 className="w-5 h-5 animate-spin" /> : <ImageIcon className="w-5 h-5" />}
                </button>
                <textarea
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder="Type your reply..."
                  className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 resize-none max-h-32 min-h-[48px]"
                  rows={1}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSendMessage(e);
                    }
                  }}
                />
                <button
                  type="submit"
                  disabled={!newMessage.trim()}
                  className="p-3 bg-indigo-600 text-white rounded-xl hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shrink-0 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 focus:ring-offset-zinc-950"
                >
                  <Send className="w-5 h-5" />
                </button>
              </form>
            )}
          </div>
          </div>

        </div>
      </div>
    </main>
  );
}
