export type ProjectStatus =
  | 'pending_survey'
  | 'negotiating'
  | 'awaiting_dp'
  | 'in_progress'
  | 'completed'
  | 'cancelled';

export interface ProjectRow {
  id: string;
  title: string;
  category: string;
  address: string;
  description?: string | null;
  status: ProjectStatus;
  client_id?: string | null;
  surveyor_id?: string | null;
  mandor_id: string | null;
  latitude?: number | null;
  longitude?: number | null;
  photo_paths?: string[] | null;
  warranty_end_date?: string | null;
  created_at: string;
}

export interface ProfileRow {
  id: string;
  full_name: string | null;
  phone: string | null;
  role: 'client' | 'mandor' | 'admin';
  created_at: string;
}

export interface DailyLogRow {
  id: string;
  project_id: string;
  mandor_id: string | null;
  notes: string;
  progress_percentage: number;
  photo_paths?: string[] | null;
  created_at: string;
}

export interface PaymentRow {
  id: string;
  project_id: string;
  quotation_id: string;
  termin_order: number;
  termin_name: string;
  amount: number;
  proof_image_path: string | null;
  upload_attempt_count?: number;
  status: string;
  rejection_reason: string | null;
  refund_notes?: string | null;
  verified_by?: string | null;
  verified_at?: string | null;
  created_at?: string;
}

export interface QuotationItem {
  division?: string | null;
  description: string;
  spec?: string | null;
  cost_type?: string;
  volume: number;
  unit: string;
  unit_price: number;
  total_price: number;
  weight_percent?: number;
}

export interface TerminPlanItem {
  termin_name?: string;
  name?: string;
  percent?: number;
  amount_idr?: number;
}

export interface QuotationRow {
  id: string;
  project_id: string;
  version?: number;
  base_amount: number;
  fee_type: 'percentage' | 'flat';
  fee_value: number;
  service_fee: number;
  total_amount: number;
  termin_plan?: TerminPlanItem[] | null;
  estimated_days?: number | null;
  revision_notes?: string | null;
  admin_approved: boolean;
  status: string;
  created_at?: string;
  items?: QuotationItem[];
}

export const PROJECT_STATUS_KEYS: ProjectStatus[] = [
  'pending_survey',
  'negotiating',
  'awaiting_dp',
  'in_progress',
  'completed',
  'cancelled',
];

export const STATUS_BADGE: Record<ProjectStatus, string> = {
  pending_survey: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/20',
  negotiating: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/10 dark:text-blue-400 dark:border-blue-500/20',
  awaiting_dp: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-500/10 dark:text-purple-400 dark:border-purple-500/20',
  in_progress: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20',
  completed: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-white/5 dark:text-gray-300 dark:border-white/10',
  cancelled: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/20',
};

export interface ExpenseRow {
  id: string;
  project_id: string;
  requested_by: string;
  expense_type: string;
  description: string;
  amount: number;
  receipt_path: string | null;
  status: string;
  approved_by?: string | null;
  reviewed_at?: string | null;
  created_at: string;
}

export const EXPENSE_TYPE_KEYS = ['material', 'labor_wage', 'operational'] as const;

export const PAYMENT_STATUS_BADGE: Record<string, string> = {
  unpaid: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-white/5 dark:text-gray-400 dark:border-white/10',
  pending_verification:
    'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/20',
  verified:
    'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20',
  rejected:
    'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/20',
  refunded:
    'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/10 dark:text-blue-400 dark:border-blue-500/20',
  cancelled:
    'bg-slate-100 text-slate-500 border-slate-200 dark:bg-white/5 dark:text-gray-500 dark:border-white/10',
};

export const QUOTATION_STATUS_BADGE: Record<string, string> = {
  sent: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/10 dark:text-blue-400 dark:border-blue-500/20',
  approved:
    'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20',
  revision_requested:
    'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-500/10 dark:text-violet-400 dark:border-violet-500/20',
  superseded:
    'bg-slate-100 text-slate-500 border-slate-200 dark:bg-white/5 dark:text-gray-500 dark:border-white/10',
  cancelled:
    'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/20',
};

export const EXPENSE_STATUS_BADGE: Record<string, string> = {
  pending:
    'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/20',
  approved:
    'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20',
  rejected:
    'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/20',
};

export const DEMO_PROJECTS: ProjectRow[] = [
  {
    id: 'demo-1',
    title: 'Renovasi Dapur & Ruang Makan',
    category: 'Renovasi Interior',
    address: 'Jl. Kemang Raya No. 12, Jakarta Selatan',
    status: 'pending_survey',
    mandor_id: null,
    created_at: new Date().toISOString(),
  },
  {
    id: 'demo-2',
    title: 'Perbaikan Atap Bocor & Plafon',
    category: 'Atap & Plafon',
    address: 'Jl. Sudirman No. 45, Bandung',
    status: 'awaiting_dp',
    mandor_id: 'demo-mandor-1',
    created_at: new Date(Date.now() - 86400000).toISOString(),
  },
  {
    id: 'demo-3',
    title: 'Pembangunan Kanopi Carport',
    category: 'Eksterior',
    address: 'Perumahan Bintaro Jaya Sektor 9',
    status: 'in_progress',
    mandor_id: 'demo-mandor-2',
    created_at: new Date(Date.now() - 172800000).toISOString(),
  },
];

export const DEMO_USERS: ProfileRow[] = [
  { id: 'demo-client-1', full_name: 'Budi Santoso', phone: '081234567890', role: 'client', created_at: new Date().toISOString() },
  { id: 'demo-mandor-1', full_name: 'Pak Slamet (Mandor)', phone: '081298765432', role: 'mandor', created_at: new Date().toISOString() },
  { id: 'demo-mandor-2', full_name: 'Pak Joko (Mandor)', phone: '081345678901', role: 'mandor', created_at: new Date().toISOString() },
];
