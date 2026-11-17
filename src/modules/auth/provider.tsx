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
import { demoShelters } from '../pets/demo';
import { activateDemoDataset, deactivateDemoDataset, resetDemoDataset } from '../pets/demo-dataset';
import { projectIdentity, type Identity, type ShelterMembership } from './identity';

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
  activeShelterId: string | null;
  setActiveShelterId: (id: string) => void;
  continueAsGuest: () => Promise<void>;
  /** Clears and reseeds the Project demo sample workspace for this person. */
  resetDemoData: () => Promise<void>;
};
const Context = createContext<AuthContext | null>(null);
export const authRedirect = () =>
  Platform.OS === 'web' && typeof window !== 'undefined'
    ? `${window.location.origin}/auth/callback`
    : Linking.createURL('auth/callback', { scheme: 'pawlink' });
export function AuthProvider({ children }: React.PropsWithChildren) {
  const [user, setUser] = useState<Identity | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(!isDemo);
  const [projectRole, setProjectRoleState] = useState<Role>('adopter');
  // Requested = the saved choice; enabled = the sample dataset has loaded and is in use.
  const [demoRequested, setDemoRequested] = useState(false);
  const [demoDataEnabled, setDemoDataEnabledState] = useState(false);
  const [activeShelterId, setShelterId] = useState<string | null>(null);
  const [demoShelterId, setDemoShelterId] = useState(demoShelters[0].id);
  const demoShelterRef = useRef(demoShelters[0].id);
  const query = useQueryClient();
  const authGeneration = useRef(0);
  const projectRoleRef = useRef<Role>('adopter');
  const demoDataRef = useRef(false);
  async function load(current: Session | null) {
    const generation = ++authGeneration.current;
    setSession(current);
    if (!current || !supabase) {
      setUser(null);
      setShelterId(null);
      setLoading(false);
      return;
    }
    const [membershipResult, profileResult] = await Promise.all([
      supabase.from('memberships').select('role,organization_id').eq('user_id', current.user.id),
      supabase.from('profiles').select('full_name,merged_into').eq('id', current.user.id).single(),
    ]);
    const { data, error } = membershipResult;
    if (generation !== authGeneration.current) return;
    const memberships: ShelterMembership[] = error ? [] : (data ?? []).filter(
      (m): m is ShelterMembership => ['adopter', 'volunteer', 'staff', 'admin'].includes(m.role));
    setShelterId(previous => memberships.some(m => m.organization_id === previous && m.role !== 'adopter')
      ? previous : memberships.find(m => m.role !== 'adopter')?.organization_id ?? null);
    setUser({
      id: current.user.id,
      email: current.user.email,
      name: profileResult.data?.full_name || current.user.user_metadata.full_name || 'Friend',
      roles: ['adopter'],
      memberships,
      isGuest: current.user.is_anonymous === true,
      mergedInto: profileResult.data?.merged_into ?? null,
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
      if (preferences.shelterId && demoShelters.some(s => s.id === preferences.shelterId)) {
        demoShelterRef.current = preferences.shelterId;
        setDemoShelterId(preferences.shelterId);
      }
      // The sample dataset loads below once the person is known.
      setDemoRequested(preferences.dataEnabled);
    });
    return () => { disposed = true; };
  }, []);
  // Loads this person's persisted sample workspace before any screen reads it,
  // and stops using it (live data again) when the demo is turned off.
  useEffect(() => {
    if (!(demoRequested || isDemo) || !user) {
      deactivateDemoDataset();
      setProjectDemoDataActive(false);
      setDemoDataEnabledState(false);
      return;
    }
    let cancelled = false;
    void activateDemoDataset(user.id, user.name).then(() => {
      if (cancelled) return;
      setProjectDemoDataActive(demoRequested);
      setDemoDataEnabledState(demoRequested);
      query.clear();
    }).catch(() => {
      if (!cancelled) setDemoRequested(false);
    });
    return () => { cancelled = true; };
  }, [demoRequested, user?.id]);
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
    setShelterId(null);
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
      memberships: [],
      isGuest: false,
    });
    setProjectRoleState(role);
    projectRoleRef.current = role;
  }
  async function setProjectRole(role: Role) {
    projectRoleRef.current = role;
    setProjectRoleState(role);
    query.clear();
    await saveProjectDemoPreferences({ role, dataEnabled: demoDataRef.current, shelterId: demoShelterRef.current });
  }
  async function setDemoDataEnabled(enabled: boolean) {
    demoDataRef.current = enabled;
    if (!enabled) {
      // Leaving the demo restores the real account, memberships and live data at once.
      setProjectDemoDataActive(false);
      setDemoDataEnabledState(false);
      query.clear();
    }
    setDemoRequested(enabled);
    await saveProjectDemoPreferences({ role: projectRoleRef.current, dataEnabled: enabled, shelterId: demoShelterRef.current });
  }
  async function resetDemoData() {
    if (!user) throw new Error('Sign in or continue as a guest first.');
    await resetDemoDataset(user.id, user.name);
    query.clear();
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
  function setActiveShelterId(id: string) {
    if (demoDataEnabled || isDemo) {
      // Demo shelters never change real shelter access.
      if (!demoShelters.some(s => s.id === id)) return;
      demoShelterRef.current = id;
      setDemoShelterId(id);
      query.clear();
      void saveProjectDemoPreferences({ role: projectRoleRef.current, dataEnabled: demoDataRef.current, shelterId: id });
      return;
    }
    if (!user?.memberships.some(m => m.organization_id === id && m.role !== 'adopter')) return;
    query.clear();
    setShelterId(id);
  }
  async function continueAsGuest() {
    if (!supabase) throw new Error('Connect Supabase to save your guest profile.');
    const { data, error } = await supabase.auth.signInAnonymously();
    if (error) throw error;
    await load(data.session);
  }
  const sampleWorkspace = demoDataEnabled || isDemo;
  const visibleShelter = sampleWorkspace ? demoShelterId : activeShelterId;
  const visibleUser = projectIdentity(user, sampleWorkspace, projectRole, visibleShelter);
  return (
    <Context.Provider value={{ user: visibleUser, loading, session, refresh, signOut, demoLogin, projectRole,
      demoDataEnabled, setProjectRole, setDemoDataEnabled, updateName, activeShelterId: visibleShelter,
      setActiveShelterId, continueAsGuest, resetDemoData }}>
      {children}
    </Context.Provider>
  );
}
export function useAuth() {
  const value = useContext(Context);
  if (!value) throw new Error('AuthProvider missing');
  return value;
}
