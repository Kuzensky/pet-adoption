import { NativeTabs } from 'expo-router/native-tabs';
import { useTheme } from '../../src/lib/appearance';

/**
 * The system tab bar: Liquid Glass on iOS 26+, with Apple's own selection,
 * scroll-to-minimize and tap-to-top. Pets is the system search tab, so it
 * sits apart on the right and opens into a search field. Profile lives
 * outside this tab group entirely, reached only from Home's header — a
 * `hidden` NativeTabs.Trigger can't be navigated to at all, so it can't
 * double as a tab-bar-less route.
 */
export default function PublicTabs() {
  const { c } = useTheme();
  return <NativeTabs tintColor={c.accent} minimizeBehavior="onScrollDown" labelVisibilityMode="unlabeled">
    <NativeTabs.Trigger name="index">
      <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} md="home" />
      <NativeTabs.Trigger.Label hidden>Home</NativeTabs.Trigger.Label>
    </NativeTabs.Trigger>
    <NativeTabs.Trigger name="chat">
      <NativeTabs.Trigger.Icon sf={{ default: 'message', selected: 'message.fill' }} md="chat" />
      <NativeTabs.Trigger.Label hidden>Messages</NativeTabs.Trigger.Label>
    </NativeTabs.Trigger>
    <NativeTabs.Trigger name="activity">
      <NativeTabs.Trigger.Icon sf={{ default: 'heart', selected: 'heart.fill' }} md="favorite" />
      <NativeTabs.Trigger.Label hidden>Journey</NativeTabs.Trigger.Label>
    </NativeTabs.Trigger>
    <NativeTabs.Trigger name="pets" role="search">
      <NativeTabs.Trigger.Label hidden>Search</NativeTabs.Trigger.Label>
    </NativeTabs.Trigger>
  </NativeTabs>;
}
