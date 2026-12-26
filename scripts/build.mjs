import { existsSync } from 'node:fs'
if (
  !process.argv.includes('--public') &&
  existsSync('sources/Sans_Foi_ni_Roi_V18_Regles_et_tests.md')
)
  await import('../catalogue.js')
import { build, context } from 'esbuild'
const watch = process.argv.includes('--watch')
const options = {
  entryPoints: { app: 'src/main.tsx', lab: 'src/statistics/worker.ts' },
  outdir: 'dist',
  bundle: true,
  format: 'iife',
  target: 'es2022',
  minify: !watch,
  sourcemap: watch ? 'inline' : false,
  logLevel: 'info',
  define: {
    'process.env.NODE_ENV': JSON.stringify(
      watch ? 'development' : 'production',
    ),
  },
}
if (watch) {
  const ctx = await context(options)
  await ctx.watch()
} else await build(options)
