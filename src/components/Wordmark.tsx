import { Link } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { colors, display, radius, space } from '../lib/theme';
import { Icon } from './ui';

/** The product name, used for every visible wordmark and accessible label. */
export const productName = 'PawLink';

/**
 * The PawLink wordmark: paw motif in a charcoal tile with a purple accent.
 * Shared so the mark is defined once for the public header, the dashboard
 * workspace and the footer.
 */
export function Wordmark({
  size = 'md',
  showText = true,
  link = true,
}: {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
  link?: boolean;
}) {
  const tile = size === 'lg' ? 38 : size === 'sm' ? 30 : 34;
  const text = size === 'lg' ? 24 : size === 'sm' ? 18 : 21;
  const mark = (
    <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
      <View
        style={{
          width: tile,
          height: tile,
          backgroundColor: colors.charcoal,
          borderRadius: radius.md,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon name="paw" color={colors.accentPink} size={Math.round(tile * 0.58)} />
      </View>
      {!!showText && (
        <Text
          style={{
            fontFamily: display,
            fontSize: text,
            color: colors.charcoal,
            letterSpacing: -0.6,
          }}
        >
          Paw<Text style={{ color: colors.accentPurple }}>Link</Text>
        </Text>
      )}
    </View>
  );
  if (!link) return mark;
  return (
    <Link href="/" asChild>
      <Pressable
        accessibilityLabel={`${productName} home`}
        style={{ flexDirection: 'row', alignItems: 'center' }}
      >
        {mark}
      </Pressable>
    </Link>
  );
}
