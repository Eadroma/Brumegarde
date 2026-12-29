import type { Move, Option } from './rules.mts'
interface PublicSource {
  ps: { hand: number[] }[]
  target?: number
  item?: number
  market: (number | null)[]
}
// Ne jamais exposer directement les options ou leurs libellés, qui peuvent contenir des informations privées.
const descriptions: Record<string, string> = {
  reduce: 'perd un point permanent',
  give: 'choisit son offre',
  claim: 'prépare son annonce',
  inspect: 'inspecte une collection',
  bagPower: 'sonde le sac',
  recover: 'invoque la mémoire des morts',
  memory: 'récupère une carte',
  targetItem: 'cible un objet',
  mirror: 'utilise le miroir',
  cancel: 'renonce à l’échange',
  exchange: 'échange une moitié',
  skip: 'passe le marché',
  buy: 'achète au marché',
  blind: 'achète à l’aveugle',
  bag: 'fouille le sac',
  install: 'équipe un objet',
  reject: 'écarte l’objet',
  retire: 'retire un équipement',
  remove: 'défausse un équipement',
  work: 'travaille',
  train: 's’entraîne',
  draw: 'pioche des cartes',
  select: 'conserve une carte',
  finish: 'termine son tour',
  challenge: 'révèle un défi',
  solo: 'tente le défi en solo',
  invite: 'propose une alliance',
  yes: 'accepte l’alliance',
  no: 'décline l’invitation',
  refusal: 'reçoit la compensation',
  roll: 'lance les dés',
  power: 'déchaîne sa force',
  reroll: 'relance un dé',
  confirm: 'valide le lancer',
  pact: 'scelle son pacte',
  accept: 'subit l’attaque',
  block: 'se défend',
  card: 'joue une carte',
  offer: 'prépare une offre',
  ask: 'propose un échange',
  agree: 'accepte l’échange',
  decline: 'refuse l’échange',
  drop: 'défausse une carte',
  lose: 'perd une moitié',
  increase: 'gagne une compétence',
  second: 'entame sa seconde action',
  pick: 'garde une moitié',
  swindle: 'échange une moitié avec',
  peek: 'consulte la boussole',
  recycle: 'recycle une carte',
  time: 'suspend le temps',
  treasure: 'ouvre son trésor',
}
export function publicMove(g: PublicSource, i: number, { kind, x, y }: Option) {
  const p = g.ps[i]
  const move: Move = {
    actor: i,
    kind,
    text: descriptions[kind] || 'fait son choix',
  }
  if (kind === 'swindle') move.target = g.target
  if (kind === 'install') move.item = g.item
  if (typeof x !== 'number') return move
  if (kind === 'card' || kind === 'block') move.card = p.hand[x]
  if (kind === 'reroll') move.die = x
  if (
    kind === 'card' &&
    (move.card === 39 || move.card === 41) &&
    typeof y === 'number'
  )
    move.die = y
  if (kind === 'buy') move.item = g.market[x] ?? undefined
  if (kind === 'challenge') move.territory = x
  if (kind === 'invite') move.target = x
  return move
}
export function delay(g: { move?: Move }) {
  const k = g.move?.kind ?? ''
  if (['roll', 'reroll', 'card', 'challenge', 'pact', 'block'].includes(k))
    return 2450
  if (['skip', 'select', 'confirm', 'finish'].includes(k)) return 1200
  return 1800
}
