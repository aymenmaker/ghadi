import { useRouter } from 'expo-router';
import Trash2 from 'lucide-react-native/icons/trash-2';
import { useState } from 'react';
import { View } from 'react-native';
import { api } from '@/api/client';
import { useAction, useAlertes } from '@/api/requetes';
import type { VilleCourte } from '@/api/types';
import { Appui } from '@/composants/Appui';
import { Borne } from '@/composants/Borne';
import { Bouton } from '@/composants/Bouton';
import { ChoixLigne } from '@/composants/ChoixLigne';
import { Ecran } from '@/composants/Ecran';
import { Chargement, EtatErreur } from '@/composants/Etats';
import { useMessages } from '@/composants/Messages';
import { Section } from '@/composants/Section';
import { Texte } from '@/theme/Texte';
import { creerStyles, E, R, useCouleurs } from '@/theme/Theme';
import { versJour } from '@/utiles/dates';
import { useTemps } from '@/utiles/horloge';

const VIDE: { depart: VilleCourte | null; arrivee: VilleCourte | null } = { depart: null, arrivee: null };

export default function Alertes() {
  const routeur = useRouter();
  const c = useCouleurs();
  const styles = useStyles();
  const { jourEnClair } = useTemps();
  const { annoncer, annoncerErreur } = useMessages();
  const [ligne, setLigne] = useState(VIDE);
  const alertes = useAlertes();

  const creation = useAction(
    (villes: { departId: number; arriveeId: number }) => api.post('/alertes', villes),
    ['alertes'],
  );
  const creer = () => {
    if (!ligne.depart || !ligne.arrivee) return;
    creation.mutate(
      { departId: ligne.depart.id, arriveeId: ligne.arrivee.id },
      {
        onSuccess: () => {
          annoncer({ titre: 'Alerte créée' });
          setLigne(VIDE);
        },
        onError: annoncerErreur,
      },
    );
  };
  const suppression = useAction((id: number) => api.delete(`/alertes/${id}`), ['alertes']);

  return (
    <Ecran titre="Mes alertes" retour="fleche">
      <Texte c="texteDoux">
        Choisis une ligne. Dès qu’un conducteur la publie, même s’il ne fait que passer par ta ville, tu reçois une
        notification.
      </Texte>
      <View style={{ gap: E.m }}>
        <ChoixLigne {...ligne} onChange={setLigne} />
        <Bouton
          titre="Créer l’alerte"
          desactive={!ligne.depart || !ligne.arrivee}
          occupe={creation.isPending}
          onPress={creer}
        />
      </View>

      {alertes.isError ? (
        <EtatErreur erreur={alertes.error} onReessayer={alertes.refetch} />
      ) : !alertes.data ? (
        <Chargement />
      ) : (
        alertes.data.length > 0 && (
          <Section titre="Alertes actives">
            <View style={styles.liste}>
              {alertes.data.map((alerte) => (
                <View key={alerte.id} style={styles.ligne}>
                  <Appui
                    style={styles.zone}
                    accessibilityLabel={`Chercher ${alerte.depart.nom} vers ${alerte.arrivee.nom}`}
                    onPress={() =>
                      routeur.push({
                        pathname: '/resultats',
                        params: {
                          depart: alerte.depart.id,
                          arrivee: alerte.arrivee.id,
                          date: alerte.date ?? versJour(new Date()),
                          places: 1,
                        },
                      })
                    }
                  >
                    <View style={{ flexDirection: 'row', gap: 3 }}>
                      <Borne couleur={alerte.depart.couleur} />
                      <Borne couleur={alerte.arrivee.couleur} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Texte v="petit" numberOfLines={1}>
                        {alerte.depart.nom} vers {alerte.arrivee.nom}
                      </Texte>
                      <Texte v="note" c="texteDoux">
                        {alerte.date ? jourEnClair(alerte.date) : 'N’importe quel jour'}
                      </Texte>
                    </View>
                  </Appui>
                  <Appui
                    hitSlop={8}
                    accessibilityLabel={`Supprimer l’alerte ${alerte.depart.nom} vers ${alerte.arrivee.nom}`}
                    onPress={() => suppression.mutate(alerte.id, { onError: annoncerErreur })}
                    style={styles.supprimer}
                  >
                    <Trash2 size={20} color={c.danger} />
                  </Appui>
                </View>
              ))}
            </View>
          </Section>
        )
      )}
    </Ecran>
  );
}

const useStyles = creerStyles((c) => ({
  liste: { backgroundColor: c.surface, borderRadius: R.carte, borderWidth: 1, borderColor: c.ligne, overflow: 'hidden' },
  ligne: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: c.ligne, marginBottom: -1 },
  zone: { flex: 1, minHeight: 66, paddingLeft: E.l, flexDirection: 'row', alignItems: 'center', gap: E.m },
  supprimer: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center' },
}));
