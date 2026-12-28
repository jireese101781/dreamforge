import test from "node:test"
import assert from "node:assert/strict"
import React from "react"
import {renderToStaticMarkup} from "react-dom/server"
import {createServer} from "vite"
import {createApp} from "../server/server.js"
import {CREATOR_SYSTEMS,PRESETS,readWorldConfig,initialWorldState} from "../src/game/worldConfig.js"
import {applyStoryTurn} from "../src/game/storyTurn.js"
import {storyForAI,sceneMetadata,sceneArt,endingArt,COMMAND_HUB,commandError,resolveSlash,normalizeSlash,saveMyCommands,readMyCommands,mayPlayStory} from "../src/game/creatorTools.js"
const image="data:image/jpeg;base64,YXJ0"
const story={title:"Scene world",id:"world",genre:"RPG",cover:image,prologue:"Intro",openingScene:"First dialogue",audience:"Everyone",media:[{id:"johnny",name:"Portrait",data:image,scene:"Johnny speaks",hint:"Meet Johnny"},{id:2,name:"Map",data:image,trigger:"Map presented",hint:"Find map"}],endingMedia:[{id:"victory",data:image}],worldConfig:{systems:{media:true,endings:true,commands:true,health:true,stats:true},fields:{prompt:"World"},lists:{endings:[{id:"victory",name:"Victory",condition:"Boss defeated",scene:"Victory scene",hint:"Win the battle"}],commands:[COMMAND_HUB[0],{name:"Explore",command:"/explore",details:"Look around without assuming success."}]}}}
const proposal=(...events)=>({narration:"A voice echoes in the hall. ".repeat(40).trim(),memory:"",events})
const event=(type,target,amount=0)=>({type,target,amount,reason:"test"})
test("creator hides retired systems but doesn't erase old world configuration",()=>{
 assert.ok(!CREATOR_SYSTEMS.some(([id])=>["simulation","worldEvents"].includes(id)))
 for(const list of Object.values(PRESETS))assert.ok(!list.includes("simulation")&&!list.includes("worldEvents"))
 assert.equal(readWorldConfig({worldConfig:{systems:{simulation:true,worldEvents:true}}}).systems.simulation,true)
})
test("scene metadata contains no files; valid scene IDs repeat, unknown or disabled art is ignored",()=>{
 const wire=storyForAI(story)
 assert.equal(wire.media,undefined);assert.equal(wire.endingMedia,undefined);assert.equal(wire.cover,undefined)
 assert.doesNotMatch(JSON.stringify(wire),/data:image/)
 assert.deepEqual(sceneMetadata(wire).map(x=>[x.id,x.scene]),[["johnny","Johnny speaks"],["2","Map presented"]])
 const result=applyStoryTurn(wire,initialWorldState(story),proposal(event("scene_image","johnny"),event("scene_image","johnny"),event("scene_image","2"),event("scene_image","unknown")))
 assert.deepEqual(result.sceneImages,["johnny","2"])
 assert.equal(result.state.turn,1)
 assert.equal(sceneArt(story,result.sceneImages).length,2)
 assert.deepEqual(applyStoryTurn(wire,result.state,proposal(event("scene_image","johnny"))).sceneImages,["johnny"])
 assert.deepEqual(applyStoryTurn({...wire,worldConfig:{...wire.worldConfig,systems:{media:false}}},initialWorldState(story),proposal(event("scene_image","johnny"))).sceneImages,[])
 const end=applyStoryTurn(wire,result.state,proposal(event("ending","Victory")))
 assert.equal(endingArt(story,end.state.ending).data,image)
 assert.equal(endingArt(story,"Unknown"),null)
})
test("slash command library persists/imports and distinguishes free panels from custom AI commands",()=>{
 let data;const storage={getItem:()=>data,setItem:(_,v)=>{data=v}}
 const entries=story.worldConfig.lists.commands
 assert.deepEqual(saveMyCommands(entries,storage).map(x=>x.command),["/stats","/explore"])
 assert.equal(readMyCommands(storage)[1].details,"Look around without assuming success.")
 assert.match(commandError([entries[0],entries[0]]),/Duplicate/)
 assert.match(commandError([{name:"Test",command:"invalid",details:"Test"}]),/needs/)
 assert.equal(normalizeSlash({name:"/legacy",description:"Old detail",ai:"Old rules"}).command,"/legacy")
 const config=readWorldConfig(story)
 assert.equal(resolveSlash("/STATS",config).panel,"stats")
 assert.equal(resolveSlash("/explore more",config).details,entries[1].details)
 assert.match(resolveSlash("/unknown",config).error,/Unknown/)
 assert.match(resolveSlash("/stats",readWorldConfig({worldConfig:{systems:{commands:false}}})).error,/disabled/)
})
test("server receives sanitized scene descriptions, returns IDs, and never calls AI for an adult-locked world or panel command",async()=>{
 let received,calls=0
 const server=createApp({provider:async input=>{received=input;calls++;return proposal(event("scene_image","johnny"))}}).listen(0,"127.0.0.1")
 await new Promise(resolve=>server.once("listening",resolve))
 const url="http://127.0.0.1:"+server.address().port+"/api/story/turn"
 const send=(story,action)=>fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({story:storyForAI(story),character:{name:"Hero"},action})})
 try{
   const response=await send(story,"/explore");assert.equal(response.status,200)
   assert.equal(received.slashCommand.command,"/explore")
   assert.equal(received.story.mediaTriggers[0].scene,"Johnny speaks")
   assert.doesNotMatch(JSON.stringify(received),/data:image/)
   assert.deepEqual((await response.json()).sceneImages,["johnny"])
   assert.equal((await send(story,"/stats")).status,400)
   assert.equal((await send({...story,audience:"18+"},"Explore")).status,403)
   assert.equal(calls,1)
   assert.equal(mayPlayStory({...story,audience:"18+"}),false)
   assert.equal(mayPlayStory({...story,audience:"18+"},{ageVerified:true,isAdult:false,matureContent:true}),false)
   assert.equal(mayPlayStory({...story,audience:"18+"},{ageVerified:true,isAdult:true,matureContent:true}),true)
 }finally{server.close()}
})
test("creator media, commands and endings render controls; audience and unlock art are visible",async()=>{
 const vite=await createServer({server:{middlewareMode:true,watch:null,hmr:false},appType:"custom"})
 try{
  const {default:Creator}=await vite.ssrLoadModule("/src/components/CreatorStudio.jsx")
  const {MatureContentSettings,MySlashCommands}=await vite.ssrLoadModule("/src/components/CreatorExtras.jsx")
  const {TurnArtwork,StoryGame}=await vite.ssrLoadModule("/src/components/Adventure.jsx")
  const render=(C,p)=>renderToStaticMarkup(React.createElement(C,p))
  const tab=initialTab=>render(Creator,{editingStory:story,initialTab,onSave(){},onBack(){}})
  const main=tab("profile")
  assert.deepEqual([...main.matchAll(/id="studio-tab-([^"]+)"/g)].map(match=>match[1]),["profile","settings","world","intro","media","commands","endings","publish"])
  assert.match(main,/aria-expanded="false" aria-controls="studio-advanced-tabs"/)
  const advanced=tab("stats")
  assert.match(advanced,/aria-expanded="true" aria-controls="studio-advanced-tabs"/)
  assert.deepEqual([...advanced.matchAll(/id="studio-tab-([^"]+)"/g)].map(match=>match[1]),["profile","settings","world","intro","media","commands","endings","publish","stats","skills","combat","conditions","inventory","equipment","economy","memory","quests","multiplayer"])
  assert.match(advanced,/Back to main tabs/)
  assert.match(tab("multiplayer"),/Continue to publish/)
  const media=tab("media");assert.match(media,/Upload single/);assert.match(media,/Upload bundle/);assert.match(media,/Rename scene image/)
  assert.doesNotMatch(media,/id="studio-tab-(simulation|worldEvents|advanced|testing)"/)
  const commands=tab("commands");assert.match(commands,/Import from hub/);assert.match(commands,/Import my slash commands/);assert.match(commands,/Slash command details/)
  const endings=tab("endings");assert.match(endings,/Ending hint/);assert.match(endings,/Ending scene/);assert.match(endings,/Replace ending image/)
  const publish=tab("publish");assert.match(publish,/Audience rating/);assert.match(publish,/Everyone/);assert.match(publish,/18\+/)
  assert.match(render(MatureContentSettings,{}),/disabled/)
  assert.match(render(MySlashCommands,{}),/Save my slash commands/)
  assert.equal(render(TurnArtwork,{story,message:{sceneImages:[]}}),"")
  const art=render(TurnArtwork,{story,message:{sceneImages:["johnny"],endingName:"Victory"}})
  assert.match(art,/Meet Johnny/);assert.match(art,/Win the battle/);assert.doesNotMatch(art,/Find map/)
  const game=render(StoryGame,{story,character:{id:"player",name:"Ari"},coins:50,messages:[{id:1,type:"ai",text:"Opening"},{id:2,type:"player",text:"Talk to Johnny",sceneImages:["johnny"]},{id:3,type:"ai",text:"FINAL_NARRATION",sceneImages:["johnny"],endingName:"Victory"}],onSend(){},onExit(){}})
  const narration=game.slice(game.lastIndexOf('class="story-message ai-message"'))
  assert.ok(narration.indexOf("Narrator")<narration.indexOf("df-turn-artwork"))
  assert.ok(narration.indexOf("df-turn-artwork")<narration.indexOf("FINAL_NARRATION"))
  assert.ok(narration.indexOf("Win the battle")<narration.indexOf("FINAL_NARRATION"))
  assert.equal((game.match(/class="df-turn-artwork"/g)||[]).length,1)

 }finally{await vite.close()}
})
