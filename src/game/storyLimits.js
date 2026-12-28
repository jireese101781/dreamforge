// Shared limits keep long generated turns, editing, and recent history in sync.
export const STORY_API_PROTOCOL = "narration-engines-v2"
export const MIN_NARRATION_CHARS = 2000
// Keep the older 24k limit for historical saves and message editing.
export const MAX_NARRATION_CHARS = 24000
export const NARRATION_TIERS = Object.freeze({
  basic:Object.freeze({id:"basic",label:"Basic",coins:1,min:MIN_NARRATION_CHARS,max:10000,target:6000,outputTokens:8500}),
  extended:Object.freeze({id:"extended",label:"Extended",coins:5,min:10000,max:15000,target:12500,outputTokens:11000}),
  epic:Object.freeze({id:"epic",label:"Epic",coins:10,min:15000,max:20000,target:17500,outputTokens:14000})
})
export function getNarrationTier(id="basic") {
  if(typeof id!=="string"||!Object.hasOwn(NARRATION_TIERS,id))throw new Error("Invalid narration tier.")
  return NARRATION_TIERS[id]
}
export function turnCoinCost(mode,tier="basic") {
  return mode==="local"?1:getNarrationTier(tier).coins
}
export function canAffordTurn(coins,mode,tier="basic") {
  return Number.isFinite(coins)&&coins>=turnCoinCost(mode,tier)
}
export const AI_REQUEST_TIMEOUT_MS = 120000
export const CLAUDE_REQUEST_TIMEOUT_MS = 240000
export const AI_TURN_TIMEOUT_MS = AI_REQUEST_TIMEOUT_MS * 3 + 15000
export const CLAUDE_TURN_TIMEOUT_MS = CLAUDE_REQUEST_TIMEOUT_MS * 3 + 15000
export const STORY_ENGINES = Object.freeze({
  openai:Object.freeze({id:"openai",label:"OpenAI",key:"OPENAI_API_KEY"}),
  claude:Object.freeze({id:"claude",label:"Claude",key:"ANTHROPIC_API_KEY"})
})
export function getStoryEngine(id="openai") {
  if(typeof id!=="string"||!Object.hasOwn(STORY_ENGINES,id))throw new Error("Invalid story engine.")
  return STORY_ENGINES[id]
}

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
