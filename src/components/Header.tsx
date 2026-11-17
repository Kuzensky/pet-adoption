import { usePathname, useRouter } from 'expo-router';
import { View } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import { space } from '../lib/theme';
import { useTheme } from '../lib/appearance';
import { PressScale } from './motion';
import { NativeText as Text } from './NativeTypography';

const titles: Record<string, string> = {
  '/pets': 'Find pets', '/activity': 'Activity', '/report': 'Report an animal',
  '/settings': 'Settings', '/profile': 'Account', '/volunteer': 'Volunteer', '/about': 'How it works',
  '/privacy': 'Privacy', '/auth': 'Account',
};

/** Android back bar for inner screens; iOS uses the native stack header instead. */
export function Header() {
  const path = usePathname();
  const router = useRouter();
  const { c } = useTheme();
  const title = titles[path] || (path.startsWith('/pets/') ? 'Pet profile' : 'PawLink');
  return <View style={{ minHeight: 56, backgroundColor: c.bg,
    paddingHorizontal: space.lg, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
    <PressScale accessibilityRole="button" accessibilityLabel="Go back" scaleTo={0.9}
      onPress={() => router.canGoBack() ? router.back() : router.replace('/')}
      style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surface }}>
      <Feather name="chevron-left" size={22} color={c.ink} />
    </PressScale>
    <Text numberOfLines={1} style={{ flex: 1, fontSize: 16, fontWeight: '700' }}>{title}</Text>
  </View>;
}
