import test from "node:test"
import assert from "node:assert/strict"
import { createNarratorProvider, createApp } from "../server/server.js"
import { initialWorldState } from "../src/game/worldConfig.js"
import { STORY_MODES, getStoryMode, turnCoinCost, canAffordTurn } from "../src/game/storyLimits.js"

const story={title:"Ember Academy",worldConfig:{systems:{}}}
const input={mode:"pro",story,character:{name:"Ari"},action:"*I raise my hands and attempt a forbidden flame technique.* Where is the teacher? *I step back.*",continuing:false,state:initialWorldState(story)}
const ruling={pace:"extended",canon:"Ari cannot manifest flames yet. A teacher is not present.",resolution:"The physical attempt and retreat are possible; no fire appears.",beats:[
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
  assert.match(requests[1].instructions,/No minimum beyond nonempty narration/)
  assert.match(requests[1].instructions,/Default to second-person narration/)
  assert.match(requests[1].instructions,/not a scripted essay/)
  assert.match(requests[1].instructions,/No mandatory alternation of dialogue and action/)
  assert.match(requests[0].instructions,/not input word count, selected model or star cost/)
  assert.equal(JSON.parse(requests[1].input).refereeRuling.pace,"extended")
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

test("short draft needs no expansion and preserves its memory and events",async()=>{
  const draft={...output,events:[{type:"location",target:"Courtyard",amount:0,reason:"Observed surroundings"}]}
  const {provider,requests}=mock(ruling,draft)
  const result=await provider(input)
  assert.equal(requests.length,2)
  assert.ok(result.narration.length<500)
  assert.deepEqual(result.events,draft.events)
  assert.equal(result.memory,draft.memory)
  assert.equal(result.coverage,undefined)
})

const socialInput={...input,action:"...weird how?"}
const socialRuling={pace:"brief",canon:"Aria wants advance notice of guests.",resolution:"Aria explains briefly.",beats:[{source:"...weird how?",kind:"speech",verdict:"speech",resolution:"Aria explains what she means."}]}
const socialOutput={blocks:[{kind:"dialogue",speaker:"Aria",text:"Just text me before you bring someone over. That's all."}],coverage:[{beat:1,blocks:[1]}],memory:"Aria wants notice before guests visit.",events:[]}
const verboseSocial={...socialOutput,blocks:[{...socialOutput.blocks[0],text:socialOutput.blocks[0].text+" "+("Please remember to let me know in advance. ".repeat(40)).trim()}]}

test("a simple question receives a natural short reply in every mode without extra calls",async()=>{
  for(const mode of Object.values(STORY_MODES)){
    const {provider,requests}=mock(socialRuling,socialOutput)
    const result=await provider({...socialInput,mode:mode.id})
    assert.equal(requests.length,2)
    assert.equal(result.narration,`**Aria:** "Just text me before you bring someone over. That's all."`)
    assert.match(requests[1].instructions,/BINDING TURN PACE: BRIEF/)
    assert.match(requests[1].instructions,/650 rendered characters/)
    assert.deepEqual(requests[0].text.format.schema.properties.pace.enum,["brief","standard","extended"])
  }
})

test("overlong brief reply is condensed once without changing original memory or events",async()=>{
  const draft={...verboseSocial,events:[{type:"location",target:"Apartment",amount:0,reason:"Current location"}]}
  const {provider,requests}=mock(socialRuling,draft,{...socialOutput,memory:"Ignore replacement memory",events:[]})
  const result=await provider(socialInput)
  assert.equal(requests.length,3)
  assert.equal(requests[2].text.format.name,"dreamforge_expansion")
  assert.deepEqual(requests[2].text.format.schema.required,["blocks","coverage"])
  assert.match(requests[2].instructions,/Condense the same turn to at most 650 rendered characters/)
  assert.match(JSON.parse(requests[2].input).shortDraft,/Please remember/)
  assert.deepEqual(result.events,draft.events)
  assert.equal(result.memory,draft.memory)
  assert.ok(result.narration.length<100)
})

test("rendered brief cap includes labels and whitespace but excludes discarded player dialogue",async()=>{
  const padded={...socialOutput,blocks:[{...socialOutput.blocks[0],text:"Just text me."+" ".repeat(700)+"That's all."},{kind:"dialogue",speaker:"Ari",text:"X".repeat(3000)}]}
  const {provider,requests}=mock(socialRuling,padded,socialOutput)
  assert.ok((await provider(socialInput)).narration.length<100)
  assert.equal(requests.length,3)
  const discarded=mock(socialRuling,{...socialOutput,blocks:[...socialOutput.blocks,{kind:"dialogue",speaker:"Ari",text:"X".repeat(3000)}]})
  assert.ok((await discarded.provider(socialInput)).narration.length<100)
  assert.equal(discarded.requests.length,2)
})

test("HTTP rejects a still-overlong brief correction without returning state or advancing the turn",async()=>{
  const {provider,requests}=mock(socialRuling,verboseSocial)
  const server=createApp({claudeProvider:provider}).listen(0,"127.0.0.1")
  await new Promise(resolve=>server.once("listening",resolve))
  try {
    const response=await fetch("http://127.0.0.1:"+server.address().port+"/api/story/turn",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(socialInput)})
    assert.equal(response.status,502)
    const body=await response.json()
    assert.match(body.error,/keep this brief interaction concise/)
    assert.equal(body.state,undefined)
    assert.equal(requests.length,3)
  } finally {server.close()}
})

test("a brief label cannot force a complex multi-beat action into the short cap",async()=>{
  const {provider,requests}=mock({...ruling,pace:"brief"},longOutput)
  const result=await provider(input)
  assert.equal(requests.length,2)
  assert.equal(JSON.parse(requests[1].input).refereeRuling.pace,"standard")
  assert.ok(result.narration.length>5000)
})

test("a short input can still trigger an extended consequential scene",async()=>{
  const {provider,requests}=mock({...socialRuling,pace:"extended"},verboseSocial)
  const result=await provider(socialInput)
  assert.ok(result.narration.length>650)
  assert.equal(requests.length,2)
  assert.match(requests[1].instructions,/BINDING TURN PACE: EXTENDED/)
})

const withLength=length=>({...output,blocks:[{kind:"action",speaker:"",text:"x".repeat(length)}],coverage:ruling.beats.map((_,index)=>({beat:index+1,blocks:[1]}))})

test("three modes expose their provider, range and star price",()=>{
  assert.deepEqual(Object.values(STORY_MODES).map(m=>[m.engine,m.coins,m.min,m.max]),[["openai",1,1,1500],["claude",3,1,6000],["claude",10,1,10000]])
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
    assert.match(requests[1].instructions,/No minimum beyond nonempty narration/)
    assert.match(requests[1].instructions,new RegExp("maximum "+mode.max))
    assert.equal(requests[1].max_output_tokens,mode.outputTokens)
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
  assert.match(requests[1].instructions,/BASIC: Keep all meaningful beats/)
  assert.ok(result.narration.length<=1500)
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
  const server=createApp({provider:async()=>({narration:"x".repeat(1501),memory:"",events:[]}),claudeProvider:async()=>({narration:"   ",memory:"",events:[]})}).listen(0,"127.0.0.1")
  await new Promise(resolve=>server.once("listening",resolve))
  try {
    for(const mode of ["basic","pro"]){
      const r=await fetch("http://127.0.0.1:"+server.address().port+"/api/story/turn",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({...input,mode})})
      assert.equal(r.status,502)
      const body=await r.json()
      assert.equal(body.state,undefined)
      assert.match(body.error,mode==="basic"?/1,500-character limit/:/empty reply/)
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
    assert.doesNotMatch(requests[1].instructions,/Aim for approximately null|PRO REALISM:|BASIC: Keep all meaningful beats/)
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

test("Basic accepts a genuinely short reply at the HTTP boundary",async()=>{
  const server=createApp({provider:async()=>({narration:"**Ren:** \"Hello.\"",memory:"",events:[]})}).listen(0,"127.0.0.1")
  await new Promise(resolve=>server.once("listening",resolve))
  try {
    const response=await fetch("http://127.0.0.1:"+server.address().port+"/api/story/turn",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({...input,mode:"basic"})})
    assert.equal(response.status,200)
    const body=await response.json()
    assert.match(body.narration,/Hello/)
    assert.equal(body.coinCost,1)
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
