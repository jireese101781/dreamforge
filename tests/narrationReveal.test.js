import test from "node:test"
import assert from "node:assert/strict"
import {parseInlineRoleplay,parseNarration,prepareNarrationReveal,revealNarration,narrationRevealCount,narrationRevealDuration} from "../src/game/narrationReveal.js"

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

test("reveal timing advances smoothly, finishes, and is bounded for long replies",()=>{
  for(const total of [1,50,1250,2500,5000,6000]){
    const duration=narrationRevealDuration(total)
    assert.ok(duration<=26000)
    assert.equal(narrationRevealCount(total,0),0)
    const half=narrationRevealCount(total,duration/2)
    assert.ok(half<total)
    assert.equal(narrationRevealCount(total,duration),total)
    assert.equal(narrationRevealCount(total,duration+1000),total)
  }
  assert.equal(narrationRevealCount(0,100),0)
})
