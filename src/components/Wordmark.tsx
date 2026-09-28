import { Link } from 'expo-router';
import { Pressable } from 'react-native';
import { PawLinkMark } from './PawLinkMark';

/** The product name, used for every visible wordmark and accessible label. */
export const productName = 'PawLink';

/** Shared icon-only brand mark for the public header and workspace. */
export function Wordmark({
  size = 'md',
  link = true,
}: {
  size?: 'sm' | 'md' | 'lg';
  link?: boolean;
}) {
  const mark = <PawLinkMark size={size === 'lg' ? 54 : size === 'sm' ? 38 : 46} />;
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
