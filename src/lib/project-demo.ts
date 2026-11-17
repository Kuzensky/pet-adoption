import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import type { Role } from '../modules/pets/types';

const storageKey = 'pawlink.project-demo.v2';
// The sample workspace is an explicit opt-in, isolated from live permissions.
let demoDataActive = false;

export type ProjectDemoPreferences = {
  role: Role;
  dataEnabled: boolean;
  /** Sample shelter shown in the demo workspace; separate from real memberships. */
  shelterId?: string;
};

const defaults: ProjectDemoPreferences = { role: 'adopter', dataEnabled: false };

export function isProjectDemoDataEnabled() {
  return demoDataActive;
}

export function setProjectDemoDataActive(enabled: boolean) {
  demoDataActive = enabled;
}

export async function loadProjectDemoPreferences(): Promise<ProjectDemoPreferences> {
  try {
    const saved = Platform.OS === 'web'
      ? typeof window === 'undefined' ? null : window.localStorage.getItem(storageKey)
      : await SecureStore.getItemAsync(storageKey);
    if (!saved) return defaults;
    const value = JSON.parse(saved) as Partial<ProjectDemoPreferences>;
    const role = ['adopter', 'volunteer', 'staff', 'admin'].includes(value.role || '')
      ? value.role as Role
      : defaults.role;
    return { role, dataEnabled: value.dataEnabled === true,
      shelterId: typeof value.shelterId === 'string' ? value.shelterId : undefined };
  } catch {
    return defaults;
  }
}

export async function saveProjectDemoPreferences(preferences: ProjectDemoPreferences) {
  const value = JSON.stringify(preferences);
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') window.localStorage.setItem(storageKey, value);
  } else {
    await SecureStore.setItemAsync(storageKey, value);
  }
}
