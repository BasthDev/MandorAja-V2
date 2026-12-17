import React from 'react';
import { AlertCircle, Receipt } from 'lucide-react';
import PaymentProofThumb from '../components/PaymentProofThumb';
import StorageGallery from '../components/StorageGallery';
import {
  EXPENSE_TYPE_LABEL,
  STATUS_META,
  type ExpenseRow,
  type PaymentRow,
  type ProfileRow,
  type ProjectRow,
  type QuotationRow,
} from '../lib/types';

export default function PaymentsPage({
  quotations,
  projects,
  payments,
  expenses,
  users,
  feeConfig,
  setFeeConfig,
  onPublishRab,
  onVerifyPayment,
  onRejectPayment,
  onReviewExpense,
}: {
  quotations: QuotationRow[];
  projects: ProjectRow[];
  payments: PaymentRow[];
  expenses: ExpenseRow[];
  users: ProfileRow[];
  feeConfig: Record<string, { type: 'percentage' | 'flat'; value: number }>;
  setFeeConfig: React.Dispatch<
    React.SetStateAction<Record<string, { type: 'percentage' | 'flat'; value: number }>>
  >;
  onPublishRab: (q: QuotationRow) => void;
  onVerifyPayment: (pay: PaymentRow) => void;
  onRejectPayment: (pay: PaymentRow) => void;
  onReviewExpense: (exp: ExpenseRow, approve: boolean) => void;
}) {
  const pendingQuotations = quotations.filter(
    (q) =>
      !q.admin_approved &&
      q.status !== 'superseded' &&
      q.status !== 'cancelled' &&
      q.status !== 'approved',
  );
  const pendingPayments = payments.filter((p) => p.status === 'pending_verification');
  const awaitingDp = projects.filter((p) => p.status === 'awaiting_dp');
  const pendingExpenses = expenses.filter((e) => e.status === 'pending');
  const unpaidTermin = payments.filter(
    (pay) =>
      pay.status === 'unpaid' &&
      projects.some(
        (p) => p.id === pay.project_id && (p.status === 'in_progress' || p.status === 'completed'),
      ),
  );

  return (
    <div className="space-y-6">
      {/* Review RAB & Setup Jasa */}
      <div className="bg-white rounded-2xl border border-slate-200/70 p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-2 text-slate-900 font-semibold">
          <AlertCircle className="w-5 h-5 text-blue-600" />
          <h2>Review RAB Mandor & Setup Harga Jasa</h2>
        </div>
        {pendingQuotations.length === 0 ? (
          <p className="text-sm text-slate-500 py-4 text-center">
            Belum ada RAB baru dari Mandor yang menunggu review.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {pendingQuotations.map((q) => {
              const proj = projects.find((p) => p.id === q.project_id);
              const cfg = feeConfig[q.id] ?? { type: 'percentage', value: 15 };
              const base = Number(q.base_amount || q.total_amount || 0);
              const serviceFee =
                cfg.type === 'percentage'
                  ? Math.round((base * cfg.value) / 100)
                  : Math.round(cfg.value);
              const total = base + serviceFee;
              const isRevision = q.status === 'revision_requested' || Number(q.version ?? 1) > 1;

              return (
                <div key={q.id} className="py-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-900 flex items-center gap-2 flex-wrap">
                        {proj?.title ?? q.project_id}
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                          Versi {q.version ?? 1}
                        </span>
                        {isRevision && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-violet-50 text-violet-700 border border-violet-200">
                            Hasil Revisi
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-slate-500">
                        RAB Modal Mandor: Rp {base.toLocaleString('id-ID')}
                        {q.estimated_days ? ` • Est. ${q.estimated_days} hari` : ''}
                      </p>
                      {q.revision_notes && (
                        <p className="text-xs text-violet-700 bg-violet-50 border border-violet-100 rounded-lg px-2.5 py-1.5 mt-1.5 inline-block">
                          Catatan revisi klien: {q.revision_notes}
                        </p>
                      )}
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
                      onClick={() => onPublishRab(q)}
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
      <div className="bg-white rounded-2xl border border-slate-200/70 p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-2 text-slate-900 font-semibold">
          <AlertCircle className="w-5 h-5 text-purple-600" />
          <h2>Verifikasi Pembayaran Termin</h2>
        </div>
        <div className="divide-y divide-slate-100">
          {pendingPayments.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">Tidak ada bukti pembayaran yang menunggu verifikasi.</p>
          ) : (
            pendingPayments.map((pay) => {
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
                        {Number(pay.upload_attempt_count ?? 0) > 0 &&
                          ` • Upload ke-${Number(pay.upload_attempt_count)}`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => onRejectPayment(pay)}
                      className="px-3.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold rounded-lg transition"
                    >
                      Tolak
                    </button>
                    <button
                      onClick={() => onVerifyPayment(pay)}
                      className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg transition"
                    >
                      {pay.termin_order === 1 ? 'Verifikasi & Mulai' : 'Verifikasi'}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {awaitingDp.length > 0 && (
          <div className="pt-3 border-t border-slate-100">
            <p className="text-xs font-semibold text-slate-500 uppercase mb-2">
              Menunggu Upload Bukti DP dari Client
            </p>
            <div className="space-y-2">
              {awaitingDp.map((p) => (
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

        {unpaidTermin.length > 0 && (
          <div className="pt-3 border-t border-slate-100">
            <p className="text-xs font-semibold text-slate-500 uppercase mb-2">
              Termin Belum Dibayar Client
            </p>
            <div className="space-y-2">
              {unpaidTermin.map((pay) => {
                const proj = projects.find((p) => p.id === pay.project_id);
                return (
                  <div key={pay.id} className="flex items-center justify-between text-sm">
                    <span className="text-slate-700 truncate">
                      {proj?.title ?? pay.project_id} — {pay.termin_name}
                    </span>
                    <span className="text-xs font-semibold text-slate-500 shrink-0 ml-2">
                      Rp {Number(pay.amount).toLocaleString('id-ID')}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Pengajuan Biaya Mandor */}
      <div className="bg-white rounded-2xl border border-slate-200/70 p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-2 text-slate-900 font-semibold">
          <Receipt className="w-5 h-5 text-amber-600" />
          <h2>Pengajuan Biaya Mandor</h2>
        </div>
        {pendingExpenses.length === 0 ? (
          <p className="text-sm text-slate-500 py-4 text-center">
            Tidak ada pengajuan biaya yang menunggu persetujuan.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {pendingExpenses.map((exp) => {
              const proj = projects.find((p) => p.id === exp.project_id);
              const mandor = users.find((u) => u.id === exp.requested_by);
              return (
                <div key={exp.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-4 min-w-0">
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
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 truncate">
                        {proj?.title ?? exp.project_id}
                      </p>
                      <p className="text-xs text-slate-500">
                        {EXPENSE_TYPE_LABEL[exp.expense_type] ?? exp.expense_type} •{' '}
                        {mandor?.full_name ?? 'Mandor'} • Rp{' '}
                        {Number(exp.amount).toLocaleString('id-ID')}
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5 line-clamp-1">
                        {exp.description}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => onReviewExpense(exp, false)}
                      className="px-3.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold rounded-lg transition"
                    >
                      Tolak
                    </button>
                    <button
                      onClick={() => onReviewExpense(exp, true)}
                      className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg transition"
                    >
                      Setujui
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
