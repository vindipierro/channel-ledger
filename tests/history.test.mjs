import test from 'node:test'
import assert from 'node:assert/strict'
import {begin,page,pause,channel} from '../core.mjs'
import {html} from '../render.mjs'
import vm from 'node:vm'
import fs from 'node:fs'
const batch=(ids,before=null)=>({status:200,before,rows:ids.map(id=>({id,channel_id:'7',content:'hello'}))})
test('generic channel detection',()=>{
  assert.equal(channel('https://discord.com/channels/@me/7'),'7')
  assert.equal(channel('https://canary.discord.com/channels/1/123/4'),'123')
  assert.equal(channel('https://example.com/channels/1/123'),undefined)
})
test('pagination keeps exact snowflakes and continues after short pages',()=>{
  const s=begin('7')
  page(s,batch(['999999999999999999','999999999999999998']))
  assert.equal(s.oldest,'999999999999999998')
  page(s,batch(['9'],s.oldest))
  assert.equal(s.oldest,'9')
  assert.equal(s.state,'running')
  page(s,batch([],s.oldest))
  assert.equal(s.state,'boundary')
})
test('overlap and duplicate rows',()=>{
  const s=begin('7')
  const first=page(s,batch(['9','8','8']))
  assert.equal(first.length,2)
  const all=[...first,...page(s,batch(['8','7'],'8'))]
  assert.equal(new Map(all.map(m=>[m.id,m])).size,3)
  for(let i=0;i<3;i++)page(s,batch(['7'],'7'))
  assert.equal(s.state,'paused')
})
test('empty initial page, missing permission and cursor gap stay partial',()=>{
  for(const p of [batch([]),{status:403},{status:404},{status:0}]){
    const s=begin('7');page(s,p);assert.equal(s.state,'paused')
  }
  const s=begin('7')
  page(s,batch(['9']))
  page(s,batch(['6'],'7'))
  page(s,batch([],'6'))
  assert.equal(s.state,'paused')
  assert.ok(s.warnings.length)
})
test('429 respects retry delay and shorter subsequent limits',()=>{
  const s=begin('7')
  page(s,{status:429,retry:15.5},100)
  page(s,{status:429,retry:2},200)
  assert.equal(s.until,16600)
  assert.equal(begin("7",s).until,16600)
  assert.equal(s.pages,0)
})
test('stop ignores late data and restart preserves count',()=>{
  const s=begin('7');s.count=5;pause(s,'Stopped')
  assert.deepEqual(page(s,batch(['5'])),[])
  const next=begin('7',s)
  assert.equal(next.count,5)
  assert.equal(page(next,batch(['5'])).length,1)
})
test('cross-channel and unsafe content',()=>{
  const run=begin('7')
  const p=batch(['1'])
  p.rows[0].content='</script><img src=x>'
  p.rows[0].attachments=[{url:'javascript:alert(1)'}]
  const messages=page(run,p)
  assert.doesNotMatch(html({run,messages}).join(''),/<img|javascript:/)
  p.rows[0].channel_id='8'
  assert.deepEqual(page(run,p),[])
})
test('mock fetch passes response through, observes only selected history and ignores options',async()=>{
  const events=[],listeners={}
  const document={addEventListener:(k,v)=>listeners[k]=v,dispatchEvent:e=>events.push(JSON.parse(e.detail))}
  const res=new Response(JSON.stringify(batch(['3']).rows))
  const window={fetch:()=>Promise.resolve(res)}
  vm.runInNewContext(fs.readFileSync(new URL('../observe.js',import.meta.url),'utf8'),{
    document,window,location:new URL('https://discord.com/channels/1/7'),URL,Request,
    XMLHttpRequest:class{},CustomEvent:class{constructor(k,v){this.detail=v.detail}}
  })
  const url='/api/v10/channels/7/messages?before=4&limit=20'
  await window.fetch(url)
  listeners['ledger-switch']({detail:'7'})
  await window.fetch(url.replace('/7/','/8/'))
  assert.equal(await window.fetch(url,new Proxy({},{get(){throw Error('options read')}})),res)
  await new Promise(resolve=>setTimeout(resolve,40))
  assert.equal(events.length,1)
  assert.equal(events[0].before,'4')
  assert.equal(events[0].rows[0].id,'3')
  assert.equal(res.bodyUsed,false)
})
