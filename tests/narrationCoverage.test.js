import test from "node:test"
import assert from "node:assert/strict"
import { createNarratorProvider, createApp } from "../server/server.js"
import { initialWorldState } from "../src/game/worldConfig.js"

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

function mock(rulingResult=ruling,narrationResult=output){
  const requests=[]
  const client={responses:{create:async args=>{
    requests.push(args)
    return {status:"completed",output_text:JSON.stringify(requests.length===1?rulingResult:narrationResult)}
  }}}
  return {provider:createNarratorProvider(client,"test-model"),requests}
}

test("referee and narrator receive ordered action, failed technique, speech and retreat beats",async()=>{
  const {provider,requests}=mock()
  const result=await provider(input)
  assert.equal(requests.length,2)
  assert.equal(requests[1].max_output_tokens,8500)
  assert.match(requests[1].instructions,/1,000–1,500 words/)
  assert.match(requests[1].instructions,/1,500–2,200/)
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
  const {provider}=mock({canon:"Ren is nearby.",resolution:"Ren speaks.",beats:[]},{...output,blocks:[output.blocks[1]],coverage:[]})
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
