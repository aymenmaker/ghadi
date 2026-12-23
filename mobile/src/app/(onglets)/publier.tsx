import { useRouter } from 'expo-router';
import Car from 'lucide-react-native/icons/car';
import Plus from 'lucide-react-native/icons/plus';
import { useRef, useState } from 'react';
import { View, type ScrollViewInstance } from 'react-native';
import { api, ErreurApi } from '@/api/client';
import { useAction, useItineraire, useVehicules } from '@/api/requetes';
import type { Preferences, VilleCourte } from '@/api/types';
import { Appui } from '@/composants/Appui';
import { Bouton } from '@/composants/Bouton';
import { CarteReseau } from '@/composants/CarteReseau';
import { Champ } from '@/composants/Champ';
import { Bascule, Compteur, Interrupteur, Puce } from '@/composants/Choix';
import { ChoixLigne } from '@/composants/ChoixLigne';
import { ChoixPreferences } from '@/composants/ChoixPreferences';
import { BandeDates, SelecteurHeure } from '@/composants/Dates';
import { Ecran } from '@/composants/Ecran';
import { FormulaireVoiture } from '@/composants/FormulaireVoiture';
import { Itineraire } from '@/composants/Itineraire';
import { useMessages } from '@/composants/Messages';
import { Cadre, Section } from '@/composants/Section';
import { useMonProfil } from '@/session/Session';
import { Texte } from '@/theme/Texte';
import { creerStyles, E, R, useCouleurs } from '@/theme/Theme';
import { ajouterJours, duree, JOURS_COURTS, lireDate, versJour } from '@/utiles/dates';
import { useTemps } from '@/utiles/horloge';
import { enumerer, pluriel } from '@/utiles/texte';
import { vibrer } from '@/utiles/vibrer';

const ETAPES = ['La route', 'Le départ', 'Les places', 'Les détails'];

/** 1 = lundi … 7 = dimanche, comme dans l'API. */
const SEMAINE = [1, 2, 3, 4, 5, 6, 7];

/** Un formulaire vide, avec demain matin comme départ. */
const nouveauBrouillon = (): Brouillon => ({
  depart: null,
  arrivee: null,
  villesSansArret: [],
  date: versJour(ajouterJours(new Date(), 1)),
  heure: '07:30',
  regulier: false,
  jours: [1, 2, 3, 4, 5],
  semaines: 2,
  vehiculeId: null,
  places: 3,
  prix: null,
  lieuRdv: '',
  lieuDepose: '',
  commentaire: '',
  preferences: { reservationAuto: false, femmesUniquement: false, musique: true, fumeur: false, grandBagage: false },
});

interface Brouillon {
  depart: VilleCourte | null;
  arrivee: VilleCourte | null;
  villesSansArret: number[];
  date: string;
  heure: string;
  regulier: boolean;
  jours: number[];
  semaines: number;
  vehiculeId: number | null;
  places: number;
  /** null = le prix conseillé. */
  prix: number | null;
  lieuRdv: string;
  lieuDepose: string;
  commentaire: string;
  preferences: Preferences;
}

export default function Publier() {
  const routeur = useRouter();
  const { annoncer } = useMessages();
  const [etape, setEtape] = useState(0);
  const [brouillon, setBrouillon] = useState(nouveauBrouillon);
  const [erreur, setErreur] = useState('');
  const [champs, setChamps] = useState<Record<string, string>>({});
  const defilement = useRef<ScrollViewInstance>(null);

  const vehicules = useVehicules();
  const itineraire = useItineraire(brouillon.depart?.id, brouillon.arrivee?.id).data;
  const voiture = vehicules.data?.find((v) => v.id === brouillon.vehiculeId) ?? vehicules.data?.[0];
  const prix = brouillon.prix ?? itineraire?.prixConseille ?? 0;
  const places = Math.min(brouillon.places, voiture?.nbPlaces ?? brouillon.places);

  const changer = (partie: Partial<Brouillon>) => {
    setBrouillon((b) => ({ ...b, ...partie }));
    setErreur('');
    setChamps({});
  };
  const allerA = (numero: number) => {
    setEtape(numero);
    defilement.current?.scrollTo({ y: 0, animated: false });
  };

  const publication = useAction(
    (corps: object) => api.post<{ id: number; nbTrajets: number }>('/trajets', corps),
    ['trajets'],
  );

  /** Ce qui manque pour passer à la suite, ou rien si tout va bien. */
  const probleme = (): string | null => {
    if (etape === 0 && (!brouillon.depart || !brouillon.arrivee)) return 'Choisis ta ville de départ et ta ville d’arrivée.';
    if (etape === 0 && !itineraire) return 'Le calcul de la route n’est pas terminé. Vérifie ta connexion.';
    if (etape === 1 && lireDate(`${brouillon.date}T${brouillon.heure}`) < new Date()) return 'Cette heure est déjà passée. Choisis une heure plus tard.';
    if (etape === 1 && brouillon.regulier && !brouillon.jours.length) return 'Choisis au moins un jour de la semaine.';
    if (etape === 2 && !voiture) return 'Ajoute ta voiture pour continuer.';
    return null;
  };

  const continuer = () => {
    const manque = probleme();
    if (manque) {
      vibrer.erreur();
      return setErreur(manque);
    }
    setErreur('');
    if (etape < ETAPES.length - 1) return allerA(etape + 1);
    if (!voiture || !brouillon.depart || !brouillon.arrivee) return;

    const { date, heure, regulier, jours, semaines, preferences, lieuRdv, lieuDepose, commentaire } = brouillon;
    const corps = {
      vehiculeId: voiture.id,
      villeDepartId: brouillon.depart.id,
      villeArriveeId: brouillon.arrivee.id,
      villesSansArret: brouillon.villesSansArret,
      departPrevu: `${date}T${heure}`,
      placesTotal: places,
      prix,
      lieuRdv,
      lieuDepose,
      commentaire,
      ...preferences,
      repetition: regulier ? { jours, semaines } : null,
    };
    publication.mutate(corps, {
      onSuccess: ({ id, nbTrajets }) => {
        vibrer.succes();
        annoncer({
          titre: nbTrajets > 1 ? `${nbTrajets} trajets publiés` : 'Trajet publié',
          corps: 'Tu recevras une notification à chaque demande.',
        });
        setBrouillon(nouveauBrouillon());
        allerA(0);
        routeur.push(`/trajet/${id}`);
      },
      onError: (e) => {
        vibrer.erreur();
        const details = e instanceof ErreurApi ? e.champs : {};
        setChamps(details);
        setErreur(details.lieuRdv || details.lieuDepose ? '' : e.message);
      },
    });
  };

  return (
    <Ecran
      refDefilement={defilement}
      titre={`Publier, étape ${etape + 1} sur ${ETAPES.length}`}
      retour={etape > 0 ? 'fleche' : undefined}
      onRetour={() => allerA(etape - 1)}
      pied={
        <>
          {erreur !== '' && (
            <Texte v="note" c="danger" accessibilityLiveRegion="polite">
              {erreur}
            </Texte>
          )}
          <Bouton
            titre={etape < ETAPES.length - 1 ? 'Continuer' : 'Publier le trajet'}
            onPress={continuer}
            occupe={publication.isPending}
          />
        </>
      }
    >
      <Texte v="grand">{ETAPES[etape]}</Texte>

      {etape === 0 && (
        <EtapeRoute brouillon={brouillon} changer={changer} />
      )}

      {etape === 1 && <EtapeDepart brouillon={brouillon} changer={changer} />}

      {etape === 2 && (
        <EtapePlaces brouillon={brouillon} changer={changer} prix={prix} places={places} voitureId={voiture?.id} />
      )}

      {etape === 3 && <EtapeDetails brouillon={brouillon} changer={changer} champs={champs} prix={prix} places={places} />}
    </Ecran>
  );
}

interface PropsEtape {
  brouillon: Brouillon;
  changer: (partie: Partial<Brouillon>) => void;
}

function EtapeRoute({ brouillon, changer }: PropsEtape) {
  const { depart, arrivee, villesSansArret } = brouillon;
  const { data: itineraire } = useItineraire(depart?.id, arrivee?.id);
  const derniere = (itineraire?.etapes.length ?? 0) - 1;

  return (
    <>
      <ChoixLigne
        depart={depart}
        arrivee={arrivee}
        onChange={(ligne) => changer({ ...ligne, villesSansArret: [], prix: null })}
      />
      {itineraire && (
        <Section
          titre={`${itineraire.distanceKm} km, ${duree(itineraire.dureeMin)}`}
        >
          <CarteReseau chemin={itineraire.etapes.map((e) => e.ville)} />
          {derniere > 1 && (
            <Texte c="texteDoux">
              Tu passes par {pluriel(derniere - 1, 'ville')}. Laisse les arrêts ouverts pour trouver plus de passagers.
            </Texte>
          )}
          <Cadre>
            <Itineraire
              etapes={itineraire.etapes.map((e) => ({ ...e, arret: !villesSansArret.includes(e.ville.id) }))}
              droite={(etape, position) => {
                if (position === 0 || position === derniere) return null;
                const villeId = itineraire.etapes[position].ville.id;
                const ouvert = !villesSansArret.includes(villeId);
                return (
                  <Bascule
                    etiquette={`S'arrêter à ${etape.ville.nom}`}
                    valeur={ouvert}
                    onChange={() =>
                      changer({
                        villesSansArret: ouvert
                          ? [...villesSansArret, villeId]
                          : villesSansArret.filter((id) => id !== villeId),
                      })
                    }
                  />
                );
              }}
            />
          </Cadre>
        </Section>
      )}
    </>
  );
}

function EtapeDepart({ brouillon, changer }: PropsEtape) {
  const { jourEnClair } = useTemps();
  const { date, heure, regulier, jours, semaines } = brouillon;
  return (
    <>
      <Section titre={jourEnClair(date)}>
        <BandeDates valeur={date} onChange={(jour) => changer({ date: jour })} />
      </Section>
      <SelecteurHeure valeur={heure} onChange={(h) => changer({ heure: h })} />
      <Cadre>
        <Interrupteur
          titre="Je fais ce trajet chaque semaine"
          aide="Un trajet est publié pour chaque jour choisi."
          valeur={regulier}
          onChange={(valeur) => changer({ regulier: valeur })}
        />
        {regulier && (
          <>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: E.s }}>
              {SEMAINE.map((jour) => (
                <Puce
                  key={jour}
                  titre={JOURS_COURTS[jour % 7]}
                  actif={jours.includes(jour)}
                  onPress={() =>
                    changer({ jours: jours.includes(jour) ? jours.filter((j) => j !== jour) : [...jours, jour].sort() })
                  }
                />
              ))}
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Texte style={{ flex: 1 }}>Pendant</Texte>
              <Compteur
                etiquette="Nombre de semaines"
                valeur={semaines}
                onChange={(n) => changer({ semaines: n })}
                min={1}
                max={8}
                suffixe="sem."
              />
            </View>
          </>
        )}
      </Cadre>
    </>
  );
}

function EtapePlaces({ brouillon, changer, prix, places, voitureId }: PropsEtape & { prix: number; places: number; voitureId?: number }) {
  const c = useCouleurs();
  const styles = useStyles();
  const { data: vehicules } = useVehicules();
  const { data: itineraire } = useItineraire(brouillon.depart?.id, brouillon.arrivee?.id);
  const [formulaireOuvert, setFormulaireOuvert] = useState(false);
  const voiture = vehicules?.find((v) => v.id === voitureId);

  return (
    <>
      <Section titre="Ta voiture">
        {vehicules?.map((v) => (
          <Appui
            key={v.id}
            onPress={() => changer({ vehiculeId: v.id })}
            accessibilityState={{ selected: v.id === voitureId }}
            style={[styles.voiture, v.id === voitureId && { borderColor: c.texte, borderWidth: 2 }]}
          >
            <Car size={24} color={c.texte} />
            <View style={{ flex: 1 }}>
              <Texte v="corpsFort">
                {v.marque} {v.modele}
              </Texte>
              <Texte v="note" c="texteDoux">
                {v.couleur}, {pluriel(v.nbPlaces, 'place')}
              </Texte>
            </View>
          </Appui>
        ))}
        <Bouton
          titre={vehicules?.length ? 'Ajouter une autre voiture' : 'Ajouter ma voiture'}
          genre="contour"
          petit
          icone={Plus}
          onPress={() => setFormulaireOuvert(true)}
        />
      </Section>

      <Cadre gap={E.l}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Texte style={{ flex: 1 }}>Places à proposer</Texte>
          <Compteur
            etiquette="Places à proposer"
            valeur={places}
            onChange={(n) => changer({ places: n })}
            min={1}
            max={voiture?.nbPlaces ?? 4}
          />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1 }}>
            <Texte>Prix par place</Texte>
            <Texte v="note" c="texteDoux">
              Conseillé : {itineraire?.prixConseille} DH
            </Texte>
          </View>
          <Compteur
            etiquette="Prix par place"
            valeur={prix}
            onChange={(n) => changer({ prix: n })}
            min={0}
            max={itineraire?.prixMaximum ?? 1000}
            pas={5}
            suffixe="DH"
          />
        </View>
        <Texte v="note" c="texteDoux">
          Le maximum est {itineraire?.prixMaximum} DH pour {itineraire?.distanceKm} km : on partage les frais, sans faire de
          bénéfice. Un passager qui descend avant paie moins.
        </Texte>
      </Cadre>

      <FormulaireVoiture
        visible={formulaireOuvert}
        onFermer={() => setFormulaireOuvert(false)}
        onEnregistree={(v) => changer({ vehiculeId: v.id })}
      />
    </>
  );
}

function EtapeDetails({ brouillon, changer, champs, prix, places }: PropsEtape & { champs: Record<string, string>; prix: number; places: number }) {
  const profil = useMonProfil();
  const { jourEnClair } = useTemps();
  const { depart, arrivee, date, heure, regulier, jours, semaines } = brouillon;
  return (
    <>
      <View style={{ gap: E.l }}>
        <Champ
          etiquette={`Rendez-vous à ${depart?.nom}`}
          value={brouillon.lieuRdv}
          onChangeText={(lieuRdv) => changer({ lieuRdv })}
          erreur={champs.lieuRdv}
          placeholder="Devant la gare, entrée de l’école…"
          maxLength={120}
        />
        <Champ
          etiquette={`Arrivée à ${arrivee?.nom}`}
          value={brouillon.lieuDepose}
          onChangeText={(lieuDepose) => changer({ lieuDepose })}
          erreur={champs.lieuDepose}
          placeholder="Là où tu déposes les passagers"
          maxLength={120}
        />
        <Champ
          etiquette="Un message pour les passagers (facultatif)"
          value={brouillon.commentaire}
          onChangeText={(commentaire) => changer({ commentaire })}
          placeholder="Je pars à l’heure, un petit sac par personne…"
          maxLength={280}
          multiline
        />
      </View>
      <ChoixPreferences
        valeur={brouillon.preferences}
        onChange={(preferences) => changer({ preferences })}
        avecFemmes={profil.genre === 'femme'}
      />
      <Texte c="texteDoux">
        {depart?.nom} vers {arrivee?.nom}, {jourEnClair(date).toLowerCase()} à {heure}, {pluriel(places, 'place')} à {prix} DH.
        {regulier && ` Répété pendant ${pluriel(semaines, 'semaine')} : ${enumerer(jours.map((j) => JOURS_COURTS[j % 7].toLowerCase()))}.`}
      </Texte>
    </>
  );
}

const useStyles = creerStyles((c) => ({
  voiture: {
    minHeight: 64,
    padding: E.m,
    flexDirection: 'row',
    alignItems: 'center',
    gap: E.m,
    backgroundColor: c.surface,
    borderRadius: R.panneau,
    borderWidth: 1,
    borderColor: c.ligne,
  },
}));
