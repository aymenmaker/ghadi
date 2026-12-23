import { describe, expect, it } from 'vitest';
import { optionsMysql } from '../src/acces-mysql.ts';
import { ecrire, lireTout, lireUn, pool } from '../src/bd.ts';
import { api, creerCompte, creerConducteur, partirDans, publier, reserver } from './outils.ts';

describe('Connexion à MySQL', () => {
  it('accepte la clé publique de MySQL seulement si la base est sur cet ordinateur', () => {
    const acces = { port: 3306, user: 'root', password: 'secret' };
    expect(optionsMysql({ ...acces, host: '127.0.0.1' }).allowPublicKeyRetrieval).toBe(true);
    expect(optionsMysql({ ...acces, host: 'bd.exemple.ma' }).allowPublicKeyRetrieval).toBe(false);
  });
});

/** La base se protège toute seule, même si le code de l'API a un bug. */
describe('Protections de MySQL', () => {
  it('le trigger refuse qu’un conducteur réserve son propre trajet', async () => {
    const conducteur = await creerConducteur('Trigger');
    const id = await publier(conducteur);
    await expect(
      ecrire(
        `INSERT INTO reservations (trajet_id, passager_id, etape_montee, etape_descente, montant, code_billet)
         VALUES (:id, :passager, 0, 2, 30, 'TEST01')`,
        { id, passager: conducteur.id },
      ),
    ).rejects.toThrow('Un conducteur ne peut pas réserver son propre trajet');
  });

  it('la clé étrangère composée refuse une étape qui n’est pas sur ce trajet', async () => {
    const id = await publier(await creerConducteur('Cle'));
    const passager = await creerCompte('Perdu');
    await expect(
      ecrire(
        `INSERT INTO reservations (trajet_id, passager_id, etape_montee, etape_descente, montant, code_billet)
         VALUES (:id, :passager, 0, 9, 30, 'TEST02')`,
        { id, passager: passager.id },
      ),
    ).rejects.toThrow(/foreign key/i);
  });

  it('le journal garde chaque changement de statut', async () => {
    const conducteur = await creerConducteur('Journal');
    const id = await publier(conducteur);
    await partirDans(id, 10);
    await api(conducteur).post(`/trajets/${id}/demarrer`).expect(204);
    await api(conducteur).post(`/trajets/${id}/terminer`).expect(204);
    const lignes = await lireTout('SELECT ancien_statut AS avant, nouveau_statut AS apres FROM journal_statuts WHERE trajet_id = :id ORDER BY id', { id });
    expect(lignes).toEqual([
      { avant: 'planifie', apres: 'en_cours' },
      { avant: 'en_cours', apres: 'termine' },
    ]);
  });
});

describe('Procédure sp_cloturer_trajets_passes', () => {
  it('ferme les trajets oubliés par leur conducteur', async () => {
    const statuts = async (trajetId: number) =>
      lireUn(
        `SELECT t.statut AS trajet, r.statut AS reservation
         FROM trajets t JOIN reservations r ON r.trajet_id = t.id WHERE t.id = :trajetId`,
        { trajetId },
      );
    const [c1, c2] = [await creerConducteur('Oubli'), await creerConducteur('Fantome')];
    const [enCours, jamaisParti] = [
      await publier(c1, { reservationAuto: true }),
      await publier(c2, { reservationAuto: true }),
    ];
    await reserver(await creerCompte('Pa'), enCours).expect(201);
    await reserver(await creerCompte('Pb'), jamaisParti).expect(201);
    await partirDans(enCours, 5);
    await api(c1).post(`/trajets/${enCours}/demarrer`).expect(204);
    await partirDans(enCours, -600);
    await partirDans(jamaisParti, -600);

    await pool.query('CALL sp_cloturer_trajets_passes()');
    expect(await statuts(enCours)).toEqual({ trajet: 'termine', reservation: 'absente' });
    expect(await statuts(jamaisParti)).toEqual({ trajet: 'annule', reservation: 'annulee' });
  });
});
