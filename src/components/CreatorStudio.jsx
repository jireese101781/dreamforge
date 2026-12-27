import { useState } from "react"
import ForgeIcon from "./ForgeIcon"
import { SYSTEMS, PRESETS, MODES, readWorldConfig, validateWorld } from "../game/worldConfig"
import "./CreatorStudio.css"
import { EXTRA_LISTS } from "../game/advancedSystems"
import CreatorSandbox from "./CreatorSandbox"

const TABS = [
  ["profile","Profile"],["settings","Settings"],["world","World"],["npcs","Characters"],["intro","Intro"],
  ["stats","Stats"],["skills","Skills & ranks"],["combat","Combat"],["conditions","Status effects"],["inventory","Inventory"],["equipment","Equipment"],["economy","Economy"],["relationships","Relationships"],
  ["simulation","Simulation"],["worldEvents","Living world"],["memory","Memory"],["quests","Quests"],["multiplayer","Multiplayer"],["media","Media"],
  ["commands","Commands"],["endings","Endings"],["advanced","Advanced"],["testing","Test lab"],["publish","Publish"]
]
const PRESET_DETAILS={
  "Minimal":["minimal","The essentials, without game systems"],
  "Fantasy RPG":["fantasy","Combat, progression and exploration"],
  "Romance":["romance","Characters, relationships and story"],
  "Shared RPG":["shared","All systems, including multiplayer"]
}
const GENRES=["Action","Romance","Fantasy","Dark Fantasy","Sci-Fi","Horror","Comedy","School","Drama","Mystery","Adventure","Other"]
const TAB_SYSTEMS={skills:["skills"],equipment:["equipment"],economy:["economy"],conditions:["conditions"],memory:["memory"],worldEvents:["worldEvents"],npcs:["npcs"],stats:["health","mana","stats","progression"],combat:["combat"],inventory:["inventory"],relationships:["relationships"],simulation:["simulation"],quests:["quests"],multiplayer:["multiplayer"],media:["media"],commands:["commands"],endings:["endings"]}
const LEGACY_KEY="dreamforge_story_creator_meta_v2"
const blankStory={title:"",genre:"",cover:"",description:"",world:"",tone:"",prologue:"",lore:"",worldHistory:"",rules:"",aiInstructions:"",characterBehavior:"",healthSystem:"",customStats:"",customMeters:"",inventory:"",events:"",media:[]}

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
"Genre":"Sets expectations for the type of adventure.",
"Description":"A public summary to help players decide whether to play.",
"Tone / style":"Describe the mood, e.g. dark, comedic or slow-burn.",
"Story premise / main prompt":"Tell the AI what the story is about, who the player is in this world, and the central situation. This is your main instruction.",
"World / setting":"Describe where the story takes place, its society, technology and everyday environment.",
"World lore":"Explain established facts, cultures, myths and supernatural rules.",
"World history":"Describe important past events that still affect the present.",
"Magic / power systems":"Explain what powers exist, their limits and how they work.",
"Factions / important locations":"Describe important groups and places, if relevant.",
"Prologue":"Background or introductory narrative shown before gameplay begins.",
"Opening scene":"The first playable moment. Describe where the player is, who is present and what is happening. Leave their next action open.",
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
const TAB_HELP={skills:"Define learned abilities, level requirements, mana costs and turn cooldowns. Classes and ranks have level gates.",equipment:"Define slot, rarity and maximum durability on Inventory items. Only owned equipment can be equipped.",economy:"Set named currencies and starting balances. Purchases and sales use configured item prices.",conditions:"Define named conditions and expiration in turns. Describe their effects in the rules.",worldEvents:"Configure weather and major events. The AI simulates them on story turns, not while the game is closed.",memory:"Keep a public journal and private NPC knowledge separately. Important facts can survive older messages, within storage limits.",testing:"Test mechanical events against the current unsaved draft without calling the AI or modifying saves.",profile:"Set up how your story appears to players. Only title and genre are required here.",settings:"Choose a template or enable only the systems you actually need. A simple story does not need combat or stats.",world:"Define the premise and setting. Lore and history are optional; avoid repeating the same information.",npcs:"Define important NPCs and their personalities. You do not need to list every background character.",intro:"The prologue introduces the story; the opening scene is where the player takes control.",stats:"Use only for worlds that need tracked numbers or progression.",combat:"Define damage and defeat mechanics; the AI also considers narrative circumstances.",inventory:"Define possessions and item rules. New items can also be acquired during play.",relationships:"Optional numerical meters; natural NPC relationships still exist without them.",simulation:"Describe time, weather, locations and events. Autonomous schedules are not yet independently simulated.",quests:"Define optional objectives and rewards.",multiplayer:"Local testing only; online multiplayer is not connected.",media:"Attach optional scene art; automatic triggers are not fully connected.",commands:"Define shortcuts for special actions.",endings:"Define possible conclusions; leave blank for open-ended stories.",advanced:"Add special rules only when the main prompt is not enough.",publish:"Review essentials and save locally."}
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

export default function CreatorStudio({editingStory,onSave,onBack}) {
  const draftKey="dreamforge_creator_draft_v3_"+(editingStory?.id??"new")
  const [loadedDraft]=useState(()=>readStored(draftKey))
  const [story,setStory]=useState(()=>({...blankStory,...editingStory,...(loadedDraft?.story||{})}))
  const [config,setConfig]=useState(()=>readWorldConfig(loadedDraft?.story ? {...loadedDraft.story,worldConfig:loadedDraft.config}:editingStory))
  const [tab,setTab]=useState("profile")
  const [notice,setNotice]=useState("")
  const [attempted,setAttempted]=useState(false)
  const [preview,setPreview]=useState(false)
  const [legacy]=useState(()=>readStored(LEGACY_KEY))
  const missing=validateWorld(story,config)
  const setStoryField=(key,value)=>setStory(s=>({...s,[key]:value}))
  const setField=(key,value)=>setConfig(c=>({...c,fields:{...c.fields,[key]:value}}))
  const setSystem=(key,value)=>setConfig(c=>({...c,systems:{...c.systems,[key]:value,...(value&&key==="equipment"?{inventory:true}:{}),...(!value&&key==="inventory"?{equipment:false}:{} )}}))
  const applyPreset=name=>setConfig(c=>({...c,systems:Object.fromEntries(SYSTEMS.map(([id])=>[id,PRESETS[name].includes(id)]))}))
  const storyField=(label,key,type="area",extra={})=><Field key={key} label={label} type={type} value={story[key]} onChange={v=>setStoryField(key,v)} {...extra}/>
  const field=(label,key,type="area",extra={})=><Field key={key} label={label} type={type} value={config.fields[key]} onChange={v=>setField(key,v)} {...extra}/>
  const toggleField=(label,key,description)=><Toggle label={label} description={description} checked={!!config.fields[key]} onChange={v=>setField(key,v)}/>
  function setList(key,items) {setConfig(c=>({...c,lists:{...c.lists,[key]:items}}))}
  function builder(key) {
    const items=config.lists[key]
    return <section className="studio-builder"><div className="studio-heading"><h3>{LIST_TITLES[key]}s</h3><button type="button" onClick={()=>setList(key,[...items,{id:crypto.randomUUID(),name:"",...(key==="stats"?{type:"Number",start:0,min:0,max:100}:{}),...(key==="relationships"?{start:0}:{}),...(key==="items"?{type:"Equipment",quantity:0,price:0,sellPrice:0,durability:100}:{}),...(key==="skills"?{level:1,mana:0,cooldown:0,unlocked:"No"}:{}),...(key==="classes"?{level:1,unlocked:"No"}:{}),...(key==="ranks"?{level:1}:{}),...(key==="conditions"?{duration:1}:{}),...(key==="currencies"?{start:0,max:1000000}:{})}])}>＋ Add {LIST_TITLES[key]}</button></div>
      {items.length===0&&<p className="studio-muted">No entries yet.</p>}
      {items.map((item,index)=><article className="studio-entry" key={item.id??index}><div className="studio-heading"><strong>{item.name||`New ${LIST_TITLES[key]}`}</strong><button type="button" className="studio-remove" onClick={()=>setList(key,items.filter((_,i)=>i!==index))}>Remove</button></div><div className="studio-fields">{LISTS[key].map(([k,name,type,options])=><Field key={k} label={name} type={type} options={options} value={item[k]} onChange={v=>setList(key,items.map((it,i)=>i===index?{...it,[k]:v}:it))}/>)}</div></article>)}
    </section>
  }
  function readImage(file,callback) {
    if(!file || !file.type.startsWith("image/")) return
    if(file.size>5*1024*1024){setNotice("Images must be 5 MB or smaller.");return}
    const reader=new FileReader();reader.onload=()=>callback(reader.result);reader.onerror=()=>setNotice("The image could not be read.");reader.readAsDataURL(file)
  }
  function addMedia(event) {
    const files=Array.from(event.target.files||[])
    files.forEach(file=>readImage(file,data=>setStory(s=>({...s,media:[...(s.media||[]),{id:crypto.randomUUID(),name:file.name,type:file.type,data,trigger:""}]}))))
    event.target.value=""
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
    if(missing.length){setTab(missing[0][0]);setNotice("Complete the purple ★ required fields before creating your world.");return}
    const result={...story,id:editingStory?.id??Date.now(),title:story.title.trim(),category:story.genre,aiInstructions:config.fields.prompt,healthSystem:config.fields.healthRules||story.healthSystem,inventory:config.fields.itemRules||story.inventory,worldConfig:config,createdAt:editingStory?.createdAt??Date.now()}
    if(onSave(result)!==false){try{localStorage.removeItem(draftKey)}catch{/* saved story remains valid */}}
    else setNotice("Story could not be saved. Browser storage may be full.")
  }
  const systemsForTab=TAB_SYSTEMS[tab]
  const off=systemsForTab&&!systemsForTab.some(id=>config.systems[id])
  function section(title,description,content){return <section className="studio-section"><h3>{title}</h3>{description&&<p className="studio-muted">{description}</p>}{content}</section>}
  let content
  if(off) content=<div className="studio-disabled"><h3>This system is disabled</h3><p>Enable only the features your world needs. Existing configuration is kept when you disable a system.</p>{systemsForTab.map(id=><button key={id} onClick={()=>setSystem(id,true)}>Enable {SYSTEMS.find(([k])=>k===id)[1]}</button>)}</div>
  else switch(tab){
    case "profile":content=<>{storyField("Story title","title","text",{required:true,placeholder:"Enter your story title..."})}{storyField("Genre","genre","select",{required:true,options:[["","Select genre"],...new Set([...GENRES,...(story.genre?[story.genre]:[])])]})}<div className="studio-field"><span>Cover image (optional)</span><div className="story-cover-upload">{story.cover?<img className="story-cover-preview" src={story.cover} alt="Story cover"/>:<div className="story-cover-placeholder">✦</div>}<div><input aria-label="Cover image" type="file" accept="image/*" onChange={e=>readImage(e.target.files[0],data=>setStoryField("cover",data))}/><small>1024 × 1535 · up to 5 MB</small>{story.cover&&<button onClick={()=>setStoryField("cover","")}>Remove cover</button>}</div></div></div>{storyField("Description","description")}{storyField("Tone / style","tone","text")}</>;break
    case "settings":content=<>{section("World templates","Choose a starting configuration, then customize each switch. Templates only change enabled systems.",<div className="studio-presets">{Object.keys(PRESETS).map(name=>{const selected=SYSTEMS.every(([id])=>!!config.systems[id]===PRESETS[name].includes(id));return <button key={name} className={selected?"is-selected":""} aria-label={name} aria-pressed={selected} onClick={()=>applyPreset(name)}><span className="studio-preset-icon"><ForgeIcon name={PRESET_DETAILS[name][0]}/></span><span><strong>{name}</strong><small>{PRESET_DETAILS[name][1]}</small></span><span className="studio-preset-indicator" aria-hidden="true">{selected?"✓":"✧"}</span></button>})}</div>)}{section("Required foundation","These four fields are the minimum for a playable story.",<Toggle label="Story identity, premise and prologue" description="Title, genre, main story prompt and prologue" checked locked/>)}{section("Optional systems","Disabled modules are not required to publish; their configuration is retained.",<div className="studio-system-grid">{SYSTEMS.map(([id,label,description])=><Toggle key={id} icon={id} label={label} description={description} checked={!!config.systems[id]} onChange={v=>setSystem(id,v)}/>)}</div>)}</>;break
    case "world":content=<>{field("Story premise / main prompt","prompt","area",{required:true,placeholder:"What should the narrator know about this story?"})}{config.fields.details&&field("Previously saved story details","details")}{storyField("World / setting","world")}{storyField("World lore","lore")}{storyField("World history","worldHistory")}{field("Magic / power systems","magic")}{field("Factions / important locations","factions")}</>;break
    case "npcs":content=<>{storyField("General NPC behavior","characterBehavior")}{builder("npcs")}</>;break
    case "intro":content=<>{storyField("Prologue","prologue","area",{required:true})}{storyField("Opening scene","openingScene","area",{placeholder:"The first moment the player can act..."})}{field("Starting location","startSituation","text")}{field("Play guide","playGuide")}</>;break
    case "stats":content=<>{config.systems.health&&section("Health",null,<div className="studio-fields">{field("Maximum health","healthMax","number",{min:1,max:1000000})}{field("Starting health","healthStart","number",{min:0})}{field("Recovery per rest","healthRecovery","number",{min:0})}{field("Health rules","healthRules")}</div>)}{config.systems.mana&&section("Mana / energy",null,<div className="studio-fields">{field("Maximum mana","manaMax","number",{min:1})}{field("Starting mana","manaStart","number",{min:0})}{field("Mana rules","manaRules")}</div>)}{config.systems.stats&&<>{builder("stats")}{story.customStats&&storyField("Previously saved stat notes","customStats")}{story.customMeters&&storyField("Previously saved meter notes","customMeters")}</>}{config.systems.progression&&section("Progression",null,<div className="studio-fields">{field("Starting level","levelStart","number",{min:1})}{field("Maximum level","levelMax","number",{min:1})}{field("Experience, ranks and classes","progressionRules")}</div>)}<button onClick={()=>setTab("settings")}>Manage enabled stats systems</button></>;break
    case "skills":content=<>{field("Skill tree and unlock rules","skillRules")}{builder("skills")}{field("Class and rank rules","classRules")}{builder("classes")}{builder("ranks")}</>;break
    case "equipment":content=<>{field("Equipment slots and durability rules","equipmentRules")}<p className="studio-note">Configure equipment items (including slots, rarity and durability) in Inventory. Equipment requires inventory.</p><button onClick={()=>setTab("inventory")}>Configure equipment items →</button></>;break
    case "economy":content=<>{field("Economy and trading rules","economyRules")}{builder("currencies")}<p className="studio-note">Set buy/sell prices and exact currency names on Inventory items. Trading requires Inventory to be enabled.</p><button onClick={()=>setTab("inventory")}>Configure shop items →</button></>;break
    case "conditions":content=<>{field("Status effects and combat rules","conditionRules")}{builder("conditions")}</>;break
    case "memory":content=<>{field("Long-term memory and journal rules","journalRules")}{field("Individual NPC knowledge rules","npcMemoryRules")}{field("Persistent consequences","consequenceRules")}<p className="studio-note">Enable Story characters for per-NPC memories. NPC memory is private to the narrator; the player sees only public journal entries. Memory is updated on successful AI turns.</p></>;break
    case "worldEvents":content=<>{field("Background events and faction simulation","worldEventRules")}{field("Starting weather","startingWeather","text")}{field("Calendar and season rules","calendarRules")}{builder("worldEvents")}</>;break
    case "testing":content=<CreatorSandbox story={{...story,worldConfig:config}}/>;break
    case "combat":content=<>{field("Base damage","combatDamage","number",{min:1,max:1000000})}{field("Guard damage reduction (%)","guardPercent","number",{min:0,max:100})}{field("Successful dodge damage reduction (%)","dodgePercent","number",{min:0,max:100})}{field("Defeat rule","deathRule","select",{options:[["incapacitation","Incapacitation"],["permadeath","Permanent death"],["respawn","Respawn (rule for future engine)"]]})}{field("Combat rules (blocking, dodging, cooldowns)","combatRules")}</>;break
    case "inventory":content=<>{field("Starting inventory (one item per line)","startingInventory")}{builder("items")}{field("Inventory / equipment rules","itemRules")}{field("Crafting rules","craftingRules")}{field("Shop and currency rules","shopRules")}</>;break
    case "relationships":content=<>{field("Relationship rules","relationshipRules")}{builder("relationships")}</>;break
    case "simulation":content=<>{field("Starting date","dateStart","text")}{field("Starting time","timeStart","text")}{field("Time / world simulation rules","simulationRules")}{field("Weather rules","weatherRules")}{field("NPC schedules","npcSchedules")}{field("Travel and calendar rules","travelRules")}{storyField("Events and triggers","events")}{builder("locations")}</>;break
    case "quests":content=<>{field("Quest rules","questRules")}{field("Quest branching and rewards","questBranchRules")}{builder("quests")}</>;break
    case "multiplayer":content=<>{field("Action resolution mode","multiplayerMode","select",{options:MODES})}{field("Maximum players","maxPlayers","number",{min:2,max:12})}{toggleField("Player vs player","pvp","Allow combat between players. Requires Combat enabled.")}<Toggle label="Players control only their own characters" checked locked description="Player agency is enforced in the local turn simulator."/><Toggle label="Location-scoped knowledge" checked locked description="Actions and reactions are visible only to players at the scene."/><Toggle label="Nearby NPC reactions" checked={config.fields.npcReactions} onChange={v=>setField("npcReactions",v)} description="Local simulation includes NPCs assigned to the current location." />{field("Multiplayer rules / co-op objectives","multiplayerRules")}<p className="studio-note">Local party testing is available in Multiplayer. Online matchmaking, secure server state and AI adjudication are not connected yet.</p></>;break
    case "media":content=<>{field("Future scene image style","imagePrompt")}{field("Future character voice direction","voiceStyle")}{field("Future ambience / music direction","ambienceStyle")}{field("Future video scene direction","videoPrompt")}<p className="studio-note">These are saved creative preferences only. AI picture, video, voice and music generation are not connected.</p><label className="studio-field"><span>Scene images (max 5 MB each)</span><input type="file" accept="image/*" multiple onChange={addMedia}/></label><div className="media-grid">{(story.media||[]).map(item=><div className="media-item" key={item.id}><img src={item.data} alt={item.name}/><strong>{item.name}</strong><Field label="Appearance trigger" value={item.trigger} onChange={v=>setStory(s=>({...s,media:s.media.map(it=>it.id===item.id?{...it,trigger:v}:it)}))}/><button onClick={()=>setStory(s=>({...s,media:s.media.filter(it=>it.id!==item.id)}))}>Remove</button></div>)}</div></>;break
    case "commands":content=<>{field("Command rules","commandRules")}{builder("commands")}</>;break
    case "endings":content=<>{field("Ending rules","endingRules")}{builder("endings")}</>;break
    case "advanced":content=<>{storyField("Core story rules","rules")}{field("Narration style","narrationStyle")}{field("Memory and knowledge rules","memoryRules")}<p className="studio-note">Narrative instructions are sent to the AI. Some advanced mechanics remain narrator-driven.</p></>;break
    case "publish":content=<>{field("Hashtags","hashtags","text")}{field("Visibility preference","visibility","select",{options:["Private","Unlisted","Public"]})}<p className="studio-note">All stories are stored locally for now. Visibility is a saved preference, not an online publication.</p><div className="studio-review"><h3>Required fields</h3>{[["profile","Story title"],["profile","Genre"],["world","Story premise / main prompt"],["intro","Prologue"]].map(([id,label])=><button key={label} onClick={()=>setTab(id)}>{missing.some(([,m])=>m===label)?"○":"✓"} {label} →</button>)}</div><div className="studio-review"><h3>Enabled systems</h3><p>{SYSTEMS.filter(([id])=>config.systems[id]).map(([,label])=>label).join(" · ")||"None — narrative only"}</p></div></>;break
    default:content=null
  }
  return <main className="df-page studio-page">
    <div className="studio-top"><button className="df-back" onClick={onBack}>← Library</button><div className="studio-top-actions"><button onClick={()=>setPreview(!preview)}>{preview?"Close preview":"Preview"}</button><button onClick={saveDraft}>Save draft</button><button className="studio-primary" onClick={save}>{editingStory?"Save changes":"Create story"}</button></div></div>
    <div className="studio-title"><div className="studio-title-copy"><span className="studio-title-emblem"><ForgeIcon name="forge"/></span><div><h1>{editingStory?"Edit world":"Creator Studio"}</h1><p>{story.title||"Untitled world"} · {SYSTEMS.filter(([id])=>config.systems[id]).length} optional systems enabled</p></div></div><div className="studio-progress"><strong>{4-missing.length} / 4 essentials</strong><progress max="4" value={4-missing.length}/></div></div>
    {loadedDraft&&<p className="studio-note">Restored a saved draft for this world.</p>}
    {legacy&&<button className="studio-legacy" onClick={importPrevious}>Import previous creator draft</button>}
    <div className="studio-tabs" role="tablist" aria-label="World creation sections">{TABS.map(([id,label])=><button role="tab" aria-selected={tab===id} id={`studio-tab-${id}`} aria-controls="studio-panel" key={id} className={tab===id?"active":""} onClick={()=>setTab(id)}><ForgeIcon name={id}/><span>{label}</span>{missing.some(([m])=>m===id)?<span className="studio-star"> ★</span>:TAB_SYSTEMS[id]&&!TAB_SYSTEMS[id].some(k=>config.systems[k])?<span className="studio-off"> Off</span>:null}</button>)}</div>
    {notice&&<p role={attempted&&missing.length?"alert":"status"} className="studio-note">{notice}</p>}
    {preview&&<section className="studio-preview">{story.cover&&<img src={story.cover} alt="Story cover"/>}<div><h2>{story.title||"Untitled world"}</h2><p>{story.genre} · {config.fields.oneLine||story.description}</p><p className="studio-preview-text">{story.prologue||"No opening scene yet."}</p></div></section>}
    <div className="studio-panel" role="tabpanel" id="studio-panel" aria-labelledby={`studio-tab-${tab}`}><div className="studio-panel-heading"><div className="studio-panel-title"><span className="studio-panel-icon"><ForgeIcon name={tab}/></span><h2>{TABS.find(([id])=>id===tab)[1]}</h2></div>{systemsForTab&&<button onClick={()=>setTab("settings")}>System settings</button>}</div><p className="studio-note">{TAB_HELP[tab]}</p>{content}<div className="studio-note"><strong>Creator tip:</strong> {TAB_HELP[tab]} Optional fields can be left blank.</div></div>
    <div className="studio-bottom"><button disabled={tab===TABS[0][0]} onClick={()=>setTab(TABS[Math.max(0,TABS.findIndex(([id])=>id===tab)-1)][0])}>← Previous</button><button className="studio-primary" onClick={()=>tab==="publish"?save():setTab(TABS[TABS.findIndex(([id])=>id===tab)+1][0])}>{tab==="publish"?"Save world":"Next →"}</button></div>
  </main>
}
