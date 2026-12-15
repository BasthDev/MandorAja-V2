import React from 'react';
import { LayoutDashboard, FolderKanban, CreditCard, Users, X } from 'lucide-react';
import type { TabKey } from '../lib/types';
import { isSupabaseConfigured } from '../lib/supabase';

export const NAV_ITEMS: { key: TabKey; label: string; icon: React.ReactNode }[] = [
  { key: 'overview', label: 'Overview', icon: <LayoutDashboard className="w-5 h-5" /> },
  { key: 'projects', label: 'Manajemen Proyek', icon: <FolderKanban className="w-5 h-5" /> },
  { key: 'payments', label: 'Verifikasi RAB & DP', icon: <CreditCard className="w-5 h-5" /> },
  { key: 'users', label: 'Pengguna & Mandor', icon: <Users className="w-5 h-5" /> },
];

export default function Sidebar({
  activeTab,
  onNavigate,
  open,
  onClose,
}: {
  activeTab: TabKey;
  onNavigate: (tab: TabKey) => void;
  open: boolean;
  onClose: () => void;
}) {
  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 lg:hidden"
          onClick={onClose}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-slate-900 text-white transform transition-transform duration-200 ease-in-out lg:static lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 flex items-center justify-between px-6 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <img
              src="/logo.jpg"
              alt="MandorAja"
              className="w-8 h-8 rounded-lg object-cover"
            />
            <span className="font-bold text-lg tracking-tight">MandorAja Admin</span>
          </div>
          <button onClick={onClose} className="lg:hidden text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="p-4 space-y-1.5">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                onClick={() => onNavigate(item.key)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  active
                    ? 'bg-rose-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                {item.icon}
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="absolute bottom-0 inset-x-0 p-4 border-t border-slate-800">
          <div className="rounded-xl bg-slate-800/80 p-3 text-xs text-slate-300">
            <p className="font-semibold text-white mb-1">
              {isSupabaseConfigured ? 'Terhubung ke Supabase' : 'Mode Demo Lokal'}
            </p>
            <p className="text-slate-400">
              {isSupabaseConfigured
                ? 'Data sinkron secara real-time.'
                : 'Set VITE_SUPABASE_URL & ANON_KEY di .env untuk data live.'}
            </p>
          </div>
        </div>
      </aside>
    </>
  );
}
