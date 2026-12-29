import { profile } from './profiles.mts'
import type { GameState, Option, View, step, equipped, view } from './rules.mts'
type BotGame = GameState & {
  styles: string[]
  lastScan?: number
  offered?: number
}
interface Rules {
  actor: (g: GameState) => number
  view: typeof view
  rand: (g: GameState, n: number) => number
  equipped: typeof equipped
  step: typeof step
  gems: string[]
}
type Indexed = Option & { x: number }
import {
  adjustment,
  tradeValue,
  keep,
  strategy,
  threat,
  trust,
  valueOfChoice,
} from './strategy.mts'
// Seules la vue du robot et les informations publiques orientent ses choix.
function tradeChoice(v: View, halves: number[]) {
  const t = halves.indexOf(v.phase === 'ask' ? 1 : 3)
  return v.options.find(
    (o) =>
      o.kind === v.phase &&
      (v.phase === 'claim'
        ? o.x === t
        : typeof o.x === 'object' && o.x.type === 'half' && o.x.j === t),
  )
}

export function createBot({ actor, view, rand, equipped, step, gems }: Rules) {
  return function bot(g: BotGame) {
    let i = actor(g),
      v = view(g, i),
      p = v.ps[i],
      opts = v.options,
      c = v.c!,
      style = p.h
    const halves = p.r!,
      hand = p.hand!
    const find = (k: string) => opts.find((o) => o.kind === k),
      all = (k: string) =>
        opts.filter(
          (o): o is Indexed => o.kind === k && typeof o.x === 'number',
        ),
      best = <T,>(a: T[], fn: (item: T) => number): T | undefined =>
        a.sort((x, y) => fn(y) - fn(x))[0],
      need = (t: number) => [3, 5, 0, -1][halves[t]]
    const ai = strategy(v, equipped)
    const cheapCard = (o: Indexed) => -keep(hand[o.x])
    const worstGear = (o: Indexed) => ai.gear(p.eq.filter((_, j) => j !== o.x))
    let choice: Option | undefined
    const personality = g.profiles && profile(g.profiles[style])
    const plan = personality?.plan ?? (g.styles[i] || 'mixte')
    const expert = personality?.level === 2
    const novice = personality?.level === 0
    const close = ai.missing.length === 1
    const urgent = close || v.ps.some((q) => q.i !== i && q.count >= 9)
    // Beginners sometimes pick a legal, less efficient territory or skip a purchase.
    if (
      novice &&
      v.phase === 'main' &&
      all('challenge').length &&
      rand(g, 4) === 0
    ) {
      const lands = all('challenge')
      step(g, i, opts.indexOf(lands[rand(g, lands.length)]))
      return
    }
    switch (v.phase) {
      case 'buy':
      case 'main':
      case 'end': {
        if (novice && v.phase === 'buy' && find('skip') && rand(g, 4) === 0) {
          choice = find('skip')
          break
        }
        const special =
          find('treasure') ||
          find('time') ||
          find('bagPower') ||
          (hand.length <= 3 ? best(all('recover'), (o) => keep(o.x)) : null)
        if (special) {
          choice = special
          break
        }
        if (p.h === 2 && find('inspect') && g.lastScan !== g.metrics.turns) {
          choice = best(
            all('inspect'),
            (o) => (v.ps[o.x].count % 2) * 12 + threat(v.ps[o.x]),
          )
          g.lastScan = g.metrics.turns
          break
        }
        const play = best(all('card'), ai.play)
        const reserve =
          hand.some((id) => id >= 34 && id <= 41) &&
          v.phase !== 'end' &&
          !v.extra
        if (play && ai.play(play) > (reserve ? 6 : 0)) {
          choice = play
          break
        }
        const recycle = best(all('recycle'), cheapCard)
        if (
          recycle &&
          hand.length < 5 &&
          p.gold >= 4 &&
          keep(hand[recycle.x]) <= 3
        ) {
          choice = recycle
          break
        }
        if (v.phase === 'end') {
          // Une offre à la fois, fondée seulement sur les quantités publiques.
          const spare = halves.indexOf(3),
            wanted = halves.indexOf(1)
          const partners = v.ps.filter((q) => q.i !== i && q.count > 0)
          const partner = personality
            ? best(
                partners,
                (q) =>
                  trust(q) * 5 -
                  threat(q) * (expert ? 0.35 : 0.16) +
                  (q.count % 2) +
                  (q.i === (v.round + i) % v.ps.length ? 0.8 : 0),
              )
            : partners[(v.round + i) % partners.length]
          if (
            partner &&
            (!partner.bot ||
              p.rebuffs > 0 ||
              v.round % 3 === 0 ||
              (personality && close)) &&
            spare >= 0 &&
            wanted >= 0 &&
            g.offered !== g.metrics.turns
          ) {
            g.offered = g.metrics.turns
            choice = all('offer').find((o) => o.x === partner.i)
            break
          }
          choice = find('second') || find('finish')
          break
        }
        if (v.phase === 'buy') {
          if (plan === 'sac' && v.bag) {
            choice = find('bag') || find('skip')
            break
          }
          if (
            plan === 'entraînement' &&
            p.s.some((s) => s < 6) &&
            p.gold < 10
          ) {
            choice = find('skip')
            break
          }
          const market = best(all('buy'), (o) => ai.improvement(v.market[o.x]!))
          const gain = market ? ai.improvement(v.market[market.x]!) : 0
          if (
            find('bag') &&
            (p.eq.length >= 2 ||
              ai.missing.length <= 2 ||
              (style === 4 && !g.neutral))
          )
            choice = find('bag')
          else if (gain >= 1.35 || (gain > 0 && plan === 'équipement'))
            choice = market
          else if (
            p.eq.length < 2 &&
            find('blind') &&
            (gain < 1 || v.prices.blind < v.prices.market)
          )
            choice = find('blind')
          else if (gain > 0.6) choice = market
          else choice = find('bag') || find('skip')
          break
        }
        if (
          expert &&
          urgent &&
          ai.missing.length &&
          p.rebuffs === 0 &&
          p.size > 0 &&
          p.gold >= 3 &&
          v.round % 3 !== 0
        ) {
          const finish = best(
            all('challenge').filter(
              (o) => halves[o.x] < 2 && (v.stock[o.x] || v.bag),
            ),
            (o) => ai.territory(o.x),
          )
          if (finish && ai.territory(finish.x) > 0) {
            choice = finish
            break
          }
        }
        if (plan === 'sac' && v.bag && p.gold < g.prices.bag && rand(g, 3)) {
          choice = find('work')
          break
        }
        const train = best(all('train'), (o) => ai.improve(o.x))
        const land = best(all('challenge'), (o) => ai.territory(o.x))
        if (
          train &&
          (plan === 'entraînement' ||
            (p.gold >= 9 && p.rebuffs > 0) ||
            (ai.improve(train.x) > 0.25 &&
              ai.missing.length >= 2 &&
              rand(g, 5) === 0))
        )
          choice = train
        else if (find('peek') && land && !p.foreseen?.[land.x])
          choice = all('peek').find((o) => o.x === land.x)
        else if (land && ai.territory(land.x) <= 0 && p.gold < 5)
          choice = !p.size ? find('draw') : find('work')
        else if (!p.size && rand(g, 10) === 0) choice = find('draw')
        else if (p.gold < 3 && p.eq.length < 2 && rand(g, 6) === 0)
          choice = find('work')
        else choice = land
        break
      }
      case 'grow':
      case 'master':
        choice = best(all('increase'), (o) => ai.improve(o.x))
        break
      case 'choose':
        choice = best([...opts], valueOfChoice)
        break
      case 'memory':
        choice = best(all('memory'), (o) => keep(o.x))
        break
      case 'mirror':
        choice = best([...opts], valueOfChoice)
        break
      case 'exchange':
        choice = best(all('exchange'), (o) => halves[o.x])
        break
      case 'itemTarget':
        choice = best(all('targetItem'), (o) =>
          ai.improvement(v.targetEquipment[o.x]),
        )
        break
      case 'defend':
        choice = best(all('block'), cheapCard) || find('accept')
        break
      case 'trim':
      case 'damage':
      case 'penalty':
        choice =
          best(all('reduce'), (o) => -ai.improve(o.x)) ||
          best(all('lose'), (o) => halves[o.x]) ||
          best(all('drop'), cheapCard) ||
          best(all('remove'), worstGear)
        break
      case 'install':
        choice =
          ai.improvement(v.item!) > 0
            ? find('install') ||
              best(all('remove'), (o) => ai.gear([p.eq[1 - o.x], v.item!]))
            : find('reject')
        break
      case 'invite': {
        const solo = find('solo')
        const partner = best(
          all('invite'),
          (o) =>
            ai.payoff(c, v.ps[o.x]) -
            (expert && v.ps[o.x].count >= 9 ? 0.18 : 0.035) * threat(v.ps[o.x]),
        )
        if (
          solo &&
          (plan === 'solo' || (plan === 'échec' && p.h === 0 && p.size < 5))
        )
          choice = solo
        else if (!partner) choice = solo || find('refusal')
        else if (!solo || plan === 'alliance') choice = partner
        else
          choice =
            ai.payoff(c) >= ai.payoff(c, v.ps[partner.x]) ? solo : partner
        break
      }
      case 'answer': {
        const host = v.ps[v.turn]
        const benefit = ai.payoff(c, host)
        if (expert && host.count >= 9 && need(c.t) <= 0 && host.rebuffs < 2) {
          choice = find('no')
          break
        }
        const reward =
          need(c.t) > 0 ||
          (host.count < 8 && trust(host) > 0.55) ||
          host.rebuffs >= 2 ||
          ai.odds(c, host) > 0.8
        choice = find(
          reward &&
            (benefit > 0 || (host.rebuffs >= 3 && ai.odds(c, host) > 0.2))
            ? 'yes'
            : 'no',
        )
        break
      }
      case 'prepare':
        choice = find('roll')
        break
      case 'adjust':
        choice =
          plan === 'échec' && p.h === 0 && p.size < 5
            ? find('confirm')
            : adjustment(v)
        break
      case 'pact': {
        const partner = v.ps[v.team.find((j) => j !== i)!]
        const risk =
          [20, 15, 48, 22, 25, 12][style] +
          (plan === 'bluff' ? 24 : plan === 'alliance' ? -14 : 0) +
          (expert && close && halves[c.t] === 1 ? -38 : 0) +
          (0.75 - trust(partner)) * 65 +
          (partner.count >= 9 ? 25 : 0) +
          (ai.missing.length === 1 && halves[c.t] === 0 ? 38 : 0)
        choice =
          opts[
            +(
              rand(g, 100) <
              (g.neutral || g.fixedPact ? 25 : Math.min(95, Math.max(5, risk)))
            )
          ]
        if (
          choice?.x === 0 &&
          find('grudge') &&
          (trust(partner) < 0.75 || partner.count >= 8 || partner.h === 2)
        )
          choice = find('grudge')
        break
      }
      case 'swindle':
        choice = best(all('swindle'), (o) =>
          o.x === o.y ? 0 : need(o.x) - (halves[Number(o.y)] === 3 ? 0 : 3),
        )
        break
      case 'mystery':
        choice = best([...opts], (o) => need(gems.indexOf(o.label)))
        break
      case 'give':
      case 'claim':
      case 'ask':
        if (v.phase === 'claim' && plan === 'bluff' && rand(g, 3) === 0) {
          const lies = all('claim').filter((o) => o.x !== halves.indexOf(3))
          if (lies.length) {
            choice = lies[rand(g, lies.length)]
            break
          }
        }
        choice = tradeChoice(v, halves) ?? find('cancel')
        break
      case 'trade': {
        const offer = best([...opts], (o) => tradeValue(v, o, gems))
        choice =
          offer &&
          tradeValue(v, offer, gems) >
            (expert && v.ps[v.turn].count >= 9 ? 3 : 0)
            ? offer
            : find('decline')
        break
      }
      default:
        choice = opts[0]
    }
    if (!choice) throw Error('Robot bloqué ' + v.phase)
    step(g, i, opts.indexOf(choice))
  }
}
