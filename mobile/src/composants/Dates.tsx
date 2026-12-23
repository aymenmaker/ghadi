import { useEffect, useRef, useState } from 'react';
import { ScrollView, View, type ScrollViewInstance } from 'react-native';
import { Texte } from '@/theme/Texte';
import { creerStyles, E, R } from '@/theme/Theme';
import { ajouterJours, JOURS_COURTS, versJour } from '@/utiles/dates';
import { useTemps } from '@/utiles/horloge';
import { vibrer } from '@/utiles/vibrer';
import { Appui } from './Appui';
import { Bouton } from './Bouton';
import { Feuille } from './Feuille';

const LARGEUR_JOUR = 58;

/** Une bande de jours à faire glisser. « valeur » s'écrit 2026-12-24. */
export function BandeDates({ valeur, onChange, nbJours = 45 }: { valeur: string; onChange: (jour: string) => void; nbJours?: number }) {
  const styles = useStyles();
  const { maintenant, jourEnClair } = useTemps();
  const defilement = useRef<ScrollViewInstance>(null);
  const jours = Array.from({ length: nbJours }, (_, i) => ajouterJours(maintenant, i));
  const position = jours.findIndex((jour) => versJour(jour) === valeur);

  // Garde le jour choisi visible, même quand il est choisi ailleurs dans l'écran.
  useEffect(() => {
    defilement.current?.scrollTo({ x: Math.max(0, (position - 1) * (LARGEUR_JOUR + E.s)), animated: true });
  }, [position]);

  return (
    <ScrollView
      ref={defilement}
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ marginHorizontal: -E.l }}
      contentContainerStyle={{ paddingHorizontal: E.l, gap: E.s }}
    >
      {jours.map((jour, i) => {
        const texte = versJour(jour);
        const actif = texte === valeur;
        const encre = actif ? 'surAction' : 'texte';
        return (
          <Appui
            key={texte}
            accessibilityState={{ selected: actif }}
            accessibilityLabel={jourEnClair(texte)}
            onPress={() => {
              vibrer.choix();
              onChange(texte);
            }}
            style={[styles.jour, actif && styles.jourActif]}
          >
            <Texte v="mini" c={actif ? 'surAction' : 'texteDoux'}>
              {i === 0 ? 'Auj.' : JOURS_COURTS[jour.getDay()]}
            </Texte>
            <Texte v="moyen" c={encre}>
              {jour.getDate()}
            </Texte>
          </Appui>
        );
      })}
    </ScrollView>
  );
}

const HEURES = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTES = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0'));

/** L'heure se choisit en deux touches : l'heure, puis les minutes. */
export function SelecteurHeure({ valeur, onChange }: { valeur: string; onChange: (heure: string) => void }) {
  const styles = useStyles();
  const [ouvert, setOuvert] = useState(false);
  const [heures, minutes] = valeur.split(':');

  return (
    <>
      <Appui onPress={() => setOuvert(true)} accessibilityLabel={`Heure de départ : ${valeur}. Changer`} style={styles.heure}>
        <Texte v="panneau" style={{ fontVariant: ['tabular-nums'] }}>
          {valeur}
        </Texte>
        <Texte v="note" c="texteDoux">
          Toucher pour changer
        </Texte>
      </Appui>
      <Feuille visible={ouvert} onFermer={() => setOuvert(false)} titre="Heure de départ">
        <Grille titre="Heures" options={HEURES} valeur={heures} onChange={(h) => onChange(`${h}:${minutes}`)} />
        <Grille titre="Minutes" options={MINUTES} valeur={minutes} onChange={(m) => onChange(`${heures}:${m}`)} />
        <Bouton titre={`Partir à ${valeur}`} onPress={() => setOuvert(false)} />
      </Feuille>
    </>
  );
}

function Grille({ titre, options, valeur, onChange }: { titre: string; options: string[]; valeur: string; onChange: (v: string) => void }) {
  const styles = useStyles();
  return (
    <View style={{ gap: E.s }}>
      <Texte v="note" c="texteDoux">
        {titre}
      </Texte>
      <View style={styles.grille}>
        {options.map((option) => {
          const actif = option === valeur;
          return (
            <Appui
              key={option}
              accessibilityState={{ selected: actif }}
              onPress={() => {
                vibrer.choix();
                onChange(option);
              }}
              style={[styles.case, actif && styles.jourActif]}
            >
              <Texte v="petit" c={actif ? 'surAction' : 'texte'}>
                {option}
              </Texte>
            </Appui>
          );
        })}
      </View>
    </View>
  );
}

const useStyles = creerStyles((c) => ({
  jour: {
    width: LARGEUR_JOUR,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.surface,
    borderWidth: 1.5,
    borderColor: c.ligne,
    borderRadius: R.panneau,
  },
  jourActif: { backgroundColor: c.action, borderColor: c.action },
  heure: {
    minHeight: 72,
    paddingHorizontal: E.l,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: c.surface,
    borderWidth: 1.5,
    borderColor: c.ligne,
    borderRadius: R.panneau,
  },
  grille: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  case: {
    width: '15%',
    flexGrow: 1,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: R.petit,
    borderWidth: 1.5,
    borderColor: c.ligne,
  },
}));
