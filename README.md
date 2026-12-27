# Sans Foi ni Roi — Brumegarde

**Jeu propriétaire.** Le jeu personnel est autorisé selon la [licence](LICENSE.txt). Les droits accordés par les conditions de GitHub, dont les forks publics sur GitHub, les exceptions légales et les [licences tierces](THIRD-PARTY.txt) restent applicables. Voir [la provenance du matériel](NOTICE.md) et [les dépendances](DEPENDANCES.md).

Depuis une copie des sources, utiliser Node.js 22.18 ou ultérieur puis `npm ci`, `npm run build` et `npm start`. Les pages et illustrations nécessaires sont incluses. Les originaux privés et les sauvegardes restent hors livraison. Les fichiers compilés sont produits localement.

Version de test V18 pour 3 à 6 joueurs. [Jouer en ligne](https://brumegarde.eadroma.dev) · [Règlement intégral](Regles.html) · [134 cartes](Cartes.html).

La V18 ouvre des sauvegardes et historiques distincts. Les données V17 et V16 restent intactes. Commence une nouvelle partie pour appliquer les nouvelles règles. Après mise à jour, relance le serveur et recharge les navigateurs. [Déploiement sur Vercel](Deploiement-Vercel.md).

**Départ rapide.** « Jouer en solo » lance directement une table de six avec cinq IA. Les portraits et la sélection de trois à six places restent disponibles. En réseau, choisir de un à autant d’humains que de places. Les IA complètent la table dès la dernière confirmation.

[Inventaire avant diffusion](NOTICE.md) · [Recette HTTPS et stockage partagé](Deploiement-Vercel.md)

## Choisir les adversaires

De 3 à 5 places, clique sur les portraits sous « Adversaires » pour sélectionner les robots. Clique à nouveau pour retirer un choix. Le jeu tire les autres au hasard sans doublon. En réseau, l’hôte réserve les robots dans l’ordre choisi après avoir fixé le nombre d’humains. Les invités ont priorité sur les derniers robots. À six, tous les personnages participent.

Ouvre « Personnalité des robots » pour régler le niveau et la stratégie de chaque adversaire potentiel. Découverte accepte parfois un achat manqué ou une cible aléatoire. Normal tient compte des risques et de la confiance. Expert évite davantage d’aider un rival proche de la victoire et privilégie les derniers artefacts. Ces appellations décrivent les décisions des robots. Leur classement par force reste à mesurer.

Les plans mixte, solo, alliance, sac, équipement, entraînement et bluff orientent les choix. En mode bluff, un robot peut annoncer une autre origine lorsqu’il propose une moitié. Chaque robot se souvient des pactes et des échanges auxquels il a participé. Les réglages de l’hôte s’appliquent en réseau. Un robot remplaçant utilise le profil de son personnage.

## Relancer sous Linux avec systemd

Depuis le terminal du PC hôte, arrête une fois le serveur précédent si le port 8787 est déjà occupé. Puis lance la commande suivante.

```bash
cd ~/Work/Brumegarde
./Relancer.sh
```

Le script démarre ou redémarre le service temporaire `brumegarde.service` de la session utilisateur, vérifie la réponse HTTP et demande au navigateur d’ouvrir le jeu. Le terminal peut ensuite être fermé. Ce service ne démarre pas automatiquement à la connexion. Pour l’arrêter, utilise `systemctl --user stop brumegarde.service`. Pour consulter les messages du serveur, utilise `journalctl --user -u brumegarde.service -n 30`. Le script `Jouer.sh` reste disponible pour un lancement au premier plan.

## Jouer seul

Ouvre [index.html](index.html) dans Chrome. Choisis un personnage et une table de 3 à 6 places, puis clique sur le bouton doré. Les robots jouent automatiquement. En solo, choisis Lent, Normal ou Rapide et utilise Pause pour lire les cartes. À vitesse normale, les décisions sont espacées de 1,2 à 2,45 secondes selon l’action. Sur le réseau local, le serveur impose la même cadence normale à tous les joueurs. Les simulations ne temporisent jamais les robots. L’accueil interrompt le solo. Le navigateur conserve la dernière partie dans son stockage local si celui-ci est autorisé. Rouvre le jeu à la même adresse dans le même navigateur pour la retrouver.

## Jouer ensemble sur le réseau local

Utilise Node.js 22.18 ou ultérieur. Les appareils doivent pouvoir communiquer sur le même réseau privé. Lance le jeu avec Relancer.sh ou garde Jouer.sh ouvert au premier plan.

1. L’hôte choisit son personnage, le nombre total de places de 3 à 6, puis le nombre de joueurs humains de 1 à 6 dans « Table privée ». Pour une partie sans robots, sélectionne autant d’humains que de places.
2. Crée la table et partage le lien privé. Si plusieurs adresses sont indiquées, prends celle du réseau des invités. Le lien préremplit le code. L’invité choisit un personnage libre et clique sur « Rejoindre ».
3. Chaque joueur clique sur « Je suis prêt ». Le dernier accord lance la partie quand tous les humains sont connectés. Avant le départ, l’invité peut libérer sa place. L’hôte peut libérer celle d’un invité déconnecté depuis plus de 15 secondes.
4. Si une personne se déconnecte en jeu pendant plus de 15 secondes, la table attend. Le premier siège humain encore connecté peut confier le personnage à un robot. Le joueur reprend automatiquement le contrôle depuis son navigateur habituel en revenant à la même adresse avec « Retrouver ma table ». En LAN HTTP, garde un onglet par siège. Chaque onglet retrouve son propre personnage après actualisation. Un nouvel onglet sans siège mémorisé propose le dernier accès partagé du navigateur pour cette origine. Après fermeture des onglets, seul ce dernier accès reste garanti pendant la validité de la session. Ces onglets partagent un même profil et ne garantissent pas la confidentialité entre joueurs. En HTTPS, un seul siège par navigateur et par table reste autorisé.
5. En cas d’échec, vérifie le réseau invité et le pare-feu local du port 8787. Un autre port se choisit avec `PORT=8790 ./Jouer.sh`.

Les parties réseau sont enregistrées dans le dossier caché `.parties-v18/` de l’hôte. Après 12 heures d’inactivité, le serveur les supprime à son nettoyage ou au prochain lancement. Le fichier contient les mains et les accès privés. Ne le partage pas. Le serveur HTTP écoute sur toutes les interfaces IPv4 pour le réseau local de confiance. Ne l’expose pas à Internet. Les données transitent en clair. Le mode HTTPS utilise un autre serveur et un cookie protégé. Il attend une validation en préproduction.

## Observer, apprendre et rejouer

- Dans le salon, « Apprendre à jouer » lance un exercice guidé indépendant. « Observer » joue une table de robots sans toucher au solo sauvegardé. Le nombre de places et les paramètres de test du salon sont pris en compte.
- Sur le Wi-Fi, toute personne connaissant le code privé peut suivre la partie une fois la partie lancée. Entre le code et clique sur « Observer par code ». Le spectateur n’a aucune main, ne consomme aucun siège et ne valide aucune action.
- Ouvre « Son » pour activer la musique et les effets synthétisés. Les volumes Musique, Effets et Ambiance sont enregistrés séparément. Chaque défi déclenche une scène sonore associée au territoire, avec un fondu à la fin de la rencontre. Le son reste coupé par défaut au chargement.
- La chronique alterne les dernières décisions et le journal. « Revoir la partie » sur l’écran de victoire permet de parcourir les décisions publiques à son rythme. Le salon conserve la dernière partie terminée dans ce navigateur, y compris si tu en étais spectateur. Les sauvegardes antérieures à la mise à jour commencent leur historique à la reprise.

## Carnet de tests

Ouvre la chronique en jeu pour enregistrer des notes privées et numéroter la manche. Après la victoire, l’onglet Statistiques conserve les bilans dans ce navigateur jusqu’à effacement des données ou saturation du stockage. Exporte régulièrement le JSON du carnet, qui inclut les notes. Les observations et simulations ne créent pas de fiche.

Le carnet suit l’or, le total des statistiques permanentes et le nombre public de moitiés après chaque tour. Les courbes de durée et les cinq plus longues attentes de 30 secondes ou plus incluent pauses et déconnexions. Les anciennes sauvegardes peuvent manquer de mesures. Les parties de même taille sont comparées à la série sélectionnée, sans corriger les différences de profils, de prix ou de variantes. Les alertes sur les cartes peu jouées ou associées aux victoires proviennent des simulations et restent exploratoires.

## Statistiques personnelles

Depuis le salon, le menu de la table ou la victoire, choisis **Statistiques**. Le retour conserve la partie. Solo et Réseau séparent les bilans de ce navigateur. Tous les sièges comptent, robots compris. La moyenne porte sur les parties terminées avec une relecture complète, de la création de la partie à la victoire, pauses et déconnexions incluses. Le moteur arrondit chaque durée à la seconde. La date affichée est celle du début. Aucune estimation à partir des anciens carnets.

Les quatre actions principales comprennent les défis révélés, même sans partenaire. La liste des cartes Action compte les cartes jouées, défenses et Rancune révélée comprises. Un défi est tenté à la dernière validation des dés et réussi si le total dépasse le seuil, indépendamment du partage du butin. Un duo compte une fois. Les cinq défis légendaires sont regroupés sous « Boss ». Une absence de tentative ne donne aucun taux.

Les bilans restent dans IndexedDB sur cet appareil jusqu’à effacement ou éviction par le navigateur. Tous les utilisateurs du même profil peuvent les consulter. **Effacer les statistiques des deux modes** conserve le carnet séparé, les notes, les relectures et les sauvegardes. Une clé par bilan effacé reste dans IndexedDB pour éviter sa réapparition à la reprise. Elle comprend le mode et un identifiant public aléatoire ou, pour une ancienne partie, son instant de début. Une partie abandonnée, observée, simulée ou dont la relecture est incomplète ne produit pas de bilan.

## Simuler depuis l’onglet Statistiques

Ouvre le jeu et choisis **Statistiques** puis **Laboratoire et carnet**. Les simulations fonctionnent aussi en ouvrant directement index.html. En réseau, redémarre le serveur après la mise à jour pour servir les nouveaux scripts. Le calcul se fait dans le navigateur, sans modifier la partie jouée. Si une table est ouverte, elle continue pendant les essais et peut attendre ta réponse.

1. Choisis 3 à 6 joueurs et entre 1 et 10 000 parties par version. Un multiple de 6 équilibre les présences de chaque personnage dans les scénarios ordinaires.
2. Sélectionne les profils, la première graine et les prix. Les trois profils « table » appliquent les nouveaux niveaux à tous les sièges. Le profil mixte conserve les stratégies de référence. Tous les profils appliquent la nouvelle fenêtre de la Rancune. Lance la série. La pause permet de reprendre. Arrêter conserve les parties calculées.
3. Examine les taux de victoire par présence et le filtre des défis par personnage. Les six dernières séries sont comparables dans l’historique de ce navigateur. Clique sur une série pour rétablir ses paramètres et exporter le bilan CSV.
4. Pour mesurer l’effet du prix du sac, commence par 300 parties à quatre, graine 1001, profils habituels et prix V18. Relance en changeant seulement le prix du sac de 8 à 10. Compare les manches moyennes et les achats au sac par partie.

Coche « Comparer A et B » pour simuler les deux versions sur la même rotation de sièges et les mêmes graines. Par défaut A suit la V18 et B reprend tes réglages. Les variantes sont réservées au laboratoire. On peut modifier les seuils, les gains en or pairs, les sanctions de chaque défi, les caractéristiques initiales, les prix et les modèles présents dans chaque paquet. Les deux moitiés de récompense restent inchangées. Chaque territoire conserve au moins un défi et la distribution initiale exige deux Actions par joueur. Les retraits se font après le mélange afin de conserver le tirage d’initiative.

Le premier joueur est celui qui remporte l’initiative. Le siège 1 désigne le robot dont on évalue la stratégie. Les moyennes excluent les parties inachevées de chaque version. Compare donc aussi leurs nombres. Les signaux sur les cartes décrivent des associations avec les victoires et les habitudes des robots. Ils suggèrent des expériences et ne mesurent pas un effet causal. Le fichier CSV présente B puis A, avec leurs réglages. Exemple à quatre joueurs avec un entraînement à 5 ou 4 or (archive locale).

Les robots peuvent négocier entre eux et avec les joueurs. La limite technique de chaque simulation est de 200 manches ou 30 000 décisions. Les parties inachevées sont décomptées séparément. Les bilans des simulations sont indépendants des résultats de parties humaines.

## Cartes et règles V18

Dans le [catalogue](Cartes.html), les 50 défis sont suivis des Actions et des équipements. Le lien [Fiches et plateaux à imprimer](Cartes.html#remplacements) isole pour impression les deux nouveaux rectos, six versos communs et les plateaux de Zikk et Torgal. Le [règlement consolidé](Regles.html) garde la sanction compensatoire V17.

Zikk sélectionne un adversaire admissible, puis la moitié à recevoir et enfin celle à céder. Son ultime est engagé au moment de la consultation et ne peut pas être annulé. Les autres joueurs ne voient pas les types échangés. Torgal peut recevoir 8 or une fois pendant son tour.

Lors d’un défi échoué, applique les réductions de Grobalde et de l’armure puis paie tout ce qui peut l’être. Chaque participant auquel il manque encore une ressource choisit une seule statistique permanente à diminuer de 1. Le minimum est 1. Les attaques ne déclenchent pas cette sanction. La fiche du personnage et le mémo du tour sont consultables sur le plateau personnel. Les portraits et mémos proviennent du PDF de matériel V18. La table numérique conserve les cinq piles et leurs réserves.

Les documents fournis sont conservés dans un dossier local privé. Les illustrations et les fiches du dossier cartes/v16 viennent des PDF. Les 52 modèles d’Actions existent en 60 exemplaires. Chaque équipement est unique. Les noms, statistiques, modes et sanctions des défis viennent du PDF V2. Les seuils de la section 05 de la V18 priment sur les anciens chiffres imprimés.

Choisis une carte dans ta main puis sa cible ou son dé si demandé. Survole une carte ou utilise Tab pour la lire en grand. Sur écran tactile, touche la loupe d’une carte jouable ou la face d’une carte inactive. Ferme l’aperçu avec Échap ou la croix. Les animations respectent le réglage de réduction des mouvements du système. Une défense compatible est proposée avant l’effet adverse. Les sabotages restent indiqués auprès de leur victime. La V18 permet à Ploom de cumuler son passif avec un Bonus en défi de Chance pendant son tour.

## Première partie

- Sur téléphone, utilise **Jeu**, **Marché** et **Ma fiche** pour changer de vue sans utiliser ton tour. Après un achat, le jeu revient automatiquement à la résolution de l’action.
- En partie, ouvre le menu **Brumegarde** pour retrouver les règles, les cartes, les statistiques et l’accueil. Le parchemin ouvre la chronique. Le bouton plein écran apparaît si le navigateur le permet.
- Clique directement sur une pile de territoire pour tenter un défi. La pile Action, la pioche d’équipements à l’aveugle et le sac sont aussi jouables quand leur contour s’allume. Les commandes au centre restent disponibles.
- Les mouvements de pièces illustrent les paiements et les gains, avec cinq pièces animées au maximum. Le compteur donne toujours la somme exacte. Pour supprimer les animations, active la réduction des mouvements dans ton système.
- Survole un adversaire pour voir ses statistiques, son or, ses équipements et ses pactes publics. Clique sur le portrait, touche-le ou appuie sur Entrée pour épingler sa fiche. Échap ou un clic à l’extérieur la referme. Le contenu de sa main et la nature de ses moitiés restent secrets.
- La couronne indique le premier joueur. Le sceau rouge se déplace sous le portrait du joueur actif. Chaque tuile de territoire indique le stock de moitiés. Ton plateau indique une moitié par ½ et une paire par ◆.
- Tout le monde démarre avec 2 or et 2 cartes Action. Il n’y a aucun revenu automatique. Le marché coûte 7 or, l’équipement à l’aveugle 6 et le sac 8. Travailler rapporte 5 or (6 pour Torgal) et s’entraîner coûte 4 or. Achète ou passe au marché, puis clique sur un territoire pour jouer un défi. Tu peux aussi travailler, piocher ou t’entraîner.
- Au moment du lancer, regarde les bonus des deux participants. Il faut dépasser strictement le seuil. Valide les résultats avant de choisir secrètement ton pacte.
- Tu peux être sollicité hors tour. Réponds sur ton écran aux attaques, offres, invitations et choix de pacte. Les pilotes automatiques connaissent leurs ressources et les informations publiques.
- Clique sur « Terminer mon tour » pour passer la main. Le gagnant est désigné en fin de manche. Le bilan CSV donne la durée écoulée, pauses comprises. Le JSON contient aussi la vue privée du joueur qui l’exporte. Évite de partager ce dernier pendant la partie.
- Pour chaque essai, notez séparément les temps d’attente, les choix peu clairs et les promesses marquantes. La simulation ne mesure pas ces aspects.

## Arbitrages de test et limites

Les propositions de l’annexe E sont activées. La désactivation suit l’équipement, le sabotage est unique par victime et une carte en cours de résolution reste exclue de la défausse. Les déclarations de pacte sont secrètes jusqu’au deuxième choix. Les gains sont distribués avant la résolution des attaques liées au pacte.

**La rancune éternelle.** Lors du pacte qui suit un succès en duo, seul le joueur actif peut engager la carte avant révélation, si son quota est libre. Il clique sur sa carte ou sur « Fidélité + Rancune éternelle ». Les deux commandes valident la fidélité et la carte ensemble. L’autre participant ne voit ni la carte ni le choix avant de valider. En double fidélité, la carte est défaussée sans effet. En cas de trahison, le traître reçoit ses gains puis peut se défendre contre la perte de 3 or. Choisir simplement « Fidélité » conserve la carte et ferme cette fenêtre. Le serveur complète les réserves sans révéler le sac.

Les effets de défi s’appliquent dans l’ordre du joueur actif puis de l’invité. Pour une malédiction avec deux dés identiques, le premier est remplacé. Pour Valéran, « distinctes » est interprété comme deux noms différents, avec un seul choix si une seule place ou un seul nom est disponible. Un ultime sans cible ne se dépense pas.

Vous pouvez négocier de vive voix à tout moment. L’interface exécute les transactions à l’initiative du joueur actif pendant le marché, avant son action ou en fin de tour. Une offre porte sur une ressource par côté, avec quantité libre pour l’or. Les lots composites, le chat et les échanges au milieu d’un effet restent à développer.

## Développement

La compilation crée le dossier `dist/`, absent du dépôt. Pour modifier le jeu, utilise Node.js 22.18 ou ultérieur depuis le dossier Brumegarde.

```bash
npm ci
npm test
npm start
```

### Contribuer

Chaque pull request, y compris depuis un fork, et chaque envoi sur `main` lancent deux contrôles Ubuntu indépendants. La CI utilise Node.js 24.24.0, `npm ci --include=dev --ignore-scripts --no-audit` et Chrome. Pour reproduire les parcours navigateur sous Linux, définis `CHROME_BIN` avec le chemin de Chrome ou Chromium.

- **Jeu** — lance `npm run format:check` (Prettier), `npm run lint` (syntaxe JavaScript), `npm run test:complet` puis `bash tests/relaunch.sh`. Le build inclut `npm run typecheck` avec TypeScript strict et détection des paramètres et variables inutilisés.
- **Public** — depuis un clone neuf, lance `node tests/delivery.mjs`, `npm run build:public` puis `node scripts/secure-browser.mjs`. La CI compare aussi le dossier public avec celui compilé dans une copie Vercel isolée. Aucun service distant ni secret de jeu requis.
- Après ajout ou suppression de fichiers, mets à jour `livraison/github.txt` selon les fichiers indexés par Git. Vérifie séparément `.vercelignore`, `livraison/vercel.txt` et `livraison/public.txt`. Seuls les fichiers destinés au navigateur doivent entrer dans ce dernier lot. Ne versionne ni sauvegardes ni originaux privés.

### Développement local

- `npm run dev` recompile le client à chaque modification. Actualise le navigateur après chaque compilation. Relance le serveur après un changement du moteur partagé. Termine par `npm run build` pour reconstruire la version optimisée.
- `src/main.tsx` compose les écrans React. Le dossier `src/board` regroupe plateau, décisions, joueurs et animation des événements. Les cartes et la loupe sont dans `src/components`.
- `src/session` pilote les sauvegardes, commandes réseau et délais en solo. `src/statistics` gère les séries dans le navigateur.
- `engine/rules.mts` applique les règles et filtre les vues par joueur. `engine/model.mts` définit les types de l’état et de la vue. Les calculs des équipements et des défenses sont dans `engine/equipment.mts` et `engine/defenses.mts`. Les fichiers `game.js` et `game.d.ts` réexportent le moteur pour conserver les chemins d’import. `engine` contient le catalogue, les décisions des robots, les événements publics et les simulations en TypeScript. Seules les données publiques entrent dans les événements.
- `server.js` héberge les tables et contrôle les commandes. `scripts/build.mjs` produit le client et les portraits locaux sans CDN.

## Vérification et maintenance

- `npm run test:cloud` contrôle les commandes et les conflits avec un stockage simulé en mémoire. Dans une copie isolée sans dossier public existant, `npm run build:public && node scripts/secure-browser.mjs` vérifie le parcours HTTPS de Chrome par interception locale.
- Avec les originaux locaux, `node catalogue.js` reconstruit Cartes.html et Regles.html à partir du moteur, des illustrations et du règlement Markdown.
- `npm test` compile le projet puis vérifie le moteur, le plateau simulé, les sauvegardes, les vues privées et les routes HTTP en mémoire. Les tests incluent 50 × 24 combinaisons défi–équipement, la reprise de six sessions après cinq heures simulées et les choix simultanés du pacte. Ils ne couvrent pas tous les enchaînements possibles ni le rendu du navigateur.
- `node scripts/lan-tabs.mjs` vérifie dans un seul profil Chrome la reprise de deux sièges LAN et mesure le contraste du panneau personnel. Les captures bureau et mobile sont enregistrées dans `resultats/visuel/onglets` ou dans le dossier passé en argument.
- `node scripts/visuel.mjs` lance Chrome avec Playwright dans un profil temporaire. Le script utilise le module `playwright-core` installé par npm ci et le binaire `/opt/google/chrome/chrome` (modifiable par `CHROME_BIN`). Il contrôle les six ultimes, les quatre pactes et six contextes isolés sur un serveur de test temporaire, dont une tablette tactile simulée. Il enregistre les captures et mesures dans `resultats/visuel/`. Avec `--watch`, il recommence après chaque compilation pendant quinze minutes au maximum. Les mains et les ressources des parties de démonstration sont imposées pour tester l’encombrement et ne servent pas à mesurer l’équilibrage.
- `node simulate.js 300` recalcule les CSV du dossier `resultats/v18`. Les archives `resultats/v17` conservent les essais à 5 or. Les tests de référence utilisent la série à 300 parties par taille.
- `npm run test:profils` contrôle les trois niveaux à chaque taille. `npm run test:complet` enchaîne les tests, 720 parties de robots et les contrôles Chrome du plateau et des statistiques (historique, stockage et reprise).
- Les CSV et le rapport V18 initiaux précèdent la correction de la Rancune. Le contrôle de référence est [rancune.json](tests/rancune.json). Après validation d’un changement de règles, comparer cette copie à la sortie locale de `node scripts/reference.mjs` dans `resultats/v18`.
- [Kanban](Kanban.html).

## Refaire une partie solo

Dans « Paramètres de test en solo », indique une graine entière de 0 à 4 294 967 295. Avec les mêmes personnages, profils, places et cette graine, les adversaires, les pioches et l’initiative de départ sont identiques. La graine apparaît dans le menu Brumegarde et dans le bilan. Laisse le champ vide pour une nouvelle graine aléatoire. Les prix expérimentaux de 6, 10 ou 12 or et le taux de trahison commun de 25 % sont facultatifs. Les réglages sont mémorisés dans le navigateur et n’affectent pas le salon partagé.

## Préparer une livraison locale

Utiliser des destinations neuves hors du projet. Les commandes suivantes ne publient rien.

```bash
node scripts/prepare.mjs github ../Brumegarde-github
node scripts/prepare.mjs vercel ../Brumegarde-vercel
```

[GitHub](livraison/github.txt) comprend le code, la documentation et les tests. [Vercel](livraison/vercel.txt) contient les entrées de compilation et la fonction. Dans cette seconde copie, lancer `npm ci` puis `npm run build:public`. Seuls les [fichiers statiques énumérés](livraison/public.txt) doivent entrer dans le dossier public. La fonction est fournie séparément dans `api`.

Examiner les changements de listes à chaque ajout. Contrôler les secrets et les métadonnées des fichiers retenus avant tout envoi. Les listes excluent notamment les originaux, les captures et les données de partie. Les fichiers d’exclusion apportent une protection supplémentaire. Garder les identifiants de service dans la configuration serveur.
