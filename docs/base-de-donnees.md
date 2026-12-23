# La base de données

MySQL 8, dans quatre fichiers à exécuter dans l'ordre avec MySQL Workbench :

| Fichier | Contenu |
| --- | --- |
| `01_schema.sql` | la base, les 16 tables, les clés, les contraintes et les index |
| `02_programmes.sql` | 2 fonctions, 4 triggers, 1 procédure, 2 événements, 3 vues |
| `03_reseau_routier.sql` | 41 villes, 52 routes, 44 établissements |
| `04_donnees_demo.sql` | des personnes, des trajets et des réservations inventés |

## Le modèle conceptuel

![Modèle conceptuel](schemas/modele-conceptuel.png)

## Le modèle physique

![Les 16 tables et leurs clés](schemas/base-de-donnees.png)

Les traits bleus partent de `utilisateurs`, les noirs de `trajets`, les ocres de `villes`. La « patte » du trait est du côté « plusieurs ».

## Les tables

| Table | Rôle |
| --- | --- |
| `villes`, `troncons` | le réseau routier : les sommets et les arêtes du graphe |
| `etablissements` | les écoles et les universités |
| `utilisateurs` | les comptes, avec leur note moyenne |
| `sessions` | les téléphones connectés |
| `vehicules` | les voitures des conducteurs |
| `trajets` | un départ, à une date, avec un prix et des places |
| `trajet_etapes` | les villes traversées, dans l'ordre, avec les kilomètres depuis le départ |
| `reservations` | un passager, de son étape de montée à son étape de descente |
| `avis` | une note de 1 à 5 après le voyage |
| `messages`, `lectures` | la discussion d'un trajet, et jusqu'où chacun a lu |
| `notifications`, `alertes` | ce que l'application annonce, et ce que l'étudiant attend |
| `signalements` | les problèmes envoyés à l'administrateur |
| `journal_statuts` | l'historique des trajets, rempli par un trigger et affiché dans le journal de l'administrateur |

## Quatre choix à expliquer

### Une table pour les étapes

Un trajet Casablanca vers Marrakech traverse Berrechid, Settat et Benguerir. Chaque ville est une ligne de `trajet_etapes`, avec un numéro d'ordre.

La recherche Berrechid vers Settat devient simple : on cherche un trajet qui a une étape à Berrechid, **puis** une étape à Settat, avec un ordre plus grand.

```sql
SELECT t.id, t.depart_nom, t.arrivee_nom, t.depart_prevu
FROM vue_trajets t
JOIN trajet_etapes m ON m.trajet_id = t.id AND m.ville_id = 26  -- Berrechid
JOIN trajet_etapes d ON d.trajet_id = t.id AND d.ville_id = 27  -- Settat
                    AND d.ordre > m.ordre
WHERE t.statut = 'planifie'
ORDER BY t.depart_prevu;
```

### Des clés étrangères composées

Une réservation contient `(trajet_id, etape_montee)` et `(trajet_id, etape_descente)`. Ces deux couples pointent vers la clé primaire de `trajet_etapes`. MySQL garantit donc que la montée et la descente sont des étapes **de ce trajet**.

### Une seule réservation active par personne

Une personne peut annuler, puis réserver à nouveau. Mais elle ne peut pas avoir deux réservations actives sur le même trajet. Un index unique ordinaire l'empêcherait de revenir.

La colonne `passager_actif` est calculée par MySQL : elle vaut `passager_id` si la réservation est active, et `NULL` sinon. L'index unique porte sur `(trajet_id, passager_actif)`. Comme `NULL` n'est jamais en double, les réservations annulées ne gênent pas.

### Une note moyenne enregistrée

La moyenne pourrait être recalculée à chaque affichage. Elle est enregistrée dans `utilisateurs`, car la recherche trie les conducteurs par note. Un trigger la met à jour à chaque avis : elle ne peut pas être fausse.

## Les programmes

| Nom | Quand | Rôle |
| --- | --- | --- |
| `fn_places_libres` | à chaque recherche et réservation | places libres entre deux étapes |
| `fn_prix_segment` | à chaque recherche et réservation | prix d'une partie du trajet, au kilomètre |
| `tr_reservations_avant_insertion` | avant une réservation | refuse qu'un conducteur réserve son propre trajet |
| `tr_avis_apres_insertion`, `tr_avis_apres_suppression` | après un avis | recalcule la note moyenne |
| `tr_trajets_journal` | quand un trajet change de statut | écrit dans `journal_statuts` |
| `sp_cloturer_trajets_passes` | appelée par l'événement | ferme les trajets oubliés |
| `ev_cloture_trajets` | toutes les 15 minutes | appelle la procédure |
| `ev_purge_sessions` | chaque jour | supprime les sessions expirées |

Les trois vues évitent de répéter les jointures : `vue_trajets` pour l'affichage, `vue_km_partages` pour l'écran Mon impact, `vue_lignes_populaires` pour l'accueil.

## Des requêtes pour montrer le résultat

À lancer dans Workbench, après `npm run bd`.

Les places libres du prochain trajet de Yassine :

```sql
SELECT id, depart_nom, arrivee_nom, depart_prevu, places_total,
       fn_places_libres(id, 0, 1) AS libres_casa_berrechid,
       fn_places_libres(id, 1, 2) AS libres_berrechid_settat
FROM vue_trajets
WHERE conducteur_prenom = 'Yassine' AND statut = 'planifie'
ORDER BY depart_prevu
LIMIT 1;
```

Le trigger qui protège les réservations. Cette requête doit échouer avec « Un conducteur ne peut pas réserver son propre trajet » :

```sql
INSERT INTO reservations (trajet_id, passager_id, etape_montee, etape_descente, montant, code_billet)
SELECT id, conducteur_id, 0, 1, 10, 'ESSAI2'
FROM trajets WHERE statut = 'planifie' LIMIT 1;
```

Les kilomètres partagés chaque mois, et le CO₂ évité (120 g par kilomètre) :

```sql
SELECT DATE_FORMAT(depart_prevu, '%Y-%m') AS mois,
       SUM(km_passagers)                  AS km,
       ROUND(SUM(km_passagers) * 0.12)    AS co2_kg
FROM vue_km_partages
GROUP BY mois
ORDER BY mois;
```

Combien de voitures passent sur chaque route aujourd'hui. C'est la carte de l'administrateur :

```sql
SELECT v1.nom AS de, v2.nom AS a, COUNT(*) AS voitures
FROM trajets t
JOIN trajet_etapes e1 ON e1.trajet_id = t.id
JOIN trajet_etapes e2 ON e2.trajet_id = t.id AND e2.ordre = e1.ordre + 1
JOIN villes v1 ON v1.id = LEAST(e1.ville_id, e2.ville_id)
JOIN villes v2 ON v2.id = GREATEST(e1.ville_id, e2.ville_id)
WHERE t.statut <> 'annule' AND DATE(t.depart_prevu) = CURDATE()
GROUP BY v1.nom, v2.nom
ORDER BY voitures DESC, de;
```

Les villes que l'on peut atteindre depuis Berrechid, avec une requête récursive :

```sql
WITH RECURSIVE atteintes AS (
  SELECT 26 AS ville_id, 0 AS etapes
  UNION
  SELECT IF(t.ville_a_id = a.ville_id, t.ville_b_id, t.ville_a_id), a.etapes + 1
  FROM atteintes a
  JOIN troncons t ON a.ville_id IN (t.ville_a_id, t.ville_b_id)
  WHERE a.etapes < 3
)
SELECT v.nom, MIN(a.etapes) AS etapes
FROM atteintes a JOIN villes v ON v.id = a.ville_id
GROUP BY v.nom
ORDER BY etapes, v.nom;
```
