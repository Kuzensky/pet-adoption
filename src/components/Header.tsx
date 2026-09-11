import { Link, usePathname } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../modules/auth/provider';
import { isDemo } from '../lib/supabase';
import {
  bp,
  colors,
  motion,
  radius,
  space,
  transition,
  useInteraction,
  useLayout,
} from '../lib/theme';
import { Button } from './ui';
import { Wordmark } from './Wordmark';

function NavLink({ href, label, active }: { href: string; label: string; active: boolean }) {
  const { hovered, handlers } = useInteraction();
  return (
    <Link href={href as '/pets'} asChild>
      <Pressable
        accessibilityRole="link"
        aria-current={active ? 'page' : undefined}
        {...handlers}
        // Flattened for <Link asChild>, which forwards a single style object.
        style={StyleSheet.flatten([
          {
            paddingHorizontal: space.md,
            minHeight: 44,
            justifyContent: 'center',
            borderRadius: radius.sm,
            backgroundColor: hovered ? colors.surfaceAlt : 'transparent',
            borderBottomWidth: 2,
            borderBottomColor: active ? colors.primary : 'transparent',
          },
          transition('background-color', motion.fast),
        ])}
      >
        <Text
          style={{
            fontSize: 14,
            fontWeight: active ? '700' : '500',
            color: active ? colors.primaryHover : colors.ink,
          }}
        >
          {label}
        </Text>
      </Pressable>
    </Link>
  );
}

export function Header() {
  const { width } = useLayout();
  const { user } = useAuth();
  const path = usePathname();
  const links = [
    { href: '/pets', label: 'Find a pet' },
    { href: '/about', label: 'How it works' },
    { href: '/volunteer', label: 'Volunteer' },
  ] as const;
  const compact = width < bp.sm;
  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderBottomWidth: 1,
        borderBottomColor: colors.line,
      }}
    >
      {!!isDemo && (
        <View
          style={{
            backgroundColor: colors.highlightSoft,
            borderBottomWidth: 1,
            borderBottomColor: colors.highlightBorder,
            paddingVertical: 7,
            paddingHorizontal: space.lg,
          }}
        >
          <Text
            style={{
              fontSize: 11,
              fontWeight: '600',
              textAlign: 'center',
              color: colors.highlightInk,
            }}
          >
            DEMO WORKSPACE · Sample pets and temporary data · No real requests are sent
          </Text>
        </View>
      )}
      <View
        style={{
          maxWidth: 1160,
          width: '100%',
          alignSelf: 'center',
          paddingHorizontal: compact ? space.lg : space.xxxl,
          paddingVertical: space.md,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: space.lg,
        }}
      >
        <Wordmark />
        {/* Centered nav where there is room; the flex:1 spacers keep it optically
            centered regardless of how wide the logo and actions are. */}
        {width >= 850 && (
          <View
            style={{
              flex: 1,
              flexDirection: 'row',
              gap: space.xs,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {links.map((l) => (
              <NavLink key={l.href} href={l.href} label={l.label} active={path === l.href} />
            ))}
          </View>
        )}
        <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
          {width >= 650 && (
            <Button href="/report" variant="ghost" small>
              Report an animal
            </Button>
          )}
          <Button
            href={user ? '/dashboard' : '/auth'}
            variant={user ? 'secondary' : 'primary'}
            small
            icon={user ? 'person-outline' : 'log-in-outline'}
          >
            {user ? 'My dashboard' : 'Sign in'}
          </Button>
        </View>
      </View>
      {width < 850 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: compact ? space.lg : space.xxxl,
            gap: space.xl,
            paddingBottom: space.md,
          }}
        >
          {[...links, { href: '/report', label: 'Report an animal' }].map((l) => {
            const active = path === l.href;
            return (
              <Link
                key={l.href}
                href={l.href as '/pets'}
                style={{
                  fontSize: 13,
                  fontWeight: active ? '700' : '500',
                  color: active ? colors.primaryHover : colors.ink,
                  paddingVertical: space.sm,
                }}
              >
                {l.label}
              </Link>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}
