import type { ReactNode } from 'react';
import { X, MapPin, User, HardHat, FileText, Image as ImageIcon, Wallet, Banknote, Receipt } from 'lucide-react';
import StorageGallery from './StorageGallery';
import PaymentProofThumb from './PaymentProofThumb';
import {
  EXPENSE_TYPE_LABEL,
  STATUS_META,
  type DailyLogRow,
  type ExpenseRow,
  type PaymentRow,
  type ProfileRow,
  type ProjectRow,
  type QuotationRow,
} from '../lib/types';

const PAYMENT_STATUS_META: Record<string, { label: string; cls: string }> = {
  unpaid: { label: 'Belum Bayar', cls: 'bg-slate-100 text-slate-600 border-slate-200' },
  pending_verification: { label: 'Menunggu Verifikasi', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  verified: { label: 'Terverifikasi', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  rejected: { label: 'Ditolak', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  refunded: { label: 'Refund', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  cancelled: { label: 'Dibatalkan', cls: 'bg-slate-100 text-slate-500 border-slate-200' },
};

function SectionTitle({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
      <span className="text-slate-400">{icon}</span>
      {children}
    </h3>
  );
}

const QUOTATION_STATUS_META: Record<string, { label: string; cls: string }> = {
  sent: { label: 'Terkirim ke Klien', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  approved: { label: 'Disetujui Klien', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  revision_requested: { label: 'Revisi Diminta', cls: 'bg-violet-50 text-violet-700 border-violet-200' },
  superseded: { label: 'Digantikan', cls: 'bg-slate-100 text-slate-500 border-slate-200' },
  cancelled: { label: 'Dibatalkan', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
};

const EXPENSE_STATUS_META: Record<string, { label: string; cls: string }> = {
  pending: { label: 'Menunggu', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  approved: { label: 'Disetujui', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  rejected: { label: 'Ditolak', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
};

export default function ProjectDetailModal({
  project,
  quotations,
  dailyLogs,
  payments,
  expenses,
  users,
  onReviewExpense,
  onClose,
}: {
  project: ProjectRow;
  quotations: QuotationRow[];
  dailyLogs: DailyLogRow[];
  payments: PaymentRow[];
  expenses: ExpenseRow[];
  users: ProfileRow[];
  onReviewExpense?: (exp: ExpenseRow, approve: boolean) => void;
  onClose: () => void;
}) {
  // Quotation bisa punya banyak versi (revisi RAB) — selalu ambil versi terbaru.
  const projectQuotations = quotations
    .filter((item) => item.project_id === project.id)
    .sort(
      (a, b) =>
        Number(b.version ?? 0) - Number(a.version ?? 0) ||
        new Date(b.created_at ?? 0).getTime() - new Date(a.created_at ?? 0).getTime(),
    );
  const q = projectQuotations[0];
  const projLogs = dailyLogs
    .filter((l) => l.project_id === project.id)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  const projPayments = payments
    .filter((p) => p.project_id === project.id)
    .sort((a, b) => Number(a.termin_order ?? 0) - Number(b.termin_order ?? 0));
  const projExpenses = expenses.filter((e) => e.project_id === project.id);
  const surveyPhotos = project.photo_paths ?? [];

  // Rekonsiliasi kas proyek
  const danaMasuk = projPayments
    .filter((p) => p.status === 'verified')
    .reduce((s, p) => s + Number(p.amount || 0), 0);
  const biayaDisetujui = projExpenses
    .filter((e) => e.status === 'approved')
    .reduce((s, e) => s + Number(e.amount || 0), 0);
  const biayaMenunggu = projExpenses
    .filter((e) => e.status === 'pending')
    .reduce((s, e) => s + Number(e.amount || 0), 0);
  const sisaKas = danaMasuk - biayaDisetujui;
  const paguRab = q ? Number(q.total_amount || q.base_amount || 0) : 0;

  const clientName = users.find((u) => u.id === project.client_id)?.full_name;
  const mandorName = users.find((u) => u.id === project.mandor_id)?.full_name;
  const surveyorName = users.find((u) => u.id === project.surveyor_id)?.full_name;

  const infoRows: { label: string; value: ReactNode }[] = [
    { label: 'Klien', value: clientName ?? project.client_id ?? '-' },
    { label: 'Mandor', value: mandorName ?? 'Belum ditugaskan' },
    { label: 'Surveyor', value: surveyorName ?? '-' },
    {
      label: 'Tanggal Dibuat',
      value: new Date(project.created_at).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }),
    },
    {
      label: 'Koordinat',
      value:
        project.latitude != null && project.longitude != null
          ? `${Number(project.latitude).toFixed(6)}, ${Number(project.longitude).toFixed(6)}`
          : '-',
    },
    ...(project.warranty_end_date
      ? [
          {
            label: 'Garansi s/d',
            value: new Date(project.warranty_end_date).toLocaleDateString('id-ID'),
          },
        ]
      : []),
  ];

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-6 shadow-xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg font-bold text-slate-900">{project.title}</h2>
              <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${STATUS_META[project.status].badge}`}>
                {STATUS_META[project.status].label}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5" />
              {project.category} • {project.address}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Informasi Proyek */}
        <section className="space-y-3">
          <SectionTitle icon={<User className="w-4 h-4" />}>Informasi Proyek</SectionTitle>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-3 bg-slate-50 rounded-xl p-4">
            {infoRows.map((r) => (
              <div key={r.label}>
                <p className="text-[11px] font-medium text-slate-500 uppercase tracking-wide">{r.label}</p>
                <p className="text-sm font-semibold text-slate-900 mt-0.5">{r.value}</p>
              </div>
            ))}
          </div>
          {project.description && (
            <div>
              <p className="text-[11px] font-medium text-slate-500 uppercase tracking-wide mb-1">Deskripsi</p>
              <p className="text-sm text-slate-700 leading-relaxed bg-slate-50 rounded-xl p-4">
                {project.description}
              </p>
            </div>
          )}
        </section>

        {/* Foto Survei */}
        {surveyPhotos.length > 0 && (
          <section className="space-y-3">
            <SectionTitle icon={<ImageIcon className="w-4 h-4" />}>
              Foto Survei ({surveyPhotos.length})
            </SectionTitle>
            <StorageGallery bucket="project-photos" paths={surveyPhotos} thumbClass="w-24 h-24" />
          </section>
        )}

        {/* RAB */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <SectionTitle icon={<FileText className="w-4 h-4" />}>Rincian RAB & List Bahan</SectionTitle>
            {q && (
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                  Versi {q.version ?? 1}
                  {projectQuotations.length > 1 ? ` dari ${projectQuotations.length}` : ''}
                </span>
                {(() => {
                  const meta = QUOTATION_STATUS_META[q.status] ?? {
                    label: q.admin_approved ? 'Sudah Diterbitkan' : 'Menunggu Review Admin',
                    cls: q.admin_approved
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-amber-50 text-amber-700 border-amber-200',
                  };
                  return (
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${meta.cls}`}>
                      {meta.label}
                    </span>
                  );
                })()}
              </div>
            )}
          </div>
          {!q ? (
            <p className="text-sm text-slate-500 py-2">
              Belum ada RAB yang disusun Mandor untuk proyek ini.
            </p>
          ) : (
            <>
              <div className="overflow-x-auto border border-slate-200/70 rounded-xl">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200/70 text-slate-500 uppercase">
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

              {q.revision_notes && (
                <p className="text-xs text-violet-700 bg-violet-50 border border-violet-100 rounded-lg px-3 py-2">
                  <span className="font-semibold">Catatan revisi klien:</span> {q.revision_notes}
                </p>
              )}

              {(q.termin_plan ?? []).length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {(q.termin_plan ?? []).map((t, i) => (
                    <span
                      key={i}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-white border border-slate-200 text-slate-600"
                    >
                      {t.termin_name ?? t.name ?? `Termin ${i + 1}`}
                      {t.percent != null ? ` (${t.percent}%)` : ''}
                      {t.amount_idr != null
                        ? ` • Rp ${Number(t.amount_idr).toLocaleString('id-ID')}`
                        : ''}
                    </span>
                  ))}
                </div>
              )}

              <div className="bg-slate-50 rounded-xl p-4 space-y-1.5 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>RAB Modal Mandor</span>
                  <span>Rp {Number(q.base_amount || 0).toLocaleString('id-ID')}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>
                    Biaya Jasa ({q.fee_type === 'percentage' ? `${q.fee_value}%` : 'Flat'})
                    {q.estimated_days ? ` • Est. ${q.estimated_days} hari` : ''}
                  </span>
                  <span>Rp {Number(q.service_fee || 0).toLocaleString('id-ID')}</span>
                </div>
                <div className="flex justify-between font-bold text-slate-900 pt-2 border-t border-slate-200/70 text-base">
                  <span>Total Penawaran ke Client</span>
                  <span className="text-rose-600">
                    Rp {Number(q.total_amount || 0).toLocaleString('id-ID')}
                  </span>
                </div>
              </div>
            </>
          )}
        </section>

        {/* Ringkasan Kas */}
        <section className="space-y-3">
          <SectionTitle icon={<Banknote className="w-4 h-4" />}>Ringkasan Kas Proyek</SectionTitle>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-3">
              <p className="text-[11px] font-medium text-emerald-700 uppercase">Dana Masuk</p>
              <p className="text-sm font-bold text-emerald-800 mt-0.5">
                Rp {danaMasuk.toLocaleString('id-ID')}
              </p>
              <p className="text-[10px] text-emerald-600">pembayaran terverifikasi</p>
            </div>
            <div className="bg-blue-50 border border-blue-100 rounded-xl p-3">
              <p className="text-[11px] font-medium text-blue-700 uppercase">Biaya Disetujui</p>
              <p className="text-sm font-bold text-blue-800 mt-0.5">
                Rp {biayaDisetujui.toLocaleString('id-ID')}
              </p>
              <p className="text-[10px] text-blue-600">expense approved</p>
            </div>
            <div className="bg-amber-50 border border-amber-100 rounded-xl p-3">
              <p className="text-[11px] font-medium text-amber-700 uppercase">Menunggu Approval</p>
              <p className="text-sm font-bold text-amber-800 mt-0.5">
                Rp {biayaMenunggu.toLocaleString('id-ID')}
              </p>
              <p className="text-[10px] text-amber-600">expense pending</p>
            </div>
            <div className={`rounded-xl p-3 border ${sisaKas < 0 ? 'bg-rose-50 border-rose-200' : 'bg-slate-50 border-slate-200'}`}>
              <p className={`text-[11px] font-medium uppercase ${sisaKas < 0 ? 'text-rose-700' : 'text-slate-500'}`}>Sisa Kas</p>
              <p className={`text-sm font-bold mt-0.5 ${sisaKas < 0 ? 'text-rose-700' : 'text-slate-900'}`}>
                Rp {sisaKas.toLocaleString('id-ID')}
              </p>
              <p className={`text-[10px] ${sisaKas < 0 ? 'text-rose-600' : 'text-slate-400'}`}>
                {sisaKas < 0 ? 'melebihi dana masuk!' : `dari pagu Rp ${paguRab.toLocaleString('id-ID')}`}
              </p>
            </div>
          </div>
        </section>

        {/* Pembayaran */}
        <section className="space-y-3">
          <SectionTitle icon={<Wallet className="w-4 h-4" />}>Pembayaran</SectionTitle>
          {projPayments.length === 0 ? (
            <p className="text-sm text-slate-500 py-1">Belum ada tagihan pembayaran.</p>
          ) : (
            <div className="space-y-2">
              {projPayments.map((pay) => {
                const meta = PAYMENT_STATUS_META[pay.status] ?? { label: pay.status, cls: 'bg-slate-100 text-slate-600 border-slate-200' };
                return (
                  <div key={pay.id} className="flex items-center gap-4 border border-slate-200/70 rounded-xl p-3">
                    {pay.proof_image_path ? (
                      <PaymentProofThumb path={pay.proof_image_path} />
                    ) : (
                      <div className="w-16 h-16 rounded-lg bg-slate-100 flex items-center justify-center text-slate-400 text-[10px] shrink-0">
                        No Image
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-slate-900">
                        {pay.termin_name}
                      </p>
                      <p className="text-xs text-slate-500">
                        Rp {Number(pay.amount).toLocaleString('id-ID')}
                        {pay.rejection_reason ? ` • ${pay.rejection_reason}` : ''}
                        {Number(pay.upload_attempt_count ?? 0) > 0 &&
                          ` • Upload ke-${Number(pay.upload_attempt_count)}`}
                      </p>
                    </div>
                    <span className={`px-2.5 py-1 rounded-full text-xs font-medium border whitespace-nowrap ${meta.cls}`}>
                      {meta.label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Pengajuan Biaya */}
        <section className="space-y-3">
          <SectionTitle icon={<Receipt className="w-4 h-4" />}>Pengajuan Biaya Mandor</SectionTitle>
          {projExpenses.length === 0 ? (
            <p className="text-sm text-slate-500 py-1">Belum ada pengajuan biaya.</p>
          ) : (
            <div className="space-y-2">
              {projExpenses.map((exp) => {
                const meta = EXPENSE_STATUS_META[exp.status] ?? {
                  label: exp.status,
                  cls: 'bg-slate-100 text-slate-600 border-slate-200',
                };
                const mandor = users.find((u) => u.id === exp.requested_by);
                return (
                  <div
                    key={exp.id}
                    className="flex items-center gap-4 border border-slate-200/70 rounded-xl p-3"
                  >
                    {exp.receipt_path ? (
                      <StorageGallery
                        bucket="expense-receipts"
                        paths={[exp.receipt_path]}
                        thumbClass="w-16 h-16"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-lg bg-slate-100 flex items-center justify-center text-slate-400 text-[10px] shrink-0">
                        No Struk
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-slate-900">
                        {EXPENSE_TYPE_LABEL[exp.expense_type] ?? exp.expense_type} • Rp{' '}
                        {Number(exp.amount).toLocaleString('id-ID')}
                      </p>
                      <p className="text-xs text-slate-500">
                        {mandor?.full_name ?? 'Mandor'}
                        {exp.reviewed_at
                          ? ` • direview ${new Date(exp.reviewed_at).toLocaleDateString('id-ID')}`
                          : ''}
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5 line-clamp-1">{exp.description}</p>
                    </div>
                    {exp.status === 'pending' && onReviewExpense ? (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => onReviewExpense(exp, false)}
                          className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold rounded-lg transition"
                        >
                          Tolak
                        </button>
                        <button
                          onClick={() => onReviewExpense(exp, true)}
                          className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg transition"
                        >
                          Setujui
                        </button>
                      </div>
                    ) : (
                      <span className={`px-2.5 py-1 rounded-full text-xs font-medium border whitespace-nowrap ${meta.cls}`}>
                        {meta.label}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Riwayat Progres */}
        <section className="space-y-3">
          <SectionTitle icon={<HardHat className="w-4 h-4" />}>Riwayat Progres Lapangan</SectionTitle>
          {projLogs.length === 0 ? (
            <p className="text-sm text-slate-500 py-1">Belum ada laporan progres.</p>
          ) : (
            <div className="border-l-2 border-slate-200/70 ml-2 space-y-4">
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
                      {new Date(log.created_at).toLocaleString('id-ID', {
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">{log.notes}</p>
                  {(log.photo_paths ?? []).length > 0 && (
                    <div className="mt-2">
                      <StorageGallery
                        bucket="project-photos"
                        paths={log.photo_paths ?? []}
                        thumbClass="w-16 h-16"
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
