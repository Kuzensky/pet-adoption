import { Platform } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';

type FeatherName = React.ComponentProps<typeof Feather>['name'];
type SFName = SymbolViewProps['name'] & string;

/**
 * SF Symbols for the Feather names the app uses, with an optional filled
 * variant for selected states. Anything unmapped keeps its Feather glyph.
 */
const sf: Partial<Record<FeatherName, { name: SFName; active?: SFName }>> = {
  home: { name: 'house', active: 'house.fill' },
  search: { name: 'magnifyingglass' },
  'message-circle': { name: 'bubble.left', active: 'bubble.left.fill' },
  user: { name: 'person', active: 'person.fill' },
  bell: { name: 'bell', active: 'bell.fill' },
  settings: { name: 'gearshape', active: 'gearshape.fill' },
  'chevron-left': { name: 'chevron.left' },
  'chevron-right': { name: 'chevron.right' },
  'chevron-down': { name: 'chevron.down' },
  share: { name: 'square.and.arrow.up' },
  heart: { name: 'heart', active: 'heart.fill' },
  'arrow-up': { name: 'arrow.up' },
  'arrow-right': { name: 'arrow.right' },
  'arrow-up-right': { name: 'arrow.up.right' },
  x: { name: 'xmark' },
  check: { name: 'checkmark' },
  plus: { name: 'plus' },
  sliders: { name: 'slider.horizontal.3' },
  'alert-triangle': { name: 'exclamationmark.triangle', active: 'exclamationmark.triangle.fill' },
  'edit-2': { name: 'pencil' },
  grid: { name: 'square.grid.2x2' },
  key: { name: 'key' },
  database: { name: 'cylinder.split.1x2' },
  smartphone: { name: 'iphone' },
  'help-circle': { name: 'questionmark.circle' },
  lock: { name: 'lock' },
  mail: { name: 'envelope' },
  'trash-2': { name: 'trash' },
  activity: { name: 'waveform.path.ecg' },
  'log-out': { name: 'rectangle.portrait.and.arrow.right' },
  moon: { name: 'moon', active: 'moon.fill' },
  sun: { name: 'sun.max', active: 'sun.max.fill' },
  send: { name: 'paperplane', active: 'paperplane.fill' },
  globe: { name: 'globe' },
  shield: { name: 'shield' },
  info: { name: 'info.circle' },
};

export type AppIconProps = {
  name: FeatherName;
  size?: number;
  color: string;
  /** Use the filled SF Symbol where one exists (selected tabs, toggled states). */
  active?: boolean;
};

/** Native SF Symbol on iOS, Feather elsewhere, from one Feather name. */
export function AppIcon({ name, size = 20, color, active = false }: AppIconProps) {
  const symbol = sf[name];
  const feather = <Feather name={name} size={size} color={color} />;
  if (Platform.OS !== 'ios' || !symbol) return feather;
  return <SymbolView name={(active && symbol.active) || symbol.name} size={size} tintColor={color} weight="medium"
    fallback={feather} style={{ width: size, height: size }} />;
}
