import test from "node:test"
import assert from "node:assert/strict"
import { MAX_NARRATION_CHARS, AI_REQUEST_TIMEOUT_MS, AI_TURN_TIMEOUT_MS, prepareRecentHistory } from "../src/game/storyLimits.js"
import { applyStoryTurn } from "../src/game/storyTurn.js"
import { initialWorldState } from "../src/game/worldConfig.js"
import { createApp } from "../server/server.js"

const story={title:"Long-form test",worldConfig:{systems:{}}}

test("long narration can be saved without silently truncating text",()=>{
  const state=initialWorldState(story)
  const narration="A".repeat(MAX_NARRATION_CHARS-10)+" THE END"
  const result=applyStoryTurn(story,state,{narration,memory:"",events:[]})
  assert.equal(result.narration,narration)
  assert.throws(()=>applyStoryTurn(story,state,{narration:"A".repeat(MAX_NARRATION_CHARS+1),memory:"",events:[]}))
  assert.equal(state.turn,0)
})

test("recent history preserves complete latest scene and both ends of older long scenes",()=>{
  const older="Opening of old scene. "+"a".repeat(13000)+" Old scene's final choice."
  const latest="Opening of latest scene. "+"b".repeat(17000)+" Latest scene's final choice."
  const messages=[{type:"ai",text:older,beforeState:{private:"snapshot"}},{type:"player",text:"Look around."},{type:"ai",text:latest}]
  const history=prepareRecentHistory(messages)
  assert.equal(history[0].text.length,6000)
  assert.ok(history[0].text.startsWith("Opening of old scene."))
  assert.ok(history[0].text.endsWith("Old scene's final choice."))
  assert.equal(history[2].text,latest)
  assert.equal(history[0].beforeState,undefined)
  assert.equal(messages[0].text,older)
  assert.deepEqual(prepareRecentHistory(history),history)
  assert.ok(AI_TURN_TIMEOUT_MS>3*AI_REQUEST_TIMEOUT_MS)
})

test("HTTP narrator gets complete latest long passage and retains older decision point",async()=>{
  let context
  const server=createApp({provider:async input=>{context=input;return {narration:"The scene continues. ".repeat(55).trim(),memory:"",events:[]}}}).listen(0,"127.0.0.1")
  await new Promise(resolve=>server.once("listening",resolve))
  try{
    const latest="Start "+"L".repeat(18000)+" Latest ending."
    const older="Start "+"O".repeat(16000)+" Older ending."
    const response=await fetch("http://127.0.0.1:"+server.address().port+"/api/story/turn",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({story,character:{name:"Hero"},action:"Continue.",state:initialWorldState(story),messages:[{type:"ai",text:older},{type:"player",text:"Hello."},{type:"ai",text:latest}]})})
    assert.equal(response.status,200)
    assert.equal(context.messages[2].text,latest)
    assert.ok(context.messages[0].text.endsWith("Older ending."))
  }finally{server.close()}
})
