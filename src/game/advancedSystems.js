// Optional systems share the same deterministic reducer in play and the creator sandbox.
export const EXTRA_SYSTEMS = [
  ["memory","Memory & journal","Persistent public events and separate NPC knowledge"],
  ["skills","Skills & classes","Skill unlocks, mana costs, cooldowns, classes and ranks"],
  ["equipment","Equipment","Wearable items, slots, rarity and durability (requires inventory)"],
  ["economy","Economy","Named currencies, balances and priced purchases (requires inventory for trading)"],
  ["conditions","Status effects","Timed effects and combat conditions"],
  ["worldEvents","Living world","Persistent events, weather and NPC activity during story turns"]
]
export const EXTRA_FIELDS = {
  npcMemoryRules:"", journalRules:"", consequenceRules:"", skillRules:"", classRules:"",
  equipmentRules:"", economyRules:"", conditionRules:"", worldEventRules:"",
  startingWeather:"", calendarRules:"", travelRules:"", questBranchRules:"",
  imagePrompt:"", voiceStyle:"", ambienceStyle:"", videoPrompt:""
}
export const EXTRA_LISTS = {
  skills:[["name","Skill name"],["description","Effect / requirements","area"],["branch","Skill tree / moveset"],["prerequisite","Prerequisite skill (exact name)"],["level","Required level","number"],["mana","Mana cost","number"],["cooldown","Cooldown (turns)","number"],["unlocked","Initially unlocked","select",["No","Yes"]]],
  classes:[["name","Class name"],["description","Abilities / requirements","area"],["level","Required level","number"],["unlocked","Starting class","select",["No","Yes"]]],
  ranks:[["name","Rank name"],["description","Requirements / rewards","area"],["level","Required level","number"]],
  currencies:[["name","Currency name"],["description","Currency rules","area"],["start","Starting balance","number"],["max","Maximum balance","number"]],
  conditions:[["name","Status name"],["kind","Effect type","select",["Buff","Debuff","Neutral"]],["description","Effects / special rules","area"],["trigger","Trigger and removal conditions","area"],["duration","Duration (turns)","number"],["healthDelta","Health per turn (+ heal / − damage)","number"],["manaDelta","Mana per turn (+ restore / − drain)","number"],["statName","Custom numeric stat (exact name)"],["statDelta","Custom stat change per turn","number"]],
  worldEvents:[["name","Event name"],["description","Trigger / world consequences","area"]]
}
export const EXTRA_EVENT_TYPES = ["journal","npc_memory","npc_encounter","npc_activity","skill_unlock","skill_use","class_select","rank_select","equip","unequip","durability","currency","buy","sell","condition_add","condition_remove","world_event","weather","quest_start"]
const safe = name => typeof name==="string"&&!!name.trim()&&!["__proto__","prototype","constructor"].includes(name)&&!Object.hasOwn(Object.prototype,name)
const find = (entries,name) => entries.find(x=>x.name?.trim()===name)
const num = (v,fallback,min=0,max=1000000)=>{const n=Number(v);return v!==""&&v!=null&&Number.isFinite(n)?Math.min(max,Math.max(min,Math.round(n))):fallback}
const fail = message => {throw new Error(message)}
const boundedArray=(value,max)=>Array.isArray(value)?value.slice(-max):[]
const mapRecord = input => Object.fromEntries(Object.entries(input&&typeof input==="object"&&!Array.isArray(input)?input:{}).filter(([key])=>safe(key)).slice(0,100))
const facts = value => boundedArray(value,12).filter(x=>typeof x==="string").map(x=>x.slice(0,300))
// A creator should not accidentally create a circular or impossible unlock path.
export function validateSkillTree(skills) {
  const byName=new Map()
  for(const skill of skills){
    const name=String(skill.name||"").trim()
    if(!name)continue
    if(!safe(name)||byName.has(name))return "Use a unique, valid name for every skill: "+name
    byName.set(name,skill)
  }
  for(const [name] of byName){
    const path=new Set()
    let next=name
    while(next){
      if(path.has(next))return "Skill tree contains a circular prerequisite: "+name
      path.add(next)
      if(!byName.has(next))return "Unknown prerequisite skill: "+next+" (required by "+name+")"
      next=String(byName.get(next).prerequisite||"").trim()
    }
  }
  return ""
}
export function initAdvanced(config) {
  const {systems,fields,lists}=config
  return {
    journal:[],npcMemory:{},npcActivity:{},knowledge:[],learnedSkills:systems.skills?lists.skills.filter(x=>safe(x.name)&&x.unlocked==="Yes"&&!String(x.prerequisite||"").trim()&&num(x.level,1,1)<=(systems.progression?num(fields.levelStart,1,1,num(fields.levelMax,100,1)):1)).map(x=>x.name.trim()):[],
    cooldowns:{},className:systems.skills?lists.classes.find(x=>safe(x.name)&&x.unlocked==="Yes")?.name?.trim()||"":"",
    rankName:"",equipment:{},durability:{},currencies:systems.economy?Object.fromEntries(lists.currencies.filter(x=>safe(x.name)).map(x=>[x.name.trim(),num(x.start,0,0,num(x.max,1000000))])):{},
    conditions:{},worldEvents:[],weather:systems.worldEvents?String(fields.startingWeather||"").slice(0,200):"",activeQuests:[]
  }
}
export function normalizeAdvanced(config,source) {
  const initial=initAdvanced(config),old=source.advanced&&typeof source.advanced==="object"?source.advanced:{}
  const a={...initial,...old}
  a.journal=boundedArray(a.journal,40).filter(x=>x&&typeof x.text==="string").map(x=>({turn:num(x.turn,0),text:x.text.slice(0,300)}))
  a.npcMemory=Object.fromEntries(Object.entries(mapRecord(a.npcMemory)).slice(-40).map(([name,value])=>[name,facts(value)]))
  a.knowledge=boundedArray(a.knowledge,100).filter(safe)
  a.npcActivity=Object.fromEntries(Object.entries(mapRecord(a.npcActivity)).slice(-40).map(([name,value])=>[name,String(value||"").slice(0,300)]))
  a.learnedSkills=boundedArray(a.learnedSkills,100).filter(safe)
  a.activeQuests=boundedArray(a.activeQuests,100).filter(safe)
  a.worldEvents=boundedArray(a.worldEvents,40).filter(x=>x&&safe(x.name)).map(x=>({name:x.name.slice(0,200),text:String(x.text||"").slice(0,300),turn:num(x.turn,0)}))
  for(const key of ["cooldowns","equipment","durability","currencies","conditions"]) a[key]=mapRecord(a[key])
  a.currencies={...initial.currencies,...a.currencies}
  for(const key of ["className","rankName","weather"]) a[key]=typeof a[key]==="string"?a[key].slice(0,200):""
  return a
}
export function advancedEventKey(event) {
  if(["journal","npc_memory"].includes(event.type)) return event.type+":"+event.target+":"+event.reason
  if(["class_select","rank_select","weather"].includes(event.type))return event.type
  if(EXTRA_EVENT_TYPES.includes(event.type)) return event.type+":"+event.target
  return null
}
export function applyAdvancedEvent(state,config,event,receipts) {
  const {systems,lists}=config, a=state.advanced,{type,target,amount,reason}=event
  const requireSystem=k=>{if(!systems[k])fail("Disabled system: "+k)}
  const positive=(v,max)=>{if(!Number.isInteger(v)||v<1||v>max)fail("Invalid amount")}
  const level=()=>systems.progression?num(state.stats.Level,1,1):1
  const skill=()=>{const x=find(lists.skills,target);if(!safe(target)||!x)fail("Unknown skill");if(level()<num(x.level,1,1))fail("Required level not reached");return x}
  const item=()=>{const x=find(lists.items,target);if(!safe(target)||!x)fail("Unknown configured item");return x}
  const owned=()=>state.inventory.includes(target)
  const currency=key=>{const x=find(lists.currencies,key);if(!safe(key)||!x)fail("Unknown currency");return x}
  const changeBalance=(key,delta)=>{const x=currency(key),max=num(x.max,1000000),before=num(a.currencies[key],0,0,max),next=before+delta;if(next<0||next>max)fail("Currency balance out of bounds");a.currencies[key]=next;receipts.push(key+": "+before+" → "+next)}
  switch(type) {
    case "journal":
      requireSystem("memory");if(!reason.trim()||reason.length>300)fail("Invalid journal entry")
      if(!a.journal.some(x=>x.text===reason))a.journal.push({turn:state.turn+1,text:reason});a.journal=a.journal.slice(-40);break
    case "npc_encounter":
      requireSystem("npcs");if(!safe(target))fail("Invalid NPC name")
      if(!state.discovered.includes(target))state.discovered.push(target)
      if(!a.knowledge.includes(target))a.knowledge=[...a.knowledge,target].slice(-100);break
    case "npc_memory": {
      requireSystem("memory");requireSystem("npcs")
      if(!safe(target)||(!find(lists.npcs,target)&&!a.knowledge.includes(target))||!reason.trim()||reason.length>300)fail("Unknown NPC or invalid memory")
      a.npcMemory[target]=[...new Set([...(a.npcMemory[target]||[]),reason])].slice(-12)
      a.npcMemory=Object.fromEntries(Object.entries(a.npcMemory).slice(-40))
      // Private NPC knowledge is never printed as a receipt.
      break
    }
    case "npc_activity":
      requireSystem("worldEvents");requireSystem("npcs")
      if(!safe(target)||(!find(lists.npcs,target)&&!a.knowledge.includes(target))||!reason.trim()||reason.length>300)fail("Unknown NPC or invalid activity")
      a.npcActivity[target]=reason
      a.npcActivity=Object.fromEntries(Object.entries(a.npcActivity).slice(-40))
      break
    case "skill_unlock": {
      requireSystem("skills");const x=skill();if(a.learnedSkills.includes(target))fail("Skill already learned")
      const prerequisite=String(x.prerequisite||"").trim()
      if(prerequisite&&(!find(lists.skills,prerequisite)||!a.learnedSkills.includes(prerequisite)))fail("Prerequisite skill not learned")
      a.learnedSkills.push(target);receipts.push("Skill learned: "+target);break
    }
    case "skill_use": {
      requireSystem("skills");const x=skill();if(!a.learnedSkills.includes(target))fail("Skill not learned")
      if(num(a.cooldowns[target],0)>state.turn)fail("Skill is on cooldown")
      const cost=num(x.mana,0);if(cost){requireSystem("mana");if(num(state.stats.Mana,0)<cost)fail("Insufficient mana");state.stats.Mana-=cost;receipts.push("Mana −"+cost)}
      a.cooldowns[target]=state.turn+1+num(x.cooldown,0,0,100);receipts.push("Skill used: "+target);break
    }
    case "class_select":
    case "rank_select": {
      requireSystem("skills");const x=find(type==="class_select"?lists.classes:lists.ranks,target)
      if(!safe(target)||!x||level()<num(x.level,1,1))fail("Class or rank requirements not met")
      a[type==="class_select"?"className":"rankName"]=target;receipts.push((type==="class_select"?"Class: ":"Rank: ")+target);break
    }
    case "equip": {
      requireSystem("equipment");requireSystem("inventory");const x=item(),slot=String(x.slot||"").trim()
      if(x.type!=="Equipment"||!safe(slot)||!owned())fail("Item is not equippable or owned")
      const max=num(x.durability,100,1);if(num(a.durability[target],max,0,max)===0)fail("Equipment is broken")
      a.durability[target]=num(a.durability[target],max,0,max);a.equipment[slot]=target;receipts.push("Equipped "+target+" · "+slot);break
    }
    case "unequip":
      requireSystem("equipment");if(!safe(target)||!Object.hasOwn(a.equipment,target))fail("Slot is empty")
      delete a.equipment[target];receipts.push("Unequipped "+target);break
    case "durability": {
      requireSystem("equipment");requireSystem("inventory");const x=item()
      if(!owned()||x.type!=="Equipment"||Math.abs(amount)>100)fail("Invalid durability change")
      const max=num(x.durability,100,1),before=num(a.durability[target],max,0,max),after=Math.max(0,Math.min(max,before+amount))
      a.durability[target]=after;if(!after)for(const slot of Object.keys(a.equipment))if(a.equipment[slot]===target)delete a.equipment[slot]
      receipts.push(target+" durability: "+before+" → "+after);break
    }
    case "currency":
      requireSystem("economy");if(Math.abs(amount)>100000)fail("Currency change too large");changeBalance(target,amount);break
    case "buy":
    case "sell": {
      requireSystem("economy");requireSystem("inventory");const x=item();positive(amount,20)
      const key=String(x.currency||"").trim(),price=num(type==="buy"?x.price:x.sellPrice,-1)
      if(price<0||!key)fail("Item has no configured trade price")
      if(type==="buy"){if(state.inventory.length+amount>1000)fail("Inventory capacity exceeded");changeBalance(key,-price*amount);for(let i=0;i<amount;i++)state.inventory.push(target)}
      else {if(state.inventory.filter(x=>x===target).length<amount)fail("Item quantity not owned");changeBalance(key,price*amount);for(let i=0;i<amount;i++)state.inventory.splice(state.inventory.indexOf(target),1)}
      receipts.push((type==="buy"?"Purchased ":"Sold ")+amount+" × "+target);break
    }
    case "condition_add": {
      requireSystem("conditions");const x=find(lists.conditions,target);if(!safe(target)||!x)fail("Unknown status effect")
      a.conditions[target]=state.turn+1+num(x.duration,1,1,100);receipts.push("Status: "+target);break
    }
    case "condition_remove":
      requireSystem("conditions");if(!safe(target)||!Object.hasOwn(a.conditions,target))fail("Status not active")
      delete a.conditions[target];receipts.push("Status cleared: "+target);break
    case "world_event":
      requireSystem("worldEvents");if(!safe(target)||!find(lists.worldEvents,target)||!reason.trim()||reason.length>300)fail("Unknown world event")
      a.worldEvents.push({name:target,text:reason,turn:state.turn+1});a.worldEvents=a.worldEvents.slice(-40);receipts.push("World event: "+target);break
    case "weather":
      requireSystem("worldEvents");if(!safe(target))fail("Invalid weather");a.weather=target;receipts.push("Weather: "+target);break
    case "quest_start":
      requireSystem("quests");if(!safe(target)||!find(lists.quests,target)||a.activeQuests.includes(target)||state.completedQuests.includes(target))fail("Quest unavailable")
      a.activeQuests.push(target);receipts.push("Quest started: "+target);break
    default:fail("Unknown advanced event")
  }
}
export function finishAdvancedTurn(state,config,receipts,newConditions=new Set()) {
  const a=state.advanced
  if(config.systems.conditions)for(const [name,until] of Object.entries(a.conditions)){
    const effect=find(config.lists.conditions,name)
    if(effect&&!newConditions.has(name)&&until>=state.turn){
      const delta=(value)=>num(value,0,-1000000,1000000)
      const change=(label,before,adjust,min,max,assign)=>{
        if(!adjust)return
        const after=Math.max(min,Math.min(max,before+adjust))
        assign(after)
        if(after!==before)receipts.push(name+" · "+label+": "+before+" → "+after)
      }
      if(config.systems.health)change("Health",state.health,delta(effect.healthDelta),0,state.maxHealth,v=>{state.health=v})
      if(config.systems.mana){
        const max=num(config.fields.manaMax,100,1)
        change("Mana",num(state.stats.Mana,0,0,max),delta(effect.manaDelta),0,max,v=>{state.stats.Mana=v})
      }
      const statName=String(effect.statName||"").trim(), stat=find(config.lists.stats,statName)
      if(config.systems.stats&&stat&&safe(statName)&&stat.type!=="Toggle"&&!["Mana","Level","XP"].includes(statName)&&!statName.startsWith("Relationship: ")){
        const min=num(stat.min,0,-1000000),max=num(stat.max,100,min)
        change(statName,num(state.stats[statName],min,min,max),delta(effect.statDelta),min,max,v=>{state.stats[statName]=v})
      }
    }
    if(until<=state.turn){delete a.conditions[name];receipts.push("Status expired: "+name)}
  }
  if(config.systems.skills)for(const [name,until] of Object.entries(a.cooldowns))if(until<=state.turn)delete a.cooldowns[name]
  if(config.systems.equipment)for(const [slot,name] of Object.entries(a.equipment))if(!state.inventory.includes(name))delete a.equipment[slot]
  a.activeQuests=a.activeQuests.filter(name=>!state.completedQuests.includes(name))
}
