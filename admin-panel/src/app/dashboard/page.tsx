'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { io } from 'socket.io-client';
import { Users, Ticket, CheckCircle, Clock, Loader2, User } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { API_BASE_URL } from '@/lib/config';

interface Stats {
  totalUsers: number;
  totalTickets: number;
  openTickets: number;
  closedTickets: number;
}

interface TicketItem {
  id: string;
  title: string;
  description: string;
  status: 'OPEN' | 'CLOSED';
  priority?: string;
  createdAt: string;
  unreadCount?: number;
}

export default function DashboardPage() {
  const router = useRouter();
  const { getToken } = useAuth();
  
  const [stats, setStats] = useState<Stats | null>(null);
  const [tickets, setTickets] = useState<TicketItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      router.push('/login');
      return;
    }

    const socketUrl = API_BASE_URL.replace('/api', '') + '/messages';
    const newSocket = io(socketUrl, { transports: ['websocket'] });
    let joinedTicketIds: string[] = [];

    async function fetchData() {
      try {
        const headers = {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        };

        const [statsRes, ticketsRes] = await Promise.all([
          fetch(`${API_BASE_URL}/tickets/stats`, { headers }),
          fetch(`${API_BASE_URL}/tickets`, { headers }),
        ]);

        if (!statsRes.ok || !ticketsRes.ok) {
          throw new Error('Failed to fetch dashboard data');
        }

        const [statsData, ticketsData] = await Promise.all([
          statsRes.json(),
          ticketsRes.json(),
        ]);

        setStats(statsData);
        setTickets(ticketsData);

        // Join room for each ticket
        ticketsData.forEach((ticket: TicketItem) => {
          newSocket.emit('joinTicketRoom', { ticketId: ticket.id });
          joinedTicketIds.push(ticket.id);
        });
      } catch (err: any) {
        setError(err.message || 'An error occurred while fetching data');
      } finally {
        setLoading(false);
      }
    }

    fetchData();

    newSocket.on('newMessage', (msg: any) => {
      const role = msg.senderRole?.toLowerCase() || msg.sender?.role?.toLowerCase();
      if (role !== 'admin') {
        setTickets((prev) => {
          const idx = prev.findIndex((t) => t.id === msg.ticketId);
          if (idx !== -1) {
            const ticket = prev[idx];
            const updatedTicket = { ...ticket, unreadCount: (ticket.unreadCount || 0) + 1 };
            const newList = [...prev];
            newList.splice(idx, 1);
            newList.unshift(updatedTicket);
            return newList;
          }
          return prev;
        });
      }
    });

    newSocket.on('newTicket', (newTicket: TicketItem) => {
      // 1. Update the Tickets List to push to top
      setTickets((prev) => [{ ...newTicket, unreadCount: 0 }, ...prev]);

      // 2. Update the Stats glassmorphic cards
      setStats((prev) => 
        prev ? { ...prev, totalTickets: prev.totalTickets + 1, openTickets: prev.openTickets + 1 } : prev
      );

      // 3. Join the Room to receive real-time messages immediately
      newSocket.emit('joinTicketRoom', { ticketId: newTicket.id });
      joinedTicketIds.push(newTicket.id);
    });

    newSocket.on('ticketStatusChanged', (data: { ticketId: string; status: string }) => {
      setTickets((prev) =>
        prev.map((t) => (t.id === data.ticketId ? { ...t, status: data.status } : t))
      );

      setStats((prev) => {
        if (!prev) return prev;
        if (data.status === 'CLOSED') {
          return { ...prev, openTickets: Math.max(0, prev.openTickets - 1), closedTickets: prev.closedTickets + 1 };
        } else if (data.status === 'OPEN') {
          return { ...prev, openTickets: prev.openTickets + 1, closedTickets: Math.max(0, prev.closedTickets - 1) };
        }
        return prev;
      });
    });

    newSocket.on('ticketUpdated', (updatedTicket: TicketItem) => {
      setTickets((prev) =>
        prev.map((t) => (t.id === updatedTicket.id ? { ...t, priority: updatedTicket.priority, status: updatedTicket.status } : t))
      );
    });

    return () => {
      joinedTicketIds.forEach((id) => {
        newSocket.emit('leaveTicketRoom', { ticketId: id });
      });
      newSocket.off('newMessage');
      newSocket.off('newTicket');
      newSocket.off('ticketStatusChanged');
      newSocket.off('ticketUpdated');
      newSocket.disconnect();
    };
  }, [getToken, router]);

  if (loading) {
    return (
      <main className="min-h-screen bg-[#0A0E1A] text-white flex items-center justify-center">
        <div className="flex flex-col items-center gap-2">
          <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
          <p className="text-zinc-400 text-sm">Loading dashboard...</p>
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="min-h-screen bg-[#0A0E1A] text-white flex items-center justify-center">
        <div className="text-center p-6 bg-red-500/10 border border-red-500/30 rounded-lg">
          <h2 className="text-red-400 font-semibold text-lg mb-2">Error</h2>
          <p className="text-red-300/80 text-sm">{error}</p>
        </div>
      </main>
    );
  }

  function getPriorityColor(priority?: string) {
    switch (priority) {
      case 'URGENT':
        return 'bg-red-500/20 text-red-500 border-red-500/30';
      case 'HIGH':
        return 'bg-orange-500/20 text-orange-500 border-orange-500/30';
      case 'MEDIUM':
        return 'bg-blue-500/20 text-blue-500 border-blue-500/30';
      case 'LOW':
      default:
        return 'bg-slate-500/20 text-slate-400 border-slate-500/30';
    }
  }

  return (
    <main className="min-h-screen bg-[#0A0E1A] text-zinc-100 p-8">
      <div className="max-w-7xl mx-auto space-y-8">
        
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-white">Dashboard</h1>
            <p className="text-zinc-400 mt-1">Overview of support tickets and system stats.</p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push('/dashboard/users')}
              className="flex items-center gap-2 px-4 py-2 bg-slate-900/50 backdrop-blur-md border border-slate-800/80 hover:bg-slate-800/50 rounded-xl text-slate-300 font-medium transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 focus:ring-offset-[#0A0E1A]"
            >
              <Users className="w-5 h-5 text-indigo-400" />
              User Management
            </button>
            <button
              onClick={() => router.push('/dashboard/profile')}
              className="flex items-center gap-2 px-4 py-2 bg-slate-900/50 backdrop-blur-md border border-slate-800/80 hover:bg-slate-800/50 rounded-xl text-slate-300 font-medium transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 focus:ring-offset-[#0A0E1A]"
            >
              <User className="w-5 h-5 text-indigo-400" />
              Profile
            </button>
          </div>
        </div>

        {/* Stats Grid */}
        {stats && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="bg-slate-900/50 backdrop-blur-md border border-slate-800/80 rounded-2xl p-6 flex items-center gap-4">
              <div className="w-12 h-12 rounded-lg bg-indigo-500/10 flex items-center justify-center text-indigo-400">
                <Users className="w-6 h-6" />
              </div>
              <div>
                <p className="text-sm font-medium text-zinc-400">Total Users</p>
                <p className="text-2xl font-bold text-white">{stats.totalUsers}</p>
              </div>
            </div>

            <div className="bg-slate-900/50 backdrop-blur-md border border-slate-800/80 rounded-2xl p-6 flex items-center gap-4">
              <div className="w-12 h-12 rounded-lg bg-blue-500/10 flex items-center justify-center text-blue-400">
                <Ticket className="w-6 h-6" />
              </div>
              <div>
                <p className="text-sm font-medium text-zinc-400">Total Tickets</p>
                <p className="text-2xl font-bold text-white">{stats.totalTickets}</p>
              </div>
            </div>

            <div className="bg-slate-900/50 backdrop-blur-md border border-slate-800/80 rounded-2xl p-6 flex items-center gap-4">
              <div className="w-12 h-12 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-400">
                <Clock className="w-6 h-6" />
              </div>
              <div>
                <p className="text-sm font-medium text-zinc-400">Open Tickets</p>
                <p className="text-2xl font-bold text-white">{stats.openTickets}</p>
              </div>
            </div>

            <div className="bg-slate-900/50 backdrop-blur-md border border-slate-800/80 rounded-2xl p-6 flex items-center gap-4">
              <div className="w-12 h-12 rounded-lg bg-slate-500/10 flex items-center justify-center text-slate-400">
                <CheckCircle className="w-6 h-6" />
              </div>
              <div>
                <p className="text-sm font-medium text-zinc-400">Closed Tickets</p>
                <p className="text-2xl font-bold text-white">{stats.closedTickets}</p>
              </div>
            </div>
          </div>
        )}

        {/* Ticket List Section */}
        <div className="bg-slate-900/50 backdrop-blur-md border border-slate-800/80 rounded-2xl overflow-hidden">
          <div className="p-6 border-b border-slate-800/80">
            <h2 className="text-xl font-semibold text-white">Recent Tickets</h2>
          </div>
          <div className="overflow-x-auto no-scrollbar">
            <table className="w-full text-left text-sm text-zinc-300">
              <thead className="text-xs uppercase tracking-wider text-slate-400 bg-transparent border-b border-slate-800/80">
                <tr>
                  <th scope="col" className="px-6 py-4 font-medium">ID</th>
                  <th scope="col" className="px-6 py-4 font-medium">Title</th>
                  <th scope="col" className="px-6 py-4 font-medium">Description</th>
                  <th scope="col" className="px-6 py-4 font-medium">Priority</th>
                  <th scope="col" className="px-6 py-4 font-medium">Status</th>
                  <th scope="col" className="px-6 py-4 font-medium">Date</th>
                </tr>
              </thead>
              <tbody>
                {tickets.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-8 text-center text-zinc-500">
                      No tickets found.
                    </td>
                  </tr>
                ) : (
                  tickets.map((ticket) => (
                    <tr
                      key={ticket.id}
                      onClick={() => router.push(`/dashboard/ticket/${ticket.id}`)}
                      className="border-b border-slate-800/80 transition-all duration-200 hover:bg-slate-800/40 cursor-pointer focus-within:bg-slate-800/40 focus-within:outline-none focus-within:ring-2 focus-within:ring-inset focus-within:ring-indigo-500"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') router.push(`/dashboard/ticket/${ticket.id}`);
                      }}
                    >
                      <td className="px-6 py-4 font-mono text-xs text-zinc-400 whitespace-nowrap">
                        {ticket.id.substring(0, 8)}...
                      </td>
                      <td className="px-6 py-4 font-medium text-zinc-100 whitespace-nowrap">
                        <div className="flex items-center">
                          {ticket.title}
                          {ticket.unreadCount != null && ticket.unreadCount > 0 && (
                            <span className="ml-3 inline-flex items-center justify-center min-w-[20px] h-[20px] px-1.5 text-[10px] font-bold text-white bg-rose-500 rounded-full shadow-[0_0_10px_rgba(244,63,94,0.5)] animate-pulse">
                              {ticket.unreadCount}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="max-w-xs truncate" title={ticket.description}>
                          {ticket.description}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex items-center px-2 py-1 rounded-full text-[10px] font-bold uppercase border ${getPriorityColor(ticket.priority)}`}>
                          {ticket.priority || 'LOW'}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                            ticket.status === 'OPEN'
                              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                              : 'bg-slate-500/10 text-slate-400 border border-slate-500/20'
                          }`}
                        >
                          {ticket.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-zinc-400 whitespace-nowrap">
                        {new Date(ticket.createdAt).toLocaleDateString(undefined, {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>
    </main>
  );
}
