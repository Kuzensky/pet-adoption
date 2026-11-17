import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInUp, FadeOutUp, SlideInUp, SlideOutUp } from 'react-native-reanimated';
import Feather from '@expo/vector-icons/Feather';
import { useTheme } from '../lib/appearance';
import { NativeText as Text } from './NativeTypography';
import { Glass, liquidGlass } from './glass';

type Toast = { title: string; message?: string; tone?: 'success' | 'error' | 'info' };
const Context = createContext<{ showToast: (toast: Toast) => void } | null>(null);

const VISIBLE_MS = 2600;

export function ToastProvider({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const { c, dark } = useTheme();
  // Each toast gets its own key, so a replacement drops in while the old one lifts away.
  const [toast, setToast] = useState<(Toast & { id: number }) | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nextId = useRef(0);
  const showToast = useCallback((next: Toast) => {
    if (timer.current) clearTimeout(timer.current);
    nextId.current += 1;
    setToast({ ...next, id: nextId.current });
    // iOS has no live regions; announce the toast so VoiceOver users hear it.
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility([next.title, next.message].filter(Boolean).join('. '));
    timer.current = setTimeout(() => setToast(null), VISIBLE_MS);
  }, []);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const value = useMemo(() => ({ showToast }), [showToast]);

  const tone = toast?.tone ?? 'success';
  // Liquid Glass on iOS 26, which adapts to the theme, so text takes the page's
  // ink. Elsewhere a dark pill: lifted gray on the dark canvas, black on light.
  const glass = liquidGlass;
  const bg = glass ? c.bg : dark ? c.surface3 : c.inverse;
  const fg = glass || dark ? c.ink : c.onInverse;
  const sub = glass || dark ? c.ink2 : c.onInverse;
  const signal = tone === 'error' ? c.danger : tone === 'info' ? sub : c.accent;
  const icon = tone === 'error' ? 'alert-circle' : tone === 'info' ? 'info' : 'check';

  return <Context.Provider value={value}>
    {children}
    {Platform.OS !== 'web' && <View pointerEvents="none" style={[styles.host, { top: insets.top + 9 }]}>
      {/* Glass never renders under a parent that starts at opacity 0, so the
          glass toast slides in instead of fading. */}
      {toast && <Animated.View key={toast.id} accessibilityLiveRegion="polite"
        entering={glass ? SlideInUp.springify(380).dampingRatio(1) : FadeInUp.springify(320).dampingRatio(1)}
        exiting={glass ? SlideOutUp.duration(260) : FadeOutUp.duration(220)}
        style={[styles.toast, glass ? { borderColor: 'transparent' } : { backgroundColor: bg, borderColor: dark ? c.lineStrong : 'transparent',
          boxShadow: tone === 'success' ? `0px 8px 28px ${c.glowSoft}` : tone === 'error'
            ? `0px 8px 28px ${c.dangerSoft}` : `0px 8px 24px ${c.scrim}` }]}>
        {glass && <Glass style={[StyleSheet.absoluteFill, { borderRadius: 26 }]} />}
        <View style={[styles.badge, { backgroundColor: signal, boxShadow: tone === 'info' ? undefined : `0px 0px 12px ${tone === 'error' ? c.danger : c.glow}` }]}>
          <Feather name={icon} size={13} color={tone === 'error' ? c.onDanger : tone === 'info' ? bg : c.accentInk} />
        </View>
        <View style={{ flexShrink: 1 }}>
          <Text style={[styles.title, { color: fg }]}>{toast.title}</Text>
          {!!toast.message && <Text numberOfLines={2} style={[styles.message, { color: sub, opacity: dark ? 1 : 0.8 }]}>{toast.message}</Text>}
        </View>
      </Animated.View>}
    </View>}
  </Context.Provider>;
}

export function useToast() {
  const value = useContext(Context);
  if (!value) throw new Error('useToast must be used inside ToastProvider');
  return value;
}

const styles = StyleSheet.create({
  host: { position: 'absolute', left: 16, right: 16, zIndex: 1000, alignItems: 'center' },
  toast: { minHeight: 52, maxWidth: 420, width: '100%', borderRadius: 26, flexDirection: 'row', alignItems: 'center',
    gap: 12, paddingHorizontal: 14, paddingVertical: 11, borderWidth: StyleSheet.hairlineWidth },
  badge: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 14, fontWeight: '700' },
  message: { fontSize: 12, marginTop: 2 },
});
