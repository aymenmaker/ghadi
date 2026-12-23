-- =====================================================================
--  GHADI, covoiturage étudiant
--  Fichier 3 / 4 : les villes, les routes et les établissements
--
--  Les distances et les durées sont des valeurs approchées, par la route.
--  La colonne « couleur » reprend la couleur des petits taxis de chaque ville
--  (Casablanca rouge, Rabat bleu, Marrakech ocre…).
--  Pour les villes marquées (*), nous n'avons pas trouvé la couleur : elle a été
--  choisie pour l'application. Pour la corriger :
--      UPDATE villes SET couleur = '#RRGGBB' WHERE nom = 'Berrechid';
-- =====================================================================

SET NAMES utf8mb4;
USE ghadi;

INSERT INTO villes (id, nom, nom_ar, region, latitude, longitude, couleur) VALUES
  ( 1, 'Casablanca',  'الدار البيضاء', 'Casablanca-Settat',         33.57310, -7.58980, '#D5322B'), -- rouge
  ( 2, 'Mohammedia',  'المحمدية',      'Casablanca-Settat',         33.68610, -7.38300, '#9CCB5A'), -- vert clair
  ( 3, 'Bouznika',    'بوزنيقة',       'Casablanca-Settat',         33.78940, -7.15970, '#E8A33D'), -- (*)
  ( 4, 'Témara',      'تمارة',         'Rabat-Salé-Kénitra',        33.92870, -6.90670, '#86BC6A'), -- vert clair
  ( 5, 'Rabat',       'الرباط',        'Rabat-Salé-Kénitra',        34.02090, -6.84160, '#1F5FBF'), -- bleu
  ( 6, 'Salé',        'سلا',           'Rabat-Salé-Kénitra',        34.05310, -6.79850, '#F4C61E'), -- jaune
  ( 7, 'Kénitra',     'القنيطرة',      'Rabat-Salé-Kénitra',        34.26100, -6.58020, '#F3EDDC'), -- blanc cassé
  ( 8, 'Larache',     'العرائش',       'Tanger-Tétouan-Al Hoceïma', 35.19320, -6.15570, '#4F83B8'), -- (*)
  ( 9, 'Asilah',      'أصيلة',         'Tanger-Tétouan-Al Hoceïma', 35.46500, -6.03400, '#2B9BA6'), -- (*)
  (10, 'Tanger',      'طنجة',          'Tanger-Tétouan-Al Hoceïma', 35.75950, -5.83400, '#45A9DB'), -- bleu ciel
  (11, 'Tétouan',     'تطوان',         'Tanger-Tétouan-Al Hoceïma', 35.57850, -5.36840, '#F7DE73'), -- jaune clair
  (12, 'Chefchaouen', 'شفشاون',        'Tanger-Tétouan-Al Hoceïma', 35.16880, -5.26360, '#3A78D1'), -- bleu
  (13, 'Khémisset',   'الخميسات',      'Rabat-Salé-Kénitra',        33.82400, -6.06600, '#FFFFFF'), -- blanc
  (14, 'Meknès',      'مكناس',         'Fès-Meknès',                33.89350, -5.54730, '#74BDE8'), -- bleu ciel
  (15, 'Fès',         'فاس',           'Fès-Meknès',                34.03310, -5.00030, '#B4232A'), -- rouge
  (16, 'Taza',        'تازة',          'Fès-Meknès',                34.21000, -4.01000, '#8CC8EA'), -- bleu ciel
  (17, 'Oujda',       'وجدة',          'Oriental',                  34.68140, -1.90860, '#CC3B33'), -- rouge
  (18, 'Berkane',     'بركان',         'Oriental',                  34.92000, -2.32000, '#F08A24'), -- orange
  (19, 'Nador',       'الناظور',       'Oriental',                  35.16810, -2.93350, '#C22F36'), -- rouge
  (20, 'Al Hoceïma',  'الحسيمة',       'Tanger-Tétouan-Al Hoceïma', 35.25170, -3.93720, '#2C6FC4'), -- bleu
  (21, 'Ifrane',      'إفران',         'Fès-Meknès',                33.52280, -5.11060, '#2F8F57'), -- vert
  (22, 'Azrou',       'أزرو',          'Fès-Meknès',                33.43440, -5.22130, '#3E9E62'), -- vert
  (23, 'Khénifra',    'خنيفرة',        'Béni Mellal-Khénifra',      32.93950, -5.66750, '#EFC12B'), -- jaune
  (24, 'Béni Mellal', 'بني ملال',      'Béni Mellal-Khénifra',      32.33730, -6.34980, '#F2BC1A'), -- jaune
  (25, 'Khouribga',   'خريبكة',        'Béni Mellal-Khénifra',      32.88110, -6.90630, '#D8453A'), -- rouge
  (26, 'Berrechid',   'برشيد',         'Casablanca-Settat',         33.26550, -7.58760, '#12908A'), -- (*)
  (27, 'Settat',      'سطات',          'Casablanca-Settat',         33.00100, -7.61660, '#7655B8'), -- (*)
  (28, 'Benguerir',   'ابن جرير',      'Marrakech-Safi',            32.23590, -7.95380, '#5C7F3B'), -- (*)
  (29, 'Marrakech',   'مراكش',         'Marrakech-Safi',            31.62950, -7.98110, '#C98A3D'), -- ocre
  (30, 'Chichaoua',   'شيشاوة',        'Marrakech-Safi',            31.54400, -8.76400, '#B0684E'), -- (*)
  (31, 'Essaouira',   'الصويرة',       'Marrakech-Safi',            31.50850, -9.75950, '#1D4F9E'), -- bleu
  (32, 'Agadir',      'أكادير',        'Souss-Massa',               30.42780, -9.59810, '#EE7A1A'), -- orange
  (33, 'El Jadida',   'الجديدة',       'Casablanca-Settat',         33.23160, -8.50070, '#FFFFFF'), -- blanc
  (34, 'Azemmour',    'أزمور',         'Casablanca-Settat',         33.28770, -8.34250, '#CF3E38'), -- rouge
  (35, 'Safi',        'آسفي',          'Marrakech-Safi',            32.29940, -9.23720, '#FFFFFF'), -- blanc
  (36, 'Ouarzazate',  'ورزازات',       'Drâa-Tafilalet',            30.91890, -6.89340, '#FFFFFF'), -- blanc
  (37, 'Tinghir',     'تنغير',         'Drâa-Tafilalet',            31.51470, -5.53280, '#F1C232'), -- jaune
  (38, 'Errachidia',  'الرشيدية',      'Drâa-Tafilalet',            31.93140, -4.42440, '#2563B0'), -- bleu
  (39, 'Midelt',      'ميدلت',         'Drâa-Tafilalet',            32.67990, -4.73370, '#F0C93A'), -- jaune
  (40, 'Taroudant',   'تارودانت',      'Souss-Massa',               30.47030, -8.87700, '#FFFFFF'), -- blanc
  (41, 'Tiznit',      'تيزنيت',        'Souss-Massa',               29.69740, -9.73160, '#D14038'); -- rouge

INSERT INTO troncons (ville_a_id, ville_b_id, distance_km, duree_min, route) VALUES
  -- A1 : Rabat, Casablanca, Safi
  ( 1,  2,  25,  28, 'A1'),
  ( 2,  3,  22,  17, 'A1'),
  ( 3,  4,  28,  20, 'A1'),
  ( 4,  5,  13,  20, 'A1'),
  ( 1, 34,  82,  62, 'A1'),
  (33, 34,  17,  20, 'A1'),
  (33, 35, 148,  95, 'A1'),
  -- A2 : Rabat, Fès, Oujda
  ( 5, 13,  82,  58, 'A2'),
  (13, 14,  62,  42, 'A2'),
  (14, 15,  62,  48, 'A2'),
  (15, 16, 120,  78, 'A2'),
  (16, 17, 204, 125, 'A2'),
  -- A3 : Casablanca, Marrakech, Agadir
  ( 1, 26,  38,  38, 'A3'),
  (26, 27,  33,  26, 'A3'),
  (27, 28,  98,  58, 'A3'),
  (28, 29,  72,  50, 'A3'),
  (29, 30,  76,  52, 'A3'),
  (30, 32, 172, 108, 'A3'),
  -- A31 : évite Casablanca
  ( 2, 26,  52,  36, 'A31'),
  -- A4 : Berrechid, Béni Mellal
  (25, 26,  80,  52, 'A4'),
  (24, 25,  99,  64, 'A4'),
  -- A5 : Rabat, Tanger
  ( 5,  6,   7,  14, 'N1'),
  ( 6,  7,  36,  32, 'A5'),
  ( 7,  8, 117,  72, 'A5'),
  ( 8,  9,  44,  32, 'A5'),
  ( 9, 10,  46,  40, 'A5'),
  -- Le Nord
  (10, 11,  62,  62, 'N2'),
  (11, 12,  64,  72, 'N2'),
  (12, 15, 198, 225, 'N13'),
  (12, 20, 213, 265, 'N2'),
  (16, 20, 165, 195, 'N8'),
  (19, 20, 130, 135, 'N16'),
  (18, 19,  84,  85, 'N2'),
  (17, 18,  62,  62, 'N2'),
  -- Le Moyen Atlas
  (15, 21,  64,  66, 'N8'),
  (21, 22,  18,  22, 'N8'),
  (14, 22,  68,  66, 'N13'),
  (22, 23,  82,  82, 'N8'),
  (23, 24, 128, 120, 'N8'),
  (24, 29, 196, 180, 'N8'),
  -- Le Sud
  (22, 39, 124, 122, 'N13'),
  (38, 39, 128, 122, 'N13'),
  (37, 38, 138, 128, 'N10'),
  (36, 37, 168, 152, 'N10'),
  (29, 36, 198, 232, 'N9'),
  (36, 40, 290, 280, 'N10'),
  (32, 40,  82,  78, 'N10'),
  (32, 41,  93,  88, 'N1'),
  -- La côte atlantique
  (30, 31, 102,  84, 'N8'),
  (31, 32, 174, 172, 'N1'),
  (31, 35, 126, 128, 'N1'),
  (29, 35, 157, 148, 'N7');

INSERT INTO etablissements (nom, ville_id) VALUES
  ('EMSI Casablanca', 1),
  ('EMSI Rabat', 5),
  ('EMSI Marrakech', 29),
  ('EMSI Tanger', 10),
  ('Université Hassan II Casablanca', 1),
  ('ENSEM Casablanca', 1),
  ('ENSAM Casablanca', 1),
  ('ENCG Casablanca', 1),
  ('FST Mohammedia', 2),
  ('ENSET Mohammedia', 2),
  ('Université Hassan Ier Settat', 27),
  ('FST Settat', 27),
  ('ENCG Settat', 27),
  ('ENSA Berrechid', 26),
  ('Université Mohammed V Rabat', 5),
  ('EMI Rabat', 5),
  ('INPT Rabat', 5),
  ('ENSIAS Rabat', 5),
  ('Université Internationale de Rabat', 6),
  ('Université Ibn Tofaïl Kénitra', 7),
  ('ENSA Kénitra', 7),
  ('Université Abdelmalek Essaâdi Tétouan', 11),
  ('ENSA Tétouan', 11),
  ('ENSA Tanger', 10),
  ('FST Tanger', 10),
  ('Université Moulay Ismaïl Meknès', 14),
  ('ENSAM Meknès', 14),
  ('Université Sidi Mohamed Ben Abdellah Fès', 15),
  ('ENSA Fès', 15),
  ('Université Al Akhawayn Ifrane', 21),
  ('Université Mohammed Ier Oujda', 17),
  ('ENSA Oujda', 17),
  ('ENSA Al Hoceïma', 20),
  ('ENSA Khouribga', 25),
  ('Université Sultan Moulay Slimane Béni Mellal', 24),
  ('Université Mohammed VI Polytechnique', 28),
  ('Université Cadi Ayyad Marrakech', 29),
  ('ENSA Marrakech', 29),
  ('ENSA Safi', 35),
  ('Université Chouaïb Doukkali El Jadida', 33),
  ('ENSA El Jadida', 33),
  ('Université Ibn Zohr Agadir', 32),
  ('ENSA Agadir', 32),
  ('FST Errachidia', 38);
