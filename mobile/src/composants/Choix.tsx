import type { LucideIcon } from 'lucide-react-native';
import { Platform, Switch, View } from 'react-native';
import { Texte } from '@/theme/Texte';
import { creerStyles, E, R, useCouleurs } from '@/theme/Theme';
import { vibrer } from '@/utiles/vibrer';
import { Appui } from './Appui';

/** Deux ou trois options côte à côte, une seule active. */
export function Onglets<T extends string>({
  options,
  valeur,
  onChange,
}: {
  options: { valeur: T; titre: string; compteur?: number }[];
  valeur: T;
  onChange: (valeur: T) => void;
}) {
  const styles = useStyles();
  return (
    <View style={styles.onglets} accessibilityRole="tablist">
      {options.map((option) => {
        const actif = option.valeur === valeur;
        return (
          <Appui
            key={option.valeur}
            accessibilityRole="tab"
            accessibilityState={{ selected: actif }}
            onPress={() => {
              vibrer.choix();
              onChange(option.valeur);
            }}
            style={[styles.onglet, actif && styles.ongletActif]}
          >
            <Texte v="note" c={actif ? 'surAction' : 'texte'} style={{ fontFamily: 'Barlow_600SemiBold' }}>
              {option.titre}
            </Texte>
            {!!option.compteur && <Pastille n={option.compteur} />}
          </Appui>
        );
      })}
    </View>
  );
}

/** Un petit nombre sur fond jaune : quelque chose attend une réponse. */
export function Pastille({ n }: { n: number }) {
  const styles = useStyles();
  return (
    <View style={styles.pastille}>
      <Texte v="mini" c="surBalise" style={{ fontFamily: 'Barlow_600SemiBold' }} maxFontSizeMultiplier={1}>
        {n > 99 ? '99+' : n}
      </Texte>
    </View>
  );
}

/** Un filtre que l'on allume ou que l'on éteint. */
export function Puce({ titre, actif, onPress, icone: Icone }: { titre: string; actif: boolean; onPress: () => void; icone?: LucideIcon }) {
  const c = useCouleurs();
  const styles = useStyles();
  const encre = actif ? c.surAction : c.texte;
  return (
    <Appui
      onPress={() => {
        vibrer.choix();
        onPress();
      }}
      accessibilityState={{ selected: actif }}
      style={[styles.puce, actif && { backgroundColor: c.action, borderColor: c.action }]}
    >
      {Icone && <Icone size={16} color={encre} />}
      <Texte v="note" c={encre}>
        {titre}
      </Texte>
    </Appui>
  );
}

/** L'interrupteur du téléphone, aux couleurs de l'application. */
export function Bascule({ valeur, onChange, etiquette }: { valeur: boolean; onChange: (valeur: boolean) => void; etiquette: string }) {
  const c = useCouleurs();
  return (
    <Switch
      value={valeur}
      onValueChange={onChange}
      accessibilityLabel={etiquette}
      trackColor={{ false: c.ligne, true: c.succes }}
      thumbColor="#FFFFFF"
      // Propriété connue seulement par la version navigateur.
      {...(Platform.OS === 'web' && ({ activeThumbColor: '#FFFFFF' } as object))}
    />
  );
}

/** Une ligne avec un interrupteur. */
export function Interrupteur({
  titre,
  aide,
  valeur,
  onChange,
  icone: Icone,
}: {
  titre: string;
  aide?: string;
  valeur: boolean;
  onChange: (valeur: boolean) => void;
  icone?: LucideIcon;
}) {
  const c = useCouleurs();
  const styles = useStyles();
  return (
    <View style={styles.interrupteur}>
      {Icone && <Icone size={21} color={c.texte} />}
      <View style={{ flex: 1 }}>
        <Texte>{titre}</Texte>
        {aide && (
          <Texte v="note" c="texteDoux">
            {aide}
          </Texte>
        )}
      </View>
      <Bascule valeur={valeur} onChange={onChange} etiquette={titre} />
    </View>
  );
}

/** − 2 + */
export function Compteur({
  valeur,
  onChange,
  min,
  max,
  pas = 1,
  suffixe,
  etiquette,
}: {
  valeur: number;
  onChange: (valeur: number) => void;
  min: number;
  max: number;
  pas?: number;
  suffixe?: string;
  etiquette: string;
}) {
  const styles = useStyles();
  const bouton = (signe: '−' | '+', nouvelle: number, possible: boolean) => (
    <Appui
      disabled={!possible}
      accessibilityLabel={`${signe === '+' ? 'Augmenter' : 'Diminuer'} : ${etiquette}`}
      onPress={() => {
        vibrer.choix();
        onChange(nouvelle);
      }}
      style={[styles.boutonCompteur, !possible && { opacity: 0.3 }]}
    >
      <Texte v="moyen">{signe}</Texte>
    </Appui>
  );
  return (
    <View style={styles.compteur}>
      {bouton('−', Math.max(min, valeur - pas), valeur > min)}
      <Texte v="moyen" centre style={{ minWidth: suffixe ? 76 : 32 }} accessibilityLabel={`${etiquette} : ${valeur} ${suffixe ?? ''}`}>
        {valeur}
        {suffixe && ` ${suffixe}`}
      </Texte>
      {bouton('+', Math.min(max, valeur + pas), valeur < max)}
    </View>
  );
}

const useStyles = creerStyles((c) => ({
  onglets: { flexDirection: 'row', padding: 3, backgroundColor: c.surface, borderRadius: R.panneau, borderWidth: 1, borderColor: c.ligne },
  onglet: {
    flex: 1,
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: E.s,
    borderRadius: R.petit + 1,
  },
  ongletActif: { backgroundColor: c.action },
  pastille: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: 10,
    backgroundColor: c.balise,
    alignItems: 'center',
    justifyContent: 'center',
  },
  puce: {
    minHeight: 38,
    paddingHorizontal: E.m + 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: R.rond,
    borderWidth: 1.5,
    borderColor: c.ligne,
    backgroundColor: c.surface,
  },
  interrupteur: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: E.m, paddingVertical: E.s },
  compteur: { flexDirection: 'row', alignItems: 'center', gap: E.s },
  boutonCompteur: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: R.petit,
    borderWidth: 1.5,
    borderColor: c.ligne,
    backgroundColor: c.surface,
  },
}));
