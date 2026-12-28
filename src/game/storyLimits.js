// Shared limits keep long generated turns, editing, and recent history in sync.
export const STORY_API_PROTOCOL = "story-stop-v13"
// Preserve longer historical saves and the message editor's existing limit.
export const MAX_NARRATION_CHARS = 24000
// Each player-facing mode fixes its provider, star price and narration range.
// The internal coins/coinCost fields remain stable for existing save and API compatibility.
export const STORY_MODES = Object.freeze({
  basic:Object.freeze({id:"basic",label:"Basic",description:"Quick, low-cost storytelling",engine:"openai",providerLabel:"OpenAI",key:"OPENAI_API_KEY",coins:1,min:1000,max:1500,target:1250,outputTokens:5000,lengthLabel:"1,000–1,500 chars",icon:"minimal"}),
  combat:Object.freeze({id:"combat",label:"Combat",description:"Detailed combat · dynamic reactions",engine:"claude",providerLabel:"Claude",key:"ANTHROPIC_API_KEY",coins:3,min:1,max:6000,target:null,outputTokens:7000,lengthLabel:"Adaptive length",icon:"combat"}),
  pro:Object.freeze({id:"pro",label:"Pro Realism",description:"Immersive scenes, lifelike reactions",engine:"claude",providerLabel:"Claude",key:"ANTHROPIC_API_KEY",coins:10,min:2500,max:5000,target:3750,outputTokens:8500,lengthLabel:"2,500–5,000 chars",icon:"advanced"})
})
export function getStoryMode(id="basic") {
  if(typeof id!=="string"||!Object.hasOwn(STORY_MODES,id))throw new Error("Invalid story mode.")
  return STORY_MODES[id]
}
export function turnCoinCost(mode="basic") {
  return getStoryMode(mode).coins
}
export function canAffordTurn(coins,mode="basic") {
  return Number.isFinite(coins)&&coins>=turnCoinCost(mode)
}
export const AI_REQUEST_TIMEOUT_MS = 120000
export const CLAUDE_REQUEST_TIMEOUT_MS = 240000
export const AI_TURN_TIMEOUT_MS = AI_REQUEST_TIMEOUT_MS * 3 + 15000
export const CLAUDE_TURN_TIMEOUT_MS = CLAUDE_REQUEST_TIMEOUT_MS * 3 + 15000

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
    ...(message?.type==="ai"&&message.interrupted?{interrupted:true}:{}),
    // Keep the latest two passages intact up to the narration limit; older
    // passages retain both the opening context and the final decision point.
    text:shorten(message?.text,index>=recent.length-2?MAX_NARRATION_CHARS:6000)
  }))
}
