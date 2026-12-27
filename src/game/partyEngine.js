import { boundNumber, initialWorldState, readWorldConfig } from "./worldConfig.js"

// Pure transition functions: the caller submits an intent, never a state patch.
// This prototype runs locally; an authenticated server can own these transitions later.
export function createParty(story, characters) {
  const config=readWorldConfig(story)
  const limit=boundNumber(config.fields.maxPlayers,4,2,12)
  if(!config.systems.multiplayer || characters.length<2 || characters.length>limit || new Set(characters.map(c=>String(c.id))).size!==characters.length) throw Error("Choose distinct characters within the world's player limit.")
  const base=initialWorldState(story)
  const players=characters.map(c=>({...structuredClone(base),id:String(c.id),name:c.name,guard:false}))
  const locations=[...new Set([base.location,...(config.systems.simulation?config.lists.locations.map(l=>String(l.name||"").trim()).filter(Boolean):[])])]
  return {version:1,storyId:story.id,title:story.title,config,locations,players,round:1,turnIndex:0,combat:false,pending:{},log:[{id:1,audience:players.map(p=>p.id),text:story.prologue||"The party's adventure begins."}],sequence:1}
}
const active=p=>p.players.filter(c=>!p.config.systems.health||c.health>0)
function currentActor(p){const eligible=active(p);return eligible[p.turnIndex%Math.max(eligible.length,1)]?.id}
export function partyMode(p){return p.config.fields.multiplayerMode==="hybrid"?(p.combat?"simultaneous":"free"):p.config.fields.multiplayerMode}
export function allowedActor(p,id){const mode=partyMode(p);return active(p).some(c=>c.id===id)&&(mode!=="turn"||currentActor(p)===id)&&(mode!=="simultaneous"||!Object.hasOwn(p.pending,id))}
export function visibleLog(p,id){return p.log.filter(e=>e.audience.includes(id))}
function append(p,text,loc,extra=[]){
  const audience=[...new Set([...p.players.filter(c=>c.location===loc).map(c=>c.id),...extra])]
  p.sequence++;p.log.push({id:p.sequence,audience,text})
}
function npcReaction(p,loc){
  if(!p.config.systems.npcs||!p.config.fields.npcReactions)return ""
  const names=p.config.lists.npcs.filter(n=>n.location===loc&&n.name).map(n=>n.name)
  return names.length?` Nearby, ${names.join(", ")} notice the commotion.`:""
}
function validate(p,actor,intent){
  const {systems,fields}=p.config
  if(!["observe","speak","guard","attack","heal","travel"].includes(intent.type))throw Error("Unknown action.")
  if(intent.type==="speak"&&!String(intent.text||"").trim())throw Error("Enter something to say.")
  if(intent.type==="attack"){
    const target=p.players.find(c=>c.id===intent.target)
    if(!systems.combat||!fields.pvp)throw Error("Player vs player combat is disabled in this world.")
    if(!target||target.id===actor.id||target.location!==actor.location||(systems.health&&target.health<=0))throw Error("Choose an available opponent at your location.")
  }
  if(intent.type==="guard"&&!systems.combat)throw Error("Combat is disabled.")
  if(intent.type==="heal"&&(!systems.health||!systems.inventory||!actor.inventory.some(i=>/^(healing potion|health potion)$/i.test(i))))throw Error("You need an available healing potion and health system.")
  if(intent.type==="travel"&&(!systems.simulation||!p.locations.includes(intent.target)||intent.target===actor.location))throw Error("Choose a different configured location.")
}
function apply(p,actor,intent){
  const {systems,fields}=p.config
  const loc=actor.location
  if(intent.type==="observe"){append(p,`${actor.name} observes the surroundings.`,loc);return}
  if(intent.type==="speak"){append(p,`${actor.name}: ${String(intent.text).trim().slice(0,1000)}`+npcReaction(p,loc),loc);return}
  if(intent.type==="guard"){actor.guard=true;append(p,`${actor.name} raises their guard.`,loc);return}
  if(intent.type==="travel"){
    append(p,`${actor.name} leaves for ${intent.target}.`,loc)
    actor.location=intent.target
    append(p,`${actor.name} arrives at ${intent.target}.`,actor.location)
    return
  }
  if(intent.type==="heal"){
    const index=actor.inventory.findIndex(i=>/^(healing potion|health potion)$/i.test(i))
    if(index<0)return
    const gain=Math.min(actor.maxHealth-actor.health,boundNumber(fields.healthRecovery,15,0,1000000))
    if(gain<=0){append(p,`${actor.name} is already at full health; no potion used.`,loc);return}
    actor.inventory.splice(index,1);actor.health+=gain;append(p,`${actor.name} uses a healing potion (+${gain} HP).`,loc);return
  }
  const target=p.players.find(c=>c.id===intent.target)
  if(!target||target.location!==loc){append(p,`${actor.name}'s attack cannot reach the target.`,loc);return}
  if(!systems.health){append(p,`${actor.name} attacks ${target.name}${target.guard?", who guards":" "}. No numerical health is tracked.`+npcReaction(p,loc),loc);return}
  const base=boundNumber(fields.combatDamage,10,1,1000000)
  const damage=Math.min(target.health,target.guard?Math.round(base*(100-boundNumber(fields.guardPercent,50,0,100))/100):base)
  target.health=Math.max(0,target.health-damage)
  append(p,`${actor.name} attacks ${target.name}${target.guard?", who guards":""}. ${target.name} loses ${damage} HP.${target.health===0?" They are incapacitated.":""}`+npcReaction(p,loc),loc)
}
export function submitIntent(previous,actorId,intent) {
  // No arbitrary stat changes, identity changes, player-controlled target reactions or remote attacks.
  if(!allowedActor(previous,actorId))throw Error("This character cannot act right now.")
  const actor=previous.players.find(c=>c.id===actorId);validate(previous,actor,intent)
  const p=structuredClone(previous)
  if(p.config.fields.multiplayerMode==="hybrid"&&intent.type==="attack")p.combat=true
  const mode=partyMode(p)
  const accepted={type:intent.type,target:String(intent.target||""),text:String(intent.text||"").slice(0,1000)}
  if(mode==="simultaneous"){
    p.pending[actorId]=accepted
    const eligible=active(p)
    if(eligible.every(c=>Object.hasOwn(p.pending,c.id))){
      // Guard first, travel next, then remaining actions. All submitted actors get their action.
      p.players.forEach(c=>{c.guard=false})
      for(const type of ["guard","travel","heal","attack","observe","speak"])for(const c of eligible){if(p.pending[c.id]?.type===type)apply(p,c,p.pending[c.id])}
      p.pending={};p.players.forEach(c=>{c.guard=false});p.round++
    }
  }else{
    const c=p.players.find(v=>v.id===actorId);c.guard=false;apply(p,c,accepted)
    if(mode==="turn"){
      const oldIndex=p.players.findIndex(v=>v.id===actorId)
      const next=p.players.slice(oldIndex+1).find(v=>active(p).some(a=>a.id===v.id))||active(p)[0]
      if(next){p.turnIndex=active(p).findIndex(v=>v.id===next.id);if(p.players.findIndex(v=>v.id===next.id)<=oldIndex)p.round++}
    } else p.round++
  }
  return p
}
export function leaveCombat(p){if(p.config.fields.multiplayerMode!=="hybrid"||Object.keys(p.pending).length)throw Error("Resolve pending round actions first.");return {...p,combat:false}}
