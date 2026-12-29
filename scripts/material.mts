import * as G from '../engine/rules.mts'
import * as fs from 'node:fs'

const dir = import.meta.dirname + '/..' + '/pages/cartes/v18'
const avatars = new Map(
  [2, 4].map((id) => [
    id,
    fs.readFileSync(dir + '/../v17/hero-00' + id + '.png').toString('base64'),
  ]),
)
fs.mkdirSync(dir, { recursive: true })
const gold = '#f5cb77',
  ink = '#302038',
  paper = '#fff2d6'
function text(
  x: number,
  y: number,
  value: string | number,
  size = 20,
  color = ink,
  weight = 500,
  anchor = 'middle',
) {
  return `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="DejaVu Sans,sans-serif" font-weight="${weight}" font-size="${size}" fill="${color}">${value}</text>`
}
function rect(x: number, y: number, w: number, h: number, fill = ink, r = 10) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`
}
function save(name: string, content: string, w = 500, h = 720) {
  fs.writeFileSync(
    dir + '/' + name + '.svg',
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${rect(0, 0, w, h, ink, 23)}${rect(6, 6, w - 12, h - 12, gold, 19)}${rect(10, 10, w - 20, h - 20, paper, 16)}${content}</svg>`,
  )
}
function heading(y: number, s: string) {
  return rect(24, y, 452, 46) + text(250, y + 31, s, 20, gold, 700)
}
let memo =
  heading(24, 'MON TOUR  ·  V18') +
  text(250, 105, 'Départ : 2 or et 2 cartes Action', 22, ink, 700) +
  text(250, 136, 'Aucun revenu automatique', 19)
memo += heading(160, '1   ACHAT FACULTATIF')
;[
  'Équipement visible',
  'Équipement à l’aveugle',
  'Moitié du sac mystère',
].forEach((name, i) => {
  const y = 243 + i * 41
  memo +=
    text(39, y, name, 21, ink, 500, 'start') +
    text(
      454,
      y,
      [G.tariffs.market, G.tariffs.blind, G.tariffs.bag][i] + ' or',
      21,
      '#8a4016',
      700,
      'end',
    )
})
memo +=
  text(250, 362, 'Un seul achat par tour', 18) +
  heading(384, '2   ACTION PRINCIPALE')
;[
  'Défi · choisis un territoire',
  'Entraînement · 4 or pour +1 (max. 7)',
  'Travail · +5 or (+6 pour Torgal)',
  'Pioche · garde 1 carte sur 2',
].forEach((name, i) => {
  memo += text(39, 469 + i * 43, name, 20, ink, 600, 'start')
})
memo +=
  text(250, 651, 'Une action, sauf pouvoir particulier.', 19) +
  text(250, 683, 'Samaël ne gagne aucun achat en plus.', 18)
save('memo', memo)
for (const id of avatars.keys()) {
  const z = id === 2
  const name = G.heroes[id]
  const passive = z ? 'Petit profit' : 'Le génie des affaires'
  const ultimate = z ? 'L’Arnaque du siècle' : 'Le trésor du cyclope'
  const pass = z
    ? [
        '+2 or à chaque défi de Ruse réussi,',
        'même invité et quel que soit le pacte.',
      ]
    : [
        'Quand tu travailles, reçois 6 or.',
        'Avec la pioche du mineur, reçois 7 or.',
      ]
  const power = z
    ? [
        'Consulte les moitiés isolées d’un rival.',
        'Échange une des tiennes contre celle',
        'de ton choix. Chacun doit en avoir une.',
        'Échange imparable. Paires protégées.',
      ]
    : ['Reçois immédiatement 8 or', 'de la banque.']
  const avatar = avatars.get(id)
  const portrait = (x: number, y: number, n: number) =>
    `<image href="data:image/png;base64,${avatar}" x="${x}" y="${y}" width="${n}" height="${n}" />`
  let face =
    heading(24, name + ' · ' + (z ? 'Gobelin' : 'Cyclope')) +
    portrait(167, 76, 166)
  G.stats.forEach((s, j) => {
    const x = 23 + j * 115
    face +=
      rect(x, 252, 109, 69, ['#8b3323', '#304d67', '#6e4177', '#376349'][j]) +
      text(x + 54, 276, s, 15, paper, 600) +
      text(x + 54, 309, G.base[id][j], 30, paper, 800)
  })
  face += heading(338, passive) + heading(476, ultimate)
  pass.forEach((s, i) => (face += text(250, 416 + i * 29, s, 20)))
  power.forEach((s, i) => (face += text(250, 553 + i * 28, s, 20)))
  face += text(
    250,
    687,
    'Une fois par partie, pendant ton tour.',
    19,
    '#863819',
    700,
  )
  save('fiche-' + id, face)
  let mat =
    rect(30, 26, 940, 74) +
    text(
      500,
      76,
      name.toUpperCase() + '   ·   BRUMEGARDE   V18',
      32,
      gold,
      700,
    ) +
    portrait(48, 120, 190)
  G.stats.forEach((s, j) => {
    mat += text(272, 152 + j * 48, s, 22, ink, 700, 'start')
    for (let v = 1; v <= 7; v++) {
      const x = 461 + (v - 1) * 76,
        y = 122 + j * 48,
        base = G.base[id][j] === v
      mat +=
        rect(x, y, 62, 40, base ? '#83482a' : '#ecd6ad') +
        text(x + 31, y + 29, v, 22, base ? paper : ink, 700)
    }
  })
  mat +=
    text(270, 353, passive, 25, ink, 700) +
    text(727, 353, '□  ' + ultimate, 25, ink, 700)
  pass.forEach((s, i) => (mat += text(270, 390 + i * 27, s, 19)))
  power.forEach((s, i) => (mat += text(727, 390 + i * 27, s, 19)))
  mat += text(727, 501, 'Une fois par partie, pendant ton tour.', 17)
  G.gems.forEach(
    (s, i) =>
      (mat +=
        rect(40 + i * 185, 530, 177, 106, '#edd3a1') +
        text(128 + i * 185, 563, s, 20, ink, 700) +
        text(128 + i * 185, 609, '○  ○  ○', 30)),
  )
  for (let i = 0; i < 2; i++)
    mat +=
      rect(40 + i * 464, 654, 454, 76, ink) +
      text(267 + i * 464, 700, 'Équipement ' + (i + 1), 22, gold, 700)
  save('plateau-' + id, mat, 1000, 760)
}
