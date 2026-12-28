// The local prototype has no trusted account/age service. Do not use localStorage
// or a player-supplied date of birth as proof of age.
export const AUDIENCES = ["Everyone","18+"]
export const storyAudience = story => story?.audience==="18+"?"18+":"Everyone"
export function adultPreferenceAvailable(account) {
  return account?.ageVerified===true && account?.isAdult===true
}
export function mayPlayStory(story,account) {
  return storyAudience(story)!=="18+" || (adultPreferenceAvailable(account)&&account?.matureContent===true)
}
export const ADULT_LOCK_MESSAGE="This 18+ world requires a verified adult account with mature content enabled. Account verification is not connected in this beta."

export const SCENE_LIMIT=60
const cleanText=(value,max=1000)=>typeof value==="string"?value.trim().slice(0,max):""
export const sceneId=(item,index)=>String(item?.id??"scene-"+index)
export const sceneDescription=item=>cleanText(item?.scene||item?.trigger,2000)
export const imageHint=item=>cleanText(item?.hint,500)
export const isSceneImage=value=>typeof value==="string"&&/^data:image\/(?:jpeg|png|webp|gif|avif);base64,[A-Za-z0-9+/=]+$/i.test(value)
export function sceneMetadata(story) {
  const source=Array.isArray(story?.mediaTriggers)?story.mediaTriggers:Array.isArray(story?.media)?story.media:[]
  return source.slice(0,SCENE_LIMIT).flatMap((item,index)=>{
    if(!item||typeof item!=="object")return []
    const id=sceneId(item,index), scene=sceneDescription(item)
    return id.length<=200&&scene?[{id,name:cleanText(item.name,150),scene,hint:imageHint(item)}]:[]
  })
}
export function storyForAI(story) {
  const rest=Object.fromEntries(Object.entries(story).filter(([key])=>!["cover","media","endingMedia","mediaTriggers"].includes(key)))
  // Actual image bytes never leave the browser.
  return {...rest,mediaTriggers:sceneMetadata({media:story.media||[]})}
}
export function endingId(item,index){return String(item?.id??"ending-"+index)}
export function endingArt(story,name,entries) {
  const list=entries||story?.worldConfig?.lists?.endings||[]
  const index=list.findIndex(ending=>ending?.name?.trim()===name)
  if(index<0)return null
  const ending=list[index], asset=(story?.endingMedia||[]).find(item=>String(item.id)===endingId(ending,index))
  return asset&&isSceneImage(asset.data)?{...asset,hint:ending.hint||"",name:ending.name}:null
}
export function sceneArt(story,ids) {
  const wanted=new Set(Array.isArray(ids)?ids.map(String):[])
  return (story?.media||[]).flatMap((item,index)=>wanted.has(sceneId(item,index))&&isSceneImage(item.data)?[{...item,id:sceneId(item,index)}]:[])
}
export const COMMANDS_KEY="dreamforge_slash_commands_v1"
export const COMMAND_HUB=[
  {id:"hub-stats",name:"Character stats",command:"/stats",details:"Open the character stats panel.",panel:"stats"},
  {id:"hub-inventory",name:"Inventory",command:"/inventory",details:"Show your current backpack.",panel:"inventory"},
  {id:"hub-skills",name:"Skills",command:"/skills",details:"View learned abilities and skill progression.",panel:"skills"},
  {id:"hub-quests",name:"Quest log",command:"/quests",details:"Show current quests.",panel:"quests"},
  {id:"hub-notes",name:"Notes",command:"/notes",details:"Open your pinned story notes.",panel:"notes"},
  {id:"hub-character",name:"Character profile",command:"/character",details:"View your character profile.",panel:"profile"},
  {id:"hub-recap",name:"Recap",command:"/recap",details:"Narrate a concise recap of established events without advancing the player's voluntary actions."},
  {id:"hub-help",name:"World help",command:"/help",details:"Explain the available world mechanics and options without granting items or changing the rules."}
]
export function normalizeSlash(entry) {
  const legacy=cleanText(entry?.name,80)
  const fallback=legacy.startsWith("/")?legacy:legacy?"/"+legacy.toLowerCase().replace(/[^a-z0-9_-]+/g,"-").replace(/^-+|-+$/g,"").slice(0,32):""
  const command=cleanText(entry?.command??fallback,40).toLowerCase()
  const panel=COMMAND_HUB.find(x=>x.command===command&&x.panel===entry?.panel)?.panel
  return {...entry,name:cleanText(entry?.command?entry.name:legacy.startsWith("/")?legacy.slice(1):legacy,80),command,details:cleanText(entry?.details||[entry?.description,entry?.ai].filter(Boolean).join("\n"),2000),...(panel?{panel}:{panel:undefined})}
}
export function commandError(entries) {
  const seen=new Set()
  for(const item of entries.map(normalizeSlash)){
    if(!item.name||!/^\/[a-z][a-z0-9_-]{0,31}$/.test(item.command)||!item.details)return "Each slash command needs a name, slash command (for example /stats), and details."
    if(seen.has(item.command))return "Duplicate slash command: "+item.command
    seen.add(item.command)
  }
  return ""
}
export function readMyCommands(storage=globalThis.localStorage) {
  try {const value=JSON.parse(storage?.getItem(COMMANDS_KEY)||"[]");return Array.isArray(value)?value.map(normalizeSlash):[]}catch{return []}
}
export function saveMyCommands(entries,storage=globalThis.localStorage) {
  const normalized=entries.map(normalizeSlash),error=commandError(normalized)
  if(error)throw new Error(error)
  storage.setItem(COMMANDS_KEY,JSON.stringify(normalized))
  return normalized
}
export function resolveSlash(text,config) {
  const match=String(text||"").trim().match(/^(\/[a-z][a-z0-9_-]*)(?:\s|$)/i)
  if(!match)return null
  if(!config.systems.commands)return {error:"Slash commands are disabled in this world."}
  const entry=(config.lists.commands||[]).map(normalizeSlash).find(x=>x.command===match[1].toLowerCase())
  if(!entry)return {error:"Unknown slash command: "+match[1]+". Open the Slash commands panel to see available commands."}
  // Hub panel commands are informational only; custom commands go to the narrator.
  if(entry.panel&&!["notes","profile"].includes(entry.panel)&&!config.systems[entry.panel]){
    if(entry.panel==="stats"&&(config.systems.health||config.systems.mana||config.systems.progression))return {...entry,panel:"stats"}
    return {error:"That game system is disabled in this world."}
  }
  return entry
}
