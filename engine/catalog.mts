import type { Challenge } from './rules.mts'
type Entry = [name: string, effect: string, copies: number]
const lands = ['Volcan', 'Forêt', 'Cryptes', 'Cavernes', 'Îles célestes'],
  gems = ['Rubis', 'Fiole', 'Clé', 'Œil', 'Amulette'],
  stats = ['Force', 'Intelligence', 'Ruse', 'Chance']
const heroes = ['Grobalde', 'Ploom', 'Zikk', 'Valéran', 'Torgal', 'Samaël'],
  base = [
    [5, 1, 2, 4],
    [2, 2, 3, 5],
    [2, 3, 5, 2],
    [3, 4, 4, 1],
    [4, 3, 1, 4],
    [3, 5, 3, 1],
  ]
const powers = [
  'Peau épaisse · −2 or de sanction financière. Ultime · +3 après les dés.',
  'Chance insolente · relance un dé de Chance, cumulable avec un Bonus. Ultime · garde une moitié parmi trois.',
  'Petit profit · +2 or par réussite en Ruse. L’Arnaque du siècle · consulte les moitiés isolées d’un rival et échange une des tiennes contre celle de ton choix. Imparable.',
  'Recyclage · défausse 1 Action et paie 2 or pour en piocher 2. Ultime · récupère 2 Actions distinctes.',
  'Le génie des affaires · Travailler rapporte 6 or. Le trésor du cyclope · gagne immédiatement 8 or.',
  'Soif de pouvoir · +1 permanent aux trois premières paires de types différents. Ultime · deuxième action principale.',
]
const creatures = [
  'Le Slime de lave|La Salamandre ardente|Le Champignon explosif|Le Diablotin farceur|Le Dragon furieux|Le Sorcier calciné|Le Scorpion de braise|Le Phénix incandescent|Le Golem de magma|L’Hydre infernale',
  'Le Champignon somnolent|La Mandragore hurlante|Le Renard chapardeur|Le Sanglier épineux|La Dryade ensorceleuse|L’Araignée tisseuse|L’Ours de mousse|Le Trèfle maudit|L’Arbre dévoreur|Le Cerf ancestral',
  'Le Fantôme peureux|Le Squelette maladroit|La Momie grincheuse|Le Cercueil farceur|Le Vampire vaniteux|Le Zombie endormi|Le Squelette chevalier|Le Crâne flottant|Le Chien squelettique|Le Roi des ossements',
  'La Chauve-souris myope|Le Caillou grognon|La Taupe maladroite|Le Rat collectionneur|Le Cristal vivant|L’Escargot de pierre|Le Ver des profondeurs|Le Caméléon des grottes|La Stalactite capricieuse|Le Titan de cristal',
  'Le Nuage colérique|Le Hibou à lunettes|Le Cochon ailé|Le Lutin des vents|L’Étoile maladroite|Le Griffon dodu|Le Mage des nuages|Le Serpent céleste|Le Cyclope des tempêtes|Le Lapin lunaire',
].map((x) => x.split('|'))
const required = [
  '3012012301',
  '3120120332',
  '2030232111',
  '1132330200',
  '0132301323',
]
const sanctions = [
  [0, 2, 1, 1, 3, 4, 3, 6, 7, 10],
  [0, 2, 1, 1, 4, 3, 3, 5, 7, 9],
  [0, 1, 1, 2, 3, 4, 3, 6, 7, 10],
  [0, 1, 1, 2, 4, 3, 3, 6, 7, 8],
  [0, 2, 1, 1, 4, 3, 3, 5, 7, 8],
]
const levels = ['Facile', 'Normale', 'Difficile', 'Extrême', 'Légendaire']
const penalties = [
  '1 or',
  '2 or',
  '1 Action',
  '3 or',
  '1 Action et 1 or',
  '4 or',
  '2 Actions',
  '1 équipement',
  '5 or',
  '1 équipement et 1 Action',
  '1 moitié libre',
]
// Les identifiants suivent les lignes des annexes A à D. Les doublons partagent leur effet.
const [actions, items]: [Entry[], Entry[]] = [
  [
    ['Les doigts crochus', 'Vole une moitié isolée au hasard.', 2],
    [
      'Le marché truqué',
      'Échange une moitié isolée choisie contre une moitié adverse isolée au hasard.',
      1,
    ],
    [
      'Le coffre indiscret',
      'Consulte secrètement les moitiés isolées adverses.',
      1,
    ],
    ['La bourse percée', 'Un adversaire perd 3 or.', 2],
    ['Le petit pickpocket', 'Vole 2 or à un adversaire.', 1],
    ['L’impôt royal', 'Vole 1 or à chaque adversaire.', 1],
    ['La peau de banane', '−2 au prochain résultat personnel adverse.', 2],
    [
      'La malédiction du dé',
      'Au prochain défi adverse, relance obligatoire du dé le plus élevé.',
      1,
    ],
    ['La potion de faiblesse', '−3 au prochain résultat personnel adverse.', 1],
    ['Le mauvais présage', 'Pas de Bonus au prochain défi adverse.', 1],
    [
      'Le boulet enchanté',
      '−1 aux deux prochains résultats personnels adverses.',
      1,
    ],
    [
      'Le marteau briseur',
      'L’adversaire défausse un équipement actif de son choix.',
      1,
    ],
    [
      'La rouille magique',
      'Désactive un équipement choisi jusqu’à la fin du prochain tour de son propriétaire.',
      1,
    ],
    [
      'L’aimant infernal',
      'Vole un équipement actif choisi ; équipe-le ou défausse-le.',
      1,
    ],
    ['La main baladeuse', 'Vole une carte Action adverse au hasard.', 1],
    [
      'Le parchemin enflammé',
      'L’adversaire défausse une carte Action de son choix.',
      1,
    ],
    [
      'Le miroir indiscret',
      'Consulte la main adverse et choisis une carte à défausser.',
      1,
    ],
    [
      'Le traître démasqué',
      'Après duo réussi, fidèle contre traître : vole jusqu’à 4 or au traître.',
      1,
    ],
    [
      'Le contrat empoisonné',
      'Après duo réussi, deux fidèles : récupère aussi la part d’or du partenaire.',
      1,
    ],
    [
      'La langue de vipère',
      'L’adversaire ne peut inviter de partenaire lors de son prochain défi.',
      1,
    ],
    [
      'La rancune éternelle',
      'À ton tour, joue cette carte avec Fidélité avant la révélation. Si ton partenaire trahit, il perd 3 or. Sinon, défausse sans effet.',
      1,
    ],
    ['Pas touche !', 'Annule le vol d’une moitié isolée.', 2],
    ['Le cadenas enchanté', 'Annule un échange forcé de moitié.', 1],
    ['Le coffre inviolable', 'Empêche la consultation des moitiés.', 1],
    ['La bourse blindée', 'Annule une attaque de perte ou vol d’or.', 2],
    [
      'Le bouclier du pauvre',
      'Réduit de 3 or une perte ou un vol causé par une attaque.',
      1,
    ],
    ['Le talisman protecteur', 'Annule un sabotage de défi.', 2],
    ['Le contre-sort', 'Annule un sabotage de défi et gagne 1 or.', 1],
    [
      'L’armure indestructible',
      'Annule destruction ou désactivation d’équipement.',
      1,
    ],
    ['La chaîne de sécurité', 'Annule le vol d’équipement.', 1],
    [
      'Le grimoire verrouillé',
      'Annule une défausse forcée de cartes Action.',
      1,
    ],
    ['La cape du secret', 'Annule consultation ou vol de cartes Action.', 1],
    [
      'Retour à l’envoyeur',
      'Annule une attaque à cible unique ; renvoie perte d’or ou malus à son auteur.',
      1,
    ],
    [
      'Le hérisson vengeur',
      'Annule l’attaque contre toi ; son auteur perd 2 or.',
      1,
    ],
    ['Le coup de pouce', '+2 au résultat personnel après les dés.', 2],
    ['La potion de puissance', '+3 au résultat de Force.', 1],
    ['Le cerveau magique', '+3 au résultat d’Intelligence.', 1],
    ['La ruse du renard', '+3 au résultat de Ruse.', 1],
    ['Le trèfle miraculeux', '+3 au résultat de Chance.', 1],
    ['La seconde chance', 'Relance un dé ; garde le nouveau.', 2],
    ['Le double ou rien', 'Relance les deux dés ; garde les nouveaux.', 1],
    ['Le dé enchanté', 'Relance un dé ; garde le meilleur.', 1],
    ['La bourse oubliée', 'Reçois 3 or.', 1],
    ['Le trésor du lutin', 'Reçois 4 or.', 1],
    ['La prime du héros', 'Après défi réussi, reçois 3 or supplémentaires.', 1],
    ['Le cadeau du destin', 'Pioche gratuitement une moitié du sac.', 1],
    ['Le marchand ambulant', 'Paie 5 or pour une moitié du sac.', 1],
    [
      'Le grimoire du savoir',
      'Pioche 3 Action, garde 2, replace le reste sous la pioche.',
      1,
    ],
    [
      'La boule de cristal',
      'Avant l’action principale, consulte le premier défi des cinq territoires.',
      1,
    ],
    ['Le hibou espion', 'Consulte secrètement la main Action adverse.', 1],
    ['Le maître d’armes', '+1 permanent à une statistique, maximum 7.', 1],
    [
      'Le marchand fou',
      'Réduit de 3 or le prochain achat d’équipement ce tour.',
      1,
    ],
  ],
  [
    ['L’épée rouillée', 'Force +1', 1],
    ['Le marteau du forgeron', 'Force +1', 1],
    ['Les gants de l’ogre', 'Force +1', 1],
    ['La hache du colosse', 'Force +2', 1],
    ['Les lunettes du savant', 'Intelligence +1', 1],
    ['Le chapeau du sorcier', 'Intelligence +1', 1],
    ['Le bâton des runes', 'Intelligence +1', 1],
    ['Le grimoire ancestral', 'Intelligence +2', 1],
    ['La dague du voleur', 'Ruse +1', 1],
    ['Les bottes silencieuses', 'Ruse +1', 1],
    ['Le masque du bandit', 'Ruse +1', 1],
    ['La cape des ombres', 'Ruse +2', 1],
    ['Le fer à cheval', 'Chance +1', 1],
    ['La patte de lapin', 'Chance +1', 1],
    ['La pièce porte-bonheur', 'Chance +1', 1],
    ['Le dé du destin', 'Chance +2', 1],
    ['Le bouclier runique', 'Force +1, Intelligence +1', 1],
    ['L’arc du chasseur', 'Force +1, Ruse +1', 1],
    ['Le monocle divinatoire', 'Intelligence +1, Chance +1', 1],
    ['La bague du filou', 'Ruse +1, Chance +1', 1],
    [
      'La pioche du mineur',
      'Travailler rapporte +1 or (6 or, ou 7 pour Torgal).',
      1,
    ],
    ['Le manuel d’apprentissage', 'S’entraîner coûte 3 or au lieu de 4.', 1],
    [
      'La boussole enchantée',
      'Une fois par tour personnel, avant l’action principale, consulte secrètement le premier défi d’un territoire sans le déplacer.',
      1,
    ],
    [
      'L’armure de la dernière chance',
      'Réduit de 1 or la sanction financière d’un défi échoué, même comme invité.',
      1,
    ],
  ],
]
const cards = actions.map(([name, rule]) => name + ' · ' + rule)
const copies = actions.map((a) => a[2])
const gear = items.map((x) => x[0])
const equipName = (x: number) => gear[x] + ' · ' + items[x][1]
export {
  lands,
  gems,
  stats,
  heroes,
  base,
  powers,
  creatures,
  required,
  sanctions,
  levels,
  penalties,
  actions,
  items,
  cards,
  copies,
  gear,
  equipName,
}
export function challenge(t: number, k: number): Challenge {
  const d = [0, 1, 1, 1, 2, 2, 2, 3, 3, 4][k]
  return {
    t,
    k,
    name: creatures[t][k],
    d,
    stat: Number(required[t][k]),
    mode: k === 0 ? 'SOLO' : [6, 8, 9].includes(k) ? 'DUO' : 'LIBRE',
    solo: [6, 8, 9].includes(k) ? null : [11, 13, 15, 17, null][d],
    duo: [null, 20, 23, 26, 29][d],
    gold: [2, 2, 4, 6, 8][d],
    pen: sanctions[t][k],
  }
}
