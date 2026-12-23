import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

interface Props extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
}

/** Une zone que l'on touche. Elle s'assombrit un peu sous le doigt, partout de la même façon. */
export function Appui({ style, disabled, ...reste }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      style={({ pressed }) => [style, pressed && { opacity: 0.65 }]}
      {...reste}
    />
  );
}
