export type TabKey = 'overview' | 'projects' | 'payments' | 'users';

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
  status: 'unpaid' | 'pending_verification' | 'verified' | 'rejected' | 'refunded' | 'cancelled' | string;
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

export const STATUS_META: Record<ProjectStatus, { label: string; badge: string }> = {
  pending_survey: { label: 'Menunggu Survei', badge: 'bg-amber-50 text-amber-700 border-amber-200' },
  negotiating: { label: 'Negosiasi RAB', badge: 'bg-blue-50 text-blue-700 border-blue-200' },
  awaiting_dp: { label: 'Menunggu DP', badge: 'bg-purple-50 text-purple-700 border-purple-200' },
  in_progress: { label: 'Sedang Berjalan', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  completed: { label: 'Selesai', badge: 'bg-slate-100 text-slate-700 border-slate-200' },
  cancelled: { label: 'Dibatalkan', badge: 'bg-rose-50 text-rose-700 border-rose-200' },
};

export const DEMO_PROJECTS: ProjectRow[] = [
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

export const DEMO_USERS: ProfileRow[] = [
  { id: 'USR-001', full_name: 'Budi Santoso', phone: '081234567890', role: 'client', created_at: new Date().toISOString() },
  { id: 'MND-001', full_name: 'Pak Slamet (Mandor)', phone: '081298765432', role: 'mandor', created_at: new Date().toISOString() },
  { id: 'MND-002', full_name: 'Pak Joko (Mandor)', phone: '081345678901', role: 'mandor', created_at: new Date().toISOString() },
  { id: 'ADM-001', full_name: 'Admin MandorAja', phone: '081111222333', role: 'admin', created_at: new Date().toISOString() },
];

export interface ExpenseRow {
  id: string;
  project_id: string;
  requested_by: string;
  expense_type: 'material' | 'labor_wage' | 'operational' | string;
  description: string;
  amount: number;
  receipt_path: string | null;
  status: 'pending' | 'approved' | 'rejected' | string;
  approved_by?: string | null;
  reviewed_at?: string | null;
  created_at: string;
}

export const EXPENSE_TYPE_LABEL: Record<string, string> = {
  material: 'Material',
  labor_wage: 'Upah',
  operational: 'Operasional',
};
