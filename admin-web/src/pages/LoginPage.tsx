import React from 'react';
import { Lock } from 'lucide-react';

export default function LoginPage({
  email,
  setEmail,
  password,
  setPassword,
  onSubmit,
  error,
  loading,
}: {
  email: string;
  setEmail: (v: string) => void;
  password: string;
  setPassword: (v: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  error: string | null;
  loading: boolean;
}) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F5F6F8] p-4">
      <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200/70 shadow-xl shadow-slate-200/60 p-6 sm:p-8">
        <div className="flex items-center gap-3 mb-8">
          <img
            src="/logo.jpg"
            alt="MandorAja"
            className="w-11 h-11 rounded-2xl object-cover shadow-md"
          />
          <div>
            <h1 className="text-xl font-bold text-slate-900">MandorAja Admin</h1>
            <p className="text-xs text-slate-500">Masuk dengan akun Admin Supabase</p>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
            {error}
          </div>
        )}

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@mandoraja.com"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl outline-none focus:border-rose-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl outline-none focus:border-rose-500"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold rounded-xl transition flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <Lock className="w-4 h-4" />
            {loading ? 'Memproses...' : 'Masuk ke Dashboard'}
          </button>
        </form>
      </div>
    </div>
  );
}
