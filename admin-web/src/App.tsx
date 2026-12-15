import React, { useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  FolderKanban,
  CreditCard,
  Users,
  Menu,
  X,
  Search,
  CheckCircle2,
  Clock,
  Hammer,
  AlertCircle,
  UserCheck,
  RefreshCw,
  LogOut,
  Lock,
} from 'lucide-react';
import type { Session } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from './lib/supabase';

type TabKey = 'overview' | 'projects' | 'payments' | 'users';
type ProjectStatus =
  | 'pending_survey'
  | 'negotiating'
  | 'awaiting_dp'
  | 'in_progress'
  | 'completed'
  | 'cancelled';

interface ProjectRow {
  id: string;
  title: string;
  category: string;
  address: string;
  status: ProjectStatus;
  mandor_id: string | null;
  created_at: string;
}

interface ProfileRow {
  id: string;
  full_name: string | null;
  phone: string | null;
  role: 'client' | 'mandor' | 'admin';
  created_at: string;
}

interface DailyLogRow {
  id: string;
  project_id: string;
  mandor_id: string | null;
  notes: string;
  progress_percentage: number;
  photo_paths?: string[] | null;
  created_at: string;
}

interface PaymentRow {
  id: string;
  project_id: string;
  quotation_id: string;
  termin_order: number;
  termin_name: string;
  amount: number;
  proof_image_path: string | null;
  status: 'unpaid' | 'pending_verification' | 'verified' | 'rejected' | string;
  rejection_reason: string | null;
  created_at?: string;
}

interface QuotationRow {
  id: string;
  project_id: string;
  base_amount: number;
  fee_type: 'percentage' | 'flat';
  fee_value: number;
  service_fee: number;
  total_amount: number;
  admin_approved: boolean;
  status: string;
  items?: {
    division?: string | null;
    description: string;
    spec?: string | null;
    cost_type?: string;
    volume: number;
    unit: string;
    unit_price: number;
    total_price: number;
    weight_percent?: number;
  }[];
}

const STATUS_META: Record<ProjectStatus, { label: string; badge: string }> = {
  pending_survey: { label: 'Menunggu Survei', badge: 'bg-amber-50 text-amber-700 border-amber-200' },
  negotiating: { label: 'Negosiasi RAB', badge: 'bg-blue-50 text-blue-700 border-blue-200' },
  awaiting_dp: { label: 'Menunggu DP', badge: 'bg-purple-50 text-purple-700 border-purple-200' },
  in_progress: { label: 'Sedang Berjalan', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  completed: { label: 'Selesai', badge: 'bg-slate-100 text-slate-700 border-slate-200' },
  cancelled: { label: 'Dibatalkan', badge: 'bg-rose-50 text-rose-700 border-rose-200' },
};

const DEMO_PROJECTS: ProjectRow[] = [
  {
    id: 'PRJ-001',
    title: 'Renovasi Dapur & Ruang Makan',
    category: 'Renovasi Interior',
    address: 'Jl. Kemang Raya No. 12, Jakarta Selatan',
    status: 'pending_survey',
    mandor_id: null,
    created_at: new Date().toISOString(),
  },
  {
    id: 'PRJ-002',
    title: 'Perbaikan Atap Bocor & Plafon',
    category: 'Atap & Plafon',
    address: 'Jl. Sudirman No. 45, Bandung',
    status: 'awaiting_dp',
    mandor_id: 'MND-001',
    created_at: new Date(Date.now() - 86400000).toISOString(),
  },
  {
    id: 'PRJ-003',
    title: 'Pembangunan Kanopi Carport',
    category: 'Eksterior',
    address: 'Perumahan Bintaro Jaya Sektor 9',
    status: 'in_progress',
    mandor_id: 'MND-002',
    created_at: new Date(Date.now() - 172800000).toISOString(),
  },
  {
    id: 'PRJ-004',
    title: 'Pengecatan Ulang Fasad Rumah',
    category: 'Pengecatan',
    address: 'Jl. Diponegoro No. 8, Surabaya',
    status: 'completed',
    mandor_id: 'MND-001',
    created_at: new Date(Date.now() - 432000000).toISOString(),
  },
];

const DEMO_USERS: ProfileRow[] = [
  { id: 'USR-001', full_name: 'Budi Santoso', phone: '081234567890', role: 'client', created_at: new Date().toISOString() },
  { id: 'MND-001', full_name: 'Pak Slamet (Mandor)', phone: '081298765432', role: 'mandor', created_at: new Date().toISOString() },
  { id: 'MND-002', full_name: 'Pak Joko (Mandor)', phone: '081345678901', role: 'mandor', created_at: new Date().toISOString() },
  { id: 'ADM-001', full_name: 'Admin MandorAja', phone: '081111222333', role: 'admin', created_at: new Date().toISOString() },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ProjectStatus | 'all'>('all');
  const [projects, setProjects] = useState<ProjectRow[]>(isSupabaseConfigured ? [] : DEMO_PROJECTS);
  const [users, setUsers] = useState<ProfileRow[]>(isSupabaseConfigured ? [] : DEMO_USERS);
  const [quotations, setQuotations] = useState<QuotationRow[]>([]);
  const [dailyLogs, setDailyLogs] = useState<DailyLogRow[]>([]);
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [feeConfig, setFeeConfig] = useState<Record<string, { type: 'percentage' | 'flat'; value: number }>>({});
  const [loading, setLoading] = useState(false);
  const [pendingMandor, setPendingMandor] = useState<Record<string, string>>({});
  const [selectedProject, setSelectedProject] = useState<ProjectRow | null>(null);

  // Auth state
  const [session, setSession] = useState<Session | null>(null);
  const [authChecking, setAuthChecking] = useState(isSupabaseConfigured);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const fetchData = async () => {
    if (!supabase) return;
    setLoading(true);
    try {
      const [{ data: projData }, { data: profData }, { data: quotData }, { data: logData }, { data: payData }] = await Promise.all([
        supabase.from('projects').select('*').order('created_at', { ascending: false }),
        supabase.from('profiles').select('*').order('created_at', { ascending: false }),
        supabase.from('quotations').select('*').order('created_at', { ascending: false }),
        supabase.from('project_logs').select('*').order('created_at', { ascending: false }),
        supabase.from('payments').select('*').order('created_at', { ascending: false }),
      ]);
      if (projData) setProjects(projData as ProjectRow[]);
      if (profData) setUsers(profData as ProfileRow[]);
      if (quotData) setQuotations(quotData as QuotationRow[]);
      if (logData) setDailyLogs(logData as DailyLogRow[]);
      if (payData) setPayments(payData as PaymentRow[]);
    } finally {
      setLoading(false);
    }
  };

  const verifyAdmin = async (s: Session | null) => {
    if (!supabase || !s) {
      setSession(null);
      setAuthChecking(false);
      return;
    }
    const { data } = await supabase
      .from('profiles')
      .select('role, is_active')
      .eq('id', s.user.id)
      .maybeSingle();
    if (!data || data.role !== 'admin' || data.is_active !== true) {
      await supabase.auth.signOut();
      setSession(null);
      setAuthError('Akun ini bukan Admin atau tidak aktif.');
      setAuthChecking(false);
      return;
    }
    setSession(s);
    setAuthChecking(false);
    fetchData();
  };

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => verifyAdmin(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      if (newSession) verifyAdmin(newSession);
      else setSession(null);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setAuthError(null);
    setAuthLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) setAuthError(error.message);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setProjects([]);
    setUsers([]);
  };

  const mandors = useMemo(() => users.filter((u) => u.role === 'mandor'), [users]);

  const filteredProjects = useMemo(() => {
    return projects.filter((p) => {
      const matchesStatus = statusFilter === 'all' || p.status === statusFilter;
      const q = search.toLowerCase();
      const matchesSearch =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.address.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [projects, statusFilter, search]);

  const stats = useMemo(() => {
    return {
      total: projects.length,
      pending: projects.filter((p) => p.status === 'pending_survey').length,
      inProgress: projects.filter((p) => p.status === 'in_progress').length,
      completed: projects.filter((p) => p.status === 'completed').length,
    };
  }, [projects]);

  const handleAssignMandor = async (projectId: string, mandorId: string) => {
    if (supabase) {
      const { error } = await supabase
        .from('projects')
        .update({ mandor_id: mandorId, surveyor_id: mandorId, status: 'negotiating' })
        .eq('id', projectId);
      if (error) {
        alert(`Gagal menugaskan mandor: ${error.message}`);
        return;
      }
      await fetchData();
    } else {
      setProjects((prev) =>
        prev.map((p) =>
          p.id === projectId ? { ...p, mandor_id: mandorId, status: 'negotiating' } : p,
        ),
      );
    }
  };

  const handleVerifyPayment = async (pay: PaymentRow) => {
    if (!supabase || !session) return;
    const { error: payErr } = await supabase
      .from('payments')
      .update({
        status: 'verified',
        verified_by: session.user.id,
        verified_at: new Date().toISOString(),
      })
      .eq('id', pay.id);
    if (payErr) {
      alert(`Gagal verifikasi pembayaran: ${payErr.message}`);
      return;
    }
    const { error: projErr } = await supabase
      .from('projects')
      .update({ status: 'in_progress' })
      .eq('id', pay.project_id);
    if (projErr) {
      alert(`Pembayaran terverifikasi, tapi gagal update status proyek: ${projErr.message}`);
    }
    await fetchData();
  };

  const handleRejectPayment = async (pay: PaymentRow) => {
    if (!supabase) return;
    const reason = window.prompt('Alasan penolakan bukti transfer:', '');
    if (reason === null) return;
    const { error } = await supabase
      .from('payments')
      .update({ status: 'rejected', rejection_reason: reason || null })
      .eq('id', pay.id);
    if (error) {
      alert(`Gagal menolak pembayaran: ${error.message}`);
      return;
    }
    await fetchData();
  };

  const handlePublishRab = async (q: QuotationRow) => {
    const cfg = feeConfig[q.id] ?? { type: 'percentage', value: 15 };
    const base = Number(q.base_amount || q.total_amount || 0);
    const serviceFee =
      cfg.type === 'percentage' ? Math.round((base * cfg.value) / 100) : Math.round(cfg.value);
    const total = base + serviceFee;

    if (supabase) {
      const { error } = await supabase
        .from('quotations')
        .update({
          base_amount: base,
          fee_type: cfg.type,
          fee_value: cfg.value,
          service_fee: serviceFee,
          total_amount: total,
          admin_approved: true,
        })
        .eq('id', q.id);
      if (error) {
        alert(`Gagal menerbitkan RAB: ${error.message}`);
        return;
      }
      alert('RAB berhasil diterbitkan ke Client!');
      await fetchData();
    }
  };

  const navItems: { key: TabKey; label: string; icon: React.ReactNode }[] = [
    { key: 'overview', label: 'Overview', icon: <LayoutDashboard className="w-5 h-5" /> },
    { key: 'projects', label: 'Manajemen Proyek', icon: <FolderKanban className="w-5 h-5" /> },
    { key: 'payments', label: 'Verifikasi RAB & DP', icon: <CreditCard className="w-5 h-5" /> },
    { key: 'users', label: 'Pengguna & Mandor', icon: <Users className="w-5 h-5" /> },
  ];

  if (authChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-500 text-sm">
        Memeriksa sesi admin...
      </div>
    );
  }

  if (isSupabaseConfigured && !session) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8">
          <div className="flex items-center gap-3 mb-6">
            <img
              src="/logo.jpg"
              alt="MandorAja"
              className="w-10 h-10 rounded-xl object-cover"
            />
            <div>
              <h1 className="text-xl font-bold text-slate-900">MandorAja Admin</h1>
              <p className="text-xs text-slate-500">Masuk dengan akun Admin Supabase</p>
            </div>
          </div>

          {authError && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
              {authError}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@mandoraja.com"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl outline-none focus:border-rose-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl outline-none focus:border-rose-500"
              />
            </div>
            <button
              type="submit"
              disabled={authLoading}
              className="w-full py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold rounded-xl transition flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Lock className="w-4 h-4" />
              {authLoading ? 'Memproses...' : 'Masuk ke Dashboard'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-slate-900 text-white transform transition-transform duration-200 ease-in-out lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 flex items-center justify-between px-6 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <img
              src="/logo.jpg"
              alt="MandorAja"
              className="w-8 h-8 rounded-lg object-cover"
            />
            <span className="font-bold text-lg tracking-tight">MandorAja Admin</span>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="p-4 space-y-1.5">
          {navItems.map((item) => {
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                onClick={() => {
                  setActiveTab(item.key);
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  active
                    ? 'bg-rose-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                {item.icon}
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="absolute bottom-0 inset-x-0 p-4 border-t border-slate-800">
          <div className="rounded-xl bg-slate-800/80 p-3 text-xs text-slate-300">
            <p className="font-semibold text-white mb-1">
              {isSupabaseConfigured ? 'Terhubung ke Supabase' : 'Mode Demo Lokal'}
            </p>
            <p className="text-slate-400">
              {isSupabaseConfigured
                ? 'Data sinkron secara real-time.'
                : 'Set VITE_SUPABASE_URL & ANON_KEY di .env untuk data live.'}
            </p>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-lg font-semibold text-slate-900 capitalize">
              {navItems.find((n) => n.key === activeTab)?.label}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative hidden sm:block">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Cari proyek atau alamat..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 pr-4 py-1.5 text-sm bg-slate-100 border border-transparent focus:bg-white focus:border-slate-300 rounded-lg outline-none w-64 transition"
              />
            </div>
            <button
              onClick={fetchData}
              className="p-2 rounded-lg text-slate-600 hover:bg-slate-100 transition"
              title="Refresh data"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            {isSupabaseConfigured && session && (
              <button
                onClick={handleLogout}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-rose-600 hover:bg-rose-50 transition"
                title="Keluar"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">Keluar</span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto space-y-6">
          {/* OVERVIEW TAB */}
          {activeTab === 'overview' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <KpiCard title="Total Proyek" value={stats.total} icon={<FolderKanban className="w-5 h-5 text-blue-600" />} bg="bg-blue-50" />
                <KpiCard title="Menunggu Survei" value={stats.pending} icon={<Clock className="w-5 h-5 text-amber-600" />} bg="bg-amber-50" />
                <KpiCard title="Sedang Berjalan" value={stats.inProgress} icon={<Hammer className="w-5 h-5 text-emerald-600" />} bg="bg-emerald-50" />
                <KpiCard title="Proyek Selesai" value={stats.completed} icon={<CheckCircle2 className="w-5 h-5 text-slate-600" />} bg="bg-slate-100" />
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
                <h2 className="text-base font-semibold text-slate-900 mb-4">Proyek Terbaru</h2>
                <div className="divide-y divide-slate-100">
                  {projects.slice(0, 5).map((p) => (
                    <div key={p.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <p className="font-medium text-slate-900">{p.title}</p>
                        <p className="text-xs text-slate-500">{p.address}</p>
                      </div>
                      <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border w-fit ${STATUS_META[p.status].badge}`}>
                        {STATUS_META[p.status].label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* PROJECTS TAB */}
          {activeTab === 'projects' && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                  {(['all', 'pending_survey', 'negotiating', 'awaiting_dp', 'in_progress', 'completed'] as const).map((st) => (
                    <button
                      key={st}
                      onClick={() => setStatusFilter(st)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                        statusFilter === st
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {st === 'all' ? 'Semua' : STATUS_META[st].label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                      <th className="py-3 px-4">Proyek</th>
                      <th className="py-3 px-4">Kategori</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Tugaskan Mandor</th>
                      <th className="py-3 px-4">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredProjects.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50/80">
                        <td className="py-3.5 px-4">
                          <p className="font-medium text-slate-900">{p.title}</p>
                          <p className="text-xs text-slate-500">{p.address}</p>
                        </td>
                        <td className="py-3.5 px-4 text-slate-600">{p.category}</td>
                        <td className="py-3.5 px-4">
                          <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium border ${STATUS_META[p.status].badge}`}>
                            {STATUS_META[p.status].label}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2">
                            <select
                              value={pendingMandor[p.id] ?? p.mandor_id ?? ''}
                              onChange={(e) =>
                                setPendingMandor((prev) => ({ ...prev, [p.id]: e.target.value }))
                              }
                              className="text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white outline-none focus:border-rose-500"
                            >
                              <option value="">-- Pilih Mandor --</option>
                              {mandors.map((m) => (
                                <option key={m.id} value={m.id}>
                                  {m.full_name || m.id}
                                </option>
                              ))}
                            </select>
                            {pendingMandor[p.id] && pendingMandor[p.id] !== (p.mandor_id ?? '') && (
                              <button
                                onClick={() => {
                                  handleAssignMandor(p.id, pendingMandor[p.id]);
                                  setPendingMandor((prev) => {
                                    const next = { ...prev };
                                    delete next[p.id];
                                    return next;
                                  });
                                }}
                                className="px-2.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-lg transition"
                              >
                                Tugaskan
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <button
                            onClick={() => setSelectedProject(p)}
                            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium rounded-lg transition"
                          >
                            Detail
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* PAYMENTS TAB */}
          {activeTab === 'payments' && (
            <div className="space-y-6">
              {/* Review RAB & Setup Jasa */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
                <div className="flex items-center gap-2 text-slate-900 font-semibold">
                  <AlertCircle className="w-5 h-5 text-blue-600" />
                  <h2>Review RAB Mandor & Setup Harga Jasa</h2>
                </div>
                {quotations.filter((q) => !q.admin_approved).length === 0 ? (
                  <p className="text-sm text-slate-500 py-4 text-center">
                    Belum ada RAB baru dari Mandor yang menunggu review.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {quotations
                      .filter((q) => !q.admin_approved)
                      .map((q) => {
                        const proj = projects.find((p) => p.id === q.project_id);
                        const cfg = feeConfig[q.id] ?? { type: 'percentage', value: 15 };
                        const base = Number(q.base_amount || q.total_amount || 0);
                        const serviceFee =
                          cfg.type === 'percentage'
                            ? Math.round((base * cfg.value) / 100)
                            : Math.round(cfg.value);
                        const total = base + serviceFee;

                        return (
                          <div key={q.id} className="py-4 space-y-3">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                              <div>
                                <p className="font-semibold text-slate-900">
                                  {proj?.title ?? q.project_id}
                                </p>
                                <p className="text-xs text-slate-500">
                                  RAB Modal Mandor: Rp {base.toLocaleString('id-ID')}
                                </p>
                              </div>
                              <div className="text-right">
                                <p className="text-xs text-slate-500">Total ke Client</p>
                                <p className="text-base font-bold text-rose-600">
                                  Rp {total.toLocaleString('id-ID')}
                                </p>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-3 bg-slate-50 p-3 rounded-xl">
                              <select
                                value={cfg.type}
                                onChange={(e) =>
                                  setFeeConfig((prev) => ({
                                    ...prev,
                                    [q.id]: {
                                      type: e.target.value as 'percentage' | 'flat',
                                      value: cfg.value,
                                    },
                                  }))
                                }
                                className="text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
                              >
                                <option value="percentage">Persentase (%)</option>
                                <option value="flat">Flat (Rp)</option>
                              </select>
                              <input
                                type="number"
                                value={cfg.value}
                                onChange={(e) =>
                                  setFeeConfig((prev) => ({
                                    ...prev,
                                    [q.id]: {
                                      type: cfg.type,
                                      value: Number(e.target.value) || 0,
                                    },
                                  }))
                                }
                                className="w-32 text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
                                placeholder={cfg.type === 'percentage' ? '15' : '1000000'}
                              />
                              <span className="text-xs text-slate-600">
                                Jasa: <strong>Rp {serviceFee.toLocaleString('id-ID')}</strong>
                              </span>
                              <button
                                onClick={() => handlePublishRab(q)}
                                className="ml-auto px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition"
                              >
                                Terbitkan ke Client
                              </button>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>

              {/* Verifikasi DP */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
                <div className="flex items-center gap-2 text-slate-900 font-semibold">
                  <AlertCircle className="w-5 h-5 text-purple-600" />
                  <h2>Antrean Verifikasi DP</h2>
                </div>
              <div className="divide-y divide-slate-100">
                {payments.filter((p) => p.status === 'pending_verification').length === 0 ? (
                  <p className="text-sm text-slate-500 py-6 text-center">Tidak ada bukti DP yang menunggu verifikasi.</p>
                ) : (
                  payments
                    .filter((p) => p.status === 'pending_verification')
                    .map((pay) => {
                      const proj = projects.find((p) => p.id === pay.project_id);
                      return (
                        <div key={pay.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-center gap-4 min-w-0">
                            {pay.proof_image_path ? (
                              <PaymentProofThumb path={pay.proof_image_path} />
                            ) : (
                              <div className="w-16 h-16 rounded-lg bg-slate-100 flex items-center justify-center text-slate-400 text-[10px]">
                                No Image
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="font-medium text-slate-900 truncate">
                                {proj?.title ?? pay.project_id}
                              </p>
                              <p className="text-xs text-slate-500">
                                {pay.termin_name} • Rp {Number(pay.amount).toLocaleString('id-ID')}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              onClick={() => handleRejectPayment(pay)}
                              className="px-3.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold rounded-lg transition"
                            >
                              Tolak
                            </button>
                            <button
                              onClick={() => handleVerifyPayment(pay)}
                              className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg transition"
                            >
                              Verifikasi & Mulai
                            </button>
                          </div>
                        </div>
                      );
                    })
                )}
              </div>

              {projects.filter((p) => p.status === 'awaiting_dp').length > 0 && (
                <div className="pt-3 border-t border-slate-100">
                  <p className="text-xs font-semibold text-slate-500 uppercase mb-2">
                    Menunggu Upload Bukti dari Client
                  </p>
                  <div className="space-y-2">
                    {projects
                      .filter((p) => p.status === 'awaiting_dp')
                      .map((p) => (
                        <div key={p.id} className="flex items-center justify-between text-sm">
                          <span className="text-slate-700 truncate">{p.title}</span>
                          <span className={`px-2.5 py-1 rounded-full text-xs font-medium border ${STATUS_META[p.status].badge}`}>
                            {STATUS_META[p.status].label}
                          </span>
                        </div>
                      ))}
                  </div>
                </div>
              )}
              </div>
            </div>
          )}

          {/* USERS TAB */}
          {activeTab === 'users' && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                      <th className="py-3 px-4">Nama</th>
                      <th className="py-3 px-4">Telepon</th>
                      <th className="py-3 px-4">Role</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {users.map((u) => (
                      <tr key={u.id} className="hover:bg-slate-50/80">
                        <td className="py-3.5 px-4 font-medium text-slate-900 flex items-center gap-2">
                          <UserCheck className="w-4 h-4 text-slate-400" />
                          {u.full_name || 'Tanpa Nama'}
                        </td>
                        <td className="py-3.5 px-4 text-slate-600">{u.phone || '-'}</td>
                        <td className="py-3.5 px-4">
                          <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-700 uppercase">
                            {u.role}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Project Detail Modal */}
      {selectedProject && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">{selectedProject.title}</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {selectedProject.category} • {selectedProject.address}
                </p>
              </div>
              <button
                onClick={() => setSelectedProject(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {(() => {
              const q = quotations.find((item) => item.project_id === selectedProject.id);
              if (!q) {
                return (
                  <p className="text-sm text-slate-500 py-4">
                    Belum ada RAB yang disusun Mandor untuk proyek ini.
                  </p>
                );
              }
              return (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-slate-900">
                      Rincian RAB & List Bahan
                    </h3>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        q.admin_approved
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {q.admin_approved ? 'Sudah Diterbitkan ke Client' : 'Menunggu Review Admin'}
                    </span>
                  </div>

                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                          <th className="py-2.5 px-3">Uraian & Spec</th>
                          <th className="py-2.5 px-3">Vol</th>
                          <th className="py-2.5 px-3">Harga Satuan</th>
                          <th className="py-2.5 px-3 text-right">Subtotal</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {(q.items ?? []).map((it, idx) => (
                          <tr key={idx}>
                            <td className="py-2.5 px-3">
                              <p className="font-medium text-slate-900">{it.description}</p>
                              {it.spec && <p className="text-slate-500">{it.spec}</p>}
                            </td>
                            <td className="py-2.5 px-3 text-slate-600">
                              {it.volume} {it.unit}
                            </td>
                            <td className="py-2.5 px-3 text-slate-600">
                              Rp {Number(it.unit_price || 0).toLocaleString('id-ID')}
                            </td>
                            <td className="py-2.5 px-3 text-right font-semibold text-slate-900">
                              Rp {Number(it.total_price || 0).toLocaleString('id-ID')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="bg-slate-50 rounded-xl p-4 space-y-1.5 text-sm">
                    <div className="flex justify-between text-slate-600">
                      <span>RAB Modal Mandor</span>
                      <span>Rp {Number(q.base_amount || 0).toLocaleString('id-ID')}</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>
                        Biaya Jasa ({q.fee_type === 'percentage' ? `${q.fee_value}%` : 'Flat'})
                      </span>
                      <span>Rp {Number(q.service_fee || 0).toLocaleString('id-ID')}</span>
                    </div>
                    <div className="flex justify-between font-bold text-slate-900 pt-2 border-t border-slate-200 text-base">
                      <span>Total Penawaran ke Client</span>
                      <span className="text-rose-600">
                        Rp {Number(q.total_amount || 0).toLocaleString('id-ID')}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Log Stepper Riwayat Progres */}
            {(() => {
              const projLogs = dailyLogs.filter((l) => l.project_id === selectedProject.id);
              if (projLogs.length === 0) return null;
              return (
                <div className="pt-4 border-t border-slate-100">
                  <h3 className="text-sm font-semibold text-slate-900 mb-3">
                    Riwayat Progres Lapangan
                  </h3>
                  <div className="border-l-2 border-slate-200 ml-2 space-y-4">
                    {projLogs.map((log, idx) => (
                      <div key={log.id} className="relative pl-5">
                        <span
                          className={`absolute -left-[7px] top-1 w-3 h-3 rounded-full ${
                            idx === 0 ? 'bg-rose-600' : 'bg-slate-300'
                          }`}
                        />
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-bold text-rose-600">
                            Progres {log.progress_percentage}%
                          </span>
                          <span className="text-slate-400">
                            {new Date(log.created_at).toLocaleDateString('id-ID')}
                          </span>
                        </div>
                        <p className="text-xs text-slate-700 leading-relaxed">{log.notes}</p>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}

function KpiCard({
  title,
  value,
  icon,
  bg,
}: {
  title: string;
  value: number;
  icon: React.ReactNode;
  bg: string;
}) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex items-center justify-between">
      <div>
        <p className="text-xs font-medium text-slate-500">{title}</p>
        <p className="text-2xl font-bold text-slate-900 mt-1">{value}</p>
      </div>
      <div className={`w-11 h-11 rounded-xl ${bg} flex items-center justify-center`}>{icon}</div>
    </div>
  );
}

function PaymentProofThumb({ path }: { path: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    let mounted = true;
    supabase.storage
      .from('payment-proofs')
      .createSignedUrl(path, 3600)
      .then(({ data }) => {
        if (mounted) setUrl(data?.signedUrl ?? null);
      });
    return () => {
      mounted = false;
    };
  }, [path]);

  if (!url) {
    return <div className="w-16 h-16 rounded-lg bg-slate-100 animate-pulse" />;
  }
  return (
    <>
      <button onClick={() => setOpen(true)} className="shrink-0">
        <img
          src={url}
          alt="Bukti transfer"
          className="w-16 h-16 rounded-lg object-cover border border-slate-200 hover:opacity-80 transition"
        />
      </button>
      {open && (
        <div
          className="fixed inset-0 z-[60] bg-slate-900/80 flex items-center justify-center p-6"
          onClick={() => setOpen(false)}
        >
          <img
            src={url}
            alt="Bukti transfer"
            className="max-w-full max-h-full rounded-xl object-contain"
          />
        </div>
      )}
    </>
  );
}
