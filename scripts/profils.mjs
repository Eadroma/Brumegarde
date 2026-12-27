import { run } from '../engine/simulation.mts'
for (const plan of ['table découverte', 'table normale', 'table experte'])
  for (let n = 3; n <= 6; n++) {
    let rounds = 0,
      fail = 0
    const runs = Number(process.argv[2] ?? 60)
    for (let i = 0; i < runs; i++) {
      const g = run(n, i, {}, plan)
      if (g.winner < 0) {
        fail++
        console.error(plan, n, 'graine', i)
      } else rounds += g.rounds
    }
    console.log(
      plan,
      n,
      (rounds / (runs - fail)).toFixed(2),
      fail + ' inachevées sur ' + runs,
    )
    if (fail) process.exitCode = 1
  }
