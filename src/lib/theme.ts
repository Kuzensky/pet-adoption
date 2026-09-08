import { Platform } from 'react-native';
export const colors = {
  background: '#FCFAF6',
  surface: '#FFFFFF',
  ink: '#243D32',
  muted: '#69756B',
  green: '#315C46',
  pale: '#EDF2E8',
  line: '#E3E6DD',
  peach: '#F2E1D1',
  gold: '#E8B75D',
  error: '#A33E38',
};
export const serif = Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia' });
export const shelterName = process.env.EXPO_PUBLIC_SHELTER_NAME || 'Kindred Animal Shelter';
export const contactEmail = process.env.EXPO_PUBLIC_CONTACT_EMAIL || 'hello@example.org';
