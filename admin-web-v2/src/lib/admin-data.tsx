import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/auth';
import {
  DEMO_PROJECTS,
  DEMO_USERS,
  type DailyLogRow,
  type ExpenseRow,
  type PaymentRow,
  type ProfileRow,
  type ProjectRow,
  type ProjectStatus,
  type QuotationRow,
} from '@/lib/types';

export interface FeeConfig {
  type: 'percentage' | 'flat';
  value: number;
}

interface AdminDataState {
  projects: ProjectRow[];
  users: ProfileRow[];
  quotations: QuotationRow[];
  payments: PaymentRow[];
  expenses: ExpenseRow[];
  dailyLogs: DailyLogRow[];
  loading: boolean;
  refresh: () => Promise<void>;
  assignMandor: (projectId: string, mandorId: string) => Promise<void>;
  verifyPayment: (pay: PaymentRow) => Promise<void>;
  rejectPayment: (pay: PaymentRow) => Promise<void>;
  reviewExpense: (exp: ExpenseRow, approve: boolean) => Promise<void>;
  publishRab: (q: QuotationRow, cfg: FeeConfig) => Promise<void>;
}

const AdminDataContext = createContext<AdminDataState | null>(null);

export function AdminDataProvider({ children }: { children: ReactNode }) {
  const { session, isDemo } = useAuth();
  const demo = isDemo || !isSupabaseConfigured;

  const [projects, setProjects] = useState<ProjectRow[]>(demo ? DEMO_PROJECTS : []);
  const [users, setUsers] = useState<ProfileRow[]>(demo ? DEMO_USERS : []);
  const [quotations, setQuotations] = useState<QuotationRow[]>([]);
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [expenses, setExpenses] = useState<ExpenseRow[]>([]);
  const [dailyLogs, setDailyLogs] = useState<DailyLogRow[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchData = useCallback(async () => {
    if (!supabase || !session) return;
    setLoading(true);
    try {
      const [
        { data: projData },
        { data: profData },
        { data: quotData },
        { data: logData },
        { data: payData },
        { data: expData },
      ] = await Promise.all([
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
  }, [session]);

  useEffect(() => {
    if (demo) return;
    void fetchData();
  }, [demo, fetchData]);

  // Auto-refresh: poll berkala + refetch saat tab kembali fokus supaya
  // pembayaran/bukti baru langsung tampil tanpa reload manual.
  useEffect(() => {
    if (demo || !session) return;
    const interval = setInterval(() => void fetchData(), 30000);
    const onFocus = () => void fetchData();
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [demo, session, fetchData]);

  const assignMandor = useCallback(
    async (projectId: string, mandorId: string) => {
      const existing = projects.find((p) => p.id === projectId);
      // Jangan timpa surveyor_id yang sudah terisi — surveyor ≠ mandor.
      const surveyorUpdate = existing?.surveyor_id ? {} : { surveyor_id: mandorId };
      // Hanya pending_survey → negotiating. Status lain dipertahankan:
      // trigger state machine menolak transisi invalid (mis. in_progress → negotiating).
      const nextStatus: ProjectStatus | undefined =
        existing?.status === 'pending_survey' ? 'negotiating' : existing?.status;
      if (supabase && session) {
        const { error } = await supabase
          .from('projects')
          .update({
            mandor_id: mandorId,
            ...surveyorUpdate,
            ...(nextStatus ? { status: nextStatus } : {}),
          })
          .eq('id', projectId);
        if (error) throw new Error(`Gagal menugaskan mandor: ${error.message}`);
        await fetchData();
      } else {
        setProjects((prev) =>
          prev.map((p) =>
            p.id === projectId
              ? { ...p, mandor_id: mandorId, status: nextStatus ?? p.status }
              : p,
          ),
        );
      }
    },
    [projects, session, fetchData],
  );

  const verifyPayment = useCallback(
    async (pay: PaymentRow) => {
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
      if (payErr) throw new Error(`Gagal verifikasi pembayaran: ${payErr.message}`);
      // Hanya DP (saat proyek awaiting_dp) yang memicu in_progress —
      // termin berikutnya tidak mengubah status proyek.
      const { error: projErr } = await supabase
        .from('projects')
        .update({ status: 'in_progress' })
        .eq('id', pay.project_id)
        .eq('status', 'awaiting_dp');
      if (projErr) {
        throw new Error(
          `Pembayaran terverifikasi, tapi gagal update status proyek: ${projErr.message}`,
        );
      }
      await fetchData();
    },
    [session, fetchData],
  );

  const rejectPayment = useCallback(
    async (pay: PaymentRow) => {
      if (!supabase) return;
      const reason = window.prompt('Alasan penolakan bukti transfer:', '');
      if (reason === null) return;
      const { error } = await supabase
        .from('payments')
        .update({ status: 'rejected', rejection_reason: reason || null })
        .eq('id', pay.id)
        .eq('status', 'pending_verification');
      if (error) throw new Error(`Gagal menolak pembayaran: ${error.message}`);
      await fetchData();
    },
    [fetchData],
  );

  const reviewExpense = useCallback(
    async (exp: ExpenseRow, approve: boolean) => {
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
      if (error) throw new Error(`Gagal memproses pengajuan: ${error.message}`);
      await fetchData();
    },
    [session, fetchData],
  );

  const publishRab = useCallback(
    async (q: QuotationRow, cfg: FeeConfig) => {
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
        if (error) throw new Error(`Gagal menerbitkan RAB: ${error.message}`);
        // Tandai quotation lain yang belum diterbitkan untuk proyek yang sama
        // sebagai superseded — hanya versi terbaru yang boleh aktif.
        await supabase
          .from('quotations')
          .update({ status: 'superseded' })
          .eq('project_id', q.project_id)
          .eq('admin_approved', false)
          .neq('id', q.id)
          .in('status', ['sent', 'revision_requested']);
        await fetchData();
      }
    },
    [fetchData],
  );

  const value = useMemo<AdminDataState>(
    () => ({
      projects,
      users,
      quotations,
      payments,
      expenses,
      dailyLogs,
      loading,
      refresh: fetchData,
      assignMandor,
      verifyPayment,
      rejectPayment,
      reviewExpense,
      publishRab,
    }),
    [
      projects,
      users,
      quotations,
      payments,
      expenses,
      dailyLogs,
      loading,
      fetchData,
      assignMandor,
      verifyPayment,
      rejectPayment,
      reviewExpense,
      publishRab,
    ],
  );

  return <AdminDataContext.Provider value={value}>{children}</AdminDataContext.Provider>;
}

export function useAdminData() {
  const ctx = useContext(AdminDataContext);
  if (!ctx) throw new Error('useAdminData harus dipakai di dalam AdminDataProvider');
  return ctx;
}
