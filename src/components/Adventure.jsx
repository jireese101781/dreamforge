import { useEffect, useRef, useState } from "react"
import "./Adventure.css"
import ForgeIcon from "./ForgeIcon"
import { readTurnState } from "../game/storyTurn"
import { readWorldConfig } from "../game/worldConfig"

function readAdventureState(storyId, characterId) {
  try {
    const progress = JSON.parse(localStorage.getItem(`dreamforge_progress_${storyId}`) || "null")
    const state = String(progress?.characterId)===String(characterId) && progress?.state ? progress.state : JSON.parse(localStorage.getItem(`dreamforge_state_${storyId}_${characterId}`) || "null")
    if (state && Number.isFinite(state.health) && Number.isFinite(state.maxHealth)) return state
  } catch {
    // The interface should still render if a local save is unreadable.
  }
  return null
}

function Portrait({ character, className = "" }) {
  return character.avatar
    ? <img className={`df-portrait ${className}`} src={character.avatar} alt={character.name} />
    : <span className={`df-portrait df-portrait-fallback ${className}`} aria-hidden="true">{character.name?.trim().slice(0, 1).toUpperCase() || "?"}</span>
}

function HudMeter({label,icon,value,max,kind}) {
  const percent=Math.max(0,Math.min(100,Number(value||0)/Math.max(1,Number(max)||1)*100))
  return <div className={"df-hud-meter "+kind}><div className="df-hud-label"><ForgeIcon name={icon}/><span>{label}</span><strong>{value ?? 0} / {max}</strong></div><div className="df-hud-track" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={Number(max)||1} aria-valuenow={Number(value)||0}><div style={{width:percent+"%"}}/></div></div>
}
const panelNames={memory:"Adventure journal",skills:"Skills and ranks",equipment:"Equipment",economy:"Currency and shops",conditions:"Status effects",worldEvents:"Living world",inventory:"Inventory",stats:"Character stats",simulation:"World time",quests:"Quests",relationships:"Relationships",profile:"Character",combat:"Combat",commands:"Commands",endings:"Adventure status",npcs:"World characters",media:"Scene media",multiplayer:"Multiplayer",mana:"Mana",progression:"Progression"}
function GamePanel({kind,state,config,character,story,onClose,onAction,busy}) {
  const {fields,lists}=config
  const advanced=state.advanced||{}
  const stats=Object.entries(state.stats||{})
  const items=Object.entries((state.inventory||[]).reduce((a,x)=>(a[x]=(a[x]||0)+1,a),Object.create(null)))
  const rows=(entries,empty="Nothing recorded yet.")=>entries.length?<dl className="df-game-panel-rows">{entries.map(([k,v],i)=><div key={i}><dt>{k}</dt><dd>{String(v)}</dd></div>)}</dl>:<p>{empty}</p>
  const action=(label,text)=><button className="df-panel-action" type="button" disabled={busy} onClick={()=>onAction(text)}>{label}</button>
  const date=String(fields.dateStart||""),time=String(fields.timeStart||"00:00")
  const start=/^\d{4}-\d{2}-\d{2}$/.test(date)&&/^\d{2}:\d{2}$/.test(time)?Date.parse(date+"T"+time+":00Z"):NaN
  const currentClock=Number.isFinite(start)?new Date(start+(state.minutes||0)*60000).toISOString().slice(0,16).replace("T"," "):"Custom calendar"
  const named=(list,empty)=>rows(list.map(x=>[x.name||"Unnamed",x.description||x.details||""]),empty)
  return <section className="df-game-panel" aria-label={panelNames[kind]}><header><ForgeIcon name={kind}/><h3>{panelNames[kind]}</h3><button type="button" onClick={onClose} aria-label="Close panel">×</button></header>
  {kind==="inventory"&&rows(items,"Your inventory is empty.")}
  {kind==="memory"&&<>{rows((advanced.journal||[]).slice().reverse().map(x=>["Turn "+x.turn,x.text]),"No public memories logged yet.")}<p>Private character knowledge is kept separate from this journal.</p></>}
  {kind==="skills"&&<>{rows([["Class",advanced.className||"Not selected"],["Rank",advanced.rankName||"Unranked"]])}<h4>Learned skills</h4>{rows((advanced.learnedSkills||[]).map(name=>[name,(advanced.cooldowns?.[name]||0)>state.turn?((advanced.cooldowns[name]-state.turn)+" turns cooldown"):"Ready"]),"No skills learned.")}<div className="df-panel-actions">{(advanced.learnedSkills||[]).filter(name=>(advanced.cooldowns?.[name]||0)<=state.turn).map(name=><span key={name}>{action("Use "+name,"I attempt to use "+name+".")}</span>)}</div></>}
  {kind==="equipment"&&<>{rows(Object.entries(advanced.equipment||{}).map(([slot,name])=>[slot,name+" · "+(advanced.durability?.[name]??"—")+" durability"]),"Nothing equipped.")}<h4>Equipment in inventory</h4>{rows(lists.items.filter(x=>x.type==="Equipment"&&state.inventory.includes(x.name)).map(x=>[x.name,[x.rarity,x.slot].filter(Boolean).join(" · ")||"Equipment"]),"No equipment owned.")}<div className="df-panel-actions">{lists.items.filter(x=>x.type==="Equipment"&&state.inventory.includes(x.name)).map(x=><span key={x.name}>{action("Equip "+x.name,"I equip "+x.name+".")}</span>)}</div></>}
  {kind==="economy"&&<>{rows(Object.entries(advanced.currencies||{}),"No currency configured.")}<h4>Trade catalog</h4>{rows(lists.items.filter(x=>x.currency&&x.price!==""&&x.price!=null).map(x=>[x.name,x.price+" "+x.currency+" · buy"]),"No priced items configured.")}<p>Ask to trade in a scene with an appropriate merchant.</p><div className="df-panel-actions">{lists.items.filter(x=>x.currency&&x.price!==""&&x.price!=null).map(x=><span key={x.name}>{action("Buy "+x.name,"I attempt to buy one "+x.name+".")}</span>)}</div></>}
  {kind==="conditions"&&rows(Object.entries(advanced.conditions||{}).map(([name,until])=>[name,Math.max(0,until-state.turn)+" turns"]),"No active effects.")}
  {kind==="worldEvents"&&<>{rows([["Weather",advanced.weather||"Not established"],["Location",state.location]])}<h4>Known world events</h4>{rows((advanced.worldEvents||[]).slice().reverse().map(x=>[x.name,x.text]),"Nothing recorded yet.")}</>}
  {kind==="stats"&&rows(stats.filter(([k])=>!["Mana","Level","XP"].includes(k)&&!k.startsWith("Relationship: ")))}
  {kind==="relationships"&&rows(stats.filter(([k])=>k.startsWith("Relationship: ")).map(([k,v])=>[k.slice(14),v]))}
  {kind==="simulation"&&rows([["Location",state.location],["Starting date",fields.dateStart||"Not specified"],["Starting time",fields.timeStart||"Not specified"],["World date/time",currentClock],["Elapsed",Math.floor((state.minutes||0)/1440)+"d "+Math.floor((state.minutes||0)%1440/60)+"h "+(state.minutes||0)%60+"m"]])}
  {kind==="quests"&&rows([...lists.quests.map(q=>[q.name,(state.completedQuests||[]).includes(q.name)?"Completed":(advanced.activeQuests||[]).includes(q.name)?"Active":"Not started"]),...(state.completedQuests||[]).filter(n=>!lists.quests.some(q=>q.name===n)).map(n=>[n,"Completed"])],"No quests configured.")}
  {kind==="profile"&&<><div className="df-panel-profile"><Portrait character={character}/><strong>{character.name}</strong></div>{rows([["Location",state.location],...["age","gender","abilities","personality","appearance"].filter(k=>character[k]).map(k=>[k,character[k]])])}</>}
  {kind==="combat"&&rows([["Rules",fields.combatRules||"World-defined"],["Defeat",fields.deathRule],["Guard mitigation",fields.guardPercent+"%"],["Dodge mitigation",fields.dodgePercent+"%"]])}
  {kind==="commands"&&named(lists.commands,"No commands configured.")}
  {kind==="npcs"&&rows([...new Set([...(advanced.knowledge||[]),...lists.npcs.filter(n=>n.name&&state.discovered?.includes(n.name)).map(n=>n.name)])].map(name=>[name,"Encountered"]),"No characters recorded as discovered.")}
  {kind==="media"&&<p>{(story.media||[]).length} scene assets configured. Automatic triggers and AI scene generation are not connected yet.</p>}
  {kind==="endings"&&<p>{state.ending||"Adventure ongoing."}</p>}
  {kind==="multiplayer"&&rows([["Mode",fields.multiplayerMode],["Player limit",fields.maxPlayers],["Session","Local adventure"]])}
  {kind==="mana"&&rows([["Mana",state.stats?.Mana??0],["Maximum",fields.manaMax]])}
  {kind==="progression"&&rows([["Level",state.stats?.Level??1],["XP",state.stats?.XP??0],["Maximum level",fields.levelMax]])}
  </section>
}

export function PrologueScreen({ story, character, onBegin, onBack }) {
  return (
    <main className="play-page df-prologue">
      <button className="df-adventure-back" onClick={onBack}>← Change Character</button>
      <article className="df-prologue-card">
        <div className="df-prologue-hero">
          <div className="df-prologue-cover">
            {story.cover
              ? <img src={story.cover} alt={story.title} className="play-story-cover" />
              : <div className="df-prologue-cover-fallback" aria-hidden="true">✦</div>}
          </div>
          <div className="df-prologue-title">
            <span className="df-adventure-label">{story.genre}</span>
            <h1>{story.title}</h1>
            {story.description && <p>{story.description}</p>}
            <div className="player-intro df-prologue-player">
              <Portrait character={character} />
              <div><span>Playing as</span><strong>{character.name}</strong></div>
            </div>
          </div>
        </div>
        <section className="prologue-story df-prologue-reading">
          <h2>Prologue</h2>
          <p>{story.prologue}</p>
          <button className="begin-adventure-button" onClick={onBegin}>Begin Adventure →</button>
        </section>
      </article>
    </main>
  )
}

function RoleplayText({ text, player }) {
  const renderInline = value => value.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g).map((part,i)=>{
    if(part.startsWith("**")&&part.endsWith("**")&&part.length>4) return <strong key={i}>{part.slice(2,-2)}</strong>
    if(part.startsWith("*")&&part.endsWith("*")&&part.length>2) return <span key={i} style={{color:"#a3a6ac",fontWeight:400,fontStyle:"normal"}}>{part.slice(1,-1)}</span>
    return <span key={i}>{part}</span>
  })
  if(player) return <>{renderInline(String(text||""))}</>
  return <div style={{display:"flex",flexDirection:"column",gap:"1em"}}>{String(text||"").split(/\n\s*\n/).filter(p=>p.trim()).map((part,i)=>{
    const block=part.trim()
    const speech=block.match(/^\*\*([^*]+?:)\*\*\s*([\s\S]+)$/) || block.match(/^([^:\n*]{1,60}:)\s*("[\s\S]+|“[\s\S]+)$/)
    if(speech) return <div key={i} className="df-dialogue-block">{speech[1]} {speech[2]}</div>
    return <div key={i} className="df-action-block">{renderInline(block)}</div>
  })}</div>
}

const actions = [
  ["Observe", "I look around."],
  ["Speak", "I speak to someone nearby."],
  ["Rest", "I rest for a moment."],
  ["Inventory", "I check my inventory."]
]

export function StoryGame({ story, character, messages, coins, onSend, onRevise, onExit }) {
  const [input, setInput] = useState("")
  const [menu,setMenu]=useState(null)
  const [editing,setEditing]=useState(null)
  const [draft,setDraft]=useState("")
  const [gamePanel,setGamePanel]=useState(null)
  const [suggestOpen,setSuggestOpen]=useState(false)
  const [suggestions,setSuggestions]=useState([])
  const [suggestStatus,setSuggestStatus]=useState("")
  const [mode,setMode] = useState("ai")
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState("")
  const sendLock=useRef(false)
  const transcript = useRef(null)
  const inputRef = useRef(null)
  const pinnedToEnd = useRef(true)
  const state = readTurnState(story,readAdventureState(story.id, character.id))
  const config = readWorldConfig(story)
  const {systems,fields} = config
  const ended = (systems.endings && !!state?.ending) || (systems.health && readWorldConfig(story).fields.deathRule==="permadeath" && state?.health===0)
  const canSend = !busy && !ended && coins > 0 && input.trim().length > 0

  useEffect(() => {
    const element = transcript.current
    if (element) {
      element.scrollTop = element.scrollHeight
      pinnedToEnd.current = true
    }
  }, [messages])

  useEffect(() => {
    const element = transcript.current
    if (!element || typeof ResizeObserver === "undefined") return
    const trackScroll = () => {
      pinnedToEnd.current = element.scrollHeight - element.clientHeight - element.scrollTop < 24
    }
    const observer = new ResizeObserver(() => {
      if (pinnedToEnd.current) element.scrollTop = element.scrollHeight
    })
    element.addEventListener("scroll", trackScroll, { passive: true })
    observer.observe(element)
    return () => {
      observer.disconnect()
      element.removeEventListener("scroll", trackScroll)
    }
  }, [])

  useEffect(()=>{
    if(!suggestOpen || busy || ended || mode!=="ai") return
    const controller=new AbortController()
    setSuggestions([])
    setSuggestStatus("Generating possibilities…")
    fetch("/api/story/suggestions",{method:"POST",headers:{"Content-Type":"application/json"},signal:controller.signal,body:JSON.stringify({story:Object.fromEntries(Object.entries(story).filter(([k])=>!["cover","media"].includes(k))),character:Object.fromEntries(Object.entries(character).filter(([k])=>k!=="avatar")),state,messages:messages.slice(-8).map(m=>({type:m.type,text:m.text}))})})
      .then(async res=>{const data=await res.json().catch(()=>null);if(!res.ok) throw new Error(data?.error||"Restart npm run ai and retry.");return data})
      .then(data=>{if(!controller.signal.aborted){setSuggestions(data.options);setSuggestStatus("")}})
      .catch(e=>{if(!controller.signal.aborted)setSuggestStatus(e.message+" Toggle the star to retry.")})
    return ()=>controller.abort()
  },[suggestOpen,busy,ended,mode,messages])

  useEffect(()=>{const field=inputRef.current;if(field){field.style.height="auto";field.style.height=Math.min(field.scrollHeight,180)+"px"}},[input])

  async function sendMessage(continuing=false) {
    if (!(continuing ? !busy&&!ended&&coins>0&&mode==="ai" : canSend) || editing!==null || sendLock.current) return
    sendLock.current=true
    setBusy(true)
    setError("")
    try {
      if (await onSend(continuing?"":input.trim(),mode,continuing) !== false) {
        if(!continuing)setInput("")
        setSuggestOpen(false)
        inputRef.current?.focus()
      }
    } catch(err) {
      setError(err?.message || "Could not complete the turn. Your action is still here.")
    } finally {
      sendLock.current=false
      setBusy(false)
    }
  }

  function handleKeyDown(event) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      sendMessage()
    }
  }

  function markAction() {
    const field = inputRef.current
    if (!field || busy || ended) return
    const start = field.selectionStart
    const end = field.selectionEnd
    if (input.length + 2 > 6000) return
    setInput(input.slice(0,start) + "*" + input.slice(start,end) + "*" + input.slice(end))
    requestAnimationFrame(() => {
      field.focus()
      field.setSelectionRange(start + 1, end + 1)
    })
  }

  function chooseAction(text) {
    setInput("*" + text + "*")
    inputRef.current?.focus()
  }

  return (
    <main className="story-game df-adventure">
      <header className="story-game-header df-adventure-header">
        <div className="df-adventure-brand">
          <span className="df-adventure-emblem" aria-hidden="true">✦</span>
          <div className="df-adventure-title"><h1>{story.title}</h1><span>{story.genre} · Playing as {character.name}</span></div>
        </div>
        <div className="df-adventure-controls">
          <span className="df-game-coins" title="One coin per action" aria-label={`${coins} coins remaining`}><span className="df-currency-icon" aria-hidden="true"><ForgeIcon name="forge"/></span>{coins}</span>
          <button className="df-exit-button" disabled={busy} onClick={onExit}>Exit <span aria-hidden="true">↗</span></button>
        </div>
      </header>
      <div className="df-adventure-body df-rpg-body">
        <div className="df-adventure-reader">
          {(systems.health||systems.mana||systems.progression)&&<div className="df-rpg-hud"><div>{systems.health&&<HudMeter label="Health" icon="health" value={state.health} max={state.maxHealth} kind="hp"/>}</div><div className="df-hud-level">{systems.progression&&<><strong>LEVEL {state.stats.Level??1}</strong><div className="df-hud-track"><div style={{width:(state.stats.XP||0)+"%"}}/></div><small>{state.stats.XP||0} / 100 XP</small></>}</div><div>{systems.mana&&<HudMeter label="Mana" icon="mana" value={state.stats.Mana} max={fields.manaMax} kind="mp"/>}</div></div>}
          <div className="df-reader-top">
            <h2>Adventure log</h2>
            <span className="df-storage-note">Saved on this device</span>
          </div>
          <div ref={transcript} className="story-game-content df-adventure-log" role="log" aria-label="Adventure narration" tabIndex={0}>
            <div className="df-log-inner">
              {messages.map((message, index) => {
                const player = message.type === "player"
                return (
                  <article key={`${message.id}-${index}`} className={`story-message ${player ? "player-message" : "ai-message"}`}>
                    <div className="df-message-header">
                      {player ? <Portrait character={character} className="df-message-portrait" /> : <span className="df-narrator-mark" aria-hidden="true">✦</span>}
                      <span className="message-name">{player ? character.name : index === 0 ? "Prologue" : "Narrator"}</span>
                    </div>
                    {editing===index?<div className="df-message-editor"><textarea aria-label="Edit message" value={draft} maxLength={16000} onChange={e=>setDraft(e.target.value)}/><button type="button" disabled={busy||!draft.trim()} onClick={()=>{try{if(onRevise(index,draft.trim())){setEditing(null);setSuggestOpen(false)}}catch(e){setError(e.message)}}}>Save changes</button><button type="button" onClick={()=>setEditing(null)}>Cancel</button></div>:<div className="message-text" style={{whiteSpace:"pre-wrap"}}><RoleplayText text={message.text} player={player}/></div>}
                    {message.receipts?.length>0 && <ul className="df-turn-receipts" aria-label="Gameplay changes">{message.receipts.map((receipt,i)=><li key={i}>{receipt}</li>)}</ul>}
                    <div className="df-message-tools">
                      <button type="button" aria-label="Message options" aria-expanded={menu===index} disabled={busy} onClick={()=>setMenu(menu===index?null:index)}>⋯</button>
                      {menu===index&&<div className="df-message-menu">
                        <button type="button" onClick={()=>{setEditing(index);setDraft(message.text);setMenu(null)}}>Edit</button>
                        <button type="button" onClick={async()=>{try{await navigator.clipboard.writeText(message.text);setMenu(null)}catch{setError("Could not copy message.")}}}>Copy</button>
                        <button type="button" onClick={()=>{try{onRevise(index,null);setMenu(null);setSuggestOpen(false)}catch(e){setError(e.message)}}}>Delete</button>
                      </div>}
                    </div>
                  </article>
                )
              })}
            </div>
          </div>
          <div className="df-composer">
            <div className="df-engine-row">
              <label>Story engine <select aria-label="Story engine" value={mode} disabled={busy} onChange={e=>{setMode(e.target.value);setError("")}}><option value="ai">AI narrator</option><option value="local">Offline test mode</option></select></label>

              <button type="button" className="df-continue" disabled={busy||ended||coins<=0||editing!==null||mode!=="ai"} onClick={()=>sendMessage(true)}>Continue generating</button>
            </div>
            {busy&&<div className="df-narrator-progress" role="status">✦ Dreamforge is weaving the next scene…</div>}
            {error&&<div className="df-turn-error" role="alert">{error}</div>}
            {ended&&<div className="df-turn-error" role="status">This adventure has ended.</div>}
            <div className="df-action-shortcuts df-tech-tools" aria-label="Chat tools">
              <button type="button" title="Format action" aria-label="Format action" disabled={busy||ended} onMouseDown={e=>e.preventDefault()} onClick={markAction}>✱</button>
              <button type="button" title="AI suggestions" aria-label="AI suggestions" aria-pressed={suggestOpen} disabled={busy||ended||mode!=="ai"} onClick={()=>setSuggestOpen(v=>!v)}>✦</button>
              {["inventory","equipment","economy","stats","skills","simulation","worldEvents","quests","relationships","memory","mana","progression","combat","conditions","npcs","media","commands","endings","multiplayer","profile"].filter(k=>k==="profile"||systems[k]).map(k=><button key={k} type="button" title={panelNames[k]} aria-label={panelNames[k]} aria-pressed={gamePanel===k} onClick={()=>setGamePanel(v=>v===k?null:k)}><ForgeIcon name={k}/></button>)}
            </div>
            {gamePanel&&<GamePanel kind={gamePanel} state={state} config={config} character={character} story={story} busy={busy||ended||coins<=0||mode!=="ai"} onAction={text=>{setInput(text);setGamePanel(null);inputRef.current?.focus()}} onClose={()=>setGamePanel(null)}/>}
            <div className="story-input-area">
              <textarea ref={inputRef} onInput={e=>{e.currentTarget.style.height="auto";e.currentTarget.style.height=Math.min(e.currentTarget.scrollHeight,180)+"px"}} aria-label="Your action" maxLength={6000} disabled={busy||ended} value={input} onChange={event => setInput(event.target.value)} onKeyDown={handleKeyDown} placeholder="What do you do?" rows={1} />
              <button aria-label="Send action" onClick={()=>sendMessage()} disabled={!canSend||editing!==null}><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg></button>
            </div>
            {suggestOpen&&mode==="ai"&&!ended&&<section className="df-suggestions" aria-label="AI suggested responses">
              <span className="df-suggestion-label">✦ Possible responses</span>
              {suggestStatus&&<p role="status">{suggestStatus}</p>}
              <div className="df-suggestion-grid">{suggestions.map((option,i)=><button key={i} type="button" disabled={busy} onClick={()=>{setInput(option);inputRef.current?.focus()}}><small>OPTION 0{i+1}</small><span>{option}</span></button>)}</div>
            </section>}
            {coins<=0&&<div role="status">No coins left.</div>}
          </div>
        </div>

      </div>
    </main>
  )
}
