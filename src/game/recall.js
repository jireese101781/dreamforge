// Local, bounded retrieval over older transcript turns. No external embedding API.
const stop = new Set(("the and you your was were this that with from have been they them their then when what where will would could should about into just there here some more than like said says for not but are had can all out how now who she him her his its").split(" "))
const tokens = text => new Set((String(text||"").toLowerCase().match(/[\p{L}\p{N}]{3,}/gu)||[]).filter(word=>!stop.has(word)))
export function recallAdventure(messages,action,location="",limit=6) {
  if(!Array.isArray(messages)||messages.length<=16)return []
  const recent=messages.slice(-2).map(m=>m.text||"").join(" ")
  const direct=tokens(action+" "+location),context=tokens(recent)
  const old=messages.slice(0,-16)
  const ranked=old.map((m,index)=>{
    const words=tokens(m.text),matches=[...direct].filter(word=>words.has(word)).length,related=[...context].filter(word=>words.has(word)).length
    return {m,index,score:matches*4+Math.min(related,4)}
  }).filter(x=>x.score>=3).sort((a,b)=>b.score-a.score||b.index-a.index).slice(0,limit).sort((a,b)=>a.index-b.index)
  return ranked.map(({m,index})=>({message:index+1,speaker:m.type==="player"?"player":"narrator",text:String(m.text||"").slice(0,900)}))
}
