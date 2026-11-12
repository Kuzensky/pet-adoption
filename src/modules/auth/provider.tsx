import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import { Platform } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { isDemo, supabase } from '../../lib/supabase';
import {
  loadProjectDemoPreferences,
  saveProjectDemoPreferences,
  setProjectDemoDataActive,
} from '../../lib/project-demo';
import type { Role } from '../pets/types';

type Identity = { id: string; email?: string; name: string; roles: Role[] };
type AuthContext = {
  user: Identity | null;
  loading: boolean;
  session: Session | null;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
  demoLogin: (role: Role) => void;
  projectRole: Role;
  demoDataEnabled: boolean;
  setProjectRole: (role: Role) => Promise<void>;
  setDemoDataEnabled: (enabled: boolean) => Promise<void>;
  updateName: (name: string) => Promise<void>;
};
const Context = createContext<AuthContext | null>(null);
export const authRedirect = () =>
  Platform.OS === 'web' && typeof window !== 'undefined'
    ? `${window.location.origin}/auth/callback`
    : Linking.createURL('auth/callback', { scheme: 'kindred' });
export function AuthProvider({ children }: React.PropsWithChildren) {
  const [user, setUser] = useState<Identity | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(!isDemo);
  const [projectRole, setProjectRoleState] = useState<Role>('adopter');
  const [demoDataEnabled, setDemoDataEnabledState] = useState(false);
  const query = useQueryClient();
  const authGeneration = useRef(0);
  const projectRoleRef = useRef<Role>('adopter');
  const demoDataRef = useRef(false);
  async function load(current: Session | null) {
    const generation = ++authGeneration.current;
    setSession(current);
    if (!current || !supabase) {
      setUser(null);
      setLoading(false);
      return;
    }
    const { data, error } = await supabase
      .from('memberships')
      .select('role')
      .eq('user_id', current.user.id);
    if (generation !== authGeneration.current) return;
    const role = projectRoleRef.current;
    setUser({
      id: current.user.id,
      email: current.user.email,
      name: current.user.user_metadata.full_name || 'Friend',
      roles: isDemo ? error
        ? ['adopter']
        : (data ?? [])
            .map((m) => m.role)
            .filter((role): role is Role =>
              ['adopter', 'volunteer', 'staff', 'admin'].includes(role),
            ) : role === 'adopter' ? ['adopter'] : ['adopter', role],
    });
    setLoading(false);
  }
  useEffect(() => {
    let disposed = false;
    void loadProjectDemoPreferences().then((preferences) => {
      if (disposed) return;
      projectRoleRef.current = preferences.role;
      demoDataRef.current = preferences.dataEnabled;
      setProjectRoleState(preferences.role);
      setDemoDataEnabledState(preferences.dataEnabled);
      setProjectDemoDataActive(preferences.dataEnabled);
      setUser(current => current ? {
        ...current,
        roles: preferences.role === 'adopter' ? ['adopter'] : ['adopter', preferences.role],
      } : current);
      // Only refetch when the saved data source differs from the default (live data).
      if (preferences.dataEnabled) void query.resetQueries();
    });
    return () => { disposed = true; };
  }, []);
  useEffect(() => {
    if (!supabase) return;
    let disposed = false;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!disposed) void load(data.session);
      })
      .catch(() => {
        if (!disposed) setLoading(false);
      });
    // Supabase emits INITIAL_SESSION on mount and TOKEN_REFRESHED periodically.
    // Clearing the cache on those would orphan in-flight queries, so only a
    // change of signed-in user discards cached (possibly private) data.
    let currentUserId: string | null | undefined;
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      // Defer DB queries outside the auth callback's lock.
      setTimeout(() => {
        if (disposed) return;
        const nextUserId = next?.user.id ?? null;
        if (currentUserId !== undefined && currentUserId !== nextUserId) query.clear();
        currentUserId = nextUserId;
        void load(next);
      }, 0);
    });
    return () => {
      disposed = true;
      data.subscription.unsubscribe();
    };
  }, []);
  async function refresh() {
    if (supabase) await load((await supabase.auth.getSession()).data.session);
  }
  async function signOut() {
    if (supabase) {
      const { error } = await supabase.auth.signOut({ scope: 'global' });
      if (error) throw error;
    }
    authGeneration.current++;
    query.clear();
    setUser(null);
    setSession(null);
  }
  function demoLogin(role: Role) {
    if (!isDemo) {
      void setProjectRole(role);
      return;
    }
    query.clear();
    setUser({
      id: `demo-${role}`,
      name:
        role === 'adopter'
          ? 'Alex'
          : role === 'admin'
            ? 'Morgan'
            : role === 'staff'
              ? 'Jamie'
              : 'Sam',
      email: `${role}@example.org`,
      roles: role === 'adopter' ? ['adopter'] : ['adopter', role],
    });
  }
  async function setProjectRole(role: Role) {
    projectRoleRef.current = role;
    setProjectRoleState(role);
    setUser(current => current ? {
      ...current,
      roles: role === 'adopter' ? ['adopter'] : ['adopter', role],
    } : current);
    query.clear();
    await saveProjectDemoPreferences({ role, dataEnabled: demoDataRef.current });
  }
  async function setDemoDataEnabled(enabled: boolean) {
    demoDataRef.current = enabled;
    setProjectDemoDataActive(enabled);
    setDemoDataEnabledState(enabled);
    query.clear();
    await saveProjectDemoPreferences({ role: projectRoleRef.current, dataEnabled: enabled });
  }
  async function updateName(name: string) {
    if (isDemo) {
      setUser(current => current ? { ...current, name } : current);
      return;
    }
    if (!supabase) throw new Error('PawLink is not connected.');
    const { error } = await supabase.rpc('update_my_name', { p_full_name: name });
    if (error) throw error;
    setUser(current => current ? { ...current, name } : current);
  }
  return (
    <Context.Provider value={{ user, loading, session, refresh, signOut, demoLogin, projectRole,
      demoDataEnabled, setProjectRole, setDemoDataEnabled, updateName }}>
      {children}
    </Context.Provider>
  );
}
export function useAuth() {
  const value = useContext(Context);
  if (!value) throw new Error('AuthProvider missing');
  return value;
}
