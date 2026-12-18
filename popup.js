import {channel} from './core.mjs'
const $=id=>document.getElementById(id)
const [tab]=await chrome.tabs.query({active:true,currentWindow:true})
const id=channel(tab.url)
const ask=async type=>{
  const result=await chrome.runtime.sendMessage({type,id,tab:tab.id})
  if(result?.error)throw Error(result.error)
  return result
}
$('name').textContent=id?tab.title.replace(/^Discord\s*\|\s*/,''):'Open a Discord channel on the web'
$('identity').textContent=id?'Channel '+id:'discord.com/channels'
let busy,locked=false
function fail(e){$('error').textContent=e.message}
async function refresh(){
  if(!id){$('start').disabled=true;return}
  const {s,busy:active}=await ask('status')
  busy=active
  $('start').textContent=busy?(busy===id?'Stop':'Stop export in other channel'):s?.state==='paused'?'Resume':'Export'
  $('count').textContent=(s?.count||0).toLocaleString()
  $('state').textContent=({running:'● In progress',paused:'Partial',boundary:'Possible start',top:'Top reached'})[s?.state]||'Ready'
  $('stats').textContent=s?s.pages+' pages this run · '+s.flagged+' flagged':''
  $('note').textContent=s?[s.until>Date.now()&&busy===id?'Rate limited · '+Math.ceil((s.until-Date.now())/1000)+'s remaining':s.note,...s.warnings].join(' '):'Save this conversation on this device.'
  $('files').hidden=!s
  $('remove').hidden=!s||!!busy
}
async function act(type){
  if(locked)return
  locked=true
  $('error').textContent=''
  try{await ask(type);await refresh()}catch(e){fail(e)}finally{locked=false}
}
$('start').onclick=()=>act(busy?'stop':'start')
$('remove').onclick=()=>{if(confirm('Delete this channel’s stored messages and progress?'))act('clear')}
for(const fmt of ['html','json'])$(fmt).onclick=()=>chrome.tabs.create({url:chrome.runtime.getURL('save.html#'+id+'-'+fmt)})
await refresh().catch(fail)
setInterval(()=>{if(!locked)refresh().catch(fail)},900)
