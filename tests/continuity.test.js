import test from "node:test"
import assert from "node:assert/strict"
import {CONTINUITY_LIMITS,collectContinuity,selectContinuity,normalizeContinuity,readContinuityContext} from "../src/game/continuity.js"
import {buildMemoryContext,recallAdventure} from "../src/game/recall.js"
import {createNarratorProvider,createApp} from "../server/server.js"
import {STORY_MODES} from "../src/game/storyLimits.js"

const record=(kind,subject,topic,value,status="established",evidence="The locket gleams.")=>({kind,subject,topic,value,status,evidence})
const oath=record("promise","Nirel","return obsidian locket","Nirel promised to return the obsidian locket on Solstice.","pending")
const secret=record("npc_knowledge","Nirel","lockword","Nirel alone learned the secret lockword.")
const other=record("npc_knowledge","Ren","lockword","Ren does not know the lockword.")
const goal=record("npc_goal","Nirel","ambition","Nirel wants to leave the royal guard.")
const injury=record("consequence","Nirel","broken arm","Nirel's broken arm persists until treated.","pending")
const messages=[{type:"ai",text:"The locket gleams.",continuity:[oath,secret,other,goal,injury]},...Array.from({length:4200},(_,i)=>({type:i%2?"ai":"player",text:"A quiet ordinary day passes."}))]
test("thousands of messages later, old commitments, private NPC knowledge and goals are retrieved independently",()=>{
 const ctx=buildMemoryContext({messages,notes:"Do not forget the locket."},"Ask Nirel and Ren about the obsidian locket","Palace")
 assert.ok(ctx.continuity.some(x=>x.kind==="promise"&&x.message===1&&x.status==="pending"))
 assert.ok(ctx.continuity.some(x=>x.subject==="Nirel"&&x.kind==="npc_knowledge"&&x.value.includes("alone")))
 assert.ok(ctx.continuity.some(x=>x.subject==="Ren"&&x.kind==="npc_knowledge"&&x.value.includes("does not know")))
 assert.ok(ctx.continuity.some(x=>x.kind==="npc_goal"&&x.value.includes("royal guard")))
 assert.ok(ctx.continuity.some(x=>x.kind==="consequence"&&x.value.includes("broken arm")))
 assert.ok(ctx.continuity.length<=CONTINUITY_LIMITS.context)
 const finished={...oath,subject:"NIREL",topic:"Return obsidian locket",status:"resolved",value:"Nirel returned the locket.",evidence:"Nirel returned the locket."}
 const next=[...messages,{type:"ai",text:finished.evidence,continuity:[finished]}]
 assert.equal(collectContinuity(next).filter(x=>x.kind==="promise").length,1)
 assert.equal(selectContinuity(next,"Nirel's locket").find(x=>x.kind==="promise").status,"resolved")
 assert.equal(selectContinuity(messages,"Nirel's locket").find(x=>x.kind==="promise").status,"pending","rewind discards later resolution")
 assert.equal(collectContinuity([...messages,{type:"ai",edited:true,continuity:[finished]}]).find(x=>x.kind==="promise").status,"pending")
 assert.equal(collectContinuity([{type:"player",continuity:[oath]}]).length,0)
})
test("retrieval retains the immediate narrator outcome of an old submitted attempt",()=>{
 const transcript=[{type:"player",text:"I attempt the forbidden Quorvax rite."},{type:"ai",text:"Nothing happens; the spell fails and the guard confiscates the charm."},...Array.from({length:4100},()=>({type:"ai",text:"The afternoon is quiet."}))]
 const result=recallAdventure(transcript,"What happened to the Quorvax rite?")
 assert.ok(result.some(x=>x.message===1&&x.speaker==="player"))
 assert.ok(result.some(x=>x.message===2&&x.speaker==="narrator"&&x.text.includes("spell fails")))
 assert.ok(result.length<=8)
})
test("continuity limits, evidence grounding and independent entities",()=>{
 assert.deepEqual(normalizeContinuity([oath,{...oath,topic:"fake",evidence:"not in story"}],{evidenceText:"The locket gleams."}),[oath])
 const distinct=Array.from({length:100},(_,i)=>record("npc_knowledge","NPC "+i,"knowledge","x".repeat(1000)))
 const accepted=normalizeContinuity(distinct)
 assert.equal(accepted.length,8);assert.equal(accepted[0].value.length,420)
 assert.equal(readContinuityContext(distinct).length,36)
 const history=distinct.map((x,i)=>({type:"ai",text:"fact "+i,continuity:[x]}))
 assert.equal(collectContinuity(history).length,100)
 assert.equal(selectContinuity(history,"NPC 42").length,36)
 assert.ok(selectContinuity(history,"NPC 42").some(x=>x.subject==="NPC 42"))
})

const story={title:"Lantern Kingdom",worldConfig:{systems:{memory:false}}}
const input={story,character:{name:"Ari"},action:"I ask about the locket.",mode:"combat",continuity:[{...oath,message:1}]}
const ruling={canon:"The promise stands.",resolution:"Nirel answers.",beats:[{source:"I ask about the locket.",kind:"speech",verdict:"speech",resolution:"Nirel responds."}]}
const draft={blocks:[{kind:"dialogue",speaker:"Nirel",text:"I remember the promise. The locket gleams."}],coverage:[{beat:1,blocks:[1]}],memory:"Nirel remembers.",events:[],continuity:[oath,{...secret,evidence:"not present"}]}
function providerFor(responses,requests=[]){
 return createNarratorProvider({responses:{create:async req=>{requests.push(req);return {status:"completed",output_text:JSON.stringify(responses.shift())}}}},"mock")
}
test("real provider path passes selected continuity to both calls and returns only evidence-backed changes",async()=>{
 const requests=[]
 const result=await providerFor([ruling,draft],requests)(input)
 assert.deepEqual(result.continuity,[oath])
 assert.equal(requests.length,2)
 for(const req of requests){assert.deepEqual(JSON.parse(req.input).continuity,input.continuity);assert.match(req.instructions,/PERSISTENT CONTINUITY LEDGER/);assert.match(req.instructions,/never automatically transfers/)}
 assert.ok(requests[1].text.format.schema.required.includes("continuity"))
})
test("all HTTP modes carry continuity independently of optional RPG memory and save normalized changes",async()=>{
 const seen=[]
 const provider=async req=>{seen.push(req);return {narration:"x".repeat(STORY_MODES[req.mode].min),memory:"",events:[],continuity:[oath]}}
 const server=createApp({provider,claudeProvider:provider,suggest:async req=>{seen.push(req);return ["Ask.","Wait.","Leave."]},claudeSuggest:async req=>{seen.push(req);return ["Ask.","Wait.","Leave."]}}).listen(0,"127.0.0.1")
 await new Promise(resolve=>server.once("listening",resolve))
 try{
  const call=(path,mode)=>fetch("http://127.0.0.1:"+server.address().port+path,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({...input,mode})})
  for(const mode of ["basic","combat","pro"]){
   const turn=await call("/api/story/turn",mode);assert.equal(turn.status,200);assert.deepEqual((await turn.json()).continuity,[oath])
   assert.equal((await call("/api/story/suggestions",mode)).status,200)
  }
  assert.equal(seen.length,6)
  for(const req of seen){assert.equal(req.continuity[0].message,1);assert.equal(req.story.worldConfig.systems.memory,false)}
 }finally{server.close()}
})
test("player speech aliases, prose-injected dialogue and unauthorized voluntary continuations are blocked",async()=>{
 for(const alias of ["Ari","You","Player","Ari (player)"]){
  await assert.rejects(providerFor([ruling,{...draft,blocks:[{kind:"dialogue",speaker:alias,text:"I agree."}]}])(input),{code:"NARRATION_COVERAGE"})
 }
 await assert.rejects(providerFor([ruling,{...draft,blocks:[{kind:"action",speaker:"",text:'You say, "I agree."'}]}])(input),{code:"PLAYER_AGENCY"})
 await assert.rejects(providerFor([ruling,{...draft,blocks:[{kind:"action",speaker:"Ari",text:"You sign the contract."}]}])(input),{code:"PLAYER_AGENCY"})
 const continuation={...input,continuing:true,action:"Continue the story."},noBeats={canon:"Nirel is here.",resolution:"Nirel waits.",beats:[]}
 await assert.rejects(providerFor([noBeats,{...draft,coverage:[],blocks:[{kind:"action",speaker:"Ari",text:"You walk away."}]}])(continuation),{code:"PLAYER_AGENCY"})
 await assert.rejects(providerFor([noBeats,{...draft,coverage:[],blocks:[{kind:"action",speaker:"",text:"You decide to accept the offer."}]}])(continuation),{code:"PLAYER_AGENCY"})
 const safe=await providerFor([noBeats,{...draft,coverage:[],blocks:[{kind:"action",speaker:"Nirel",text:"Nirel waits for an answer."}]}])(continuation)
 assert.match(safe.narration,/Nirel waits/)
})
