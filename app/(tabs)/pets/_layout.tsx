import { Stack } from 'expo-router';

/** The search tab needs its own stack so the native search field can live in the header. */
export default function PetsLayout() {
  return <Stack />;
}
