import { Platform } from 'react-native';
import NativeProfileScreen from '../src/modules/settings/NativeProfileScreen';
import SettingsScreen from '../src/modules/settings/SettingsScreen';

export default function ProfileRoute() {
  return Platform.OS === 'web' ? <SettingsScreen /> : <NativeProfileScreen />;
}
