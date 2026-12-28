import test from "node:test"
import assert from "node:assert/strict"
import {readAdventureProgress,writeAdventureProgress,listAdventureProgress,deleteAdventureProgress,progressPreview} from "../src/game/adventureStorage.js"

function local(limit=Infinity){
 const map=new Map()
 return {get length(){return map.size},key:i=>[...map.keys()][i],getItem:k=>map.get(k)??null,
   setItem(k,v){if([...map].filter(([key])=>key!==k).reduce((n,[,value])=>n+value.length,0)+v.length>limit)throw Error("Quota exceeded");map.set(k,v)},
   removeItem:k=>map.delete(k)}
}

// Minimal asynchronous IndexedDB transaction double. Simulates request
// callbacks, transaction completion, independent copies and explicit abort.
function fakeIndexedDB(){
 const stores=new Map()
 let failWrite=false
 const db={
  objectStoreNames:{contains:name=>stores.has(name)},
  createObjectStore:name=>stores.set(name,new Map()),
  close(){},
  transaction(names,mode){
   const selected=Array.isArray(names)?names:[names]
   const working=new Map(selected.map(name=>[name,new Map(stores.get(name))]))
   let aborted=false,complete=false,pending=0,timer
   function schedule(){
    clearTimeout(timer)
    if(pending||aborted||complete)return
    timer=setTimeout(()=>{
     if(aborted||complete||pending)return
     if(mode==="readwrite")for(const [name,map] of working)stores.set(name,map)
     complete=true;tx.oncomplete?.()
    },0)
   }
   function request(run){
    pending++;clearTimeout(timer)
    const req={}
    setTimeout(()=>{if(aborted)return;try{req.result=structuredClone(run());req.onsuccess?.()}catch(e){req.error=e;req.onerror?.();tx.abort()}finally{pending--;schedule()}},0)
    return req
   }
   const tx={objectStore:name=>{
    const map=working.get(name)
    return {
     get:id=>request(()=>map.get(id)),
     getAll:()=>request(()=>[...map.values()]),
     put(row){if(failWrite){failWrite=false;throw Error("Injected storage failure")}return request(()=>map.set(row.id,structuredClone(row))&&row.id)},
     delete:id=>request(()=>map.delete(id))
    }
   },abort(){if(aborted||complete)throw Error("Already complete");aborted=true;clearTimeout(timer);setTimeout(()=>tx.onabort?.(),0)}}
   schedule();return tx
  }
 }
 return {open(){const request={result:db};setTimeout(()=>{if(!stores.size)request.onupgradeneeded?.();request.onsuccess?.()},0);return request},fail(){failWrite=true}}
}

test("legacy fallback stores saves and rejects stale versions without overwriting",async()=>{
 const storage=local(),original=globalThis.indexedDB
 try{
  delete globalThis.indexedDB
  const p={storyId:"legacy",characterId:4,updatedAt:1,messages:[{text:"Original"}],story:{id:"legacy",title:"Legacy"}}
  await writeAdventureProgress(p,null,storage)
  assert.deepEqual(await readAdventureProgress("legacy",storage),p)
  const latest={...p,updatedAt:2,notes:"Keep this."}
  await writeAdventureProgress(latest,p,storage)
  await assert.rejects(writeAdventureProgress({...p,updatedAt:3},p,storage),/changed in another tab/)
  assert.deepEqual(await readAdventureProgress("legacy",storage),latest)
  await deleteAdventureProgress("legacy",latest,storage)
  assert.equal(await readAdventureProgress("legacy",storage),null)
 }finally{if(original!==undefined)globalThis.indexedDB=original}
})

test("large migrated adventure keeps original save through failure, stores full history and retains metadata",async()=>{
 const storage=local(1000000),fake=fakeIndexedDB(),original=globalThis.indexedDB
 globalThis.indexedDB=fake
 try{
  const p={storyId:"world",characterId:"hero",updatedAt:1,story:{id:"world",title:"World",cover:"data:image/jpeg;base64,ABC",worldConfig:{fields:{prompt:"Original world"}}},messages:[{type:"ai",text:"Original promise."}],notes:"Pinned note",state:{health:87}}
  storage.setItem("dreamforge_progress_world",JSON.stringify(p))
  assert.deepEqual(await readAdventureProgress("world",storage),p)
  const latest={...p,updatedAt:2,messages:[...p.messages,...Array.from({length:3200},(_,i)=>({id:i,type:"ai",text:"x".repeat(1800)}))]}
  assert.ok(JSON.stringify(latest).length>5000000)
  fake.fail()
  await assert.rejects(writeAdventureProgress(latest,p,storage),/Injected storage failure/)
  assert.deepEqual(await readAdventureProgress("world",storage),p)
  await writeAdventureProgress(latest,p,storage)
  assert.ok(storage.getItem("dreamforge_progress_world").length<2000)
  assert.equal(JSON.parse(storage.getItem("dreamforge_progress_world")).storedIn,"indexeddb")
  const restored=await readAdventureProgress("world",storage)
  assert.equal(restored.messages.length,3201)
  assert.equal(restored.messages[0].text,p.messages[0].text)
  assert.deepEqual(restored.story,p.story)
  assert.equal(restored.notes,p.notes)
  assert.equal(restored.characterId,p.characterId)
  assert.equal(restored.state.health,87)
  const [preview]=await listAdventureProgress(storage)
  assert.equal(preview.messageCount,3201)
  assert.equal(preview.story.cover,p.story.cover)
  assert.equal(progressPreview(latest).story.cover,"")
  await assert.rejects(writeAdventureProgress({...latest,updatedAt:3},p,storage),/changed in another tab/)
  const pinned={...latest,pinned:true,label:"New name",updatedAt:3}
  await writeAdventureProgress(pinned,latest,storage)
  const [changed]=await listAdventureProgress(storage)
  assert.equal(changed.pinned,true);assert.equal(changed.label,"New name")
  await deleteAdventureProgress("world",pinned,storage)
  assert.equal(await readAdventureProgress("world",storage),null)
  assert.deepEqual(await listAdventureProgress(storage),[])
  const old={storyId:"old-rpg",characterId:"hero",updatedAt:1,story:{id:"old-rpg",title:"Old RPG"},messages:[{text:"Legacy battle"}]}
  storage.setItem("dreamforge_progress_old-rpg",JSON.stringify(old))
  storage.setItem("dreamforge_state_old-rpg_hero",JSON.stringify({health:42}))
  await writeAdventureProgress({...old,pinned:true,updatedAt:2},old,storage)
  assert.equal((await readAdventureProgress("old-rpg",storage)).state.health,42)
  assert.equal(storage.getItem("dreamforge_state_old-rpg_hero"),null)
  const full=local(1)
  const noIndex={...old,storyId:"no-index",story:{id:"no-index",title:"No index"},updatedAt:1}
  await writeAdventureProgress(noIndex,null,full)
  assert.equal(full.getItem("dreamforge_progress_no-index"),null)
  assert.equal((await readAdventureProgress("no-index",full)).messages[0].text,"Legacy battle")
  assert.ok((await listAdventureProgress(full)).some(x=>x.storyId==="no-index"))
 }finally{if(original===undefined)delete globalThis.indexedDB;else globalThis.indexedDB=original}
})
