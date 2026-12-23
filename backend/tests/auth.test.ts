import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { lireUn } from '../src/bd.ts';
import { api, app, creerCompte, MOT_DE_PASSE } from './outils.ts';

describe('Inscription', () => {
  it('crée un compte, sans jamais renvoyer ni stocker le mot de passe', async () => {
    const compte = await creerCompte('Lina', 'femme');
    const { body } = await api(compte).get('/auth/moi').expect(200);
    expect(body).toMatchObject({ prenom: 'Lina', genre: 'femme', role: 'etudiant', noteMoyenne: 0 });
    expect(JSON.stringify(body)).not.toContain('hash');

    const ligne = await lireUn<{ mot_de_passe_hash: string }>(
      'SELECT mot_de_passe_hash FROM utilisateurs WHERE id = :id',
      { id: compte.id },
    );
    expect(ligne!.mot_de_passe_hash).toMatch(/^\$2[aby]\$10\$/);
  });

  it('indique l’erreur de chaque champ', async () => {
    const { body } = await request(app)
      .post('/api/auth/inscription')
      .send({ prenom: 'A', nom: 'Test', email: 'pas-un-email', telephone: '123', genre: 'femme', etablissementId: 1, motDePasse: 'court' })
      .expect(400);
    expect(Object.keys(body.erreur.champs).sort()).toEqual(['email', 'motDePasse', 'prenom', 'telephone']);
  });

  it('refuse un e-mail déjà utilisé, même écrit en majuscules', async () => {
    const compte = await creerCompte('Nabil');
    const { body } = await request(app)
      .post('/api/auth/inscription')
      .send({ prenom: 'Autre', nom: 'Test', email: compte.email.toUpperCase(), telephone: '0611223344', genre: 'homme', etablissementId: 1, motDePasse: MOT_DE_PASSE })
      .expect(409);
    expect(body.erreur.code).toBe('EMAIL_PRIS');
  });

  it('accepte plusieurs écritures du même numéro et garde une seule forme', async () => {
    const { body } = await request(app)
      .post('/api/auth/inscription')
      .send({ prenom: 'Rim', nom: 'Test', email: `rim${Date.now()}@ghadi.test`, telephone: '+212 6 99-88 77.66', genre: 'femme', etablissementId: 1, motDePasse: MOT_DE_PASSE })
      .expect(201);
    expect(body.utilisateur.telephone).toBe('0699887766');
  });
});

describe('Connexion', () => {
  it('donne le même message pour un e-mail inconnu et un mauvais mot de passe', async () => {
    const compte = await creerCompte('Samir');
    const mauvais = await request(app).post('/api/auth/connexion').send({ email: compte.email, motDePasse: 'faux1234' }).expect(401);
    const inconnu = await request(app).post('/api/auth/connexion').send({ email: 'personne@ghadi.test', motDePasse: 'faux1234' }).expect(401);
    expect(mauvais.body).toEqual(inconnu.body);
  });

  it('refuse un jeton absent ou modifié', async () => {
    const compte = await creerCompte('Tarik');
    await request(app).get('/api/auth/moi').expect(401);
    await api({ jeton: `${compte.jeton}x` }).get('/auth/moi').expect(401);
  });

  it('résiste à une injection SQL', async () => {
    await request(app)
      .post('/api/auth/connexion')
      .send({ email: "a@a.ma' OR '1'='1", motDePasse: "' OR '1'='1" })
      .expect(400);
  });
});

describe('Session', () => {
  it('remplace le jeton de rafraîchissement à chaque utilisation', async () => {
    const compte = await creerCompte('Wiam', 'femme');
    const envoyer = (jetonRafraichissement: string) =>
      request(app).post('/api/auth/rafraichir').send({ jetonRafraichissement });

    const { body } = await envoyer(compte.jetonRafraichissement).expect(200);
    await api({ jeton: body.jetonAcces }).get('/auth/moi').expect(200);
    await envoyer(compte.jetonRafraichissement).expect(401); // l'ancien ne marche plus
    await envoyer(body.jetonRafraichissement).expect(200);
  });

  it('ferme la session à la déconnexion', async () => {
    const { jetonRafraichissement } = await creerCompte('Hind', 'femme');
    await request(app).post('/api/auth/deconnexion').send({ jetonRafraichissement }).expect(204);
    await request(app).post('/api/auth/rafraichir').send({ jetonRafraichissement }).expect(401);
  });

  it('change le mot de passe et déconnecte les autres appareils', async () => {
    const compte = await creerCompte('Amine');
    await api(compte).patch('/auth/mot-de-passe', { ancien: 'mauvais1', nouveau: 'Nouveau123' }).expect(400);
    await api(compte).patch('/auth/mot-de-passe', { ancien: MOT_DE_PASSE, nouveau: 'Nouveau123' }).expect(200);
    await request(app).post('/api/auth/rafraichir').send({ jetonRafraichissement: compte.jetonRafraichissement }).expect(401);
    await request(app).post('/api/auth/connexion').send({ email: compte.email, motDePasse: 'Nouveau123' }).expect(200);
  });
});
