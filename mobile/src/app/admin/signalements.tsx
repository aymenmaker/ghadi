import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { api } from '@/api/client';
import { useAction, useSignalements } from '@/api/requetes';
import type { Signalement } from '@/api/types';
import { Appui } from '@/composants/Appui';
import { Bouton } from '@/composants/Bouton';
import { Onglets } from '@/composants/Choix';
import { Ecran } from '@/composants/Ecran';
import { Chargement, EtatErreur } from '@/composants/Etats';
import { useMessages } from '@/composants/Messages';
import { useBlocage } from '@/composants/poste/blocage';
import { Etiquette } from '@/composants/Statut';
import { Texte } from '@/theme/Texte';
import { creerStyles, E } from '@/theme/Theme';
import { useTemps } from '@/utiles/horloge';
import { MOTIFS } from '@/utiles/motifs';

export default function Signalements() {
  const [statut, setStatut] = useState<Signalement['statut']>('ouvert');
  const requete = useSignalements(statut);
  return (
    <Ecran
      titre="Signalements"
      grandTitre
      onRafraichir={requete.refetch}
      contenu={{ paddingHorizontal: 0, paddingTop: 0, gap: 0 }}
      sousTitre={
        <View style={{ width: '100%', maxWidth: 520 }}>
          <Onglets
            options={[
              { valeur: 'ouvert', titre: 'À traiter' },
              { valeur: 'traite', titre: 'Traités' },
              { valeur: 'rejete', titre: 'Classés' },
            ]}
            valeur={statut}
            onChange={setStatut}
          />
        </View>
      }
    >
      {requete.isError ? (
        <EtatErreur erreur={requete.error} onReessayer={requete.refetch} />
      ) : !requete.data ? (
        <Chargement />
      ) : requete.data.length === 0 ? (
        <Texte c="texteDoux" centre style={{ padding: E.xl }}>
          {statut === 'ouvert' ? 'Tout est traité.' : 'Aucun signalement ici.'}
        </Texte>
      ) : (
        requete.data.map((s) => <Fiche key={s.id} signalement={s} />)
      )}
    </Ecran>
  );
}

function Fiche({ signalement: s }: { signalement: Signalement }) {
  const routeur = useRouter();
  const styles = useStyles();
  const { ilYA } = useTemps();
  const { annoncer, annoncerErreur } = useMessages();
  const blocage = useBlocage(s.cible);

  const traitement = useAction(
    async ({ statut, bloquer }: { statut: 'traite' | 'rejete'; bloquer: boolean }) => {
      if (bloquer) await api.patch(`/admin/utilisateurs/${s.cible.id}/blocage`, { bloque: true });
      await api.patch(`/admin/signalements/${s.id}`, { statut });
    },
    ['admin', 'utilisateurs', 'trajets'],
  );

  const traiter = async (statut: 'traite' | 'rejete', bloquer = false) => {
    if (bloquer && !(await blocage.demander())) return;
    traitement.mutate(
      { statut, bloquer },
      {
        onSuccess: () => annoncer({ titre: bloquer ? 'Compte bloqué' : statut === 'traite' ? 'Signalement traité' : 'Signalement classé' }),
        onError: annoncerErreur,
      },
    );
  };

  return (
    <View style={styles.fiche}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: E.s }}>
        <Texte v="moyen" style={{ flex: 1 }}>
          {MOTIFS[s.motif]}
        </Texte>
        <Texte v="note" c="texteDoux">
          {ilYA(s.creeLe)}
        </Texte>
      </View>

      <Texte>« {s.description} »</Texte>

      <View style={{ gap: 2 }}>
        <Qui role="Signalé par" nom={s.auteur.nom} onPress={() => routeur.push(`/utilisateur/${s.auteur.id}`)} />
        <Qui role="Concerne" nom={s.cible.nom} onPress={() => routeur.push(`/utilisateur/${s.cible.id}`)} />
        {s.trajet && <Qui role="Trajet" nom={s.trajet.ligne} onPress={() => routeur.push(`/trajet/${s.trajet!.id}`)} />}
      </View>
      {s.cible.estBloquee && <Etiquette texte="Compte bloqué" ton="danger" />}

      {s.statut === 'ouvert' && (
        <View style={{ flexDirection: 'row', gap: E.s, maxWidth: 480 }}>
          <Bouton titre="Classer" genre="contour" petit occupe={traitement.isPending} onPress={() => void traiter('rejete')} style={{ flex: 1 }} />
          {s.cible.estBloquee ? (
            <Bouton titre="Traité" petit occupe={traitement.isPending} onPress={() => void traiter('traite')} style={{ flex: 1 }} />
          ) : (
            <Bouton titre="Bloquer" genre="danger" petit occupe={traitement.isPending} onPress={() => void traiter('traite', true)} style={{ flex: 1 }} />
          )}
        </View>
      )}
    </View>
  );
}

/** « Concerne  Karim Ziani » : on touche le nom pour ouvrir la page. */
function Qui({ role, nom, onPress }: { role: string; nom: string; onPress: () => void }) {
  return (
    <Appui onPress={onPress} accessibilityLabel={`${role} ${nom}`} style={{ minHeight: 32, flexDirection: 'row', alignItems: 'center' }}>
      <Texte v="note" c="texteDoux" style={{ width: 92 }}>
        {role}
      </Texte>
      <Texte v="note" style={{ flex: 1, fontFamily: 'Barlow_600SemiBold', textDecorationLine: 'underline' }}>
        {nom}
      </Texte>
    </Appui>
  );
}

const useStyles = creerStyles((c) => ({
  fiche: {
    paddingHorizontal: E.l,
    paddingVertical: E.l,
    gap: E.m,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: c.sombre ? '#59606D' : '#B3B9C4',
  },
}));
