import { build, context } from 'esbuild'
const watch = process.argv.includes('--watch')
const options: import('esbuild').BuildOptions = {
  entryPoints: { app: 'src/main.tsx', lab: 'src/statistics/worker.ts' },
  outdir: 'pages/dist',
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
