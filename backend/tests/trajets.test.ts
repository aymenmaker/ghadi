import { describe, expect, it } from 'vitest';
import { calculerDeparts } from '../src/modules/trajets/publication.service.ts';
import { api, creerCompte, creerConducteur, dansJours, publier, VILLES } from './outils.ts';

const rechercher = async (qui: { jeton: string }, depart: number, arrivee: number, jours = 3, suite = '') => {
  const date = (await dansJours(jours)).slice(0, 10);
  const { body } = await api(qui)
    .get(`/trajets/recherche?depart=${depart}&arrivee=${arrivee}&date=${date}${suite}`)
    .expect(200);
  return body as { trajets: any[]; autresDates: { date: string; nbTrajets: number; prixMin: number }[] };
};

describe('Itinéraire', () => {
  it('passe par Berrechid entre Casablanca et Settat', async () => {
    const compte = await creerCompte('Rania', 'femme');
    const { body } = await api(compte)
      .get(`/itineraires?depart=${VILLES.casablanca}&arrivee=${VILLES.settat}`)
      .expect(200);
    expect(body.etapes.map((e: any) => e.ville.nom)).toEqual(['Casablanca', 'Berrechid', 'Settat']);
    expect(body).toMatchObject({ distanceKm: 71, dureeMin: 64, prixConseille: 30, prixMaximum: 50 });
  });
});

describe('Publication', () => {
  it('enregistre le trajet avec toutes ses étapes', async () => {
    const conducteur = await creerConducteur('Fouad');
    const id = await publier(conducteur, { villeArriveeId: VILLES.marrakech, prix: 90, villesSansArret: [VILLES.benguerir] });
    const { body } = await api(conducteur).get(`/trajets/${id}`).expect(200);
    expect(body.jeConduis).toBe(true);
    expect(body.etapes.map((e: any) => [e.ville.nom, e.arret])).toEqual([
      ['Casablanca', true],
      ['Berrechid', true],
      ['Settat', true],
      ['Benguerir', false],
      ['Marrakech', true],
    ]);
    expect(body.etapes[1].heure.slice(11, 16)).toBe('08:38');
  });

  it('refuse un prix qui dépasse le partage des frais', async () => {
    const conducteur = await creerConducteur('Jalal');
    await expect(publier(conducteur, { prix: 51 })).rejects.toThrow(/50 DH/);
  });

  it('refuse plus de places que la voiture n’en a', async () => {
    const conducteur = await creerConducteur('Driss');
    await expect(publier(conducteur, { placesTotal: 5 })).rejects.toThrow(/4 places/);
  });

  it('refuse un départ dans le passé', async () => {
    const conducteur = await creerConducteur('Khalid');
    await expect(publier(conducteur, { departPrevu: await dansJours(-1) })).rejects.toThrow(/déjà passée/);
  });

  it('refuse deux trajets en même temps', async () => {
    const conducteur = await creerConducteur('Nizar');
    await publier(conducteur); // 08:00 à 09:04
    await expect(publier(conducteur, { departPrevu: await dansJours(3, '08:30') })).rejects.toThrow(/déjà/);
    await publier(conducteur, { departPrevu: await dansJours(3, '10:00') });
  });

  it('refuse d’utiliser la voiture de quelqu’un d’autre', async () => {
    const [a, b] = [await creerConducteur('Adil'), await creerConducteur('Badr')];
    await expect(publier(a, { vehiculeId: b.vehiculeId })).rejects.toThrow(/dans ton compte/);
  });

  it('répète un trajet régulier les jours choisis', () => {
    // Le 04/01/2027 est un lundi. Lundi et mercredi, pendant 2 semaines.
    const departs = calculerDeparts({ departPrevu: '2027-01-04T07:15', repetition: { jours: [1, 3], semaines: 2 } });
    expect(departs).toEqual([
      '2027-01-04T07:15:00',
      '2027-01-06T07:15:00',
      '2027-01-11T07:15:00',
      '2027-01-13T07:15:00',
    ]);
  });

  it('annule toute une série en une fois', async () => {
    const conducteur = await creerConducteur('Younes');
    const { body } = await api(conducteur)
      .post('/trajets', {
        vehiculeId: conducteur.vehiculeId,
        villeDepartId: VILLES.casablanca,
        villeArriveeId: VILLES.settat,
        departPrevu: await dansJours(1),
        lieuRdv: 'Gare',
        lieuDepose: 'Gare',
        placesTotal: 2,
        prix: 25,
        repetition: { jours: [1, 2, 3, 4, 5, 6, 7], semaines: 1 },
      })
      .expect(201);
    expect(body.nbTrajets).toBe(7);
    const annulation = await api(conducteur).post(`/trajets/${body.id}/annuler`, { touteLaSerie: true }).expect(200);
    expect(annulation.body.nbAnnules).toBe(7);
  });
});

describe('Recherche', () => {
  it('trouve une voiture qui ne fait que passer par ma ville, au prix de ma partie du trajet', async () => {
    const conducteur = await creerConducteur('Mounir');
    const passagere = await creerCompte('Chaimae', 'femme');
    const id = await publier(conducteur, { villeArriveeId: VILLES.marrakech, prix: 90, departPrevu: await dansJours(5) });

    const { trajets } = await rechercher(passagere, VILLES.berrechid, VILLES.settat, 5);
    const trajet = trajets.find((t) => t.id === id);
    // 33 km sur 241 : 90 × 33 / 241 = 12,3 DH
    expect(trajet).toMatchObject({ kmSegment: 33, prixSegment: 12, placesLibres: 3 });
    expect(trajet.montee.heure.slice(11, 16)).toBe('08:38');

    const retour = await rechercher(passagere, VILLES.settat, VILLES.berrechid, 5);
    expect(retour.trajets.some((t) => t.id === id)).toBe(false); // mauvais sens
  });

  it('ne propose pas une ville où le conducteur ne s’arrête pas', async () => {
    const conducteur = await creerConducteur('Said');
    const passager = await creerCompte('Othmane');
    const id = await publier(conducteur, { departPrevu: await dansJours(6), villesSansArret: [VILLES.berrechid] });
    const { trajets } = await rechercher(passager, VILLES.casablanca, VILLES.berrechid, 6);
    expect(trajets.some((t) => t.id === id)).toBe(false);
  });

  it('montre les trajets entre femmes seulement aux femmes', async () => {
    const conductrice = await creerConducteur('Ghita', 'femme');
    const [femme, homme] = [await creerCompte('Loubna', 'femme'), await creerCompte('Marouane')];
    const id = await publier(conductrice, { departPrevu: await dansJours(7), femmesUniquement: true });
    const vuPar = async (qui: { jeton: string }) =>
      (await rechercher(qui, VILLES.casablanca, VILLES.settat, 7)).trajets.some((t) => t.id === id);
    expect(await vuPar(femme)).toBe(true);
    expect(await vuPar(homme)).toBe(false);
  });

  it('refuse à un homme de proposer un trajet entre femmes', async () => {
    const conducteur = await creerConducteur('Hatim');
    await expect(publier(conducteur, { femmesUniquement: true })).rejects.toThrow(/conductrice/);
  });

  it('propose d’autres dates quand il n’y a rien', async () => {
    const conducteur = await creerConducteur('Walid');
    const passager = await creerCompte('Ismail');
    await publier(conducteur, { villeDepartId: VILLES.settat, villeArriveeId: VILLES.casablanca, departPrevu: await dansJours(9) });
    const { trajets, autresDates } = await rechercher(passager, VILLES.settat, VILLES.casablanca, 8);
    expect(trajets).toEqual([]);
    expect(autresDates).toEqual([{ date: (await dansJours(9)).slice(0, 10), nbTrajets: 1, prixMin: 30 }]);
  });
});

describe('Alertes', () => {
  it('prévient l’étudiant quand une voiture passe par ses deux villes', async () => {
    const etudiante = await creerCompte('Wissal', 'femme');
    await api(etudiante).post('/alertes', { departId: VILLES.berrechid, arriveeId: VILLES.marrakech }).expect(201);
    await api(etudiante).post('/alertes', { departId: VILLES.berrechid, arriveeId: VILLES.marrakech }).expect(409);

    const conducteur = await creerConducteur('Rachid');
    await publier(conducteur, { villeArriveeId: VILLES.marrakech, prix: 90, departPrevu: await dansJours(4) });

    const { body } = await api(etudiante).get('/notifications').expect(200);
    expect(body[0]).toMatchObject({ type: 'alerte', lue: false });
    expect(body[0].corps).toContain('Berrechid vers Marrakech');

    // La page du trajet s'ouvre sur la partie attendue : Berrechid (étape 1) vers Marrakech (étape 4).
    const { body: trajet } = await api(etudiante).get(`/trajets/${body[0].trajetId}`).expect(200);
    expect(trajet.monAlerte).toEqual({ montee: 1, descente: 4 });
  });
});
