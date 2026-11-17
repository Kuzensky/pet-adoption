import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Appearance, Platform, useColorScheme } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import {
  accents,
  applyPalette,
  derivePalette,
  type AccentId,
  type ModePreference,
  type Palette,
  type ThemeMode,
} from './theme';

const storageKey = 'pawlink.appearance';

type Preferences = { mode: ModePreference; accent: AccentId };
// Light first: an airy canvas, with the coral accent leading actions and selections.
const defaults: Preferences = { mode: 'light', accent: 'coral' };

export type Theme = {
  /** Current palette. Read colors from here at render time. */
  c: Palette;
  mode: ThemeMode;
  dark: boolean;
  /** What the person picked: a fixed mode, or follow the device. */
  preference: ModePreference;
  accent: AccentId;
  setPreference: (mode: ModePreference) => void;
  setAccent: (accent: AccentId) => void;
};

const fallback: Theme = {
  c: derivePalette(defaults.mode as ThemeMode, defaults.accent),
  mode: 'light',
  dark: false,
  preference: defaults.mode,
  accent: defaults.accent,
  setPreference: () => {},
  setAccent: () => {},
};

const ThemeContext = createContext<Theme>(fallback);

async function loadPreferences(): Promise<Preferences> {
  try {
    const saved = Platform.OS === 'web'
      ? typeof window === 'undefined' ? null : window.localStorage.getItem(storageKey)
      : await SecureStore.getItemAsync(storageKey);
    if (!saved) return defaults;
    const value = JSON.parse(saved) as Partial<Preferences>;
    const mode = value.mode === 'light' || value.mode === 'dark' || value.mode === 'system' ? value.mode : defaults.mode;
    const accent = value.accent && value.accent in accents ? value.accent : defaults.accent;
    return { mode, accent };
  } catch {
    return defaults;
  }
}

function savePreferences(preferences: Preferences) {
  const value = JSON.stringify(preferences);
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') window.localStorage.setItem(storageKey, value);
    return;
  }
  void SecureStore.setItemAsync(storageKey, value).catch(() => {});
}

/**
 * Owns light/dark and the accent. Children render only after the saved choice
 * loads, so the app never flashes the wrong theme on launch.
 */
export function AppearanceProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState<Preferences | null>(null);
  const device = useColorScheme();

  useEffect(() => {
    let alive = true;
    void loadPreferences().then(saved => { if (alive) setPreferences(saved); });
    return () => { alive = false; };
  }, []);

  const current = preferences ?? defaults;
  // Native controls (alerts, keyboards, switches) follow the chosen mode too.
  useEffect(() => {
    if (!preferences || Platform.OS === 'web') return;
    Appearance.setColorScheme(preferences.mode === 'system' ? 'unspecified' : preferences.mode);
  }, [preferences]);

  const mode: ThemeMode = current.mode === 'system' ? (device === 'dark' ? 'dark' : 'light') : current.mode;
  // Legacy modules read the shared token objects while rendering, so they are
  // updated here, before any child renders with the new palette.
  const c = useMemo(() => {
    const palette = derivePalette(mode, current.accent);
    applyPalette(palette);
    return palette;
  }, [mode, current.accent]);

  const value = useMemo<Theme>(() => {
    const update = (patch: Partial<Preferences>) => setPreferences(previous => {
      const next = { ...(previous ?? defaults), ...patch };
      savePreferences(next);
      return next;
    });
    return {
      c,
      mode,
      dark: mode === 'dark',
      preference: current.mode,
      accent: current.accent,
      setPreference: next => update({ mode: next }),
      setAccent: next => update({ accent: next }),
    };
  }, [c, mode, current.mode, current.accent]);

  if (!preferences) return null;
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/** The current theme. Components re-render when the mode or accent changes. */
export function useTheme(): Theme {
  return useContext(ThemeContext);
}
