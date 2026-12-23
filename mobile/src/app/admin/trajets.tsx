import { useDeferredValue, useState } from 'react';
import { FlatList, View } from 'react-native';
import { useTrajetsAdmin } from '@/api/requetes';
import type { PeriodeTrajets, TrajetAdmin } from '@/api/types';
import { Onglets } from '@/composants/Choix';
import { Ecran } from '@/composants/Ecran';
import { Chargement, EtatErreur } from '@/composants/Etats';
import { LigneTrajet } from '@/composants/poste/LigneTrajet';
import { FinDeListe, MAXIMUM, Recherche } from '@/composants/poste/Recherche';
import { Texte } from '@/theme/Texte';
import { creerStyles, E } from '@/theme/Theme';
import { useGrandEcran } from '@/utiles/ecran';
import { useTemps } from '@/utiles/horloge';
import { pluriel } from '@/utiles/texte';

type Rangee = { jour: string; nb: number } | TrajetAdmin;

export default function Trajets() {
  const styles = useStyles();
  const grandEcran = useGrandEcran();
  const { jourEnClair } = useTemps();
  const [periode, setPeriode] = useState<PeriodeTrajets>('aujourdhui');
  const [recherche, setRecherche] = useState('');
  // La liste suit la frappe avec un petit retard : l'écriture reste fluide.
  const requete = useTrajetsAdmin(periode, useDeferredValue(recherche.trim()));

  return (
    <Ecran
      titre="Trajets"
      grandTitre
      defiler={false}
      sousTitre={
        <View style={{ flexDirection: grandEcran ? 'row' : 'column', gap: E.s }}>
          <View style={grandEcran && { flex: 1 }}>
            <Recherche valeur={recherche} onChange={setRecherche} exemple="Une ville ou un conducteur" />
          </View>
          <View style={grandEcran && { width: 400 }}>
            <Onglets
              options={[
                { valeur: 'aujourdhui', titre: 'Aujourd’hui' },
                { valeur: 'a_venir', titre: 'À venir' },
                { valeur: 'passes', titre: 'Passés' },
              ]}
              valeur={periode}
              onChange={setPeriode}
            />
          </View>
        </View>
      }
    >
      <FlatList
        data={parJour(requete.data ?? [])}
        keyExtractor={(rangee) => ('jour' in rangee ? rangee.jour : String(rangee.id))}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: E.xxl }}
        renderItem={({ item }) =>
          'jour' in item ? (
            <View style={styles.jour}>
              <Texte v="titre" style={{ flex: 1 }} accessibilityRole="header">
                {jourEnClair(item.jour)}
              </Texte>
              {item.nb > 0 && (
                <Texte v="note" c="texteDoux">
                  {pluriel(item.nb, 'trajet')}
                </Texte>
              )}
            </View>
          ) : (
            <LigneTrajet trajet={item} complete={grandEcran} />
          )
        }
        ListFooterComponent={<FinDeListe nb={requete.data?.length ?? 0} />}
        ListEmptyComponent={
          requete.isError ? (
            <EtatErreur erreur={requete.error} onReessayer={requete.refetch} />
          ) : requete.isPending ? (
            <Chargement />
          ) : (
            <Texte c="texteDoux" centre style={{ padding: E.xl }}>
              {recherche.trim() ? 'Aucun trajet ne correspond.' : 'Aucun trajet ici.'}
            </Texte>
          )
        }
      />
    </Ecran>
  );
}

/** Ajoute une ligne de titre avant le premier trajet de chaque jour. La liste est déjà triée. */
function parJour(trajets: TrajetAdmin[]): Rangee[] {
  const rangees: Rangee[] = [];
  let titre: { jour: string; nb: number } | undefined;
  for (const trajet of trajets) {
    const jour = trajet.departPrevu.slice(0, 10);
    if (titre?.jour !== jour) rangees.push((titre = { jour, nb: 0 }));
    titre.nb += 1;
    rangees.push(trajet);
  }
  // La liste est coupée : le dernier jour n'est peut-être pas complet, alors on n'affiche pas son total.
  if (titre && trajets.length >= MAXIMUM) titre.nb = 0;
  return rangees;
}

const useStyles = creerStyles((c) => ({
  jour: {
    paddingHorizontal: E.l,
    marginTop: E.xl,
    paddingTop: E.s + 2,
    paddingBottom: E.s,
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 3,
    borderTopColor: c.texte,
  },
}));
