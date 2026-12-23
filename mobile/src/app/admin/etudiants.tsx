import { useRouter } from 'expo-router';
import { useDeferredValue, useState } from 'react';
import { FlatList, View } from 'react-native';
import { useEtudiantsAdmin } from '@/api/requetes';
import type { EtudiantAdmin } from '@/api/types';
import { Appui } from '@/composants/Appui';
import { Avatar } from '@/composants/Avatar';
import { Bouton } from '@/composants/Bouton';
import { Ecran } from '@/composants/Ecran';
import { Chargement, EtatErreur } from '@/composants/Etats';
import { attendreFermeture, Feuille } from '@/composants/Feuille';
import { LigneValeur, Liste } from '@/composants/Liste';
import { useBlocage } from '@/composants/poste/blocage';
import { useStylesRegistre } from '@/composants/poste/Bloc';
import { FinDeListe, Recherche } from '@/composants/poste/Recherche';
import { Etiquette } from '@/composants/Statut';
import { Texte } from '@/theme/Texte';
import { E } from '@/theme/Theme';
import { moisEtAnnee } from '@/utiles/dates';
import { useGrandEcran } from '@/utiles/ecran';
import { note, pluriel } from '@/utiles/texte';

export default function Etudiants() {
  const [recherche, setRecherche] = useState('');
  // La liste suit la frappe avec un petit retard : l'écriture reste fluide.
  const requete = useEtudiantsAdmin(useDeferredValue(recherche.trim()));

  return (
    <Ecran
      titre="Étudiants"
      grandTitre
      defiler={false}
      sousTitre={<Recherche valeur={recherche} onChange={setRecherche} exemple="Un nom, un e-mail ou une école" />}
    >
      <FlatList
        data={requete.data}
        keyExtractor={(etudiant) => String(etudiant.id)}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: E.xxl }}
        renderItem={({ item }) => <Fiche etudiant={item} />}
        ListFooterComponent={<FinDeListe nb={requete.data?.length ?? 0} />}
        ListEmptyComponent={
          requete.isError ? (
            <EtatErreur erreur={requete.error} onReessayer={requete.refetch} />
          ) : requete.isPending ? (
            <Chargement />
          ) : (
            <Texte c="texteDoux" centre style={{ padding: E.xl }}>
              {recherche.trim() ? 'Aucun étudiant ne correspond.' : 'Personne n’est encore inscrit.'}
            </Texte>
          )
        }
      />
    </Ecran>
  );
}

function Fiche({ etudiant }: { etudiant: EtudiantAdmin }) {
  const routeur = useRouter();
  const registre = useStylesRegistre();
  const grandEcran = useGrandEcran();
  const [ouverte, setOuverte] = useState(false);
  const blocage = useBlocage(etudiant);
  const avis = etudiant.nbAvis ? `${note(etudiant.noteMoyenne)} sur 5` : 'Aucun avis';

  const changer = async () => {
    // Une seule feuille à la fois : on ferme celle-ci avant de demander la confirmation.
    setOuverte(false);
    await attendreFermeture();
    await blocage.changer(!etudiant.estBloque);
  };

  return (
    <>
      <Appui onPress={() => setOuverte(true)} accessibilityLabel={`${etudiant.nom}, voir les actions`} style={registre.ligne}>
        <Avatar prenom={etudiant.prenom} photoUrl={etudiant.photoUrl} taille={40} />
        <View style={{ flex: 1.2 }}>
          <Texte v="corpsFort">{etudiant.nom}</Texte>
          <Texte v="note" c="texteDoux" numberOfLines={1}>
            {etudiant.etablissement}
          </Texte>
        </View>
        {/* Sur un ordinateur, il y a la place d'un vrai tableau. */}
        {grandEcran && (
          <>
            <Texte v="note" c="texteDoux" style={{ flex: 1.2 }} numberOfLines={1}>
              {etudiant.email}
            </Texte>
            <Texte v="note" c="texteDoux" style={{ flex: 0.7 }}>
              {moisEtAnnee(etudiant.creeLe)}
            </Texte>
            <Texte v="note" style={{ flex: 0.6 }}>
              {avis}
            </Texte>
          </>
        )}
        <View style={grandEcran && { width: 130, alignItems: 'flex-end' }}>
          {etudiant.estBloque ? (
            <Etiquette texte="Bloqué" ton="danger" />
          ) : etudiant.nbSignalements > 0 ? (
            <Etiquette texte={pluriel(etudiant.nbSignalements, 'signalement')} ton="attente" />
          ) : null}
        </View>
      </Appui>

      <Feuille visible={ouverte} onFermer={() => setOuverte(false)} titre={etudiant.nom}>
        <Liste>
          <LigneValeur titre="E-mail" valeur={etudiant.email} />
          <LigneValeur titre="Inscription" valeur={moisEtAnnee(etudiant.creeLe)} />
          <LigneValeur titre="Note" valeur={avis} />
          <LigneValeur titre="Signalements" valeur={String(etudiant.nbSignalements)} />
        </Liste>
        <View style={{ gap: E.s }}>
          <Bouton
            titre="Voir le profil et les avis"
            genre="contour"
            onPress={() => {
              setOuverte(false);
              routeur.push(`/utilisateur/${etudiant.id}`);
            }}
          />
          <Bouton
            titre={etudiant.estBloque ? 'Débloquer le compte' : 'Bloquer le compte'}
            genre={etudiant.estBloque ? 'contour' : 'danger'}
            occupe={blocage.occupe}
            onPress={() => void changer()}
          />
        </View>
      </Feuille>
    </>
  );
}
