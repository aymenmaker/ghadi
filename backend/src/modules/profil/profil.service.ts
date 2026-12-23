import { randomBytes } from 'node:crypto';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { z } from 'zod';
import { ecrire, lireTout, lireUn } from '../../bd.ts';
import { DOSSIER_BACKEND } from '../../config.ts';
import { iso } from '../../dates.ts';
import { ErreurApi, introuvable, invalide } from '../../erreurs.ts';
import { REGLES } from '../../regles.ts';
import { lireMonProfil } from '../auth/auth.service.ts';
import { nomPublic, SELECT_UTILISATEUR, type LigneUtilisateur } from './profil.format.ts';
import type { schemaProfil } from './profil.schemas.ts';

export async function modifierProfil(id: number, donnees: z.infer<typeof schemaProfil>) {
  const autre = await lireUn('SELECT id FROM utilisateurs WHERE telephone = :telephone AND id <> :id', {
    telephone: donnees.telephone,
    id,
  });
  if (autre) {
    throw new ErreurApi(409, 'TELEPHONE_PRIS', 'Ce numéro est déjà utilisé.', {
      telephone: 'Ce numéro est déjà utilisé.',
    });
  }
  await ecrire(
    `UPDATE utilisateurs
     SET prenom = :prenom, nom = :nom, telephone = :telephone, bio = :bio, etablissement_id = :etablissementId
     WHERE id = :id`,
    { id, ...donnees },
  );
  return lireMonProfil(id);
}

// ----- Photo -----------------------------------------------------------------

export const DOSSIER_PHOTOS = path.join(DOSSIER_BACKEND, 'uploads', 'profils');

/** Les premiers octets d'un fichier disent son vrai type, même si son nom ment. */
function trouverExtension(image: Buffer): 'jpg' | 'png' | 'webp' | null {
  if (image.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'jpg';
  if (image.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) return 'png';
  if (image.toString('latin1', 0, 4) === 'RIFF' && image.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  return null;
}

export async function changerPhoto(id: number, imageBase64: string) {
  const image = Buffer.from(imageBase64.replace(/^data:image\/\w+;base64,/, ''), 'base64');
  const extension = trouverExtension(image);
  if (!extension) throw invalide('Choisis une image JPEG, PNG ou WebP.');

  await supprimerAnciennePhoto(id);
  await mkdir(DOSSIER_PHOTOS, { recursive: true });
  const nom = `${id}-${randomBytes(6).toString('hex')}.${extension}`;
  await writeFile(path.join(DOSSIER_PHOTOS, nom), image);
  await ecrire('UPDATE utilisateurs SET photo_url = :url WHERE id = :id', { id, url: `/uploads/profils/${nom}` });
  return lireMonProfil(id);
}

export async function supprimerPhoto(id: number) {
  await supprimerAnciennePhoto(id);
  await ecrire('UPDATE utilisateurs SET photo_url = NULL WHERE id = :id', { id });
  return lireMonProfil(id);
}

async function supprimerAnciennePhoto(id: number) {
  const ligne = await lireUn<{ photo_url: string | null }>('SELECT photo_url FROM utilisateurs WHERE id = :id', { id });
  if (ligne?.photo_url) await rm(path.join(DOSSIER_PHOTOS, path.basename(ligne.photo_url)), { force: true });
}

// ----- Impact ----------------------------------------------------------------

export async function calculerImpact(id: number) {
  const [passager, conducteur, mois] = await Promise.all([
    lireUn<{ trajets: number; km: number | null; montant: number | null }>(
      `SELECT COUNT(*) AS trajets, SUM(km_passagers) AS km, SUM(montant) AS montant
       FROM vue_km_partages WHERE passager_id = :id`,
      { id },
    ),
    lireUn<{ trajets: number; km: number | null; montant: number | null; personnes: number | null }>(
      `SELECT COUNT(DISTINCT trajet_id) AS trajets, SUM(km_passagers) AS km,
              SUM(montant) AS montant, SUM(nb_places) AS personnes
       FROM vue_km_partages WHERE conducteur_id = :id`,
      { id },
    ),
    // Une CTE récursive fabrique les 6 derniers mois, pour garder aussi ceux qui sont à zéro.
    lireTout<{ mois: string; km: number }>(
      `WITH RECURSIVE derniers_mois (debut) AS (
         SELECT CAST(DATE_FORMAT(CURDATE() - INTERVAL 5 MONTH, '%Y-%m-01') AS DATE)
         UNION ALL
         SELECT debut + INTERVAL 1 MONTH FROM derniers_mois WHERE debut + INTERVAL 1 MONTH <= CURDATE()
       )
       SELECT DATE_FORMAT(m.debut, '%Y-%m') AS mois, COALESCE(SUM(k.km_passagers), 0) AS km
       FROM derniers_mois m
       LEFT JOIN vue_km_partages k
         ON  k.depart_prevu >= m.debut
         AND k.depart_prevu < m.debut + INTERVAL 1 MONTH
         AND (k.passager_id = :id OR k.conducteur_id = :id)
       GROUP BY m.debut
       ORDER BY m.debut`,
      { id },
    ),
  ]);

  const kmPartages = (passager!.km ?? 0) + (conducteur!.km ?? 0);
  return {
    kmPartages,
    co2Kg: Math.round(kmPartages * REGLES.co2KgParKm),
    trajetsPassager: passager!.trajets,
    trajetsConducteur: conducteur!.trajets,
    personnesTransportees: conducteur!.personnes ?? 0,
    depense: passager!.montant ?? 0,
    recu: conducteur!.montant ?? 0,
    mois,
  };
}

// ----- Profil public ---------------------------------------------------------

export async function lireProfilPublic(id: number) {
  const [ligne, avis, activite] = await Promise.all([
    lireUn<LigneUtilisateur>(`${SELECT_UTILISATEUR} WHERE u.id = :id`, { id }),
    lireTout<{
      id: number;
      note: number;
      commentaire: string | null;
      cree_le: string;
      prenom: string;
      nom: string;
      photo_url: string | null;
    }>(
      `SELECT a.id, a.note, a.commentaire, a.cree_le, u.prenom, u.nom, u.photo_url
       FROM avis a JOIN utilisateurs u ON u.id = a.auteur_id
       WHERE a.destinataire_id = :id
       ORDER BY a.id DESC LIMIT 30`,
      { id },
    ),
    lireUn<{ conducteur: number; passager: number }>(
      `SELECT
         (SELECT COUNT(*) FROM trajets      WHERE conducteur_id = :id AND statut = 'termine')  AS conducteur,
         (SELECT COUNT(*) FROM reservations WHERE passager_id   = :id AND statut = 'terminee') AS passager`,
      { id },
    ),
  ]);
  if (!ligne) throw introuvable("Ce profil n'existe plus.");

  return {
    id: ligne.id,
    prenom: ligne.prenom,
    nom: nomPublic(ligne.prenom, ligne.nom),
    photoUrl: ligne.photo_url,
    etablissement: ligne.etablissement_nom,
    bio: ligne.bio,
    noteMoyenne: ligne.note_moyenne,
    nbAvis: ligne.nb_avis,
    membreDepuis: iso(ligne.cree_le),
    trajetsConducteur: activite!.conducteur,
    trajetsPassager: activite!.passager,
    avis: avis.map((a) => ({
      id: a.id,
      note: a.note,
      commentaire: a.commentaire,
      creeLe: iso(a.cree_le),
      auteur: { nom: nomPublic(a.prenom, a.nom), photoUrl: a.photo_url },
    })),
  };
}
