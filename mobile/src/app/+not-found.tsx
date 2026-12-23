import { useRouter } from 'expo-router';
import { Ecran } from '@/composants/Ecran';
import { EtatVide } from '@/composants/Etats';

/** Affiché quand un lien mène à une page qui n'existe pas. */
export default function PageIntrouvable() {
  const routeur = useRouter();
  return (
    <Ecran titre="Page introuvable" grandTitre>
      <EtatVide
        titre="Rien à cette adresse"
        texte="Le lien est peut-être ancien ou mal copié."
        action={{ titre: 'Aller à l’accueil', onPress: () => routeur.replace('/') }}
      />
    </Ecran>
  );
}
