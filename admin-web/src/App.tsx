import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import type { Session } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import {
  DEMO_PROJECTS,
  DEMO_USERS,
  type PaymentRow,
  type ProfileRow,
  type ProjectRow,
  type ProjectStatus,
  type QuotationRow,
  type TabKey,
  type DailyLogRow,
  type ExpenseRow,
} from './lib/types';
import Sidebar from './components/Sidebar';
import TopBar from './components/TopBar';
import ProjectDetailModal from './components/ProjectDetailModal';
import LoginPage from './pages/LoginPage';
import OverviewPage from './pages/OverviewPage';
import ProjectsPage from './pages/ProjectsPage';
import PaymentsPage from './pages/PaymentsPage';
import UsersPage from './pages/UsersPage';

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
  const [expenses, setExpenses] = useState<ExpenseRow[]>([]);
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
      const [{ data: projData }, { data: profData }, { data: quotData }, { data: logData }, { data: payData }, { data: expData }] = await Promise.all([
        supabase.from('projects').select('*').order('created_at', { ascending: false }),
        supabase.from('profiles').select('*').order('created_at', { ascending: false }),
        supabase.from('quotations').select('*').order('created_at', { ascending: false }),
        supabase.from('project_logs').select('*').order('created_at', { ascending: false }),
        supabase.from('payments').select('*').order('created_at', { ascending: false }),
        supabase.from('project_expenses').select('*').order('created_at', { ascending: false }),
      ]);
      if (projData) setProjects(projData as ProjectRow[]);
      if (profData) setUsers(profData as ProfileRow[]);
      if (quotData) setQuotations(quotData as QuotationRow[]);
      if (logData) setDailyLogs(logData as DailyLogRow[]);
      if (payData) setPayments(payData as PaymentRow[]);
      if (expData) setExpenses(expData as ExpenseRow[]);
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

  // Auto-refresh: data hanya di-fetch sekali saat login — poll berkala +
  // refetch saat tab kembali fokus supaya pembayaran/bukti baru langsung tampil.
  useEffect(() => {
    if (!session) return;
    const interval = setInterval(() => void fetchData(), 30000);
    const onFocus = () => void fetchData();
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [session]);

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

  const handleAssignMandor = async (projectId: string, mandorId: string) => {
    // Jangan timpa surveyor_id yang sudah terisi — surveyor ≠ mandor.
    const existing = projects.find((p) => p.id === projectId);
    const surveyorUpdate = existing?.surveyor_id ? {} : { surveyor_id: mandorId };
    // Hanya pending_survey → negotiating. Status lain dipertahankan:
    // trigger state machine menolak transisi invalid (mis. in_progress → negotiating).
    const nextStatus = existing?.status === 'pending_survey' ? 'negotiating' : existing?.status;
    if (supabase) {
      const { error } = await supabase
        .from('projects')
        .update({ mandor_id: mandorId, ...surveyorUpdate, ...(nextStatus ? { status: nextStatus } : {}) })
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
      .eq('id', pay.id)
      .eq('status', 'pending_verification');
    if (payErr) {
      alert(`Gagal verifikasi pembayaran: ${payErr.message}`);
      return;
    }
    // Hanya DP (saat proyek awaiting_dp) yang memicu in_progress —
    // termin berikutnya tidak mengubah status proyek.
    const { error: projErr } = await supabase
      .from('projects')
      .update({ status: 'in_progress' })
      .eq('id', pay.project_id)
      .eq('status', 'awaiting_dp');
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
      .eq('id', pay.id)
      .eq('status', 'pending_verification');
    if (error) {
      alert(`Gagal menolak pembayaran: ${error.message}`);
      return;
    }
    await fetchData();
  };

  const handleReviewExpense = async (exp: ExpenseRow, approve: boolean) => {
    if (!supabase || !session) return;
    if (!approve && !window.confirm('Tolak pengajuan biaya ini?')) return;
    const { error } = await supabase
      .from('project_expenses')
      .update({
        status: approve ? 'approved' : 'rejected',
        approved_by: session.user.id,
        reviewed_at: new Date().toISOString(),
      })
      .eq('id', exp.id)
      .eq('status', 'pending');
    if (error) {
      alert(`Gagal memproses pengajuan: ${error.message}`);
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

    const dpAmount = Math.round(total * 0.3);
    const midAmount = Math.round(total * 0.4);
    const finalAmount = Math.max(1, total - dpAmount - midAmount);
    const updatedTerminPlan = [
      { termin_name: 'DP Awal (30%)', percent: 30, amount_idr: dpAmount },
      { termin_name: 'Termin Progres 50% (40%)', percent: 40, amount_idr: midAmount },
      { termin_name: 'Pelunasan 100% (30%)', percent: 30, amount_idr: finalAmount },
    ];

    if (supabase) {
      const { error } = await supabase
        .from('quotations')
        .update({
          base_amount: base,
          fee_type: cfg.type,
          fee_value: cfg.value,
          service_fee: serviceFee,
          total_amount: total,
          termin_plan: updatedTerminPlan,
          admin_approved: true,
          status: 'sent',
        })
        .eq('id', q.id);
      if (error) {
        alert(`Gagal menerbitkan RAB: ${error.message}`);
        return;
      }
      // Tandai quotation lain yang belum diterbitkan untuk proyek yang sama
      // sebagai superseded — hanya versi terbaru yang boleh aktif.
      await supabase
        .from('quotations')
        .update({ status: 'superseded' })
        .eq('project_id', q.project_id)
        .eq('admin_approved', false)
        .neq('id', q.id)
        .in('status', ['sent', 'revision_requested']);
      alert('RAB berhasil diterbitkan ke Client!');
      await fetchData();
    }
  };

  if (authChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F6F8] text-slate-500 text-sm">
        Memeriksa sesi admin...
      </div>
    );
  }

  if (isSupabaseConfigured && !session) {
    return (
      <LoginPage
        email={email}
        setEmail={setEmail}
        password={password}
        setPassword={setPassword}
        onSubmit={handleLogin}
        error={authError}
        loading={authLoading}
      />
    );
  }

  return (
    <div className="min-h-screen flex bg-slate-50">
      <Sidebar
        activeTab={activeTab}
        onNavigate={(tab) => {
          setActiveTab(tab);
          setSidebarOpen(false);
        }}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        adminEmail={session?.user.email ?? null}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          activeTab={activeTab}
          onOpenSidebar={() => setSidebarOpen(true)}
          search={search}
          onSearch={setSearch}
          onRefresh={fetchData}
          loading={loading}
          onLogout={handleLogout}
          showLogout={isSupabaseConfigured && !!session}
        />

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto space-y-6">
          {!isSupabaseConfigured && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 flex items-center gap-2.5 text-sm text-amber-800">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                <strong>Mode Demo aktif</strong> — data yang tampil adalah data lokal
                palsu dan tidak tersimpan ke database. Set{' '}
                <code className="text-xs bg-amber-100 px-1 rounded">VITE_SUPABASE_URL</code> &{' '}
                <code className="text-xs bg-amber-100 px-1 rounded">VITE_SUPABASE_ANON_KEY</code> di{' '}
                <code className="text-xs bg-amber-100 px-1 rounded">.env</code> untuk data live.
              </span>
            </div>
          )}
          {activeTab === 'overview' && <OverviewPage projects={projects} />}
          {activeTab === 'projects' && (
            <ProjectsPage
              projects={filteredProjects}
              mandors={mandors}
              statusFilter={statusFilter}
              setStatusFilter={setStatusFilter}
              pendingMandor={pendingMandor}
              setPendingMandor={setPendingMandor}
              onAssignMandor={handleAssignMandor}
              onSelectProject={setSelectedProject}
            />
          )}
          {activeTab === 'payments' && (
            <PaymentsPage
              quotations={quotations}
              projects={projects}
              payments={payments}
              expenses={expenses}
              users={users}
              feeConfig={feeConfig}
              setFeeConfig={setFeeConfig}
              onPublishRab={handlePublishRab}
              onVerifyPayment={handleVerifyPayment}
              onRejectPayment={handleRejectPayment}
              onReviewExpense={handleReviewExpense}
            />
          )}
          {activeTab === 'users' && <UsersPage users={users} />}
        </main>
      </div>

      {selectedProject && (
        <ProjectDetailModal
          project={selectedProject}
          quotations={quotations}
          dailyLogs={dailyLogs}
          payments={payments}
          expenses={expenses}
          users={users}
          onReviewExpense={handleReviewExpense}
          onClose={() => setSelectedProject(null)}
        />
      )}
    </div>
  );
}
