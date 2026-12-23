# Architecture et algorithmes

## Vue d'ensemble

![Architecture en trois parties](schemas/architecture.png)

L'application ne parle jamais directement à MySQL. Elle passe par le serveur, qui vérifie les droits et les données.

## Le chemin d'une demande

Exemple : Salma touche « Envoyer ma demande ».

1. L'écran appelle `POST /api/reservations` avec son jeton de connexion.
2. La route vérifie le jeton, puis les données avec un schéma Zod (`backend/src/route.ts`).
3. Le service `reserver()` applique les règles, dans une transaction MySQL.
4. Le serveur répond. En même temps, Socket.IO prévient le téléphone de Yassine.
5. React Query recharge ce qui a changé : l'écran de Yassine montre la demande, sans rien toucher.

## Les cas d'utilisation

![Cas d'utilisation](schemas/cas-utilisation.png)

## La vie d'une réservation et d'un trajet

![États d'une réservation et d'un trajet](schemas/etats.png)

## Le serveur

Chaque sujet a son dossier dans `backend/src/modules`, avec les mêmes fichiers :

| Fichier | Rôle |
| --- | --- |
| `….routes.ts` | les adresses, l'accès demandé, le schéma des données |
| `….schemas.ts` | ce qu'une donnée doit respecter (Zod) |
| `….service.ts` | les règles et les requêtes SQL |

Les fichiers communs :

| Fichier | Rôle |
| --- | --- |
| `route.ts` | ajoute à chaque route le contrôle d'accès, la validation et la documentation |
| `bd.ts` | les requêtes préparées et les transactions |
| `regles.ts` | tous les nombres du projet : prix au kilomètre, durées, limites |
| `securite.ts` | mots de passe, jetons, codes des billets |
| `temps-reel.ts` | les salons Socket.IO |
| `erreurs.ts` | transforme chaque erreur en message clair |

La documentation `/api/docs` est fabriquée à partir des routes : elle est toujours à jour.

## Trois algorithmes

### 1. La route la plus rapide : Dijkstra

Fichier : `backend/src/modules/reseau/dijkstra.ts`

Les villes sont les sommets d'un graphe. Les routes sont les arêtes. Le poids d'une arête est sa durée en minutes.

L'algorithme part de la ville de départ. À chaque tour, il prend la ville non visitée la plus proche en temps. Puis il regarde si, en passant par elle, on arrive plus vite chez ses voisines. Il s'arrête quand il atteint l'arrivée.

Pourquoi des minutes et pas des kilomètres ? L'exemple de Fès vers Marrakech le montre :

| Chemin | Distance | Durée |
| --- | --- | --- |
| Par l'autoroute : Rabat, Berrechid, Settat | 524 km | 6 h 15 |
| Par la montagne : Ifrane, Khénifra, Béni Mellal | 488 km | 7 h 50 |

Dijkstra choisit l'autoroute : plus longue, mais plus rapide.

Le chemin donne aussi la liste des villes traversées. C'est elle qui permet de prendre des passagers en route.

### 2. Les places libres, morceau par morceau

Fichier : fonction `fn_places_libres` dans `database/02_programmes.sql`

Un trajet Casablanca, Berrechid, Settat a deux morceaux de route. Exemple avec 3 sièges :

| Passager | Casablanca à Berrechid | Berrechid à Settat |
| --- | --- | --- |
| Salma | assise | descendue |
| Fatima Zahra | pas encore montée | assise |
| Adam | assis | assis |
| **Places prises** | **2** | **2** |

Trois passagers, mais jamais plus de deux en même temps : il reste une place partout. Le calcul garde le morceau le plus rempli et le retire du total.

Le prix suit la même idée : 30 DH pour 71 km, donc 16 DH pour les 38 premiers kilomètres.

![Le plan des sièges](captures/09-plan-des-sieges.png)

### 3. Un siège pour chaque passager

Fichier : `mobile/src/utiles/sieges.ts`

Pour dessiner le plan, il faut donner un siège à chacun avec le moins de sièges possible. C'est une coloration de graphe d'intervalles. On prend les passagers dans l'ordre de montée, et on donne à chacun le premier siège libre. Pour des intervalles, cette méthode simple donne toujours le meilleur résultat.

## La dernière place

![Deux demandes à la même seconde](schemas/sequence-reservation.png)

Sans protection, deux demandes pourraient lire « il reste 1 place » en même temps et réussir toutes les deux. `SELECT … FOR UPDATE` verrouille la ligne du trajet : la deuxième demande attend, puis recompte.

Un test le vérifie : douze personnes réservent la dernière place à la même seconde. Une seule réussit. Si on enlève le verrou, le test échoue.

Toutes les actions verrouillent dans le même ordre : le trajet, puis la personne. Avec deux ordres différents, deux transactions pourraient s'attendre sans fin.

## Le temps réel

Fichiers : `backend/src/temps-reel.ts` et `mobile/src/session/TempsReel.tsx`

- Chaque personne connectée a un salon privé. Ses notifications arrivent sur tous ses appareils.
- Chaque discussion a un salon, ouvert seulement au conducteur et aux passagers du trajet.
- Le serveur envoie peu de choses : « ce trajet a changé ». L'application recharge alors les données par l'API. Il n'y a qu'un seul endroit où les droits sont vérifiés.
- L'administrateur a son propre salon. À chaque inscription, réservation ou départ, le serveur y envoie un signal : le poste de contrôle se met à jour tout seul.
- Après une coupure, le téléphone se reconnecte et recharge ce qu'il a manqué.

## Le poste de contrôle

Fichiers : `backend/src/modules/admin/poste.service.ts` et `mobile/src/app/admin/index.tsx`

L'administrateur ne cherche pas de voiture : il surveille. Son espace ne ressemble donc pas à celui des étudiants. Il a ses pages (Contrôle, Trajets, Étudiants, Signalements, Compte), un en-tête jaune et des lignes sur toute la largeur.

- **Le panneau lumineux** imite ceux des autoroutes. Chaque lettre fait 5 points sur 7, écrits en binaire dans `mobile/src/utiles/matrice.ts`. Une ligne passe en jaune quand il y a quelque chose à faire.
- **La carte du trafic** montre les trajets du jour. Une route est plus épaisse si plus de voitures y passent. La requête joint chaque étape avec la suivante, puis compte.
- **Les voitures en route** sont placées avec l'heure de départ et les minutes de chaque étape. C'est une estimation, pas un GPS.
- **Le journal** réunit cinq tables avec `UNION ALL`. Les départs et les arrivées viennent de `journal_statuts`, remplie par un trigger.

## La sécurité

| Risque | Protection |
| --- | --- |
| Vol de la base | Les mots de passe sont hachés avec bcrypt. Les jetons de longue durée sont hachés avec SHA-256. |
| Injection SQL | Requêtes préparées partout. Un test essaie `' OR '1'='1` sur la connexion. |
| Vol d'un jeton | Le jeton d'accès dure 15 minutes. Le jeton de renouvellement change à chaque utilisation. |
| Essais de mots de passe | 20 échecs au maximum par quart d'heure. |
| Compte deviné | Même réponse et même durée si l'e-mail n'existe pas. |
| Données privées | Le téléphone et la plaque ne sont visibles qu'après la confirmation. L'administrateur les voit aussi. |
| Pages de l'administrateur | Le serveur vérifie le rôle à chaque demande : cacher un bouton ne suffit pas. |
| Jetons sur le téléphone | Ils sont dans le coffre du système (Keychain ou Keystore). |

## L'application

- **Navigation** : Expo Router. Un fichier dans `src/app` est une adresse. Les groupes `(accueil)`, `(onglets)` et `admin` sont protégés : on ne peut pas ouvrir l'accueil sans être connecté, et un étudiant qui écrit l'adresse `/admin` revient à son accueil.
- **Données** : React Query garde les réponses en mémoire. `useAction` dit quelles données recharger après chaque action.
- **Heure** : une seule horloge pour toute l'application (`src/utiles/horloge.ts`). « Dans 25 min » reste juste sans recharger.
- **Apparence** : la règle est « une couleur vive = une ville ». La couleur est celle des petits taxis : rouge à Casablanca, bleu à Rabat, ocre à Marrakech. Le reste est gris, blanc ou noir. Les panneaux et le billet reprennent les panneaux et les bornes du bord des routes. Le jaune montre ce qui demande une action : c'est aussi la couleur de l'administrateur.
- **Accessibilité** : chaque bouton a un texte pour les lecteurs d'écran, et le mode nuit suit le réglage du téléphone.
