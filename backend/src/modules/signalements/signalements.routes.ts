import { z } from 'zod';
import { ecrire, lireTout } from '../../bd.ts';
import { introuvable, invalide } from '../../erreurs.ts';
import { creerGroupe } from '../../route.ts';
import { identifiant, texteObligatoire } from '../../schemas.ts';
import { prevenirPoste } from '../../temps-reel.ts';

export const routesSignalements = creerGroupe('Signalements', '/signalements');

routesSignalements.post(
  '/',
  {
    resume: "Signaler une personne à l'administrateur",
    statut: 201,
    corps: z.object({
      cibleId: identifiant,
      trajetId: identifiant.nullable().default(null),
      motif: z.enum(['conduite_dangereuse', 'comportement', 'absence', 'faux_profil', 'autre'], {
        error: 'Choisis un motif.',
      }),
      description: texteObligatoire(10, 500, 'Explique le problème en quelques mots (10 caractères au minimum).'),
    }),
  },
  async ({ corps, moi }) => {
    if (corps.cibleId === moi.id) throw invalide('Tu ne peux pas te signaler toi-même.');
    const personnes = await lireTout<{ id: number; nom: string }>(
      "SELECT id, CONCAT(prenom, ' ', nom) AS nom FROM utilisateurs WHERE id IN (:auteur, :cible)",
      { auteur: moi.id, cible: corps.cibleId },
    );
    const [auteur, cible] = [moi.id, corps.cibleId].map((id) => personnes.find((p) => p.id === id));
    if (!cible) throw introuvable("Cette personne n'existe pas.");
    const { insertId } = await ecrire(
      `INSERT INTO signalements (auteur_id, cible_id, trajet_id, motif, description)
       VALUES (:auteurId, :cibleId, :trajetId, :motif, :description)`,
      { auteurId: moi.id, ...corps },
    );
    prevenirPoste({ titre: 'Nouveau signalement', corps: `${auteur?.nom} signale ${cible.nom}.` });
    return { id: insertId };
  },
);
