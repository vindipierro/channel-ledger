// Observe only response bodies. Never inspect request options, headers or cookies.
(()=>{
  let active
  document.addEventListener('ledger-switch',e=>{
    active=e.detail && e.detail===location.pathname.split('/')[3]?e.detail:null
  })
  function match(raw) {
    if(!active) return
    try {
      const u=new URL(raw,location.href)
      const id=/^\/api\/(?:v\d+\/)?channels\/(\d+)\/messages\/?$/.exec(u.pathname)?.[1]
      if(id!==active || u.origin!==location.origin) return
      return {id,before:u.searchParams.get('before'),other:u.searchParams.has('around')||u.searchParams.has('after')}
    }catch{}
  }
  function send(p,status,data) {
    if(!active||p.id!==active||location.pathname.split('/')[3]!==active)return
    const rows=Array.isArray(data)?data.map(m=>({
      id:m?.id,channel_id:m?.channel_id,content:m?.content,timestamp:m?.timestamp,
      author:{id:m?.author?.id,username:m?.author?.username,global_name:m?.author?.global_name},
      attachments:m?.attachments?.map?.(a=>({filename:a.filename,url:a.url})),
      extra:!!(m?.embeds?.length||m?.sticker_items?.length||m?.poll||m?.components?.length)
    })):null
    document.dispatchEvent(new CustomEvent('ledger-page',{detail:JSON.stringify({...p,status,rows,retry:data?.retry_after})}))
  }
  const original=window.fetch
  window.fetch=function(input){
    const result=original.apply(this,arguments)
    const p=active && match(input instanceof Request?input.url:input)
    if(p) result.then(async r=>send(p,r.status,await r.clone().json().catch(()=>null))).catch(()=>send(p,0))
    return result
  }
  const proto=XMLHttpRequest.prototype, open=proto.open
  proto.open=function(method,url){
    const result=open.apply(this,arguments)
    const p=active && method==='GET' && match(url)
    if(p)this.addEventListener('loadend',()=>{
      let data
      try{data=this.responseType==='json'?this.response:JSON.parse(this.responseText)}catch{}
      send(p,this.status,data)
    },{once:true})
    return result
  }
})()
