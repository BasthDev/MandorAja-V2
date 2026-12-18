import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Session } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

interface AuthState {
  session: Session | null;
  /** true saat Supabase belum dikonfigurasi — mode demo tanpa login. */
  isDemo: boolean;
  /** true selama cek sesi/role admin berlangsung. */
  checking: boolean;
  /** pesan error non-auth (mis. akun bukan admin) untuk ditampilkan di /signin */
  authNotice: string | null;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState>({
  session: null,
  isDemo: !isSupabaseConfigured,
  checking: isSupabaseConfigured,
  authNotice: null,
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [checking, setChecking] = useState(isSupabaseConfigured);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const verifyAdmin = useCallback(async (s: Session | null) => {
    if (!supabase || !s) {
      setSession(null);
      setChecking(false);
      return;
    }
    const { data } = await supabase
      .from('profiles')
      .select('role, is_active')
      .eq('id', s.user.id)
      .maybeSingle();
    if (!data || data.role !== 'admin' || data.is_active !== true) {
      await supabase.auth.signOut();
      setSession(null);
      setAuthNotice('Akun ini bukan Admin atau tidak aktif.');
      setChecking(false);
      return;
    }
    setAuthNotice(null);
    setSession(s);
    setChecking(false);
  }, []);

  useEffect(() => {
    if (!supabase) return;
    void supabase.auth.getSession().then(({ data }) => verifyAdmin(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      void verifyAdmin(newSession);
    });
    return () => listener.subscription.unsubscribe();
  }, [verifyAdmin]);

  const signOut = useCallback(async () => {
    if (supabase) await supabase.auth.signOut();
    setSession(null);
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      session,
      isDemo: !isSupabaseConfigured,
      checking,
      authNotice,
      signOut,
    }),
    [session, checking, authNotice, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
