import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { lireUn } from '../src/bd.ts';
import {
  api,
  app,
  creerAdmin,
  creerCompte,
  creerConducteur,
  dansJours,
  MOT_DE_PASSE,
  partirDans,
  publier,
  reserver,
  VILLES,
  type Compte,
} from './outils.ts';

let admin: Compte;

beforeAll(async () => {
  admin = await creerAdmin();
});

describe('Administration', () => {
  it('est interdite aux étudiants', async () => {
    const etudiant = await creerCompte('Simple');
    for (const chemin of ['/admin/poste', '/admin/trajets', '/admin/utilisateurs', '/admin/signalements']) {
      await api(etudiant).get(chemin).expect(403);
    }
    await api(etudiant).post('/admin/trajets/1/annuler').expect(403);
  });

  it('bloque un compte signalé et ferme sa session', async () => {
    const [auteur, cible] = [await creerCompte('Temoin'), await creerCompte('Probleme')];
    await api(auteur)
      .post('/signalements', { cibleId: cible.id, motif: 'comportement', description: 'Il a été très impoli pendant le trajet.' })
      .expect(201);

    const { body: signalements } = await api(admin).get('/admin/signalements').expect(200);
    const signalement = signalements.find((s: any) => s.cible.id === cible.id);
    expect(signalement.auteur.nom).toBe('Temoin Test');

    await api(admin).patch(`/admin/utilisateurs/${cible.id}/blocage`, { bloque: true }).expect(200);
    await api(admin).patch(`/admin/signalements/${signalement.id}`, { statut: 'traite' }).expect(200);
    await api(admin).patch(`/admin/signalements/${signalement.id}`, { statut: 'traite' }).expect(409);

    await request(app).post('/api/auth/rafraichir').send({ jetonRafraichissement: cible.jetonRafraichissement }).expect(401);
    await request(app).post('/api/auth/connexion').send({ email: cible.email, motDePasse: MOT_DE_PASSE }).expect(403);
  });

  it('annule les voyages d’une personne bloquée et prévient les autres', async () => {
    const [bloque, autre] = [await creerConducteur('Banni'), await creerConducteur('Sage')];
    const passager = await creerCompte('Tranquille');
    // Banni conduit un trajet avec un passager, et il a aussi une place dans la voiture de Sage.
    const sonTrajet = await publier(bloque, { reservationAuto: true });
    const { body: place } = await reserver(passager, sonTrajet).expect(201);
    const lendemain = await publier(autre, { reservationAuto: true, departPrevu: await dansJours(4) });
    const { body: saPlace } = await reserver(bloque, lendemain).expect(201);

    await api(admin).patch(`/admin/utilisateurs/${bloque.id}/blocage`, { bloque: true }).expect(200);

    const statut = async (id: number) =>
      (await lireUn<{ statut: string }>('SELECT statut FROM reservations WHERE id = :id', { id }))!.statut;
    expect(await statut(place.id)).toBe('annulee');
    expect(await statut(saPlace.id)).toBe('annulee');
    const { body: notifications } = await api(passager).get('/notifications').expect(200);
    expect(notifications[0].titre).toBe('Trajet annulé par le conducteur');
  });

  it('cherche un étudiant par son nom', async () => {
    await creerCompte('Zoubida', 'femme');
    const { body } = await api(admin).get('/admin/utilisateurs?recherche=zoubi').expect(200);
    expect(body).toHaveLength(1);
    expect(body[0].nom).toBe('Zoubida Test');
    expect((await api(admin).get('/admin/utilisateurs?recherche=%25')).body).toHaveLength(0); // % n'est pas un joker
  });
});

describe('Le poste de contrôle', () => {
  it('suit une voiture du départ à l’arrivée', async () => {
    const conducteur = await creerConducteur('Routier');
    const id = await publier(conducteur, { reservationAuto: true });
    await reserver(await creerCompte('Assis'), id, { nbPlaces: 2 }).expect(201);
    await partirDans(id, 10);
    const poste = async () => (await api(admin).get('/admin/poste').expect(200)).body;
    const passages = (trafic: any[], a: number, b: number) => trafic.find((t) => t.a === a && t.b === b)?.nb ?? 0;
    // MySQL garde l'heure à la seconde près : on attend la suivante pour connaître l'ordre du journal.
    const secondeSuivante = () => new Promise((suite) => setTimeout(suite, 1_050));

    const avant = await poste();
    expect(avant.parJour).toHaveLength(14);
    expect(avant.enRoute.some((t: any) => t.id === id)).toBe(false);
    expect(avant.prochains.find((t: any) => t.id === id)).toMatchObject({ placesPrises: 2, placesTotal: 3 });

    await secondeSuivante();
    await api(conducteur).post(`/trajets/${id}/demarrer`).expect(204);
    const pendant = await poste();
    const voiture = pendant.enRoute.find((t: any) => t.id === id);
    // Casablanca, Berrechid, Settat : la route entière, pour dessiner la voiture sur la carte.
    expect(voiture.etapes.map((e: any) => e.villeId)).toEqual([VILLES.casablanca, VILLES.berrechid, VILLES.settat]);
    expect(voiture.conducteur.nom).toBe('Routier Test');
    expect(passages(pendant.trafic, VILLES.casablanca, VILLES.berrechid)).toBeGreaterThan(0);
    expect(pendant.journal[0]).toMatchObject({ genre: 'depart', trajetId: id, detail: 'Casablanca vers Settat' });

    await secondeSuivante();
    await api(conducteur).post(`/trajets/${id}/terminer`).expect(204);
    const apres = await poste();
    expect(apres.enRoute.some((t: any) => t.id === id)).toBe(false);
    expect(apres.journal[0]).toMatchObject({ genre: 'arrivee', trajetId: id });
  });

  it('compte un trajet régulier une seule fois dans le journal', async () => {
    const conducteur = await creerConducteur('Regulier');
    await publier(conducteur, { repetition: { jours: [1, 3, 5], semaines: 2 } });
    const { body } = await api(admin).get('/admin/poste').expect(200);
    const siens = body.journal.filter((e: any) => e.genre === 'publication' && e.personne.id === conducteur.id);
    expect(siens).toHaveLength(1);
    expect(siens[0].nb).toBeGreaterThanOrEqual(6);
  });

  it('range les trajets par période et cherche une ville ou un conducteur', async () => {
    const conducteur = await creerConducteur('Introuvable');
    const id = await publier(conducteur);
    const chercher = async (periode: string, recherche: string) =>
      (await api(admin).get(`/admin/trajets?periode=${periode}&recherche=${encodeURIComponent(recherche)}`).expect(200)).body;

    expect((await chercher('a_venir', 'introuvable')).map((t: any) => t.id)).toEqual([id]);
    expect((await chercher('a_venir', 'Settat')).map((t: any) => t.id)).toContain(id);
    expect(await chercher('passes', 'introuvable')).toEqual([]);
    expect(await chercher('aujourdhui', 'introuvable')).toEqual([]);
    await api(admin).get('/admin/trajets?periode=demain').expect(400);
  });

  it('annule un trajet : le conducteur et les passagers sont prévenus', async () => {
    const conducteur = await creerConducteur('Dangereux');
    const passager = await creerCompte('Prudent');
    const id = await publier(conducteur, { reservationAuto: true, departPrevu: await dansJours(5) });
    await reserver(passager, id).expect(201);

    await api(admin).post(`/admin/trajets/${id}/annuler`).expect(200);
    for (const personne of [conducteur, passager]) {
      const { body } = await api(personne).get('/notifications').expect(200);
      expect(body[0].titre).toBe("Trajet annulé par l'administrateur");
    }
    expect((await api(passager).get(`/trajets/${id}`)).body.statut).toBe('annule');
    await api(admin).post(`/admin/trajets/${id}/annuler`).expect(409);
    await api(admin).post('/admin/trajets/999999/annuler').expect(404);
  });

  it('donne le téléphone du conducteur à l’administrateur, pas à un inconnu', async () => {
    const id = await publier(await creerConducteur('Joignable'));
    expect((await api(admin).get(`/trajets/${id}`)).body.contact.telephone).toMatch(/^06/);
    expect((await api(await creerCompte('Curieux')).get(`/trajets/${id}`)).body.contact).toBeNull();
  });
});
