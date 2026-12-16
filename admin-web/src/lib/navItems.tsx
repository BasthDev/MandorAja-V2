import React from 'react';
import { LayoutDashboard, FolderKanban, CreditCard, Users } from 'lucide-react';
import type { TabKey } from './types';

export const NAV_ITEMS: { key: TabKey; label: string; icon: React.ReactNode }[] = [
  { key: 'overview', label: 'Overview', icon: <LayoutDashboard className="w-5 h-5" /> },
  { key: 'projects', label: 'Manajemen Proyek', icon: <FolderKanban className="w-5 h-5" /> },
  { key: 'payments', label: 'Verifikasi RAB & DP', icon: <CreditCard className="w-5 h-5" /> },
  { key: 'users', label: 'Pengguna & Mandor', icon: <Users className="w-5 h-5" /> },
];
