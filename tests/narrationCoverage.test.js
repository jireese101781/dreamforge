import test from "node:test"
import assert from "node:assert/strict"
import { createNarratorProvider, createApp } from "../server/server.js"
import { initialWorldState } from "../src/game/worldConfig.js"
import { MIN_NARRATION_CHARS, NARRATION_TIERS, getNarrationTier, turnCoinCost, canAffordTurn } from "../src/game/storyLimits.js"

const story={title:"Ember Academy",worldConfig:{systems:{}}}
const input={story,character:{name:"Ari"},action:"*I raise my hands and attempt a forbidden flame technique.* Where is the teacher? *I step back.*",continuing:false,state:initialWorldState(story)}
const ruling={canon:"Ari cannot manifest flames yet. A teacher is not present.",resolution:"The physical attempt and retreat are possible; no fire appears.",beats:[
  {source:"I raise my hands",kind:"action",verdict:"allowed",resolution:"Hands are raised."},
  {source:"attempt a forbidden flame technique",kind:"action",verdict:"blocked",resolution:"No fire manifests."},
  {source:"Where is the teacher?",kind:"speech",verdict:"speech",resolution:"An observer responds."},
  {source:"I step back",kind:"action",verdict:"allowed",resolution:"Ari retreats."}
]}
const output={blocks:[
  {kind:"action",speaker:"",text:"Your hands rise, but the attempted technique produces no flame. The observer watches the empty space."},
  {kind:"dialogue",speaker:"Ren",text:"The teacher is in the courtyard."},
  {kind:"action",speaker:"",text:"You step back, leaving space between you and Ren."}
],coverage:[{beat:1,blocks:[1]},{beat:2,blocks:[1]},{beat:3,blocks:[2]},{beat:4,blocks:[3]}],memory:"Ren witnessed the failed attempt.",events:[]}

// Synthetic text only exercises character-count boundaries; real prose quality is a live-model concern.
const longOutput={...output,blocks:[{...output.blocks[0],text:output.blocks[0].text+" "+("The courtyard remains quiet as the observer watches. ".repeat(45)).trim()},...output.blocks.slice(1)]}

function mock(rulingResult=ruling,narrationResult=longOutput,expansionResult=narrationResult){
  const requests=[]
  const client={responses:{create:async args=>{
    requests.push(args)
    return {status:"completed",output_text:JSON.stringify(requests.length===1?rulingResult:requests.length===2?narrationResult:expansionResult)}
  }}}
  return {provider:createNarratorProvider(client,"test-model"),requests}
}

test("referee and narrator receive ordered action, failed technique, speech and retreat beats",async()=>{
  const {provider,requests}=mock()
  const result=await provider(input)
  assert.equal(requests.length,2)
  assert.equal(requests[1].max_output_tokens,8500)
  assert.match(requests[1].instructions,/Mandatory minimum 2000 visible/)
  assert.match(requests[1].instructions,/maximum 10000 rendered/)
  assert.equal(JSON.parse(requests[0].input).action,input.action)
  const passed=JSON.parse(requests[1].input).refereeRuling
  assert.deepEqual(passed.beats.map(x=>x.id),[1,2,3,4])
  assert.equal(passed.beats[1].verdict,"blocked")
  assert.match(requests[1].instructions,/Nothing meaningful/)
  assert.match(requests[1].instructions,/relative size/)
  assert.match(requests[1].instructions,/explicitly submitted movement/)
  assert.match(result.narration,/no flame/)
  assert.match(result.narration,/\*\*Ren:\*\* "The teacher is in the courtyard."/)
  assert.match(result.narration,/You step back/)
  assert.equal(result.coverage,undefined)
  assert.deepEqual(result.events,[])
})

test("rejects omitted, duplicate, invalid and fabricated coverage without a third API request",async()=>{
  for(const coverage of [output.coverage.slice(0,-1),[...output.coverage,{beat:1,blocks:[1]}],output.coverage.map(x=>x.beat===4?{beat:4,blocks:[9]}:x)]){
    const {provider,requests}=mock(ruling,{...output,coverage})
    await assert.rejects(provider(input),{code:"NARRATION_COVERAGE"})
    assert.equal(requests.length,2)
  }
  const {provider,requests}=mock({...ruling,beats:[{...ruling.beats[0],source:"I jump off the roof"}]})
  await assert.rejects(provider(input),/not grounded/)
  assert.equal(requests.length,1)
})

test("player dialogue cannot be used as the sole coverage of a speech beat",async()=>{
  const {provider}=mock(ruling,{...output,blocks:output.blocks.map((b,i)=>i===1?{kind:"dialogue",speaker:"Ari",text:"I changed my mind."}:b)})
  await assert.rejects(provider(input),{code:"NARRATION_COVERAGE"})
})

test("continuation requires no new player beats and returns normal narration",async()=>{
  const continuation={...input,continuing:true,action:"Continue the story."}
  const {provider}=mock({canon:"Ren is nearby.",resolution:"Ren speaks.",beats:[]},{...output,blocks:[longOutput.blocks[0],output.blocks[1]],coverage:[]})
  assert.match((await provider(continuation)).narration,/Ren/)
  await assert.rejects(mock().provider(continuation),/unexpected referee beats/)
})

test("HTTP returns a clear retry message for omitted beats without returning state changes",async()=>{
  const {provider}=mock(ruling,{...output,coverage:[]})
  const server=createApp({provider}).listen(0,"127.0.0.1")
  await new Promise(resolve=>server.once("listening",resolve))
  try {
    const response=await fetch("http://127.0.0.1:"+server.address().port+"/api/story/turn",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(input)})
    assert.equal(response.status,502)
    const body=await response.json()
    assert.match(body.error,/missed part of your action/)
    assert.equal(body.state,undefined)
  } finally {server.close()}
})

test("short draft expands once without changing the first turn's memory or events",async()=>{
  const draft={...output,events:[{type:"location",target:"Courtyard",amount:0,reason:"Observed surroundings"}]}
  const {provider,requests}=mock(ruling,draft,{...longOutput,events:[],memory:"Do not use this expansion memory"})
  const result=await provider(input)
  assert.equal(requests.length,3)
  assert.equal(requests[2].text.format.name,"dreamforge_expansion")
  assert.deepEqual(requests[2].text.format.schema.required,["blocks","coverage"])
  assert.equal(JSON.parse(requests[2].input).shortDraft.includes("no flame"),true)
  assert.deepEqual(result.events,draft.events)
  assert.equal(result.memory,draft.memory)
  assert.ok(result.narration.length>=MIN_NARRATION_CHARS)
  assert.equal(result.coverage,undefined)
})

test("speaker labels, discarded player lines and repeated whitespace do not satisfy the minimum",async()=>{
  const padded={...output,blocks:[...output.blocks.slice(0,2),{...output.blocks[2],text:"You step back."+ " ".repeat(4000)+" The observer stands still."},{kind:"dialogue",speaker:"Ari",text:"X".repeat(3000)},{kind:"dialogue",speaker:"N".repeat(3000),text:"Hello."}]}
  const {provider,requests}=mock(ruling,padded,output)
  await assert.rejects(provider(input),{code:"NARRATION_TOO_SHORT"})
  assert.equal(requests.length,3)
})

test("exact 2000-character narration passes without additional request",async()=>{
  const boundary={...output,blocks:[{kind:"action",speaker:"",text:"x".repeat(MIN_NARRATION_CHARS)}],coverage:ruling.beats.map((_,index)=>({beat:index+1,blocks:[1]}))}
  const {provider,requests}=mock(ruling,boundary)
  await provider(input)
  assert.equal(requests.length,2)
})

test("HTTP rejects a still-short expansion without returning state or advancing the turn",async()=>{
  const {provider,requests}=mock(ruling,output,output)
  const server=createApp({provider}).listen(0,"127.0.0.1")
  await new Promise(resolve=>server.once("listening",resolve))
  try {
    const response=await fetch("http://127.0.0.1:"+server.address().port+"/api/story/turn",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(input)})
    assert.equal(response.status,502)
    const body=await response.json()
    assert.match(body.error,/2,000-character minimum/)
    assert.equal(body.state,undefined)
    assert.equal(requests.length,3)
  } finally {server.close()}
})

const withLength=length=>({...output,blocks:[{kind:"action",speaker:"",text:"x".repeat(length)}],coverage:ruling.beats.map((_,index)=>({beat:index+1,blocks:[1]}))})

test("all three tiers expose the configured character windows and local coin prices",()=>{
  assert.deepEqual(Object.values(NARRATION_TIERS).map(t=>[t.coins,t.min,t.max]),[[1,2000,10000],[5,10000,15000],[10,15000,20000]])
  assert.equal(getNarrationTier().id,"basic")
  assert.throws(()=>getNarrationTier("constructor"),/Invalid/)
  for(const tier of Object.values(NARRATION_TIERS)){
    assert.equal(turnCoinCost("ai",tier.id),tier.coins)
    assert.equal(canAffordTurn(tier.coins-1,"ai",tier.id),false)
    assert.equal(canAffordTurn(tier.coins,"ai",tier.id),true)
    assert.equal(turnCoinCost("local",tier.id),1)
  }
})

test("server enforces each selected range including the 20k Epic ceiling",async()=>{
  for(const tier of Object.values(NARRATION_TIERS)){
    const selected={...input,narrationTier:tier.id}
    const {provider,requests}=mock(ruling,withLength(tier.min))
    const result=await provider(selected)
    assert.equal(requests.length,2)
    assert.equal(result.narration.length,tier.min+2)
    assert.match(requests[1].instructions,new RegExp("Mandatory minimum "+tier.min))
    assert.match(requests[1].instructions,new RegExp("maximum "+tier.max))
    assert.equal(requests[1].max_output_tokens,tier.outputTokens)
    const short=mock(ruling,withLength(tier.min-1),withLength(tier.min))
    await short.provider(selected)
    assert.equal(short.requests.length,3)
    const tooLong=mock(ruling,withLength(tier.max),withLength(tier.max))
    await assert.rejects(tooLong.provider(selected),{code:"NARRATION_TOO_LONG"})
    assert.equal(tooLong.requests.length,3)
    const fixed=mock(ruling,withLength(tier.max),withLength(tier.max-2))
    assert.equal((await fixed.provider(selected)).narration.length,tier.max)
  }
})

test("HTTP passes tier selection and returns the matching coin cost, rejecting unknown tiers",async()=>{
  let called=0,received
  const server=createApp({provider:async data=>{called++;received=data;return {narration:"x".repeat(getNarrationTier(data.narrationTier).min),memory:"",events:[]}}}).listen(0,"127.0.0.1")
  await new Promise(resolve=>server.once("listening",resolve))
  try {
    const call=narrationTier=>fetch("http://127.0.0.1:"+server.address().port+"/api/story/turn",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({...input,narrationTier})})
    for(const tier of Object.values(NARRATION_TIERS)){
      const response=await call(tier.id)
      assert.equal(response.status,200)
      const body=await response.json()
      assert.equal(received.narrationTier,tier.id)
      assert.equal(body.narrationTier,tier.id)
      assert.equal(body.coinCost,tier.coins)
    }
    const invalid=await call("free_epic")
    assert.equal(invalid.status,400)
    assert.equal(called,3)
  }finally{server.close()}
})
