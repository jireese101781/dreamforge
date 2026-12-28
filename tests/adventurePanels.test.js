import { test } from "node:test"
import assert from "node:assert/strict"
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { createServer } from "vite"
import { readWorldConfig, initialWorldState, SYSTEMS } from "../src/game/worldConfig.js"

test("every adventure panel renders with empty and populated data", async () => {
  const vite = await createServer({server:{middlewareMode:true,watch:null,hmr:false},appType:"custom"})
  try {
    const {panelNames}=await vite.ssrLoadModule("/src/components/adventurePanelNames.js")
    const {GamePanel,PanelFrame}=await vite.ssrLoadModule("/src/components/AdventurePanels.jsx")
    const {StoryGame}=await vite.ssrLoadModule("/src/components/Adventure.jsx")
    const story={id:1,title:"Test world",genre:"Fantasy",worldConfig:{
      systems:Object.fromEntries(SYSTEMS.map(([key])=>[key,true])),
      fields:{dateStart:"2026-12-27",timeStart:"14:00",startingWeather:"Rain"},
      lists:{items:[{name:"Moon sword",type:"Equipment",quantity:2,rarity:"Epic",slot:"Hand",price:50,currency:"Gold"}],currencies:[{name:"Gold",start:150,max:500}],skills:[{name:"Moon strike",unlocked:"Yes",mana:5,level:1,cooldown:2}],classes:[{name:"Knight",unlocked:"Yes"}],stats:[{name:"Stamina",type:"Bar",start:40,min:0,max:100}],relationships:[{name:"Guide",start:-30}],quests:[{name:"Find the gate"}],commands:[{name:"/help",description:"Show help"}]}
    }}
    const config=readWorldConfig(story),state=initialWorldState(story)
    Object.assign(state,{turn:2,minutes:65,completedQuests:["Find the gate"]})
    Object.assign(state.advanced,{journal:[{turn:1,text:"Entered town"}],worldEvents:[{name:"Storm",text:"Rain arrived",turn:2}],equipment:{Hand:"Moon sword"},durability:{"Moon sword":70},conditions:{Poison:4},knowledge:["Guide"],npcMemory:{Guide:["PRIVATE_SECRET"]}})
    const character={id:1,name:"Ari",age:20,personality:"Curious"}
    const render=(kind,current,world=config)=>renderToStaticMarkup(React.createElement(GamePanel,{kind,state:current,config:world,character,story,onClose(){},onAction(){},busy:false}))
    const minimal=readWorldConfig({worldConfig:{systems:{}}}),empty=initialWorldState({worldConfig:{systems:{}}})
    for(const [kind,title] of Object.entries(panelNames)){
      const full=render(kind,state),blank=render(kind,empty,minimal)
      for(const html of [full,blank]){
        assert.ok(html.includes("panel-"+kind))
        assert.ok(html.includes(title))
        assert.ok(html.includes('aria-label="Close panel"'))
        assert.ok(!html.includes("PRIVATE_SECRET"))
      }
    }
    assert.match(render("inventory",state),/rarity-epic/)
    assert.match(render("skills",state),/Moon strike/)
    assert.match(render("skills",state),/Use skill/)
    assert.doesNotMatch(render("skills",{...state,advanced:{...state.advanced,cooldowns:{"Moon strike":4}}}),/Use skill/)
    assert.match(render("stats",state),/role="meter"/)
    assert.match(render("quests",state),/Completed/)
    assert.match(render("relationships",state),/aria-valuenow="-30"/)
    assert.match(render("simulation",state),/2026-12-27 15:05/)
    assert.match(render("economy",state),/Request purchase/)
    assert.match(render("memory",state),/Entered town/)
    const game=(s)=>renderToStaticMarkup(React.createElement(StoryGame,{story:s,character,messages:[],coins:50,onSend(){},onExit(){}}))
    const enabled=game(story),disabled=game({id:2,title:"Minimal",worldConfig:{systems:{}}})
    assert.match(enabled,/aria-label="Narration mode: Basic"/)
    assert.match(enabled,/class="df-mode-popover"/)
    assert.match(enabled,/Quick, low-cost storytelling/)
    assert.match(enabled,/Pro Realism/)
    assert.match(enabled,/Immersive scenes, lifelike reactions/)
    assert.match(enabled,/1,000–1,500 chars/)
    assert.match(enabled,/2,500–5,000 chars/)
    assert.match(enabled,/Detailed combat/)
    assert.match(enabled,/Adaptive length/)
    assert.match(enabled,/aria-label="3 stars"/)
    assert.match(enabled,/aria-label="10 stars"/)
    assert.match(disabled,/aria-label="Story notes"/)
    assert.match(enabled,/aria-label="50 stars remaining"/)
    assert.doesNotMatch(enabled,/Response length|Offline test mode|Story engine|OpenAI narrator|Claude narrator/)
    const resumed=renderToStaticMarkup(React.createElement(StoryGame,{story,character,messages:[{id:1,type:"ai",text:"An older long reply",provider:"claude"}],coins:50,onSend(){},onExit(){}}))
    assert.match(resumed,/aria-label="Narration mode: Pro Realism"/)
    const messages=[{id:"prologue",type:"ai",text:"Old opening is already visible."},{id:"player",type:"player",text:"Hello."},{id:"new",type:"ai",text:'*She smiles.*\n\n**Ren:** "A fresh response."',receipts:["Time advanced"],storyMode:"pro"}]
    const renderReveal=id=>renderToStaticMarkup(React.createElement(StoryGame,{story,character,messages,coins:50,revealingMessageId:id,onRevealComplete(){},onSend(){},onExit(){}}))
    const revealing=renderReveal("new"),complete=renderReveal(null),reopened=renderReveal("old")
    assert.match(revealing,/Narrator is typing/)
    assert.match(revealing,/Show all/)
    assert.match(revealing,/df-stop-narration/)
    const generating=renderToStaticMarkup(React.createElement(StoryGame,{story,character,messages:messages.slice(0,1),coins:50,turnPhase:"generating",onSend(){},onExit(){}}))
    assert.match(generating,/weaving the next scene/)
    assert.match(generating,/df-stop-narration/)
    assert.doesNotMatch(generating,/Show all/)
    assert.match(revealing,/Old opening is already visible/)
    assert.match(revealing,/Hello\./)
    assert.match(revealing,/df-narration-typing/)
    assert.match(revealing,/aria-busy="true"/)
    assert.doesNotMatch(revealing,/fresh response|Time advanced/)
    for(const html of [complete,reopened]){
      assert.match(html,/fresh response/)
      assert.match(html,/Time advanced/)
      assert.doesNotMatch(html,/Narrator is typing|Show all|df-narration-typing|df-stop-narration/)
    }
    // Continue appends a narrator-only turn; no player message is necessary.
    const continued=renderToStaticMarkup(React.createElement(StoryGame,{story,character,messages:[...messages,{id:"continued",type:"ai",text:"The continuation must reveal gradually.",storyMode:"pro"}],coins:50,revealingMessageId:"continued",onRevealComplete(){},onSend(){},onExit(){}}))
    assert.match(continued,/fresh response/)
    assert.match(continued,/Narrator is typing/)
    assert.match(continued,/Show all/)
    assert.doesNotMatch(continued,/The continuation must reveal gradually/)
    const resumedCombat=renderToStaticMarkup(React.createElement(StoryGame,{story,character,messages:[{id:1,type:"ai",text:"An older combat reply",storyMode:"combat",provider:"claude"}],coins:50,onSend(){},onExit(){}}))
    assert.match(resumedCombat,/aria-label="Narration mode: Combat"/)
    for(const [key,title] of Object.entries(panelNames)){
      assert.ok(enabled.includes('aria-label="'+title+'"'),key)
      if(key!=="profile")assert.ok(!disabled.includes('aria-label="'+title+'"'),key)
    }
    const suggestions=renderToStaticMarkup(React.createElement(PanelFrame,{kind:"advanced",title:"Possible responses",onClose(){}},"Test option"))
    assert.match(suggestions,/Possible responses/)
  } finally {await vite.close()}
})
