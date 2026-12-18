(()=>{
  const id=/^\/channels\/(?:@me|\d+)\/(\d+)/.exec(location.pathname)?.[1]
  if(!id)return
  let running=true, timer, last=Date.now(), until=0, pending=0
  const send=(type,data={})=>chrome.runtime.sendMessage({type,id,...data})
  function finish(note){
    if(!running)return
    running=false
    clearInterval(timer)
    document.dispatchEvent(new CustomEvent('ledger-switch',{detail:''}))
    document.removeEventListener('ledger-page',capture)
    if(note)send('halt',{note}).catch(()=>{})
  }
  function update(s){
    if(s?.state!=='running')return finish()
    until=Math.max(until,s.until)
  }
  async function capture(e){
    if(typeof e.detail!=='string')return
    pending++
    try{
      const p=JSON.parse(e.detail)
      if(p.id!==id)return
      update(await send('page',{p}))
      last=Math.max(Date.now(),until)
    }catch{finish('Capture interrupted. Check local storage.')}
    finally{pending--}
  }
  async function tick(){
    if(location.pathname.split('/')[3]!==id)return finish('Channel changed. Partial archive.')
    if(pending)return
    try{update(await send('poll'))}catch{return finish()}
    if(!running||pending||document.hidden||Date.now()<until||Date.now()-last<1800)return
    if(Date.now()-last>30000)return finish('No new page for 30s. Possible beginning, blocked history or changed Discord layout.')
    let el=document.querySelector('[data-list-id="chat-messages"],ol[aria-label] [id^="chat-messages-"]')
    while(el && !(el.scrollHeight>el.clientHeight && /auto|scroll/.test(getComputedStyle(el).overflowY)))el=el.parentElement
    if(el && el!==document.body && el!==document.documentElement){
      el.scrollTop=0
      el.dispatchEvent(new Event('scroll'))
    }
  }
  send('hello').then(s=>{
    if(s?.state!=='running')return
    update(s)
    document.addEventListener('ledger-page',capture)
    document.dispatchEvent(new CustomEvent('ledger-switch',{detail:id}))
    timer=setInterval(tick,2300)
    addEventListener('pagehide',()=>finish('Page left. Partial archive.'),{once:true})
    document.addEventListener('visibilitychange',()=>{last=Math.max(Date.now(),until)})
  }).catch(()=>{})
})()
