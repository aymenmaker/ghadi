import { Image, View } from 'react-native';
import { useSession } from '@/session/Session';
import { Texte } from '@/theme/Texte';
import { useCouleurs } from '@/theme/Theme';

interface Props {
  prenom: string;
  /** Le chemin donné par l'API, par exemple « /uploads/profils/3.jpg ». */
  photoUrl: string | null;
  taille?: number;
}

/** La photo, ou la première lettre du prénom sur un fond neutre : la couleur est réservée aux villes. */
export function Avatar({ prenom, photoUrl, taille = 44 }: Props) {
  const c = useCouleurs();
  const { adresse } = useSession();
  const forme = { width: taille, height: taille, borderRadius: taille / 2 };
  if (photoUrl) {
    return <Image source={{ uri: adresse + photoUrl }} style={[forme, { backgroundColor: c.creux }]} accessibilityLabel={`Photo de ${prenom}`} />;
  }
  return (
    <View
      style={[forme, { backgroundColor: c.creux, borderWidth: 1, borderColor: c.ligne, alignItems: 'center', justifyContent: 'center' }]}
    >
      <Texte v="petit" style={{ fontSize: taille * 0.45, lineHeight: taille * 0.56 }} maxFontSizeMultiplier={1}>
        {prenom.charAt(0).toUpperCase()}
      </Texte>
    </View>
  );
}
