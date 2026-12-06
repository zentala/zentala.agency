import {execFileSync} from 'node:child_process'
import {build} from 'esbuild'
import {transform} from '@astrojs/compiler'
import {experimental_AstroContainer as Container} from 'astro/container'
import {readFileSync,writeFileSync, mkdirSync, mkdtempSync} from 'node:fs'
import {resolve,dirname,join} from 'node:path'
import {PassThrough} from 'node:stream'
import assert from 'node:assert/strict'
import {JSDOM} from 'jsdom'
import {handleAnswersRequest} from './pack/package/runtime/answers-handler.js'
const base=resolve('.review-round7'), pkg=join(base,'pack/package/src')
const files=JSON.parse(readFileSync(join(base,'pack.json')))[0].files.map(f=>f.path)
assert(files.every(f=>/^(src\/|runtime\/|package\.json$|README\.md$)/.test(f)))
const manifest=JSON.parse(readFileSync(join(base,'pack/package/package.json')))
for(const rev of ['b426fd7','a377aa4']){
 const original=JSON.parse(execFileSync('git',['show',rev+':packages/decide-board/package.json']))
 assert.deepEqual(manifest.exports,original.exports)
}
for(const value of Object.values(manifest.exports)){
 for(const target of typeof value==='string'?[value]:Object.values(value)) assert.ok(files.includes(target.slice(2)))
}
const store=mkdtempSync(join(base,'store/board-'))
writeFileSync(join(store,'DECIDE.md'), '## One\n- [ ] 2026-01-01 · A: First · options: A yes\n- [ ] 2026-01-01 · B: Second · options: A yes\n## Two\n- [ ] 2026-01-01 · C: Third · options: A yes\n- [ ] 2026-01-01 · (później) D: Later · options: A yes\n')
mkdirSync(join(store,'answers'));writeFileSync(join(store,'answers/2000-01-01.jsonl'),'{"id":"C","at":"2000-01-01"}\n')
const readerBundle=join(base,'reader.mjs')
await build({entryPoints:[join(pkg,'server/reader.ts')],outfile:readerBundle,bundle:true,platform:'node',format:'esm'})
const reader=(await import(readerBundle)).createDecisionReader(store)
let baseline=false
const plugin={name:'synthetic-host',setup(b){
 b.onResolve({filter:/^@internal\/decide-board\/(ui|core)$/},a=>({path:join(pkg,a.path.endsWith('ui')?'ui/DecisionBoard.astro':'core/index.ts')}))
 b.onResolve({filter:/^@\/lib\/admin\/reader$/},()=>({path:'reader',namespace:'wire'}))
 b.onLoad({filter:/.*/,namespace:'wire'},()=>({contents:'export const getDecisionReader=()=>globalThis.round7Reader'}))
 b.onResolve({filter:/\.astro$/},a=>({path:a.path.startsWith('@/')?resolve('src',a.path.slice(2)):resolve(a.resolveDir,a.path)}))
 b.onResolve({filter:/^@\//},a=>({path:resolve('src',a.path.slice(2)+'.ts')}))
 b.onLoad({filter:/\.astro$/},async a=>{
 let src=readFileSync(a.path,'utf8')
 if(baseline){const rel=a.path.startsWith(pkg)?'packages/decide-board/src'+a.path.slice(pkg.length):a.path.slice(resolve('.').length+1);src=execFileSync('git',['show',baseline+':'+rel],{encoding:'utf8'})}
 if(a.path.endsWith('/Layout.astro')) src=src.match(/<main>[\s\S]*?<\/main>/)[0]
 if(/\/(SiteIcon|CardBackgroundIcon)\.astro$/.test(a.path)) src='<i></i>'
 if(a.path.endsWith('/Button.astro')) src='<button>{Astro.props.text}</button>'
 const {code}=await transform(src,{filename:a.path,internalURL:'astro/compiler-runtime',resultScopedSlot:true,resolvePath:s=>s})
 return {contents:code,loader:'ts',resolveDir:dirname(a.path)}
 })
 b.onResolve({filter:/\.css($|\?)/},()=>({path:'css',namespace:'styles'}))
 b.onLoad({filter:/.*/,namespace:'styles'},()=>({contents:''}))
}}
const built=join(base,'host.mjs')
await build({entryPoints:[resolve('src/components/admin/DecisionBoard.astro')],bundle:true,format:'esm',platform:'node',external:['astro','astro/*'],outfile:built,plugins:[plugin]})
globalThis.round7Reader=reader
const component=(await import(built)).default,container=await Container.create()
const render=async()=>new JSDOM(await container.renderToString(component),{runScripts:'outside-only'})
const client=(await build({entryPoints:[join(pkg,'client/actions.ts')],bundle:true,write:false,format:'iife'})).outputFiles[0].text
const dom=await render(), w=dom.window,d=w.document
const counts=node=>[...(node.querySelector('main')??node).querySelectorAll('h2 [data-answered-total], .figure[data-answered-total], [data-group-count-label]')].map(e=>e.hasAttribute('data-group-count-label')?Number(e.previousElementSibling.querySelector('.section-subhead').textContent.split(': ').pop()):Number(e.textContent))
const verify=async(expected)=>{assert.deepEqual(counts(d),expected);assert.deepEqual(counts((await render()).window.document),expected)}
await verify([1,1,0,1])
assert(d.querySelector('h2 [data-answered-total]').closest('h2').classList.contains('hero-reveal'))
const outside=d.createElement('span');outside.dataset.answeredTotal='';outside.textContent='99';d.body.prepend(outside)
const get=id=>d.querySelector('[data-decision-id="'+id+'"]'),note=id=>get(id).querySelector('textarea')
const edit=(id,value)=>{note(id).value=value;note(id).dispatchEvent(new w.Event('input',{bubbles:true}))}
const click=()=>d.querySelector('[data-action="save"] button').click()
const bodies=[],receipts=[]
let release,partial=true
w.fetch=async(_,opts)=>{
 const batch=JSON.parse(opts.body).answers;bodies.push(batch)
 await new Promise(r=>release=r)
 const req=Object.assign(new PassThrough(),{method:'POST',headers:{'content-type':'application/json'}})
 const res={setHeader(){},end(text){receipts.push(JSON.parse(text))}}
 const adapter=partial?{...reader,appendAnswers:rows=>reader.appendAnswers(rows.filter(r=>r.id==='B'))}:reader
 const done=handleAnswersRequest(req,res,adapter);req.end(opts.body);await done
 return {ok:res.statusCode===200,json:async()=>receipts.at(-1)}
}
const second=d.createElement('aside')
second.innerHTML=(await render()).window.document.querySelector('main').innerHTML
const secondBoard=second.querySelector('[data-decide-board]')
const secondHero=second.querySelector('h2 [data-answered-total]')
secondHero.id='second-hero';secondBoard.dataset.externalTotalId=secondHero.id
d.body.append(second)
assert(!secondBoard.contains(secondHero))
assert.deepEqual(counts(second),[1,1,0,1])
w.eval(client);const settle=async()=>{release();await new Promise(r=>setImmediate(r))}
edit('A','one');edit('B','two');edit('C','legacy edit');edit('D','deferred');click()
edit('B','newer');click();assert.equal(bodies.length,1);await settle()
assert.equal(receipts[0].saved,1);assert.deepEqual(receipts[0].persisted.map(r=>r.id).sort(),['B','C'])
await verify([2,2,1,1]);assert.equal(note('B').value,'newer');assert.equal(get('B').dataset.savedNote,'two')
assert.deepEqual([...d.querySelectorAll('[data-changed]')].map(e=>e.dataset.decisionId),['A','B','C','D'])
partial=false;click();assert.deepEqual(bodies[1].map(r=>r.note),['one','newer','legacy edit','deferred']);await settle()
assert.deepEqual(receipts[1],{ok:true,saved:4});await verify([3,3,2,1]);click();assert.equal(bodies.length,2)
assert.equal(d.querySelectorAll('[data-changed]').length,0);assert.equal(outside.textContent,'99')
assert.deepEqual(counts(second),[1,1,0,1])
const other=mkdtempSync(join(base,'store/other-'))
writeFileSync(join(other,'DECIDE.md'),readFileSync(join(store,'DECIDE.md')))
mkdirSync(join(other,'answers'));writeFileSync(join(other,'answers/2000-01-01.jsonl'),'{"id":"C","at":"2000-01-01"}\n')
const reader2=(await import(readerBundle)).createDecisionReader(other)
w.fetch=async(_,opts)=>{
 const req=Object.assign(new PassThrough(),{method:'POST',headers:{'content-type':'application/json'}})
 let body;const res={setHeader(){},end(text){body=JSON.parse(text)}}
 const done=handleAnswersRequest(req,res,reader2);req.end(opts.body);await done
 return {ok:res.statusCode===200,json:async()=>body}
}
secondBoard.querySelector('textarea').value='on second only'
secondBoard.querySelector('[data-action="save"] button').click()
await new Promise(r=>setImmediate(r))
assert.deepEqual(counts(second),[2,2,1,1]);await verify([3,3,2,1])
assert.equal(outside.textContent,'99')
globalThis.round7Reader=reader2;assert.deepEqual(counts((await render()).window.document),counts(second))
globalThis.round7Reader=reader
console.log('PASS packed runtime, full receipt, non-prefix partial, in-flight edits, retry, legacy/deferred, host markup & re-render counts')

if(process.argv.includes('--hero-style')){
 const selector=readFileSync('src/components/dev/variant-switcher/dev-variants.scss','utf8').match(/^html\[data-v-first-view[^\n{]+/m)[0].trim()
 const sample=doc=>{
  const hero=doc.querySelector('main h1').closest('section')
  delete doc.documentElement.dataset.vFirstView
  const normal=hero.matches(selector)
  doc.documentElement.dataset.vFirstView='full'
  return [normal,hero.matches(selector)]
 }
 for(const [rev,expected] of [['b426fd7',[false,true]],['a377aa4',[false,false]]]){
  baseline=rev
  const output=join(base,rev+'-host.mjs')
  await build({entryPoints:[resolve('src/components/admin/DecisionBoard.astro')],bundle:true,format:'esm',platform:'node',external:['astro','astro/*'],outfile:output,plugins:[plugin]})
  const doc=new JSDOM(await container.renderToString((await import(output)).default)).window.document
  assert.deepEqual(sample(doc),expected);console.log(rev, 'normal/full',expected)
 }
 assert.deepEqual(sample(d),[false,true]);console.log('30cd924 normal/full',sample(d),'two-board isolation, reload and exports PASS')
}
