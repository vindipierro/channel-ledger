import {snapshot} from './db.mjs'
import {html} from './render.mjs'
try {
  const [,id,format]=/^#(\d+)-(json|html)$/.exec(location.hash)
  const data=await snapshot(id)
  if(!data.run)throw Error('Archive unavailable.')
  const {job}=await chrome.storage.session.get('job')
  if(data.run.state==='running' && job?.id!==id){
    data.run.state='paused'
    data.run.note='Interrupted. Partial archive.'
  }
  data.saved=new Date().toISOString()
  data.limitations='Unverified coverage. Deleted, hidden, inaccessible or uncaptured messages may be absent. Attachment links can expire. Rich media excluded.'
  const json=format==='json'
  const blob=new Blob(json?[JSON.stringify(data,null,2)]:html(data),{type:json?'application/json':'text/html;charset=utf-8'})
  const a=document.createElement('a')
  a.download='channel-'+id+'.'+format
  a.href=URL.createObjectURL(blob)
  a.textContent='Save '+a.download+' again'
  document.body.replaceChildren('Download requested. You can close this tab after saving. ',a)
  a.click()
}catch(e){document.body.textContent='Could not save archive. '+e.message}
