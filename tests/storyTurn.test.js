import test from "node:test"
import assert from "node:assert/strict"
import {applyStoryTurn,readTurnState} from "../src/game/storyTurn.js"
import {createApp} from "../server/server.js"
import {initialWorldState} from "../src/game/worldConfig.js"

const story={title:"Ashfall",prologue:"The gate opens.",worldConfig:{
  systems:{health:true,combat:true,mana:true,stats:true,progression:true,inventory:true,relationships:true,simulation:true,quests:true,endings:true},
  fields:{healthMax:80,healthStart:60,combatDamage:12,healthRecovery:10,manaMax:40,manaStart:20,levelMax:3},
  lists:{stats:[{name:"Gold",start:10,min:0,max:100},{name:"Lantern",type:"Toggle",start:0}],items:[{name:"Potion",quantity:2},{name:"Shield",quantity:0}],relationships:[{name:"Trust",start:0}],locations:[{name:"Gate"}],quests:[{name:"First quest"}],endings:[{name:"Victory"}]}
}}
const event=(type,target,amount)=>({type,target,amount,reason:"Test action"})
const proposal=(...events)=>({narration:"The guard steps forward. ".repeat(45).trim(),memory:"The guard knows the player.",events})

test("valid turn changes all enabled systems and leaves original unchanged",()=>{
 const original=initialWorldState(story)
 const {state,receipts,memory}=applyStoryTurn(story,original,proposal(event("health","",-12),event("mana","",-5),event("stat","Gold",20),event("toggle","Lantern",1),event("relationship","Trust",5),event("item_remove","Potion",1),event("item_add","Shield",1),event("xp","",110),event("location","Gate",0),event("time","",30),event("quest","First quest",0)))
 assert.equal(state.health,48);assert.equal(original.health,60);assert.equal(state.stats.Mana,15);assert.equal(state.stats.Gold,30);assert.equal(state.stats.Lantern,"On");assert.equal(state.stats["Relationship: Trust"],5);assert.deepEqual(state.inventory,["Potion","Shield"]);assert.equal(state.stats.Level,2);assert.equal(state.stats.XP,10);assert.equal(state.location,"Gate");assert.equal(state.minutes,30);assert.deepEqual(state.completedQuests,["First quest"]);assert.equal(state.turn,1);assert.equal(receipts.length,11);assert.match(memory,/guard/)
})
test("rejects disabled systems, insufficient items, excess damage, duplicate events",()=>{
 const original=initialWorldState(story)
 const romance={...story,worldConfig:{...story.worldConfig,systems:{relationships:true}}}
 for(const [world,events] of [[romance,[event("health","",-1)]],[story,[event("item_remove","Potion",3)]],[story,[event("health","",-13)]],[story,[event("health","",-10),event("health","",-10)]],[story,[event("stat","__proto__",1)]]]){
  assert.throws(()=>applyStoryTurn(world,original,proposal(...events)))
 }
 assert.equal(original.health,60);assert.deepEqual(original.inventory,["Potion","Potion"])
})
test("clamps stats, heals, and level; respects ending and permadeath",()=>{
 const result=applyStoryTurn(story,{...initialWorldState(story),health:79},proposal(event("health","",10),event("stat","Gold",100),event("xp","",1000),event("ending","Victory",0)))
 assert.equal(result.state.health,80);assert.equal(result.state.stats.Gold,100);assert.equal(result.state.stats.Level,3);assert.throws(()=>applyStoryTurn(story,result.state,proposal()))
 const death={...story,worldConfig:{...story.worldConfig,fields:{...story.worldConfig.fields,deathRule:"permadeath"}}}
 assert.throws(()=>applyStoryTurn(death,{...initialWorldState(death),health:0},proposal()))
 assert.equal(readTurnState(story,{health:42,turn:8}).turn,8)
})
test("HTTP mock provider receives no cover/avatar and returns validated state",async()=>{
 let received
 const server=createApp({provider:async data=>{received=data;return proposal(event("health","",-5))}}).listen(0,"127.0.0.1")
 await new Promise(resolve=>server.once("listening",resolve))
 try {
  const base="http://127.0.0.1:"+server.address().port
  const body={story:{...story,cover:"base64-test",media:[{data:"secret image"}]},character:{name:"Hero",avatar:"private image"},action:"Fight",state:initialWorldState(story),messages:[],memory:"Old memory"}
  const call=(body,headers={})=>fetch(base+"/api/story/turn",{method:"POST",headers:{"content-type":"application/json",...headers},body:JSON.stringify(body)})
  const response=await call(body);assert.equal(response.status,200);assert.equal((await response.json()).state.health,55);assert.equal(received.story.cover,undefined);assert.equal(received.character.avatar,undefined);assert.equal(received.memory,"Old memory")
  assert.equal((await call({...body,action:""})).status,400)
  assert.equal((await call(body,{origin:"https://evil.example"})).status,403)
 } finally {server.close()}
})
test("HTTP invalid proposal fails; unconfigured server reports clear error",async()=>{
 for(const [provider,expected] of [[async()=>proposal(event("health","",-999)),422],[undefined,503]]){
  const server=createApp({provider}).listen(0,"127.0.0.1")
  await new Promise(resolve=>server.once("listening",resolve))
  try {
    const response=await fetch("http://127.0.0.1:"+server.address().port+"/api/story/turn",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({story,character:{name:"Hero"},action:"Fight",state:initialWorldState(story)})})
    assert.equal(response.status,expected)
    assert.ok((await response.json()).error)
  } finally {server.close()}
 }
})

test("open-ended inventory permits narratively acquired new items",()=>{assert.ok(applyStoryTurn(story,initialWorldState(story),proposal(event("item_add","Newly discovered key",1))).state.inventory.includes("Newly discovered key"))})
