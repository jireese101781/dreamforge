import test from "node:test"
import assert from "node:assert/strict"
import { createApp } from "../server/server.js"
import { checkStoryServer } from "../src/game/storyApi.js"
import { STORY_API_PROTOCOL, STORY_MODES } from "../src/game/storyLimits.js"

const healthy={success:true,configured:true,protocol:STORY_API_PROTOCOL,modes:Object.values(STORY_MODES).map(mode=>({...mode,configured:mode.id==="basic"}))}
const fetchHealth=data=>async (path,options)=>{
  assert.equal(path,"/api/health")
  assert.equal(options.cache,"no-store")
  return {ok:true,json:async()=>data}
}

test("old server and mode price or provider mismatch are caught by the free health check",async()=>{
  for(const data of [
    {success:true,configured:true},
    {...healthy,protocol:"old"},
    {...healthy,modes:undefined},
    {...healthy,modes:healthy.modes.map(m=>m.id==="pro"?{...m,engine:"openai"}:m)},
    {...healthy,modes:healthy.modes.map(t=>t.id==="pro"?{...t,coins:1}:t)}
  ]){
    let paidRequests=0
    const attempt=async()=>{await checkStoryServer({mode:"pro",fetchImpl:fetchHealth(data)});paidRequests++}
    await assert.rejects(attempt,/Outdated AI server/)
    assert.equal(paidRequests,0)
  }
})

test("health check distinguishes an unreachable server from a missing API key",async()=>{
  await assert.rejects(checkStoryServer({fetchImpl:async()=>{throw new Error("offline")}}),/Cannot reach the AI server on port 3001/)
  await assert.rejects(checkStoryServer({fetchImpl:fetchHealth({...healthy,configured:false,modes:healthy.modes.map(m=>({...m,configured:false}))})}),/OPENAI_API_KEY/)
})

test("current server advertises matching protocol and all three story modes without calling the narrator",async()=>{
  let invocations=0
  const server=createApp({provider:async()=>{invocations++;throw new Error("Should not generate during health check")},claudeProvider:async()=>{invocations++;throw new Error("Should not generate during health check")}}).listen(0,"127.0.0.1")
  await new Promise(resolve=>server.once("listening",resolve))
  try {
    const base="http://127.0.0.1:"+server.address().port
    for(const mode of Object.keys(STORY_MODES)){
      const data=await checkStoryServer({mode,fetchImpl:(path,options)=>fetch(base+path,options)})
      assert.equal(data.protocol,STORY_API_PROTOCOL)
      assert.equal(data.modes.length,3)
    }
    assert.equal(invocations,0)
  }finally{server.close()}
})

test("health preflight requires the selected provider rather than any configured key",async()=>{
  await assert.rejects(checkStoryServer({mode:"pro",fetchImpl:fetchHealth(healthy)}),/ANTHROPIC_API_KEY/)
  await assert.rejects(checkStoryServer({mode:"combat",fetchImpl:fetchHealth(healthy)}),/ANTHROPIC_API_KEY/)
  const claudeOnly={...healthy,modes:healthy.modes.map(m=>({...m,configured:m.engine==="claude"}))}
  await checkStoryServer({mode:"pro",fetchImpl:fetchHealth(claudeOnly)})
  await checkStoryServer({mode:"combat",fetchImpl:fetchHealth(claudeOnly)})
  await assert.rejects(checkStoryServer({fetchImpl:fetchHealth(claudeOnly)}),/OPENAI_API_KEY/)
  await assert.rejects(checkStoryServer({mode:"unknown",fetchImpl:fetchHealth(healthy)}),/Invalid story mode/)
})
