import { describe, expect, it } from 'vitest';
import { lireUn } from '../src/bd.ts';
import { api, creerCompte, creerConducteur, partirDans, publier, reserver, VILLES } from './outils.ts';

/** Lit le code du billet, comme si le conducteur le scannait. */
const codeDuBillet = async (passager: { jeton: string }, reservationId: number) =>
  (await api(passager).get(`/reservations/${reservationId}`).expect(200)).body.codeBillet as string;

describe('Places par morceau de route', () => {
  it('revend le siège libéré à Berrechid', async () => {
    const conducteur = await creerConducteur('Lahcen');
    const id = await publier(conducteur, { placesTotal: 1, reservationAuto: true });
    const [a, b, c] = [await creerCompte('Asmae', 'femme'), await creerCompte('Brahim'), await creerCompte('Chadi')];

    // Une seule place : Asmae descend à Berrechid, Brahim y monte. Les deux réservations passent.
    await reserver(a, id, { etapeMontee: 0, etapeDescente: 1 }).expect(201);
    await reserver(b, id, { etapeMontee: 1, etapeDescente: 2 }).expect(201);

    // Pour le trajet entier, la voiture est pleine.
    const { body } = await reserver(c, id).expect(409);
    expect(body.erreur.code).toBe('COMPLET');
  });

  it('fait payer seulement les kilomètres parcourus', async () => {
    const conducteur = await creerConducteur('Mokhtar');
    const id = await publier(conducteur, { reservationAuto: true });
    const passager = await creerCompte('Iliass');
    const { body } = await reserver(passager, id, { etapeMontee: 0, etapeDescente: 1, nbPlaces: 2 }).expect(201);
    const reservation = (await api(passager).get(`/reservations/${body.id}`)).body;
    // 30 DH pour 71 km, donc 16 DH pour 38 km. Deux places : 32 DH.
    expect(reservation).toMatchObject({ km: 38, montant: 32, nbPlaces: 2 });
  });
});

describe('Dernière place', () => {
  it('ne la vend qu’une fois, même avec 12 demandes à la même seconde', async () => {
    const conducteur = await creerConducteur('Zakaria');
    const id = await publier(conducteur, { placesTotal: 1, reservationAuto: true });
    const passagers = await Promise.all(Array.from({ length: 12 }, (_, i) => creerCompte(`Course${i}`)));

    const reponses = await Promise.all(passagers.map((p) => reserver(p, id)));
    const statuts = reponses.map((r) => r.status);
    expect(statuts.filter((s) => s === 201)).toHaveLength(1);
    expect(statuts.filter((s) => s === 409)).toHaveLength(11);

    const total = await lireUn<{ n: number }>(
      "SELECT SUM(nb_places) AS n FROM reservations WHERE trajet_id = :id AND statut = 'confirmee'",
      { id },
    );
    expect(total!.n).toBe(1);
  });
});

describe('Actions à la même seconde', () => {
  it('ne perd pas l’annulation si le conducteur accepte au même moment', async () => {
    const conducteur = await creerConducteur('Croise');
    const id = await publier(conducteur, { placesTotal: 4 });
    for (let essai = 0; essai < 12; essai++) {
      const passager = await creerCompte('Presse');
      const { body } = await reserver(passager, id).expect(201);
      await Promise.all([
        api(conducteur).post(`/reservations/${body.id}/accepter`),
        api(passager).post(`/reservations/${body.id}/annuler`).expect(204),
      ]);
      // Quel que soit l'ordre, la personne a annulé : elle ne doit plus avoir de place.
      const fin = await lireUn<{ statut: string }>('SELECT statut FROM reservations WHERE id = :id', { id: body.id });
      expect(fin!.statut).toBe('annulee');
    }
  });

  it('refuse deux voitures réservées en même temps par la même personne', async () => {
    const conducteurs = await Promise.all(Array.from({ length: 4 }, (_, i) => creerConducteur(`Double${i}`)));
    const trajets = await Promise.all(conducteurs.map((c) => publier(c, { reservationAuto: true })));
    const passager = await creerCompte('Ubiquite');
    const reponses = await Promise.all(trajets.map((id) => reserver(passager, id)));
    expect(reponses.filter((r) => r.status === 201)).toHaveLength(1);
  });
});

describe('Règles de réservation', () => {
  it('interdit de réserver son propre trajet ou de réserver deux fois', async () => {
    const conducteur = await creerConducteur('Aziz');
    const id = await publier(conducteur);
    await reserver(conducteur, id).expect(403);

    const passager = await creerCompte('Simo');
    await reserver(passager, id).expect(201);
    const { body } = await reserver(passager, id).expect(409);
    expect(body.erreur.code).toBe('DEJA_RESERVE');
  });

  it('permet de réserver à nouveau après une annulation', async () => {
    const conducteur = await creerConducteur('Hicham');
    const id = await publier(conducteur);
    const passager = await creerCompte('Yahya');
    const premiere = await reserver(passager, id).expect(201);
    await api(passager).post(`/reservations/${premiere.body.id}/annuler`).expect(204);
    await reserver(passager, id).expect(201);
  });

  it('interdit d’être dans deux voitures en même temps', async () => {
    const [c1, c2] = [await creerConducteur('Jamal'), await creerConducteur('Kamal')];
    const [t1, t2] = [await publier(c1, { reservationAuto: true }), await publier(c2, { reservationAuto: true })];
    const passager = await creerCompte('Nassim');
    await reserver(passager, t1).expect(201);
    const { body } = await reserver(passager, t2).expect(409);
    expect(body.erreur.code).toBe('DEJA_OCCUPE');
  });

  it('interdit à un homme de réserver un trajet entre femmes', async () => {
    const conductrice = await creerConducteur('Siham', 'femme');
    const id = await publier(conductrice, { femmesUniquement: true });
    await reserver(await creerCompte('Taha'), id).expect(403);
    await reserver(await creerCompte('Dounia', 'femme'), id).expect(201);
  });

  it('cache le téléphone, la plaque et le billet avant la confirmation', async () => {
    const conducteur = await creerConducteur('Larbi');
    const id = await publier(conducteur);
    const passager = await creerCompte('Mouad');
    const { body } = await reserver(passager, id).expect(201);

    expect((await api(passager).get(`/trajets/${id}`)).body.contact).toBeNull();
    expect(await codeDuBillet(passager, body.id)).toBeNull();

    await api(conducteur).post(`/reservations/${body.id}/accepter`).expect(200);
    expect((await api(passager).get(`/trajets/${id}`)).body.contact.telephone).toMatch(/^06/);
    expect(await codeDuBillet(passager, body.id)).toMatch(/^[A-Z0-9]{6}$/);
  });

  it('ne laisse que le conducteur répondre aux demandes', async () => {
    const conducteur = await creerConducteur('Abdou');
    const id = await publier(conducteur);
    const passager = await creerCompte('Marwan');
    const { body } = await reserver(passager, id).expect(201);
    await api(passager).post(`/reservations/${body.id}/accepter`).expect(403);
    await api(await creerCompte('Curieux')).get(`/reservations/${body.id}`).expect(404);
    await api(conducteur).post(`/reservations/${body.id}/refuser`).expect(200);
    await api(conducteur).post(`/reservations/${body.id}/accepter`).expect(409);
  });
});

describe('Un voyage complet', () => {
  it('de la demande jusqu’à l’avis', async () => {
    const conducteur = await creerConducteur('Yassir');
    const id = await publier(conducteur);
    const [salma, absent] = [await creerCompte('Salwa', 'femme'), await creerCompte('Absent')];

    // 1. Deux demandes, le conducteur accepte.
    const [r1, r2] = [await reserver(salma, id).expect(201), await reserver(absent, id).expect(201)];
    expect(r1.body.statut).toBe('en_attente');
    await api(conducteur).post(`/reservations/${r1.body.id}/accepter`).expect(200);
    await api(conducteur).post(`/reservations/${r2.body.id}/accepter`).expect(200);

    // 2. Trop tôt pour scanner ou démarrer : le départ est dans 3 jours.
    const code = await codeDuBillet(salma, r1.body.id);
    await api(conducteur).post(`/trajets/${id}/embarquer`, { code }).expect(409);
    await api(conducteur).post(`/trajets/${id}/demarrer`).expect(409);

    // 3. Le jour J, on scanne le billet.
    await partirDans(id, 20);
    await api(conducteur).post(`/trajets/${id}/embarquer`, { code: 'ZZZZZZ' }).expect(404);
    const scan = await api(conducteur).post(`/trajets/${id}/embarquer`, { code: code.toLowerCase() }).expect(200);
    expect(scan.body).toMatchObject({ nom: 'Salwa T.', descente: 'Settat', montant: 30 });
    const encore = await api(conducteur).post(`/trajets/${id}/embarquer`, { code }).expect(409);
    expect(encore.body.erreur.code).toBe('DEJA_SCANNE');

    // 4. Démarrer, puis terminer.
    await api(conducteur).post(`/trajets/${id}/demarrer`).expect(204);
    await api(salma).post(`/reservations/${r1.body.id}/annuler`).expect(409);
    await api(conducteur).post(`/trajets/${id}/terminer`).expect(204);
    expect((await api(salma).get(`/reservations/${r1.body.id}`)).body.statut).toBe('terminee');
    expect((await api(absent).get(`/reservations/${r2.body.id}`)).body.statut).toBe('absente');

    // 5. Seule la passagère qui a voyagé peut donner un avis, une seule fois.
    const avis = { trajetId: id, destinataireId: conducteur.id, note: 4, commentaire: 'Très ponctuel' };
    await api(absent).post('/avis', avis).expect(403);
    await api(salma).post('/avis', avis).expect(201);
    await api(salma).post('/avis', avis).expect(409);

    // 6. Le trigger MySQL a recalculé la note du conducteur.
    const profil = (await api(salma).get(`/utilisateurs/${conducteur.id}`)).body;
    expect(profil).toMatchObject({ nom: 'Yassir T.', noteMoyenne: 4, nbAvis: 1, trajetsConducteur: 1 });

    // 7. L'impact compte les 71 km partagés.
    const impact = (await api(salma).get('/profil/impact')).body;
    expect(impact).toMatchObject({ kmPartages: 71, co2Kg: 9, trajetsPassager: 1, depense: 30 });
    expect(impact.mois).toHaveLength(6);
    expect(impact.mois.at(-1).km).toBe(71);
  });

  it('prévient tous les passagers quand le conducteur annule', async () => {
    const conducteur = await creerConducteur('Mustapha');
    const id = await publier(conducteur, { reservationAuto: true });
    const passager = await creerCompte('Anouar');
    const { body } = await reserver(passager, id).expect(201);
    await api(conducteur).post(`/trajets/${id}/annuler`).expect(200);
    expect((await api(passager).get(`/reservations/${body.id}`)).body.statut).toBe('annulee');
    expect((await api(passager).get('/notifications')).body[0].type).toBe('annulation');
  });

  it('ne laisse pas supprimer une voiture utilisée', async () => {
    const conducteur = await creerConducteur('Fathi');
    const id = await publier(conducteur, { villeArriveeId: VILLES.berrechid, prix: 15 });
    await api(conducteur).delete(`/vehicules/${conducteur.vehiculeId}`).expect(409);
    await api(conducteur).post(`/trajets/${id}/annuler`).expect(200);
    await api(conducteur).delete(`/vehicules/${conducteur.vehiculeId}`).expect(204);
  });
});
