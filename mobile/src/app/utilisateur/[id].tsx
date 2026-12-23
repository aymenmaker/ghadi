import { useLocalSearchParams, useRouter } from 'expo-router';
import FlagTriangleRight from 'lucide-react-native/icons/flag-triangle-right';
import { View } from 'react-native';
import { useProfilPublic } from '@/api/requetes';
import type { ProfilPublic } from '@/api/types';
import { Avatar } from '@/composants/Avatar';
import { Bouton } from '@/composants/Bouton';
import { Ecran } from '@/composants/Ecran';
import { Chargement, EtatErreur } from '@/composants/Etats';
import { Etoiles, NoteMoyenne } from '@/composants/Etoiles';
import { LigneValeur, Liste } from '@/composants/Liste';
import { Cadre, Section } from '@/composants/Section';
import { useMonProfil } from '@/session/Session';
import { Texte } from '@/theme/Texte';
import { E } from '@/theme/Theme';
import { moisEtAnnee } from '@/utiles/dates';
import { useTemps } from '@/utiles/horloge';

export default function PageUtilisateur() {
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const requete = useProfilPublic(id);
  return (
    <Ecran titre="Profil" retour="fleche" onRafraichir={requete.refetch}>
      {requete.isError ? (
        <EtatErreur erreur={requete.error} onReessayer={requete.refetch} />
      ) : !requete.data ? (
        <Chargement />
      ) : (
        <Contenu profil={requete.data} />
      )}
    </Ecran>
  );
}

function Contenu({ profil }: { profil: ProfilPublic }) {
  const routeur = useRouter();
  const moi = useMonProfil();
  const { ilYA } = useTemps();
  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: E.l }}>
        <Avatar prenom={profil.prenom} photoUrl={profil.photoUrl} taille={76} />
        <View style={{ flex: 1, gap: 2 }}>
          <Texte v="grand">{profil.nom}</Texte>
          <Texte v="note" c="texteDoux">
            {profil.etablissement}
          </Texte>
          <NoteMoyenne valeur={profil.noteMoyenne} nbAvis={profil.nbAvis} />
        </View>
      </View>

      {profil.bio && <Texte>{profil.bio}</Texte>}

      <Liste>
        <LigneValeur titre="Trajets comme conducteur" valeur={String(profil.trajetsConducteur)} />
        <LigneValeur titre="Trajets comme passager" valeur={String(profil.trajetsPassager)} />
        <LigneValeur titre="Sur Ghadi depuis" valeur={moisEtAnnee(profil.membreDepuis)} />
      </Liste>

      <Section titre="Avis">
        {profil.avis.length === 0 ? (
          <Texte c="texteDoux">Pas encore d’avis.</Texte>
        ) : (
          <Cadre gap={E.l}>
            {profil.avis.map((avis) => (
              <View key={avis.id} style={{ gap: E.xs }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: E.s }}>
                  <Avatar prenom={avis.auteur.nom} photoUrl={avis.auteur.photoUrl} taille={30} />
                  <Texte v="note" style={{ flex: 1 }}>
                    {avis.auteur.nom}
                  </Texte>
                  <Etoiles valeur={avis.note} taille={15} />
                </View>
                {avis.commentaire && <Texte>{avis.commentaire}</Texte>}
                <Texte v="mini" c="texteDoux">
                  {ilYA(avis.creeLe)}
                </Texte>
              </View>
            ))}
          </Cadre>
        )}
      </Section>

      {moi.role === 'etudiant' && profil.id !== moi.id && (
        <Bouton
          titre={`Signaler ${profil.prenom}`}
          genre="discret"
          petit
          icone={FlagTriangleRight}
          onPress={() => routeur.push({ pathname: '/signaler/[id]', params: { id: profil.id, prenom: profil.prenom } })}
        />
      )}
    </>
  );
}
