import {CONTINUITY_SCHEMA,normalizeContinuity} from "./continuity.js"
import {sceneMetadata} from "./creatorTools.js"
import { initialWorldState, readWorldConfig, boundNumber, xpRequired } from "./worldConfig.js"
import { MEMORY_LIMITS } from "./recall.js"
import { MAX_NARRATION_CHARS } from "./storyLimits.js"

import { EXTRA_EVENT_TYPES, normalizeAdvanced, advancedEventKey, applyAdvancedEvent, finishAdvancedTurn } from "./advancedSystems.js"

const safeName = name => typeof name === "string" && name.trim() && !["__proto__", "prototype", "constructor"].includes(name)
const int = (value, min, max) => Number.isSafeInteger(value) && value >= min && value <= max
const fail = message => { throw new Error(message) }
const named = (list, name) => list.find(item => item.name?.trim() === name)

// Existing saves migrate lazily; their character and transcript are never replaced.
export function readTurnState(story, raw) {
  const initial = initialWorldState(story)
  const source = raw && typeof raw === "object" ? raw : {}
  const state = {...initial, ...source, stats: {...initial.stats, ...(source.stats || {})}}
  state.maxHealth = initial.maxHealth
  state.health = boundNumber(state.health, initial.health, 0, state.maxHealth)
  state.inventory = Array.isArray(state.inventory) ? state.inventory.filter(x => typeof x === "string").slice(0, 1000) : initial.inventory
  state.turn = boundNumber(state.turn, 0, 0, 100000000)
  state.minutes = boundNumber(state.minutes, 0, 0, 100000000)
  state.completedQuests = Array.isArray(state.completedQuests) ? state.completedQuests.filter(x => typeof x === "string") : []
  state.location = typeof state.location === "string" ? state.location.slice(0, 2000) : initial.location
  state.ending = typeof state.ending === "string" ? state.ending : ""
  state.flags = source.flags && typeof source.flags === "object" ? {...source.flags} : {}
  state.discovered = Array.isArray(source.discovered) ? source.discovered : []
  state.advanced=normalizeAdvanced(readWorldConfig(story),source)
  return state
}

export const EVENT_TYPES = ["health","defend","mana","stat","toggle","relationship","item_add","item_remove","xp","location","time","quest","ending","scene_image",...EXTRA_EVENT_TYPES]
export const TURN_SCHEMA = {
  type:"object", additionalProperties:false, required:["narration","memory","events","continuity"],
  properties:{
    narration:{type:"string"}, memory:{type:"string"}, continuity:CONTINUITY_SCHEMA,
    events:{type:"array",items:{type:"object",additionalProperties:false,required:["type","target","amount","reason"],properties:{
      type:{type:"string",enum:EVENT_TYPES}, target:{type:"string"}, amount:{type:"integer"}, reason:{type:"string"}
    }}}
  }
}

// Atomic reducer: invalid proposals do not alter the original save or display narration.
export function applyStoryTurn(story, rawState, proposal) {
  const {systems,fields,lists} = readWorldConfig(story)
  const state = readTurnState(story, structuredClone(rawState || {}))
  const events = proposal?.events
  if(typeof proposal?.narration !== "string" || !proposal.narration.trim() || proposal.narration.length > MAX_NARRATION_CHARS ||
    typeof proposal.memory !== "string" || proposal.memory.length > MEMORY_LIMITS.summary || !Array.isArray(events) || events.length > 16) fail("Invalid narration or event format.")
  if (systems.endings && state.ending) fail("This adventure has ended.")
  if (systems.health && (fields.deathRule === "permadeath" && state.health === 0)) fail("This character's adventure has ended.")
  const receipts = []
  const sceneImages=[]
  const sceneIds=new Set(sceneMetadata(story).map(item=>item.id))
  const defense=events.find(event=>event?.type==="defend")
  const seen = new Set()
  function requireSystem(key) { if (!systems[key]) fail("Disabled system: " + key) }
  function changeStat(key, amount, min, max, limit) {
    if (!int(amount,-limit,limit)) fail("Stat change exceeds its limit.")
    const before = boundNumber(state.stats[key],min,min,max)
    const after = Math.min(max,Math.max(min,before+amount))
    state.stats[key] = after
    if (before!==after) receipts.push(key+": "+before+" → "+after)
  }
  for(const event of events) {
    if (!event || !EVENT_TYPES.includes(event.type) || typeof event.target !== "string" || event.target.length > 200 || !int(event.amount,-1000000,1000000) || typeof event.reason !== "string" || event.reason.length>500) fail("Invalid gameplay event.")
    const {type,target,amount} = event
    // Optional art must never invalidate an otherwise successful paid turn.
    if(type==="scene_image"){
      if(systems.media&&amount===0&&sceneIds.has(target)&&!sceneImages.includes(target)&&sceneImages.length<3)sceneImages.push(target)
      continue
    }
    const key = advancedEventKey(event) || (type.startsWith("item_") ? "item:"+target : ["stat","toggle","relationship"].includes(type) ? type+":"+target : type)
    if (seen.has(key)) fail("Duplicate gameplay event.")
    seen.add(key)
    if(EXTRA_EVENT_TYPES.includes(type)){applyAdvancedEvent(state,{systems,fields,lists},event,receipts);continue}
    switch(type) {
      case "defend":
        requireSystem("combat")
        if(!["Guard","Dodge"].includes(target)||amount!==0)fail("Invalid defense")
        receipts.push(target==="Guard"?"Guarded":"Dodged");break
      case "health": {
        requireSystem("health")
        if(amount<0) requireSystem("combat")
        const maxDamage=boundNumber(fields.combatDamage,10,1,1000000)
        const maxHeal=boundNumber(fields.healthRecovery,15,0,1000000)
        if (!int(amount,-maxDamage,maxHeal)) fail("Health change exceeds creator limits.")
        const before=state.health
        const reduction=amount<0&&defense&&systems.combat?boundNumber(defense.target==="Guard"?fields.guardPercent:fields.dodgePercent,defense.target==="Guard"?50:75,0,100):0
        const actual=amount<0? -Math.round(-amount*(100-reduction)/100):amount
        state.health=Math.min(state.maxHealth,Math.max(0,before+actual))
        if(before!==state.health) receipts.push("Health: "+before+" → "+state.health)
        if(state.health===0) receipts.push("Health depleted")
        break
      }
      case "mana": {
        requireSystem("mana")
        const max=boundNumber(fields.manaMax,100,1,1000000)
        changeStat("Mana",amount,0,max,max); break
      }
      case "stat":
      case "toggle": {
        requireSystem("stats")
        const stat=named(lists.stats,target)
        if (!safeName(target)||!stat||["Mana","Level","XP"].includes(target)||target.startsWith("Relationship: ")) fail("Unknown or reserved stat.")
        if (type==="toggle") {
          if(stat.type!=="Toggle"||!int(amount,0,1)) fail("Invalid toggle.")
          state.stats[target]=amount?"On":"Off"; receipts.push(target+": "+state.stats[target])
        } else {
          if(stat.type==="Toggle") fail("Toggle requires a toggle event.")
          const min=boundNumber(stat.min,0,-1000000,1000000), max=boundNumber(stat.max,100,min,1000000)
          changeStat(target,amount,min,max,Math.min(1000000,max-min))
        }
        break
      }
      case "relationship":
        requireSystem("relationships")
        if(!safeName(target)||!named(lists.relationships,target)) fail("Unknown relationship.")
        changeStat("Relationship: "+target,amount,-100,100,25); break
      case "item_add":
      case "item_remove": {
        requireSystem("inventory")
        if(!safeName(target)||!int(amount,1,20)) fail("Invalid item quantity.")
        if(type==="item_add") {
          if(state.inventory.length+amount>1000) fail("Unknown item or inventory capacity exceeded.")
          for(let i=0;i<amount;i++) state.inventory.push(target)
        } else {
          if(state.inventory.filter(item=>item===target).length<amount) fail("Item not owned in that quantity.")
          for(let i=0;i<amount;i++) state.inventory.splice(state.inventory.indexOf(target),1)
        }
        receipts.push((type==="item_add"?"+":"−")+amount+" × "+target); break
      }
      case "xp": {
        requireSystem("progression")
        if(!int(amount,1,1000)) fail("Invalid experience gain.")
        const max=boundNumber(fields.levelMax,100,1,1000000)
        let level=boundNumber(state.stats.Level,1,1,max), xp=boundNumber(state.stats.XP,0,0,xpRequired(fields,level)-1)+amount
        while(level<max&&xp>=xpRequired(fields,level)){xp-=xpRequired(fields,level);level++}
        state.stats.Level=level; state.stats.XP=Math.min(xp,xpRequired(fields,level)-1)
        receipts.push("+"+amount+" XP · Level "+level); break
      }
      case "location":
        if(!safeName(target)||!target.trim()||target.length>200) fail("Invalid location.")
        state.location=target; receipts.push("Location: "+target); break
      case "time":
        requireSystem("simulation")
        if(!int(amount,1,1440)) fail("Invalid time advance.")
        state.minutes=Math.min(100000000,state.minutes+amount); receipts.push("Time advanced "+amount+" min"); break
      case "quest":
        requireSystem("quests")
        if(!safeName(target)||!named(lists.quests,target)||state.completedQuests.includes(target)) fail("Unknown or already completed quest.")
        state.completedQuests.push(target); receipts.push("Quest completed: "+target); break
      case "ending":
        requireSystem("endings")
        if(!safeName(target)||!named(lists.endings,target)) fail("Unknown ending.")
        state.ending=target; receipts.push("Ending: "+target); break
    }
  }
  state.turn++
  finishAdvancedTurn(state,{systems,fields,lists},receipts,new Set(events.filter(event=>event.type==="condition_add").map(event=>event.target)))
  return {narration:proposal.narration.trim(),memory:proposal.memory.trim(),continuity:normalizeContinuity(proposal.continuity),state,receipts,sceneImages}
}
