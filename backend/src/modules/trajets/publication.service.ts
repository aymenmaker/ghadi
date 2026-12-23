import { randomUUID } from 'node:crypto';
import type { PoolConnection } from 'mysql2/promise';
import type { z } from 'zod';
import { ecrire, lireUn, transaction } from '../../bd.ts';
import { ajouterJours, enFrancais, iso, jourDeLaSemaine } from '../../dates.ts';
import { conflit, interdit, invalide } from '../../erreurs.ts';
import { REGLES } from '../../regles.ts';
import { prevenirPoste } from '../../temps-reel.ts';
import { prevenirAlertes } from '../alertes/alertes.service.ts';
import { calculerItineraire } from '../reseau/reseau.service.ts';
import { lireMonVehicule } from '../vehicules/vehicules.service.ts';
import type { schemaPublication } from './trajets.schemas.ts';

type Publication = z.infer<typeof schemaPublication>;

export async function publierTrajet(moi: number, publication: Publication) {
  const vehicule = await lireMonVehicule(publication.vehiculeId, moi);
  const itineraire = await calculerItineraire(publication.villeDepartId, publication.villeArriveeId);

  if (publication.placesTotal > vehicule.nbPlaces) {
    throw invalide(`Ta ${vehicule.marque} a ${vehicule.nbPlaces} places pour les passagers.`, {
      placesTotal: `${vehicule.nbPlaces} places au maximum.`,
    });
  }
  if (publication.prix > itineraire.prixMaximum) {
    throw invalide(
      `Pour ${itineraire.distanceKm} km, le prix maximum est de ${itineraire.prixMaximum} DH : on partage les frais, sans bénéfice.`,
      { prix: `${itineraire.prixMaximum} DH au maximum.` },
    );
  }

  const departs = calculerDeparts(publication);
  const serieId = departs.length > 1 ? randomUUID() : null;

  const trajetIds = await transaction(async (cx) => {
    // On verrouille mon compte : deux publications en même temps passent l'une après l'autre.
    const compte = await lireUn<{ genre: string }>('SELECT genre FROM utilisateurs WHERE id = :moi FOR UPDATE', { moi }, cx);
    if (publication.femmesUniquement && compte?.genre !== 'femme') {
      throw interdit('Seule une conductrice peut proposer un trajet entre femmes.');
    }

    const ids: number[] = [];
    for (const depart of departs) {
      await verifierDepart(cx, moi, depart, itineraire.dureeMin);
      ids.push(await insererTrajet(cx, moi, publication, itineraire, depart, serieId));
    }
    return ids;
  });

  await prevenirAlertes(trajetIds);
  prevenirPoste();
  return { id: trajetIds[0], nbTrajets: trajetIds.length };
}

/** La liste des dates de départ : une seule, ou plusieurs pour un trajet régulier. */
export function calculerDeparts({ departPrevu, repetition }: Pick<Publication, 'departPrevu' | 'repetition'>): string[] {
  const premier = `${departPrevu}:00`;
  if (!repetition) return [premier];

  const departs = [premier];
  for (let i = 1; i < repetition.semaines * 7; i++) {
    const depart = ajouterJours(premier, i);
    if (repetition.jours.includes(jourDeLaSemaine(depart))) departs.push(depart);
  }
  return departs;
}

async function verifierDepart(cx: PoolConnection, moi: number, depart: string, dureeMin: number) {
  // « occupe » : deux périodes se chevauchent si chacune commence avant la fin de l'autre.
  const verification = await lireUn<{ trop_tot: number; trop_tard: number; occupe: string | null }>(
    `SELECT
       :depart < NOW() + INTERVAL ${REGLES.publicationMinutesMin} MINUTE AS trop_tot,
       :depart > NOW() + INTERVAL ${REGLES.publicationJoursMax} DAY      AS trop_tard,
       (SELECT MIN(depart_prevu) FROM trajets
        WHERE conducteur_id = :moi
          AND statut IN ('planifie', 'en_cours')
          AND depart_prevu < CAST(:depart AS DATETIME) + INTERVAL :dureeMin MINUTE
          AND depart_prevu + INTERVAL duree_min MINUTE > :depart) AS occupe`,
    { depart, dureeMin, moi },
    cx,
  );
  if (verification!.trop_tot) throw invalide("L'heure de départ est déjà passée.", { departPrevu: 'Choisis une heure plus tard.' });
  if (verification!.trop_tard) {
    throw invalide(`Tu peux publier au maximum ${REGLES.publicationJoursMax} jours à l'avance.`, {
      departPrevu: 'Choisis une date plus proche.',
    });
  }
  if (verification!.occupe) {
    throw conflit(`Tu conduis déjà ${enFrancais(iso(verification!.occupe))}. Choisis une autre heure.`, 'DEJA_OCCUPE');
  }
}

async function insererTrajet(
  cx: PoolConnection,
  moi: number,
  p: Publication,
  itineraire: Awaited<ReturnType<typeof calculerItineraire>>,
  depart: string,
  serieId: string | null,
) {
  const { insertId } = await ecrire(
    `INSERT INTO trajets
       (conducteur_id, vehicule_id, ville_depart_id, ville_arrivee_id, depart_prevu, lieu_rdv, lieu_depose,
        distance_km, duree_min, places_total, prix, reservation_auto, femmes_uniquement, musique, fumeur,
        grand_bagage, commentaire, serie_id)
     VALUES
       (:moi, :vehiculeId, :villeDepartId, :villeArriveeId, :depart, :lieuRdv, :lieuDepose,
        :distanceKm, :dureeMin, :placesTotal, :prix, :reservationAuto, :femmesUniquement, :musique, :fumeur,
        :grandBagage, :commentaire, :serieId)`,
    {
      moi,
      depart,
      serieId,
      vehiculeId: p.vehiculeId,
      villeDepartId: p.villeDepartId,
      villeArriveeId: p.villeArriveeId,
      lieuRdv: p.lieuRdv,
      lieuDepose: p.lieuDepose,
      distanceKm: itineraire.distanceKm,
      dureeMin: itineraire.dureeMin,
      placesTotal: p.placesTotal,
      prix: p.prix,
      reservationAuto: p.reservationAuto,
      femmesUniquement: p.femmesUniquement,
      musique: p.musique,
      fumeur: p.fumeur,
      grandBagage: p.grandBagage,
      commentaire: p.commentaire,
    },
    cx,
  );

  const derniere = itineraire.etapes.length - 1;
  for (const etape of itineraire.etapes) {
    // On s'arrête toujours au départ et à l'arrivée ; entre les deux, c'est le conducteur qui choisit.
    const extremite = etape.ordre === 0 || etape.ordre === derniere;
    await ecrire(
      `INSERT INTO trajet_etapes (trajet_id, ordre, ville_id, km_cumule, minutes_cumulees, arret)
       VALUES (:trajetId, :ordre, :villeId, :km, :minutes, :arret)`,
      {
        trajetId: insertId,
        ordre: etape.ordre,
        villeId: etape.ville.id,
        km: etape.km,
        minutes: etape.minutes,
        arret: extremite || !p.villesSansArret.includes(etape.ville.id),
      },
      cx,
    );
  }
  return insertId;
}
