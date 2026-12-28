import {selectContinuity} from "./continuity.js"

// Search exact passages from the saved transcript; no additional model or embedding calls.
const stop=new Set(("the and you your was were this that with from have been they them their then what where will would could should about into just there here some more than like said says for not but are had can all out how now who she him her his its also while when before after does did looked looks around scene continue next only action possible").split(" "))
const tokens=text=>[...(String(text||"").toLowerCase().match(/[\p{L}\p{N}]{3,}/gu)||[])].filter(word=>!stop.has(word))
export const MEMORY_LIMITS=Object.freeze({notes:6000,summary:12000,checkpoints:16,checkpointInterval:10,recall:8,checkpointRecall:4,excerpt:1500})

function weightedTerms(action,location,recent,notes){
  const terms=new Map()
  for(const [text,weight,limit] of [[action,12,70],[location,6,20],[recent,3,100],[notes,2,80]]){
    for(const word of [...new Set(tokens(text))].slice(0,limit))terms.set(word,Math.max(terms.get(word)||0,weight))
  }
  return terms
}

// Overlapping windows let a name or promise at the end/middle of a long scene
// surface with its actual adjacent context instead of always sending the opening.
function excerptCandidates(text,start=0,end=text.length){
  const windows=[]
  for(let offset=start;offset<end;offset+=1100){
    const value=text.slice(offset,Math.min(end,offset+MEMORY_LIMITS.excerpt))
    if(value.trim())windows.push({offset,text:value})
    if(offset+MEMORY_LIMITS.excerpt>=end)break
  }
  return windows
}

function rankPassages(passages,terms,limit){
  if(limit<=0||!terms.size||!passages.length)return []
  const matches=passages.map(p=>({...p,matched:[...new Set(tokens(p.text))].filter(w=>terms.has(w))}))
  const frequency=new Map()
  for(const p of matches)for(const word of p.matched)frequency.set(word,(frequency.get(word)||0)+1)
  const ranked=matches.map(p=>({...p,score:p.matched.reduce((sum,w)=>sum+terms.get(w)*(1+Math.log((matches.length+1)/(1+frequency.get(w)))),0)}))
    .filter(p=>p.score>=3).sort((a,b)=>b.score-a.score||b.message-a.message||a.offset-b.offset)
  const selected=[],seen=new Set()
  for(const candidate of ranked){
    const p={message:candidate.message,offset:candidate.offset,text:candidate.text,...(candidate.speaker?{speaker:candidate.speaker}:{})}
    const normalized=p.text.trim()
    if(seen.has(normalized)||selected.some(q=>q.message===p.message&&Math.abs(q.offset-p.offset)<MEMORY_LIMITS.excerpt))continue
    if(selected.filter(q=>q.message===p.message).length>=2)continue
    selected.push(p);seen.add(normalized)
    if(selected.length>=limit)break
  }
  return selected.sort((a,b)=>a.message-b.message||a.offset-b.offset)
}

export function recallAdventure(messages,action,location="",limit=6,notes="",recentLimit=16){
  if(!Array.isArray(messages)||!messages.length)return []
  const recent=messages.slice(-4).map(m=>m.text||"").join(" ").slice(-16000)
  const terms=weightedTerms(action,location,recent,notes)
  const oldCount=Math.max(0,messages.length-recentLimit)
  const passages=[]
  messages.forEach((m,index)=>{
    const value=String(m?.text||"")
    if(index>=messages.length-2)return
    // Recent turns normally arrive in full or with their opening/ending.
    // Recall omitted middle text too, without repeating the whole recent scene.
    if(index>=oldCount&&value.length<=6000)return
    const start=index<oldCount?0:1900,end=index<oldCount?value.length:Math.max(start,value.length-3900)
    for(const p of excerptCandidates(value,start,end))passages.push({...p,message:index+1,speaker:m.type==="player"?"player":"narrator"})
  })
  const budget=Math.max(0,Math.min(limit,MEMORY_LIMITS.recall))
  const ranked=rankPassages(passages,terms,budget)
  const selected=[]
  for(const result of ranked){
    if(selected.length>=budget)break
    if(selected.some(p=>p.message===result.message&&Math.abs(p.offset-result.offset)<MEMORY_LIMITS.excerpt))continue
    selected.push(result)
    // A submitted attempt is not proof of its outcome. Retrieve the immediate
    // narrator reply too if it is historical and not already represented.
    if(result.speaker==="player"&&selected.length<budget){
      const next=messages[result.message]
      if(next?.type==="ai"&&result.message<messages.length-2&&!selected.some(p=>p.message===result.message+1)&&!ranked.some(p=>p.message===result.message+1)){
        const candidates=excerptCandidates(String(next.text||""))
        const best=rankPassages(candidates.map(p=>({...p,message:result.message+1,speaker:"narrator"})),terms,1)[0]||(candidates[0]?{...candidates[0],message:result.message+1,speaker:"narrator"}:null)
        if(best)selected.push(best)
      }
    }
  }
  return selected.sort((a,b)=>a.message-b.message||a.offset-b.offset)
}

export function normalizeMemoryCheckpoints(value,messageCount=Infinity){
  if(!Array.isArray(value))return []
  return value.filter(x=>Number.isSafeInteger(x?.messageCount)&&x.messageCount>0&&x.messageCount<=messageCount&&typeof x.memory==="string"&&x.memory.trim())
    .map(x=>({messageCount:x.messageCount,memory:x.memory.slice(0,MEMORY_LIMITS.summary)})).sort((a,b)=>a.messageCount-b.messageCount).slice(-MEMORY_LIMITS.checkpoints)
}
export function checkpointMemory(previous,memory,messageCount){
  const entries=normalizeMemoryCheckpoints(previous?.memoryCheckpoints,messageCount)
  const oldCount=previous?.messages?.length||0
  if(!entries.length&&oldCount>0&&typeof previous?.memory==="string"&&previous.memory.trim())entries.push({messageCount:oldCount,memory:previous.memory.slice(0,MEMORY_LIMITS.summary)})
  if(memory?.trim()&&(!entries.length||messageCount-entries.at(-1).messageCount>=MEMORY_LIMITS.checkpointInterval))entries.push({messageCount,memory:memory.slice(0,MEMORY_LIMITS.summary)})
  return entries.slice(-MEMORY_LIMITS.checkpoints)
}

export function buildMemoryContext(saved,action="",location="",recentLimit=16){
  const messages=Array.isArray(saved?.messages)?saved.messages:[]
  const notes=typeof saved?.notes==="string"?saved.notes.slice(0,MEMORY_LIMITS.notes):""
  const memory=typeof saved?.memory==="string"?saved.memory.slice(0,MEMORY_LIMITS.summary):""
  const terms=weightedTerms(action,location,messages.slice(-4).map(m=>m.text||"").join(" ").slice(-16000),notes)
  const passages=normalizeMemoryCheckpoints(saved?.memoryCheckpoints,messages.length)
    .filter(c=>c.memory!==memory).flatMap(c=>excerptCandidates(c.memory).map(p=>({...p,message:c.messageCount})))
  return {notes,memory,continuity:selectContinuity(messages,action,location,notes),recall:recallAdventure(messages,action,location,MEMORY_LIMITS.recall,notes,recentLimit),
    memoryRecall:rankPassages(passages,terms,MEMORY_LIMITS.checkpointRecall)}
}
export function rewindMemory(saved,keepCount){
  const memoryCheckpoints=normalizeMemoryCheckpoints(saved?.memoryCheckpoints,keepCount)
  return {memory:memoryCheckpoints.at(-1)?.memory||"",memoryCheckpoints}
}
export function withAdventureNotes(saved,notes){
  if(!saved||!Array.isArray(saved.messages))throw Error("Adventure save is not available.")
  if(typeof notes!=="string"||notes.length>MEMORY_LIMITS.notes)throw Error("Notes must be at most "+MEMORY_LIMITS.notes.toLocaleString("en-US")+" characters.")
  return {...saved,notes,updatedAt:Math.max(Date.now(),Number(saved.updatedAt||0)+1)}
}
