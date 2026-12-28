import test from "node:test"
import assert from "node:assert/strict"
import {parseInlineRoleplay,parseNarration,prepareNarrationReveal,revealNarration,startNarrationReveal,displayTranscript,finishTranscriptReveal,narrationPrefix,settleNarrationTurn,NARRATION_GLYPH_INTERVAL_MS} from "../src/game/narrationReveal.js"

const scene='*She smiles.*\n\n**Ren:** "Hello there!"\n\n*The rain slows.*'
const allText=blocks=>blocks.map(b=>b.runs.map(r=>r.text).join("")).join("\n\n")

test("accepted narration is revealed in order with stable paragraph and dialogue formatting",()=>{
  const prepared=prepareNarrationReveal(scene)
  assert.deepEqual(revealNarration(prepared,0),[])
  assert.deepEqual(revealNarration(prepared,1),[{kind:"action",runs:[{kind:"action",text:"S"}]}])
  const firstLength="She smiles.".length
  assert.equal(allText(revealNarration(prepared,firstLength)),"She smiles.")
  assert.deepEqual(revealNarration(prepared,firstLength+1).at(-1),{kind:"dialogue",runs:[{kind:"plain",text:"R"}]})
  for(let n=0;n<=prepared.total;n++){
    const visible=allText(revealNarration(prepared,n))
    assert.doesNotMatch(visible,/\*/)
    assert.ok(allText(parseNarration(scene)).startsWith(visible))
  }
  assert.deepEqual(revealNarration(prepared,prepared.total),parseNarration(scene))
  assert.deepEqual(revealNarration(prepared,Infinity),parseNarration(scene))
})

test("Unicode graphemes never split a visible emoji or combined accent",()=>{
  const prepared=prepareNarrationReveal("*e\u0301👩‍🚀雪*")
  assert.equal(prepared.total,3)
  assert.equal(allText(revealNarration(prepared,1)),"e\u0301")
  assert.equal(allText(revealNarration(prepared,2)),"e\u0301👩‍🚀")
  assert.equal(allText(revealNarration(prepared,3)),"e\u0301👩‍🚀雪")
})

test("legacy dialogue and inline formatting still parse without replaying markdown delimiters",()=>{
  assert.deepEqual(parseInlineRoleplay("I **really** *smile*."),[{kind:"plain",text:"I "},{kind:"strong",text:"really"},{kind:"plain",text:" "},{kind:"action",text:"smile"},{kind:"plain",text:"."}])
  assert.deepEqual(parseNarration('Ren: "Hi!"'),[{kind:"dialogue",runs:[{kind:"plain",text:'Ren: "Hi!"'}]}])
})

test("real timers reveal actual successive text prefixes rather than the full response",async()=>{
  const prepared=prepareNarrationReveal("*Hello!*")
  const observed=[]
  let completed=false
  await new Promise(resolve=>{
    startNarrationReveal(prepared.total,count=>observed.push(allText(revealNarration(prepared,count))),()=>{
      completed=true
      resolve()
    })
    assert.deepEqual(observed,[])
    assert.equal(completed,false)
  })
  assert.deepEqual(observed,["H","He","Hel","Hell","Hello","Hello!"])
  assert.equal(completed,true)
})

test("a delayed or throttled timer advances one glyph only, with no wall-clock catch-up",()=>{
  let next
  let complete=0
  const counts=[]
  const pending=startNarrationReveal(5,n=>counts.push(n),()=>complete++,{
    schedule(callback,delay){assert.equal(delay,NARRATION_GLYPH_INTERVAL_MS);next=callback;return callback},
    cancel(){next=null}
  })
  for(let n=1;n<=5;n++){
    const callback=next
    next=null
    // A real timer could be delivered after minutes in a suspended tab.
    // Even an enormous timestamp must not change what gets displayed.
    callback(60000000*n)
    assert.equal(counts.length,n)
    assert.equal(counts.at(-1),n)
    assert.equal(complete,n===5?1:0)
  }
  assert.equal(next,null)
  pending()
})

test("skip and unmount cancel pending animation callbacks, including late delivery",()=>{
  let next
  let completed=false
  const counts=[]
  const stop=startNarrationReveal(100,n=>counts.push(n),()=>{completed=true},{
    schedule(callback){next=callback;return callback},
    cancel(){next=null}
  })
  next()
  const late=next
  stop()
  late()
  assert.deepEqual(counts,[1])
  assert.equal(completed,false)
  assert.equal(next,null)
})

test("accepted sends and Continue enter the reader atomically with a fresh reveal marker",()=>{
  const opening={id:"old",type:"ai",text:"Opening"}
  const player={id:"player",type:"player",text:"Hello"}
  const narration={id:"new",type:"ai",text:"Welcome"}
  const continuation={id:"continued",type:"ai",text:"Ren smiles."}
  const sent=[opening,player,narration]
  const continued=[...sent,continuation]
  assert.deepEqual(displayTranscript(sent,true),{messages:sent,revealingMessageId:"new"})
  const current=displayTranscript(continued,true)
  assert.equal(current.revealingMessageId,"continued")
  assert.strictEqual(current.messages,continued)
  assert.strictEqual(finishTranscriptReveal(current,"new"),current)
  assert.deepEqual(finishTranscriptReveal(current,"continued"),{messages:continued,revealingMessageId:null})
  assert.deepEqual(displayTranscript(continued),{messages:continued,revealingMessageId:null})
  assert.equal(displayTranscript([player],true).revealingMessageId,null)
})


test("typing speed doubles to one glyph every 7 ms and stopping preserves visible Unicode text",()=>{
  assert.equal(NARRATION_GLYPH_INTERVAL_MS,7)
  const original='*A👩‍🚀 approaches.*\n\n**Ren:** "Secret outcome."'
  const prepared=prepareNarrationReveal(original)
  for(let count=1;count<prepared.total;count++){
    const visible=allText(revealNarration(prepared,count))
    assert.equal(allText(parseNarration(narrationPrefix(original,count))).trim(),visible.trim())
  }
  assert.equal(narrationPrefix(original,Infinity),original)
})

test("Stop saves partial Continue and Send prefixes without hidden mechanics, memory, or images",()=>{
  const saved={messages:[{id:"opening",type:"ai",text:"The gate stands closed."}],state:{health:100,turn:0},memory:"Original summary"}
  const player={id:"player",type:"player",text:"Open it.",beforeState:saved.state}
  const draft={id:"new",type:"ai",text:"*Ren nods. The gate opens.*",receipts:["Health lost"],sceneImages:["secret"],continuity:[{value:"secret"}],endingName:"Secret ending",beforeState:saved.state,coinCost:3,provider:"claude",storyMode:"combat"}
  const result={state:{health:10,turn:1,ending:"Secret ending"},memory:"Secret outcome"}
  for(const messages of [[...saved.messages,draft],[...saved.messages,player,draft]]){
    const partial=settleNarrationTurn(saved,messages,result,9)
    assert.deepEqual(partial.messages.slice(0,-1),messages.slice(0,-1))
    assert.equal(allText(parseNarration(partial.messages.at(-1).text)),"Ren nods.")
    assert.equal(partial.messages.at(-1).interrupted,true)
    assert.strictEqual(partial.state,saved.state)
    assert.equal(partial.memory,saved.memory)
    assert.strictEqual(partial.messages.at(-1).beforeState,saved.state)
    assert.equal(partial.messages.at(-1).coinCost,3)
    assert.doesNotMatch(JSON.stringify(partial),/secret|gate opens|Health lost/i)
    assert.equal(settleNarrationTurn(saved,messages,result,0),null)
    const full=settleNarrationTurn(saved,messages,result,Infinity)
    assert.strictEqual(full.state,result.state)
    assert.strictEqual(full.messages,messages)
    assert.equal(full.memory,result.memory)
  }
})
