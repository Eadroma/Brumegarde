import * as G from '../engine/rules.mts'
import * as fs from 'node:fs'

const md = fs.readFileSync(
  import.meta.dirname +
    '/..' +
    '/sources/Sans_Foi_ni_Roi_V18_Regles_et_tests.md',
  'utf8',
)
const styles = fs.readFileSync(
  import.meta.dirname + '/..' + '/src/styles/rancune.css',
  'utf8',
)
await import('./material.mts')
const sheet = (name: string, label: string) =>
  `<img src="cartes/v18/${name}.svg" alt="${label}">`
const replacements = () =>
  group(
    'Personnages · rectos',
    [2, 4].map((i) => sheet('fiche-' + i, G.heroes[i])),
  ) +
  group(
    'Verso commun · 6 exemplaires',
    Array(6).fill(sheet('memo', 'Mon tour')),
  ) +
  group(
    'Plateaux individuels',
    [2, 4].map((i) => sheet('plateau-' + i, G.heroes[i])),
  )
const group = (label: string, content: string[]) =>
  '<h2>' + label + '</h2><section>' + content.join('') + '</section>'
const rawImage = (id: string, name: string) =>
  `<img src="cartes/v16/${id}.jpg" alt="${name}" loading="lazy">`
const img = (id: string, name: string) =>
  id === 'a20'
    ? `<span class="rancune">${rawImage(id, name)}<span>AVANT LA RÉVÉLATION</span><span>${G.actions[20][1]}</span></span>`
    : rawImage(id, name)
const challenges = G.lands
  .map((land, t) =>
    group(
      land,
      G.creatures[t].map((name, k) => {
        const c = G.challenge(t, k)
        return `<article tabindex="0" style="--territory:${['#ba3726', '#437646', '#7d499e', '#926337', '#68acce'][t]};--band:${['#568649', '#a67e21', '#b35419', '#983748', '#7e509d'][c.d]}">
 <header>${G.levels[c.d]}</header><b>${name}</b>${img('d' + (10 * t + k), name)}
 <div>${G.stats[c.stat]}</div><strong>${c.mode}</strong>
 <p>${c.mode === 'DUO' ? '' : 'Solo > ' + c.solo}　${c.mode === 'SOLO' ? '' : 'Duo > ' + c.duo}</p>
 <footer>Gain · 2 moitiés + ${c.gold} or<br>Échec · −${G.penalties[c.pen]} par joueur</footer></article>`
      }),
    ),
  )
  .join('')
let groups = (
  [
    [0, 21, '24 attaques'],
    [21, 34, '16 défenses'],
    [34, 52, '20 bonus'],
  ] satisfies [number, number, string][]
)
  .map(([start, end, title]) =>
    group(
      title,
      G.actions
        .slice(start, end)
        .map(
          ([name, effect, n], i) =>
            `<figure tabindex="0">${img('a' + (start + i), name)}<figcaption>× ${n} · ${effect}</figcaption></figure>`,
        ),
    ),
  )
  .join('')
groups += group(
  '24 équipements',
  G.items.map(
    ([name, rule], i) =>
      `<figure tabindex="0">${img('e' + i, name)}<figcaption>${rule}</figcaption></figure>`,
  ),
)
fs.writeFileSync(
  import.meta.dirname + '/..' + '/pages/Cartes.html',
  `<!doctype html><html lang="fr"><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="icon" href="./favicon.ico" sizes="16x16 32x32 48x48" /><link rel="icon" href="./favicon.svg" type="image/svg+xml" sizes="any" /><link rel="apple-touch-icon" href="./apple-touch-icon.png" sizes="180x180" /><title>Brumegarde • V18</title><style>
body{background:#211c34;color:#fff4d7;font:16px/1.45 system-ui;margin:4%}section{display:flex;flex-wrap:wrap;gap:15px}a{color:inherit}article,figure{width:242px;margin:0;box-sizing:border-box;break-inside:avoid}article{padding:7px;text-align:center;background:#fff4df;color:#33232e;border:4px solid var(--territory);border-radius:14px;font-size:14px}img{width:100%;border-radius:12px}article img{height:142px;object-fit:contain}header,strong,article div{display:block;color:white;text-transform:uppercase;background:var(--band);border-radius:5px;padding:3px;font-weight:bold}strong{background:#432f3e}article div{background:#e8d7b8;color:#302138;margin-bottom:4px}p,b{display:block;margin:6px auto}footer,figcaption{font-size:13px}footer{border-top:1px solid #d5ba95;padding-top:6px}
@media screen{section{justify-content:center}figure,article{transition:transform .18s;scroll-margin-block:100px}figure{padding:5px;border-radius:12px;background:#211c34}}
@media screen and (min-width:720px) and (min-height:580px){section{padding-inline:48px}article:is(:hover,:focus-visible),figure:is(:hover,:focus-visible){position:relative;z-index:1;transform:scale(1.38);box-shadow:0 12px 30px #0007}}
${styles}
@media(prefers-reduced-motion:reduce){figure,article{transition:none}}
@media print{body{color:black;background:white;margin:0}section{gap:3mm}figure,article{width:60mm}h2{break-before:page}article{print-color-adjust:exact}}.kit section>img{width:242px}.kit section:last-child>img{width:min(700px,100%)}@media print{.kit section>img{width:59mm}.kit section:last-child>img{width:165mm;break-inside:avoid}.kit img{print-color-adjust:exact}body:has(#remplacements:target)>:not(.kit){display:none}}</style>
<a href="index.html">← Jouer</a>　<a href="Regles.html">Règlement intégral</a>
<a href="#remplacements">Fiches et plateaux à imprimer</a><h1>Brumegarde · Les 134 cartes V18</h1><p>Les seuils du règlement V18 remplacent ceux des planches Défi V2. Les annexes V18 précisent les interactions. Chaque modèle d’Action est présenté une fois avec sa quantité.</p>${challenges}${groups}<div class="kit" id="remplacements">${replacements()}</div></html>`,
)
let table = false,
  body = ''
for (let line of md.split('\n')) {
  line = line
    .trim()
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
  if (line.startsWith('|')) {
    if (!table) {
      body += '<div><table>'
      table = true
    }
    if (!line.startsWith('|---'))
      body +=
        '<tr>' +
        line
          .slice(1, -1)
          .split('|')
          .map((s) => '<td>' + s + '</td>')
          .join('') +
        '</tr>'
    continue
  }
  if (table) {
    body += '</table></div>'
    table = false
  }
  const m = line.match(/^(#+) (.*)/)
  if (m) body += '<h' + m[1].length + '>' + m[2] + '</h' + m[1].length + '>'
  else if (line) body += '<p>' + line.replace(/^- /, '• ') + '</p>'
}
fs.writeFileSync(
  import.meta.dirname + '/..' + '/pages/Regles.html',
  `<!doctype html><html lang="fr"><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="icon" href="./favicon.ico" sizes="16x16 32x32 48x48" /><link rel="icon" href="./favicon.svg" type="image/svg+xml" sizes="any" /><link rel="apple-touch-icon" href="./apple-touch-icon.png" sizes="180x180" /><title>Brumegarde · V18</title><style>body{background:#fff5da;color:#31233b;max-width:780px;padding:20px;margin:auto;font:17px/1.5 system-ui}h1,h2,h3{font-family:Georgia}h2{border-top:1px solid #ae964f;padding-top:16px}div{overflow:auto}td{padding:6px;border-bottom:1px solid #dbc591}tr:first-child{background:#302138;color:white}</style><a href="index.html">Jouer</a>　<a href="Cartes.html">Catalogue</a>${body}</html>`,
)
