import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import type { Session } from '@supabase/supabase-js';
import { bindCacheUser } from './cache';
import { supabase } from './supabase';
import {
  getCurrentUserRole,
  getProfile,
  signOut as apiSignOut,
  type ProfileData,
} from './api';
import type { UserRole } from './types';

interface AuthContextValue {
  ready: boolean;
  session: Session | null;
  role: UserRole | null;
  profile: ProfileData | null;
  refreshProfile: () => Promise<void>;
  refreshRole: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  ready: false,
  session: null,
  role: null,
  profile: null,
  refreshProfile: async () => {},
  refreshRole: async () => {},
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<UserRole | null>(null);
  const [profile, setProfile] = useState<ProfileData | null>(null);

  const syncRole = useCallback(async () => {
    try {
      const r = await getCurrentUserRole();
      if (r === 'admin') {
        await apiSignOut();
        setRole(null);
        return;
      }
      setRole(r);
    } catch {
      setRole(null);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    try {
      setProfile(await getProfile());
    } catch {
      // profil opsional — jangan ganggu flow auth
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      bindCacheUser(data.session?.user.id ?? null);
      setSession(data.session);
      if (data.session) {
        syncRole().finally(() => mounted && setReady(true));
        refreshProfile();
      } else {
        setReady(true);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      bindCacheUser(newSession?.user.id ?? null);
      setSession(newSession);
      syncRole();
      if (newSession) {
        refreshProfile();
      } else {
        setProfile(null);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [syncRole, refreshProfile]);

  const signOut = useCallback(async () => {
    await apiSignOut();
    setRole(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        ready,
        session,
        role,
        profile,
        refreshProfile,
        refreshRole: syncRole,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
