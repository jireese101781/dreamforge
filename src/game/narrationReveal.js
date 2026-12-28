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

// A long reply should not take minutes to finish. Animate at roughly 110
// visible characters/second, smoothly increasing for long scenes (max 26s).
export function narrationRevealDuration(total) {
  return total<=0?0:Math.max(250,Math.min(26000,total/110*1000))
}
export function narrationRevealCount(total,elapsed) {
  if(total<=0)return 0
  return Math.min(total,Math.max(0,Math.floor(total*Math.max(0,elapsed)/narrationRevealDuration(total))))
}
