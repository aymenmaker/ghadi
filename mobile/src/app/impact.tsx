import { View } from 'react-native';
import { useImpact } from '@/api/requetes';
import type { Impact } from '@/api/types';
import { Ecran } from '@/composants/Ecran';
import { Chargement, EtatErreur } from '@/composants/Etats';
import { GraphiqueBarres } from '@/composants/GraphiqueBarres';
import { Liste, LigneValeur } from '@/composants/Liste';
import { Cadre, Section } from '@/composants/Section';
import { Texte } from '@/theme/Texte';
import { E } from '@/theme/Theme';
import { majuscule, moisCourt, moisEtAnnee } from '@/utiles/dates';
import { nombre } from '@/utiles/texte';

const KM_CASA_MARRAKECH = 241;

export default function PageImpact() {
  const requete = useImpact();
  return (
    <Ecran titre="Mon impact" retour="fleche" onRafraichir={requete.refetch}>
      {requete.isError ? (
        <EtatErreur erreur={requete.error} onReessayer={requete.refetch} />
      ) : !requete.data ? (
        <Chargement />
      ) : (
        <Contenu impact={requete.data} />
      )}
    </Ecran>
  );
}

function Contenu({ impact }: { impact: Impact }) {
  const allers = Math.floor(impact.kmPartages / KM_CASA_MARRAKECH);
  return (
    <>
      <View>
        <Texte style={{ fontFamily: 'BarlowCondensed_700Bold', fontSize: 72, lineHeight: 78 }} maxFontSizeMultiplier={1.1}>
          {nombre(impact.kmPartages)} km
        </Texte>
        <Texte v="titre">partagés avec d’autres étudiants</Texte>
        {allers > 0 && (
          <Texte c="texteDoux" style={{ marginTop: E.xs }}>
            C’est comme aller {allers > 1 ? `${allers} fois` : 'une fois'} de Casablanca à Marrakech.
          </Texte>
        )}
      </View>

      <Section titre="Kilomètres par mois">
        <Cadre>
          <GraphiqueBarres
            ecrire={(km) => `${nombre(km)} km`}
            barres={impact.mois.map(({ mois, km }) => ({
              etiquette: moisCourt(mois),
              nom: majuscule(moisEtAnnee(`${mois}-01`)),
              valeur: km,
            }))}
          />
        </Cadre>
      </Section>

      <Section titre="Le CO₂ que tu as évité">
        <Cadre gap={E.xs}>
          <Texte v="grand">{nombre(impact.co2Kg)} kg</Texte>
          <Texte v="note" c="texteDoux">
            C’est une estimation : une petite voiture émet environ 120 g de CO₂ par kilomètre, et chaque passager laisse la
            sienne au parking.
          </Texte>
        </Cadre>
      </Section>

      <Section titre="Tes voyages">
        <Liste>
          <LigneValeur titre="Comme passager" valeur={nombre(impact.trajetsPassager)} />
          <LigneValeur titre="Comme conducteur" valeur={nombre(impact.trajetsConducteur)} />
          <LigneValeur titre="Personnes transportées" valeur={nombre(impact.personnesTransportees)} />
          <LigneValeur titre="Payé aux conducteurs" valeur={`${nombre(impact.depense)} DH`} />
          <LigneValeur titre="Reçu des passagers" valeur={`${nombre(impact.recu)} DH`} />
        </Liste>
      </Section>
    </>
  );
}
