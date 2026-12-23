import { useState } from 'react';
import { Bouton } from '@/composants/Bouton';
import { Ecran } from '@/composants/Ecran';
import { FormulaireServeur } from '@/composants/FormulaireServeur';
import { Section } from '@/composants/Section';
import { useSession } from '@/session/Session';
import { Texte } from '@/theme/Texte';

/**
 * Affiché au démarrage quand un compte est enregistré mais que le serveur ne répond pas.
 * Dès que la connexion est réparée, cet écran devient interdit et l'application s'ouvre (voir app/_layout.tsx).
 */
export default function HorsLigne() {
  const { reessayer } = useSession();
  const [occupe, setOccupe] = useState(false);

  const essayer = async () => {
    setOccupe(true);
    await reessayer();
    setOccupe(false);
  };

  return (
    <Ecran titre="Le serveur ne répond pas" grandTitre>
      <Texte c="texteDoux">Vérifie que le backend est lancé sur l’ordinateur, puis réessaie.</Texte>
      <Bouton titre="Réessayer" onPress={() => void essayer()} occupe={occupe} />
      <Section titre="Changer l’adresse du serveur">
        <FormulaireServeur genre="contour" />
      </Section>
    </Ecran>
  );
}
