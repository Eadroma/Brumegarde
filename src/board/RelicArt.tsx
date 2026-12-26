// Petite gravure à deux tons pour rester lisible sur une pièce de 24 px.
const emblems = [
  <g key="ruby">
    <path d="M3 11 9 4H23L29 11 16 28Z" fill="#ed4753" />
    <path
      d="M3 11H29M9 4 11 11 16 28 21 11 23 4M11 11 16 4 21 11"
      fill="#ffb28e"
      strokeWidth="1.6"
    />
    <path d="M16 25 12 12H20Z" fill="#be193e" stroke="none" />
  </g>,
  <g key="phial">
    <path d="M12 4H20V12Q33 26 21 28H11Q-1 26 12 12Z" fill="#fff5c3" />
    <path
      d="M9 18Q13 16 17 18T23 18Q29 27 19 27H12Q3 26 9 18"
      fill="#21986d"
      strokeWidth="1.5"
    />
    <path d="M10 7H22V3H10Z" fill="#ee994b" />
    <circle cx="13" cy="21" r="2" fill="#fffabe" stroke="none" />
  </g>,
  <g key="key" fill="#ffdb7d" transform="rotate(42 16 16)">
    <path d="M14 15A7 7 0 1 1 18 15V20H23V24H18V28H14Z" />
    <path d="M16 5 19 9 16 12 13 9Z" fill="#8e4aae" strokeWidth="1.4" />
  </g>,
  <g key="eye">
    <path d="M2 16Q16-2 30 16Q16 34 2 16Z" fill="#ffefc2" />
    <circle cx="16" cy="16" r="7" fill="#cc7239" />
    <path d="M16 11 18 16 16 21 14 16Z" fill="#301a25" />
    <circle cx="13" cy="13" r="2" fill="white" stroke="none" />
    <path d="M16 2V5M16 27V30" />
  </g>,
  <g key="amulet">
    <path d="M11 2 16 8 21 2" fill="none" />
    <path d="M16 6 28 16 16 29 4 16Z" fill="#ffcb64" />
    <path
      d="M16 10 18 15 23 16 18 18 16 24 14 18 9 16 14 15Z"
      strokeWidth="1.5"
      fill="#409ee4"
    />
  </g>,
]
export function RelicArt({ id }: { id: number }) {
  return (
    <svg
      viewBox="0 0 32 32"
      stroke="#351c2d"
      strokeWidth="2.2"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
    >
      {emblems[id]}
    </svg>
  )
}
