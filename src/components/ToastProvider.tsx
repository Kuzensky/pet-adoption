import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NativeText as Text } from './NativeTypography';
import { nativeColors } from './NativeUI';

type Toast = { title: string; message?: string; tone?: 'success' | 'error' | 'info' };
const Context = createContext<{ showToast: (toast: Toast) => void } | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<Toast | null>(null);
  const opacity = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = useCallback((next: Toast) => {
    if (timer.current) clearTimeout(timer.current);
    opacity.stopAnimation();
    opacity.setValue(0);
    setToast(next);
    Animated.spring(opacity, { toValue: 1, useNativeDriver: true, tension: 115, friction: 12 }).start();
    timer.current = setTimeout(() => {
      Animated.timing(opacity, { toValue: 0, duration: 220, useNativeDriver: true }).start(({ finished }) => {
        if (finished) setToast(null);
      });
    }, 2600);
  }, [opacity]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const value = useMemo(() => ({ showToast }), [showToast]);
  return <Context.Provider value={value}>
    {children}
    {toast && Platform.OS !== 'web' && <View pointerEvents="none" style={[styles.host, { top: insets.top + 9 }]}>
      <Animated.View accessibilityLiveRegion="polite" style={[styles.toast, {
        opacity,
        transform: [{ translateY: opacity.interpolate({ inputRange: [0, 1], outputRange: [-14, 0] }) }],
      }]}>
        <View style={[styles.dot, { backgroundColor: toast.tone === 'error' ? nativeColors.red :
          toast.tone === 'info' ? nativeColors.blue : '#338260' }]} />
        <View style={{ flexShrink: 1 }}>
          <Text style={styles.title}>{toast.title}</Text>
          {!!toast.message && <Text numberOfLines={2} style={styles.message}>{toast.message}</Text>}
        </View>
      </Animated.View>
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
  toast: { minHeight: 50, maxWidth: 420, width: '100%', borderRadius: 25, backgroundColor: '#FFFFFF',
    flexDirection: 'row', alignItems: 'center', gap: 11, paddingHorizontal: 17, paddingVertical: 11,
    borderWidth: 1, borderColor: nativeColors.separator, shadowColor: '#000000', shadowOpacity: 0.14,
    shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 8 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  title: { color: '#111111', fontSize: 13, fontWeight: '700' },
  message: { color: nativeColors.secondary, fontSize: 12, marginTop: 2 },
});
