import test from "node:test"
import assert from "node:assert/strict"
import { createNarratorProvider, createApp } from "../server/server.js"
import { initialWorldState } from "../src/game/worldConfig.js"
import { STORY_MODES, getStoryMode, turnCoinCost, canAffordTurn } from "../src/game/storyLimits.js"

const story={title:"Ember Academy",worldConfig:{systems:{}}}
const input={mode:"pro",story,character:{name:"Ari"},action:"*I raise my hands and attempt a forbidden flame technique.* Where is the teacher? *I step back.*",continuing:false,state:initialWorldState(story)}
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
const longOutput={...output,blocks:[{...output.blocks[0],text:output.blocks[0].text+" "+("The courtyard remains quiet as the observer watches. ".repeat(110)).trim()},...output.blocks.slice(1)]}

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
  assert.match(requests[1].instructions,/Mandatory minimum 5000 visible/)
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
  const server=createApp({claudeProvider:provider}).listen(0,"127.0.0.1")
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
  assert.ok(result.narration.length>=STORY_MODES.pro.min)
  assert.equal(result.coverage,undefined)
})

test("speaker labels, discarded player lines and repeated whitespace do not satisfy the minimum",async()=>{
  const padded={...output,blocks:[...output.blocks.slice(0,2),{...output.blocks[2],text:"You step back."+ " ".repeat(4000)+" The observer stands still."},{kind:"dialogue",speaker:"Ari",text:"X".repeat(3000)},{kind:"dialogue",speaker:"N".repeat(3000),text:"Hello."}]}
  const {provider,requests}=mock(ruling,padded,output)
  await assert.rejects(provider(input),{code:"NARRATION_TOO_SHORT"})
  assert.equal(requests.length,3)
})

test("exact 5000-character narration passes without additional request",async()=>{
  const boundary={...output,blocks:[{kind:"action",speaker:"",text:"x".repeat(STORY_MODES.pro.min)}],coverage:ruling.beats.map((_,index)=>({beat:index+1,blocks:[1]}))}
  const {provider,requests}=mock(ruling,boundary)
  await provider(input)
  assert.equal(requests.length,2)
})

test("HTTP rejects a still-short expansion without returning state or advancing the turn",async()=>{
  const {provider,requests}=mock(ruling,output,output)
  const server=createApp({claudeProvider:provider}).listen(0,"127.0.0.1")
  await new Promise(resolve=>server.once("listening",resolve))
  try {
    const response=await fetch("http://127.0.0.1:"+server.address().port+"/api/story/turn",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(input)})
    assert.equal(response.status,502)
    const body=await response.json()
    assert.match(body.error,/5,000-character minimum/)
    assert.equal(body.state,undefined)
    assert.equal(requests.length,3)
  } finally {server.close()}
})

const withLength=length=>({...output,blocks:[{kind:"action",speaker:"",text:"x".repeat(length)}],coverage:ruling.beats.map((_,index)=>({beat:index+1,blocks:[1]}))})

test("three modes expose their provider, range and star price",()=>{
  assert.deepEqual(Object.values(STORY_MODES).map(m=>[m.engine,m.coins,m.min,m.max]),[["openai",1,1000,1500],["claude",3,1,6000],["claude",10,5000,10000]])
  assert.equal(getStoryMode().id,"basic")
  for(const retired of ["constructor","local","extended","epic","openai","claude"])assert.throws(()=>getStoryMode(retired),/Invalid/)
  for(const mode of Object.values(STORY_MODES)){
    assert.equal(turnCoinCost(mode.id),mode.coins)
    assert.equal(canAffordTurn(mode.coins-1,mode.id),false)
    assert.equal(canAffordTurn(mode.coins,mode.id),true)
  }
})

test("server enforces all three character ranges and corrects out-of-range drafts",async()=>{
  for(const mode of Object.values(STORY_MODES)){
    const selected={...input,mode:mode.id}
    const {provider,requests}=mock(ruling,withLength(mode.min))
    const result=await provider(selected)
    assert.equal(requests.length,2)
    assert.equal(result.narration.length,mode.min+2)
    assert.match(requests[1].instructions,new RegExp("Mandatory minimum "+mode.min))
    assert.match(requests[1].instructions,new RegExp("maximum "+mode.max))
    assert.equal(requests[1].max_output_tokens,mode.outputTokens)
    if(mode.min>1){
      const short=mock(ruling,withLength(mode.min-1),withLength(mode.min))
      await short.provider(selected)
      assert.equal(short.requests.length,3)
    }
    const tooLong=mock(ruling,withLength(mode.max),withLength(mode.max))
    await assert.rejects(tooLong.provider(selected),{code:"NARRATION_TOO_LONG"})
    assert.equal(tooLong.requests.length,3)
    const fixed=mock(ruling,withLength(mode.max),withLength(mode.max-2))
    assert.equal((await fixed.provider(selected)).narration.length,mode.max)
    assert.equal(fixed.requests.length,3)
    const boundary=mock(ruling,withLength(mode.max-2))
    assert.equal((await boundary.provider(selected)).narration.length,mode.max)
    assert.equal(boundary.requests.length,2)
  }
})

test("Basic retains all covered beats while limiting the visible response",async()=>{
  const basicOutput={...output,blocks:[{...output.blocks[0],text:output.blocks[0].text+" "+"The observer keeps watching the courtyard. ".repeat(25).trim()},...output.blocks.slice(1)]}
  const {provider,requests}=mock(ruling,basicOutput)
  const result=await provider({...input,mode:"basic"})
  assert.equal(requests.length,2)
  assert.match(requests[1].instructions,/STRICT BASIC CAP/)
  assert.ok(result.narration.length>=1000&&result.narration.length<=1500)
  assert.match(result.narration,/no flame/)
  assert.match(result.narration,/teacher is in the courtyard/)
  assert.match(result.narration,/step back/)
})

test("HTTP binds modes to provider and star cost and rejects retired/overridden options",async()=>{
  const calls=[]
  let received
  const makeProvider=id=>async data=>{calls.push(id);received=data;return {narration:"x".repeat(getStoryMode(data.mode).min),memory:"",events:[]}}
  const server=createApp({provider:makeProvider("openai"),claudeProvider:makeProvider("claude")}).listen(0,"127.0.0.1")
  await new Promise(resolve=>server.once("listening",resolve))
  try {
    const call=options=>fetch("http://127.0.0.1:"+server.address().port+"/api/story/turn",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({...input,...options})})
    for(const mode of Object.values(STORY_MODES)){
      const response=await call({mode:mode.id})
      assert.equal(response.status,200)
      const body=await response.json()
      assert.equal(received.mode,mode.id)
      assert.equal(body.mode,mode.id)
      assert.equal(body.engine,mode.engine)
      assert.equal(body.coinCost,mode.coins)
    }
    for(const options of [{mode:"local"},{mode:"extended"},{mode:"epic"},{mode:"pro",engine:"openai"},{mode:"basic",narrationTier:"epic"}])assert.equal((await call(options)).status,400)
    assert.deepEqual(calls,["openai","claude","claude"])
  }finally{server.close()}
})

test("HTTP does not accept out-of-range provider replies even at the final boundary",async()=>{
  const server=createApp({provider:async()=>({narration:"x".repeat(1501),memory:"",events:[]}),claudeProvider:async()=>({narration:"too short",memory:"",events:[]})}).listen(0,"127.0.0.1")
  await new Promise(resolve=>server.once("listening",resolve))
  try {
    for(const mode of ["basic","pro"]){
      const r=await fetch("http://127.0.0.1:"+server.address().port+"/api/story/turn",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({...input,mode})})
      assert.equal(r.status,502)
      const body=await r.json()
      assert.equal(body.state,undefined)
      assert.match(body.error,mode==="basic"?/1,500-character limit/:/5,000-character minimum/)
    }
  }finally{server.close()}
})


test("Combat adapts length to the exchange, handles failed attacks and leaves the next response to the player",async()=>{
  for(const draft of [output,{...output,blocks:[{...output.blocks[0],text:output.blocks[0].text+" "+"The observer shifts position and prepares to respond. ".repeat(70).trim()},...output.blocks.slice(1)]}]){
    const {provider,requests}=mock(ruling,draft)
    const result=await provider({...input,mode:"combat"})
    assert.equal(requests.length,2,"Combat should not expand a valid short exchange to a fixed target")
    assert.match(requests[0].instructions,/COMBAT MODE/)
    assert.match(requests[0].instructions,/declared hit is not automatically a hit/)
    assert.match(requests[1].instructions,/COMBAT — DETAILED, ADAPTIVE EXCHANGES/)
    assert.match(requests[1].instructions,/credible counterattack/)
    assert.match(requests[1].instructions,/Do not automatically resolve the player's next dodge/)
    assert.match(requests[1].instructions,/Match the length to the actual action and complexity/)
    assert.match(requests[1].instructions,/does not enable disabled stats/)
    assert.doesNotMatch(requests[1].instructions,/Aim for approximately null|PRO REALISM:|STRICT BASIC CAP:/)
    assert.match(result.narration,/no flame/)
    assert.match(result.narration,/step back/)
    assert.equal(result.memory,draft.memory)
    assert.deepEqual(result.events,draft.events)
  }
  const correction=mock(ruling,withLength(6001),output)
  await correction.provider({...input,mode:"combat"})
  assert.match(correction.requests[2].instructions,/Keep the length proportional/)
  assert.doesNotMatch(correction.requests[2].instructions,/approximately null/)
})

test("Basic rejects a still-short reply, including at the HTTP boundary",async()=>{
  const {provider,requests}=mock(ruling,output,output)
  await assert.rejects(provider({...input,mode:"basic"}),{code:"NARRATION_TOO_SHORT"})
  assert.equal(requests.length,3)
  const server=createApp({provider:async()=>({narration:"x".repeat(999),memory:"",events:[]})}).listen(0,"127.0.0.1")
  await new Promise(resolve=>server.once("listening",resolve))
  try {
    const response=await fetch("http://127.0.0.1:"+server.address().port+"/api/story/turn",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({...input,mode:"basic"})})
    assert.equal(response.status,502)
    const body=await response.json()
    assert.match(body.error,/1,000-character minimum/)
    assert.equal(body.state,undefined)
  } finally {server.close()}
})


test("pinned memory reaches the actual referee and narrator prompt without additional model calls",async()=>{
  const {provider,requests}=mock()
  const pinned={notes:"Ren promised not to reveal Aria's name.",memory:"The original promise.",recall:[{message:4,offset:9000,speaker:"narrator",text:"Ren swore secrecy."}],memoryRecall:[{message:15,offset:0,text:"Earlier promise."}]}
  await provider({...input,...pinned})
  assert.equal(requests.length,2)
  for(const request of requests){
    const data=JSON.parse(request.input)
    for(const key of Object.keys(pinned))assert.deepEqual(data[key],pinned[key])
    assert.match(request.instructions,/player-authored pinned reminders/)
    assert.match(request.instructions,/not new player actions/)
    assert.match(request.instructions,/prefer current state/)
  }
})

// The response budget is for the entire scene, not a restriction on dialogue.
// Social encounters may interleave meaningful reactions, NPC routines and
// multiple spoken passages, even when the player's submission is short.
test("social scenes keep original mode lengths and support natural reaction-dialogue-reaction flow",async()=>{
  const socialInput={...input,action:"You're beautiful. May I ask your name?"}
  const socialRuling={canon:"Elin works at a market stall; this is the first meeting.",resolution:"Elin reacts with mild surprise, introduces herself and resumes her work; she asks a question without assuming a player response.",beats:[
    {source:"You're beautiful.",kind:"speech",verdict:"speech",resolution:"Elin reacts to the compliment."},
    {source:"May I ask your name?",kind:"speech",verdict:"speech",resolution:"Elin introduces herself."}
  ]}
  const reaction="Elin pauses halfway through wrapping a parcel, surprised by the unexpected compliment. A smile breaks through her distracted expression."
  const routine="She turns to the waiting customer long enough to finish tying the parcel and hands it across the counter. Then her attention returns to you."
  const response="Thank you. I wasn't expecting that today."
  const followup="I'm Elin. Are you looking for anything in particular?"
  for(const mode of Object.values(STORY_MODES)){
    const size=Math.max(mode.min,750)
    // Synthetic padding tests the transport budget, not prose quality.
    const socialOutput={blocks:[
      {kind:"action",speaker:"Elin",text:reaction},
      {kind:"dialogue",speaker:"Elin",text:response},
      {kind:"action",speaker:"Elin",text:routine+" "+"x".repeat(size)},
      {kind:"dialogue",speaker:"Elin",text:followup}
    ],coverage:[{beat:1,blocks:[1,2]},{beat:2,blocks:[3,4]}],memory:"Elin introduced herself at the market.",events:[]}
    const {provider,requests}=mock(socialRuling,socialOutput)
    const result=await provider({...socialInput,mode:mode.id})
    assert.equal(requests.length,2)
    assert.ok(result.narration.length>650&&result.narration.length<=mode.max)
    assert.match(result.narration,/pauses halfway through wrapping/)
    assert.match(result.narration,/\*\*Elin:\*\* "Thank you/)
    assert.match(result.narration,/waiting customer/)
    assert.match(result.narration,/\*\*Elin:\*\* "I'm Elin/)
    assert.match(requests[0].instructions,/social interactions, resolve how the actual NPC/)
    assert.match(requests[1].instructions,/REACTIVE, LIVING SCENES/)
    assert.match(requests[1].instructions,/NPC's immediate, character-specific reaction/)
    assert.match(requests[1].instructions,/Treat NPCs as people living their own lives/)
    assert.match(requests[1].instructions,/Do not artificially restrict the number or length of dialogue blocks/)
    assert.match(requests[1].instructions,/Never automatically assume attraction/)
    assert.match(requests[1].instructions,/second-person narration/)
    assert.doesNotMatch(requests[1].instructions,/BINDING TURN PACE|650 rendered characters/)
    assert.equal(requests[0].text.format.schema.properties.pace,undefined)
  }
})

test("length correction develops relevant behavior instead of unrelated filler or extra outcomes",async()=>{
  const {provider,requests}=mock(ruling,output,longOutput)
  await provider(input)
  assert.equal(requests.length,3)
  assert.match(requests[2].instructions,/connected NPC reactions, dialogue, observable behavior/)
  assert.match(requests[2].instructions,/removing irrelevant and repetitive description first/)
  assert.match(requests[2].instructions,/Preserve meaningful dialogue/)
  assert.match(requests[2].instructions,/do not invent new exchanges, facts or outcomes/)
})
