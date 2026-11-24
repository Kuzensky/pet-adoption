import { View } from 'react-native';
import { Link, type Href } from 'expo-router';
import { NativeText as Text } from '../../../components/NativeTypography';
import { PressScale } from '../../../components/motion';
import { useTheme } from '../../../lib/appearance';

/** Bold uppercase section heading with a quiet action on the right. */
export function HomeSectionHeader({ title, action, href }: { title: string; action?: string; href?: Href }) {
  const { c } = useTheme();
  return <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
    <Text accessibilityRole="header" style={{ fontSize: 18, lineHeight: 23, fontWeight: '800', letterSpacing: 0.3 }}>{title}</Text>
    {!!action && (href ? <Link href={href} asChild>
      <PressScale accessibilityRole="link" style={{ minHeight: 44, justifyContent: 'center', paddingLeft: 8 }}>
        <Text style={{ color: c.ink2, fontSize: 14 }}>{action}</Text>
      </PressScale>
    </Link> : <Text style={{ color: c.ink3, fontSize: 14 }}>{action}</Text>)}
  </View>;
}
