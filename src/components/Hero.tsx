import { Image, Text, View } from 'react-native';
import { Button, Icon, styles } from './ui';
import { bp, colors, display, radius, space, useLayout } from '../lib/theme';

/** Intrinsic size of the cutout — kept so the silhouette is never distorted. */
const DOG_ASPECT = 1122 / 1402;

/**
 * Small factual note placed around the headline. These describe how the
 * product actually works; no ratings, counts or testimonials.
 */
function AccentBadge({
  icon,
  label,
  tint,
  ink,
}: {
  icon: React.ComponentProps<typeof Icon>['name'];
  label: string;
  tint: string;
  ink: string;
}) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.sm,
        backgroundColor: tint,
        borderRadius: radius.pill,
        paddingVertical: space.sm,
        paddingHorizontal: space.md + 2,
        minHeight: 36,
      }}
    >
      <Icon name={icon} size={15} color={ink} />
      <Text style={{ fontSize: 12, fontWeight: '700', color: ink }}>{label}</Text>
    </View>
  );
}

/** Purely decorative circle. */
function Dot({
  size,
  color,
  style,
}: {
  size: number;
  color: string;
  style: { top?: number; bottom?: number; left?: number; right?: number };
}) {
  return (
    <View
      aria-hidden={true}
      style={{
        position: 'absolute',
        pointerEvents: 'none',
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
        ...style,
      }}
    />
  );
}

export function Hero() {
  const { width } = useLayout();
  const wide = width >= bp.lg;
  const medium = width >= bp.md;
  const tiny = width < 380;

  // The headline is the loudest element on the page, so it is sized off the
  // viewport rather than a fixed scale.
  const headline = wide ? 76 : medium ? 56 : tiny ? 32 : 38;
  const headlineLeading = Math.round(headline * 1.02);

  // On narrow screens the dog sits in the flow below the words so it can never
  // sit on top of the heading or the actions.
  const dogWidth = wide ? 340 : medium ? 300 : Math.min(240, width - space.xl * 4);

  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.line,
        borderRadius: radius.xl + 8,
        paddingTop: wide ? 56 : space.xxxl,
        paddingHorizontal: medium ? space.xxxl : space.xl,
        paddingBottom: medium ? space.xxxl : space.xxl,
        overflow: 'hidden',
        position: 'relative',
      }}
    >
      {/* Decorative accents. Hidden from assistive tech. */}
      <Dot size={wide ? 120 : 64} color={colors.highlight} style={{ top: 24, left: -20 }} />
      {medium && <Dot size={wide ? 88 : 48} color={colors.primary} style={{ top: 90, right: 28 }} />}
      {/* Only on wide screens: on narrow layouts this position falls behind the
          trust copy, and tinted text backgrounds cost contrast. */}
      {wide && <Dot size={40} color={colors.highlight} style={{ bottom: 140, left: 44 }} />}

      <View style={{ alignItems: 'center', gap: space.lg }}>
        <AccentBadge
          icon="paw"
          label="Shelter adoption, done thoughtfully"
          tint={colors.highlight}
          ink={colors.ink}
        />
        <Text
          accessibilityRole="header"
          aria-level={1}
          style={{
            fontFamily: display,
            fontSize: headline,
            lineHeight: headlineLeading,
            letterSpacing: headline * -0.035,
            color: colors.charcoal,
            textAlign: 'center',
          }}
        >
          Adopt love,{'\n'}find your forever.
        </Text>
        <Text
          style={{
            fontSize: medium ? 16 : 15,
            lineHeight: medium ? 26 : 23,
            color: colors.muted,
            textAlign: 'center',
            maxWidth: 460,
          }}
        >
          Meet the pets in our shelter’s care and start a conversation with the people who know them
          best.
        </Text>
        {/* Below the widest breakpoint the actions sit here, above the cutout,
            so they stay reachable without scrolling past it. On wide screens
            they live in the lower-right block instead — rendered once either
            way, so "View pets" is never a duplicate control. */}
        {!wide && <HeroActions />}
      </View>

      {/* The cutout sits below the words, never over them. `contain` inside a
          ratio-locked wrapper keeps the full silhouette: react-native-web gives
          a required asset its intrinsic height, which would beat aspectRatio
          if the ratio lived on the Image itself. */}
      <View
        style={{
          flexDirection: wide ? 'row' : 'column',
          alignItems: wide ? 'flex-end' : 'center',
          justifyContent: 'center',
          gap: wide ? space.xxl : space.xl,
          marginTop: space.lg,
        }}
      >
        {wide && <TrustNote align="left" />}
        <View style={{ width: dogWidth, aspectRatio: DOG_ASPECT }}>
          <Image
            source={require('../../assets/pawlink-hero-dog.png')}
            accessibilityLabel="A friendly dog sitting and looking toward the camera"
            resizeMode="contain"
            style={{ width: '100%', height: '100%' }}
          />
        </View>
        {wide && <WhatWeDo align="right" withActions />}
      </View>

      {/* Below the widest breakpoint the same two notes stack under the dog so
          they never compete with it for width. */}
      {!wide && (
        <View
          style={{
            flexDirection: medium ? 'row' : 'column',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: space.xl,
            marginTop: space.xl,
          }}
        >
          <TrustNote align="left" />
          <WhatWeDo align="left" />
        </View>
      )}
    </View>
  );
}

function TrustNote({ align }: { align: 'left' | 'right' }) {
  return (
    <View style={{ flex: 1, maxWidth: 240, gap: space.sm, alignItems: 'flex-start' }}>
      <AccentBadge
        icon="people-outline"
        label="Human-reviewed"
        tint={colors.highlight}
        ink={colors.charcoal}
      />
      <Text style={{ fontSize: 13, lineHeight: 20, color: colors.muted, textAlign: align }}>
        Every application is read by a person on our shelter team. There is no automated adopter
        score.
      </Text>
    </View>
  );
}

function WhatWeDo({
  align,
  withActions = false,
}: {
  align: 'left' | 'right';
  withActions?: boolean;
}) {
  return (
    <View
      style={{
        flex: 1,
        maxWidth: withActions ? 336 : 240,
        gap: space.sm,
        alignItems: align === 'right' ? 'flex-end' : 'flex-start',
      }}
    >
      <Text
        style={[styles.overline, { color: colors.primaryHover }]}
        accessibilityRole="header"
        aria-level={2}
      >
        WHAT WE DO
      </Text>
      <Text style={{ fontSize: 13, lineHeight: 20, color: colors.muted, textAlign: align }}>
        One shelter, one place: browse pets ready for adoption, apply, and report an animal that
        needs help.
      </Text>
      {!!withActions && <HeroActions align={align} />}
    </View>
  );
}

function HeroActions({ align = 'center' }: { align?: 'left' | 'right' | 'center' }) {
  return (
    <View
      style={[
        styles.row,
        {
          gap: space.sm,
          marginTop: space.xs,
          justifyContent:
            align === 'center' ? 'center' : align === 'right' ? 'flex-end' : 'flex-start',
        },
      ]}
    >
      <Button href="/pets" icon="paw-outline">
        View pets
      </Button>
      <Button href="/report" variant="secondary" icon="alert-circle-outline">
        Report an animal
      </Button>
    </View>
  );
}
