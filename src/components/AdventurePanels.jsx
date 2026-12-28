import {normalizeSlash,sceneId,sceneArt,sceneDescription,imageHint,endingArt} from "../game/creatorTools.js"
import { useEffect, useRef } from "react"
import { xpRequired } from "../game/worldConfig.js"
import ForgeIcon from "./ForgeIcon"
import "./AdventurePanels.css"

import { panelNames } from "./adventurePanelNames"

const format = value => typeof value==="number" ? value.toLocaleString() : String(value ?? "—")
const clamp = n => Math.min(100,Math.max(0,n))
const tone = status => ["Ready","Completed","Equipped","Active","Encountered","On"].includes(status) ? "positive" : ["Cooldown","Unavailable","Off","Ended"].includes(status) ? "caution" : "neutral"
const findNamed = (entries,name) => entries.find(x=>x.name?.trim()===name)
const rarityTone = rarity => (["common","uncommon","rare","epic","legendary"].includes(String(rarity).toLowerCase())?String(rarity).toLowerCase():"common")

function Empty({icon,title,children}) {
  return <div className="df-panel-empty"><span className="df-empty-emblem"><ForgeIcon name={icon}/></span><strong>{title}</strong>{children&&<p>{children}</p>}</div>
}
function Section({title,count,children}) {
  return <div className="df-panel-section"><h4>{title}{count!=null&&<span>{count}</span>}</h4>{children}</div>
}
function Metric({label,value,icon,wide=false}) {
  return <div className={"df-panel-metric"+(wide?" is-wide":"")}><span className="df-metric-label">{icon&&<ForgeIcon name={icon}/>} {label}</span><strong>{format(value)}</strong></div>
}
function Meter({label,value,min=0,max=100,kind="violet"}) {
  const bounded=clamp((Number(value)-min)/Math.max(1,max-min)*100)
  return <div className={"df-panel-meter "+kind}><div><span>{label}</span><strong>{format(value)} <small>/ {format(max)}</small></strong></div><div className="df-panel-meter-track" role="meter" aria-label={label} aria-valuemin={min} aria-valuemax={max} aria-valuenow={Math.min(max,Math.max(min,Number(value)||0))}><span style={{width:bounded+"%"}}/></div></div>
}
function Chip({children,status}) {
  return <span className={"df-panel-chip "+tone(status||children)}>{children}</span>
}
function Entry({icon,title,detail,tag,tagStatus,children,rarity}) {
  return <article className={"df-panel-entry"+(rarity?" rarity-"+rarityTone(rarity):"")}><span className="df-entry-icon"><ForgeIcon name={icon}/></span><div className="df-entry-content"><div className="df-entry-heading"><strong>{title}</strong>{tag!=null&&<Chip status={tagStatus}>{tag}</Chip>}</div>{detail&&<p>{detail}</p>}{children}</div></article>
}
function Action({children,onClick,disabled}) {
  return <button className="df-panel-action" type="button" disabled={disabled} onClick={onClick}>{children}<span aria-hidden="true">↗</span></button>
}
function Timeline({entries,icon,empty}) {
  return entries.length?<ol className="df-panel-timeline">{entries.map((x,i)=><li key={i}><span className="df-timeline-node"><ForgeIcon name={icon}/></span><div><small>Turn {format(x.turn)}</small>{x.name&&<strong>{x.name}</strong>}<p>{x.text}</p></div></li>)}</ol>:<Empty icon={icon} title={empty}/>
}
function Detail({label,children}) {
  return <div className="df-panel-detail"><span>{label}</span><p>{children}</p></div>
}

export function PanelFrame({kind,title,onClose,children,id}) {
  const panelRef=useRef(null)
  useEffect(()=>{
    const panel=panelRef.current,composer=panel?.parentElement
    if(!composer)return
    const fit=()=>panel.style.setProperty("--panel-available",Math.max(75,Math.floor(composer.getBoundingClientRect().top-18))+"px")
    fit()
    const observer=typeof ResizeObserver!=="undefined"?new ResizeObserver(fit):null
    observer?.observe(composer)
    if(composer.parentElement)observer?.observe(composer.parentElement)
    window.addEventListener("resize",fit)
    return ()=>{observer?.disconnect();window.removeEventListener("resize",fit)}
  },[])
  return <section ref={panelRef} id={id} className={"df-game-panel df-forge-panel panel-"+kind} aria-label={title}>
    <div className="df-panel-head"><span className="df-panel-head-emblem"><ForgeIcon name={kind}/></span><h3>{title}</h3><span className="df-panel-head-art" aria-hidden="true"><ForgeIcon name={kind}/></span><button type="button" className="df-panel-close" onClick={onClose} aria-label="Close panel">×</button></div>
    <div className="df-panel-body">{children}</div>
  </section>
}

export function GamePanel({kind,state,config,character,story,onClose,onAction,busy,messages=[]}) {
  const {fields,lists,systems}=config
  const a=state.advanced||{}
  const stats=Object.entries(state.stats||{})
  const inventory=state.inventory||[]
  const items=Object.entries(inventory.reduce((acc,x)=>(acc[x]=(acc[x]||0)+1,acc),Object.create(null)))
  const learned=a.learnedSkills||[]
  const equipped=Object.entries(a.equipment||{})
  const ownedEquipment=lists.items.filter(x=>x.type==="Equipment"&&inventory.includes(x.name))
  const catalog=lists.items.filter(x=>x.currency&&x.price!==""&&x.price!=null)
  const date=String(fields.dateStart||""),time=String(fields.timeStart||"00:00")
  const start=/^\d{4}-\d{2}-\d{2}$/.test(date)&&/^\d{2}:\d{2}$/.test(time)?Date.parse(date+"T"+time+":00Z"):NaN
  const currentClock=Number.isFinite(start)?new Date(start+(state.minutes||0)*60000).toISOString().slice(0,16).replace("T"," "):"Custom calendar"
  const completed=state.completedQuests||[]
  const active=a.activeQuests||[]
  const quests=[...new Set([...lists.quests.map(q=>q.name),...completed,...active].filter(Boolean))]
  const encountered=[...new Set([...(a.knowledge||[]),...lists.npcs.filter(n=>n.name&&state.discovered?.includes(n.name)).map(n=>n.name)])]
  const button=(label,text,disabled=false)=><Action disabled={busy||disabled} onClick={()=>onAction(text)}>{label}</Action>
  const visibleStats=stats.filter(([k])=>!["Mana","Level","XP"].includes(k)&&!k.startsWith("Relationship: "))
  const unlockedIds=[...new Set(messages.flatMap(message=>Array.isArray(message.sceneImages)?message.sceneImages:[]))]
  const unlockedArt=sceneArt(story,unlockedIds)
  const endingImage=state.ending?endingArt(story,state.ending,lists.endings):null
  const relationships=stats.filter(([k])=>k.startsWith("Relationship: "))
  return <PanelFrame kind={kind} title={panelNames[kind]} onClose={onClose} id="df-game-panel">
    {kind==="inventory"&&<>
      <div className="df-panel-metrics"><Metric icon="inventory" label="Total items" value={inventory.length}/><Metric icon="categories" label="Unique items" value={items.length}/></div>
      <Section title="Backpack">{items.length?<div className="df-inventory-tiles">{items.map(([name,count])=>{const item=findNamed(lists.items,name);return <article className={"df-inventory-tile rarity-"+rarityTone(item?.rarity)} key={name}><span className="df-item-quantity">×{count}</span><span className="df-item-emblem"><ForgeIcon name={item?.type==="Equipment"?"equipment":"inventory"}/></span><strong>{name}</strong>{item?.rarity&&<small>{item.rarity}</small>}{item?.type&&<span className="df-item-type">{item.type}</span>}</article>})}</div>:<Empty icon="inventory" title="Your backpack is empty">Items you collect during the adventure will appear here.</Empty>}</Section>
    </>}
    {kind==="skills"&&<>
      <div className="df-panel-metrics df-skill-identity"><Metric icon="skills" label="Class" value={a.className||"Not selected"}/><Metric icon="progression" label="Rank" value={a.rankName||"Unranked"}/></div>
      <Section title="Learned skills" count={learned.length}>{learned.length?<div className="df-panel-list">{learned.map(name=>{const skill=findNamed(lists.skills,name),remaining=Math.max(0,(a.cooldowns?.[name]||0)-state.turn),mana=Number(skill?.mana)||0;const available=!remaining&&(!mana||(systems.mana&&(state.stats?.Mana||0)>=mana));return <Entry key={name} icon="skills" title={name} tag={remaining?remaining+" turns":available?"Ready":"Unavailable"} tagStatus={remaining?"Cooldown":available?"Ready":"Unavailable"}><div className="df-entry-meta">{skill?.branch&&<span>{skill.branch}</span>}{skill?.level!==""&&skill?.level!=null&&<span>Lv. {skill.level}</span>}{mana>0&&<span><ForgeIcon name="mana"/>{mana} mana</span>}{Number(skill?.cooldown)>0&&<span><ForgeIcon name="simulation"/>{skill.cooldown} turns</span>}</div>{available&&button("Use skill","I attempt to use "+name+".")}</Entry>})}</div>:<Empty icon="skills" title="No skills learned yet">Abilities unlocked during play will appear in your skill collection.</Empty>}</Section>
    </>}
    {kind==="skills"&&lists.skills.some(x=>x.name&&!learned.includes(x.name.trim()))&&<Section title="Skill tree · locked abilities"><div className="df-panel-list">{lists.skills.filter(x=>x.name&&!learned.includes(x.name.trim())).map((skill,i)=>{const prerequisite=String(skill.prerequisite||"").trim(),ready=Number(state.stats?.Level||1)>=Number(skill.level||1)&&(!prerequisite||learned.includes(prerequisite));return <Entry key={skill.id||i} icon="skills" title={skill.name} detail={skill.branch||skill.description} tag={ready?"Eligible":"Locked"}><div className="df-entry-meta"><span>Lv. {skill.level||1}</span>{prerequisite&&<span>Requires {prerequisite}</span>}</div>{ready&&button("Attempt unlock","I attempt to unlock "+skill.name+" according to its requirements.")}</Entry>})}</div></Section>}
    {kind==="equipment"&&<>
      <Section title="Equipped gear" count={equipped.length}>{equipped.length?<div className="df-panel-list">{equipped.map(([slot,name])=>{const item=findNamed(lists.items,name);return <Entry key={slot} icon="equipment" title={name} detail={slot} tag={item?.rarity||"Equipped"} rarity={item?.rarity}>{a.durability?.[name]!=null&&<div className="df-entry-meta"><span>Durability: {format(a.durability[name])}</span></div>}</Entry>})}</div>:<Empty icon="equipment" title="No gear equipped">Your equipped weapons and armor will appear here.</Empty>}</Section>
      <Section title="Gear in backpack" count={ownedEquipment.length}>{ownedEquipment.length?<div className="df-panel-list">{ownedEquipment.map(x=><Entry key={x.name} icon="equipment" title={x.name} detail={x.slot} rarity={x.rarity} tag={x.rarity||"Equipment"}>{button("Equip","I equip "+x.name+".")}</Entry>)}</div>:<Empty icon="inventory" title="No equipment owned"/>}</Section>
    </>}
    {kind==="economy"&&<>
      <Section title="Wallet">{Object.keys(a.currencies||{}).length?<div className="df-panel-metrics df-wallet">{Object.entries(a.currencies).map(([name,value])=><Metric key={name} icon="economy" label={name} value={value}/>)}</div>:<Empty icon="economy" title="No currency configured"/>}</Section>
      <Section title="Trade catalog" count={catalog.length}>{catalog.length?<div className="df-panel-list">{catalog.map(x=><Entry key={x.name} icon={x.type==="Equipment"?"equipment":"inventory"} title={x.name} tag={format(x.price)+" "+x.currency} rarity={x.rarity}>{button("Request purchase","I attempt to buy one "+x.name+".")}</Entry>)}</div>:<Empty icon="economy" title="No priced items configured"/>}<p className="df-panel-note">Trading requires an appropriate merchant in the story.</p></Section>
    </>}
    {kind==="stats"&&<>{(systems.health||systems.mana||systems.progression)&&<Section title="Core stats"><div className="df-panel-stat-grid">{systems.health&&<Meter label="Health" kind="hp" value={state.health} max={state.maxHealth}/>} {systems.mana&&<Meter label="Mana" kind="mp" value={state.stats.Mana??0} max={fields.manaMax}/>} {systems.progression&&<><Metric icon="progression" label="Level" value={state.stats.Level??1}/><Meter label="Experience" value={state.stats.XP??0} max={xpRequired(fields,state.stats.Level)}/></>}</div></Section>}<Section title="Attributes" count={visibleStats.length}>{visibleStats.length?<div className="df-panel-stat-grid">{visibleStats.map(([name,value])=>{const def=findNamed(lists.stats,name),min=Number(def?.min),max=Number(def?.max);return typeof value==="number"&&["Bar","Percentage"].includes(def?.type)&&Number.isFinite(min)&&Number.isFinite(max)&&max>min?<Meter key={name} label={name} value={value} min={min} max={max}/>:<Metric key={name} icon="stats" label={name} value={value}/>})}</div>:<Empty icon="stats" title="No custom attributes"/>}</Section></>}
    {kind==="relationships"&&<Section title="Connections" count={relationships.length}>{relationships.length?<div className="df-panel-list">{relationships.map(([name,value])=><article key={name} className="df-relationship-card"><div><span className="df-entry-icon"><ForgeIcon name="relationships"/></span><strong>{name.slice(14)}</strong><span className="df-relationship-value">{Number(value)>0?"+":""}{format(value)}</span></div><div className="df-relationship-track" role="meter" aria-label={name.slice(14)} aria-valuemin={-100} aria-valuemax={100} aria-valuenow={Math.max(-100,Math.min(100,Number(value)||0))}><span style={{left:Math.min(50,clamp((Number(value)+100)/2))+"%",width:Math.abs(clamp((Number(value)+100)/2)-50)+"%"}} className={Number(value)<0?"negative":""}/><i/></div><div className="df-track-labels"><span>−100</span><span>0</span><span>+100</span></div></article>)}</div>:<Empty icon="relationships" title="No relationship meters"/>}</Section>}
    {kind==="memory"&&<><Section title="Recorded memories" count={(a.journal||[]).length}><Timeline icon="memory" entries={(a.journal||[]).slice().reverse()} empty="Your journal is waiting"/></Section><p className="df-panel-note">Private character knowledge is kept separate from this journal.</p></>}
    {kind==="simulation"&&<><div className="df-clock-hero"><span className="df-clock-face"><ForgeIcon name="simulation"/></span><div><span>World date & time</span><strong>{currentClock}</strong><small>{state.location}</small></div></div><div className="df-panel-metrics"><Metric icon="simulation" label="Elapsed time" value={Math.floor((state.minutes||0)/1440)+"d "+Math.floor((state.minutes||0)%1440/60)+"h "+(state.minutes||0)%60+"m"}/><Metric icon="world" label="Starting date" value={fields.dateStart||"Not specified"}/><Metric icon="simulation" label="Starting time" value={fields.timeStart||"Not specified"} wide/></div></>}
    {kind==="worldEvents"&&<><div className="df-world-hero"><span className="df-entry-icon"><ForgeIcon name="worldEvents"/></span><div><small>Current location</small><strong>{state.location}</strong><span>{a.weather||"Weather not established"}</span></div></div><Section title="Known world events" count={(a.worldEvents||[]).length}><Timeline icon="worldEvents" entries={(a.worldEvents||[]).slice().reverse()} empty="No world events recorded"/></Section></>}
    {kind==="quests"&&<><div className="df-panel-metrics"><Metric icon="quests" label="Active" value={quests.filter(x=>active.includes(x)&&!completed.includes(x)).length}/><Metric icon="progression" label="Completed" value={completed.length}/></div><Section title="Quest log" count={quests.length}>{quests.length?<div className="df-panel-list">{quests.map(name=>{const status=completed.includes(name)?"Completed":active.includes(name)?"Active":"Not started";return <Entry key={name} icon="quests" title={name} tag={status}/>})}</div>:<Empty icon="quests" title="No quests configured"/>}</Section></>}
    {kind==="conditions"&&<Section title="Active effects" count={Object.keys(a.conditions||{}).length}>{Object.keys(a.conditions||{}).length?<div className="df-panel-list">{Object.entries(a.conditions).map(([name,until])=><Entry key={name} icon="conditions" title={name} detail={findNamed(lists.conditions,name)?.description} tag={Math.max(0,until-state.turn)+" turns left"} tagStatus="Cooldown"><div className="df-entry-meta">{(()=>{const effect=findNamed(lists.conditions,name);return effect&&<><span>{effect.kind||"Status"}</span>{Number(effect.healthDelta)!==0&&effect.healthDelta&&<span>HP {Number(effect.healthDelta)>0?"+":""}{effect.healthDelta}/turn</span>}{Number(effect.manaDelta)!==0&&effect.manaDelta&&<span>Mana {Number(effect.manaDelta)>0?"+":""}{effect.manaDelta}/turn</span>}{effect.statName&&Number(effect.statDelta)!==0&&effect.statDelta&&<span>{effect.statName} {Number(effect.statDelta)>0?"+":""}{effect.statDelta}/turn</span>}</>})()}</div></Entry>)}</div>:<Empty icon="health" title="No active effects">Temporary status effects will appear here.</Empty>}</Section>}
    {kind==="profile"&&<><div className="df-character-hero">{character.avatar?<img src={character.avatar} alt={character.name}/>:<span className="df-character-initial">{character.name?.trim().slice(0,1).toUpperCase()||"?"}</span>}<div><strong>{character.name}</strong><span>{[character.age&&"Age "+character.age,character.gender].filter(Boolean).join(" · ")}</span><small>{state.location}</small></div></div><div className="df-panel-metrics">{systems.health&&<Meter label="Health" value={state.health} max={state.maxHealth} kind="green"/>}{systems.mana&&<Meter label="Mana" value={state.stats?.Mana??0} max={Number(fields.manaMax)||100} kind="blue"/>}</div>{["abilities","personality","appearance"].filter(k=>character[k]).map(k=><Detail key={k} label={k}>{character[k]}</Detail>)}</>}
    {kind==="combat"&&<><div className="df-panel-metrics"><Metric icon="equipment" label="Guard mitigation" value={fields.guardPercent+"%"}/><Metric icon="combat" label="Dodge mitigation" value={fields.dodgePercent+"%"}/></div><Detail label="Defeat rule">{fields.deathRule}</Detail><Detail label="Combat rules">{fields.combatRules||"World-defined"}</Detail></>}
    {kind==="commands"&&<Section title="Available slash commands" count={lists.commands.length}>{lists.commands.length?<div className="df-panel-list">{lists.commands.map((x,i)=>{const cmd=normalizeSlash(x);return <Entry key={i} icon="commands" title={cmd.command||cmd.name||"Unnamed"} detail={cmd.details}>{cmd.command&&button(cmd.panel?"Open panel · free":"Use command",cmd.command)}</Entry>})}</div>:<Empty icon="commands" title="No slash commands configured"/>}</Section>}
    {kind==="npcs"&&<Section title="Encountered characters" count={encountered.length}>{encountered.length?<div className="df-panel-list">{encountered.map(name=><Entry key={name} icon="npcs" title={name} tag="Encountered"/>)}</div>:<Empty icon="npcs" title="No characters encountered yet"/>}</Section>}
    {kind==="media"&&<><div className="df-world-hero"><span className="df-entry-icon"><ForgeIcon name="media"/></span><div><small>Scene library</small><strong>{unlockedArt.length} / {(story.media||[]).length} unlocked</strong></div></div><Section title="Unlocked scenes">{unlockedArt.length?<div className="df-media-gallery">{unlockedArt.map(image=><figure key={image.id}><img src={image.data} alt={image.name||"Scene"} loading="lazy"/><figcaption>{imageHint(image)||image.name}</figcaption></figure>)}</div>:<Empty icon="media" title="No images unlocked yet">Scene images appear when their matching situation happens.</Empty>}</Section><Section title="Unlock hints">{(story.media||[]).filter((item,index)=>sceneDescription(item)&&!unlockedIds.includes(sceneId(item,index))&&imageHint(item)).map((item,index)=><Entry key={index} icon="lock" title={imageHint(item)} tag="Locked"/>)}</Section></>}
    {kind==="endings"&&<><div className="df-world-hero"><span className="df-entry-icon"><ForgeIcon name="endings"/></span><div><Chip status={state.ending?"Ended":"Active"}>{state.ending?"Ended":"Active"}</Chip><strong>{state.ending||"Adventure ongoing"}</strong></div></div>{endingImage&&<figure className="df-media-gallery"><img src={endingImage.data} alt={endingImage.name}/><figcaption>{endingImage.hint||endingImage.name}</figcaption></figure>}<Section title="Ending hints">{lists.endings.filter(x=>x.hint?.trim()).map((x,i)=><Entry key={i} icon={state.ending===x.name?"endings":"lock"} title={x.hint} tag={state.ending===x.name?"Unlocked":"Locked"}/>)}</Section></>}
    {kind==="multiplayer"&&<><div className="df-world-hero"><span className="df-entry-icon"><ForgeIcon name="multiplayer"/></span><div><small>Session</small><strong>Local adventure</strong></div></div><div className="df-panel-metrics"><Metric icon="multiplayer" label="Player limit" value={fields.maxPlayers}/><Metric icon="simulation" label="Mode" value={fields.multiplayerMode}/></div></>}
    {kind==="mana"&&<div className="df-resource-hero"><span className="df-resource-emblem"><ForgeIcon name="mana"/></span><Meter label="Mana" value={state.stats?.Mana??0} max={Math.max(1,Number(fields.manaMax)||100)} kind="blue"/></div>}
    {kind==="progression"&&<><div className="df-level-hero"><span className="df-resource-emblem"><ForgeIcon name="progression"/></span><div><span>Current level</span><strong>{format(state.stats?.Level??1)}</strong></div></div><Meter label="Experience" value={state.stats?.XP??0} max={xpRequired(fields,state.stats?.Level)}/><div className="df-panel-metrics"><Metric icon="progression" label="Maximum level" value={fields.levelMax}/></div></>}
  </PanelFrame>
}
