import React from 'react';
import { STATUS_META, type ProfileRow, type ProjectRow, type ProjectStatus } from '../lib/types';

export default function ProjectsPage({
  projects,
  mandors,
  statusFilter,
  setStatusFilter,
  pendingMandor,
  setPendingMandor,
  onAssignMandor,
  onSelectProject,
}: {
  projects: ProjectRow[];
  mandors: ProfileRow[];
  statusFilter: ProjectStatus | 'all';
  setStatusFilter: (s: ProjectStatus | 'all') => void;
  pendingMandor: Record<string, string>;
  setPendingMandor: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  onAssignMandor: (projectId: string, mandorId: string) => void;
  onSelectProject: (p: ProjectRow) => void;
}) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200/70 shadow-xs overflow-hidden">
      <div className="p-4 border-b border-slate-200/70 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(['all', 'pending_survey', 'negotiating', 'awaiting_dp', 'in_progress', 'completed', 'cancelled'] as const).map((st) => (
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
            <tr className="bg-slate-50 border-b border-slate-200/70 text-xs font-semibold text-slate-500 uppercase">
              <th className="py-3 px-4">Proyek</th>
              <th className="py-3 px-4">Kategori</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4">Tugaskan Mandor</th>
              <th className="py-3 px-4">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {projects.map((p) => (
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
                          onAssignMandor(p.id, pendingMandor[p.id]);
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
                    onClick={() => onSelectProject(p)}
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
  );
}
