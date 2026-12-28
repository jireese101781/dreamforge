import { useState } from "react"
import ForgeIcon from "./ForgeIcon"
import { SYSTEMS, CREATOR_SYSTEMS, PRESETS, MODES, readWorldConfig, validateWorld, REQUIRED_WORLD_FIELDS, EQUIPMENT_SLOTS } from "../game/worldConfig"
import "./CreatorStudio.css"
import { EXTRA_LISTS, validateSkillTree } from "../game/advancedSystems"
import {MediaLibrary,SlashCommandEditor,EndingEditor} from "./CreatorExtras"
import {commandError,normalizeSlash,endingId,storyAudience,AUDIENCES} from "../game/creatorTools.js"

const MAIN_TABS = [
  ["profile","Profile"],["settings","Settings"],["world","World"],["intro","Intro"],
  ["media","Media"],["commands","Slash commands"],["endings","Endings"],["publish","Publish"]
]
const ADVANCED_TABS = [
  ["stats","Stats"],["skills","Skills & ranks"],["combat","Combat"],["conditions","Status effects"],
  ["inventory","Inventory"],["equipment","Equipment"],["economy","Economy"],["memory","Memory"],["quests","Quests"],["multiplayer","Multiplayer"]
]
const TABS = [...MAIN_TABS,...ADVANCED_TABS]
const isAdvancedTab = id=>ADVANCED_TABS.some(([key])=>key===id)
const PRESET_DETAILS={
  "Minimal":["minimal","The essentials, without game systems"],
  "Fantasy RPG":["fantasy","Combat, progression and exploration"],
  "Romance":["romance","Characters, relationships and story"],
  "Shared RPG":["shared","All systems, including multiplayer"]
}
import {GENRES,storyGenres,genreLabel} from "../storyCatalog.js"
const TAB_SYSTEMS={skills:["skills"],equipment:["equipment"],economy:["economy"],conditions:["conditions"],memory:["memory"],worldEvents:["worldEvents"],npcs:["npcs"],stats:["health","mana","stats","progression"],combat:["combat"],inventory:["inventory"],relationships:["relationships"],simulation:["simulation"],quests:["quests"],multiplayer:["multiplayer"],media:["media"],commands:["commands"],endings:["endings"]}
const LEGACY_KEY="dreamforge_story_creator_meta_v2"
const blankStory={title:"",genre:"",cover:"",description:"",world:"",tone:"",prologue:"",lore:"",worldHistory:"",rules:"",aiInstructions:"",characterBehavior:"",healthSystem:"",customStats:"",customMeters:"",inventory:"",events:"",media:[],endingMedia:[],audience:"Everyone"}

const LISTS={
  ...EXTRA_LISTS,
  npcs:[["name","Name"],["age","Age","number"],["role","Role"],["appearance","Appearance","area"],["personality","Personality","area"],["ai","Behavior / backstory","area"],["goals","Goals","area"],["location","Starting location"],["memory","Personal knowledge and memories","area"],["routine","Daily routine","area"],["relationships","Personal relationships","area"],["ambition","Long-term ambition","area"]],
  stats:[["name","Stat name"],["type","Type","select",["Number","Bar","Percentage","Currency","Counter","Relationship","Toggle","Custom"]],["start","Starting value","number"],["max","Maximum","number"],["min","Minimum","number"],["ai","Meaning / instructions","area"],["effect","Change rules","area"]],
  items:[["name","Item name"],["type","Type","select",["Equipment","Consumable","Quest item","Material","Other"]],["description","Description","area"],["effect","Effect / use rules","area"],["quantity","Starting quantity","number"],["price","Buy price","number"],["sellPrice","Sell price","number"],["currency","Trade currency name"],["slot","Equipment slot"],["rarity","Rarity"],["durability","Max durability","number"]],
  relationships:[["name","Meter name"],["start","Starting value","number"],["effect","Change rules / relationship meaning","area"]],
  locations:[["name","Location name"],["description","Description","area"],["access","Access conditions / travel rules","area"]],
  quests:[["name","Quest name"],["description","Objectives","area"],["condition","Unlock / completion conditions","area"],["reward","Rewards","area"],["branch","Branches / alternative outcomes","area"]],
  commands:[["name","Slash command"],["description","Description","area"],["ai","Execution rules","area"]],
  endings:[["name","Ending name"],["condition","Unlock conditions","area"],["scene","Ending scene","area"]]
}
const HELP={
"Story title":"The name players see when browsing your world.",
"Genre":"Choose up to three genres. Your first selection is the primary genre.",
"Description":"A public summary to help players decide whether to play.",
"Tone / style":"Describe the mood, e.g. dark, comedic or slow-burn.",
"Main prompt":"Tell the AI what the story is about, who the player is in this world, and the central situation. This is your main instruction.",
"World / setting":"Describe where the story takes place, its society, technology and everyday environment.",
"World lore":"Explain established facts, cultures, myths and supernatural rules.",
"World history":"Describe important past events that still affect the present.",
"Magic / power systems":"Explain what powers exist, their limits and how they work.",
"Factions / important locations":"Describe important groups and places, if relevant.",
"Prologue":"Private context for the AI: explain the starting situation, who is present, and why the opening scene happens. Players do not see this text in new worlds.",
"Opening scene":"Write the exact first narration or dialogue players will see. Leave their next action open.",
"Starting location":"A specific place, such as Apartment — Living Room.",
"Play guide":"Optional advice for players about how this world works.",
"General NPC behavior":"Describe shared behavioral rules; individual personalities belong in character entries.",
"Personality":"Describe enduring traits, flaws and boundaries. The AI uses these to portray this NPC consistently.",
"Behavior / backstory":"Explain past experiences and how this NPC behaves.",
"Personal knowledge and memories":"What this NPC knows at the start; private facts are not automatically shared.",
"Starting inventory (one item per line)":"Items the player already owns at the beginning.",
"Starting quantity":"How many copies the player owns initially; zero means none.",
"Starting value":"The initial value before gameplay changes it.",
"Maximum":"The highest permitted value.",
"Minimum":"The lowest permitted value.",
"Change rules":"Explain which events increase or decrease this stat.",
"Meaning / instructions":"Tell the AI what this stat represents and why it matters.",
"Defeat rule":"What happens when the player loses combat.",
"Appearance trigger":"Describe when this image should appear. Automatic scene display is not fully implemented.",
"Visibility preference":"Saved locally for now; does not publish online."
}
const TAB_HELP={skills:"Define learned abilities, level requirements, mana costs and turn cooldowns. Classes and ranks have level gates.",equipment:"Describe each equipment slot and its rules. Actual owned items still come from Inventory.",economy:"Set named currencies and starting balances. Purchases and sales use configured item prices.",conditions:"Configure buffs, debuffs, duration, recurring health, mana and stat effects, and narrative rules.",worldEvents:"Configure weather and major events. The AI simulates them on story turns, not while the game is closed.",memory:"Keep a public journal and private NPC knowledge separately. Important facts can survive older messages, within storage limits.",testing:"Test mechanical events against the current unsaved draft without calling the AI or modifying saves.",profile:"Set up how your story appears to players. A title, cover and at least one genre are required.",settings:"Choose a template or enable only the systems your story actually needs.",world:"Define the main prompt, turn world systems on or off, and configure relationships. Lore and history are optional.",npcs:"Define important NPCs and their personalities. You do not need to list every background character.",intro:"The prologue gives the AI context; the opening scene is the player-facing introduction.",stats:"Use only for worlds that need tracked numbers or progression.",combat:"Define damage and defeat mechanics; the AI also considers narrative circumstances.",inventory:"Define possessions and item rules. New items can also be acquired during play.",relationships:"Optional numerical meters; natural NPC relationships still exist without them.",simulation:"Describe time, weather, locations and events. Autonomous schedules are not yet independently simulated.",quests:"Define optional objectives and rewards.",multiplayer:"Local testing only; online multiplayer is not connected.",media:"Upload scene art and choose when it appears. Matching images unlock during narration.",commands:"Create and import reusable slash commands. Built-in panel commands are free; custom story commands use the selected narration mode.",endings:"Define unlock conditions, ending scenes and optional artwork. Leave blank for open-ended stories.",advanced:"Add special rules only when the main prompt is not enough.",publish:"Review essentials and save locally."}
const LIST_TITLES={skills:"Skill",classes:"Class",ranks:"Rank",currencies:"Currency",conditions:"Status effect",worldEvents:"World event",npcs:"Character",stats:"Stat",items:"Item",relationships:"Relationship meter",locations:"Location",quests:"Quest",commands:"Command",endings:"Ending"}

function readStored(key) { try {return JSON.parse(localStorage.getItem(key)||"null")} catch{return null} }
function Field({label,value,onChange,required=false,type="text",options=[],placeholder="",min,max,help}) {
  return <label className="studio-field"><span>{label}{required && <b className="studio-star" aria-label="required"> ★</b>}</span>
    <span className="studio-input-frame">{type==="area"? <textarea value={value??""} onChange={e=>onChange(e.target.value)} placeholder={placeholder}/>
    :type==="select"? <select value={value??""} onChange={e=>onChange(e.target.value)}>{options.map(option=>{const [v,l]=Array.isArray(option)?option:[option,option];return <option key={v} value={v}>{l}</option>})}</select>
    :<input type={type} value={value??""} min={min} max={max} onChange={e=>onChange(e.target.value)} placeholder={placeholder}/>}</span><small className="studio-field-help">{help||HELP[label]|| (type==="number"?"Set the numeric value used by this system.":type==="select"?"Choose the behavior that best fits your world.":"Optional: describe "+label.toLowerCase()+" only if it matters to your story.")}</small>
  </label>
}
function Toggle({label,description,checked,onChange,locked=false,icon="forge"}) {
  return <label className={`studio-toggle ${checked?"is-enabled":""} ${locked?"is-locked":""}`}><span className="studio-system-icon"><ForgeIcon name={locked?"lock":icon}/></span><span className="studio-system-copy"><strong>{label}</strong>{description&&<small>{description}</small>}</span><span className="studio-switch-area"><small>{locked?"Required":checked?"Enabled":"Disabled"}</small><input type="checkbox" role="switch" checked={checked} disabled={locked} onChange={e=>onChange(e.target.checked)} aria-label={label}/></span></label>
}

export default function CreatorStudio({editingStory,onSave,onBack,initialTab="profile"}) {
  const draftKey="dreamforge_creator_draft_v3_"+(editingStory?.id??"new")
  const [loadedDraft]=useState(()=>readStored(draftKey))
  const [story,setStory]=useState(()=>({...blankStory,...editingStory,...(loadedDraft?.story||{})}))
  const [config,setConfig]=useState(()=>{
    const value=readWorldConfig(loadedDraft?.story ? {...loadedDraft.story,worldConfig:loadedDraft.config}:editingStory)
    return {...value,lists:{...value.lists,commands:value.lists.commands.map(normalizeSlash),endings:value.lists.endings.map((entry,i)=>({...entry,id:endingId(entry,i)}))}}
  })
  const [tab,setActiveTab]=useState(()=>TABS.some(([id])=>id===initialTab)?initialTab:"profile")
  const [advancedOpen,setAdvancedOpen]=useState(()=>isAdvancedTab(initialTab))
  const [lastMainTab,setLastMainTab]=useState(()=>MAIN_TABS.some(([id])=>id===initialTab)?initialTab:"settings")
  function setTab(id){
    if(isAdvancedTab(id))setAdvancedOpen(true)
    else setLastMainTab(id)
    setActiveTab(id)
  }
  function toggleAdvanced(){
    if(advancedOpen&&isAdvancedTab(tab))setActiveTab(lastMainTab)
    setAdvancedOpen(open=>!open)
  }
  const advancedTab=isAdvancedTab(tab)
  const sectionTabs=advancedTab?ADVANCED_TABS:MAIN_TABS
  const sectionIndex=sectionTabs.findIndex(([id])=>id===tab)
  const previousTab=sectionTabs[sectionIndex-1]?.[0]||(advancedTab?lastMainTab:null)
  const nextTab=sectionTabs[sectionIndex+1]?.[0]||(advancedTab?"publish":null)
  const [notice,setNotice]=useState("")
  const [attempted,setAttempted]=useState(false)
  const [preview,setPreview]=useState(false)
  const [legacy]=useState(()=>readStored(LEGACY_KEY))
  const missing=validateWorld(story,config)
  const genres=storyGenres(story)
  function toggleGenre(genre){
    const next=genres.includes(genre)?genres.filter(g=>g!==genre):genres.length<3?[...genres,genre]:genres
    setStory(s=>({...s,genres:next,genre:next[0]||""}))
  }
  const systemGrid=()=> <div className="studio-system-grid">{CREATOR_SYSTEMS.map(([id,label,description])=><Toggle key={id} icon={id} label={label} description={description} checked={!!config.systems[id]} onChange={v=>setSystem(id,v)}/>)}</div>
  const setStoryField=(key,value)=>setStory(s=>({...s,[key]:value}))
  const setField=(key,value)=>setConfig(c=>({...c,fields:{...c.fields,[key]:value}}))
  const setSystem=(key,value)=>setConfig(c=>({...c,systems:{...c.systems,[key]:value,...(value&&key==="equipment"?{inventory:true}:{}),...(!value&&key==="inventory"?{equipment:false}:{} )}}))
  const applyPreset=name=>setConfig(c=>({...c,systems:{...c.systems,...Object.fromEntries(CREATOR_SYSTEMS.map(([id])=>[id,PRESETS[name].includes(id)]))}}))
  const storyField=(label,key,type="area",extra={})=><Field key={key} label={label} type={type} value={story[key]} onChange={v=>setStoryField(key,v)} {...extra}/>
  const field=(label,key,type="area",extra={})=><Field key={key} label={label} type={type} value={config.fields[key]} onChange={v=>setField(key,v)} {...extra}/>
  const toggleField=(label,key,description)=><Toggle label={label} description={description} checked={!!config.fields[key]} onChange={v=>setField(key,v)}/>
  function setList(key,items) {setConfig(c=>({...c,lists:{...c.lists,[key]:items}}))}
  function skillTreePreview() {
    const named=config.lists.skills.filter(skill=>skill.name?.trim())
    if(!named.length)return null
    const branches=[...new Set(named.map(skill=>skill.branch?.trim()||"General abilities"))]
    return <div className="studio-tree-preview">{branches.map(branch=><section key={branch}><h4><ForgeIcon name="skills"/> {branch}</h4><div className="studio-tree-nodes">{named.filter(skill=>(skill.branch?.trim()||"General abilities")===branch).sort((a,b)=>Number(a.level||1)-Number(b.level||1)).map((skill,i)=><article key={skill.id||i}><small>{skill.prerequisite?.trim()?skill.prerequisite+" →":"Starting path"} </small><strong>{skill.name}</strong><span>Level {skill.level||1} · {skill.unlocked==="Yes"&&!skill.prerequisite?"Starting unlock":"Earned unlock"}</span></article>)}</div></section>)}</div>
  }
  function builder(key) {
    const items=config.lists[key]
    return <section className="studio-builder"><div className="studio-heading"><h3>{LIST_TITLES[key]}s</h3><button type="button" onClick={()=>setList(key,[...items,{id:crypto.randomUUID(),name:"",...(key==="stats"?{type:"Number",start:0,min:0,max:100}:{}),...(key==="relationships"?{start:0}:{}),...(key==="items"?{type:"Equipment",quantity:0,price:0,sellPrice:0,durability:100}:{}),...(key==="skills"?{level:1,mana:0,cooldown:0,unlocked:"No"}:{}),...(key==="classes"?{level:1,unlocked:"No"}:{}),...(key==="ranks"?{level:1}:{}),...(key==="conditions"?{kind:"Debuff",duration:1,healthDelta:0,manaDelta:0,statDelta:0}:{}),...(key==="currencies"?{start:0,max:1000000}:{})}])}>＋ Add {LIST_TITLES[key]}</button></div>
      {items.length===0&&<p className="studio-muted">No entries yet.</p>}
      {items.map((item,index)=><article className="studio-entry" key={item.id??index}><div className="studio-heading"><strong>{item.name||`New ${LIST_TITLES[key]}`}</strong><button type="button" className="studio-remove" onClick={()=>setList(key,items.filter((_,i)=>i!==index))}>Remove</button></div><div className="studio-fields">{LISTS[key].map(([k,name,type,options])=><Field key={k} label={name} type={type} options={options} value={item[k]} onChange={v=>setList(key,items.map((it,i)=>i===index?{...it,[k]:v}:it))}/>)}</div></article>)}
    </section>
  }
  function readImage(file,callback) {
    if(!file || !file.type.startsWith("image/")) return
    if(file.size>5*1024*1024){setNotice("Images must be 5 MB or smaller.");return}
    const reader=new FileReader();reader.onload=()=>callback(reader.result);reader.onerror=()=>setNotice("The image could not be read.");reader.readAsDataURL(file)
  }
  function saveDraft(){
    try{localStorage.setItem(draftKey,JSON.stringify({story,config}));setNotice("Draft saved on this browser.")}catch{setNotice("Storage is full. Remove some large images before saving.")}
  }
  function importPrevious(){
    // The old editor used a single shared metadata record; import only by explicit request.
    if(!legacy)return
    if(!window.confirm("Import fields from the previous shared creator draft? This replaces the matching fields in this editor, not saved stories."))return
    setConfig(c=>({...c,fields:{...c.fields,...Object.fromEntries(["oneLine","prompt","details","playGuide","startSituation","hashtags","visibility"].filter(k=>typeof legacy[k]==="string").map(k=>[k,legacy[k]]))},lists:{...c.lists,...Object.fromEntries([["npcs","characters"],["stats","stats"],["commands","commands"],["endings","endings"]].filter(([,old])=>Array.isArray(legacy[old])).map(([k,old])=>[k,legacy[old].map(item=>({...item,id:crypto.randomUUID()}))]))}}));setNotice("Previous draft imported. Enable any imported systems in Settings.")
  }
  function save(){
    setAttempted(true)
    if(missing.length){setTab(missing[0][0]);setNotice("Complete the purple ★ required fields: "+missing.map(([,label])=>label).join(", ")+".");return}
    const skillError=config.systems.skills?validateSkillTree(config.lists.skills):""
    if(skillError){setTab("skills");setNotice(skillError);return}
    const commandsError=config.systems.commands?commandError(config.lists.commands):""
    if(commandsError){setTab("commands");setNotice(commandsError);return}
    if(config.systems.endings){
      const names=config.lists.endings.map(e=>String(e.name||"").trim())
      if(names.some((name,i)=>!name||!config.lists.endings[i].condition?.trim())||new Set(names).size!==names.length){setTab("endings");setNotice("Each ending needs a unique name and an unlock condition.");return}
    }
    const result={...story,audience:storyAudience(story),id:editingStory?.id??Date.now(),title:story.title.trim(),genre:genres[0],genres,category:genres[0],aiInstructions:config.fields.prompt,healthSystem:config.fields.healthRules||story.healthSystem,inventory:config.fields.itemRules||story.inventory,worldConfig:{...config,lists:{...config.lists,commands:config.lists.commands.map(normalizeSlash)}},createdAt:editingStory?.createdAt??Date.now()}
    if(onSave(result)!==false){try{localStorage.removeItem(draftKey)}catch{/* saved story remains valid */}}
    else setNotice("Story could not be saved. Browser storage may be full.")
  }
  const systemsForTab=TAB_SYSTEMS[tab]
  const off=systemsForTab&&!systemsForTab.some(id=>config.systems[id])&&!["media","commands","endings"].includes(tab)
  function section(title,description,content){return <section className="studio-section"><h3>{title}</h3>{description&&<p className="studio-muted">{description}</p>}{content}</section>}
  let content
  if(off) content=<div className="studio-disabled"><h3>This system is disabled</h3><p>Enable only the features your world needs. Existing configuration is kept when you disable a system.</p>{systemsForTab.map(id=><button key={id} onClick={()=>setSystem(id,true)}>Enable {SYSTEMS.find(([k])=>k===id)[1]}</button>)}</div>
  else switch(tab){
    case "profile":content=<>{storyField("Story title","title","text",{required:true,placeholder:"Enter your story title..."})}<section className="studio-field"><span>Genres <b className="studio-star" aria-label="required">★</b> <small className="studio-genre-count">{genres.length}/3 selected</small></span><div className="studio-genre-grid">{[...new Set([...GENRES,...genres])].map(genre=><button key={genre} type="button" className={genres.includes(genre)?"is-selected":""} aria-pressed={genres.includes(genre)} disabled={genres.length===3&&!genres.includes(genre)} onClick={()=>toggleGenre(genre)}>{genres.includes(genre)?"✓ ":""}{genre}</button>)}</div><small className="studio-field-help">Choose up to three. The first selected genre is the primary genre.</small></section><div className="studio-field"><span>Cover image <b className="studio-star" aria-label="required">★</b></span><div className="story-cover-upload">{story.cover?<img className="story-cover-preview" src={story.cover} alt="Story cover"/>:<div className="story-cover-placeholder">✦</div>}<div><input aria-label="Cover image" type="file" accept="image/*" onChange={e=>readImage(e.target.files[0],data=>setStoryField("cover",data))}/><small>1024 × 1535 · up to 5 MB</small>{story.cover&&<button onClick={()=>setStoryField("cover","")}>Remove cover</button>}</div></div></div>{storyField("Description","description")}{storyField("Tone / style","tone","text")}</>;break
    case "settings":content=<>{section("World templates","Choose a starting configuration, then customize each switch. Templates only change enabled systems.",<div className="studio-presets">{Object.keys(PRESETS).map(name=>{const selected=CREATOR_SYSTEMS.every(([id])=>!!config.systems[id]===PRESETS[name].includes(id));return <button key={name} className={selected?"is-selected":""} aria-label={name} aria-pressed={selected} onClick={()=>applyPreset(name)}><span className="studio-preset-icon"><ForgeIcon name={PRESET_DETAILS[name][0]}/></span><span><strong>{name}</strong><small>{PRESET_DETAILS[name][1]}</small></span><span className="studio-preset-indicator" aria-hidden="true">{selected?"✓":"✧"}</span></button>})}</div>)}{section("Required foundation","These six fields are the minimum for a playable story.",<Toggle label="Story identity, premise and introduction" description="Title, cover, genre, main prompt, prologue and opening scene" checked locked/>)}{section("Optional systems","Disabled modules are not required to publish; their configuration is retained.",systemGrid())}</>;break
    case "world":content=<>{field("Main prompt","prompt","area",{required:true,placeholder:"Describe the world, its characters, central premise, rules and story direction."})}{section("World settings","Switch on only the systems your world needs. These are synchronized with Settings.",<>{systemGrid()}<Toggle label="18+ audience" description="Marks the world for verified adults. Mature ratings do not bypass provider safeguards." checked={storyAudience(story)==="18+"} onChange={v=>setStoryField("audience",v?"18+":"Everyone")} icon="lock"/></>)}{config.systems.relationships&&section("Relationships","Optional numerical relationship meters and behavior rules.",<>{field("Relationship rules","relationshipRules")}{builder("relationships")}</>)}{config.fields.details&&field("Previously saved story details","details")}{story.world&&storyField("Previously saved world setting","world")}{storyField("World lore","lore")}{storyField("World history","worldHistory")}{field("Magic / power systems","magic")}</>;break
    case "intro":content=<>{storyField("Prologue","prologue","area",{required:true,placeholder:"AI-only background: explain the opening situation, its context and why it is happening."})}{storyField("Opening scene","openingScene","area",{required:true,placeholder:"Write the exact first scene or dialogue the player will read..."})}{field("Starting location","startSituation","text")}{field("Play guide","playGuide")}</>;break
    case "stats":content=<>{config.systems.health&&section("Health",null,<div className="studio-fields">{field("Maximum health","healthMax","number",{min:1,max:1000000})}{field("Starting health","healthStart","number",{min:0})}{field("Recovery per rest","healthRecovery","number",{min:0})}{field("Health rules","healthRules")}</div>)}{config.systems.mana&&section("Mana / energy",null,<div className="studio-fields">{field("Maximum mana","manaMax","number",{min:1})}{field("Starting mana","manaStart","number",{min:0})}{field("Mana rules","manaRules")}</div>)}{config.systems.stats&&<>{builder("stats")}{story.customStats&&storyField("Previously saved stat notes","customStats")}{story.customMeters&&storyField("Previously saved meter notes","customMeters")}</>}{config.systems.progression&&section("Progression",null,<div className="studio-fields">{field("Starting level","levelStart","number",{min:1})}{field("Maximum level","levelMax","number",{min:1})}{field("Starting XP","xpStart","number",{min:0})}{field("Base XP per level","xpPerLevel","number",{min:1,help:"XP needed to reach the next level at level 1."})}{field("Extra XP per level","xpGrowth","number",{min:0,help:"Increase the requirement at each level. Set 0 for fixed XP thresholds."})}{field("Experience, ranks and classes","progressionRules")}</div>)}{config.systems.progression&&section("Skill trees and moveset progression","Link skills by prerequisite name and required level. Use the same skill-tree name to group a moveset.",<>{config.systems.skills?<>{field("Skill tree and unlock rules","skillRules")}{skillTreePreview()}{builder("skills")}</>:<button onClick={()=>setSystem("skills",true)}>Enable skill trees</button>}</>)}<button onClick={()=>setTab("settings")}>Manage enabled stats systems</button></>;break
    case "skills":content=<>{field("Skill tree and unlock rules","skillRules")}{skillTreePreview()}{builder("skills")}{field("Class and rank rules","classRules")}{builder("classes")}{builder("ranks")}</>;break
    case "equipment":content=<>{section("Equipment loadout","Describe the gear allowed for each slot, restrictions and effects. These descriptions do not grant starting items.",<div className="studio-gear-grid">{EQUIPMENT_SLOTS.map(([id,label,icon])=><article className="studio-gear-slot" key={id}><span className="studio-system-icon"><ForgeIcon name={icon}/></span>{field(label,"gear_"+id,"area",{placeholder:"Allowed equipment, requirements, bonuses…",help:"Optional slot rules for the narrator."})}</article>)}</div>)}{field("Equipment slots and durability rules","equipmentRules")}<p className="studio-note">Physical items, ownership, rarity and durability are configured in Inventory. Equipment requires Inventory.</p><button onClick={()=>setTab("inventory")}>Configure equipment items →</button></>;break
    case "economy":content=<>{field("Economy and trading rules","economyRules")}{builder("currencies")}<p className="studio-note">Set buy/sell prices and exact currency names on Inventory items. Trading requires Inventory to be enabled.</p><button onClick={()=>setTab("inventory")}>Configure shop items →</button></>;break
    case "conditions":content=<>{field("Status effects and combat rules","conditionRules")}{builder("conditions")}</>;break
    case "memory":content=<>{field("Long-term memory and journal rules","journalRules")}{field("Individual NPC knowledge rules","npcMemoryRules")}{field("Persistent consequences","consequenceRules")}<p className="studio-note">Enable Story characters for per-NPC memories. NPC memory is private to the narrator; the player sees only public journal entries. Memory is updated on successful AI turns.</p></>;break
    case "combat":content=<>{field("Base damage","combatDamage","number",{min:1,max:1000000})}{field("Guard damage reduction (%)","guardPercent","number",{min:0,max:100})}{field("Successful dodge damage reduction (%)","dodgePercent","number",{min:0,max:100})}{field("Defeat rule","deathRule","select",{options:[["incapacitation","Incapacitation"],["permadeath","Permanent death"],["respawn","Respawn (rule for future engine)"]]})}{field("Combat rules (blocking, dodging, cooldowns)","combatRules")}</>;break
    case "inventory":content=<>{field("Starting inventory (one item per line)","startingInventory")}{builder("items")}{field("Inventory / equipment rules","itemRules")}{field("Crafting rules","craftingRules")}{field("Shop and currency rules","shopRules")}</>;break
    case "quests":content=<>{field("Quest rules","questRules")}{field("Quest branching and rewards","questBranchRules")}{builder("quests")}</>;break
    case "multiplayer":content=<>{field("Action resolution mode","multiplayerMode","select",{options:MODES})}{field("Maximum players","maxPlayers","number",{min:2,max:12})}{toggleField("Player vs player","pvp","Allow combat between players. Requires Combat enabled.")}<Toggle label="Players control only their own characters" checked locked description="Player agency is enforced in the local turn simulator."/><Toggle label="Location-scoped knowledge" checked locked description="Actions and reactions are visible only to players at the scene."/><Toggle label="Nearby NPC reactions" checked={config.fields.npcReactions} onChange={v=>setField("npcReactions",v)} description="Local simulation includes NPCs assigned to the current location." />{field("Multiplayer rules / co-op objectives","multiplayerRules")}<p className="studio-note">Local party testing is available in Multiplayer. Online matchmaking, secure server state and AI adjudication are not connected yet.</p></>;break
    case "media":content=<><MediaLibrary items={story.media||[]} onChange={items=>{if(items.length&&!(story.media||[]).length)setSystem("media",true);setStoryField("media",items)}}/><Toggle label="Enable scene images" checked={!!config.systems.media} onChange={v=>setSystem("media",v)} icon="media"/></>;break
    case "commands":content=<><SlashCommandEditor entries={config.lists.commands} onChange={items=>{if(items.length&&!config.lists.commands.length)setSystem("commands",true);setList("commands",items)}}/><Toggle label="Enable slash commands" checked={!!config.systems.commands} onChange={v=>setSystem("commands",v)} icon="commands"/></>;break
    case "endings":content=<><EndingEditor entries={config.lists.endings} assets={story.endingMedia||[]} onEntries={items=>{if(items.length&&!config.lists.endings.length)setSystem("endings",true);setList("endings",items)}} onAssets={items=>setStoryField("endingMedia",items)}/><Toggle label="Enable endings" checked={!!config.systems.endings} onChange={v=>setSystem("endings",v)} icon="endings"/></>;break
    case "publish":content=<>{field("Hashtags","hashtags","text")}{field("Visibility preference","visibility","select",{options:["Private","Unlisted","Public"]})}{section("Audience rating","Choose who the world is intended for.",<div className="studio-presets">{AUDIENCES.map(rating=><button type="button" key={rating} aria-pressed={storyAudience(story)===rating} className={storyAudience(story)===rating?"is-selected":""} onClick={()=>setStoryField("audience",rating)}><span className="studio-preset-icon"><ForgeIcon name={rating==="18+"?"lock":"world"}/></span><span><strong>{rating}</strong><small>{rating==="18+"?"For verified adults only; provider safeguards still apply.":"General audience · age-appropriate narration."}</small></span></button>)}</div>)}<p className="studio-note">All stories are stored locally for now. Visibility is a saved preference, not an online publication.</p><div className="studio-review"><h3>Required fields</h3>{REQUIRED_WORLD_FIELDS.map(([id,label])=><button key={label} onClick={()=>setTab(id)}>{missing.some(([,m])=>m===label)?"○":"✓"} {label} →</button>)}</div><div className="studio-review"><h3>Enabled systems</h3><p>{CREATOR_SYSTEMS.filter(([id])=>config.systems[id]).map(([,label])=>label).join(" · ")||"None — narrative only"}</p></div></>;break
    default:content=null
  }
  const renderTab=([id,label])=><button role="tab" aria-selected={tab===id} id={`studio-tab-${id}`} aria-controls="studio-panel" key={id} className={tab===id?"active":""} onClick={()=>setTab(id)}><ForgeIcon name={id}/><span>{label}</span>{missing.some(([m])=>m===id)?<span className="studio-star"> ★</span>:TAB_SYSTEMS[id]&&!TAB_SYSTEMS[id].some(k=>config.systems[k])?<span className="studio-off"> Off</span>:null}</button>
  return <main className="df-page studio-page">
    <div className="studio-top"><button className="df-back" onClick={onBack}>← Library</button><div className="studio-top-actions"><button onClick={()=>setPreview(!preview)}>{preview?"Close preview":"Preview"}</button><button onClick={saveDraft}>Save draft</button><button className="studio-primary" onClick={save}>{editingStory?"Save changes":"Create story"}</button></div></div>
    <div className="studio-title"><div className="studio-title-copy"><span className="studio-title-emblem"><ForgeIcon name="forge"/></span><div><h1>{editingStory?"Edit world":"Creator Studio"}</h1><p>{story.title||"Untitled world"} · {CREATOR_SYSTEMS.filter(([id])=>config.systems[id]).length} optional systems enabled</p></div></div><div className="studio-progress"><strong>{REQUIRED_WORLD_FIELDS.length-missing.length} / {REQUIRED_WORLD_FIELDS.length} essentials</strong><progress max={REQUIRED_WORLD_FIELDS.length} value={REQUIRED_WORLD_FIELDS.length-missing.length}/></div></div>
    {loadedDraft&&<p className="studio-note">Restored a saved draft for this world.</p>}
    {legacy&&<button className="studio-legacy" onClick={importPrevious}>Import previous creator draft</button>}
    <div className="studio-navigation">
      <div className="studio-primary-navigation">
        <div className="studio-tabs studio-main-tabs" role="tablist" aria-label="World creation sections">{MAIN_TABS.map(renderTab)}</div>
        <button type="button" className="studio-advanced-toggle" aria-expanded={advancedOpen} aria-controls="studio-advanced-tabs" onClick={toggleAdvanced}>
          <ForgeIcon name="advanced"/><span>Advanced Settings</span><span className="studio-advanced-chevron" aria-hidden="true">⌄</span>
        </button>
      </div>
      {advancedOpen&&<div className="studio-tabs studio-advanced-tabs" id="studio-advanced-tabs" role="tablist" aria-label="Advanced world creation sections">{ADVANCED_TABS.map(renderTab)}</div>}
    </div>
    {notice&&<p role={attempted&&missing.length?"alert":"status"} className="studio-note">{notice}</p>}
    {preview&&<section className="studio-preview">{story.cover&&<img src={story.cover} alt="Story cover"/>}<div><h2>{story.title||"Untitled world"}</h2><p>{genreLabel(story)} · {config.fields.oneLine||story.description}</p><p className="studio-preview-text">{story.openingScene||"No opening scene yet."}</p>{config.fields.playGuide?.trim()&&<><h3>Play guide</h3><p className="studio-preview-text">{config.fields.playGuide}</p></>}</div></section>}
    <div className="studio-panel" role="tabpanel" id="studio-panel" aria-labelledby={`studio-tab-${tab}`}><div className="studio-panel-heading"><div className="studio-panel-title"><span className="studio-panel-icon"><ForgeIcon name={tab}/></span><h2>{TABS.find(([id])=>id===tab)[1]}</h2></div>{systemsForTab&&<button onClick={()=>setTab("settings")}>System settings</button>}</div><p className="studio-note">{TAB_HELP[tab]}</p>{content}<div className="studio-note"><strong>Creator tip:</strong> {TAB_HELP[tab]} Optional fields can be left blank.</div></div>
    <div className="studio-bottom"><button disabled={!previousTab} onClick={()=>previousTab&&setTab(previousTab)}>{advancedTab&&sectionIndex===0?"← Back to main tabs":"← Previous"}</button><button className="studio-primary" onClick={()=>tab==="publish"?save():nextTab&&setTab(nextTab)}>{tab==="publish"?"Save world":advancedTab&&nextTab==="publish"?"Continue to publish →":"Next →"}</button></div>
  </main>
}
