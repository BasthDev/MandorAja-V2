import { Menu, Search, RefreshCw, LogOut } from 'lucide-react';
import type { TabKey } from '../lib/types';
import { NAV_ITEMS } from '../lib/navItems';

export default function TopBar({
  activeTab,
  onOpenSidebar,
  search,
  onSearch,
  onRefresh,
  loading,
  onLogout,
  showLogout,
}: {
  activeTab: TabKey;
  onOpenSidebar: () => void;
  search: string;
  onSearch: (v: string) => void;
  onRefresh: () => void;
  loading: boolean;
  onLogout: () => void;
  showLogout: boolean;
}) {
  return (
    <header className="h-16 bg-white/80 backdrop-blur-md border-b border-slate-200/70 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
      <div className="flex items-center gap-3">
        <button
          onClick={onOpenSidebar}
          className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
        >
          <Menu className="w-5 h-5" />
        </button>
        <h1 className="text-lg font-semibold text-slate-900">
          {NAV_ITEMS.find((n) => n.key === activeTab)?.label}
        </h1>
      </div>

      <div className="flex items-center gap-3">
        <div className="relative hidden sm:block">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Cari proyek atau alamat..."
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            className="pl-9 pr-4 py-2 text-sm bg-slate-50 border border-transparent focus:bg-white focus:border-slate-300 focus:ring-2 focus:ring-rose-100 rounded-xl outline-none w-64 transition"
          />
        </div>
        <button
          onClick={onRefresh}
          className="p-2 rounded-lg text-slate-600 hover:bg-slate-100 transition"
          title="Refresh data"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
        {showLogout && (
          <button
            onClick={onLogout}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-rose-600 hover:bg-rose-50 transition"
            title="Keluar"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">Keluar</span>
          </button>
        )}
      </div>
    </header>
  );
}
