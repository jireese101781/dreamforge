import {test} from "node:test"
import assert from "node:assert/strict"
import React from "react"
import {renderToStaticMarkup} from "react-dom/server"
import {createServer} from "vite"
import {buildMemoryContext,recallAdventure,checkpointMemory,rewindMemory,withAdventureNotes,MEMORY_LIMITS} from "../src/game/recall.js"
import {resolveEquippedCharacter,equipCharacter} from "../src/game/characterSelection.js"
import {createApp} from "../server/server.js"
import {STORY_MODES} from "../src/game/storyLimits.js"

const messages=Array.from({length:90},(_,i)=>({id:i,type:i%2?"player":"ai",text:i===2?"Ordinary corridor. ".repeat(350)+" Nirel promised to return the obsidian locket on Solstice. Only Nirel knows the lockword. "+"Quiet footsteps. ".repeat(250):"The ordinary afternoon continues."}))
test("long-term recall finds exact buried names and promises, and retrieves omitted middle of recent passages",()=>{
  const recall=recallAdventure(messages,"Ask Nirel about the obsidian locket")
  assert.ok(recall.some(r=>r.message===3&&r.offset>0&&r.text.includes("Nirel promised to return the obsidian locket")))
  assert.ok(recall.every(r=>r.text.length<=MEMORY_LIMITS.excerpt))
  const recent=[...messages,{type:"ai",text:"Opening. ".repeat(500)+" The violet sigil belongs to Eldrin. "+"Closing. ".repeat(600)},{type:"player",text:"I enter."},{type:"ai",text:"The guard waits."}]
  assert.ok(recallAdventure(recent,"Ask about Eldrin").some(x=>x.text.includes("The violet sigil belongs to Eldrin.")))
  assert.equal(recallAdventure(messages,"Nirel","",0).length,0)
})
test("pinned notes survive saving and archived recollection is bounded and rewind-safe",()=>{
  const base={storyId:"a",characterId:4,messages,state:{health:77},memory:"Nirel and the obsidian locket. The oath remains.",updatedAt:1}
  const notes="Nirel's locket belongs to the queen.\n  Keep exact wording.  "
  const saved=withAdventureNotes(base,notes)
  assert.equal(saved.notes,notes);assert.equal(saved.messages,base.messages);assert.equal(saved.state,base.state);assert.equal(saved.characterId,4);assert.ok(saved.updatedAt>1);assert.equal(base.notes,undefined)
  assert.throws(()=>withAdventureNotes(saved,"x".repeat(MEMORY_LIMITS.notes+1)))
  let progress={...saved,memoryCheckpoints:checkpointMemory(saved,"New short summary.",messages.length+1)}
  for(let i=1;i<=22;i++){
    const nextCount=messages.length+i*11
    const nextMemory="Nirel checkpoint "+i+": the queen's locket"
    progress={...progress,memoryCheckpoints:checkpointMemory(progress,nextMemory,nextCount),memory:nextMemory,messages:Array(nextCount).fill({type:"ai",text:"unrelated"})}
  }
  assert.equal(progress.memoryCheckpoints.length,MEMORY_LIMITS.checkpoints)
  const ctx=buildMemoryContext(progress,"Nirel's locket")
  assert.equal(ctx.notes,notes);assert.equal(ctx.memory,progress.memory)
  assert.ok(ctx.memoryRecall.length>0&&ctx.memoryRecall.length<=MEMORY_LIMITS.checkpointRecall)
  const boundary=progress.memoryCheckpoints.at(-3).messageCount
  const rewind=rewindMemory(progress,boundary)
  assert.equal(rewind.memory,progress.memoryCheckpoints.at(-3).memory)
  assert.ok(rewind.memoryCheckpoints.every(c=>c.messageCount<=boundary))
  assert.equal(buildMemoryContext({messages:[]}).notes,"")
  assert.equal(buildMemoryContext({messages:[]}).memory,"")
})
test("both AI providers and suggestions receive full saved notes even with optional memory disabled, while Pro costs ten stars",async()=>{
  const received=[]
  const narrator=async input=>{received.push(input);return {narration:"A".repeat(STORY_MODES[input.mode].min),memory:"Nirel remembers.",events:[]}}
  const suggest=async input=>{received.push(input);return ["Ask Nirel.","Wait.","Leave."]}
  const server=createApp({provider:narrator,claudeProvider:narrator,suggest,claudeSuggest:suggest}).listen(0,"127.0.0.1")
  await new Promise(resolve=>server.once("listening",resolve))
  try{
    const base="http://127.0.0.1:"+server.address().port
    const notes="Nirel promised the locket. "+"x".repeat(MEMORY_LIMITS.notes-26)
    const exact=notes.slice(0,MEMORY_LIMITS.notes)
    const raw={story:{title:"Test",worldConfig:{systems:{memory:false}}},character:{name:"Hero"},action:"Ask Nirel",messages:[],notes:exact,memory:"Earlier memory",recall:[{message:3,offset:6500,speaker:"narrator",text:"Nirel promised the locket."}],memoryRecall:[{message:14,offset:0,text:"Earlier checkpoint."}]}
    const call=(path,body)=>fetch(base+path,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)})
    for(const mode of Object.keys(STORY_MODES)){
      const turn=await call("/api/story/turn",{...raw,mode});assert.equal(turn.status,200)
      const result=await turn.json();assert.equal(result.coinCost,mode==="pro"?10:STORY_MODES[mode].coins)
      const suggestions=await call("/api/story/suggestions",{...raw,mode});assert.equal(suggestions.status,200)
    }
    assert.equal(received.length,6)
    for(const input of received){assert.equal(input.notes,exact);assert.equal(input.recall[0].offset,6500);assert.equal(input.memoryRecall[0].text,"Earlier checkpoint.");assert.equal(input.memory,"Earlier memory")}
    assert.equal((await call("/api/story/turn",{...raw,notes:"x".repeat(MEMORY_LIMITS.notes+1)})).status,400)
    assert.equal(received.length,6)
  }finally{server.close()}
})
test("legacy and current character equipment resolve without binding a different character after deletion",()=>{
  const characters=[{id:101,name:"Ari"},{id:102,name:"Bex"}]
  const data=new Map([["dreamforge_equipped_character",JSON.stringify({id:"Bex",name:"Bex"})]])
  const storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}
  assert.equal(resolveEquippedCharacter(characters,storage).id,102)
  equipCharacter(characters[0],storage)
  assert.equal(resolveEquippedCharacter([{id:101,name:"Renamed"}],storage).name,"Renamed")
  assert.equal(resolveEquippedCharacter([{id:404,name:"Ari"}],storage),null)
})
test("Notes exists even when the world journal is disabled; selection displays story and roster",async()=>{
  const vite=await createServer({server:{middlewareMode:true,watch:null,hmr:false},appType:"custom"})
  try{
    const {NotesPanel,StoryGame}=await vite.ssrLoadModule("/src/components/Adventure.jsx")
    const {default:CharacterSelector}=await vite.ssrLoadModule("/src/components/CharacterSelector.jsx")
    const render=(C,props)=>renderToStaticMarkup(React.createElement(C,props))
    const story={id:1,title:"World of Lanterns",genre:"Fantasy",cover:"/art/cover.webp",worldConfig:{systems:{}}},character={id:2,name:"Ari",age:22}
    const notes=render(NotesPanel,{notes:"Ari has an ancient key.",onSave(){},onClose(){}})
    assert.match(notes,/Pinned memory/);assert.match(notes,/Ari has an ancient key/);assert.match(notes,/Save notes/)
    const game=render(StoryGame,{story,character,coins:50,messages:[],onSend(){},onExit(){}})
    assert.match(game,/aria-label="Story notes"/);assert.doesNotMatch(game,/aria-label="Adventure journal"/)
    const selector=render(CharacterSelector,{story,characters:[character],onSelect(){},onBack(){},onCreate(){}})
    assert.match(selector,/World of Lanterns/);assert.match(selector,/Choose your character/);assert.match(selector,/Ari/);assert.match(selector,/Continue to adventure/);assert.match(selector,/aria-pressed="false"/)
    assert.match(render(CharacterSelector,{story,characters:[],onCreate(){},onBack(){}}),/Your roster is empty/)
  }finally{await vite.close()}
})
