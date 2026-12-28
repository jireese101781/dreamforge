// Append-only continuity changes live on the narration message that established them.
// A rewind drops later changes naturally; no optional RPG system is needed.
export const CONTINUITY_KINDS = Object.freeze([
  "npc_identity","npc_personality","npc_goal","npc_knowledge","npc_relationship","npc_location","npc_condition",
  "world_fact","location","timeline","ability","promise","consequence"
])
export const CONTINUITY_LIMITS = Object.freeze({perTurn:8,context:36,subject:100,topic:100,value:420,evidence:240})
const kinds=new Set(CONTINUITY_KINDS)
const statuses=new Set(["established","pending","resolved"])
const clean=(value,limit)=>typeof value==="string"?value.trim().slice(0,limit):""
const normalized=value=>value.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim()
const keyOf=item=>[item.kind,normalized(item.subject),normalized(item.topic)].join("|")
export const CONTINUITY_SCHEMA = {type:"array",items:{type:"object",additionalProperties:false,
  required:["kind","subject","topic","value","status","evidence"],properties:{
    kind:{type:"string",enum:CONTINUITY_KINDS},subject:{type:"string"},topic:{type:"string"},value:{type:"string"},
    status:{type:"string",enum:["established","pending","resolved"]},evidence:{type:"string"}
  }}}

// Refuse malformed memory updates without discarding otherwise valid narration.
export function normalizeContinuity(raw,{evidenceText,limit=CONTINUITY_LIMITS.perTurn}={}){
  if(!Array.isArray(raw))return []
  const seen=new Set(),result=[]
  for(const item of raw){
    if(!item||!kinds.has(item.kind)||!statuses.has(item.status))continue
    const entry={kind:item.kind,subject:clean(item.subject,CONTINUITY_LIMITS.subject),topic:clean(item.topic,CONTINUITY_LIMITS.topic),value:clean(item.value,CONTINUITY_LIMITS.value),status:item.status,evidence:clean(item.evidence,CONTINUITY_LIMITS.evidence)}
    if(!normalized(entry.subject)||!normalized(entry.topic)||!entry.value||!entry.evidence)continue
    if(evidenceText!==undefined&&!String(evidenceText).includes(entry.evidence))continue
    const id=keyOf(entry)
    if(seen.has(id))continue
    seen.add(id);result.push(entry)
    if(result.length>=limit)break
  }
  return result
}

export function collectContinuity(messages){
  const records=new Map()
  for(const [index,message] of (Array.isArray(messages)?messages:[]).entries()){
    if(message?.type!=="ai"||message.edited)continue
    for(const entry of normalizeContinuity(message.continuity)){
      const id=keyOf(entry),previous=records.get(id)
      // Resolutions and changes must remain traceable to a new narration; never
      // rewrite or erase the original transcript. Identical repeats are ignored.
      if(previous?.value===entry.value&&previous.status===entry.status)continue
      records.set(id,{...entry,message:index+1,firstMessage:previous?.firstMessage??index+1})
    }
  }
  return [...records.values()]
}

const words=value=>new Set(normalized(String(value||"")).split(" ").filter(x=>(x.length>=2||/^\d+$/.test(x))&&!["a","an","as","at","be","by","do","go","he","if","in","is","it","me","my","no","of","on","or","so","to","up","us","we","the","and","you","your","that","with","from","this","have","will","was","were","are","for","into","not","had","they","her","his","she","him","then","but","what","when","where","who","how","can","could"].includes(x)))
function overlap(a,b){let count=0;for(const term of a)if(b.has(term))count++;return count}
export function selectContinuity(messages,action="",location="",notes=""){
  const records=collectContinuity(messages)
  if(!records.length)return []
  const direct=words(action),place=words(location),recent=words(messages.slice(-4).map(m=>m.text||"").join(" ").slice(-16000)),pinned=words(notes)
  const score=record=>{
    const subject=words(record.subject),details=words(record.topic+" "+record.value)
    return overlap(direct,subject)*22+overlap(direct,details)*10+overlap(place,subject)*12+overlap(place,details)*5+overlap(recent,subject)*8+overlap(recent,details)*2+overlap(pinned,subject)*5+overlap(pinned,details)*2
  }
  const pending=records.filter(r=>r.status==="pending").sort((a,b)=>score(b)-score(a)||a.firstMessage-b.firstMessage)
  const ranked=records.map(r=>({r,score:score(r)})).sort((a,b)=>b.score-a.score||b.r.message-a.r.message)
  const chosen=new Map()
  const add=r=>{if(chosen.size<CONTINUITY_LIMITS.context)chosen.set(keyOf(r),r)}
  // Reserve space for unresolved obligations, including old ones that aren't
  // named this turn; prioritize relevant people/facts and anchor latest changes.
  pending.slice(0,8).forEach(add)
  ranked.filter(x=>x.score>0).slice(0,24).forEach(x=>add(x.r))
  for(const r of records.filter(r=>r.kind==="timeline").sort((a,b)=>b.message-a.message).slice(0,2))add(r)
  for(const r of records.slice().sort((a,b)=>b.message-a.message))add(r)
  return [...chosen.values()].sort((a,b)=>a.message-b.message)
}

export function readContinuityContext(raw){
  if(!Array.isArray(raw))return []
  const entries=normalizeContinuity(raw,{limit:CONTINUITY_LIMITS.context})
  return entries.map(entry=>{
    const source=raw.find(r=>r&&r.kind===entry.kind&&clean(r.subject,CONTINUITY_LIMITS.subject)===entry.subject&&clean(r.topic,CONTINUITY_LIMITS.topic)===entry.topic)
    return {...entry,message:Number.isSafeInteger(source?.message)&&source.message>0?source.message:0}
  })
}
