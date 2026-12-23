import { CameraView, useCameraPermissions } from 'expo-camera';
import { useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { api, ErreurApi } from '@/api/client';
import { useAction, useTrajet } from '@/api/requetes';
import type { PassagerEmbarque } from '@/api/types';
import { Avatar } from '@/composants/Avatar';
import { Bouton } from '@/composants/Bouton';
import { Champ } from '@/composants/Champ';
import { Ecran } from '@/composants/Ecran';
import { Cadre } from '@/composants/Section';
import { Texte } from '@/theme/Texte';
import { E, R, useCouleurs } from '@/theme/Theme';
import { useRetour } from '@/utiles/retour';
import { enumerer, pluriel } from '@/utiles/texte';
import { vibrer } from '@/utiles/vibrer';

/** Un billet qui disparaît moins longtemps que ça est toujours le même billet, tenu devant la caméra. */
const MEME_BILLET_MS = 2500;

export default function Scanner() {
  const revenir = useRetour();
  const c = useCouleurs();
  const trajetId = Number(useLocalSearchParams<{ id: string }>().id);
  const { data: trajet } = useTrajet(trajetId);
  const [permission, demanderPermission] = useCameraPermissions();
  const [code, setCode] = useState('');
  const [resultat, setResultat] = useState<PassagerEmbarque | null>(null);
  const [erreur, setErreur] = useState('');
  const derniereLecture = useRef({ texte: '', vueLe: 0 });

  const embarquement = useAction(
    (saisie: string) => api.post<PassagerEmbarque>(`/trajets/${trajetId}/embarquer`, { code: saisie }),
    ['trajets', 'reservations'],
  );

  const valider = (saisie: string) => {
    if (embarquement.isPending) return;
    setErreur('');
    embarquement.mutate(saisie, {
      onSuccess: (passager) => {
        vibrer.succes();
        setResultat(passager);
        setCode('');
      },
      onError: (e) => refuser(e instanceof ErreurApi ? e.message : 'Lecture impossible.'),
    });
  };

  const refuser = (message: string) => {
    vibrer.erreur();
    setResultat(null);
    setErreur(message);
  };

  /** La caméra lit le même code plusieurs fois par seconde : on ne traite que la première lecture. */
  const surLecture = ({ data }: { data: string }) => {
    const { texte, vueLe } = derniereLecture.current;
    const dejaTraite = data === texte && Date.now() - vueLe < MEME_BILLET_MS;
    derniereLecture.current = { texte: data, vueLe: Date.now() };
    if (dejaTraite) return;

    // Le QR contient « GHADI:<trajet>:<code> ».
    const morceaux = /^GHADI:(\d+):([A-Z0-9]{6})$/.exec(data);
    if (!morceaux) return refuser("Ce QR code n'est pas un billet Ghadi.");
    if (Number(morceaux[1]) !== trajetId) return refuser("Ce billet n'est pas pour ce trajet.");
    valider(morceaux[2]);
  };

  const attendus = trajet?.reservations?.filter((r) => r.statut === 'confirmee') ?? [];

  return (
    <Ecran titre="Scanner un billet" retour="fleche">
      <View style={[styles.camera, { backgroundColor: '#24272E' }]}>
        {permission?.granted ? (
          <>
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={surLecture}
            />
            <View style={styles.viseur} pointerEvents="none" />
          </>
        ) : (
          <View style={{ padding: E.xl, gap: E.l, alignItems: 'center' }}>
            <Texte c="#FFFFFF" centre>
              La caméra sert à lire le QR code des passagers.
            </Texte>
            <Bouton
              titre="Autoriser la caméra"
              petit
              onPress={() => void demanderPermission()}
              style={{ backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' }}
              desactive={permission?.canAskAgain === false}
            />
            {permission?.canAskAgain === false && (
              <Texte v="note" c="#FFFFFF" centre>
                La caméra est bloquée. Active-la dans les réglages du téléphone, ou écris le code en dessous.
              </Texte>
            )}
          </View>
        )}
      </View>

      {resultat && (
        <View style={[styles.resultat, { backgroundColor: c.succesFond }]} accessibilityLiveRegion="polite">
          <Avatar prenom={resultat.nom} photoUrl={resultat.photoUrl} taille={52} />
          <View style={{ flex: 1 }}>
            <Texte v="corpsFort" c="succes">
              {resultat.nom} est à bord
            </Texte>
            <Texte v="note" c="succes">
              Descend à {resultat.descente}, {pluriel(resultat.nbPlaces, 'place')}
            </Texte>
          </View>
          <Texte v="grand" c="succes">
            {resultat.montant} DH
          </Texte>
        </View>
      )}
      {erreur !== '' && (
        <View style={[styles.resultat, { backgroundColor: c.dangerFond }]} accessibilityLiveRegion="polite">
          <Texte c="danger" style={{ flex: 1 }}>
            {erreur}
          </Texte>
        </View>
      )}

      <Cadre>
        <Champ
          etiquette="Le QR code ne marche pas ? Écris le code du billet"
          value={code}
          onChangeText={(texte) => setCode(texte.toUpperCase())}
          placeholder="6 caractères"
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={6}
          onSubmitEditing={() => valider(code)}
        />
        <Bouton
          titre="Valider le code"
          genre="contour"
          petit
          onPress={() => valider(code)}
          desactive={code.length !== 6}
          occupe={embarquement.isPending}
        />
      </Cadre>

      <Texte c="texteDoux" centre>
        {!trajet
          ? ''
          : attendus.length === 0
            ? 'Tout le monde est à bord.'
            : `Encore attendus : ${enumerer(attendus.map((r) => `${r.passager.prenom} (${trajet.etapes[r.etapeMontee].ville.nom})`))}.`}
      </Texte>
      <Bouton titre="Retour au trajet" genre="discret" onPress={revenir} />
    </Ecran>
  );
}

const styles = StyleSheet.create({
  camera: { height: 300, borderRadius: R.carte, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  viseur: { width: 190, height: 190, borderWidth: 4, borderColor: '#FFC629', borderRadius: 18 },
  resultat: { flexDirection: 'row', alignItems: 'center', gap: E.m, padding: E.l, borderRadius: R.carte },
});
