import { Link, usePathname } from 'expo-router';
import { Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { useAuth } from '../modules/auth/provider';
import { isDemo } from '../lib/supabase';
import { colors, serif } from '../lib/theme';
import { Button, Icon } from './ui';
export function Header() {
  const { width } = useWindowDimensions();
  const { user } = useAuth();
  const path = usePathname();
  const links = [
    { href: '/pets', label: 'Find a pet' },
    { href: '/about', label: 'How it works' },
    { href: '/volunteer', label: 'Volunteer' },
  ] as const;
  return (
    <View
      style={{
        backgroundColor: colors.background,
        borderBottomWidth: 1,
        borderBottomColor: colors.line,
      }}
    >
      {!!isDemo && (
        <View style={{ backgroundColor: colors.pale, padding: 7 }}>
          <Text style={{ fontSize: 11, textAlign: 'center', color: colors.green }}>
            DEMO WORKSPACE · Sample pets and temporary data · No real requests are sent
          </Text>
        </View>
      )}
      <View
        style={{
          maxWidth: 1200,
          width: '100%',
          alignSelf: 'center',
          paddingHorizontal: width < 600 ? 20 : 40,
          paddingVertical: 20,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 20,
        }}
      >
        <Link href="/" asChild>
          <Pressable
            accessibilityLabel="Kindred home"
            style={{ flexDirection: 'row', gap: 9, alignItems: 'center' }}
          >
            <View
              style={{
                width: 35,
                height: 35,
                backgroundColor: colors.green,
                borderRadius: 12,
                alignItems: 'center',
                justifyContent: 'center',
                transform: [{ rotate: '-9deg' }],
              }}
            >
              <Icon name="paw" color="white" size={22} />
            </View>
            <Text style={{ fontFamily: serif, fontSize: 29, color: colors.ink, letterSpacing: -1 }}>
              kindred<Text style={{ color: '#B89461' }}>.</Text>
            </Text>
          </Pressable>
        </Link>
        {width >= 850 && (
          <View style={{ flexDirection: 'row', gap: 28, alignItems: 'center' }}>
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                style={{
                  fontSize: 14,
                  fontWeight: path === l.href ? '700' : '400',
                  color: colors.ink,
                }}
              >
                {l.label}
              </Link>
            ))}
          </View>
        )}
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
          {width >= 650 && (
            <Button href="/report" variant="ghost" small>
              Report an animal
            </Button>
          )}
          <Button
            href={user ? '/dashboard' : '/auth'}
            variant="secondary"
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
          contentContainerStyle={{ paddingHorizontal: 20, gap: 24, paddingBottom: 14 }}
        >
          {[...links, { href: '/report', label: 'Report an animal' }].map((l) => (
            <Link
              key={l.href}
              href={l.href as '/pets'}
              style={{ fontSize: 13, color: colors.ink, paddingVertical: 8 }}
            >
              {l.label}
            </Link>
          ))}
        </ScrollView>
      )}
    </View>
  );
}
