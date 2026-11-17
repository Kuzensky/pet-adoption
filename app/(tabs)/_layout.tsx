import { Stack } from 'expo-router';
import { useTheme } from '../../src/lib/appearance';

/**
 * Home, Pets, Chat and Profile. Each screen draws its own title, and the
 * floating navigation (src/components/Dock.tsx) switches between them with a
 * quick cross-fade.
 */
export default function PublicTabs() {
  const { c } = useTheme();
  return <Stack screenOptions={{
    headerShown: false,
    animation: 'fade',
    animationDuration: 220,
    contentStyle: { backgroundColor: c.bg },
  }} />;
}
