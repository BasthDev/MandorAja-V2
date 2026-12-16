import React from 'react';
import { AlertCircle } from 'lucide-react';
import PaymentProofThumb from '../components/PaymentProofThumb';
import { STATUS_META, type PaymentRow, type ProjectRow, type QuotationRow } from '../lib/types';

export default function PaymentsPage({
  quotations,
  projects,
  payments,
  feeConfig,
  setFeeConfig,
  onPublishRab,
  onVerifyPayment,
  onRejectPayment,
}: {
  quotations: QuotationRow[];
  projects: ProjectRow[];
  payments: PaymentRow[];
  feeConfig: Record<string, { type: 'percentage' | 'flat'; value: number }>;
  setFeeConfig: React.Dispatch<
    React.SetStateAction<Record<string, { type: 'percentage' | 'flat'; value: number }>>
  >;
  onPublishRab: (q: QuotationRow) => void;
  onVerifyPayment: (pay: PaymentRow) => void;
  onRejectPayment: (pay: PaymentRow) => void;
}) {
  const pendingQuotations = quotations.filter((q) => !q.admin_approved);
  const pendingPayments = payments.filter((p) => p.status === 'pending_verification');
  const awaitingDp = projects.filter((p) => p.status === 'awaiting_dp');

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
          <h2>Antrean Verifikasi DP</h2>
        </div>
        <div className="divide-y divide-slate-100">
          {pendingPayments.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">Tidak ada bukti DP yang menunggu verifikasi.</p>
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
                      Verifikasi & Mulai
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
              Menunggu Upload Bukti dari Client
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
      </div>
    </div>
  );
}
