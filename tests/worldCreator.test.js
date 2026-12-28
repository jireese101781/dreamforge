import test from "node:test"
import assert from "node:assert/strict"
import React from "react"
import {renderToStaticMarkup} from "react-dom/server"
import {createServer} from "vite"
import {readWorldConfig,validateWorld,initialWorldState,openingNarration,xpRequired,REQUIRED_WORLD_FIELDS,EQUIPMENT_SLOTS} from "../src/game/worldConfig.js"
import {storyGenres,filterStories,toggleFavorite,readFavorites} from "../src/storyCatalog.js"
import {applyStoryTurn} from "../src/game/storyTurn.js"
import {validateSkillTree} from "../src/game/advancedSystems.js"
const story={id:"forge",title:"My world",cover:"/cover.webp",genre:"Fantasy",genres:["Fantasy","Romance","RPG"],prologue:"PRIVATE_SCENARIO",openingScene:"VISIBLE_OPENING",worldConfig:{systems:{skills:true,progression:true,conditions:true,health:true,mana:true,stats:true,inventory:true,equipment:true,relationships:true},fields:{prompt:"Main prompt",playGuide:"VISIBLE_GUIDE",healthStart:75,manaStart:40,xpPerLevel:50,xpGrowth:25,xpStart:10,gear_head:"Only mage hats"},lists:{skills:[{name:"Spark",level:1,unlocked:"Yes"},{name:"Flame",level:2,prerequisite:"Spark"},{name:"Inferno",level:2,prerequisite:"Flame"}],stats:[{name:"Power",start:10,min:0,max:20}],conditions:[{name:"Poison",kind:"Debuff",duration:2,healthDelta:-5,manaDelta:-3,statName:"Power",statDelta:-2},{name:"Renewal",kind:"Buff",duration:1,healthDelta:15}],relationships:[{name:"Trust",start:5}]}}}
const event=(type,target="",amount=0)=>({type,target,amount,reason:"Test"})
const advance=(state,...events)=>applyStoryTurn(story,state,{narration:"Scene",memory:"",events}).state
test("six required fields, up to three genres and legacy opening fallback",()=>{
 assert.equal(validateWorld({},readWorldConfig()).length,REQUIRED_WORLD_FIELDS.length)
 assert.deepEqual(validateWorld(story,readWorldConfig(story)),[])
 assert.deepEqual(validateWorld({...story,openingScene:"",cover:""},readWorldConfig(story)),[["profile","Cover image"],["intro","Opening scene"]])
 assert.deepEqual(storyGenres({genre:"Action"}),["Action"])
 assert.deepEqual(storyGenres({genres:["RPG","RPG","Romance","Fantasy","Action"]}),["RPG","Romance","Fantasy"])
 assert.equal(openingNarration(story),"VISIBLE_OPENING")
 assert.equal(openingNarration({prologue:"Legacy intro"}),"Legacy intro")
 assert.equal(filterStories([story],{genre:"Romance",query:"RPG"}).length,1)
 let value;const store={getItem:()=>value,setItem:(_,v)=>{value=v}}
 toggleFavorite(story,store);assert.deepEqual(readFavorites(store)[0].genres,story.genres)
})
test("XP thresholds and prerequisite unlocks are enforced, not just displayed",()=>{
 let s=initialWorldState(story)
 assert.equal(s.stats.XP,10);assert.equal(xpRequired(readWorldConfig(story).fields,2),75)
 assert.throws(()=>advance(s,event("skill_unlock","Flame")),/level/i)
 s=advance(s,event("xp","",40))
 assert.equal(s.stats.Level,2);assert.equal(s.stats.XP,0)
 assert.throws(()=>advance(s,event("skill_unlock","Inferno")),/prerequisite/i)
 s=advance(s,event("skill_unlock","Flame"))
 s=advance(s,event("skill_unlock","Inferno"))
 assert.deepEqual(s.advanced.learnedSkills,["Spark","Flame","Inferno"])
 assert.equal(validateSkillTree(story.worldConfig.lists.skills),"")
 assert.match(validateSkillTree([{name:"A",prerequisite:"B"},{name:"B",prerequisite:"A"}]),/circular/)
 assert.match(validateSkillTree([{name:"A",prerequisite:"Missing"}]),/Unknown/)
})
test("status deltas tick only on subsequent turns, expire, and respect bounds",()=>{
 let s=initialWorldState(story)
 s=advance(s,event("condition_add","Poison"))
 assert.equal(s.health,75)
 s=advance(s)
 assert.equal(s.health,70);assert.equal(s.stats.Mana,37);assert.equal(s.stats.Power,8)
 s=advance(s)
 assert.equal(s.health,65);assert.equal(s.stats.Mana,34);assert.equal(s.stats.Power,6);assert.equal(s.advanced.conditions.Poison,undefined)
 s=advance(s,event("condition_add","Renewal"))
 s=advance({...s,health:95})
 assert.equal(s.health,100)
 let removed=advance(initialWorldState(story),event("condition_add","Poison"))
 removed=advance(removed,event("condition_remove","Poison"))
 assert.equal(removed.health,75)
})
test("creator tabs render required controls, world toggles and private prologue for AI only",async()=>{
 const vite=await createServer({server:{middlewareMode:true,watch:null,hmr:false},appType:"custom"})
 try{
  const {default:Creator}=await vite.ssrLoadModule("/src/components/CreatorStudio.jsx")
  const {PrologueScreen}=await vite.ssrLoadModule("/src/components/Adventure.jsx")
  const render=(C,p)=>renderToStaticMarkup(React.createElement(C,p))
  const tab=initialTab=>render(Creator,{editingStory:story,initialTab,onSave(){},onBack(){}})
  const profile=tab("profile")
  assert.match(profile,/3\/3 selected/);assert.match(profile,/Cover image/);assert.match(profile,/6 \/ 6 essentials/)
  assert.doesNotMatch(profile,/id="studio-tab-(npcs|relationships)"/)
  const world=tab("world");assert.match(world,/Main prompt/);assert.match(world,/World settings/);assert.match(world,/role="switch"/);assert.match(world,/Relationship rules/);assert.doesNotMatch(world,/General NPC behavior|Factions \/ important locations/)
  const intro=tab("intro");assert.match(intro,/PRIVATE_SCENARIO/);assert.match(intro,/VISIBLE_OPENING/);assert.match(intro,/VISIBLE_GUIDE/)
  const stats=tab("stats");assert.match(stats,/Base XP per level/);assert.match(stats,/Prerequisite skill/);assert.match(stats,/Skill trees and moveset progression/)
  const effects=tab("conditions");assert.match(effects,/Buff/);assert.match(effects,/Health per turn/);assert.match(effects,/Custom stat change/)
  const gear=tab("equipment");for(const [,label] of EQUIPMENT_SLOTS)assert.ok(gear.includes(label));assert.match(gear,/Only mage hats/)
  const open=render(PrologueScreen,{story,character:{name:"Player"},onBegin(){},onBack(){}})
  assert.match(open,/VISIBLE_OPENING/);assert.match(open,/VISIBLE_GUIDE/);assert.doesNotMatch(open,/PRIVATE_SCENARIO/)
  assert.doesNotMatch(render(PrologueScreen,{story:{...story,worldConfig:{fields:{playGuide:""}}},character:{name:"Player"}}),/Play guide/)
 }finally{await vite.close()}
})
