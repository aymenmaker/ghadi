import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { io, type Socket } from 'socket.io-client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { estMembre, lirePrenom } from '../src/modules/messages/messages.service.ts';
import { demarrerTempsReel } from '../src/temps-reel.ts';
import { api, app, creerAdmin, creerCompte, creerConducteur, publier, reserver } from './outils.ts';

let serveur: Server;
let adresse: string;
const clients: Socket[] = [];

beforeAll(async () => {
  serveur = createServer(app);
  demarrerTempsReel(serveur, { estMembre, lirePrenom });
  await new Promise<void>((pret) => serveur.listen(0, pret));
  adresse = `http://localhost:${(serveur.address() as AddressInfo).port}`;
});

afterAll(() => {
  clients.forEach((client) => client.close());
  serveur.close();
});

/** Connecte un « téléphone » au temps réel. */
function connecter(jeton: string): Promise<Socket> {
  const client = io(adresse, { auth: { jeton }, transports: ['websocket'], reconnection: false });
  clients.push(client);
  return new Promise((reussi, echec) => {
    client.once('connect', () => reussi(client));
    client.once('connect_error', echec);
  });
}
const attendre = <T>(client: Socket, evenement: string) =>
  new Promise<T>((recu) => client.once(evenement, recu));

describe('Discussion', () => {
  it('est réservée au conducteur et à ses passagers', async () => {
    const conducteur = await creerConducteur('Issam');
    const id = await publier(conducteur);
    const [passager, inconnu] = [await creerCompte('Ossama'), await creerCompte('Inconnu')];

    await api(passager).post(`/discussions/${id}/messages`, { contenu: 'Salam' }).expect(403);
    await reserver(passager, id).expect(201);
    await api(passager).post(`/discussions/${id}/messages`, { contenu: 'Salam' }).expect(201);
    await api(inconnu).get(`/discussions/${id}/messages`).expect(403);
  });

  it('compte les messages non lus', async () => {
    const conducteur = await creerConducteur('Redouane');
    const id = await publier(conducteur);
    const passager = await creerCompte('Sofia', 'femme');
    await reserver(passager, id).expect(201);
    await api(passager).post(`/discussions/${id}/messages`, { contenu: 'Un' }).expect(201);
    await api(passager).post(`/discussions/${id}/messages`, { contenu: 'Deux' }).expect(201);

    const compteur = async () => (await api(conducteur).get('/notifications/compteurs')).body.messages;
    expect(await compteur()).toBe(2);
    expect((await api(conducteur).get('/discussions')).body[0]).toMatchObject({
      trajetId: id,
      nonLus: 2,
      nbMembres: 2,
      dernierMessage: { contenu: 'Deux', prenom: 'Sofia', deMoi: false },
    });
    await api(conducteur).post(`/discussions/${id}/lu`).expect(204);
    expect(await compteur()).toBe(0);
  });
});

describe('Temps réel', () => {
  it('refuse une connexion sans jeton valable', async () => {
    await expect(connecter('faux')).rejects.toThrow('NON_CONNECTE');
  });

  it('envoie la demande de réservation et les messages au conducteur, sans recharger', async () => {
    const conducteur = await creerConducteur('Nordine');
    const id = await publier(conducteur);
    const passagere = await creerCompte('Ikram', 'femme');
    const [telConducteur, telPassagere] = [await connecter(conducteur.jeton), await connecter(passagere.jeton)];

    const notification = attendre<{ type: string }>(telConducteur, 'notification');
    await reserver(passagere, id).expect(201);
    expect((await notification).type).toBe('demande');

    // Les deux ouvrent la discussion ; Ikram écrit.
    expect(await telConducteur.emitWithAck('discussion:rejoindre', id)).toBe(true);
    expect(await telPassagere.emitWithAck('discussion:rejoindre', id)).toBe(true);
    const ecriture = attendre<{ prenom: string }>(telConducteur, 'ecriture');
    telPassagere.emit('ecriture', id);
    expect((await ecriture).prenom).toBe('Ikram');

    const message = attendre<{ contenu: string }>(telConducteur, 'message');
    await api(passagere).post(`/discussions/${id}/messages`, { contenu: 'Je suis arrivée' }).expect(201);
    expect((await message).contenu).toBe('Je suis arrivée');
  });

  it('prévient le poste de contrôle, et lui seul', async () => {
    const [admin, etudiant] = [await creerAdmin(), await creerCompte('Curieuse', 'femme')];
    const [telAdmin, telEtudiant] = [await connecter(admin.jeton), await connecter(etudiant.jeton)];
    const recusParEtudiant: unknown[] = [];
    telEtudiant.on('poste', (annonce) => recusParEtudiant.push(annonce));

    const annonce = attendre<{ titre: string; corps: string }>(telAdmin, 'poste');
    const cible = (await creerCompte('Suspect')).id;
    // L'inscription de Suspect prévient déjà le poste, sans annonce à afficher.
    expect(await annonce).toBeNull();

    const alerte = attendre<{ titre: string; corps: string }>(telAdmin, 'poste');
    await api(etudiant).post('/signalements', { cibleId: cible, motif: 'autre', description: 'Il demande de l’argent en plus.' }).expect(201);
    expect(await alerte).toEqual({ titre: 'Nouveau signalement', corps: 'Curieuse Test signale Suspect Test.' });
    expect(recusParEtudiant).toEqual([]);
  });

  it('ne laisse pas un inconnu écouter une discussion', async () => {
    const conducteur = await creerConducteur('Mounim');
    const id = await publier(conducteur);
    const espion = await connecter((await creerCompte('Espion')).jeton);
    expect(await espion.emitWithAck('discussion:rejoindre', id)).toBe(false);
  });
});
