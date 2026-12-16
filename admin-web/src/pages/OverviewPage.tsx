import { FolderKanban, Clock, Hammer, CheckCircle2 } from 'lucide-react';
import KpiCard from '../components/KpiCard';
import { STATUS_META, type ProjectRow } from '../lib/types';

export default function OverviewPage({ projects }: { projects: ProjectRow[] }) {
  const stats = {
    total: projects.length,
    pending: projects.filter((p) => p.status === 'pending_survey').length,
    inProgress: projects.filter((p) => p.status === 'in_progress').length,
    completed: projects.filter((p) => p.status === 'completed').length,
  };

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard title="Total Proyek" value={stats.total} icon={<FolderKanban className="w-5 h-5 text-blue-600" />} bg="bg-blue-50" />
        <KpiCard title="Menunggu Survei" value={stats.pending} icon={<Clock className="w-5 h-5 text-amber-600" />} bg="bg-amber-50" />
        <KpiCard title="Sedang Berjalan" value={stats.inProgress} icon={<Hammer className="w-5 h-5 text-emerald-600" />} bg="bg-emerald-50" />
        <KpiCard title="Proyek Selesai" value={stats.completed} icon={<CheckCircle2 className="w-5 h-5 text-slate-600" />} bg="bg-slate-100" />
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/70 p-5 shadow-xs">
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
  );
}
