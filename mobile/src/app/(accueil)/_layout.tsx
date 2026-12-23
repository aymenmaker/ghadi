import { Stack } from 'expo-router';
import { useCouleurs } from '@/theme/Theme';

export const unstable_settings = { anchor: 'index' };

export default function AccueilLayout() {
  const c = useCouleurs();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.fond } }} />;
}
