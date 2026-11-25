import { View } from 'react-native';
import { Link, type Href } from 'expo-router';
import Feather from '@expo/vector-icons/Feather';
import type { FeatherName } from '../../../components/NativeUI';
import { NativeText as Text } from '../../../components/NativeTypography';
import { PressScale } from '../../../components/motion';
import { useTheme } from '../../../lib/appearance';
import { withAlpha } from '../../../lib/theme';
import { HomeSectionHeader } from './HomeSection';

const actions: { href: Href; title: string; detail: string; icon: FeatherName; featured?: boolean }[] = [
  { href: '/pets', title: 'Find a\npet', detail: 'Every shelter', icon: 'search', featured: true },
  { href: '/shelters', title: 'Visit\nshelters', detail: 'Meet the teams', icon: 'home' },
  { href: '/report', title: 'Report an\nanimal', detail: 'Private and safe', icon: 'alert-triangle' },
  { href: '/volunteer', title: 'Lend a\nhand', detail: 'Volunteer', icon: 'users' },
];

function Action({ action }: { action: (typeof actions)[number] }) {
  const { c } = useTheme();
  const on = !!action.featured;
  const ink = on ? c.accentInk : c.ink;
  return <Link href={action.href} asChild>
    <PressScale accessibilityRole="link" accessibilityLabel={`${action.title.replace('\n', ' ')}, ${action.detail}`}
      haptic="soft" scaleTo={0.965} style={{ width: '48%', borderRadius: 26, boxShadow: on ? '0px 10px 24px rgba(17,24,39,0.14)' : '0px 6px 18px rgba(17,24,39,0.05)' }}>
      <View style={{ minHeight: 152, borderRadius: 26, overflow: 'hidden', padding: 14, justifyContent: 'space-between',
        backgroundColor: on ? c.accent : c.surface }}>
        {/* A large faint copy of the icon, for texture. */}
        <View pointerEvents="none" style={{ position: 'absolute', right: -18, top: -14, opacity: on ? 0.08 : 0.03 }}>
          <Feather name={action.icon} size={96} color={on ? '#FFFFFF' : c.ink} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
          <View style={{ width: 44, height: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center',
            backgroundColor: on ? 'rgba(255,255,255,0.18)' : c.surface2 }}>
            <Feather name={action.icon} size={19} color={ink} />
          </View>
          <Text style={{ flex: 1, color: ink, fontSize: 15, lineHeight: 19, fontWeight: '600', paddingTop: 2 }}>{action.title}</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <Text numberOfLines={1} style={{ flex: 1, color: on ? withAlpha(c.accentInk, 0.7) : c.ink3, fontSize: 12 }}>{action.detail}</Text>
          <View style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center',
            backgroundColor: on ? '#FFFFFF' : 'transparent' }}>
            <Feather name="arrow-up-right" size={17} color={on ? c.accent : c.ink} />
          </View>
        </View>
      </View>
    </PressScale>
  </Link>;
}

/** Four one-tap shortcuts in a 2×2 grid; the first is the featured action. */
export function QuickActions() {
  return <View style={{ gap: 12 }}>
    <HomeSectionHeader title="Quick actions" action="One tap" />
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 }}>
      {actions.map(action => <Action key={String(action.href)} action={action} />)}
    </View>
  </View>;
}
