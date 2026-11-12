import { usePathname, useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { colors, space } from '../lib/theme';
import { Icon } from './ui';
import { nativeColors } from './NativeUI';

const titles: Record<string, string> = {
  '/pets': 'Find pets', '/activity': 'Activity', '/report': 'Report an animal',
  '/settings': 'Settings', '/profile': 'Account', '/volunteer': 'Volunteer', '/about': 'How it works',
  '/privacy': 'Privacy', '/auth': 'Account',
};

/** Android back bar for inner screens; iOS uses the native stack header instead. */
export function Header() {
  const path = usePathname();
  const router = useRouter();
  const title = titles[path] || (path.startsWith('/pets/') ? 'Pet profile' : 'PawLink');
  return <View style={{ minHeight: 54, backgroundColor: nativeColors.canvas,
    paddingHorizontal: space.lg, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
    <Pressable accessibilityRole="button" accessibilityLabel="Go back"
      onPress={() => router.canGoBack() ? router.back() : router.replace('/')}
      style={{ width: 42, height: 42, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name="chevron-back" size={23} color={colors.ink} />
    </Pressable>
    <Text numberOfLines={1} style={{ flex: 1, color: colors.ink, fontFamily: 'Inter_800ExtraBold', fontSize: 17 }}>{title}</Text>
  </View>;
}
