import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, useWindowDimensions, type TextInputInstance } from 'react-native';
import { useGlobalSearchParams, usePathname, useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Easing, FadeIn, FadeOut, SlideInDown, useAnimatedKeyboard, useAnimatedStyle, useSharedValue, withTiming,
} from 'react-native-reanimated';
import { useTheme } from '../lib/appearance';
import { fonts, NativeText as Text } from './NativeTypography';
import { haptics } from './motion';
import { Glass, liquidGlass } from './glass';
import { AppIcon } from './AppIcon';

type Tab = { href: '/' | '/chat' | '/activity'; label: string; icon: 'home' | 'message-circle' | 'heart' };
const tabs: Tab[] = [
  { href: '/', label: 'Home', icon: 'home' },
  { href: '/chat', label: 'Messages', icon: 'message-circle' },
  { href: '/activity', label: 'Journey', icon: 'heart' },
];
/** Search opens the pet catalogue; Profile is reached from Home's header. */
const SEARCH_PATH = '/pets';

/** Top-level routes that show the navigation bar. */
export const dockPaths: string[] = [...tabs.map(tab => tab.href), SEARCH_PATH, '/profile'];

const MARGIN = 16;
const GAP = 10;
const HEIGHT = 64;
const INSET = 6;
const EASE = Easing.out(Easing.cubic);
const DURATION = 300;

/** The tab the person was on before searching, kept across remounts. */
let lastTab: Tab = tabs[0];

/**
 * Floating navigation in two pieces of glass: the three main tabs on the left
 * and search on the right. Opening search widens the right piece into a field
 * (it drives the pet catalogue) and shrinks the tabs to the one you came from.
 */
export function Dock() {
  const path = usePathname();
  const router = useRouter();
  const params = useGlobalSearchParams<{ search?: string }>();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { c } = useTheme();
  const searching = path === SEARCH_PATH;
  const active = tabs.findIndex(tab => tab.href === path);
  if (active >= 0) lastTab = tabs[active];

  // Collapsed to one button by default; tapping it opens every section.
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => setOpen(false), 4000);
    return () => clearTimeout(timer);
  }, [open, path]);
  const full = width - MARGIN * 2;
  const tabsTarget = !searching && open ? full - HEIGHT - GAP : HEIGHT;
  const searchTarget = searching ? full - HEIGHT - GAP : HEIGHT;
  const tabsWidth = useSharedValue(tabsTarget);
  const searchWidth = useSharedValue(searchTarget);
  useEffect(() => {
    tabsWidth.value = withTiming(tabsTarget, { duration: DURATION, easing: EASE });
    searchWidth.value = withTiming(searchTarget, { duration: DURATION, easing: EASE });
  }, [tabsTarget, searchTarget, tabsWidth, searchWidth]);

  // The selection lens glides between tabs rather than jumping.
  const slot = (full - HEIGHT - GAP - INSET * 2) / tabs.length;
  const LENS = 46;
  const lensX = useSharedValue(INSET + Math.max(active, 0) * slot + (slot - LENS) / 2);
  const lensOpacity = useSharedValue(active >= 0 && !searching && open ? 1 : 0);
  useEffect(() => {
    if (active >= 0) lensX.value = withTiming(INSET + active * slot + (slot - LENS) / 2, { duration: 260, easing: EASE });
    lensOpacity.value = withTiming(active >= 0 && !searching && open ? 1 : 0, { duration: 180 });
  }, [active, slot, searching, open, lensX, lensOpacity]);

  // Rise with the keyboard while typing a search.
  const keyboard = useAnimatedKeyboard();
  const bottom = Platform.OS === 'ios' ? Math.max(insets.bottom - 6, 12) : 12;
  const rowStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: keyboard.height.value > 0 ? -(keyboard.height.value - bottom + 10) : 0 }],
  }));
  const tabsStyle = useAnimatedStyle(() => ({ width: tabsWidth.value }));
  const searchStyle = useAnimatedStyle(() => ({ width: searchWidth.value }));
  const lensStyle = useAnimatedStyle(() => ({ opacity: lensOpacity.value, transform: [{ translateX: lensX.value }] }));

  // The field mirrors the catalogue's `search` parameter and writes back after a short pause.
  const [query, setQuery] = useState(params.search ?? '');
  const focusNext = useRef(false);
  const input = useRef<TextInputInstance>(null);
  // What this field last wrote, so its own echo never overwrites newer typing;
  // outside changes (Clear filters, a link) still flow into the field.
  const written = useRef<string | null>(null);
  useEffect(() => {
    const value = params.search ?? '';
    if (!searching || value === written.current) return;
    written.current = null;
    setQuery(value);
  }, [searching, params.search]);
  useEffect(() => {
    if (!searching || query === (params.search ?? '')) return;
    const timer = setTimeout(() => {
      written.current = query;
      router.setParams({ search: query, page: '0' });
    }, 300);
    return () => clearTimeout(timer);
  }, [query, searching, params.search, router]);

  if (!dockPaths.includes(path)) return null;

  const openTab = (tab: Tab) => {
    setOpen(false);
    if (tab.href === path) return;
    haptics.tap();
    // Replace, not push: switching destinations shouldn't build a back stack.
    router.replace(tab.href as Href);
  };
  const openSearch = () => {
    haptics.soft();
    setOpen(false);
    focusNext.current = true;
    router.replace(SEARCH_PATH);
  };
  // Glass over a white page has almost no edge, so both pieces float on a soft shadow.
  const shadow = liquidGlass ? '0px 10px 26px rgba(23,37,84,0.12)' : '0px 12px 30px rgba(23,37,84,0.16)';

  // Slides in rather than fading: glass under a parent at opacity 0 never renders.
  return <Animated.View entering={SlideInDown.duration(420).easing(EASE)} pointerEvents="box-none"
    style={[styles.row, { bottom }, rowStyle]}>
    <Animated.View accessibilityRole="tablist" style={[styles.piece, { boxShadow: shadow }, tabsStyle]}>
      <Glass interactive style={[StyleSheet.absoluteFill, { borderRadius: HEIGHT / 2 }]} />
      {!searching && !open ? <Animated.View key="one" entering={FadeIn.duration(200)} exiting={FadeOut.duration(120)} style={styles.fill}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${(active >= 0 ? tabs[active] : lastTab).label}, show all sections`}
          onPress={() => { haptics.soft(); setOpen(true); }} style={styles.item}>
          <AppIcon name={(active >= 0 ? tabs[active] : lastTab).icon} size={23} color={c.accentText} active />
        </Pressable>
      </Animated.View> : searching ? <Animated.View key="back" entering={FadeIn.duration(200)} exiting={FadeOut.duration(120)} style={styles.fill}>
        <Pressable accessibilityRole="tab" accessibilityLabel={`${lastTab.label}, close search`}
          onPress={() => openTab(lastTab)} style={styles.item}>
          <AppIcon name={lastTab.icon} size={23} color={c.ink} />
        </Pressable>
      </Animated.View> : <Animated.View key="tabs" entering={FadeIn.duration(220)} exiting={FadeOut.duration(120)}
        style={[styles.fill, { flexDirection: 'row', paddingHorizontal: INSET }]}>
        <Animated.View pointerEvents="none"
          style={[styles.lens, { width: LENS, height: LENS, top: (HEIGHT - LENS) / 2, borderRadius: LENS / 2, backgroundColor: 'rgba(23,37,84,0.07)' }, lensStyle]} />
        {tabs.map((tab, index) => {
          const selected = index === active;
          const color = selected ? c.accentText : c.ink;
          return <Pressable key={tab.href} accessibilityRole="tab" accessibilityLabel={tab.label}
            accessibilityState={{ selected }} onPress={() => openTab(tab)} style={styles.item}>
            <AppIcon name={tab.icon} size={23} color={color} active={selected} />
          </Pressable>;
        })}
      </Animated.View>}
    </Animated.View>

    <Animated.View style={[styles.piece, { boxShadow: shadow }, searchStyle]}>
      <Glass interactive style={[StyleSheet.absoluteFill, { borderRadius: HEIGHT / 2 }]} />
      {searching ? <Animated.View key="field" entering={FadeIn.duration(220).delay(120)} exiting={FadeOut.duration(100)}
        style={[styles.fill, { flexDirection: 'row', alignItems: 'center', paddingLeft: 22, paddingRight: 8 }]}>
        <TextInput ref={input} value={query} onChangeText={setQuery} placeholder="Search pets or breeds"
          placeholderTextColor={c.ink3} selectionColor={c.accent} cursorColor={c.accent} returnKeyType="search"
          autoCorrect={false} accessibilityRole="search" accessibilityLabel="Search pets"
          onLayout={() => { if (focusNext.current) { focusNext.current = false; input.current?.focus(); } }}
          style={{ flex: 1, height: HEIGHT, color: c.ink, fontSize: 16, fontFamily: fonts.medium }} />
        <Pressable accessibilityRole="button" accessibilityLabel={query ? 'Clear search' : 'Search'}
          onPress={() => (query ? setQuery('') : input.current?.focus())} style={styles.icon}>
          <AppIcon name={query ? 'x' : 'search'} size={22} color={c.accentText} />
        </Pressable>
      </Animated.View> : <Pressable key="open" accessibilityRole="button" accessibilityLabel="Search pets"
        onPress={openSearch} style={[styles.fill, { alignItems: 'center', justifyContent: 'center' }]}>
        <AppIcon name="search" size={23} color={c.ink} />
      </Pressable>}
    </Animated.View>
  </Animated.View>;
}

const styles = StyleSheet.create({
  // Space-between keeps search pinned right while the tabs fold to one button on the left.
  row: { position: 'absolute', left: MARGIN, right: MARGIN, flexDirection: 'row', justifyContent: 'space-between', zIndex: 10 },
  piece: { height: HEIGHT, borderRadius: HEIGHT / 2, overflow: 'hidden' },
  fill: { flex: 1 },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
  label: { fontSize: 11, lineHeight: 14, fontFamily: fonts.semibold },
  lens: { position: 'absolute', left: 0, top: INSET, height: HEIGHT - INSET * 2, borderRadius: (HEIGHT - INSET * 2) / 2 },
  icon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
});
