import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import type { Role } from '../modules/pets/types';

const storageKey = 'pawlink.project-demo';
// Sample pets (with photos) are on by default; Settings can switch to live data.
let demoDataActive = true;

export type ProjectDemoPreferences = {
  role: Role;
  dataEnabled: boolean;
};

const defaults: ProjectDemoPreferences = { role: 'adopter', dataEnabled: true };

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
    return { role, dataEnabled: value.dataEnabled !== false };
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
