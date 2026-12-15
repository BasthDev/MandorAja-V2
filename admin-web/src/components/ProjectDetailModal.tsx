import React from 'react';
import { X } from 'lucide-react';
import type { DailyLogRow, ProjectRow, QuotationRow } from '../lib/types';

export default function ProjectDetailModal({
  project,
  quotations,
  dailyLogs,
  onClose,
}: {
  project: ProjectRow;
  quotations: QuotationRow[];
  dailyLogs: DailyLogRow[];
  onClose: () => void;
}) {
  const q = quotations.find((item) => item.project_id === project.id);
  const projLogs = dailyLogs.filter((l) => l.project_id === project.id);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{project.title}</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {project.category} • {project.address}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!q ? (
          <p className="text-sm text-slate-500 py-4">
            Belum ada RAB yang disusun Mandor untuk proyek ini.
          </p>
        ) : (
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
        )}

        {projLogs.length > 0 && (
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
        )}
      </div>
    </div>
  );
}
