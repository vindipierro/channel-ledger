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
    stationary=null
    pending++
    try{
      const p=JSON.parse(e.detail)
      if(p.id!==id)return
      update(await send('page',{p}))
      last=Math.max(Date.now(),until)
    }catch{finish('Capture interrupted. Check local storage.')}
    finally{pending--}
  }
  // Discord virtualizes the list. scrollTop alone also hits zero between pages.
  let stationary, checking=false
  function inspectTop(s){
    const list=document.querySelector('[data-list-id="chat-messages"]')
      || document.querySelector('ol[aria-label] [id^="chat-messages-"]')?.closest('ol')
    if(!list)return
    let el=list
    while(el && el!==document.body && !/auto|scroll/.test(getComputedStyle(el).overflowY))el=el.parentElement
    if(!el || el===document.body || el===document.documentElement)return
    const first=list.querySelector('[id^="chat-messages-"],[data-list-item-id^="chat-messages___"]')
    const busy=el.querySelector('[aria-busy="true"],[role="progressbar"],[class*="loadingMore"],[class*="spinner_"]')
    if(el.scrollTop<=1 && first && !busy){
      // Inspect only the header, never the text of a user message.
      const header=document.createRange()
      header.setStart(el,0)
      header.setEndBefore(first)
      const marker=/\b(?:this is the (?:very )?(?:beginning|start) of|welcome to #)/i.test(header.toString())
        || header.cloneContents().querySelector('[class*="emptyChannelIcon"],[class*="channelStart_"]')
      if(marker)return 'top'
      const key=[first.id,el.scrollHeight,s.pages].join(':')
      if(stationary?.key!==key)stationary={key,since:Date.now()}
      if(Date.now()-stationary.since>=9000)return 'stalled'
    }else stationary=null
    el.scrollTop=0
    el.dispatchEvent(new Event('scroll'))
  }
  async function tick(){
    if(location.pathname.split('/')[3]!==id)return finish('Channel changed. Partial archive.')
    if(pending||checking)return
    checking=true
    let s
    try{s=await send('poll');update(s)}catch{return finish()}
    finally{checking=false}
    if(!running||pending||document.hidden||Date.now()<until||Date.now()-last<1800)return
    if(Date.now()-last>30000)return finish('No new page for 30s. Possible beginning, blocked history or changed Discord layout.')
    const result=inspectTop(s)
    if(result==='stalled')return finish('No older messages loaded at the top. Start unconfirmed. Resume to retry.')
    if(result==='top'){
      try{update(await send('top'))}catch{finish()}
    }
  }
  send('hello').then(s=>{
    if(s?.state!=='running')return
    update(s)
    document.addEventListener('ledger-page',capture)
    document.dispatchEvent(new CustomEvent('ledger-switch',{detail:id}))
    timer=setInterval(tick,2300)
    addEventListener('pagehide',()=>finish('Page left. Partial archive.'),{once:true})
    document.addEventListener('visibilitychange',()=>{stationary=null;last=Math.max(Date.now(),until)})
  }).catch(()=>{})
})()
