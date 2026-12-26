// Pulses and echoes in seconds. Each scene is shorter than its 4.8 s loop.
type Voice = [
  pitch: number,
  at: number,
  duration: number,
  level: number,
  wave?: OscillatorType,
]
export const landscapes: { name: string; voices: Voice[] }[] = [
  {
    name: 'Volcan · grondements',
    voices: [
      [55, 0, 4, 0.21],
      [56.1, 0, 4, 0.17],
      [82.4, 1.35, 0.72, 0.16, 'triangle'],
      [41.2, 2.1, 2.4, 0.22],
      [110, 3.8, 0.26, 0.08, 'triangle'],
    ],
  },
  {
    name: 'Forêt · chants d’oiseaux',
    voices: [
      [196, 0, 4, 0.055],
      [1175, 0.61, 0.16, 0.07],
      [1568, 0.73, 0.32, 0.045],
      [1319, 0.96, 0.2, 0.04],
      [880, 3.13, 0.14, 0.06],
      [1175, 3.26, 0.36, 0.055],
    ],
  },
  {
    name: 'Cryptes · chœur lointain',
    voices: [
      [110, 0, 4.7, 0.15],
      [164.8, 0.22, 4, 0.1],
      [219.4, 0.6, 3.8, 0.09],
      [261.63, 1.45, 3, 0.06],
      [329.63, 2.16, 2.55, 0.05],
    ],
  },
  {
    name: 'Cavernes · gouttes et échos',
    voices: [
      [73.42, 0, 4, 0.11],
      ...[0, 0.29, 0.58].flatMap((t, j): Voice[] => [
        [587, t + 0.42, 0.52, 0.11 / 2 ** j],
        [880, t + 2.32, 0.42, 0.09 / 2 ** j],
        [740, t + 2.69, 0.55, 0.09 / 2 ** j],
      ]),
    ],
  },
  {
    name: 'Îles célestes · carillon',
    voices: [
      [523.25, 0, 2.6, 0.085],
      [784, 0.47, 2.8, 0.066],
      [988, 1.14, 2.3, 0.04],
      [1046.5, 2.1, 2.56, 0.035],
      [659, 3.2, 1.44, 0.065],
    ],
  },
]
