import { Link } from 'expo-router';
import { PawLinkMark } from './PawLinkMark';
import { PressScale } from './motion';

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
      <PressScale
        accessibilityRole="link"
        accessibilityLabel={`${productName} home`}
        scaleTo={0.9}
        style={{ flexDirection: 'row', alignItems: 'center' }}
      >
        {mark}
      </PressScale>
    </Link>
  );
}
