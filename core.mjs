export function channel(url) {
  return /^https:\/\/(?:(?:ptb|canary)\.)?discord\.com\/channels\/(?:@me|\d+)\/(\d+)(?:[/?#]|$)/.exec(url)?.[1]
}
export const numeric = x => typeof x==='string' && /^\d{1,22}$/.test(x)
const string = x => typeof x==='string' ? x : null
export function clean(m) {
  const a=m.author
  const attachments=(Array.isArray(m.attachments)?m.attachments:[]).map(f=>({
    filename:string(f?.filename), url:/^https:\/\//i.test(string(f?.url))?f.url:null
  }))
  const missing=[]
  if (!a?.username || !a?.id) missing.push('author incomplete')
  if (!m.timestamp) missing.push('timestamp missing')
  if (!m.content) missing.push('no text supplied')
  if (!Array.isArray(m.attachments)||attachments.some(f=>!f.url)) missing.push('attachment data incomplete')
  if (m.extra || m.embeds?.length || m.sticker_items?.length || m.poll || m.components?.length) missing.push('rich content omitted')
  return {id:m.id,author:{id:string(a?.id),username:string(a?.username),display:string(a?.global_name??a?.display)},
    timestamp:string(m.timestamp),text:string(m.content),attachments,missing}
}
export function begin(id,previous={}) {
  return {id,count:previous.count||0, flagged:previous.flagged||0, pages:0, state:'running',
    started:new Date().toISOString(), oldest:null, until:previous.until||0, stalls:0, warnings:[], note:'Loading latest messages…'}
}
export function pause(s,note) {s.state='paused';s.note=note}
export function page(s,p,now=Date.now()) {
  if(s.state!=='running') return []
  if(p.status===429) {
    s.until=Math.max(s.until,now+Math.ceil(Math.max(1,Number(p.retry)||60)*1000)+1000)
    s.note='Rate limited. Waiting for Discord.'
    return []
  }
  if(p.status!==200 || !Array.isArray(p.rows)) {
    pause(s,[401,403,404].includes(p.status)?'Access denied or unavailable (HTTP '+p.status+').':'History request failed ('+(p.status||'network or unreadable response')+').')
    return []
  }
  if(p.rows.some(m=>!numeric(m?.id)||m.channel_id!==s.id)) {
    pause(s,'Invalid or mixed channel response. Page skipped.')
    return []
  }
  const rows=[...new Map(p.rows.map(m=>[m.id,clean(m)])).values()]
  const warn=w=>{if(!s.warnings.includes(w))s.warnings.push(w)}
  if(!s.pages && (p.before || p.other)) warn('Latest page unconfirmed.')
  if(s.pages && !p.before && !p.other) warn('Unexpected latest page. Check coverage.')
  if(p.other) warn('Around or forward page observed. Possible gap.')
  if(s.oldest && p.before && BigInt(p.before)<BigInt(s.oldest)) warn('Skipped history cursor. Possible gap.')
  s.pages++
  if(!rows.length) {
    if(s.oldest && p.before===s.oldest && !s.warnings.length) {
      s.state='boundary';s.note='Empty page at oldest ID. Possible start or access limit.'
    } else pause(s,'Empty page. History may be unavailable or restricted.')
    return []
  }
  const old=s.oldest
  for(const m of rows) if(!s.oldest || BigInt(m.id)<BigInt(s.oldest)) s.oldest=m.id
  s.stalls=old===s.oldest?s.stalls+1:0
  s.note='Collecting older messages…'
  if(s.stalls>=3) pause(s,'Repeated pages without older messages.')
  return rows
}

export function reachedTop(s){
  if(s.state!=='running')return
  if(!s.oldest)return pause(s,'Reached the top, but no messages were captured this run.')
  s.state='top'
  s.note=s.warnings.length?'Reached the top. Possible gaps in this archive.':'Reached the start of the visible conversation. Coverage is unverified.'
}
