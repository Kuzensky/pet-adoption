import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { GlowField } from '../auth/AuthField';
import { Surface } from '../../components/NativeUI';
import { NativeText as Text } from '../../components/NativeTypography';
import { PressScale } from '../../components/motion';
import { useTheme } from '../../lib/appearance';
import { useLocationSuggestions } from './useLocationSuggestions';

/**
 * City/municipality field with live suggestions from Nominatim, so people
 * pick a recognizable place instead of guessing at spelling.
 */
export function LocationField({ value, onChangeText }: { value: string; onChangeText: (value: string) => void }) {
  const { c } = useTheme();
  const [focused, setFocused] = useState(false);
  const { suggestions, loading } = useLocationSuggestions(value);
  const open = focused && (loading || suggestions.length > 0);

  return <View style={{ gap: open ? 6 : 0 }}>
    <GlowField icon="map-pin" accessibilityLabel="City or municipality" placeholder="e.g. Quezon City" value={value} maxLength={100}
      onChangeText={onChangeText} onFocus={() => setFocused(true)}
      // Delay so a suggestion tap registers before the dropdown unmounts on blur.
      onBlur={() => setTimeout(() => setFocused(false), 150)} />
    {open && <Surface style={{ padding: 6, gap: 0 }}>
      {loading
        ? <View style={{ padding: 12, alignItems: 'center' }}><ActivityIndicator color={c.accentText} /></View>
        : suggestions.map(suggestion => <PressScale key={suggestion.id} accessibilityRole="button" haptic="tap"
            onPress={() => { onChangeText(suggestion.label); setFocused(false); }}
            style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 12 }}>
            <Text numberOfLines={1}>{suggestion.label}</Text>
          </PressScale>)}
    </Surface>}
  </View>;
}
