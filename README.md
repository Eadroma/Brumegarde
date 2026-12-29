# Brumegarde · Sans Foi ni Roi

Jeu de plateau pour **3 à 6 joueurs**, en solo ou en réseau local. Affronte les créatures des cinq territoires et décide quand rompre un pacte. Les robots complètent les sièges disponibles.

[Jouer en ligne](https://brumegarde.eadroma.dev) · [Guide de jeu](docs/Guide.md) · [Règles V18](pages/Regles.html) · [Catalogue des 134 cartes](pages/Cartes.html)

## Démarrer en local

Installe Node.js 22.18 ou ultérieur et npm, puis lance ces commandes à la racine du dépôt.

```bash
npm ci
npm run build
npm start
```

Ouvre [localhost sur le port 8787](http://localhost:8787) et choisis « Jouer en solo ». Les ressources sont incluses. Aucun secret, compte Redis ou original privé n’est nécessaire. Après compilation, le solo fonctionne aussi en ouvrant `pages/index.html`.

Le serveur écoute sur toutes les interfaces IPv4. Réserve-le à un réseau privé de confiance. Les parties réseau sont enregistrées dans `.parties-v18/` à la racine et expirent après douze heures d’inactivité. Les anciennes données V16 et V17 restent séparées.

## Architecture et décisions

| Couche       | Point d’entrée                                       | Responsabilité                                                                      |
| ------------ | ---------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Moteur       | [engine/rules.mts](engine/rules.mts)                 | Appliquer une décision, calculer les choix légaux et filtrer les mains privées.     |
| Interface    | [src/main.tsx](src/main.tsx)                         | Afficher la table React et restaurer le solo.                                       |
| Laboratoire  | [src/statistics/worker.ts](src/statistics/worker.ts) | Simuler par lots sans bloquer le plateau.                                           |
| Réseau local | [server/local.mts](server/local.mts)                 | Servir les fichiers autorisés et persister les salons.                              |
| HTTPS        | [api/table.ts](api/table.ts)                         | Vérifier origine et cookies avant les mises à jour atomiques dans [cloud/](cloud/). |
| Livraison    | [scripts/delivery.mts](scripts/delivery.mts)         | Contrôler les chemins et copier les fichiers des [trois manifestes](livraison/).    |

Les deux serveurs partagent [la logique des sièges](engine/table.mts). Le client reçoit une vue adaptée au joueur. Les tirages du moteur utilisent une graine reproductible, tandis que les jetons de session sont créés côté serveur. Les accès Redis restent dans la fonction HTTPS.

Le socle TypeScript strict est décliné pour le moteur sans DOM, le navigateur, le Web Worker et NodeNext. Un cinquième projet isole les tests et les outils qui pilotent le navigateur afin que le serveur et l’API restent sans DOM. Les imports ESM explicites permettent à Node de lancer les outils TypeScript directement. Esbuild produit les bundles destinés au navigateur. Les cartes et règles déjà générées restent disponibles si les originaux privés manquent.

Les pages, icônes et images résident dans `pages/`. Le serveur local et le lot public conservent les chemins historiques, notamment `/Cartes.html`, `/Regles.html`, `/cartes/` et `/dist/`. Les fichiers npm et les configurations partagées restent à la racine. Vercel découvre la fonction dans `api/` et réécrit `/table` vers `/api/table`. La [recette HTTPS](docs/Deploiement-Vercel.md) détaille les validations de préproduction restantes.

## Développement

La compilation crée le dossier `pages/dist/`, absent du dépôt. Pour modifier le jeu, utilise Node.js 22.18 ou ultérieur depuis le dossier Brumegarde.

```bash
npm ci
npm test
npm start
```

### Contribuer

Chaque pull request, y compris depuis un fork, et chaque envoi sur `main` lancent deux contrôles Ubuntu indépendants. La CI utilise Node.js 24.24.0, `npm ci --include=dev --ignore-scripts --no-audit` et Chrome. Pour reproduire les parcours navigateur sous Linux, définis `CHROME_BIN` avec le chemin de Chrome ou Chromium.

- **Jeu** — lance `npm run format:check` (Prettier), `npm run lint` (couverture TypeScript), `npm run test:complet` puis `bash tests/relaunch.sh`. Le build inclut `npm run typecheck` avec TypeScript strict et détection des paramètres et variables inutilisés.
- **Public** — depuis un clone neuf, lance `node tests/delivery.mts`, `npm run build:public` puis `node scripts/secure-browser.mts`. La CI compare aussi le dossier public avec celui compilé dans une copie Vercel isolée. Aucun service distant ni secret de jeu requis.
- Après ajout ou suppression de fichiers, mets à jour `livraison/github.txt` selon les fichiers indexés par Git. Vérifie séparément `.vercelignore`, `livraison/vercel.txt` et `livraison/public.txt`. Seuls les fichiers destinés au navigateur doivent entrer dans ce dernier lot. Ne versionne ni sauvegardes ni originaux privés.

### Développement local

- `npm run dev` recompile le client à chaque modification. Actualise le navigateur après chaque compilation. Relance le serveur après un changement du moteur partagé. Termine par `npm run build` pour reconstruire la version optimisée.
- `src/main.tsx` compose les écrans React. Le dossier `src/board` regroupe plateau, décisions, joueurs et animation des événements. Les cartes et la loupe sont dans `src/components`.
- `src/session` pilote les sauvegardes, commandes réseau et délais en solo. `src/statistics` gère les séries dans le navigateur.
- `engine/rules.mts` applique les règles et filtre les vues par joueur. `engine/model.mts` définit les types de l’état et de la vue. Les calculs des équipements et des défenses sont dans `engine/equipment.mts` et `engine/defenses.mts`. `engine` contient le catalogue, les décisions des robots, les événements publics et les simulations en TypeScript. Seules les données publiques entrent dans les événements.
- `server/local.mts` héberge les tables et contrôle les commandes. `scripts/build.mts` produit le client et les portraits locaux sans CDN.

## Vérification et maintenance

- `npm run test:cloud` contrôle les commandes et les conflits avec un stockage simulé en mémoire. Dans une copie isolée sans dossier public existant, `npm run build:public && node scripts/secure-browser.mts` vérifie le parcours HTTPS de Chrome par interception locale.
- Avec les originaux locaux, `npm run catalogue` reconstruit Cartes.html et Regles.html à partir du moteur, des illustrations et du règlement Markdown.
- `npm test` compile le projet puis vérifie le moteur, le plateau simulé, les sauvegardes, les vues privées et les routes HTTP en mémoire. Les tests incluent 50 × 24 combinaisons défi–équipement, la reprise de six sessions après cinq heures simulées et les choix simultanés du pacte. Ils ne couvrent pas tous les enchaînements possibles ni le rendu du navigateur.
- `node scripts/lan-tabs.mts` vérifie dans un seul profil Chrome la reprise de deux sièges LAN et mesure le contraste du panneau personnel. Les captures bureau et mobile sont enregistrées dans `resultats/visuel/onglets` ou dans le dossier passé en argument.
- `node scripts/visuel.mts` lance Chrome avec Playwright dans un profil temporaire. Le script utilise le module `playwright-core` installé par npm ci et le binaire `/opt/google/chrome/chrome` (modifiable par `CHROME_BIN`). Il contrôle les six ultimes, les quatre pactes et six contextes isolés sur un serveur de test temporaire, dont une tablette tactile simulée. Il enregistre les captures et mesures dans `resultats/visuel/`. Avec `--watch`, il recommence après chaque compilation pendant quinze minutes au maximum. Les mains et les ressources des parties de démonstration sont imposées pour tester l’encombrement et ne servent pas à mesurer l’équilibrage.
- `node scripts/simulate.mts 300` recalcule les CSV du dossier `resultats/v18`. Les tests de référence utilisent la série à 300 parties par taille.
- `npm run test:profils` contrôle les trois niveaux à chaque taille. `npm run test:complet` enchaîne les tests, 720 parties de robots et les contrôles Chrome du plateau et des statistiques (historique, stockage et reprise).
- Le contrôle de référence de la Rancune est [rancune.json](tests/rancune.json). Après validation d’un changement de règles, comparer cette copie à la sortie locale de `node scripts/reference.mts` dans `resultats/v18`.

## Refaire une partie solo

Dans « Paramètres de test en solo », indique une graine entière de 0 à 4 294 967 295. Avec les mêmes personnages, profils, places et cette graine, les adversaires, les pioches et l’initiative de départ sont identiques. La graine apparaît dans le menu Brumegarde et dans le bilan. Laisse le champ vide pour une nouvelle graine aléatoire. Les prix expérimentaux de 6, 10 ou 12 or et le taux de trahison commun de 25 % sont facultatifs. Les réglages sont mémorisés dans le navigateur et n’affectent pas le salon partagé.

## Préparer une livraison locale

Utiliser des destinations neuves hors du projet. Les commandes suivantes ne publient rien.

```bash
node scripts/prepare.mts github ../Brumegarde-github
node scripts/prepare.mts vercel ../Brumegarde-vercel
```

[GitHub](livraison/github.txt) comprend le code, la documentation et les tests. [Vercel](livraison/vercel.txt) contient les entrées de compilation et la fonction. Dans cette seconde copie, lancer `npm ci` puis `npm run build:public`. Seuls les [fichiers statiques énumérés](livraison/public.txt) doivent entrer dans le dossier public. La fonction est fournie séparément dans `api`.

Examiner les changements de listes à chaque ajout. Contrôler les secrets et les métadonnées des fichiers retenus avant tout envoi. Les listes excluent notamment les originaux, les captures et les données de partie. Les fichiers d’exclusion apportent une protection supplémentaire. Garder les identifiants de service dans la configuration serveur.

## Droits et dépendances

**Jeu propriétaire.** Le jeu personnel est autorisé selon la [licence](LICENSE.txt). Les droits accordés par les conditions de GitHub, dont les forks publics sur GitHub, les exceptions légales et les [licences tierces](docs/THIRD-PARTY.txt) restent applicables. Voir [la provenance du matériel](docs/NOTICE.md) et [les dépendances](docs/DEPENDANCES.md).
