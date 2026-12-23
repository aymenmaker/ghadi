import ChevronDown from 'lucide-react-native/icons/chevron-down';
import { useState } from 'react';
import { View } from 'react-native';
import { ErreurApi } from '@/api/client';
import type { Etablissement } from '@/api/types';
import { Appui } from '@/composants/Appui';
import { Bouton } from '@/composants/Bouton';
import { CadreChamp, Champ } from '@/composants/Champ';
import { Onglets } from '@/composants/Choix';
import { Ecran } from '@/composants/Ecran';
import { SelecteurEtablissement } from '@/composants/SelecteurListe';
import { useSession } from '@/session/Session';
import { Texte } from '@/theme/Texte';
import { creerStyles, E, R, useCouleurs } from '@/theme/Theme';
import { useRetour } from '@/utiles/retour';
import { vibrer } from '@/utiles/vibrer';

const VIDE = { prenom: '', nom: '', genre: '' as '' | 'femme' | 'homme', email: '', telephone: '', motDePasse: '' };
type Champs = typeof VIDE & { etablissementId: string };
type Erreurs = Partial<Record<keyof Champs, string>>;

/** Les champs de chaque étape : sert à revenir au bon endroit quand le serveur refuse une valeur. */
const ETAPES: { titre: string; champs: (keyof Champs)[] }[] = [
  { titre: 'Qui es-tu ?', champs: ['prenom', 'nom', 'genre'] },
  { titre: 'Où étudies-tu ?', champs: ['email', 'telephone', 'etablissementId'] },
  { titre: 'Protège ton compte', champs: ['motDePasse'] },
];

export default function Inscription() {
  const revenir = useRetour();
  const c = useCouleurs();
  const styles = useStyles();
  const { inscrire } = useSession();
  const [etape, setEtape] = useState(0);
  const [valeurs, setValeurs] = useState(VIDE);
  const [ecole, setEcole] = useState<Etablissement | null>(null);
  const [listeOuverte, setListeOuverte] = useState(false);
  const [erreurs, setErreurs] = useState<Erreurs>({});
  const [messageGeneral, setMessageGeneral] = useState('');
  const [occupe, setOccupe] = useState(false);

  const changer = (nom: keyof typeof VIDE) => (valeur: string) => {
    setValeurs((v) => ({ ...v, [nom]: valeur }));
    setErreurs((e) => ({ ...e, [nom]: undefined }));
  };

  /** Une vérification rapide sur le téléphone. Le serveur vérifie tout une deuxième fois. */
  const verifierEtape = (): Erreurs => {
    const e: Erreurs = {};
    if (etape === 0) {
      if (valeurs.prenom.trim().length < 2) e.prenom = 'Écris ton prénom.';
      if (valeurs.nom.trim().length < 2) e.nom = 'Écris ton nom.';
      if (!valeurs.genre) e.genre = 'Choisis une réponse.';
    } else if (etape === 1) {
      if (!/^\S+@\S+\.\S+$/.test(valeurs.email.trim())) e.email = 'Cette adresse e-mail n’est pas valide.';
      if (valeurs.telephone.replace(/\D/g, '').length < 9) e.telephone = 'Écris un numéro marocain, par exemple 06 12 34 56 78.';
      if (!ecole) e.etablissementId = 'Choisis ton établissement.';
    } else if (valeurs.motDePasse.length < 8 || !/\d/.test(valeurs.motDePasse)) {
      e.motDePasse = 'Il faut au moins 8 caractères, avec un chiffre.';
    }
    return e;
  };

  const continuer = async () => {
    const e = verifierEtape();
    setErreurs(e);
    setMessageGeneral('');
    if (Object.keys(e).length > 0) return vibrer.erreur();
    if (etape < ETAPES.length - 1) return setEtape(etape + 1);
    if (!ecole || !valeurs.genre) return setEtape(0);

    setOccupe(true);
    try {
      await inscrire({ ...valeurs, genre: valeurs.genre, etablissementId: ecole.id });
    } catch (erreur) {
      vibrer.erreur();
      setOccupe(false);
      const champs = erreur instanceof ErreurApi ? (erreur.champs as Erreurs) : {};
      const premier = ETAPES.findIndex(({ champs: liste }) => liste.some((nom) => champs[nom]));
      setErreurs(champs);
      if (premier >= 0) setEtape(premier);
      else setMessageGeneral(erreur instanceof Error ? erreur.message : 'Inscription impossible.');
    }
  };

  return (
    <Ecran
      gesteRetour={etape === 0}
      titre={`Créer un compte, étape ${etape + 1} sur ${ETAPES.length}`}
      retour="fleche"
      onRetour={() => (etape > 0 ? setEtape(etape - 1) : revenir())}
      pied={
        <Bouton
          titre={etape === ETAPES.length - 1 ? 'Créer mon compte' : 'Continuer'}
          onPress={() => void continuer()}
          occupe={occupe}
        />
      }
    >
      <Texte v="grand">{ETAPES[etape].titre}</Texte>

      {etape === 0 && (
        <View style={{ gap: E.l }}>
          <Champ etiquette="Prénom" value={valeurs.prenom} onChangeText={changer('prenom')} erreur={erreurs.prenom} autoComplete="given-name" />
          <Champ etiquette="Nom" value={valeurs.nom} onChangeText={changer('nom')} erreur={erreurs.nom} autoComplete="family-name" />
          <CadreChamp
            etiquette="Je suis"
            erreur={erreurs.genre}
            aide="Sert seulement pour les trajets réservés aux femmes. Les autres étudiants ne voient pas cette information."
          >
            <Onglets
              options={[
                { valeur: 'femme', titre: 'Une femme' },
                { valeur: 'homme', titre: 'Un homme' },
              ]}
              valeur={valeurs.genre as 'femme' | 'homme'}
              onChange={changer('genre')}
            />
          </CadreChamp>
        </View>
      )}

      {etape === 1 && (
        <View style={{ gap: E.l }}>
          <CadreChamp etiquette="Établissement" erreur={erreurs.etablissementId}>
            <Appui
              onPress={() => setListeOuverte(true)}
              accessibilityLabel="Choisir mon établissement"
              style={[styles.liste, erreurs.etablissementId && { borderColor: c.danger }]}
            >
              <Texte c={ecole ? 'texte' : 'texteDoux'} style={{ flex: 1 }}>
                {ecole?.nom ?? 'Choisir dans la liste'}
              </Texte>
              <ChevronDown size={20} color={c.texteDoux} />
            </Appui>
          </CadreChamp>
          <Champ
            etiquette="Adresse e-mail"
            value={valeurs.email}
            onChangeText={changer('email')}
            erreur={erreurs.email}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
          />
          <Champ
            etiquette="Téléphone"
            value={valeurs.telephone}
            onChangeText={changer('telephone')}
            erreur={erreurs.telephone}
            aide="Visible seulement par les personnes avec qui tu voyages."
            keyboardType="phone-pad"
            autoComplete="tel"
          />
        </View>
      )}

      {etape === 2 && (
        <View style={{ gap: E.l }}>
          <Champ
            etiquette="Mot de passe"
            value={valeurs.motDePasse}
            onChangeText={changer('motDePasse')}
            erreur={erreurs.motDePasse}
            aide="8 caractères au minimum, avec au moins un chiffre."
            secret
            autoComplete="new-password"
            onSubmitEditing={() => void continuer()}
          />
          {messageGeneral !== '' && (
            <Texte v="note" c="danger">
              {messageGeneral}
            </Texte>
          )}
        </View>
      )}

      <SelecteurEtablissement
        visible={listeOuverte}
        titre="Ton établissement"
        onFermer={() => setListeOuverte(false)}
        onChoisir={(choix) => {
          setEcole(choix);
          setErreurs((e) => ({ ...e, etablissementId: undefined }));
          setListeOuverte(false);
        }}
      />
    </Ecran>
  );
}

const useStyles = creerStyles((c) => ({
  liste: {
    minHeight: 52,
    paddingHorizontal: E.m + 2,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: c.surface,
    borderWidth: 1.5,
    borderColor: c.ligne,
    borderRadius: R.panneau,
  },
}));
