-- =====================================================================
--  GHADI, covoiturage étudiant
--  Fichier 1 / 4 : la structure (base, tables, clés, contraintes, index)
--
--  Dans MySQL Workbench : File > Open SQL Script, puis l'éclair (Execute).
--  Attention : ce script SUPPRIME puis recrée la base « ghadi ».
-- =====================================================================

SET NAMES utf8mb4;

DROP DATABASE IF EXISTS ghadi;
CREATE DATABASE ghadi CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE ghadi;

-- ---------------------------------------------------------------------
--  1. Le réseau routier : des villes (sommets) et des tronçons (arêtes)
--     C'est le graphe utilisé par l'algorithme de Dijkstra du backend.
-- ---------------------------------------------------------------------

CREATE TABLE villes (
  id          SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,
  nom         VARCHAR(60)       NOT NULL,
  nom_ar      VARCHAR(60)       NOT NULL,
  region      VARCHAR(60)       NOT NULL,
  latitude    DECIMAL(8, 5)     NOT NULL,
  longitude   DECIMAL(8, 5)     NOT NULL,
  couleur     CHAR(7)           NOT NULL COMMENT 'Couleur des petits taxis de la ville (#RRGGBB)',
  PRIMARY KEY (id),
  UNIQUE KEY uq_villes_nom (nom)
) ENGINE = InnoDB;

CREATE TABLE troncons (
  id           INT UNSIGNED      NOT NULL AUTO_INCREMENT,
  ville_a_id   SMALLINT UNSIGNED NOT NULL,
  ville_b_id   SMALLINT UNSIGNED NOT NULL,
  distance_km  SMALLINT UNSIGNED NOT NULL,
  duree_min    SMALLINT UNSIGNED NOT NULL,
  route        VARCHAR(10)       NOT NULL COMMENT 'Numéro de la route : A1, A3, N8…',
  PRIMARY KEY (id),
  UNIQUE KEY uq_troncons_villes (ville_a_id, ville_b_id),
  KEY ix_troncons_ville_b (ville_b_id),
  CONSTRAINT fk_troncons_ville_a FOREIGN KEY (ville_a_id) REFERENCES villes (id),
  CONSTRAINT fk_troncons_ville_b FOREIGN KEY (ville_b_id) REFERENCES villes (id),
  CONSTRAINT ck_troncons_villes   CHECK (ville_a_id <> ville_b_id),
  CONSTRAINT ck_troncons_distance CHECK (distance_km > 0 AND duree_min > 0)
) ENGINE = InnoDB COMMENT = 'Un tronçon se parcourt dans les deux sens';

CREATE TABLE etablissements (
  id        INT UNSIGNED      NOT NULL AUTO_INCREMENT,
  nom       VARCHAR(120)      NOT NULL,
  ville_id  SMALLINT UNSIGNED NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_etablissements_nom (nom),
  KEY ix_etablissements_ville (ville_id),
  CONSTRAINT fk_etablissements_ville FOREIGN KEY (ville_id) REFERENCES villes (id)
) ENGINE = InnoDB;

-- ---------------------------------------------------------------------
--  2. Les personnes
-- ---------------------------------------------------------------------

CREATE TABLE utilisateurs (
  id                 INT UNSIGNED NOT NULL AUTO_INCREMENT,
  prenom             VARCHAR(50)  NOT NULL,
  nom                VARCHAR(50)  NOT NULL,
  email              VARCHAR(120) NOT NULL,
  telephone          VARCHAR(15)  NOT NULL,
  mot_de_passe_hash  CHAR(60)     NOT NULL COMMENT 'Empreinte bcrypt, jamais le mot de passe',
  genre              ENUM ('femme', 'homme')    NOT NULL,
  role               ENUM ('etudiant', 'admin') NOT NULL DEFAULT 'etudiant',
  etablissement_id   INT UNSIGNED NULL,
  bio                VARCHAR(280) NULL,
  photo_url          VARCHAR(255) NULL,
  -- Ces deux colonnes sont calculées par un trigger (voir 02_programmes.sql).
  note_moyenne       DECIMAL(3, 2) NOT NULL DEFAULT 0,
  nb_avis            INT UNSIGNED  NOT NULL DEFAULT 0,
  est_bloque         BOOLEAN       NOT NULL DEFAULT FALSE,
  cree_le            DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_utilisateurs_email (email),
  UNIQUE KEY uq_utilisateurs_telephone (telephone),
  KEY ix_utilisateurs_etablissement (etablissement_id),
  CONSTRAINT fk_utilisateurs_etablissement FOREIGN KEY (etablissement_id) REFERENCES etablissements (id)
) ENGINE = InnoDB;

CREATE TABLE sessions (
  id              CHAR(36)     NOT NULL,
  utilisateur_id  INT UNSIGNED NOT NULL,
  jeton_hash      CHAR(64)     NOT NULL COMMENT 'SHA-256 du jeton de rafraîchissement',
  appareil        VARCHAR(120) NULL,
  expire_le       DATETIME     NOT NULL,
  cree_le         DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_sessions_jeton (jeton_hash),
  KEY ix_sessions_utilisateur (utilisateur_id),
  CONSTRAINT fk_sessions_utilisateur FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs (id) ON DELETE CASCADE
) ENGINE = InnoDB;

CREATE TABLE vehicules (
  id               INT UNSIGNED     NOT NULL AUTO_INCREMENT,
  proprietaire_id  INT UNSIGNED     NOT NULL,
  marque           VARCHAR(40)      NOT NULL,
  modele           VARCHAR(40)      NOT NULL,
  couleur          VARCHAR(30)      NOT NULL,
  immatriculation  VARCHAR(15)      NOT NULL,
  nb_places        TINYINT UNSIGNED NOT NULL COMMENT 'Places pour les passagers, sans le conducteur',
  actif            BOOLEAN          NOT NULL DEFAULT TRUE COMMENT 'FALSE = supprimé par son propriétaire',
  cree_le          DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_vehicules_immatriculation (immatriculation),
  KEY ix_vehicules_proprietaire (proprietaire_id),
  CONSTRAINT fk_vehicules_proprietaire FOREIGN KEY (proprietaire_id) REFERENCES utilisateurs (id),
  CONSTRAINT ck_vehicules_places CHECK (nb_places BETWEEN 1 AND 8)
) ENGINE = InnoDB;

-- ---------------------------------------------------------------------
--  3. Les trajets et leurs étapes
-- ---------------------------------------------------------------------

CREATE TABLE trajets (
  id                 INT UNSIGNED      NOT NULL AUTO_INCREMENT,
  conducteur_id      INT UNSIGNED      NOT NULL,
  vehicule_id        INT UNSIGNED      NOT NULL,
  ville_depart_id    SMALLINT UNSIGNED NOT NULL,
  ville_arrivee_id   SMALLINT UNSIGNED NOT NULL,
  depart_prevu       DATETIME          NOT NULL COMMENT 'Heure locale, sans fuseau horaire',
  lieu_rdv           VARCHAR(120)      NOT NULL,
  lieu_depose        VARCHAR(120)      NOT NULL,
  distance_km        SMALLINT UNSIGNED NOT NULL,
  duree_min          SMALLINT UNSIGNED NOT NULL,
  places_total       TINYINT UNSIGNED  NOT NULL,
  prix               SMALLINT UNSIGNED NOT NULL COMMENT 'En dirhams, par place, pour le trajet entier',
  reservation_auto   BOOLEAN           NOT NULL DEFAULT FALSE COMMENT 'TRUE = confirmée sans attendre le conducteur',
  femmes_uniquement  BOOLEAN           NOT NULL DEFAULT FALSE,
  musique            BOOLEAN           NOT NULL DEFAULT TRUE,
  fumeur             BOOLEAN           NOT NULL DEFAULT FALSE,
  grand_bagage       BOOLEAN           NOT NULL DEFAULT FALSE,
  commentaire        VARCHAR(280)      NULL,
  statut             ENUM ('planifie', 'en_cours', 'termine', 'annule') NOT NULL DEFAULT 'planifie',
  serie_id           CHAR(36)          NULL COMMENT 'Même valeur pour tous les trajets d''une répétition',
  demarre_le         DATETIME          NULL,
  termine_le         DATETIME          NULL,
  cree_le            DATETIME          NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_trajets_statut_depart (statut, depart_prevu),
  KEY ix_trajets_conducteur (conducteur_id, depart_prevu),
  KEY ix_trajets_vehicule (vehicule_id),
  KEY ix_trajets_ville_depart (ville_depart_id),
  KEY ix_trajets_ville_arrivee (ville_arrivee_id),
  KEY ix_trajets_serie (serie_id),
  CONSTRAINT fk_trajets_conducteur    FOREIGN KEY (conducteur_id)    REFERENCES utilisateurs (id),
  CONSTRAINT fk_trajets_vehicule      FOREIGN KEY (vehicule_id)      REFERENCES vehicules (id),
  CONSTRAINT fk_trajets_ville_depart  FOREIGN KEY (ville_depart_id)  REFERENCES villes (id),
  CONSTRAINT fk_trajets_ville_arrivee FOREIGN KEY (ville_arrivee_id) REFERENCES villes (id),
  CONSTRAINT ck_trajets_villes CHECK (ville_depart_id <> ville_arrivee_id),
  CONSTRAINT ck_trajets_places CHECK (places_total BETWEEN 1 AND 8),
  CONSTRAINT ck_trajets_prix   CHECK (prix <= 1000)
) ENGINE = InnoDB;

-- Un trajet Casablanca > Settat passe par Berrechid : il a donc 3 étapes.
-- Étape 0 = le départ, dernière étape = l'arrivée.
CREATE TABLE trajet_etapes (
  trajet_id         INT UNSIGNED      NOT NULL,
  ordre             TINYINT UNSIGNED  NOT NULL,
  ville_id          SMALLINT UNSIGNED NOT NULL,
  km_cumule         SMALLINT UNSIGNED NOT NULL COMMENT 'Distance depuis le départ',
  minutes_cumulees  SMALLINT UNSIGNED NOT NULL COMMENT 'Durée depuis le départ',
  arret             BOOLEAN           NOT NULL DEFAULT TRUE COMMENT 'Le conducteur accepte de s''arrêter ici',
  PRIMARY KEY (trajet_id, ordre),
  UNIQUE KEY uq_etapes_ville (trajet_id, ville_id),
  KEY ix_etapes_recherche (ville_id, arret, trajet_id, ordre),
  CONSTRAINT fk_etapes_trajet FOREIGN KEY (trajet_id) REFERENCES trajets (id) ON DELETE CASCADE,
  CONSTRAINT fk_etapes_ville  FOREIGN KEY (ville_id)  REFERENCES villes (id)
) ENGINE = InnoDB;

-- ---------------------------------------------------------------------
--  4. Les réservations
-- ---------------------------------------------------------------------

CREATE TABLE reservations (
  id              INT UNSIGNED      NOT NULL AUTO_INCREMENT,
  trajet_id       INT UNSIGNED      NOT NULL,
  passager_id     INT UNSIGNED      NOT NULL,
  etape_montee    TINYINT UNSIGNED  NOT NULL,
  etape_descente  TINYINT UNSIGNED  NOT NULL,
  nb_places       TINYINT UNSIGNED  NOT NULL DEFAULT 1,
  montant         SMALLINT UNSIGNED NOT NULL COMMENT 'Prix total en dirhams',
  statut          ENUM ('en_attente', 'confirmee', 'embarquee', 'terminee',
                        'refusee', 'annulee', 'absente') NOT NULL DEFAULT 'en_attente',
  code_billet     CHAR(6)           NOT NULL COMMENT 'Code du billet QR',
  message         VARCHAR(280)      NULL,
  embarque_le     DATETIME          NULL,
  cree_le         DATETIME          NOT NULL DEFAULT CURRENT_TIMESTAMP,
  -- Vaut passager_id quand la réservation est active, NULL sinon.
  -- Avec l'index unique ci-dessous : une seule réservation ACTIVE par passager et par trajet,
  -- mais autant de réservations annulées que l'on veut (NULL n'est jamais en double).
  passager_actif  INT UNSIGNED GENERATED ALWAYS AS
                    (IF(statut IN ('en_attente', 'confirmee', 'embarquee'), passager_id, NULL)) STORED,
  PRIMARY KEY (id),
  UNIQUE KEY uq_reservations_code (code_billet),
  UNIQUE KEY uq_reservations_active (trajet_id, passager_actif),
  KEY ix_reservations_passager (passager_id, statut),
  KEY ix_reservations_montee (trajet_id, etape_montee),
  KEY ix_reservations_descente (trajet_id, etape_descente),
  CONSTRAINT fk_reservations_passager FOREIGN KEY (passager_id) REFERENCES utilisateurs (id),
  -- Clés étrangères composées : la montée et la descente sont forcément des étapes DE CE trajet.
  CONSTRAINT fk_reservations_montee   FOREIGN KEY (trajet_id, etape_montee)   REFERENCES trajet_etapes (trajet_id, ordre),
  CONSTRAINT fk_reservations_descente FOREIGN KEY (trajet_id, etape_descente) REFERENCES trajet_etapes (trajet_id, ordre),
  CONSTRAINT ck_reservations_sens   CHECK (etape_descente > etape_montee),
  CONSTRAINT ck_reservations_places CHECK (nb_places BETWEEN 1 AND 4)
) ENGINE = InnoDB;

CREATE TABLE avis (
  id               INT UNSIGNED     NOT NULL AUTO_INCREMENT,
  trajet_id        INT UNSIGNED     NOT NULL,
  auteur_id        INT UNSIGNED     NOT NULL,
  destinataire_id  INT UNSIGNED     NOT NULL,
  note             TINYINT UNSIGNED NOT NULL,
  commentaire      VARCHAR(400)     NULL,
  cree_le          DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_avis (trajet_id, auteur_id, destinataire_id),
  KEY ix_avis_destinataire (destinataire_id, cree_le),
  KEY ix_avis_auteur (auteur_id),
  CONSTRAINT fk_avis_trajet       FOREIGN KEY (trajet_id)       REFERENCES trajets (id),
  CONSTRAINT fk_avis_auteur       FOREIGN KEY (auteur_id)       REFERENCES utilisateurs (id),
  CONSTRAINT fk_avis_destinataire FOREIGN KEY (destinataire_id) REFERENCES utilisateurs (id),
  CONSTRAINT ck_avis_note      CHECK (note BETWEEN 1 AND 5),
  CONSTRAINT ck_avis_personnes CHECK (auteur_id <> destinataire_id)
) ENGINE = InnoDB;

-- ---------------------------------------------------------------------
--  5. La discussion, les notifications et les alertes
-- ---------------------------------------------------------------------

CREATE TABLE messages (
  id             INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  trajet_id      INT UNSIGNED  NOT NULL,
  expediteur_id  INT UNSIGNED  NOT NULL,
  contenu        VARCHAR(1000) NOT NULL,
  cree_le        DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_messages_trajet (trajet_id, id),
  KEY ix_messages_expediteur (expediteur_id),
  CONSTRAINT fk_messages_trajet     FOREIGN KEY (trajet_id)     REFERENCES trajets (id) ON DELETE CASCADE,
  CONSTRAINT fk_messages_expediteur FOREIGN KEY (expediteur_id) REFERENCES utilisateurs (id)
) ENGINE = InnoDB;

-- Jusqu'où chaque personne a lu : sert à compter les messages non lus.
CREATE TABLE lectures (
  trajet_id           INT UNSIGNED NOT NULL,
  utilisateur_id      INT UNSIGNED NOT NULL,
  dernier_message_id  INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (trajet_id, utilisateur_id),
  KEY ix_lectures_utilisateur (utilisateur_id),
  CONSTRAINT fk_lectures_trajet      FOREIGN KEY (trajet_id)      REFERENCES trajets (id) ON DELETE CASCADE,
  CONSTRAINT fk_lectures_utilisateur FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs (id) ON DELETE CASCADE
) ENGINE = InnoDB;

CREATE TABLE notifications (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  utilisateur_id  INT UNSIGNED NOT NULL,
  type            VARCHAR(40)  NOT NULL,
  titre           VARCHAR(120) NOT NULL,
  corps           VARCHAR(280) NOT NULL,
  trajet_id       INT UNSIGNED NULL,
  lue             BOOLEAN      NOT NULL DEFAULT FALSE,
  cree_le         DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_notifications_utilisateur (utilisateur_id, lue, id),
  KEY ix_notifications_trajet (trajet_id),
  CONSTRAINT fk_notifications_utilisateur FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs (id) ON DELETE CASCADE,
  CONSTRAINT fk_notifications_trajet      FOREIGN KEY (trajet_id)      REFERENCES trajets (id) ON DELETE CASCADE
) ENGINE = InnoDB;

-- « Préviens-moi quand quelqu'un publie Berrechid > Casablanca. »
CREATE TABLE alertes (
  id                INT UNSIGNED      NOT NULL AUTO_INCREMENT,
  utilisateur_id    INT UNSIGNED      NOT NULL,
  ville_depart_id   SMALLINT UNSIGNED NOT NULL,
  ville_arrivee_id  SMALLINT UNSIGNED NOT NULL,
  date_souhaitee    DATE              NULL COMMENT 'NULL = n''importe quel jour',
  cree_le           DATETIME          NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_alertes_ligne (ville_depart_id, ville_arrivee_id),
  KEY ix_alertes_ville_arrivee (ville_arrivee_id),
  KEY ix_alertes_utilisateur (utilisateur_id),
  CONSTRAINT fk_alertes_utilisateur   FOREIGN KEY (utilisateur_id)   REFERENCES utilisateurs (id) ON DELETE CASCADE,
  CONSTRAINT fk_alertes_ville_depart  FOREIGN KEY (ville_depart_id)  REFERENCES villes (id),
  CONSTRAINT fk_alertes_ville_arrivee FOREIGN KEY (ville_arrivee_id) REFERENCES villes (id),
  CONSTRAINT ck_alertes_villes CHECK (ville_depart_id <> ville_arrivee_id)
) ENGINE = InnoDB;

-- ---------------------------------------------------------------------
--  6. La modération et l'historique
-- ---------------------------------------------------------------------

CREATE TABLE signalements (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  auteur_id    INT UNSIGNED NOT NULL,
  cible_id     INT UNSIGNED NOT NULL,
  trajet_id    INT UNSIGNED NULL,
  motif        ENUM ('conduite_dangereuse', 'comportement', 'absence', 'faux_profil', 'autre') NOT NULL,
  description  VARCHAR(500) NOT NULL,
  statut       ENUM ('ouvert', 'traite', 'rejete') NOT NULL DEFAULT 'ouvert',
  traite_par   INT UNSIGNED NULL,
  traite_le    DATETIME     NULL,
  cree_le      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_signalements_statut (statut, cree_le),
  KEY ix_signalements_auteur (auteur_id),
  KEY ix_signalements_cible (cible_id),
  KEY ix_signalements_trajet (trajet_id),
  KEY ix_signalements_admin (traite_par),
  CONSTRAINT fk_signalements_auteur FOREIGN KEY (auteur_id)  REFERENCES utilisateurs (id),
  CONSTRAINT fk_signalements_cible  FOREIGN KEY (cible_id)   REFERENCES utilisateurs (id),
  CONSTRAINT fk_signalements_trajet FOREIGN KEY (trajet_id)  REFERENCES trajets (id),
  CONSTRAINT fk_signalements_admin  FOREIGN KEY (traite_par) REFERENCES utilisateurs (id),
  CONSTRAINT ck_signalements_personnes CHECK (auteur_id <> cible_id)
) ENGINE = InnoDB;

-- Rempli automatiquement par un trigger : on garde la trace de chaque changement.
CREATE TABLE journal_statuts (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  trajet_id       INT UNSIGNED NOT NULL,
  ancien_statut   VARCHAR(20)  NOT NULL,
  nouveau_statut  VARCHAR(20)  NOT NULL,
  cree_le         DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_journal_trajet (trajet_id, cree_le),
  CONSTRAINT fk_journal_trajet FOREIGN KEY (trajet_id) REFERENCES trajets (id) ON DELETE CASCADE
) ENGINE = InnoDB;
