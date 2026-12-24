// Offline fixtures only. Run from repo root. Output is private and git-ignored.
const {createRequire} = process.getBuiltinModule('node:module')
const load = createRequire(__filename)
const {buildSync} = load('esbuild')
const fs = process.getBuiltinModule('node:fs')
const path = process.getBuiltinModule('node:path')
const {createHash} = process.getBuiltinModule('node:crypto')
const localRequire = createRequire(path.resolve('package.json'))
const nodePaths = [path.dirname(path.dirname(require.resolve('react')))]
const out = 'data/generated/'
const c = JSON.parse(fs.readFileSync(out+'case.json','utf8'))
const source = fs.readFileSync('provided/shree_ganesh_polymers_tally.xml')
if(c.sourceSha256!==createHash('sha256').update(source).digest('hex') || c.version!=='finance-2')
  throw Error('Regenerate finance-2 from the supplied XML first')
const adapter = buildSync({entryPoints:['tests/finance/review-fixtures.ts'],bundle:true,platform:'node',write:false})
const api = {}
new Function('module','require',adapter.outputFiles[0].text)(api,localRequire)
const result = buildSync({stdin:{contents:`
  import React from 'react'
  import {createRoot} from 'react-dom/client'
  import Review from './components/review/Review'
  const session = JSON.parse(document.getElementById('case').textContent)
  const root = createRoot(document.getElementById('root'))
  function render(next){root.render(<Review session={next}/>)}
  render(session)
  ${process.argv.includes('--test-adapter') ? 'window.testRender = render' : ''}
`,loader:'tsx',resolveDir:process.cwd()},bundle:true,write:false,minify:true,
  define:{'process.env.NODE_ENV':'"production"'},nodePaths,outfile:'review.js',jsx:'automatic'})
const asset = ext=>result.outputFiles.find(f=>f.path.endsWith(ext)).text
for (const mode of ['full','customers','summary','refused','waiting','empty','errors','pending']) {
  const session = mode==='pending'?null:{localPrint:mode==='full',revision:'preview-'+mode,status:'reviewing',data:api.exports.fixture(c,['waiting','refused'].includes(mode)?'summary':mode),
    ...(mode==='waiting'?{pending:['buyers']}:mode==='refused'?{refused:['buyers']}:{})}
  const data = JSON.stringify(session).replaceAll('<','\\u003c')
  const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'none'; form-action 'none'">
  <title>Horizon · Local review</title><style>body{margin:0}${asset('.css')}</style>
  <div id="root"></div><script id="case" type="application/json">${data}</script>
  <script>${asset('.js').replace(/<\/script/gi,'<\\/script')}</script></html>`
  if(process.argv.includes('--test-adapter')){
    if(mode==='empty')fs.writeFileSync(out+'adapter-test.html',html)
  }else fs.writeFileSync(out+'review-'+mode+'.html',html)
}
