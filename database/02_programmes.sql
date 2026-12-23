-- =====================================================================
--  GHADI, covoiturage étudiant
--  Fichier 2 / 4 : fonctions, triggers, procédure, événements et vues
--
--  À exécuter après 01_schema.sql.
-- =====================================================================

SET NAMES utf8mb4;
USE ghadi;

-- ---------------------------------------------------------------------
--  FONCTIONS
-- ---------------------------------------------------------------------

DROP FUNCTION IF EXISTS fn_places_libres;
DROP FUNCTION IF EXISTS fn_prix_segment;

DELIMITER $$

-- Combien de places restent libres entre deux étapes d'un trajet ?
--
-- Exemple : Casablanca (0) > Berrechid (1) > Settat (2), 3 places.
--   Sara réserve 0 > 1 et Omar réserve 1 > 2.
--   Ils n'occupent jamais la voiture en même temps : il reste 2 places partout.
--
-- Méthode : pour chaque morceau de route du segment demandé, on additionne les
-- places prises, on garde le morceau le plus chargé, et on le retire du total.
CREATE FUNCTION fn_places_libres (
  p_trajet_id INT UNSIGNED,
  p_montee    TINYINT UNSIGNED,
  p_descente  TINYINT UNSIGNED
) RETURNS INT
READS SQL DATA
BEGIN
  DECLARE v_total INT DEFAULT 0;
  DECLARE v_prises INT DEFAULT 0;

  SELECT places_total INTO v_total FROM trajets WHERE id = p_trajet_id;

  SELECT COALESCE(MAX(morceau.prises), 0) INTO v_prises
  FROM (
    SELECT e.ordre, SUM(r.nb_places) AS prises
    FROM trajet_etapes e
    JOIN reservations r
      ON  r.trajet_id = e.trajet_id
      AND r.etape_montee <= e.ordre
      AND r.etape_descente > e.ordre
      AND r.statut IN ('confirmee', 'embarquee')
    WHERE e.trajet_id = p_trajet_id
      AND e.ordre >= p_montee
      AND e.ordre < p_descente
    GROUP BY e.ordre
  ) AS morceau;

  RETURN v_total - v_prises;
END$$

-- Prix d'une partie du trajet : proportionnel aux kilomètres, minimum 5 DH.
CREATE FUNCTION fn_prix_segment (
  p_prix_total INT,
  p_km_segment INT,
  p_km_total   INT
) RETURNS INT
DETERMINISTIC
NO SQL
BEGIN
  IF p_km_segment >= p_km_total THEN
    RETURN p_prix_total;
  END IF;
  RETURN LEAST(p_prix_total, GREATEST(5, ROUND(p_prix_total * p_km_segment / p_km_total)));
END$$

DELIMITER ;

-- ---------------------------------------------------------------------
--  TRIGGERS
-- ---------------------------------------------------------------------

DROP TRIGGER IF EXISTS tr_reservations_avant_insertion;
DROP TRIGGER IF EXISTS tr_avis_apres_insertion;
DROP TRIGGER IF EXISTS tr_avis_apres_suppression;
DROP TRIGGER IF EXISTS tr_trajets_journal;

DELIMITER $$

-- Une règle qu'un CHECK ne peut pas écrire, car elle regarde une autre table.
CREATE TRIGGER tr_reservations_avant_insertion
BEFORE INSERT ON reservations
FOR EACH ROW
BEGIN
  IF NEW.passager_id = (SELECT conducteur_id FROM trajets WHERE id = NEW.trajet_id) THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Un conducteur ne peut pas réserver son propre trajet';
  END IF;
END$$

-- La note moyenne est recalculée à chaque avis : la recherche n'a plus à le faire.
CREATE TRIGGER tr_avis_apres_insertion
AFTER INSERT ON avis
FOR EACH ROW
BEGIN
  UPDATE utilisateurs
  SET note_moyenne = (SELECT ROUND(AVG(note), 2) FROM avis WHERE destinataire_id = NEW.destinataire_id),
      nb_avis      = (SELECT COUNT(*)            FROM avis WHERE destinataire_id = NEW.destinataire_id)
  WHERE id = NEW.destinataire_id;
END$$

CREATE TRIGGER tr_avis_apres_suppression
AFTER DELETE ON avis
FOR EACH ROW
BEGIN
  UPDATE utilisateurs
  SET note_moyenne = COALESCE((SELECT ROUND(AVG(note), 2) FROM avis WHERE destinataire_id = OLD.destinataire_id), 0),
      nb_avis      = (SELECT COUNT(*) FROM avis WHERE destinataire_id = OLD.destinataire_id)
  WHERE id = OLD.destinataire_id;
END$$

CREATE TRIGGER tr_trajets_journal
AFTER UPDATE ON trajets
FOR EACH ROW
BEGIN
  IF OLD.statut <> NEW.statut THEN
    INSERT INTO journal_statuts (trajet_id, ancien_statut, nouveau_statut)
    VALUES (NEW.id, OLD.statut, NEW.statut);
  END IF;
END$$

DELIMITER ;

-- ---------------------------------------------------------------------
--  PROCÉDURE + ÉVÉNEMENTS (tâches automatiques de MySQL)
-- ---------------------------------------------------------------------

DROP EVENT IF EXISTS ev_cloture_trajets;
DROP EVENT IF EXISTS ev_purge_sessions;
DROP PROCEDURE IF EXISTS sp_cloturer_trajets_passes;

DELIMITER $$

-- Un conducteur peut oublier d'appuyer sur « Terminer ». On ferme à sa place :
--   * un trajet en cours, 3 heures après son arrivée prévue  -> terminé
--   * un trajet jamais démarré, 6 heures après son départ     -> annulé
CREATE PROCEDURE sp_cloturer_trajets_passes ()
BEGIN
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  START TRANSACTION;

  UPDATE reservations r
  JOIN trajets t ON t.id = r.trajet_id
  SET r.statut = IF(r.statut = 'embarquee', 'terminee', IF(r.statut = 'confirmee', 'absente', 'refusee'))
  WHERE t.statut = 'en_cours'
    AND t.depart_prevu + INTERVAL (t.duree_min + 180) MINUTE < NOW()
    AND r.statut IN ('embarquee', 'confirmee', 'en_attente');

  UPDATE trajets
  SET statut = 'termine', termine_le = NOW()
  WHERE statut = 'en_cours'
    AND depart_prevu + INTERVAL (duree_min + 180) MINUTE < NOW();

  UPDATE reservations r
  JOIN trajets t ON t.id = r.trajet_id
  SET r.statut = 'annulee'
  WHERE t.statut = 'planifie'
    AND t.depart_prevu + INTERVAL 6 HOUR < NOW()
    AND r.statut IN ('en_attente', 'confirmee', 'embarquee');

  UPDATE trajets
  SET statut = 'annule'
  WHERE statut = 'planifie'
    AND depart_prevu + INTERVAL 6 HOUR < NOW();

  COMMIT;
END$$

DELIMITER ;

CREATE EVENT ev_cloture_trajets
  ON SCHEDULE EVERY 15 MINUTE
  DO CALL sp_cloturer_trajets_passes();

CREATE EVENT ev_purge_sessions
  ON SCHEDULE EVERY 1 DAY
  DO DELETE FROM sessions WHERE expire_le < NOW();

-- ---------------------------------------------------------------------
--  VUES
-- ---------------------------------------------------------------------

-- Tout ce qu'il faut pour afficher un trajet, déjà joint.
CREATE OR REPLACE VIEW vue_trajets AS
SELECT
  t.*,
  vd.nom       AS depart_nom,
  vd.nom_ar    AS depart_nom_ar,
  vd.couleur   AS depart_couleur,
  va.nom       AS arrivee_nom,
  va.nom_ar    AS arrivee_nom_ar,
  va.couleur   AS arrivee_couleur,
  c.prenom       AS conducteur_prenom,
  c.nom          AS conducteur_nom,
  c.genre        AS conducteur_genre,
  c.photo_url    AS conducteur_photo_url,
  c.note_moyenne AS conducteur_note,
  c.nb_avis      AS conducteur_nb_avis,
  e.nom          AS conducteur_etablissement,
  v.marque          AS vehicule_marque,
  v.modele          AS vehicule_modele,
  v.couleur         AS vehicule_couleur,
  v.immatriculation AS vehicule_immatriculation
FROM trajets t
JOIN villes vd           ON vd.id = t.ville_depart_id
JOIN villes va           ON va.id = t.ville_arrivee_id
JOIN utilisateurs c      ON c.id  = t.conducteur_id
LEFT JOIN etablissements e ON e.id = c.etablissement_id
JOIN vehicules v         ON v.id  = t.vehicule_id;

-- Une ligne par passager transporté, avec les kilomètres réellement partagés.
CREATE OR REPLACE VIEW vue_km_partages AS
SELECT
  r.id            AS reservation_id,
  r.trajet_id,
  r.passager_id,
  t.conducteur_id,
  t.depart_prevu,
  r.nb_places,
  r.montant,
  (b.km_cumule - a.km_cumule)               AS km,
  (b.km_cumule - a.km_cumule) * r.nb_places AS km_passagers
FROM reservations r
JOIN trajets t       ON t.id = r.trajet_id
JOIN trajet_etapes a ON a.trajet_id = r.trajet_id AND a.ordre = r.etape_montee
JOIN trajet_etapes b ON b.trajet_id = r.trajet_id AND b.ordre = r.etape_descente
WHERE r.statut = 'terminee';

-- Les lignes les plus demandées, avec le taux de remplissage des voitures.
CREATE OR REPLACE VIEW vue_lignes_populaires AS
SELECT
  t.ville_depart_id,
  vd.nom     AS depart_nom,
  vd.couleur AS depart_couleur,
  t.ville_arrivee_id,
  va.nom     AS arrivee_nom,
  va.couleur AS arrivee_couleur,
  COUNT(*)           AS nb_trajets,
  ROUND(AVG(t.prix)) AS prix_moyen,
  MIN(t.distance_km) AS distance_km,
  SUM(COALESCE(p.prises, 0)) AS places_reservees,
  ROUND(100 * SUM(COALESCE(p.prises, 0)) / SUM(t.places_total)) AS taux_remplissage
FROM trajets t
JOIN villes vd ON vd.id = t.ville_depart_id
JOIN villes va ON va.id = t.ville_arrivee_id
LEFT JOIN (
  SELECT trajet_id, SUM(nb_places) AS prises
  FROM reservations
  WHERE statut IN ('confirmee', 'embarquee', 'terminee')
  GROUP BY trajet_id
) p ON p.trajet_id = t.id
WHERE t.statut <> 'annule'
GROUP BY t.ville_depart_id, vd.nom, vd.couleur, t.ville_arrivee_id, va.nom, va.couleur;
