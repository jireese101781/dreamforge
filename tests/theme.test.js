import {test} from "node:test"
import assert from "node:assert/strict"
import React from "react"
import {renderToStaticMarkup} from "react-dom/server"
import {createServer} from "vite"
import {readFileSync} from "node:fs"
import {PALETTES,DESIGNS,PARTICLES,DEFAULT_THEME,THEME_KEY,normalizeTheme,recolorInk,readTheme,saveTheme,applyTheme} from "../src/theme.js"
import {themeInk} from "../src/themeInk.js"

test("theme options are independent, persisted, and invalid preferences fall back safely",()=>{
  assert.equal(PALETTES.length,16)
  assert.equal(DESIGNS.length,6)
  assert.equal(PARTICLES.length,19)
  const values=new Map([["dreamforge_stories","existing data"],["dreamforge_characters","existing characters"]])
  const storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)}
  assert.deepEqual(normalizeTheme({palette:"bad",design:"retro",particles:"nope"}),{...DEFAULT_THEME,design:"retro"})
  const nodes=new Map()
  const doc={documentElement:{dataset:{}},getElementById:key=>nodes.get(key),createElement:()=>({}),head:{appendChild:node=>nodes.set(node.id,node)}}
  const selected={...DEFAULT_THEME,palette:"crimson",design:"arcane",particles:"snow",banner:"grid",profileIcon:"moon"}
  assert.deepEqual(saveTheme(selected,storage,doc),selected)
  assert.deepEqual(readTheme(storage),selected)
  assert.deepEqual(doc.documentElement.dataset,{dfPalette:"crimson",dfDesign:"arcane",dfParticles:"snow",dfBanner:"grid",dfProfileIcon:"moon"})
  assert.equal(values.get("dreamforge_stories"),"existing data")
  assert.equal(values.get("dreamforge_characters"),"existing characters")
  assert.ok(nodes.get("df-theme-inks").textContent.includes("--df-ink-a78bfa:"))
  assert.equal(JSON.parse(values.get(THEME_KEY)).palette,"crimson")
  values.set(THEME_KEY,"malformed")
  assert.doesNotThrow(()=>readTheme(storage))
  applyTheme(DEFAULT_THEME,doc)
  assert.equal(nodes.get("df-theme-inks").textContent,"")
})

test("all theme color triplets are valid, monochrome is neutral, and default is exact",()=>{
  assert.ok(themeInk.length>850)
  for(const ink of themeInk){
    const original=ink.match(/../g).map(v=>parseInt(v,16)).join(" ")
    assert.equal(recolorInk(ink,PALETTES[0]),original)
    for(const palette of PALETTES){
      const rgb=recolorInk(ink,palette).split(" ").map(Number)
      assert.equal(rgb.length,3)
      assert.ok(rgb.every(c=>Number.isInteger(c)&&c>=0&&c<=255))
      if(palette.id==="obsidian")assert.equal(new Set(rgb).size,1)
    }
  }
  assert.notEqual(recolorInk("a78bfa",PALETTES[1]),"167 139 250")
})

test("theme settings render, particles respect off, and reader has no redundant strip",async()=>{
  const vite=await createServer({server:{middlewareMode:true,watch:null,hmr:false},appType:"custom"})
  try {
    const {default:ThemeSettings}=await vite.ssrLoadModule("/src/components/ThemeSettings.jsx")
    const {AdventureParticles}=await vite.ssrLoadModule("/src/components/ThemeParticles.jsx")
    const markup=renderToStaticMarkup(React.createElement(ThemeSettings))
    for(const palette of PALETTES)assert.ok(markup.includes(palette.name.replaceAll("&","&amp;")),palette.name)
    assert.match(markup,/Color themes/)
    assert.match(markup,/Design themes/)
    assert.match(markup,/Background particles/)
    const stars=renderToStaticMarkup(React.createElement(AdventureParticles,{kind:"forge"}))
    assert.match(stars,/df-particle-field left/)
    assert.match(stars,/df-particle-field right/)
    assert.equal((stars.match(/<svg/g)||[]).length,48)
    assert.equal(renderToStaticMarkup(React.createElement(AdventureParticles,{kind:"off"})),"")
    const {StoryGame}=await vite.ssrLoadModule("/src/components/Adventure.jsx")
    const game=renderToStaticMarkup(React.createElement(StoryGame,{story:{id:1,title:"Test",genre:"Fantasy"},character:{id:2,name:"Ari"},coins:50,messages:[],onSend(){},onExit(){}}))
    assert.doesNotMatch(game,/df-reader-top|Adventure log|Saved on this device|df-composer-actions/)
    assert.match(game,/aria-label="Continue generating"/)
    assert.match(game,/aria-label="Your action"/)
    assert.match(game,/aria-label="Narration mode: Basic"/)
    assert.match(game,/aria-label="Send action"/)
    assert.ok(game.indexOf("df-tech-tools")<game.indexOf("Continue generating"))
  } finally {await vite.close()}
})

test("every color token used in the live CSS is represented in the palette registry",()=>{
  const known=new Set(themeInk)
  for(const file of ["index.css","obsidian.css","holographic.css","theme.css","display.css","components/Adventure.css","components/AdventurePanels.css","components/CreatorStudio.css","components/StoryCard.css","coverCropper.js","characterSystem.js"]){
    const css=readFileSync(new URL("../src/"+file,import.meta.url),"utf8")
    for(const match of css.matchAll(/--df-ink-([a-f0-9]{6})/g))assert.ok(known.has(match[1]),file+" "+match[1])
  }
})
