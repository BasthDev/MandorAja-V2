import { X } from 'lucide-react';
import type { TabKey } from '../lib/types';
import { NAV_ITEMS } from '../lib/navItems';
import { isSupabaseConfigured } from '../lib/supabase';

export default function Sidebar({
  activeTab,
  onNavigate,
  open,
  onClose,
  adminEmail,
}: {
  activeTab: TabKey;
  onNavigate: (tab: TabKey) => void;
  open: boolean;
  onClose: () => void;
  adminEmail?: string | null;
}) {
  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-[2px] lg:hidden"
          onClick={onClose}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-slate-200/80 flex flex-col transform transition-transform duration-200 ease-in-out lg:static lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 flex items-center justify-between px-5 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <img
              src="/logo.jpg"
              alt="MandorAja"
              className="w-9 h-9 rounded-xl object-cover shadow-sm"
            />
            <div>
              <p className="font-bold text-[15px] text-slate-900 leading-tight">MandorAja</p>
              <p className="text-[11px] text-slate-400 font-medium leading-tight">Admin Panel</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="p-3 space-y-1 flex-1">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                onClick={() => onNavigate(item.key)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  active
                    ? 'bg-rose-50 text-rose-600'
                    : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
                }`}
              >
                <span className={active ? 'text-rose-600' : 'text-slate-400'}>{item.icon}</span>
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-100">
          <div className="rounded-xl bg-slate-50 border border-slate-100 px-3.5 py-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center text-xs font-bold uppercase shrink-0">
                {(adminEmail ?? 'A')[0]}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-800 truncate">
                  {adminEmail ?? 'Mode Demo'}
                </p>
                <p className="text-[11px] text-slate-400">
                  {isSupabaseConfigured ? 'Akun administrator' : 'Data lokal (demo)'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
