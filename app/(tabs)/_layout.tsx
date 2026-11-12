import { Platform } from 'react-native';
import { Stack, type NativeStackHeaderItem, useRouter } from 'expo-router';
import { PawLinkMark } from '../../src/components/PawLinkMark';

function toolbarButton(label: string, symbol: 'bell' | 'person.crop.circle' | 'gearshape', onPress: () => void): NativeStackHeaderItem {
  return {
    type: 'button',
    label: '',
    accessibilityLabel: label,
    icon: { type: 'sfSymbol', name: symbol },
    identifier: `pawlink.${symbol}`,
    onPress,
  };
}

/**
 * Home, Find pets and Activity. Switching between them happens in the floating
 * pill navigation (src/components/Dock.tsx) rendered by the root layout, on
 * both iOS and Android, so this group is a plain stack without a tab bar.
 */
export default function PublicTabs() {
  const router = useRouter();
  return <>
    {Platform.OS === 'ios' && <Stack.Screen options={{
      headerBackVisible: false,
      headerTitle: () => <PawLinkMark size={34} />,
      unstable_headerRightItems: () => [
        toolbarButton('Updates', 'bell', () => router.navigate('/activity')),
        toolbarButton('Account', 'person.crop.circle', () => router.push('/profile')),
        toolbarButton('Settings', 'gearshape', () => router.push('/settings')),
      ],
    }} />}
    <Stack screenOptions={{ headerShown: false, animation: 'none' }} />
  </>;
}
