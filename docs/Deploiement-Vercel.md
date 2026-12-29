# Brumegarde V18 · Préparer la mise en ligne sur Vercel

**Document de travail à appliquer le jour du déploiement.** Le jeu fonctionne aujourd’hui en solo et sur un réseau privé. Aucun service distant, compte, projet Vercel ou stockage en ligne n’a été créé. Importer le dossier actuel tel quel ne suffit pas pour jouer en réseau sur Internet.

## Cible de production

La cible prévue est [Brumegarde](https://brumegarde.eadroma.dev). Régler `TABLE_ORIGIN` sur `https://brumegarde.eadroma.dev` sans barre finale. La comparaison est stricte. Les autres domaines, HTTP, les origines absentes et les URL de prévisualisation doivent être refusés en production. La prévisualisation nécessite sa propre origine et ses propres secrets.

Configurer uniquement côté serveur `TABLE_SECRET`, `UPSTASH_REDIS_REST_URL` (HTTPS) et `UPSTASH_REDIS_REST_TOKEN`. La base doit prendre en charge les scripts Lua, les hachages et les expirations. Aucun secret dans le dépôt. La disponibilité du domaine et des services reste à vérifier lors de la mise en ligne.

## État de la préparation locale

- `npm run build:public` utilise les pages et cartes déjà produites. Il ne régénère aucun original. Le répertoire `public` doit être absent ou vide. `scripts/public.mts` copie une liste fermée de fichiers. Vérifier les [droits et exclusions](NOTICE.md) avant tout envoi.
- `vercel.json` dirige POST /table vers `api/table.ts`. Prévoir un environnement Node compatible avec les imports .mts. Valider leur inclusion dans la fonction en préproduction.
- Côté fonction uniquement, configurer `TABLE_ORIGIN` avec l’origine HTTPS exacte sans barre finale, `TABLE_SECRET` avec au moins 32 octets aléatoires encodés et stables entre instances, `UPSTASH_REDIS_REST_URL` et `UPSTASH_REDIS_REST_TOKEN`. Séparer bases et secrets de production et de test. Leur rotation peut invalider les invitations et les sièges.
- Les invitations joueur et spectateur sont distinctes. Le lien joueur utilise le fragment. Le client HTTPS mémorise le code et un identifiant aléatoire commun aux onglets, conservé dans localStorage. Une identité existante reste utilisable sans IndexedDB. Pour créer la première identité, le client utilise une transaction IndexedDB, même lorsque Web Locks est disponible. Sans IndexedDB, une première réservation est bloquée, mais le jeu solo reste accessible. En cas de stockage bloqué, autoriser les données de ce site ou changer de navigateur avant de réserver une place. Cet identifiant ne permet aucune reprise sans cookie. Le serveur compare une empreinte propre à la table et refuse un second siège du même navigateur. Recharger les anciens clients avant une création ou une entrée. Le cookie de siège est Secure, HttpOnly, SameSite Strict et lié à l’hôte. Garder la même origine et le même navigateur pour reprendre. Ne jamais journaliser corps, identifiants de commandes, cookies ou en-têtes d’autorisation.
- `cloud/table.mts` relit et réévalue après conflit. `cloud/store.mts` compare la version du salon et écrit état, reçus de commande et nouvelles décisions publiques dans un même script Lua. L’état courant conserve 60 images de chronique. La victoire déclenche la lecture de pages de 60. L’inactivité expire après 12 h. La présence est distincte et une absence supérieure à 15 s suspend le jeu. Le remplacement volontaire existant reste disponible. Un spectateur ne fait avancer ni la présence ni les IA.
- En HTTPS, avant création ou entrée, une préparation installe un cookie de réservation aléatoire HttpOnly, Secure et SameSite Strict valable dix minutes. L’onglet conserve les paramètres et l’identifiant de la commande dans sessionStorage jusqu’à confirmation ou refus. Le serveur lie le reçu à la preuve du cookie. Une copie de la commande ou l’identifiant du navigateur seul ne permet pas de reprendre le siège. Le cookie temporaire expire automatiquement.
- Si la réponse est perdue avant installation du cookie de siège, recharger le même onglet immédiatement. Pendant 9 min 50 s, il répète automatiquement la demande initiale avec sa preuve. Ne pas fermer cet onglet ni effacer les cookies pendant la reprise. Si le délai est dépassé, utiliser « Retrouver ma table » si le cookie de siège a été reçu. Sinon, demander à l’hôte de libérer la place absente avant le départ. Un hôte privé de ses deux preuves devra créer une autre table. Ce dispositif concerne les nouvelles réservations HTTPS.
- Le serveur fait avancer au plus une décision IA par échéance lors des requêtes des joueurs. Sans joueur connecté, la partie attend la reprise. Le client HTTPS interroge après 1,2 s au premier plan et 4 s en arrière-plan. Après 7,5 s sans réponse ou sur erreur serveur, une commande peut être renvoyée deux fois avec le même identifiant. Le navigateur doit rester ouvert pour ces tentatives. Une fois le siège reçu, « Retrouver ma table » relit la vue autorisée.
- Les quotas par minute sont 900 requêtes par adresse, 30 créations ou arrivées par adresse et 1 200 requêtes par table. Vérifier la provenance de l’adresse transmise par la plateforme, les limitations de débit en amont et le coût des écritures de présence. Six clients actifs représentent jusqu’à 18 000 interrogations par heure hors commandes et latence. Chaque interrogation peut nécessiter plusieurs opérations REST. Une lecture active sans transition écrit seulement la présence et la version sous contrôle de concurrence. Une lecture après victoire ne renouvelle ni le délai de la table ni le cookie. Les compteurs de quotas restent actifs.
- Recette locale sur copie isolée avec `npm test`, `npm run test:profils`, `node scripts/visuel.mts` et, dans une copie à sortie publique vide, `npm run build:public && node scripts/secure-browser.mts`. Les tests emploient un stockage transactionnel simulé et interceptent HTTPS localement. Avant ouverture, rejouer les cas sur deux instances réelles, contrôler EVAL, expiration, collisions, pannes, coût, latence, relecture longue et cookies sur appareils distincts.

## Résultat attendu

Une adresse HTTPS publique donne accès au salon. N’importe qui peut créer une table de trois à six places. Un à six humains peuvent rejoindre la même partie depuis des réseaux différents. Les places restantes sont occupées par des robots. Exemple de validation finale, six humains, six personnages, aucun robot, un septième navigateur spectateur. Le PC de l’hôte peut s’éteindre sans arrêter le serveur.

Pour le premier lancement, privilégier les tables privées sur invitation. Un annuaire public de parties et des comptes utilisateurs seraient des fonctionnalités supplémentaires. Le code identifie la table. Chaque navigateur doit également disposer d’une preuve privée pour reprendre son siège.

## 1. Architecture proposée

| Élément         | Actuel                                       | À préparer                                                        |
| --------------- | -------------------------------------------- | ----------------------------------------------------------------- |
| Interface       | React, TypeScript, esbuild                   | Distribution statique Vercel, avec les images et les règles       |
| Commandes       | POST /table sur le serveur local             | Fonction Node.js accessible à la même adresse via réécriture      |
| Règles          | engine/*.mts                                 | Même moteur côté serveur, une vue filtrée par joueur              |
| Salons          | Map et fichiers .parties-v18                 | Base Redis partagée, persistance atomique et expiration           |
| Synchronisation | Interrogation toutes les 480 ms              | Interrogation adaptative, réponses courtes si rien ne change      |
| Reprise         | Session dans le navigateur, jetons côté hôte | Session protégée côté serveur, récupération après rechargement    |
| Carnet          | Stockage du navigateur                       | Reste sur l’appareil, export JSON avant tout changement d’adresse |

Utiliser une [fonction Node.js Vercel](https://vercel.com/docs/functions/runtimes/node-js) et une [intégration Redis du Marketplace](https://vercel.com/docs/redis). Upstash Redis avec son [API REST](https://upstash.com/docs/redis/features/restapi) est une possibilité. Choisir la région et les plafonds de consommation avant de souscrire. Conserver le serveur local pour les tests hors ligne.

## 2. Points à vérifier avant le premier envoi

- [ ] Créer un dépôt avec Brumegarde comme racine. Diffusion du jeu confirmée. Vérifier la portée des autorisations au regard des conditions GitHub et conserver les justificatifs hors dépôt. Exclure les dossiers .parties*, les fichiers .env*, les exports, les captures, les originaux privés et les identifiants. Contrôler les fichiers effectivement suivis et envoyés, même avec la CLI.
- [x] Conserver le code source nécessaire à la compilation. Vérifier les chemins utilisés par scripts/catalogue.mts. Si un original ne peut pas être envoyé, produire les pages autorisées avant l’envoi et séparer cette étape du build cloud.
- [x] Ajouter une commande de construction dédiée qui exécute le contrôle TypeScript et esbuild puis copie dans un répertoire public vide index.html, Cartes.html, Regles.html, dist/app.js, dist/lab.js, dist/app.css et les seules images prévues par la liste autorisée dans server/local.mts. Garder les chemins relatifs. Ne jamais servir la racine du dépôt.
- [x] Créer api/table.ts et réécrire /table vers /api/table. Définir les commandes de construction et le répertoire de sortie dans la [configuration Vercel](https://vercel.com/docs/project-configuration/vercel-json). Confirmer que le code Node et les fichiers .mts sont bien embarqués. Si nécessaire, les compiler ensemble avec esbuild pour Node. Ne pas lancer Relancer.sh, systemd ou un serveur permanent dans la fonction.
- [x] Réutiliser createRoom et updateRoom de engine/table.mts. Fournir l’heure serveur et les tirages sécurisés de node:crypto. Adapter la validation HTTP de server/local.mts à l’origine HTTPS de confiance. Restreindre les méthodes, le type JSON et la taille des commandes. Vérifier les types et valeurs à chaque requête, indépendamment de TypeScript.
- [ ] Faire générer les invitations depuis l’origine publique canonique. Retirer les libellés « même réseau » pour ce mode. Conserver la détection des adresses locales uniquement dans le serveur privé.
- [ ] En cas d’indisponibilité du stockage, afficher un incident temporaire, conserver les accès et permettre une nouvelle tentative. Éviter la création de tables locales divergentes.

## 3. Enregistrer une table sans perdre de décision

Prévoir une clé par table, par exemple `brume:prod:v18:room:<code>`, avec un identifiant interne, une version de schéma, un compteur de modifications et l’état du salon. Séparer les battements de présence et l’historique volumineux si nécessaire.

1. À la création, réserver un code aléatoire unique avec écriture conditionnelle et expiration. Régénérer en cas de collision.
2. À chaque commande, authentifier le siège puis lire la version et l’état. Appliquer le moteur à une copie. Vérifier que la décision appartient au joueur et correspond à la révision présentée.
3. Enregistrer uniquement si la version lue est toujours courante. Utiliser une opération atomique compatible avec le client retenu. Voir les [transactions et écritures conditionnelles Redis](https://redis.io/docs/latest/develop/using-commands/transactions/). Avec un transport REST, préférer une opération atomique côté base à une séquence de requêtes indépendantes.
4. Si deux commandes se croisent, relire la table et réévaluer leur validité. Un identifiant de commande par siège doit empêcher tout double achat, double confirmation ou double tour après une répétition réseau. Conserver l’exception de révision du second pacte simultané.
5. Incrémenter aussi la version du salon lors des arrivées, confirmations, départs et remplacements. La révision du jeu seule est insuffisante avant la partie. Une seule requête doit pouvoir faire avancer un robot pour une échéance donnée.
6. Renvoyer au client uniquement sa vue filtrée après validation de l’écriture. Ne jamais distribuer l’objet interne de la table. Un spectateur reçoit la vue -1 et ne déclenche aucune action.
7. Garder douze heures d’inactivité comme point de départ. Rafraîchir le délai pour les participants authentifiés. Distinguer une perte de présence de quinze secondes de la suppression définitive. Tester la pause, le remplacement et le retour du propriétaire.
8. Découper la relecture en pages de données publiques. Vérifier la taille de la réponse finale sur une très longue partie par rapport aux [limites des fonctions](https://vercel.com/docs/functions/limitations). Préserver la règle sans limite de manches.

## 4. Sécurité et consommation avant ouverture

- [ ] Générer des invitations difficiles à deviner et distinguer l’invitation spectateur de l’accès joueur. Empêcher la recherche automatisée de codes et limiter les créations et tentatives par adresse et par table. Prévoir des quotas par période.
- [ ] Protéger les sessions par cookie Secure, HttpOnly et SameSite adapté, avec vérification d’origine et protection contre les commandes intersites. Stocker uniquement une empreinte des jetons de reprise. Prévoir révocation et expiration. Aucun jeton de siège dans une URL, une capture ou un journal.
- [ ] Interdire la mise en cache des réponses de jeu. Conserver une politique de sécurité compatible avec les illustrations et le worker de simulation. Ne journaliser ni main, ni offre secrète, ni contenu des notes. Vérifier aussi les réponses d’erreur.
- [ ] Ne conserver en base que les données utiles. Informer les invités des durées de conservation, de la présence éventuelle de spectateurs et du stockage local. Les sauvegardes localhost ne seront pas automatiquement accessibles sur le domaine public.
- [ ] Mesurer le trafic avant ouverture. Sur le réseau local uniquement, à six clients, une requête toutes les 480 ms représente environ 45 000 requêtes par heure et par table, hors latence et commandes. Ne pas publier cette cadence sans budget. Espacer les requêtes en attente, envoyer les changements depuis la dernière révision, réduire les écritures de présence et adapter la détection de déconnexion aux onglets en arrière-plan. Envisager ensuite un service de notifications temps réel si nécessaire.
- [ ] Activer les alertes de consommation chez les deux fournisseurs et prévoir un moyen de suspendre les nouvelles tables sans interrompre les parties en cours.

## 5. Préproduction puis production

1. Vérifier localement le projet depuis une installation propre avec `npm ci`, `npm run test:complet` et la nouvelle commande de construction cloud. Le contrôle visuel exige Chrome sur le poste de test.
2. Créer le projet Vercel à partir du dépôt validé, choisir le dossier racine et un environnement Node compatible. Vérifier le répertoire public et la réécriture. Conserver un environnement Preview privé.
3. Relier Redis à Preview. Utiliser une base distincte en production. Renseigner les [variables d’environnement Vercel](https://vercel.com/docs/environment-variables) côté serveur uniquement. Prévoir par exemple UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN ainsi que TABLE_SECRET et TABLE_ORIGIN. Vérifier les noms réellement fournis par l’intégration. N’insérer aucun secret dans le code React, le dépôt ou ce guide.
4. Déployer une préversion, vérifier que les routes privées restent inaccessibles et dérouler la recette ci-dessous. Tester une deuxième instance de fonction et une relance entre deux décisions.
5. Après validation, configurer les variables de production, le domaine HTTPS et les alertes. Ouvrir d’abord à une table pilote. Contrôler latence, erreurs, coût par table et déconnexions avant de diffuser le lien général.

## 6. Recette bloquante

| Scénario                      | Critère de réussite                                                                                                 |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Six humains sur six réseaux   | Même table, six confirmations, chaque joueur ne voit que sa main, chaque action est répercutée                      |
| Deux humains et quatre robots | Choix des profils respecté, chaque robot avance une seule fois                                                      |
| Concurrence                   | Deux invités réclament le dernier siège, un seul l’obtient. Deux pactes simultanés sont enregistrés une fois chacun |
| Coupure de l’hôte             | Les autres peuvent confier le siège au robot. L’hôte reprend avec son accès initial                                 |
| Confidentialité               | Spectateur sans commandes, aucune donnée privée dans la réponse, le journal ou la relecture publique                |
| Persistance                   | Après changement d’instance ou déploiement compatible, toutes les places et la révision sont intactes               |
| Durée et coût                 | Partie jusqu’au couronnement, historique accessible, trafic mesuré, expiration vérifiée dans une base de test       |
| Compatibilité                 | Chrome, téléphone et tablette, portrait et paysage, animations réduites, export et simulations                      |
| Retour arrière                | Restauration de la version précédente testée sans écraser les parties en cours                                      |

## 7. En cas d’incident

Suspendre les créations, conserver les données existantes et identifier la version en cause. Revenir au dernier déploiement compatible avec le schéma enregistré. En cas de migration incompatible, maintenir une lecture de l’ancien format ou restaurer une copie compatible dans une base isolée. Révoquer les accès exposés si nécessaire, vérifier une table de test puis rouvrir progressivement. Conserver la version locale jouable pendant l’intervention.
