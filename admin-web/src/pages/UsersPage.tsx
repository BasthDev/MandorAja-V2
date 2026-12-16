import { UserCheck } from 'lucide-react';
import type { ProfileRow } from '../lib/types';

export default function UsersPage({ users }: { users: ProfileRow[] }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200/70 shadow-xs overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200/70 text-xs font-semibold text-slate-500 uppercase">
              <th className="py-3 px-4">Nama</th>
              <th className="py-3 px-4">Telepon</th>
              <th className="py-3 px-4">Role</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {users.map((u) => (
              <tr key={u.id} className="hover:bg-slate-50/80">
                <td className="py-3.5 px-4 font-medium text-slate-900 flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-slate-400" />
                  {u.full_name || 'Tanpa Nama'}
                </td>
                <td className="py-3.5 px-4 text-slate-600">{u.phone || '-'}</td>
                <td className="py-3.5 px-4">
                  <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-700 uppercase">
                    {u.role}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
