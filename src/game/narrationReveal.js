// Parse complete accepted narration before revealing it, so partially typed
// markdown never flashes raw asterisks or changes its style midway through.
export function parseInlineRoleplay(value) {
  return String(value||"").split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g).filter(Boolean).map(part=>{
    if(part.startsWith("**")&&part.endsWith("**")&&part.length>4)return {kind:"strong",text:part.slice(2,-2)}
    if(part.startsWith("*")&&part.endsWith("*")&&part.length>2)return {kind:"action",text:part.slice(1,-1)}
    return {kind:"plain",text:part}
  })
}

export function parseNarration(value) {
  return String(value||"").split(/\n\s*\n/).filter(p=>p.trim()).map(part=>{
    const block=part.trim()
    const speech=block.match(/^\*\*([^*]+?:)\*\*\s*([\s\S]+)$/)||block.match(/^([^:\n*]{1,60}:)\s*("[\s\S]+|“[\s\S]+)$/)
    return speech?{kind:"dialogue",runs:[{kind:"plain",text:speech[1]+" "+speech[2]}]}:{kind:"action",runs:parseInlineRoleplay(block)}
  })
}

export function prepareNarrationReveal(value) {
  const segmenter=typeof Intl.Segmenter==="function"?new Intl.Segmenter(undefined,{granularity:"grapheme"}):null
  let total=0
  const blocks=parseNarration(value).map(block=>({...block,runs:block.runs.map(run=>{
    const glyphs=segmenter?Array.from(segmenter.segment(run.text),item=>item.segment):Array.from(run.text)
    total+=glyphs.length
    return {...run,glyphs}
  })}))
  return {blocks,total}
}

// Reveal complete graphemes (including emoji and combining accents) in order.
// Block spacing appears naturally as the next paragraph starts.
export function revealNarration(prepared,count) {
  let remaining=Math.max(0,Math.floor(count||0))
  const result=[]
  for(const block of prepared.blocks){
    if(!remaining)break
    const runs=[]
    for(const run of block.runs){
      if(!remaining)break
      const length=Math.min(remaining,run.glyphs.length)
      if(length)runs.push({kind:run.kind,text:run.glyphs.slice(0,length).join("")})
      remaining-=length
    }
    if(runs.length)result.push({kind:block.kind,runs})
  }
  return result
}

// Keep a newly accepted message and its reveal marker in ONE display update.
// The staged transcript becomes durable only when the player finishes or stops.
export function displayTranscript(messages,animateLatest=false) {
  const last=messages.at(-1)
  return {messages,revealingMessageId:animateLatest&&last?.type==="ai"?last.id:null}
}
export function finishTranscriptReveal(transcript,id) {
  return transcript.revealingMessageId===id?{...transcript,revealingMessageId:null}:transcript
}

// Serialize only what the reader has actually seen, closing any open style
// markers. Parsing the saved prefix again never reveals hidden suffix text.
export function narrationPrefix(text,count) {
  const prepared=prepareNarrationReveal(text)
  if(count>=prepared.total)return text
  return revealNarration(prepared,count).map(block=>block.runs.map(run=>{
    const marker=run.kind==="strong"?"**":run.kind==="action"?"*":""
    return marker+run.text+marker
  }).join("")).join("\n\n")
}

// A stopped draft cannot commit the full result's events, media, summary or
// continuity ledger: some or all of those may describe the unseen suffix.
export function settleNarrationTurn(saved,messages,result,count) {
  const last=messages.at(-1)
  const total=prepareNarrationReveal(last.text).total
  if(count>=total)return {messages,state:result.state,memory:result.memory?.trim()?result.memory:saved.memory||"",interrupted:false}
  if(!revealNarration(prepareNarrationReveal(last.text),count).some(block=>block.runs.some(run=>run.text.trim())))return null
  const text=narrationPrefix(last.text,count)
  const {id,engine,coinCost,storyMode,provider,beforeState}=last
  const partial={id,type:"ai",text,engine,coinCost,storyMode,provider,interrupted:true,...(beforeState?{beforeState}:{})}
  return {messages:[...messages.slice(0,-1),partial],state:saved.state,memory:saved.memory||"",interrupted:true}
}

// One visible glyph on each independently scheduled tick. Do not derive a
// character offset from elapsed wall-clock time: a suspended/throttled tab
// could otherwise go straight from the first frame to the entire response.
export const NARRATION_GLYPH_INTERVAL_MS=7
export function startNarrationReveal(total,onCharacter,onComplete,{
  schedule=(callback,delay)=>setTimeout(callback,delay),
  cancel=timer=>clearTimeout(timer),
  interval=NARRATION_GLYPH_INTERVAL_MS
}={}){
  const length=Math.max(0,Math.floor(total)||0)
  let count=0,timer=null,stopped=false
  function tick(){
    timer=null
    if(stopped)return
    if(count<length){
      count++
      onCharacter(count)
    }
    if(stopped)return
    if(count===length){
      stopped=true
      onComplete()
    }else timer=schedule(tick,interval)
  }
  timer=schedule(tick,interval)
  return ()=>{
    stopped=true
    if(timer!==null)cancel(timer)
  }
}
