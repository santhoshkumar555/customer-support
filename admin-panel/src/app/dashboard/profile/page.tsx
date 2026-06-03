'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';
import { API_BASE_URL } from '@/lib/config';
import { 
  User, 
  ShieldAlert, 
  LogOut, 
  Briefcase, 
  Building, 
  Award, 
  CheckCircle2, 
  Timer, 
  Activity,
  Loader2,
  Mail
} from 'lucide-react';

export default function AdminProfilePage() {
  const router = useRouter();
  const { logout, getToken } = useAuth();
  
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchProfile() {
      const token = getToken();
      if (!token) {
        router.push('/login');
        return;
      }
      try {
        const response = await fetch(`${API_BASE_URL}/users/me`, {
          headers: {
            Authorization: `Bearer ${token}`
          }
        });
        if (response.ok) {
          const data = await response.json();
          setProfile(data);
        }
      } catch (err) {
        console.error('Failed to fetch profile', err);
      } finally {
        setLoading(false);
      }
    }
    fetchProfile();
  }, [getToken, router]);

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-[#0A0E1A] text-white flex items-center justify-center">
        <div className="flex flex-col items-center gap-2">
          <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
          <p className="text-zinc-400 text-sm">Loading profile...</p>
        </div>
      </main>
    );
  }

  if (!profile) {
    return (
      <main className="min-h-screen bg-[#0A0E1A] text-white flex items-center justify-center">
        <div className="text-center p-6 bg-red-500/10 border border-red-500/30 rounded-lg">
          <h2 className="text-red-400 font-semibold text-lg mb-2">Error</h2>
          <p className="text-red-300/80 text-sm">Failed to load profile data.</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#0A0E1A] text-zinc-100 p-8">
      <div className="max-w-6xl mx-auto space-y-8">
        
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white">Administrator Profile</h1>
          <p className="text-slate-400 mt-1">Manage your workspace identity and view performance analytics.</p>
        </div>

        {/* Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Left Block: Identity */}
          <div className="lg:col-span-5 flex flex-col gap-6">
            <div className="bg-slate-900/50 backdrop-blur-md border border-slate-800/80 rounded-2xl p-6 flex flex-col h-full relative overflow-hidden">
              
              {/* Decorative background glow */}
              <div className="absolute -top-24 -right-24 w-48 h-48 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none"></div>

              {/* Avatar Section */}
              <div className="flex items-center gap-5 mb-8">
                <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 p-[2px] shadow-lg shadow-indigo-500/20">
                  <div className="w-full h-full bg-slate-900 rounded-2xl flex items-center justify-center">
                    <User className="w-10 h-10 text-indigo-400" />
                  </div>
                </div>
                <div>
                  <h2 className="text-2xl font-bold text-white tracking-tight">{profile.name || 'Santhosh Kumar G.'}</h2>
                  <div className="inline-flex items-center gap-1.5 mt-2 px-2.5 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-xs font-semibold tracking-wide uppercase">
                    <Award className="w-3.5 h-3.5" />
                    {profile.role === 'ADMIN' ? 'Global Administrator' : 'User'}
                  </div>
                </div>
              </div>

              {/* Metadata Rows */}
              <div className="space-y-6 flex-1">
                <div>
                  <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-2 mb-1.5">
                    <Mail className="w-4 h-4 text-slate-400" /> Email Address
                  </label>
                  <p className="text-slate-200 font-medium">{profile.email}</p>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-2 mb-1.5">
                    <Briefcase className="w-4 h-4 text-slate-400" /> Professional Role
                  </label>
                  <p className="text-slate-200 font-medium">Senior Support Engineer / Web Developer Trainee</p>
                </div>
                
                <div>
                  <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-2 mb-1.5">
                    <Building className="w-4 h-4 text-slate-400" /> Assigned Department
                  </label>
                  <p className="text-slate-200 font-medium">Technical Operations</p>
                </div>
              </div>

              {/* Control Layer */}
              <div className="pt-8 mt-4 border-t border-slate-800/80 flex flex-col gap-3">
                <button className="flex items-center justify-center gap-2 w-full py-3 px-4 rounded-xl bg-slate-800/50 hover:bg-slate-700/50 text-slate-200 font-medium transition-all duration-200 border border-slate-700/50">
                  <ShieldAlert className="w-4 h-4 text-slate-400" />
                  Update Security Keys
                </button>
                <button 
                  onClick={handleLogout}
                  className="flex items-center justify-center gap-2 w-full py-3 px-4 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 font-medium transition-all duration-200 border border-rose-500/20"
                >
                  <LogOut className="w-4 h-4" />
                  Initiate Global Log-Out
                </button>
              </div>

            </div>
          </div>

          {/* Right Block: Performance Analytics */}
          <div className="lg:col-span-7 flex flex-col gap-6">
            <div className="bg-slate-900/50 backdrop-blur-md border border-slate-800/80 rounded-2xl p-6 h-full flex flex-col">
              
              <h3 className="text-lg font-semibold text-white mb-6">Performance Analytics</h3>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1">
                
                {/* Metric Card 1 */}
                <div className="bg-[#0A0E1A]/50 border border-slate-800/60 rounded-xl p-5 flex flex-col justify-center">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 rounded-lg bg-emerald-500/10 flex items-center justify-center">
                      <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                    </div>
                    <span className="text-sm font-medium text-slate-400">Total Tickets Resolved</span>
                  </div>
                  <div className="text-4xl font-bold text-white tracking-tight">{profile.stats?.closedTickets ?? 0}</div>
                  <div className="mt-2 text-xs text-emerald-400 font-medium">+12% from last month</div>
                </div>

                {/* Metric Card 2 */}
                <div className="bg-[#0A0E1A]/50 border border-slate-800/60 rounded-xl p-5 flex flex-col justify-center">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 rounded-lg bg-blue-500/10 flex items-center justify-center">
                      <Timer className="w-5 h-5 text-blue-400" />
                    </div>
                    <span className="text-sm font-medium text-slate-400">Avg Resolution Speed</span>
                  </div>
                  <div className="text-4xl font-bold text-white tracking-tight">14.5<span className="text-xl text-slate-500 ml-1">min</span></div>
                  <div className="mt-2 text-xs text-blue-400 font-medium">Faster than global average</div>
                </div>

                {/* Metric Card 3 */}
                <div className="bg-[#0A0E1A]/50 border border-slate-800/60 rounded-xl p-5 flex flex-col justify-center sm:col-span-2">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 rounded-lg bg-rose-500/10 flex items-center justify-center">
                      <Activity className="w-5 h-5 text-rose-400" />
                    </div>
                    <span className="text-sm font-medium text-slate-400">Active Concurrent Sessions</span>
                  </div>
                  <div className="text-4xl font-bold text-white tracking-tight flex items-baseline gap-3">
                    {profile.stats?.openTickets ?? 0}
                    <div className="flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse"></span>
                      <span className="text-sm text-rose-400 font-medium">Live</span>
                    </div>
                  </div>
                </div>

              </div>
              
            </div>
          </div>

        </div>
      </div>
    </main>
  );
}
