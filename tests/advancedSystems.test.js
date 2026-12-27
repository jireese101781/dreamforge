import test from "node:test"
import assert from "node:assert/strict"
import {initialWorldState,readWorldConfig} from "../src/game/worldConfig.js"
import {applyStoryTurn,readTurnState} from "../src/game/storyTurn.js"
import {recallAdventure} from "../src/game/recall.js"

const story={title:"New RPG",worldConfig:{systems:{memory:true,npcs:true,skills:true,mana:true,progression:true,equipment:true,inventory:true,economy:true,conditions:true,worldEvents:true,quests:true},fields:{manaStart:20},lists:{
 npcs:[{name:"Ari"},{name:"Bex"}],skills:[{name:"Spark",level:1,mana:5,cooldown:2,unlocked:"Yes"},{name:"Storm",level:9}],classes:[{name:"Mage",level:1}],ranks:[{name:"S",level:30}],items:[{name:"Shield",type:"Equipment",slot:"Offhand",durability:10,quantity:1,price:30,sellPrice:15,currency:"Gold"},{name:"Potion",type:"Consumable",quantity:0,price:10,sellPrice:5,currency:"Gold"}],currencies:[{name:"Gold",start:40,max:100}],conditions:[{name:"Poison",duration:2}],worldEvents:[{name:"Festival"}],quests:[{name:"Explore"}]
}}}
const E=(type,target="",amount=0,reason="Test")=>({type,target,amount,reason})
const apply=(state,...events)=>applyStoryTurn(story,state,{narration:"Test.",memory:"Summary",events})
test("legacy migration does not enable optional modules or erase existing health",()=>{
 const legacy={title:"Legacy"}
 assert.equal(readWorldConfig(legacy).systems.memory,false)
 assert.equal(readTurnState(legacy,{health:20,turn:40}).health,20)
 assert.throws(()=>applyStoryTurn(legacy,initialWorldState(legacy),{narration:"Test",memory:"",events:[E("journal")]}))
})
test("public journal and per-NPC memories persist separately",()=>{
 let initial=initialWorldState(story)
 const result=apply(initial,E("journal","",0,"Player visited town"),E("npc_memory","Ari",0,"Witnessed a conversation"),E("npc_encounter","Ari"))
 assert.deepEqual(result.state.advanced.npcMemory.Ari,["Witnessed a conversation"])
 assert.equal(result.state.advanced.npcMemory.Bex,undefined)
 assert.equal(result.state.advanced.journal[0].text,"Player visited town")
 assert.ok(result.state.discovered.includes("Ari"));assert.equal(result.receipts.length,0)
 assert.deepEqual(initial.advanced.journal,[])
 assert.throws(()=>apply(result.state,E("npc_memory","Fake",0,"Test")))
 const dynamic=apply(result.state,E("npc_encounter","New merchant"),E("npc_memory","New merchant",0,"Saw the player"),E("npc_activity","New merchant",0,"Returning to the shop"))
 assert.equal(dynamic.state.advanced.npcActivity["New merchant"],"Returning to the shop")
 assert.equal(dynamic.state.advanced.npcMemory["New merchant"][0],"Saw the player")
})
test("skills cost mana and enforce level requirements and cooldown",()=>{
 const initial=initialWorldState(story)
 let p=apply(initial,E("skill_use","Spark"),E("class_select","Mage"))
 assert.equal(p.state.stats.Mana,15);assert.equal(p.state.advanced.className,"Mage")
 assert.throws(()=>apply(p.state,E("skill_use","Spark")))
 assert.throws(()=>apply(p.state,E("skill_unlock","Storm")))
 assert.throws(()=>apply(p.state,E("rank_select","S")))
 p=apply(apply(p.state).state)
 assert.equal(apply(p.state,E("skill_use","Spark")).state.stats.Mana,10)
})
test("equipment requires ownership, breaks and unequips",()=>{
 let s=apply(initialWorldState(story),E("equip","Shield")).state
 assert.equal(s.advanced.equipment.Offhand,"Shield")
 assert.ok(!apply(s,E("durability","Shield",-10)).state.advanced.equipment.Offhand)
 assert.throws(()=>apply(s,E("equip","Potion")))
 assert.ok(!apply(s,E("item_remove","Shield",1)).state.advanced.equipment.Offhand)
})
test("trade is atomic with price, balance, owned quantity and inventory",()=>{
 let s=initialWorldState(story)
 const next=apply(s,E("buy","Potion",2)).state
 assert.equal(next.advanced.currencies.Gold,20)
 assert.equal(next.inventory.filter(x=>x==="Potion").length,2)
 assert.throws(()=>apply(s,E("buy","Potion",5)))
 assert.equal(s.advanced.currencies.Gold,40)
 assert.throws(()=>apply(s,E("sell","Potion",1)))
 assert.equal(apply(next,E("sell","Potion",1)).state.advanced.currencies.Gold,25)
})
test("conditions expire; quest and visible world events persist",()=>{
 let s=apply(initialWorldState(story),E("condition_add","Poison"),E("quest_start","Explore"),E("world_event","Festival",0,"The gates opened"),E("weather","Rain")).state
 assert.equal(s.advanced.conditions.Poison,3);assert.equal(s.advanced.weather,"Rain")
 assert.deepEqual(s.advanced.activeQuests,["Explore"])
 s=apply(s,E("quest","Explore")).state;assert.deepEqual(s.advanced.activeQuests,[])
 assert.equal(apply(s).state.advanced.conditions.Poison,undefined)
 assert.equal(s.advanced.worldEvents[0].name,"Festival")
})
test("older relevant transcript is retrieved, capped and excludes recent turns",()=>{
 const msgs=Array.from({length:200},(_,i)=>({type:"ai",text:i===12?"Ari promised a red amulet at the bridge.":i===199?"Ari returns.":"A quiet day."}))
 const recall=recallAdventure(msgs,"Ask Ari about the red amulet")
 assert.ok(recall.some(x=>x.message===13));assert.ok(!recall.some(x=>x.message===200));assert.ok(recall.length<=6)
})

test("successful defense applies creator mitigation once, not a generic extra health event",()=>{
 const w={...story,worldConfig:{...story.worldConfig,systems:{...story.worldConfig.systems,health:true,combat:true},fields:{healthStart:80,combatDamage:20,guardPercent:50,dodgePercent:75}}}
 const before=initialWorldState(w)
 const run=(...events)=>applyStoryTurn(w,before,{narration:"Test",memory:"",events})
 assert.equal(run(E("defend","Guard"),E("health","",-20)).state.health,70)
 assert.equal(run(E("defend","Dodge"),E("health","",-20)).state.health,75)
 assert.throws(()=>run(E("defend","Unknown"),E("health","",-20)))
})
