import { Share } from 'react-native';
import type { Pet } from '../modules/pets/types';
import { shelterName } from '../lib/theme';

/**
 * Opens the system share sheet for a pet. The message is plain text: the app's
 * custom URL scheme would mean nothing to someone without PawLink installed.
 */
export function sharePet(pet: Pet) {
  const message = `${pet.name} is looking for a home at ${shelterName}: ${pet.breed}, ${pet.age_label}.`;
  return Share.share({ title: `Meet ${pet.name}`, message }).catch(() => undefined);
}
