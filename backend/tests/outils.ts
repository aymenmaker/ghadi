import { randomInt } from 'node:crypto';
import request from 'supertest';
import { creerApplication } from '../src/app.ts';
import { ecrire, lireUn } from '../src/bd.ts';

export const app = creerApplication();

/** Les numéros des villes, comme dans 03_reseau_routier.sql. */
export const VILLES = {
  casablanca: 1,
  mohammedia: 2,
  rabat: 5,
  berrechid: 26,
  settat: 27,
  benguerir: 28,
  marrakech: 29,
};

export const MOT_DE_PASSE = 'Secret123';
let numero = 0;

export interface Compte {
  id: number;
  prenom: string;
  email: string;
  jeton: string;
  jetonRafraichissement: string;
}

/** Crée un compte par l'API, comme le ferait l'application mobile. */
export async function creerCompte(prenom: string, genre: 'femme' | 'homme' = 'homme'): Promise<Compte> {
  numero += 1;
  const email = `${prenom.toLowerCase()}.${numero}.${Date.now()}@ghadi.test`;
  const telephone = `06${String(Date.now()).slice(-5)}${String(numero).padStart(3, '0')}`;
  const reponse = await request(app)
    .post('/api/auth/inscription')
    .send({ prenom, nom: 'Test', email, telephone, genre, etablissementId: 1, motDePasse: MOT_DE_PASSE });
  if (reponse.status !== 201) throw new Error(JSON.stringify(reponse.body));
  return {
    id: reponse.body.utilisateur.id,
    prenom,
    email,
    jeton: reponse.body.jetonAcces,
    jetonRafraichissement: reponse.body.jetonRafraichissement,
  };
}

/** Un compte avec une voiture de 4 places. */
export async function creerConducteur(prenom: string, genre: 'femme' | 'homme' = 'homme') {
  const compte = await creerCompte(prenom, genre);
  const reponse = await api(compte).post('/vehicules', {
    marque: 'Dacia',
    modele: 'Logan',
    couleur: 'Grise',
    // Au hasard : chaque fichier de test recommence sa numérotation à zéro.
    immatriculation: `${randomInt(1, 99999)}-${'ABDEHW'[randomInt(6)]}-${randomInt(1, 90)}`,
    nbPlaces: 4,
  });
  if (reponse.status !== 201) throw new Error(JSON.stringify(reponse.body));
  return { ...compte, vehiculeId: reponse.body.id as number };
}

/** Un administrateur. On ne peut pas s'inscrire comme administrateur : on change le rôle dans la base. */
export async function creerAdmin(): Promise<Compte> {
  const compte = await creerCompte('Admin');
  await ecrire("UPDATE utilisateurs SET role = 'admin' WHERE id = :id", { id: compte.id });
  // Le rôle est dans le jeton : il faut se reconnecter pour l'obtenir.
  const { body } = await request(app).post('/api/auth/connexion').send({ email: compte.email, motDePasse: MOT_DE_PASSE });
  return { ...compte, jeton: body.jetonAcces };
}

/** Un client HTTP déjà connecté. */
export function api({ jeton }: { jeton: string }) {
  const autorisation = `Bearer ${jeton}`;
  return {
    get: (chemin: string) => request(app).get(`/api${chemin}`).set('Authorization', autorisation),
    post: (chemin: string, corps: object = {}) =>
      request(app).post(`/api${chemin}`).set('Authorization', autorisation).send(corps),
    patch: (chemin: string, corps: object) =>
      request(app).patch(`/api${chemin}`).set('Authorization', autorisation).send(corps),
    delete: (chemin: string) => request(app).delete(`/api${chemin}`).set('Authorization', autorisation),
  };
}

/** « Dans 3 jours à 08:00 » au format de l'API. L'heure vient de MySQL, comme dans l'application. */
export async function dansJours(jours: number, heure = '08:00'): Promise<string> {
  const ligne = await lireUn<{ jour: string }>(`SELECT CURDATE() + INTERVAL ${jours} DAY AS jour`);
  return `${ligne!.jour.slice(0, 10)}T${heure}`;
}

export async function publier(
  conducteur: Compte & { vehiculeId: number },
  options: Record<string, unknown> = {},
): Promise<number> {
  const reponse = await api(conducteur).post('/trajets', {
    vehiculeId: conducteur.vehiculeId,
    villeDepartId: VILLES.casablanca,
    villeArriveeId: VILLES.settat,
    departPrevu: await dansJours(3),
    lieuRdv: 'Gare Casa Voyageurs',
    lieuDepose: 'Gare de Settat',
    placesTotal: 3,
    prix: 30,
    ...options,
  });
  if (reponse.status !== 201) throw new Error(JSON.stringify(reponse.body));
  return reponse.body.id;
}

export const reserver = (passager: Compte, trajetId: number, options: Record<string, unknown> = {}) =>
  api(passager).post('/reservations', { trajetId, etapeMontee: 0, etapeDescente: 2, nbPlaces: 1, ...options });

/** Rapproche le départ : impossible par l'API, mais utile pour tester le jour J. */
export const partirDans = (trajetId: number, minutes: number) =>
  ecrire(`UPDATE trajets SET depart_prevu = NOW() + INTERVAL ${minutes} MINUTE WHERE id = :trajetId`, { trajetId });
