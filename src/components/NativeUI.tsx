import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View,
  type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import { Link, useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Feather from '@expo/vector-icons/Feather';
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import type { Pet } from '../modules/pets/types';
import { radius, space } from '../lib/theme';
import { useTheme } from '../lib/appearance';
import type { Palette } from '../lib/theme';
import { DisplayText, NativeText as Text, typeScale } from './NativeTypography';
import { DogMascot } from './DogMascot';
import { PressScale, easeOut, springs, usePulse } from './motion';
import { EdgeBlur, Glass } from './glass';
import { AppIcon } from './AppIcon';
import { sharePet } from './share';

/**
 * Legacy palette names. Prefer `useTheme().c` in new code: this object is
 * updated in place on theme changes but does not re-render anything itself.
 */
export { nativeColors } from '../lib/theme';

export type FeatherName = React.ComponentProps<typeof Feather>['name'];

/**
 * Surface tones. The first group is the monochrome set; the second keeps the
 * old color names working (they map onto the monochrome set).
 */
export type Tone =
  | 'card' | 'sunken' | 'raised' | 'inverse' | 'accent' | 'accentSoft' | 'danger'
  | 'fill' | 'blue' | 'yellow' | 'ink' | 'softBlue' | 'softYellow' | 'softRed';

export function toneColors(c: Palette, tone: Tone): { bg: string; fg: string; sub: string } {
  switch (tone) {
    case 'inverse': case 'ink': return { bg: c.inverse, fg: c.onInverse, sub: c.onInverse };
    case 'accent': case 'blue': return { bg: c.accent, fg: c.accentInk, sub: c.accentInk };
    case 'yellow': return { bg: c.highlight, fg: c.onHighlight, sub: c.onHighlight };
    case 'softYellow': return { bg: c.highlightSoft, fg: c.ink, sub: c.ink2 };
    case 'accentSoft': return { bg: c.accentSoft, fg: c.ink, sub: c.ink2 };
    case 'sunken': case 'softBlue': return { bg: c.surface2, fg: c.ink, sub: c.ink2 };
    case 'danger': case 'softRed': return { bg: c.dangerSoft, fg: c.danger, sub: c.danger };
    default: return { bg: c.surface, fg: c.ink, sub: c.ink2 };
  }
}

/** Shorthand for the theme palette inside primitives. */
function usePalette() {
  return useTheme().c;
}

/**
 * Scrolling page.
 * - `safeTop`: top-level screens with no navigation bar. On iOS the content
 *   clears the status bar and scrolls under a progressive blur there.
 * - `header`: screens under the transparent native bar. Content starts below
 *   the bar and scrolls beneath its native blur.
 * Every page blurs its bottom edge, where the dock or home indicator floats.
 * `backdrop` renders behind the content and scrolls with it (hero glows).
 */
export function NativePage({ children, contentContainerStyle, safeTop = false, header = false, backdrop, background }: {
  children: ReactNode;
  contentContainerStyle?: StyleProp<ViewStyle>;
  safeTop?: boolean;
  header?: boolean;
  backdrop?: ReactNode;
  /** Page colour behind the cards; defaults to the canvas. */
  background?: string;
}) {
  const c = usePalette();
  const insets = useSafeAreaInsets();
  const ios = Platform.OS === 'ios';
  const top = safeTop && ios ? insets.top + 12 : 16;
  return <KeyboardAvoidingView style={{ flex: 1, backgroundColor: background ?? c.bg }} behavior={ios ? 'padding' : undefined}>
    <ScrollView style={{ flex: 1, backgroundColor: background ?? c.bg }} indicatorStyle={c.mode === 'dark' ? 'white' : 'black'}
      contentInsetAdjustmentBehavior={ios ? header ? 'automatic' : 'never' : 'automatic'} keyboardShouldPersistTaps="handled"
      // Dragging the page dismisses the keyboard, so long forms never trap it on screen.
      keyboardDismissMode={ios ? 'interactive' : 'on-drag'}
      contentContainerStyle={[{ paddingHorizontal: 20, paddingTop: top, paddingBottom: 132, gap: 24 }, contentContainerStyle]}>
      {!!backdrop && <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 420 }}>{backdrop}</View>}
      {children}
    </ScrollView>
    {safeTop && ios && <EdgeBlur edge="top" height={insets.top + 22} />}
    <EdgeBlur edge="bottom" height={insets.bottom + (safeTop ? 82 : 40)} />
  </KeyboardAvoidingView>;
}

/** Large condensed screen title, an optional eyebrow above it and a control on the right. */
export function NativeTitle({ title, eyebrow, action }: { title: string; eyebrow?: string; action?: ReactNode }) {
  const c = usePalette();
  return <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: space.md }}>
    <View style={{ flexShrink: 1, gap: 2 }}>
      {!!eyebrow && <Text style={{ color: c.ink2, fontSize: 13, fontWeight: '600' }}>{eyebrow}</Text>}
      <DisplayText accessibilityRole="header" style={typeScale.largeTitle}>{title}</DisplayText>
    </View>
    {action}
  </View>;
}

export function NativeSectionTitle({ title, href, action = 'See all' }: { title: string; href?: Href; action?: string }) {
  const c = usePalette();
  return <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md }}>
    <Text accessibilityRole="header" style={[typeScale.headline, { flex: 1 }]}>{title}</Text>
    {href && <Link href={href} asChild>
      <PressScale accessibilityRole="link" hitSlop={10} style={{ minHeight: 32, justifyContent: 'center' }}>
        <Text style={[typeScale.callout, { color: c.ink2 }]}>{action}</Text>
      </PressScale>
    </Link>}
  </View>;
}

/** Small tilted tag, like a sticker on packaging. Decorative accent, used sparingly. */
export function Sticker({ label, tone = 'accent', rotate = -4, style }: {
  label: string; tone?: Tone; rotate?: number; style?: StyleProp<ViewStyle>;
}) {
  const { bg, fg } = toneColors(usePalette(), tone);
  return <View style={[{ alignSelf: 'flex-start', backgroundColor: bg, borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 6, transform: [{ rotate: `${rotate}deg` }] }, style]}>
    <Text style={[typeScale.footnote, { color: fg, fontWeight: '700' }]}>{label}</Text>
  </View>;
}

/** Small capsule label, e.g. "On hold" or "New". */
export function StatusPill({ label, tone = 'inverse', style }: { label: string; tone?: Tone; style?: StyleProp<ViewStyle> }) {
  const { bg, fg } = toneColors(usePalette(), tone);
  return <View style={[{ alignSelf: 'flex-start', backgroundColor: bg, borderRadius: radius.pill, paddingHorizontal: 10,
    paddingVertical: 4 }, style]}>
    <Text style={[typeScale.caption, { color: fg, fontWeight: '700' }]}>{label}</Text>
  </View>;
}

/**
 * Borderless rounded container: the card style everywhere. `glow` adds a soft
 * accent halo for the one card on a screen that matters most.
 */
export function Surface({ tone = 'card', glow = false, style, children }: {
  tone?: Tone; glow?: boolean; style?: StyleProp<ViewStyle>; children: ReactNode;
}) {
  const c = usePalette();
  const { bg } = toneColors(c, tone);
  const lifted = tone === 'card' || tone === 'raised' || tone === 'fill';
  return <View style={[{ backgroundColor: bg, borderRadius: radius.xxl, padding: 18, gap: 10,
    boxShadow: glow ? `0px 0px 36px ${c.glowSoft}` : lifted && c.mode === 'light' ? c.raised : undefined,
    borderWidth: c.mode === 'dark' && lifted ? StyleSheet.hairlineWidth : 0, borderColor: c.line }, style]}>
    {children}
  </View>;
}

/**
 * Square or rectangle tile used for settings and shortcuts. A square shows its
 * value above the title; a rectangle puts them on one line.
 */
export function Tile({ title, value, tone = 'card', square = false, href, onPress, selected, accessibilityLabel }: {
  title: string;
  value?: string;
  tone?: Tone;
  square?: boolean;
  href?: Href;
  onPress?: () => void;
  selected?: boolean;
  accessibilityLabel?: string;
}) {
  const c = usePalette();
  const { bg, fg, sub } = toneColors(c, tone);
  const style = StyleSheet.flatten([
    { backgroundColor: bg, borderRadius: radius.xxl, padding: 18 },
    c.mode === 'dark' ? { borderWidth: StyleSheet.hairlineWidth, borderColor: c.line } : { boxShadow: c.raised },
    square ? { width: '47.8%', aspectRatio: 1, justifyContent: 'space-between' } :
      { width: '100%', minHeight: 64, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  ]) as ViewStyle;
  const interactive = !!href || !!onPress;
  const content = <>
    {square && <Text numberOfLines={1} style={{ color: sub, fontSize: 13, fontWeight: '600' }}>{value ?? ' '}</Text>}
    <Text numberOfLines={2} style={{ color: fg, fontSize: square ? 16 : 15, fontWeight: square ? '700' : '500', flexShrink: 1 }}>{title}</Text>
    {!square && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }}>
      {!!value && <Text numberOfLines={1} style={{ color: sub, fontSize: 14, fontWeight: '600', flexShrink: 1 }}>{value}</Text>}
      {interactive && <Feather name="chevron-right" size={18} color={c.ink3} />}
    </View>}
  </>;
  // Display-only tiles are plain views, so screen readers don't announce a button.
  if (!interactive) return <View accessible accessibilityLabel={accessibilityLabel} style={style}>{content}</View>;
  const role = href ? 'link' : 'button';
  const state = selected === undefined ? undefined : { selected };
  if (href) return <Link href={href} asChild>
    <PressScale accessibilityRole={role} accessibilityLabel={accessibilityLabel} accessibilityState={state} style={style}>{content}</PressScale>
  </Link>;
  return <PressScale accessibilityRole={role} accessibilityLabel={accessibilityLabel} accessibilityState={state}
    onPress={onPress} style={style}>{content}</PressScale>;
}

/** Wraps tiles into rows; squares pair up two per row. */
export function TileGrid({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 }}>{children}</View>;
}

/** `glass` floats as Liquid Glass (for bars over content); `clear` has no fill at all. */
export type PillTone = 'primary' | 'accent' | 'secondary' | 'soft' | 'ghost' | 'danger' | 'glass' | 'clear' | Tone;

function pillColors(c: Palette, tone: PillTone) {
  switch (tone) {
    case 'glass': case 'clear':
      return { bg: 'transparent', fg: c.ink, border: 'transparent', glow: undefined };
    case 'primary': case 'ink': case 'inverse':
      return { bg: c.inverse, fg: c.onInverse, border: 'transparent',
        glow: c.mode === 'dark' ? `0px 0px 22px ${c.glowSoft}` : `0px 6px 16px ${c.glowSoft}` };
    case 'yellow':
      return { bg: c.highlight, fg: c.onHighlight, border: 'transparent', glow: `0px 6px 16px ${c.highlight}55` };
    case 'accent': case 'blue':
      return { bg: c.accent, fg: c.accentInk, border: 'transparent', glow: `0px 0px 24px ${c.glow}` };
    case 'ghost':
      return { bg: 'transparent', fg: c.ink, border: c.lineStrong, glow: undefined };
    case 'soft':
      // White pill that floats on a soft shadow, for secondary choices over tinted backgrounds.
      return { bg: c.surface, fg: c.ink, border: 'transparent', glow: c.raised };
    case 'danger': case 'softRed':
      return { bg: c.dangerSoft, fg: c.danger, border: 'transparent', glow: undefined };
    default:
      return { bg: c.surface2, fg: c.ink, border: 'transparent', glow: undefined };
  }
}

/**
 * Full-width pill button with press spring and haptic. `loading` keeps the
 * label (for screen readers and layout) but disables the button and shows a
 * spinner in place of the icon.
 */
export function PillButton({ label, href, onPress, tone = 'primary', disabled = false, loading = false, icon, compact = false }: {
  label: string; href?: Href; onPress?: () => void; tone?: PillTone; disabled?: boolean; loading?: boolean;
  icon?: FeatherName; compact?: boolean;
}) {
  const c = usePalette();
  const { bg, fg, border, glow } = pillColors(c, tone);
  const inactive = disabled || loading;
  const style: ViewStyle = { minHeight: compact ? 44 : 56, borderRadius: radius.pill, backgroundColor: bg,
    borderWidth: border === 'transparent' ? 0 : 1, borderColor: border, flexDirection: 'row', gap: 8,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: compact ? 18 : 24,
    opacity: disabled ? 0.45 : 1, boxShadow: inactive ? undefined : glow };
  const content = <>
    {tone === 'glass' && <Glass interactive style={[StyleSheet.absoluteFill, { borderRadius: radius.pill }]} />}
    {loading ? <ActivityIndicator size="small" color={fg} /> : !!icon && <AppIcon name={icon} size={compact ? 16 : 18} color={fg} />}
    <Text style={{ color: fg, fontSize: compact ? 13 : 15, fontWeight: '700' }}>{label}</Text>
  </>;
  const state = { disabled: inactive, busy: loading };
  if (href) return <Link href={href} asChild>
    <PressScale accessibilityRole="link" disabled={inactive} accessibilityState={state} haptic="soft" style={style}>{content}</PressScale>
  </Link>;
  return <PressScale accessibilityRole="button" disabled={inactive} accessibilityState={state} haptic="soft"
    onPress={onPress} style={style}>{content}</PressScale>;
}

/**
 * Round icon button for top bars (back, notifications, settings). The default
 * tone floats as Liquid Glass; `glassDelay` lets the glass appear after a
 * fade-in entrance (glass under a parent at opacity 0 never renders).
 */
export function IconButton({ icon, label, href, onPress, tone = 'card', size = 46, badge, glassDelay = 650 }: {
  icon: FeatherName; label: string; href?: Href; onPress?: () => void; tone?: Tone; size?: number; badge?: number;
  glassDelay?: number;
}) {
  const c = usePalette();
  const { bg, fg } = toneColors(c, tone);
  const glass = tone === 'card';
  const style: ViewStyle = { width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center',
    ...(glass ? {} : { backgroundColor: bg }) };
  const content = <>
    {glass && <Glass interactive delay={glassDelay} style={[StyleSheet.absoluteFill, { borderRadius: size / 2 }]} />}
    <AppIcon name={icon} size={Math.round(size * 0.42)} color={fg} />
    {!!badge && <View style={{ position: 'absolute', top: -2, right: -2, minWidth: 20, height: 20, borderRadius: 10,
      paddingHorizontal: 5, backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center',
      boxShadow: `0px 0px 12px ${c.glow}` }}>
      <Text style={{ color: c.accentInk, fontSize: 10, fontWeight: '700' }}>{badge > 9 ? '9+' : badge}</Text>
    </View>}
  </>;
  const a11y = badge ? `${label}, ${badge} new` : label;
  if (href) return <Link href={href} asChild>
    <PressScale accessibilityRole="link" accessibilityLabel={a11y} hitSlop={6} scaleTo={0.9} style={style}>{content}</PressScale>
  </Link>;
  return <PressScale accessibilityRole="button" accessibilityLabel={a11y} hitSlop={6} scaleTo={0.9} onPress={onPress} style={style}>
    {content}
  </PressScale>;
}

/**
 * One chip. `icon` takes a Feather name; `renderIcon` draws any other glyph
 * (e.g. MaterialCommunityIcons animals) in the given color and wins over `icon`.
 */
export type ChipOption<T extends string> = {
  label: string;
  value: T;
  icon?: FeatherName;
  renderIcon?: (color: string) => ReactNode;
};

/**
 * Single-choice chips. The selected pill slides between options instead of
 * jumping. Scrolls sideways and bleeds to the screen edges.
 */
export function ChipGroup<T extends string>({ options, value, onChange, accessibilityLabel }: {
  options: ChipOption<T>[]; value: T; onChange: (value: T) => void; accessibilityLabel: string;
}) {
  const c = usePalette();
  const [frames, setFrames] = useState<Record<string, { x: number; width: number }>>({});
  const x = useSharedValue(0);
  const width = useSharedValue(0);
  const target = frames[value];
  useEffect(() => {
    if (!target) return;
    if (width.value === 0) {
      // First layout: place the pill without animating in from the left edge.
      x.value = target.x;
      width.value = target.width;
      return;
    }
    x.value = withSpring(target.x, springs.settle);
    width.value = withSpring(target.width, springs.settle);
  }, [target, x, width]);
  const indicator = useAnimatedStyle(() => ({ width: width.value, opacity: width.value ? 1 : 0, transform: [{ translateX: x.value }] }));
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20, flexGrow: 0 }}
    contentContainerStyle={{ paddingHorizontal: 20 }} accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel}>
    <View style={{ flexDirection: 'row', gap: 8 }}>
      {/* Static backgrounds, then the sliding selection, then the labels on top. */}
      {options.map(option => frames[option.value] && <View key={`bg-${option.value}`} pointerEvents="none"
        style={{ position: 'absolute', top: 0, bottom: 0, left: frames[option.value].x, width: frames[option.value].width,
          borderRadius: radius.pill, backgroundColor: c.surface,
          ...(c.mode === 'dark' ? { borderWidth: StyleSheet.hairlineWidth, borderColor: c.line } : { boxShadow: c.raised }) }} />)}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, bottom: 0, left: 0, borderRadius: radius.pill,
        backgroundColor: c.inverse, boxShadow: `0px 0px 20px ${c.glowSoft}` }, indicator]} />
      {options.map(option => {
        const selected = option.value === value;
        return <PressScale key={option.value} accessibilityRole="radio" accessibilityState={{ checked: selected }}
          accessibilityLabel={option.label} onPress={() => onChange(option.value)}
          onLayout={event => {
            const { x: left, width: w } = event.nativeEvent.layout;
            setFrames(previous => previous[option.value]?.x === left && previous[option.value]?.width === w
              ? previous : { ...previous, [option.value]: { x: left, width: w } });
          }}
          style={{ minHeight: 44, paddingLeft: option.icon || option.renderIcon ? 6 : 18, paddingRight: 18, borderRadius: radius.pill,
            flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {(!!option.icon || !!option.renderIcon) && <View style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center',
            justifyContent: 'center', backgroundColor: selected ? c.onInverse : c.surface2 }}>
            {option.renderIcon ? option.renderIcon(selected ? c.inverse : c.ink)
              : <Feather name={option.icon!} size={15} color={selected ? c.inverse : c.ink} />}
          </View>}
          <Text style={{ color: selected ? c.onInverse : c.ink, fontSize: 13, fontWeight: '600' }}>{option.label}</Text>
        </PressScale>;
      })}
    </View>
  </ScrollView>;
}

/** Shown until a pet has an approved photo: the PawLink mascot on a soft fill. */
export function PetPhotoPlaceholder({ large = false }: { large?: boolean }) {
  const c = usePalette();
  return <View accessible accessibilityLabel="Photo coming soon" style={{ flex: 1, width: '100%', height: '100%',
    backgroundColor: c.surface2, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
    <View style={{ position: 'absolute', width: large ? 150 : 74, height: large ? 150 : 74,
      borderRadius: large ? 75 : 37, backgroundColor: c.accentSoft, right: large ? -30 : -18, top: large ? -36 : -16 }} />
    <DogMascot size={large ? 190 : 86} />
  </View>;
}

/** Pet photo that fades in once loaded, over a quiet fill. */
export function PetPhoto({ pet, style }: { pet: Pet; style: StyleProp<ViewStyle> }) {
  const c = usePalette();
  const photo = pet.media[0];
  const opacity = useSharedValue(0);
  const fadeIn = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <View style={[{ overflow: 'hidden', backgroundColor: c.surface2 }, style]}>
    {photo?.url ? <Animated.Image source={{ uri: photo.url }} accessibilityLabel={photo.alt_text}
      onLoad={() => { opacity.value = withTiming(1, { duration: 420 }); }}
      style={[{ width: '100%', height: '100%' }, fadeIn]} resizeMode="cover" /> : <PetPhotoPlaceholder />}
  </View>;
}

const onHold = (pet: Pet) => pet.availability !== 'in_care';

/**
 * Link to a pet profile with the iOS niceties: the card zooms into the
 * profile's hero photo (Apple's zoom transition, iOS 18+) and a long press
 * opens a native menu. Other platforms get a plain link.
 */
function PetLink({ pet, children }: { pet: Pet; children: React.ReactElement }) {
  const router = useRouter();
  return <Link href={{ pathname: '/pets/[id]', params: { id: pet.id } }} asChild>
    <Link.Trigger withAppleZoom>{children}</Link.Trigger>
    <Link.Menu>
      <Link.MenuAction icon="bubble.left" onPress={() => router.push('/chat')}>{`Ask about ${pet.name}`}</Link.MenuAction>
      <Link.MenuAction icon="square.and.arrow.up" onPress={() => void sharePet(pet)}>Share</Link.MenuAction>
    </Link.Menu>
  </Link>;
}

export function NativePetRow({ pet }: { pet: Pet }) {
  const c = usePalette();
  return <PetLink pet={pet}>
    <PressScale accessibilityRole="link" accessibilityLabel={`Meet ${pet.name}, ${pet.age_label}, ${pet.breed}`} scaleTo={0.97}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 10, borderRadius: radius.xxl, backgroundColor: c.surface,
        ...(c.mode === 'dark' ? { borderWidth: StyleSheet.hairlineWidth, borderColor: c.line } : { boxShadow: c.raised }) }}>
      <PetPhoto pet={pet} style={{ width: 76, height: 76, borderRadius: radius.lg }} />
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <Text numberOfLines={1} style={typeScale.headline}>{pet.name}</Text>
        <Text numberOfLines={1} style={{ color: c.ink2, fontSize: 13 }}>{pet.breed} · {pet.age_label}</Text>
        {onHold(pet) && <StatusPill label="On hold" tone="yellow" />}
      </View>
      <AppIcon name="arrow-up-right" size={18} color={c.ink3} />
    </PressScale>
  </PetLink>;
}

export function NativePetCard({ pet, wide = false, width }: { pet: Pet; wide?: boolean; width?: DimensionValue }) {
  const c = usePalette();
  return <PetLink pet={pet}>
    <PressScale accessibilityRole="link" accessibilityLabel={`Meet ${pet.name}, ${pet.age_label}, ${pet.breed}`} scaleTo={0.97}
      style={{ width: width ?? (wide ? '100%' : '48%'), minWidth: 0, gap: 10, padding: 8, paddingBottom: 14,
        borderRadius: radius.xxl, backgroundColor: c.surface,
        ...(c.mode === 'dark' ? { borderWidth: StyleSheet.hairlineWidth, borderColor: c.line } : { boxShadow: c.raised }) }}>
      <View>
        <PetPhoto pet={pet} style={{ width: '100%', height: wide ? 220 : 150, borderRadius: radius.lg + 2 }} />
        {onHold(pet) && <StatusPill label="On hold" tone="yellow" style={{ position: 'absolute', top: 10, left: 10 }} />}
      </View>
      <View style={{ gap: 2, paddingHorizontal: 8 }}>
        <Text numberOfLines={1} style={[typeScale.headline, { fontSize: 15, lineHeight: 20 }]}>{pet.name}</Text>
        <Text numberOfLines={1} style={{ color: c.ink2, fontSize: 13 }}>{pet.breed} · {pet.age_label}</Text>
      </View>
    </PressScale>
  </PetLink>;
}

/**
 * Photo-led pet tile: the photo fills the card, with the pet's life stage in
 * a chip and the name over a soft shade. Used for Home's gallery grid.
 */
export function NativePetTile({ pet, width, height = 230 }: { pet: Pet; width: DimensionValue; height?: number }) {
  const c = usePalette();
  const stage = pet.age_group ? pet.age_group[0].toUpperCase() + pet.age_group.slice(1) : '';
  return <PetLink pet={pet}>
    <PressScale accessibilityRole="link" accessibilityLabel={`Meet ${pet.name}, ${pet.age_label}, ${pet.breed}`} scaleTo={0.97}
      style={{ width, height, borderRadius: radius.xxl, boxShadow: c.raised }}>
      <View style={{ flex: 1, borderRadius: radius.xxl, overflow: 'hidden', backgroundColor: c.surface2 }}>
        <PetPhoto pet={pet} style={StyleSheet.absoluteFill} />
        <LinearGradient pointerEvents="none" colors={['rgba(10,16,32,0)', 'rgba(10,16,32,0.66)']}
          style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '58%' }} />
        {!!stage && <View style={{ position: 'absolute', top: 12, right: 12, paddingHorizontal: 11, paddingVertical: 5,
          borderRadius: 999, backgroundColor: 'rgba(10,16,32,0.38)', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.35)' }}>
          <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '700' }}>{stage}</Text>
        </View>}
        {onHold(pet) && <StatusPill label="On hold" tone="yellow" style={{ position: 'absolute', top: 12, left: 12 }} />}
        <View style={{ position: 'absolute', left: 14, right: 12, bottom: 14, flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text numberOfLines={1} style={{ color: '#FFFFFF', fontSize: 16, lineHeight: 20, fontWeight: '700' }}>{pet.name}</Text>
            <Text numberOfLines={1} style={{ color: 'rgba(255,255,255,0.82)', fontSize: 12 }}>{pet.breed}</Text>
          </View>
          <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
            <AppIcon name="arrow-up-right" size={15} color={c.ink} />
          </View>
        </View>
      </View>
    </PressScale>
  </PetLink>;
}

/** Empty state: a short title, an optional line, and an optional action. */
/** Icon badge for empty states: fades up, then a soft ring breathes around it. */
function EmptyBadge({ icon }: { icon: FeatherName }) {
  const c = usePalette();
  const pulse = usePulse(true, 2400);
  const ring = useAnimatedStyle(() => ({ opacity: 0.5 * (1 - pulse.value), transform: [{ scale: 1 + pulse.value * 0.35 }] }));
  return <Animated.View entering={FadeInDown.duration(420).delay(120).easing(easeOut)}
    style={{ width: 48, height: 48, marginBottom: 4, alignItems: 'center', justifyContent: 'center' }}>
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', width: 48, height: 48, borderRadius: 24,
      backgroundColor: c.accentSoft }, ring]} />
    <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: c.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
      <AppIcon name={icon} size={20} color={c.accentText} />
    </View>
  </Animated.View>;
}

/** Empty or error state; `icon` adds a friendly accent-tinted badge above the title. */
export function NativeEmpty({ title, body, icon, children }: {
  title: string; body?: string; icon?: FeatherName; children?: ReactNode;
}) {
  const c = usePalette();
  return <Surface style={{ alignItems: 'center', paddingVertical: 28, gap: 8 }}>
    {!!icon && <EmptyBadge icon={icon} />}
    <Text accessibilityRole="header" style={[typeScale.headline, { textAlign: 'center' }]}>{title}</Text>
    {!!body && <Text style={[typeScale.subhead, { color: c.ink2, textAlign: 'center' }]}>{body}</Text>}
    {children}
  </Surface>;
}

const TRACK_W = 52;
const TRACK_H = 32;
const THUMB = 26;

/**
 * On/off toggle drawn in the theme instead of the platform switch, whose
 * thumb ignores custom colors on recent iOS. The thumb springs across and the
 * track lights up in the accent with a soft glow when on.
 */
export function Toggle({ value, onValueChange, accessibilityLabel, disabled = false }: {
  value: boolean; onValueChange: (value: boolean) => void; accessibilityLabel: string; disabled?: boolean;
}) {
  const c = usePalette();
  const progress = useSharedValue(value ? 1 : 0);
  useEffect(() => {
    progress.value = withSpring(value ? 1 : 0, springs.settle);
  }, [value, progress]);
  const thumb = useAnimatedStyle(() => ({
    transform: [{ translateX: 3 + progress.value * (TRACK_W - THUMB - 6) }, { scale: 0.92 + Math.abs(progress.value - 0.5) * 0.16 }],
  }));
  const lit = useAnimatedStyle(() => ({ opacity: progress.value }));
  return <PressScale accessibilityRole="switch" accessibilityLabel={accessibilityLabel}
    accessibilityState={{ checked: value, disabled }} disabled={disabled} hitSlop={8} scaleTo={0.94}
    onPress={() => onValueChange(!value)}
    style={{ width: TRACK_W, height: TRACK_H, borderRadius: TRACK_H / 2, backgroundColor: c.surface3,
      justifyContent: 'center', opacity: disabled ? 0.45 : 1 }}>
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: TRACK_H / 2, backgroundColor: c.accent,
      boxShadow: `0px 0px 14px ${c.glowSoft}` }, lit]} />
    <Animated.View pointerEvents="none" style={[{ width: THUMB, height: THUMB, borderRadius: THUMB / 2,
      backgroundColor: value ? c.accentInk : c.ink, boxShadow: '0px 1px 3px rgba(0,0,0,0.3)' }, thumb]} />
  </PressScale>;
}

/** Text-only inline action, used inside empty states and lists. */
export function TextAction({ label, href, onPress }: { label: string; href?: Href; onPress?: () => void }) {
  const c = usePalette();
  const text = <Text style={[typeScale.callout, { color: c.accentText, fontWeight: '600' }]}>{label}</Text>;
  if (href) return <Link href={href} asChild><PressScale accessibilityRole="link" style={{ minHeight: 44, justifyContent: 'center' }}>{text}</PressScale></Link>;
  return <PressScale accessibilityRole="button" onPress={onPress} style={{ minHeight: 44, justifyContent: 'center' }}>{text}</PressScale>;
}
