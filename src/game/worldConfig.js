import { storyGenres } from "../storyCatalog.js"
import { EXTRA_SYSTEMS, EXTRA_FIELDS, EXTRA_LISTS, initAdvanced } from "./advancedSystems.js"
// Versioned, per-story configuration. Existing story fields and saved games remain valid.
export const SYSTEMS = [
  ["npcs", "Story characters", "NPC personalities, goals and individual memories"],
  ["health", "Health", "Health pool and recovery"],
  ["mana", "Mana / energy", "Optional resource meter"],
  ["stats", "Custom stats", "Numbers, meters, currencies and toggles"],
  ["progression", "Progression", "Experience, levels, ranks and classes"],
  ["combat", "Combat", "Attacks, defense, damage and defeat rules"],
  ["inventory", "Inventory", "Items, equipment, shops and crafting"],
  ["relationships", "Relationships", "Affection, friendship, reputation and trust"],
  ["simulation", "World simulation", "Locations, time, weather, events and NPC schedules"],
  ["quests", "Quests", "Objectives, conditions and rewards"],
  ["media", "Scene media", "Images and appearance triggers"],
  ["commands", "Slash commands", "Custom text commands"],
  ["endings", "Endings", "Alternate story outcomes"],
  ["multiplayer", "Multiplayer", "Shared worlds, player limits and action order"],
  ...EXTRA_SYSTEMS
]

// Hide retired authoring modules from new worlds while continuing to read old saves.
export const CREATOR_SYSTEMS=SYSTEMS.filter(([id])=>!["simulation","worldEvents"].includes(id))
export const PRESETS = {
  "Minimal": [],
  "Fantasy RPG": ["npcs","health","mana","stats","progression","combat","inventory","relationships","quests","media","commands","endings","memory","skills","equipment","economy","conditions"],
  "Romance": ["npcs","relationships","media","endings","memory"],
  "Shared RPG": CREATOR_SYSTEMS.map(([id]) => id)
}

export const MODES = [
  ["hybrid", "Hybrid — free exploration, round-based combat"],
  ["turn", "Turn-based — one player at a time"],
  ["simultaneous", "Simultaneous — collect actions, then resolve"],
  ["free", "Free-flowing — resolve actions immediately"]
]

export const EQUIPMENT_SLOTS = [
  ["head","Head","equipment"],["chest","Chest / armor","equipment"],["hands","Hands / gloves","equipment"],
  ["legs","Legs","equipment"],["feet","Feet / boots","equipment"],["mainHand","Main hand","combat"],
  ["offHand","Off hand / shield","combat"],["neck","Neck / amulet","forge"],
  ["ring1","Ring I","forge"],["ring2","Ring II","forge"],["back","Back / cape","equipment"],["accessory","Accessory","forge"]
]
export const DEFAULT_FIELDS = {
  ...Object.fromEntries(EQUIPMENT_SLOTS.map(([id])=>["gear_"+id,""])),
  xpPerLevel:100,xpGrowth:0,xpStart:0,
  ...EXTRA_FIELDS,
  oneLine:"", prompt:"", details:"", playGuide:"", startSituation:"", magic:"", factions:"",
  healthMax:100, healthStart:100, healthRecovery:15, healthRules:"",
  manaMax:100, manaStart:100, manaRules:"", progressionRules:"", levelStart:1, levelMax:100,
  combatDamage:10, guardPercent:50, dodgePercent:75, deathRule:"incapacitation", combatRules:"",
  startingInventory:"", itemRules:"", craftingRules:"", shopRules:"",
  relationshipRules:"", simulationRules:"", dateStart:"", timeStart:"", weatherRules:"", npcSchedules:"",
  questRules:"", commandRules:"", endingRules:"", multiplayerMode:"hybrid", maxPlayers:4,
  pvp:false, privateKnowledge:true, playerAgency:true, npcReactions:true, multiplayerRules:"",
  narrationStyle:"", memoryRules:"", hashtags:"", visibility:"Private"
}

export const LIST_KEYS = ["npcs","stats","items","relationships","locations","quests","commands","endings",...Object.keys(EXTRA_LISTS)]
export function readWorldConfig(story) {
  const saved = story?.worldConfig
  const defaults = Object.fromEntries(SYSTEMS.map(([id]) => [id, false]))
  // Legacy stories keep their existing health/inventory mechanics; new worlds opt in.
  if (story && !saved) Object.assign(defaults, {health:true, combat:true, inventory:true, stats:!!story.customStats, media:!!(story.media?.length||story.mediaTriggers?.length), npcs:!!story.characterBehavior})
  const fields = {...DEFAULT_FIELDS, ...(saved?.fields || {})}
  if (!saved && story) {
    fields.prompt = story.aiInstructions || story.description || story.world || ""
    fields.details = story.world || ""
    fields.healthRules = story.healthSystem || ""
    fields.itemRules = story.inventory || ""
  }
  return {version:1, systems:{...defaults,...(saved?.systems || {})}, fields,
    lists:Object.fromEntries(LIST_KEYS.map(key=>[key,Array.isArray(saved?.lists?.[key]) ? saved.lists[key] : []]))}
}

export function enabled(story, key) { return readWorldConfig(story).systems[key] === true }
export function boundNumber(value, fallback, min, max) {
  const number = Number(value)
  return value !== "" && value != null && Number.isFinite(number) ? Math.min(max,Math.max(min,Math.round(number))) : fallback
}
export function xpRequired(fields,level) {
  const base=boundNumber(fields.xpPerLevel,100,1,1000000)
  const growth=boundNumber(fields.xpGrowth,0,0,1000000)
  return Math.min(1000000,base+growth*(Math.max(1,Number(level)||1)-1))
}
export function openingNarration(story) {
  return story?.openingScene?.trim() || story?.prologue?.trim() || story?.description || "Your adventure begins."
}
export function initialWorldState(story) {
  const {systems,fields,lists} = readWorldConfig(story)
  const maxHealth = boundNumber(fields.healthMax,100,1,1000000)
  const health = boundNumber(fields.healthStart,maxHealth,0,maxHealth)
  const stats = Object.create(null)
  if (systems.mana) {
    const max = boundNumber(fields.manaMax,100,1,1000000)
    stats.Mana = boundNumber(fields.manaStart,max,0,max)
  }
  if (systems.progression) {
    stats.Level = boundNumber(fields.levelStart,1,1,boundNumber(fields.levelMax,100,1,1000000))
    stats.XP = boundNumber(fields.xpStart,0,0,xpRequired(fields,stats.Level)-1)
  }
  if (systems.stats) for(const stat of lists.stats) {
    const name = String(stat.name || "").trim()
    if (name && !["__proto__","constructor","prototype","Level","XP","Mana"].includes(name) && !name.startsWith("Relationship: ")) {
      const min=boundNumber(stat.min,0,-1000000,1000000)
      const max=boundNumber(stat.max,100,min,1000000)
      stats[name] = stat.type === "Toggle" ? (["true","1","on"].includes(String(stat.start).toLowerCase()) ? "On":"Off") : boundNumber(stat.start,min,min,max)
    }
  }
  if (systems.relationships) for(const meter of lists.relationships) {
    const name=String(meter.name||"").trim()
    if(name) stats["Relationship: "+name]=boundNumber(meter.start,0,-100,100)
  }
  const inventory = systems.inventory ? String(fields.startingInventory||"").split(/\n|,/).map(v=>v.trim()).filter(Boolean) : []
  if (systems.inventory) for(const item of lists.items) {
    const name=String(item.name||"").trim()
    const quantity=boundNumber(item.quantity,0,0,Math.max(0,1000-inventory.length))
    if(name) for(let i=0;i<quantity;i++) inventory.push(name)
  }
  return {advanced:initAdvanced({systems,fields,lists}),health,maxHealth,location:String(fields.startSituation || lists.locations[0]?.name || "").trim() || "Location not established yet",inventory,stats,flags:{},discovered:[],turn:0}
}

export const REQUIRED_WORLD_FIELDS = [["profile","Story title"],["profile","Cover image"],["profile","Genre"],["world","Main prompt"],["intro","Prologue"],["intro","Opening scene"]]
export function validateWorld(story, config) {
  const missing=[]
  if(!story.title?.trim()) missing.push(["profile","Story title"])
  if(!story.cover?.trim()) missing.push(["profile","Cover image"])
  if(!storyGenres(story).length) missing.push(["profile","Genre"])
  if(!config.fields.prompt?.trim()) missing.push(["world","Main prompt"])
  if(!story.prologue?.trim()) missing.push(["intro","Prologue"])
  if(!story.openingScene?.trim()) missing.push(["intro","Opening scene"])
  return missing
}
