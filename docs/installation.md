# Installer Ghadi sur Windows

Compte environ 20 minutes la première fois. Ensuite, deux commandes suffisent.

## 1. Vérifier les outils

Ouvre le menu Démarrer, écris `cmd` et appuie sur Entrée. Dans la fenêtre noire :

```bash
node -v
```

La réponse doit être `v22.13` ou plus, `v24.3` ou plus, ou `v26`. Sinon, installe la version LTS depuis [nodejs.org](https://nodejs.org).

Il faut aussi MySQL 8, celui que tu utilises avec MySQL Workbench. Pour vérifier qu'il tourne : touche Windows, écris « Services », cherche `MySQL80` ou `MySQL84` (le nom dépend de la version). L'état doit être « En cours d'exécution ».

> XAMPP et WAMP utilisent souvent MariaDB sur le même port. Si l'un des deux est ouvert, arrête son MySQL.

## 2. Ouvrir le projet

Si tu n'as pas encore le dossier `ghadi`, télécharge-le avec Git :

```bash
git clone https://github.com/aymenmaker/ghadi.git
```

1. Ouvre VS Code.
2. Fichier, puis Ouvrir le dossier, et choisis le dossier `ghadi`.
3. Terminal, puis Nouveau terminal.

Toutes les commandes suivantes s'écrivent dans ce terminal.

## 3. Installer

```bash
npm run installer
```

Cette commande télécharge les bibliothèques du serveur et de l'application. Il faut Internet. Quelques lignes `npm warn` sont normales.

À la fin, npm affiche peut-être « 19 vulnerabilities ». Elles viennent des outils internes d'Expo, pas du code du projet, et il n'existe pas encore de correction compatible.

> Ne lance pas `npm audit fix --force`, même si npm le propose. Cette commande remplacerait Expo par une ancienne version, et le projet ne marcherait plus.

## 4. Créer la base de données

### La façon rapide

```bash
npm run configurer
```

Le programme demande le nom et le mot de passe MySQL (les mêmes que dans Workbench). Il crée le fichier `backend/.env`, puis la base `ghadi` avec les données de démonstration.

### La façon manuelle, dans MySQL Workbench

1. Ouvre ta connexion dans Workbench.
2. Fichier, puis Open SQL Script, et ouvre `database/01_schema.sql`.
3. Clique sur l'éclair pour tout exécuter.
4. Fais la même chose avec `02_programmes.sql`, `03_reseau_routier.sql` et `04_donnees_demo.sql`, dans cet ordre.
5. Dans le dossier `backend`, copie `.env.example` sous le nom `.env`.
6. Dans `.env`, écris ton mot de passe après `BD_MOT_DE_PASSE=` et une phrase d'au moins 32 caractères après `JWT_SECRET=`.

Attention : `01_schema.sql` supprime la base `ghadi` si elle existe, puis la recrée.

### Voir le schéma dans Workbench

Database, puis Reverse Engineer. Choisis ta connexion, coche la base `ghadi`, et clique sur Next jusqu'à la fin. Workbench dessine le diagramme des 16 tables.

## 5. Démarrer le serveur

```bash
npm run backend
```

Tu dois voir « Ghadi est prêt », avec deux adresses ou plus. Laisse cette fenêtre ouverte.

La première fois, Windows demande si Node.js peut utiliser le réseau. Coche « Réseaux privés » et accepte, sinon le téléphone ne pourra pas se connecter.

Pour vérifier, ouvre `http://localhost:4000/api/docs` dans le navigateur : c'est la documentation de l'API.

## 6. Démarrer l'application

Ouvre un deuxième terminal (le bouton `+` dans VS Code) :

```bash
npm run mobile
```

### Sur un téléphone

1. Installe Expo Go depuis le Play Store ou l'App Store.
2. Connecte le téléphone et l'ordinateur au même Wi-Fi.
3. Android : ouvre Expo Go et scanne le QR code du terminal. iPhone : scanne-le avec l'appareil photo.

L'application trouve l'adresse du serveur toute seule. Sur l'écran de connexion, des boutons ouvrent directement les comptes de démonstration.

### Sans téléphone

Appuie sur `w` dans le terminal : l'application s'ouvre dans le navigateur.

Pour deux comptes en même temps, ouvre `http://localhost:8081` dans une fenêtre normale et dans une fenêtre privée.

## La version d'Expo Go

Le projet utilise Expo SDK 58. Expo Go n'accepte qu'une version à la fois, et les stores passent au SDK 59 début janvier 2027. Si Expo Go affiche « Project is incompatible with this version of Expo Go », mets le projet à jour :

```bash
cd mobile
npx expo install expo@^59.0.0 --fix
cd ..
npm run mobile
```

Cette mise à jour a été essayée : le code n'a pas besoin de changer.

Autre solution, sur Android seulement : installer l'ancienne version d'Expo Go depuis [expo.dev/go](https://expo.dev/go).

## Avant une présentation

Les dates de démonstration sont calculées le jour de l'installation. Juste avant de présenter, remets la base à neuf :

```bash
npm run bd
```

Un trajet part alors 40 minutes plus tard : tu peux scanner un billet et démarrer le trajet devant le jury. Cette commande efface les données ajoutées à la main.

## En cas de problème

| Ce que tu vois | Ce qu'il faut faire |
| --- | --- |
| « MySQL est arrêté » | Démarre le service `MySQL80` (ou `MySQL84`) dans les Services Windows. |
| « Le mot de passe MySQL est faux » | Corrige `BD_MOT_DE_PASSE` dans `backend/.env`, ou relance `npm run configurer`. |
| « La base « ghadi » n'existe pas » | Lance `npm run bd`. |
| « Le port 4000 est déjà utilisé » | Le serveur tourne déjà dans une autre fenêtre. Ferme-la. |
| Le téléphone affiche « Le serveur ne répond pas » | Voir la liste ci-dessous. |
| Le QR code ne s'ouvre pas dans Expo Go | Vérifie le Wi-Fi, puis la version d'Expo Go (voir plus haut). |
| `npm` n'est pas reconnu | Installe Node.js, puis ferme et rouvre VS Code. |
| PowerShell refuse d'exécuter `npm` | Dans VS Code, choisis « Command Prompt » à la place de PowerShell (la flèche à côté du `+`). |

Si le téléphone ne trouve pas le serveur :

1. Vérifie que `npm run backend` tourne toujours.
2. Vérifie que le téléphone et l'ordinateur sont sur le même Wi-Fi.
3. Autorise Node.js dans le pare-feu : touche Windows, « Autoriser une application via le Pare-feu », coche la colonne « Privé » pour Node.js.
4. Dans l'application, ouvre « Changer l'adresse du serveur » et écris l'adresse affichée par le serveur à la ligne « Sur le téléphone ».

Le Wi-Fi d'une école bloque souvent les appareils entre eux. La solution la plus sûre : active le partage de connexion du téléphone, connecte l'ordinateur à ce réseau, puis relance `npm run mobile`.

## Fabriquer un fichier APK

Un APK s'installe sur Android sans Expo Go. Il faut un compte gratuit sur [expo.dev](https://expo.dev). Le profil est prêt dans `mobile/eas.json`, mais cette étape n'a pas été essayée.

```bash
cd mobile
npx eas-cli@latest build --platform android --profile apk
```

Dans l'APK, l'adresse du serveur n'est pas devinée. Essaie de te connecter une première fois : le bouton « Changer l'adresse du serveur » apparaît, et tu peux l'écrire.
