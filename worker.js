import {channel,begin,page,pause,numeric,reachedTop} from './core.mjs'
import {read,commit,clear} from './db.mjs'
const session=chrome.storage.session
let queue=Promise.resolve()
function enqueue(fn){
  const next=queue.then(fn)
  queue=next.catch(()=>{})
  return next
}
async function stop(job,note) {
  await session.remove('job')
  const s=await read(job.id)
  if(s?.state==='running'){pause(s,note);await commit(s)}
  return s
}
async function handle(msg,sender){
  const {type,id,tab}=msg
  if(!numeric(id))return
  const {job,failure}=await session.get(['job','failure'])
  if(sender.tab && (!job || job.tab!==sender.tab.id))return
  const s=await read(id)
  if(sender.tab){
    if(job?.tab!==sender.tab.id||job.id!==id||channel(sender.url)!==id||sender.frameId!==0)return
    if(type==='hello' && !job.doc){
      job.doc=sender.documentId
      await session.set({job})
    }
    if(job.doc!==sender.documentId)return
    if(type==='halt')return stop(job,msg.note)
    if(type==='top'){
      reachedTop(s)
      await commit(s)
      await session.remove('job')
      return s
    }
    if(type==='page'){
      const p=msg.p
      if(p.before!==null&&!numeric(p.before))return stop(job,'Invalid cursor.')
      const rows=page(s,p)
      await commit(s,rows)
      if(s.state!=='running')await session.remove('job')
    }
    return s
  }
  if(type==='status'){
    if(job?.id===id && !job.doc && Date.now()-Date.parse(s.started)>45000){
      return {s:await stop(job,'Discord did not connect. Check site access and resume.')}
    }
    if(s?.state==='running'&&job?.id!==id)pause(s,failure===id?'Capture failed. Check storage space.':'Interrupted. Resume to scan again.')
    return {s,busy:job?.id}
  }
  if(type==='stop'&&job)return stop(job,'Stopped by user. Archive is partial.')
  if(job)throw Error('Stop the active export first.')
  if(type==='clear')return clear(id)
  if(type==='start'){
    if(s?.until>Date.now())throw Error('Wait for the rate limit to expire before resuming.')
    if(channel((await chrome.tabs.get(tab)).url)!==id)throw Error('Reopen the channel.')
    await commit(begin(id,s))
    await session.set({job:{tab,id},failure:null})
    try{await chrome.tabs.reload(tab)}catch(e){await session.remove('job');throw e}
  }
}
chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
  enqueue(()=>handle(msg,sender)).then(x=>reply(x??null),async e=>{
    if(sender.tab)await session.set({job:null,failure:msg.id})
    reply({error:e.message||'Local storage failed.'})
  })
  return true
})
function interrupt(tab){
  enqueue(async()=>{
    const {job}=await session.get('job')
    if(job?.tab===tab)await stop(job,'Tab closed or reloaded. Partial archive.')
  })
}
chrome.tabs.onRemoved.addListener(tab=>interrupt(tab))
