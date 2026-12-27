import { useEffect, useRef, useState } from "react"
import "./Adventure.css"
import ForgeIcon from "./ForgeIcon"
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

function HealthMeter({ state }) {
  const health = state?.health
  const max = state?.maxHealth
  const percent = Number.isFinite(health) && max > 0 ? Math.min(100, Math.max(0, health / max * 100)) : null
  return (
    <div className="df-health">
      <div className="df-health-label"><span>Health</span><strong>{percent === null ? "—" : `${health} / ${max}`}</strong></div>
      {percent !== null && (
        <div className="df-health-track" role="meter" aria-label="Health" aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.min(max, Math.max(0, health))}>
          <div style={{ width: `${percent}%` }} className={percent <= 25 ? "df-health-low" : ""} />
        </div>
      )}
    </div>
  )
}

function AdventureDossier({ character, state, expanded, systems }) {
  const items = Array.isArray(state?.inventory) ? state.inventory : []
  const stats = state?.stats && typeof state.stats === "object" && !Array.isArray(state.stats) ? Object.entries(state.stats).filter(([, value]) => typeof value === "number" || typeof value === "string") : []
  return (
    <aside id="adventure-dossier" className={`df-adventure-dossier${expanded ? " is-expanded" : ""}`} aria-label="Character and adventure status">
      <section className="df-dossier-character">
        <Portrait character={character} />
        <div className="df-dossier-identity">
          <span className="df-adventure-label">Your character</span>
          <h2>{character.name}</h2>
          {(character.age || character.gender) && <p>{[character.age && `Age ${character.age}`, character.gender].filter(Boolean).join(" · ")}</p>}
        </div>
      </section>
      <section className="df-dossier-section">
        {systems.health && <HealthMeter state={state} />}
        <div className="df-status-grid">
          <div><span>Location</span><strong>{state?.location || "—"}</strong></div>
          <div><span>Turn</span><strong>{state?.turn ?? "—"}</strong></div>
        </div>
      </section>
      {systems.inventory && <section className="df-dossier-section">
        <div className="df-dossier-heading"><h3>Inventory</h3><span>{items.length} items</span></div>
        {items.length ? <ul className="df-inventory">{items.map((item, index) => <li key={index}>{typeof item === "object" && item !== null ? String(item.name ?? "Item") : String(item)}</li>)}</ul> : <p className="df-dossier-muted">Your inventory is empty.</p>}
      </section>}
      {(systems.stats || systems.mana || systems.progression || systems.relationships) && stats.length > 0 && (
        <section className="df-dossier-section">
          <div className="df-dossier-heading"><h3>Stats</h3></div>
          <dl className="df-custom-stats">{stats.map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>
        </section>
      )}
      {systems.simulation && <section className="df-dossier-section"><div className="df-dossier-heading"><h3>World time</h3></div><p className="df-dossier-muted">{state?.minutes || 0} minutes elapsed</p></section>}
      {systems.quests && <section className="df-dossier-section"><div className="df-dossier-heading"><h3>Completed quests</h3></div>{state?.completedQuests?.length ? <ul className="df-inventory">{state.completedQuests.map(name=><li key={name}>{name}</li>)}</ul>:<p className="df-dossier-muted">No completed quests yet.</p>}</section>}
      {(character.abilities || character.personality || character.appearance) && (
        <section className="df-dossier-section">
          <details className="df-profile-details">
            <summary>Character details</summary>
            {character.abilities && <div><h4>Abilities</h4><p>{character.abilities}</p></div>}
            {character.personality && <div><h4>Personality</h4><p>{character.personality}</p></div>}
            {character.appearance && <div><h4>Appearance</h4><p>{character.appearance}</p></div>}
          </details>
        </section>
      )}
    </aside>
  )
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
  const [dossierOpen, setDossierOpen] = useState(() => typeof window !== "undefined" && window.innerWidth > 900)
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
  const state = readAdventureState(story.id, character.id)
  const {systems} = readWorldConfig(story)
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
          <button className="df-dossier-toggle" title={dossierOpen?"Hide character panel":"Show character panel"} aria-label={dossierOpen?"Hide character panel":"Show character panel"} aria-controls="adventure-dossier" aria-expanded={dossierOpen} onClick={() => setDossierOpen(open => !open)}>{dossierOpen ? "▣ ›" : "‹ ▣"}</button>
          <button className="df-exit-button" disabled={busy} onClick={onExit}>Exit <span aria-hidden="true">↗</span></button>
        </div>
      </header>
      <div className={`df-adventure-body${dossierOpen?"":" df-dossier-collapsed"}`}>
        <div className="df-adventure-reader">
          <div className="df-reader-top">
            <h2>Adventure log</h2>
            <span className="df-storage-note">Saved on this device</span>
            <span className="df-mobile-health">{systems.health && `HP ${state?.health ?? "—"}/${state?.maxHealth ?? "—"} · `}Turn {state?.turn ?? "—"}</span>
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
              {systems.inventory&&<button type="button" title="Inventory" aria-label="Inventory" onClick={()=>setDossierOpen(true)}>▧</button>}
            </div>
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
        <AdventureDossier character={character} state={state} expanded={dossierOpen} systems={systems} />
      </div>
    </main>
  )
}
