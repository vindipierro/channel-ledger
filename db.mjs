const ready=new Promise((resolve,reject)=>{
  const request=indexedDB.open('ledger',1)
  request.onupgradeneeded=()=>{
    request.result.createObjectStore('messages')
    request.result.createObjectStore('runs')
  }
  request.onsuccess=()=>resolve(request.result)
  request.onerror=()=>reject(request.error)
})
export async function transaction(fn) {
  const db=await ready
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(['messages','runs'],'readwrite')
    let result
    tx.oncomplete=()=>resolve(result)
    tx.onabort=()=>reject(tx.error)
    fn(tx.objectStore('messages'),tx.objectStore('runs'),x=>result=x)
  })
}
export const read=id=>transaction((m,r,done)=>r.get(id).onsuccess=e=>done(e.target.result))
const range=id=>IDBKeyRange.bound([id,''],[id,[]])
export const clear=id=>transaction((m,r)=>{m.delete(range(id));r.delete(id)})
export const snapshot=id=>transaction((m,r,done)=>{
  const run=r.get(id)
  m.getAll(range(id)).onsuccess=e=>done({run:run.result,messages:e.target.result})
})
export function commit(s,rows=[]) {
  return transaction((m,r)=>{
    let left=rows.length
    if(!left)r.put(s,s.id)
    for(const row of rows){
      const key=[s.id,row.id.padStart(22,'0')]
      m.get(key).onsuccess=e=>{
        const old=e.target.result
        if(!old)s.count++
        s.flagged+=Number(!!row.missing.length)-Number(!!old?.missing.length)
        m.put(row,key)
        if(!--left)r.put(s,s.id)
      }
    }
  })
}
