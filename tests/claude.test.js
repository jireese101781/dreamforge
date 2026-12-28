import test from "node:test"
import assert from "node:assert/strict"
import { createClaudeClient, DEFAULT_CLAUDE_MODEL } from "../server/claude.js"
import { createNarratorProvider, createApp } from "../server/server.js"
import { STORY_API_PROTOCOL } from "../src/game/storyLimits.js"
import { initialWorldState } from "../src/game/worldConfig.js"

const story={title:"Moon Gate",worldConfig:{systems:{}}}
const input={mode:"pro",story,character:{name:"Hero"},action:"Look around.",state:initialWorldState(story)}
const response={narration:"The gate opens.",memory:"The gate is open.",events:[]}
const proResponse={...response,narration:"The gate opens. ".repeat(220)}
const apiResponse=(output,reason="end_turn")=>new Response(JSON.stringify({stop_reason:reason,content:[{type:"thinking",thinking:"not narration"},{type:"text",text:JSON.stringify(output)}]}),{status:200})
const request={model:DEFAULT_CLAUDE_MODEL,max_output_tokens:1000,instructions:"Test instructions",input:"Test context",text:{format:{schema:{type:"object",additionalProperties:false,required:[],properties:{}}}}}

test("Claude adapter uses documented Messages API shape and excludes thinking from output",async()=>{
  const client=createClaudeClient("test-placeholder",{fetchImpl:async(url,options)=>{
    assert.equal(url,"https://api.anthropic.com/v1/messages")
    assert.equal(options.method,"POST")
    assert.equal(options.headers["x-api-key"],"test-placeholder")
    assert.equal(options.headers["anthropic-version"],"2026-10-21")
    assert.equal(options.redirect,"error")
    const body=JSON.parse(options.body)
    assert.equal(body.model,DEFAULT_CLAUDE_MODEL)
    assert.equal(body.system,request.instructions)
    assert.deepEqual(body.messages,[{role:"user",content:request.input}])
    assert.deepEqual(body.output_config,{format:{type:"json_schema",schema:request.text.format.schema}})
    assert.ok(body.max_tokens>request.max_output_tokens)
    return apiResponse({ok:true})
  }})
  const result=await client.responses.create(request)
  assert.deepEqual(result,{status:"completed",output_text:'{"ok":true}'})
})

test("Claude refusals and truncated outputs cannot be marked completed",async()=>{
  for(const reason of ["max_tokens","refusal","stop_sequence"]){
    const client=createClaudeClient("test-placeholder",{fetchImpl:async()=>apiResponse({ok:true},reason)})
    assert.equal((await client.responses.create(request)).status,"incomplete")
  }
  const client=createClaudeClient("test-placeholder",{fetchImpl:async()=>new Response("sensitive upstream response",{status:401})})
  await assert.rejects(client.responses.create(request),error=>error.status===401&&!error.message.includes("sensitive"))
})

test("Claude runs the same referee and narration validation pipeline",async()=>{
  const requests=[]
  const ruling={canon:"A gate stands nearby.",resolution:"The player observes the gate.",beats:[{source:"Look around.",kind:"action",verdict:"allowed",resolution:"The gate is visible."}]}
  const output={blocks:[{kind:"action",speaker:"",text:("The gate stands beyond the trees. ".repeat(110)).trim()}],coverage:[{beat:1,blocks:[1]}],memory:"Hero has seen the gate.",events:[]}
  const client=createClaudeClient("test-placeholder",{fetchImpl:async(_url,options)=>{
    requests.push(JSON.parse(options.body))
    return apiResponse(requests.length===1?ruling:output)
  }})
  const result=await createNarratorProvider(client,DEFAULT_CLAUDE_MODEL)(input)
  assert.equal(requests.length,2)
  assert.equal(JSON.parse(requests[1].messages[0].content).refereeRuling.beats[0].id,1)
  assert.match(result.narration,/gate stands/)
  assert.equal(result.memory,output.memory)
  assert.equal(result.coverage,undefined)
})

test("HTTP routes turns and suggestions to selected provider only, with no silent fallback",async()=>{
  const calls=[]
  const server=createApp({
    provider:async()=>{calls.push("openai");return {...response,narration:"The gate opens. ".repeat(70).trim()}},
    claudeProvider:async()=>{calls.push("claude");return proResponse},
    suggest:async()=>{calls.push("openai suggestions");return ["One","Two","Three"]},
    claudeSuggest:async()=>{calls.push("claude suggestions");return ["A","B","C"]}
  }).listen(0,"127.0.0.1")
  await new Promise(resolve=>server.once("listening",resolve))
  const base="http://127.0.0.1:"+server.address().port
  const post=async(path,body)=>fetch(base+path,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)})
  try{
    const health=await (await fetch(base+"/api/health")).json()
    assert.ok(health.modes.every(mode=>mode.configured))
    assert.deepEqual(calls,[])
    const turn=await post("/api/story/turn",{...input,mode:"pro"})
    assert.equal(turn.status,200)
    const data=await turn.json()
    assert.equal(data.engine,"claude")
    assert.equal(data.protocol,STORY_API_PROTOCOL)
    assert.equal(data.coinCost,10)
    assert.equal(data.memory,response.memory)
    assert.equal((await post("/api/story/turn",{...input,mode:"basic"})).status,200)
    const combatTurn=await post("/api/story/turn",{...input,mode:"combat"})
    assert.equal(combatTurn.status,200)
    const combatData=await combatTurn.json()
    assert.equal(combatData.engine,"claude")
    assert.equal(combatData.coinCost,3)
    const suggestions=await (await post("/api/story/suggestions",{...input,mode:"combat"})).json()
    assert.equal(suggestions.engine,"claude")
    assert.equal(suggestions.mode,"combat")
    assert.deepEqual(suggestions.options,["A","B","C"])
    const invalid=await post("/api/story/turn",{...input,mode:"__proto__"})
    assert.equal(invalid.status,400)
    assert.deepEqual(calls,["claude","openai","claude","claude suggestions"])
  }finally{server.close()}
})

test("a missing Claude key returns 503 even when OpenAI is configured",async()=>{
  let called=false
  const server=createApp({provider:async()=>{called=true;return response}}).listen(0,"127.0.0.1")
  await new Promise(resolve=>server.once("listening",resolve))
  try{
    const result=await fetch("http://127.0.0.1:"+server.address().port+"/api/story/turn",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({...input,mode:"pro"})})
    assert.equal(result.status,503)
    assert.match((await result.json()).error,/ANTHROPIC_API_KEY/)
    assert.equal(called,false)
  }finally{server.close()}
})


test("Stop cancels the Claude request signal, not just the UI",async()=>{
  const controller=new AbortController()
  const client=createClaudeClient("test-placeholder",{fetchImpl:async(_url,{signal})=>new Promise((resolve,reject)=>{
    signal.addEventListener("abort",()=>reject(signal.reason),{once:true})
    controller.abort()
  })})
  await assert.rejects(client.responses.create(request,{signal:controller.signal}),{name:"AbortError"})
})

test("aborting during the referee stage prevents a second paid provider call",async()=>{
  const controller=new AbortController()
  let calls=0
  const client={responses:{create:async(_body,{signal})=>{
    assert.strictEqual(signal,controller.signal)
    calls++
    controller.abort()
    return {status:"completed",output_text:"{}"}
  }}}
  await assert.rejects(createNarratorProvider(client)(input,{signal:controller.signal}),{name:"AbortError"})
  assert.equal(calls,1)
})

test("disconnecting from a story turn propagates cancellation to the provider",async()=>{
  const controller=new AbortController()
  let entered,aborted
  const providerStarted=new Promise(resolve=>{entered=resolve})
  const providerStopped=new Promise(resolve=>{aborted=resolve})
  const app=createApp({claudeProvider:async(_input,{signal})=>{
    entered()
    await new Promise(resolve=>signal.addEventListener("abort",()=>{aborted();resolve()},{once:true}))
    return proResponse
  }})
  const server=app.listen(0,"127.0.0.1")
  await new Promise(resolve=>server.once("listening",resolve))
  try{
    const sent=fetch("http://127.0.0.1:"+server.address().port+"/api/story/turn",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(input),signal:controller.signal})
    const failed=assert.rejects(sent,{name:"AbortError"})
    await providerStarted
    controller.abort()
    await failed
    let timeout
    try{await Promise.race([providerStopped,new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error("Provider did not receive cancellation")),1500)})])}
    finally{clearTimeout(timeout)}
  }finally{server.closeAllConnections();server.close()}
})
