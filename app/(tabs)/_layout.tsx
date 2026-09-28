import { Platform, Pressable, StyleSheet } from 'react-native';
import { Stack, type NativeStackHeaderItem, usePathname, useRouter } from 'expo-router';
import { NativeTabs } from 'expo-router/unstable-native-tabs';
import { FullWindowOverlay } from 'react-native-screens';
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

export default function PublicTabs() {
  const router = useRouter();
  const path = usePathname();
  if (Platform.OS !== 'ios') return <Stack screenOptions={{ headerShown: false }} />;

  // UIKit owns the tab bar material, contrast, and transition. Keep it untinted.
  return <>
  <Stack.Screen options={{
    headerBackVisible: false,
    headerTitle: () => <PawLinkMark size={34} />,
    unstable_headerRightItems: () => [
      toolbarButton('Updates', 'bell', () => router.navigate('/activity')),
      toolbarButton('Account', 'person.crop.circle', () => router.push('/profile')),
      toolbarButton('Settings', 'gearshape', () => router.push('/settings')),
    ],
  }} />
  <NativeTabs>
    <NativeTabs.Trigger name="index" disableAutomaticContentInsets>
      <NativeTabs.Trigger.Icon sf="house.fill" />
      <NativeTabs.Trigger.Label hidden>Home</NativeTabs.Trigger.Label>
    </NativeTabs.Trigger>
    <NativeTabs.Trigger name="pets" disableAutomaticContentInsets>
      <NativeTabs.Trigger.Icon sf="magnifyingglass.circle.fill" />
      <NativeTabs.Trigger.Label hidden>Find pets</NativeTabs.Trigger.Label>
    </NativeTabs.Trigger>
    <NativeTabs.Trigger name="activity" disableAutomaticContentInsets>
      <NativeTabs.Trigger.Icon sf="clock.fill" />
      <NativeTabs.Trigger.Label hidden>Activity</NativeTabs.Trigger.Label>
    </NativeTabs.Trigger>
    <NativeTabs.Trigger name="report-action" role="search" disabled disablePopToTop disableScrollToTop>
      <NativeTabs.Trigger.Icon sf="exclamationmark.bubble.fill" />
      <NativeTabs.Trigger.Label hidden>Report</NativeTabs.Trigger.Label>
    </NativeTabs.Trigger>
  </NativeTabs>
  {['/', '/pets', '/activity'].includes(path) && <FullWindowOverlay unstable_accessibilityContainerViewIsModal={false}>
    <Pressable accessibilityRole="button" accessibilityLabel="Report an animal"
      onPress={() => router.push('/report')} style={styles.reportTouchTarget} />
  </FullWindowOverlay>}
  </>;
}

const styles = StyleSheet.create({
  reportTouchTarget: { position: 'absolute', right: 16, bottom: 16, width: 72, height: 72 },
});
