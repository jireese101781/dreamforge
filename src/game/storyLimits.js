// Shared limits keep long generated turns, editing, and recent history in sync.
export const MIN_NARRATION_CHARS = 2000
export const MAX_NARRATION_CHARS = 24000
export const AI_REQUEST_TIMEOUT_MS = 120000
export const AI_TURN_TIMEOUT_MS = AI_REQUEST_TIMEOUT_MS * 3 + 15000

function shorten(text,limit) {
  const value=String(text||"")
  if(value.length<=limit)return value
  const marker="\n[…middle of passage omitted…]\n"
  const start=Math.floor((limit-marker.length)/3)
  return value.slice(0,start)+marker+value.slice(-(limit-marker.length-start))
}

export function prepareRecentHistory(messages,limit=16) {
  if(!Array.isArray(messages))return []
  const recent=messages.slice(-limit)
  return recent.map((message,index)=>({
    type:message?.type==="player"?"player":"ai",
    // Keep the latest two passages intact up to the narration limit; older
    // passages retain both the opening context and the final decision point.
    text:shorten(message?.text,index>=recent.length-2?MAX_NARRATION_CHARS:6000)
  }))
}
