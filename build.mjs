import { build } from 'esbuild'
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
await build({
  entryPoints: ['main.jsx'],
  bundle: true,
  jsx: 'automatic',
  tsconfigRaw: { compilerOptions: { alwaysStrict: true, jsx: 'react-jsx' } },
  minify: true,
  outfile: 'docs/bundle.js',
  legalComments: 'inline',
  target: ['safari16', 'chrome105'],
  format: 'iife',
  define: { 'process.env.NODE_ENV': '"production"' },
})
const assets = readdirSync('docs')
  .filter((f) => !['sw.js', '.nojekyll', '.DS_Store'].includes(f))
  .sort()
const worker = readFileSync('worker-template.js', 'utf8')
const hash = createHash('sha256').update(worker)
for (const f of assets) hash.update(f).update(readFileSync('docs/' + f))
writeFileSync(
  'docs/sw.js',
  worker
    .replace('REVISION', hash.digest('hex').slice(0, 16))
    .replace('/*ASSETS*/ []', JSON.stringify(assets)),
)
console.log('Built RizzLab with ' + assets.length + ' offline assets.')
