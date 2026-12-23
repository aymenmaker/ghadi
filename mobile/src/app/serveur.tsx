import { Ecran } from '@/composants/Ecran';
import { FormulaireServeur } from '@/composants/FormulaireServeur';
import { useRetour } from '@/utiles/retour';

export default function Serveur() {
  const revenir = useRetour();
  return (
    <Ecran titre="Adresse du serveur" retour="croix">
      <FormulaireServeur onReussite={revenir} />
    </Ecran>
  );
}
