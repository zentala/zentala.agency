import { JSDOM } from 'jsdom'
import { build } from 'esbuild'
import { PassThrough } from 'node:stream'
import assert from 'node:assert/strict'
import { handleAnswersRequest } from '../packages/decide-board/runtime/answers-handler.js'
const bundle = async (entry, format) => (await build({entryPoints:[entry], bundle:true, write:false, format,platform:'browser'})).outputFiles[0].text
const client = await bundle('packages/decide-board/src/client/actions.ts','iife')
const {buildBoard,parseDecide} = await import('data:text/javascript;base64,'+Buffer.from(await bundle('packages/decide-board/src/core/index.ts','esm')).toString('base64'))
const {items} = parseDecide('## One\n- [ ] 2026-01-01 · A-1: Alpha · options: A yes\n- [ ] 2026-01-01 · A-2: Beta · options: A yes')
assert.equal(items.length,2)
const records=[]
let limit=2
const reader={readDecisions:()=>({items}),readAnswers:()=>records,appendAnswers(batch){const saved=batch.slice(0,limit);records.push(...saved);return saved.length}}
const label='2 do podjęcia, z odpowiedzią: '
const dom = new JSDOM('<div data-decide-board><b data-answered-total>0</b><header><p>'+label+'0</p></header><div data-group-count-label="'+label+'">'+items.map(i=>'<div data-decision-id="'+i.id+'"><textarea></textarea></div>').join('')+'</div><button data-action="save">save</button><span data-board-status></span></div>',{runScripts:'outside-only'})
const w=dom.window,d=w.document
let finish
w.fetch=async (_,opts)=>{await new Promise(r=>finish=r);const req=new PassThrough();Object.assign(req,{method:'POST',headers:{'content-type':'application/json'}});let payload;const res={setHeader(){},end(s){payload=JSON.parse(s)}};const handled=handleAnswersRequest(req,res,reader);req.end(opts.body);await handled;return {ok:res.statusCode===200,json:async()=>payload}}
w.eval(client)
const notes=d.querySelectorAll('textarea'),btn=d.querySelector('button')
const state=()=>[Number(d.querySelector('b').textContent),Number(d.querySelector('p').textContent.slice(label.length))]
const reload=()=>{const b=buildBoard(items,reader.readAnswers());return [b.answeredCount,b.groups[0].answered]}
const settle=async()=>{finish();await new Promise(r=>setTimeout(r,10))}
if(process.argv[2]==='partial'){
  limit=1;notes[0].value='one';notes[1].value='two';btn.click();await settle()
  console.log('status',d.querySelector('span').textContent,'session',state(),'reload model',reload(),'second dirty',notes[1].parentNode.hasAttribute('data-changed'))
  assert.deepEqual(state(),reload())
}else{
  notes[0].value='sent';btn.click();notes[0].value='still drafting';notes[1].value='unsent';notes[1].dispatchEvent(new w.Event('input',{bubbles:true}))
  assert.deepEqual(state(),[0,0]);await settle();assert.deepEqual(state(),[1,1]);assert.deepEqual(state(),reload())
  assert.equal(notes[0].parentNode.dataset.savedNote,'sent');assert.equal(notes[0].value,'still drafting');assert.ok(notes[0].parentNode.hasAttribute('data-changed'));assert.ok(notes[1].parentNode.hasAttribute('data-changed'))
  btn.click();await settle();assert.deepEqual(state(),[2,2]);assert.deepEqual(state(),reload());btn.click();assert.deepEqual(state(),[2,2]);console.log('pending edits, second save, unchanged retry and reload model passed')
}
