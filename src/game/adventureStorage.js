// Long adventures outgrow localStorage. Keep complete saves and lightweight
// history entries together in IndexedDB, migrating a legacy save only after a
// successful transaction. Existing profiles, characters and worlds stay put.
const DB_NAME="dreamforge_adventures_v1"
const PREFIX="dreamforge_progress_"
const key=id=>PREFIX+String(id)
const version=progress=>progress?Number(progress.updatedAt||0):null
const legacy=(id,storage)=>JSON.parse(storage.getItem(key(id))||"null")
const requestResult=request=>new Promise((resolve,reject)=>{
  request.onsuccess=()=>resolve(request.result)
  request.onerror=()=>reject(request.error||new Error("Adventure storage request failed."))
})
const finished=tx=>new Promise((resolve,reject)=>{
  tx.oncomplete=()=>resolve()
  tx.onabort=()=>reject(tx.error||new Error("Adventure storage transaction was canceled."))
  tx.onerror=()=>reject(tx.error||new Error("Adventure storage transaction failed."))
})
let connection
function database(){
  if(!globalThis.indexedDB)return Promise.resolve(null)
  if(!connection){
    connection=new Promise((resolve,reject)=>{
      const request=globalThis.indexedDB.open(DB_NAME,1)
      request.onupgradeneeded=()=>{
        const db=request.result
        if(!db.objectStoreNames.contains("adventures"))db.createObjectStore("adventures",{keyPath:"id"})
        if(!db.objectStoreNames.contains("history"))db.createObjectStore("history",{keyPath:"id"})
      }
      request.onsuccess=()=>{
        const db=request.result
        db.onversionchange=()=>{db.close();connection=undefined}
        resolve(db)
      }
      request.onerror=()=>reject(request.error||new Error("Could not open adventure storage."))
      request.onblocked=()=>reject(new Error("Adventure storage is blocked by another tab. Close other Dreamforge tabs and retry."))
    }).catch(error=>{connection=undefined;throw error})
  }
  return connection
}
export function progressPreview(progress){
  const story=progress.story||{}
  return {storedIn:"indexeddb",storyId:progress.storyId,characterId:progress.characterId,updatedAt:progress.updatedAt,label:progress.label,pinned:!!progress.pinned,
    // Keep the full original story/cover in IndexedDB; the small index uses URL artwork only.
    story:{id:story.id??progress.storyId,sourceStoryId:story.sourceStoryId,title:story.title,genre:story.genre,genres:story.genres,audience:story.audience,cover:typeof story.cover==="string"&&!story.cover.startsWith("data:")?story.cover:""},
    messageCount:progress.messages.length,messages:[{text:String(progress.messages.at(-1)?.text||"").slice(0,250)}]}
}
export function localAdventureHistory(storage=globalThis.localStorage){
  if(!storage)return []
  const result=[]
  for(let i=0;i<storage.length;i++){
    const k=storage.key(i)
    if(!k?.startsWith(PREFIX))continue
    try{const p=JSON.parse(storage.getItem(k));if(p?.messages?.length)result.push({...p,key:k})}catch{/* unrelated corrupted save remains untouched */}
  }
  return result
}
export async function readAdventureProgress(id,storage=globalThis.localStorage){
  const db=await database()
  if(db){
    const row=await requestResult(db.transaction("adventures","readonly").objectStore("adventures").get(String(id)))
    if(row?.progress)return row.progress
  }
  const old=legacy(id,storage)
  if(old?.storedIn==="indexeddb")throw new Error("This adventure is in browser database storage but could not be loaded. It has not been overwritten.")
  return old
}
export async function listAdventureProgress(storage=globalThis.localStorage){
  const local=localAdventureHistory(storage)
  const db=await database()
  if(!db)return local
  const rows=await requestResult(db.transaction("history","readonly").objectStore("history").getAll())
  const all=new Map(local.map(p=>[String(p.storyId),p]))
  for(const row of rows)all.set(row.id,{...row.preview,key:key(row.id)})
  return [...all.values()]
}
const conflict=()=>new Error("This adventure changed in another tab. Reopen it before continuing.")
export async function writeAdventureProgress(progress,previous,storage=globalThis.localStorage){
  const id=String(progress.storyId),db=await database()
  // Some old saves kept gameplay state separately. A history rename/pin must
  // migrate that snapshot too before removing the compatibility key.
  const stateKey="dreamforge_state_"+id+"_"+progress.characterId
  if(!progress.state){
    const oldState=storage.getItem(stateKey)
    if(oldState!==null)progress={...progress,state:JSON.parse(oldState)}
  }
  if(!db){
    const old=legacy(id,storage)
    if(old?.storedIn==="indexeddb"||version(old)!==version(previous))throw conflict()
    storage.setItem(key(id),JSON.stringify(progress))
    return progress
  }
  const tx=db.transaction(["adventures","history"],"readwrite"),done=finished(tx)
  // Check the authoritative version within the same transaction as the put.
  try{
    const store=tx.objectStore("adventures"), row=await requestResult(store.get(id))
    const old=row?.progress||legacy(id,storage)
    if((!row&&old?.storedIn==="indexeddb")||version(old)!==version(previous))throw conflict()
    store.put({id,progress})
    const preview=progressPreview(progress)
    tx.objectStore("history").put({id,preview:{...preview,story:{...preview.story,cover:progress.story?.cover||preview.story.cover}}})
    await done
    // Only now release the original localStorage transcript. If the index
    // cannot be written, the database's history store still finds the save.
    try{storage.setItem(key(id),JSON.stringify(preview));if(progress.state)storage.removeItem(stateKey)}catch{/* authoritative save is committed */}
    return progress
  }catch(error){try{tx.abort()}catch{/* already finished */}await done.catch(()=>{});throw error}
}
export async function deleteAdventureProgress(id,previous,storage=globalThis.localStorage){
  const db=await database(),oldKey=key(id)
  if(db){
    const tx=db.transaction(["adventures","history"],"readwrite"),done=finished(tx)
    try{
      const store=tx.objectStore("adventures"),row=await requestResult(store.get(String(id)))
      const old=row?.progress||legacy(id,storage)
      if(version(old)!==version(previous))throw conflict()
      store.delete(String(id));tx.objectStore("history").delete(String(id))
      await done
    }catch(error){try{tx.abort()}catch{/* already finished */}await done.catch(()=>{});throw error}
  }else if(legacy(id,storage)?.storedIn==="indexeddb"||version(legacy(id,storage))!==version(previous))throw conflict()
  storage.removeItem(oldKey)
  storage.removeItem("dreamforge_state_"+id+"_"+previous.characterId)
}
