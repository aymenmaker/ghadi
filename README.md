# Ghadi (غادي)

Le covoiturage entre étudiants marocains. « Ghadi ? » veut dire « Tu y vas ? » en darija.

![Cinq écrans de l'application](docs/captures/apercu.png)

Un étudiant qui a une voiture publie son trajet. Les autres réservent une place, montrent un billet QR au départ et paient leur part en espèces. L'application connaît 41 villes, 52 routes et 44 établissements.

## Ce que l'on peut faire

**Passager**

- chercher une voiture, même si elle ne fait que passer par sa ville
- réserver une partie du trajet et payer seulement ses kilomètres
- recevoir un billet QR, discuter avec le conducteur, noter le voyage
- créer une alerte : une notification arrive quand une voiture est publiée sur la ligne

**Conducteur**

- publier un trajet en quatre étapes, une fois ou chaque semaine
- accepter ou refuser les demandes, voir le plan des sièges
- scanner les billets, démarrer et terminer le trajet

**Administrateur**

- suivre les voitures en route sur une carte, avec les prochains départs et le journal
- annuler un trajet, traiter les signalements, bloquer un compte

L'administrateur a son propre espace, avec ses pages et ses couleurs : le poste de contrôle. Tout y change en direct. Il marche sur un téléphone, et il prend tout l'écran sur un ordinateur.

![Le poste de contrôle de l'administrateur](docs/captures/17-administration-ordinateur.png)

## Ce qui est intéressant dans le code

| Idée | Où regarder |
| --- | --- |
| Un siège libéré à Berrechid est revendu jusqu'à Settat | `fn_places_libres` dans `database/02_programmes.sql` |
| La dernière place n'est jamais vendue deux fois | `reserver()` dans `backend/src/modules/reservations/reservations.service.ts` |
| La route la plus rapide est calculée avec Dijkstra | `backend/src/modules/reseau/dijkstra.ts` |
| Les écrans changent sans recharger (Socket.IO) | `backend/src/temps-reel.ts` et `mobile/src/session/TempsReel.tsx` |
| Chaque passager a sa place sur le plan des sièges | `mobile/src/utiles/sieges.ts` |
| Le journal réunit cinq tables en une seule requête | `lireJournal()` dans `backend/src/modules/admin/poste.service.ts` |
| Le panneau lumineux est écrit point par point, en binaire | `mobile/src/utiles/matrice.ts` |

## Les techniques

| Partie | Outils |
| --- | --- |
| Application mobile | React Native 0.88, Expo SDK 58, TypeScript, Expo Router, React Query |
| Serveur | Node.js, Express 5, TypeScript, Socket.IO, Zod |
| Base de données | MySQL 8 : 16 tables, 3 vues, 2 fonctions, 1 procédure, 4 triggers, 2 événements |
| Tests | Vitest et Supertest : 63 tests sur une vraie base MySQL |

## Démarrer

Il faut Git, Node.js 22.13 ou plus récent, et MySQL 8 démarré. Récupère d'abord le projet :

```bash
git clone https://github.com/aymenmaker/ghadi.git
cd ghadi
```

Puis, dans ce dossier :

```bash
npm run installer     # télécharge les bibliothèques
npm run configurer    # demande le mot de passe MySQL et crée la base
npm run backend       # démarre le serveur, à laisser ouvert
```

Puis, dans un deuxième terminal :

```bash
npm run mobile        # affiche un QR code à scanner avec Expo Go
```

La touche `w` ouvre l'application dans le navigateur, sans téléphone. Le guide complet pour Windows est dans [docs/installation.md](docs/installation.md).

### Comptes de démonstration

Le mot de passe est `Ghadi2026!` pour tous les comptes.

| Rôle | Adresse |
| --- | --- |
| Conducteur | `yassine@ghadi.test` |
| Passagère | `salma@ghadi.test` |
| Administrateur | `admin@ghadi.test` |

Les personnes et les trajets de démonstration sont inventés. Les dates sont calculées le jour de l'installation : `npm run bd` remet tout à neuf.

## Les dossiers

```
ghadi/
  database/    les quatre fichiers SQL, à ouvrir dans MySQL Workbench
  backend/     le serveur
    src/modules/   un dossier par sujet : trajets, reservations, avis…
    tests/         les tests automatiques
  mobile/      l'application React Native
    src/app/         les 31 écrans (un fichier = une adresse)
    src/composants/  les éléments d'interface
    src/api/         les appels au serveur
  docs/        l'installation, l'architecture et la base de données
```

## Vérifier

```bash
npm test                                   # les 63 tests du serveur
npm run typecheck --prefix backend         # les types du serveur
npm run typecheck --prefix mobile          # les types de l'application
```

Les tests utilisent leur propre base, `ghadi_test`. Les données de démonstration ne sont pas touchées.

La documentation de l'API, avec ses 55 adresses, est sur `http://localhost:4000/api/docs` quand le serveur tourne.

## Documentation

- [Installation sur Windows](docs/installation.md)
- [Architecture et algorithmes](docs/architecture.md)
- [Base de données](docs/base-de-donnees.md)

## Limites connues

- Le paiement se fait en espèces : il n'y a pas de paiement en ligne.
- Les notifications arrivent quand l'application est ouverte. Il n'y a pas de notification push.
- La position de la voiture est une estimation, calculée avec l'heure de départ. Il n'y a pas de GPS.
- Les distances et les durées entre les villes sont des valeurs approchées.
- La couleur d'une ville est celle de ses petits taxis. Pour sept villes, dont Berrechid et Settat, la couleur a été choisie pour l'application (voir `database/03_reseau_routier.sql`).
