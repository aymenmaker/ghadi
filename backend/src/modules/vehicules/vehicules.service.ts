import type { z } from 'zod';
import { ecrire, lireTout, lireUn } from '../../bd.ts';
import { ErreurApi, conflit, introuvable } from '../../erreurs.ts';
import type { schemaVehicule } from './vehicules.schemas.ts';

type DonneesVehicule = z.infer<typeof schemaVehicule>;

interface Vehicule {
  id: number;
  marque: string;
  modele: string;
  couleur: string;
  immatriculation: string;
  nbPlaces: number;
}

const COLONNES = 'id, marque, modele, couleur, immatriculation, nb_places AS nbPlaces';

export const listerVehicules = (proprietaireId: number) =>
  lireTout<Vehicule>(
    `SELECT ${COLONNES} FROM vehicules WHERE proprietaire_id = :proprietaireId AND actif = TRUE ORDER BY id`,
    { proprietaireId },
  );

export async function lireMonVehicule(id: number, proprietaireId: number): Promise<Vehicule> {
  const vehicule = await lireUn<Vehicule>(
    `SELECT ${COLONNES} FROM vehicules WHERE id = :id AND proprietaire_id = :proprietaireId AND actif = TRUE`,
    { id, proprietaireId },
  );
  if (!vehicule) throw introuvable('Ce véhicule n’existe pas dans ton compte.');
  return vehicule;
}

export async function ajouterVehicule(proprietaireId: number, donnees: DonneesVehicule) {
  const existant = await lireUn<{ id: number; proprietaire_id: number; actif: number }>(
    'SELECT id, proprietaire_id, actif FROM vehicules WHERE immatriculation = :immatriculation',
    { immatriculation: donnees.immatriculation },
  );
  // Le propriétaire rajoute une voiture qu'il avait supprimée : on la réactive.
  if (existant && existant.proprietaire_id === proprietaireId && !existant.actif) {
    await ecrire('UPDATE vehicules SET actif = TRUE WHERE id = :id', { id: existant.id });
    return modifierVehicule(existant.id, proprietaireId, donnees);
  }
  if (existant) throw immatriculationPrise();

  const { insertId } = await ecrire(
    `INSERT INTO vehicules (proprietaire_id, marque, modele, couleur, immatriculation, nb_places)
     VALUES (:proprietaireId, :marque, :modele, :couleur, :immatriculation, :nbPlaces)`,
    { proprietaireId, ...donnees },
  );
  return lireMonVehicule(insertId, proprietaireId);
}

export async function modifierVehicule(id: number, proprietaireId: number, donnees: DonneesVehicule) {
  await lireMonVehicule(id, proprietaireId);
  const autre = await lireUn('SELECT id FROM vehicules WHERE immatriculation = :immatriculation AND id <> :id', {
    immatriculation: donnees.immatriculation,
    id,
  });
  if (autre) throw immatriculationPrise();

  await ecrire(
    `UPDATE vehicules
     SET marque = :marque, modele = :modele, couleur = :couleur,
         immatriculation = :immatriculation, nb_places = :nbPlaces
     WHERE id = :id`,
    { id, ...donnees },
  );
  return lireMonVehicule(id, proprietaireId);
}

/** On ne supprime pas la ligne : les anciens trajets en ont encore besoin. On la désactive. */
export async function supprimerVehicule(id: number, proprietaireId: number) {
  await lireMonVehicule(id, proprietaireId);
  const utilise = await lireUn(
    "SELECT id FROM trajets WHERE vehicule_id = :id AND statut IN ('planifie', 'en_cours') LIMIT 1",
    { id },
  );
  if (utilise) throw conflit('Cette voiture est utilisée par un trajet à venir. Annule d’abord le trajet.');
  await ecrire('UPDATE vehicules SET actif = FALSE WHERE id = :id', { id });
}

const immatriculationPrise = () =>
  new ErreurApi(409, 'IMMATRICULATION_PRISE', 'Cette immatriculation est déjà enregistrée.', {
    immatriculation: 'Déjà enregistrée.',
  });
