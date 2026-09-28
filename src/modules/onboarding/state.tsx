import { createContext, useContext, useEffect, useState, type PropsWithChildren } from 'react';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const key = 'pawlink:onboarding-complete:v1';
const Context = createContext<{
  ready: boolean;
  complete: boolean;
  finish: () => Promise<void>;
  reset: () => Promise<void>;
} | null>(null);

export function OnboardingProvider({ children }: PropsWithChildren) {
  const [ready, setReady] = useState(Platform.OS === 'web');
  const [complete, setComplete] = useState(Platform.OS === 'web');
  useEffect(() => {
    if (Platform.OS === 'web') return;
    let active = true;
    void SecureStore.getItemAsync(key).then(value => { if (active) setComplete(value === 'yes'); })
      .catch(() => {}).finally(() => { if (active) setReady(true); });
    return () => { active = false; };
  }, []);
  async function finish() {
    setComplete(true);
    if (Platform.OS !== 'web') await SecureStore.setItemAsync(key, 'yes').catch(() => {});
  }
  async function reset() {
    setComplete(false);
    if (Platform.OS !== 'web') await SecureStore.deleteItemAsync(key).catch(() => {});
  }
  return <Context.Provider value={{ ready, complete, finish, reset }}>{children}</Context.Provider>;
}

export function useOnboarding() {
  const value = useContext(Context);
  if (!value) throw new Error('OnboardingProvider missing');
  return value;
}
