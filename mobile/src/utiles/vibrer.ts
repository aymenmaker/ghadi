import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/** Une petite vibration pour confirmer un geste. Rien sur ordinateur. */
export const vibrer = {
  choix: () => {
    if (Platform.OS !== 'web') void Haptics.selectionAsync();
  },
  succes: () => {
    if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  },
  erreur: () => {
    if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
  },
};
