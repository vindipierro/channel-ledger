import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import fs from 'node:fs'
import {begin,reachedTop} from '../core.mjs'

const script=fs.readFileSync(new URL('../scroll.js',import.meta.url),'utf8')
async function fixture(banner){
  const run=begin('7')
  run.oldest='12'
  let now=0,tick,stopped=false
  const list={scrollTop:0,scrollHeight:500,dispatchEvent(){},
    querySelector:selector=>selector.startsWith('[id')?{id:'chat-messages-7-12'}:null}
  const document={querySelector:()=>list,addEventListener(){},removeEventListener(){},dispatchEvent(){},
    createRange:()=>({setStart(){},setEndBefore(){},toString:()=>banner,cloneContents:()=>({querySelector:()=>null})})}
  vm.runInNewContext(script,{
    chrome:{runtime:{sendMessage:async({type})=>{
      if(type==='top')reachedTop(run)
      if(type==='halt')run.state='paused'
      return run
    }}},
    document,location:{pathname:'/channels/1/7'},getComputedStyle:()=>({overflowY:'auto'}),
    Date:{now:()=>now},setInterval:fn=>tick=fn,clearInterval:()=>stopped=true,
    CustomEvent:class{},Event:class{},addEventListener(){}
  })
  await new Promise(resolve=>setImmediate(resolve))
  return {run,list,stopped:()=>stopped,step:()=>{now+=2300;return tick()}}
}
test('channel and DM start banners end polling',async()=>{
  for(const text of ['Welcome to #general!', 'This is the beginning of your direct message history']){
    const f=await fixture(text)
    await f.step()
    assert.equal(f.run.state,'top')
    assert.ok(f.stopped())
  }
})
test('temporary top and changing history do not finish the run',async()=>{
  const f=await fixture('')
  for(let i=0;i<4;i++)await f.step()
  f.run.pages++
  await f.step()
  assert.equal(f.run.state,'running')
  for(let i=0;i<4;i++)await f.step()
  assert.equal(f.run.state,'paused')
  assert.ok(f.stopped())
})
test('start marker without captured history stays partial',()=>{
  const s=begin('7')
  reachedTop(s)
  assert.equal(s.state,'paused')
})
