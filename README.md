# F1 Friends 🏎️

Une application minimaliste et dynamique pour gérer les pronostics de Formule 1 entre amis, saison après saison (2026, 2027…).

L'application permet à chaque joueur de saisir ses pronostics (Top 10 Qualifs, Top 10 Course, et un pari spécial) pour chaque Grand Prix. Les données sont partagées entre tous les joueurs via Supabase, et un tableau de bord analytique permet de comparer les performances des joueurs par session (Expert Qualifs, Maître de la Course, etc.).

## 🛠️ Technologies Utilisées

- **Frontend** : Next.js (React), Tailwind CSS, Framer Motion, Recharts, canvas-confetti, html-to-image
- **App mobile** : Expo (React Native), dans [`mobile/`](mobile)
- **Backend & Base de Données** : Supabase (PostgreSQL)

## 🚀 Installation locale

1. **Cloner le dépôt et installer les dépendances** :
   ```bash
   npm install
   ```

2. **Configuration Supabase (Obligatoire)** :
   L'application nécessite une base de données Supabase pour sauvegarder les pronostics. Créez un projet sur [Supabase](https://supabase.com/), puis exécutez le contenu de [`supabase_schema.sql`](supabase_schema.sql) dans l'onglet **SQL Editor**. Il crée les quatre tables (`seasons`, `predictions`, `race_results`, `races`) et leurs règles d'accès.

   - Base existante créée avant les saisons : lancez [`migrations/2026-12-05-saisons.sql`](migrations/2026-12-05-saisons.sql) (sans risque pour la version déjà en ligne, toutes les données passent en 2026), déployez la nouvelle version, puis lancez [`migrations/2026-12-05-saisons-etape2.sql`](migrations/2026-12-05-saisons-etape2.sql) avant le premier prono 2027.
   - Base existante créée avant l'ajout des réactions émojis : lancez la migration indiquée en commentaire dans le script (`alter table predictions add column if not exists reactions ...`).
   - La table `seasons` doit contenir une ligne par saison, et la table `races` (calendrier) les Grands Prix de chaque saison (`season`, `round`, `name`, `date_string`, `race_start`, `quali_start`). Les horaires peuvent ensuite être ajustés depuis l'app via le bouton **Mettre à jour**.

3. **Variables d'Environnement** :
   Créez un fichier `.env.local` à la racine du projet. Copiez vos identifiants Supabase (trouvables dans *Project Settings > API*) :
   ```env
   NEXT_PUBLIC_SUPABASE_URL=votre_url_supabase_ici
   NEXT_PUBLIC_SUPABASE_ANON_KEY=votre_cle_anon_ici
   ```
   > ⚠️ **Note de Sécurité** : Le fichier `.env.local` est ignoré par Git (grâce au fichier `.gitignore`). Vos identifiants ne seront donc jamais publiés sur GitHub.

4. **Lancer le serveur de développement** :
   ```bash
   npm run dev
   ```
   L'application sera accessible sur [http://localhost:3000](http://localhost:3000).

## 📱 App mobile

L'app iOS et Android se trouve dans [`mobile/`](mobile). C'est un projet Expo séparé, avec ses propres dépendances, branché sur la même base Supabase que le site : un prono posé sur le téléphone apparaît sur le site, et inversement. Elle a trois onglets :

- **Pronostics** : compte à rebours, top 10 en glisser-déposer, pari spécial et historique des modifications. Hors saison, l'onglet montre les pronos de la saison terminée en lecture seule, et « Essayer la saisie » ouvre un GP fictif dont rien n'est envoyé.
- **Résultats** : la même page que l'accueil du site (champions, Wrapped, cartes joueurs, meilleurs par session, matrice des points, graphiques). Toucher une carte ouvre la fiche du joueur ; toucher un Grand Prix de la matrice ouvre son historique (résultat officiel, pronos de chacun, paris, réactions). Onglet d'ouverture quand la saison est terminée.
- **Palmarès** : champions, podiums et accès aux Wrapped.

Le Wrapped s'ouvre dans le navigateur, à l'adresse du site indiquée dans `mobile/src/site.ts`. La saisie des résultats, le calendrier et la clôture d'une saison se font toujours sur le site.

- **Design** : le site est la référence, l'app reprend sa police (Inter), ses couleurs, ses cartes et ses textes ; seule la disposition s'adapte au téléphone (règle détaillée dans [`CLAUDE.md`](CLAUDE.md)). Les valeurs du site sont dans [`mobile/src/theme.ts`](mobile/src/theme.ts), les réglages de texte dans `mobile/src/components/Text.tsx` et les éléments communs dans `mobile/src/components/ui.tsx`. Inter est intégrée à la compilation (`expo-font` dans `mobile/app.json`) : changer de police demande de recompiler l'app.
- **Code partagé** : l'app importe directement `src/lib` (joueurs, pilotes, saisons, barème, enregistrement) : les points sont calculés par le même code que sur le site. Ajouter un joueur ou une grille de pilotes vaut donc pour les deux, mais il faut recompiler et réinstaller l'app pour qu'elle en tienne compte. Seul le client Supabase est différent (`mobile/src/supabase.ts`, voir `mobile/metro.config.js`).
- **Brouillons** : une saisie pas encore enregistrée est gardée sur le téléphone, même si l'app se ferme. Un GP verrouillé affiche toujours la version enregistrée.
- **Rappels** : programmés sur le téléphone à partir du calendrier, 24 h et 2 h avant les qualifs, tant que le prono n'est pas complet. Un horaire modifié est pris en compte à la prochaine ouverture de l'app.
- **Lancer en développement** (Android Studio installé, téléphone branché ou émulateur ouvert) :
  ```bash
  cd mobile
  npm install
  cp .env.example .env   # puis y mettre les identifiants Supabase du .env.local
  npm run android
  ```
  Si Java n'est pas trouvé : `export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"`.
- **Créer le fichier d'installation Android** : `npm run apk` dans `mobile/`. L'APK est écrit dans `mobile/android/app/build/outputs/apk/release/app-release.apk` ; il s'envoie tel quel aux joueurs, qui doivent autoriser l'installation d'apps hors Play Store.
- **Dépendances** : `overrides` dans `mobile/package.json` impose des versions corrigées de `minimatch` et `css-select`, que `@expo/fingerprint` et `react-native-svg` demandent encore dans des versions vulnérables. À retirer quand ces deux paquets seront à jour. Ne pas lancer `npm audit fix --force`, qui peut rétrograder Expo.
- **iPhone** : pas encore compilée ni testée. Il faut un compte développeur Apple, et Xcode ou le service de compilation en ligne d'Expo.

## 🏁 Saisons

Toutes les données (calendrier, pronostics, résultats) sont rangées par saison. La page **Résultats** affiche la saison courante et propose des onglets pour revoir les saisons passées (`/?saison=2026`) ; la page **Palmarès** liste les champions.

- **Clôturer une saison** : une fois la dernière course partie et tous les résultats saisis, un bouton « Clôturer la saison » apparaît sur la page Résultats. Il sacre le premier du classement et fige le classement final dans `seasons`. La saison passe en lecture seule (plus de saisie de pronos, de résultats ni de réactions). Un lien « Rouvrir la saison » permet d'annuler une clôture faite par erreur.
- **Badge de champion** : après la clôture, le champion reçoit un badge doré à côté de son nom (classement, fiche joueur, matrice, paris, sélecteur des pronostics). Les titres s'additionnent d'une saison à l'autre (« 2 titres »), et le champion en titre porte la mention « Tenant du titre » pendant la saison suivante. Une saison passée n'affiche que les titres gagnés jusqu'à elle. Aucun badge tant qu'aucune saison n'est clôturée.
- **Wrapped de fin de saison** : après la clôture, le Wrapped de chaque joueur (`/wrapped/2026/carole`) est accessible depuis la page Résultats, le Palmarès et la fiche du joueur. La première visite de l'accueil après la clôture l'ouvre automatiquement (une fois par appareil) : directement celui du joueur mémorisé, sinon une fenêtre demande « Qui es-tu ? ». C'est un récap en stories animées (coup de génie, plus gros fail, chouchou, couronne, course au titre…) qui se termine par une carte à partager. Les slides sont choisies automatiquement à partir des données (voir [`src/lib/wrapped.ts`](src/lib/wrapped.ts)). Avant la clôture, `?apercu=1` à la fin de l'adresse permet de le voir avec les chiffres provisoires.
- **Égalité de points** : les joueurs sont ex aequo et partagent le rang ; à la clôture, tous les 1ers sont sacrés co-champions et reçoivent le titre. Les placements exacts, puis les paris gagnés, ne servent qu'à ordonner l'affichage (voir [`src/lib/scoring.ts`](src/lib/scoring.ts)).
- **Lancer une nouvelle saison** :
  1. Ajouter la grille des pilotes de l'année dans `TEAMS_BY_SEASON` ([`src/lib/f1-data.ts`](src/lib/f1-data.ts)). Sans grille déclarée, l'app reprend la plus récente.
  2. Dans le SQL Editor de Supabase, créer la saison puis son calendrier :
     ```sql
     insert into seasons (year) values (2027);
     insert into races (season, round, name, date_string, race_start, quali_start) values
       (2027, 1, 'Australie', '5-7 MARS', '2027-03-07T04:00:00Z', '2027-03-06T05:00:00Z');
       -- … une ligne par Grand Prix
     ```
  La nouvelle saison devient la saison courante dès que la précédente est clôturée.

## 👥 Joueurs

La liste des joueurs (nom, couleur, accords au féminin) se trouve dans [`src/lib/players.ts`](src/lib/players.ts) : c'est le seul fichier à modifier pour ajouter un joueur. Un joueur qui arrive en cours de route reçoit `since: 2027` (sa première saison) : il n'apparaît pas dans les saisons précédentes. Pour en renommer un, pensez aussi à mettre à jour `player_name` dans la table `predictions`, sinon ses anciens pronostics ne lui seront plus rattachés.

## 📝 Évolutions

### 2026-12-26

- Pronostics (site) : le formulaire affiche toujours le prono du Grand Prix et du joueur sélectionnés, même si les réponses de la base arrivent dans le désordre ; « Sauvegarder » reste désactivé tant que ce prono n'est pas chargé.
- Site : quand la lecture des pronos ou des résultats échoue, les pages Pronostics, Résultats et Wrapped affichent « Connexion impossible » et un bouton Réessayer, au lieu de données vides. Un formulaire vide ne peut donc plus écraser un prono ou un résultat déjà enregistré.
- Enregistrement d'un prono et réactions (site et app mobile pour les pronos) : rien n'est écrit si la version existante n'a pas pu être relue, pour garder l'historique et les réactions.
- Gestion des résultats : l'enregistrement attend que les données du Grand Prix sélectionné soient chargées.
- App mobile : design refait à l'identique du site sur tous les écrans (police Inter, majuscules, couleurs par session, cartes, dégradés, icônes, textes).
- App mobile, Résultats : retour des grandes cartes joueurs, des meilleurs par session, de la matrice des points, de la répartition des points et de l'indice de flair, dans le même ordre que sur le site.
- App mobile, Pronostics : bandeau du compte à rebours du site, historique des modifications, croix pour retirer un pilote.
- App mobile : flèches pour passer d'un Grand Prix à l'autre dans l'historique.
- Dépendances de l'app mobile : ajout de `expo-font` et `@expo-google-fonts/inter`.
- Maintenance : `CLAUDE.md` fixe la règle « le site est la référence de design de l'app mobile ».

### 2026-12-25

- Nouvelle app mobile (Expo, dossier `mobile/`) : choix du joueur au premier lancement, puis trois onglets, Pronos, Résultats et Palmarès. Testée sur Android, pas encore sur iPhone.
- App mobile, Pronos : top 10 en glisser-déposer, pari spécial, rappels 24 h et 2 h avant les qualifs ; hors saison, relecture de ses pronos et saisie d'essai.
- App mobile, Résultats et Palmarès : classement, fiches joueurs, course au titre, détail et réactions de chaque Grand Prix, champions par saison, accès aux Wrapped du site.
- App mobile : si le prono a été modifié ailleurs entre-temps, l'app prévient avant de l'écraser.
- App mobile : dépendances vulnérables remplacées par leurs versions corrigées (`npm audit` : 0 alerte), sans changement dans l'app.
- Maintenance : `mobile/` est exclu de TypeScript, d'ESLint et de Tailwind côté site ; les fichiers servis par le site ne changent pas.

### 2026-12-19

- Maintenance : suppression des images inutilisées du template Next.js (`public/*.svg`, `hero-bg.png`) et de calculs jamais affichés (pilotes favoris, nombre de GP joués exposé dans les stats, date envoyée en double à l'enregistrement d'un prono).
- Égalité de points : les joueurs partagent le rang, et les 1ers ex aequo sont tous sacrés champions (badge, Palmarès, Wrapped). La saison 2026 compte donc deux champions, François et Carole.
- Quand la base ne répond pas (réseau coupé, bloqueur de pubs ou protection anti-pistage du navigateur), l'app affiche « Connexion impossible » avec l'erreur et un bouton Réessayer, au lieu de demander à tort de lancer la migration des saisons.

### 2026-12-05

- Saisons : calendrier, pronostics et résultats sont rangés par année ; onglets sur la page Résultats pour revoir les saisons passées.
- Clôture de saison : bouton « Clôturer la saison » après le dernier GP, qui sacre le champion, fige le classement final et passe la saison en lecture seule.
- Nouvelle page Palmarès : champions de chaque saison, podiums et nombre de titres par joueur.
- Badge de champion à côté du nom, pour chaque saison clôturée (titres cumulés et mention « Tenant du titre » la saison suivante).
- Le trophée à côté du 1er du classement n'apparaît plus qu'une fois la saison clôturée (avant, il marquait le leader provisoire).
- Wrapped de fin de saison : récap de chaque joueur en 15 stories animées, accessible depuis la page Résultats après la clôture, avec une carte finale à partager en image.
- Wrapped : ouverture automatique à la première visite après la clôture, et accès depuis le Palmarès et la fiche joueur.
- Dépendances : ajout de `canvas-confetti` (confettis) et `html-to-image` (export de la carte du Wrapped).
- Départage des égalités au classement : placements exacts, puis paris gagnés.
- Correctif : un pari pas encore validé n'apparaît plus comme « Perdu » et ne compte plus dans le taux de réussite.
- Maintenance : calcul des points regroupé dans `src/lib/scoring.ts` (au lieu de trois copies), le tableau de bord charge les données une seule fois.
- Grille des pilotes déclarée par saison (`TEAMS_BY_SEASON`), joueurs rattachables à une saison (`since`).
- L'app s'appelle désormais « F1 Friends » (au lieu de « F1 2026 »).
- Base de données : nouvelle table `seasons` et colonne `season` sur `predictions`, `race_results` et `races` (migration en deux étapes dans `migrations/`).

### 2026-11-17

- Tableau de bord : après « Enregistrer les résultats », la page se met à jour sans repasser par l'écran de chargement, et l'historique des GP affiche tout de suite les paris validés.
- Historique des GP : les flèches suivent le calendrier (du premier au dernier GP) au lieu d'aller de 1 à 22 en dur.
- Joueurs : nom, couleur et accords au féminin regroupés dans `src/lib/players.ts`.
- Nettoyage : suppression du code et des styles inutilisés, et des dépendances `dotenv`, `@supabase/ssr`, `clsx` et `tailwind-merge`.
- README : l'installation renvoie vers `supabase_schema.sql` au lieu d'une copie du SQL qui n'était plus à jour.
