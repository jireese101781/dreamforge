import {storyForAI,resolveSlash,sceneArt,endingArt,imageHint} from "../game/creatorTools.js"
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import "./Adventure.css"
import ForgeIcon from "./ForgeIcon"
import { AdventureParticles } from "./ThemeParticles"
import { GamePanel, PanelFrame } from "./AdventurePanels"
import { panelNames } from "./adventurePanelNames"
import { readTurnState } from "../game/storyTurn"
import { genreLabel } from "../storyCatalog.js"
import { readWorldConfig, openingNarration, xpRequired } from "../game/worldConfig"
import { MAX_NARRATION_CHARS, STORY_API_PROTOCOL, prepareRecentHistory, STORY_MODES, getStoryMode, canAffordTurn } from "../game/storyLimits"
import { checkStoryServer } from "../game/storyApi"
import { buildMemoryContext,MEMORY_LIMITS } from "../game/recall"
import { parseInlineRoleplay,parseNarration,prepareNarrationReveal,revealNarration,startNarrationReveal } from "../game/narrationReveal.js"

function readAdventureProgress(storyId,characterId){
  try{const saved=JSON.parse(localStorage.getItem(`dreamforge_progress_${storyId}`)||"null");return saved&&String(saved.characterId)===String(characterId)?saved:null}catch{return null}
}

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
            <span className="df-adventure-label">{genreLabel(story)}</span>
            <h1>{story.title}</h1>
            {story.description && <p>{story.description}</p>}
            <div className="player-intro df-prologue-player">
              <Portrait character={character} />
              <div><span>Playing as</span><strong>{character.name}</strong></div>
            </div>
          </div>
        </div>
        <section className="prologue-story df-prologue-reading">
          <h2>Opening scene</h2>
          <div className="df-opening-text"><RoleplayText text={openingNarration(story)}/></div>
          {readWorldConfig(story).fields.playGuide?.trim()&&<PlayGuide story={story}/>}
          <button className="begin-adventure-button" onClick={onBegin}>Begin Adventure →</button>
        </section>
      </article>
    </main>
  )
}

function PlayGuide({story}) {
  const guide=readWorldConfig(story).fields.playGuide
  return typeof guide==="string"&&guide.trim()?<aside className="df-play-guide"><div><ForgeIcon name="library"/><h3>Play guide</h3></div><p>{guide}</p></aside>:null
}

function InlineRoleplay({runs}){
  return <>{runs.map((run,i)=>run.kind==="strong"?<strong key={i}>{run.text}</strong>:run.kind==="action"?<span key={i} style={{color:"#a3a6ac",fontWeight:400,fontStyle:"normal"}}>{run.text}</span>:<span key={i}>{run.text}</span>)}</>
}

function NarrationBlocks({blocks,typing=false}){
  return <div className={typing?"df-narration-blocks df-narration-typing":"df-narration-blocks"}>{blocks.map((block,i)=><div key={i} className={block.kind==="dialogue"?"df-dialogue-block":"df-action-block"}><InlineRoleplay runs={block.runs}/></div>)}</div>
}

function RoleplayText({text,player}){
  if(player)return <InlineRoleplay runs={parseInlineRoleplay(text)}/>
  return <NarrationBlocks blocks={parseNarration(text)}/>
}

// Reveal a validated draft; its unseen suffix is never committed on Stop.
function TypingNarration({text,messageId,onComplete,onProgress}){
  const prepared=useMemo(()=>prepareNarrationReveal(text),[text])
  const [count,setCount]=useState(0)
  // Text must still type in embedded browsers and with reduced-motion
  // preferences. CSS disables the blinking cursor for reduced motion, and
  // Show all is the explicit way to bypass the text reveal.
  useEffect(()=>startNarrationReveal(prepared.total,setCount,()=>onComplete(messageId)),[prepared,messageId,onComplete])
  useLayoutEffect(()=>{onProgress(messageId,count)},[messageId,count,onProgress])
  return <NarrationBlocks blocks={revealNarration(prepared,count)} typing/>
}

// The same config drives the header control, server rules and star pricing.
function NarrationModePicker({mode,onChange,disabled}) {
  const [open,setOpen]=useState(false)
  const root=useRef(null)
  const trigger=useRef(null)
  const selected=getStoryMode(mode)
  useEffect(()=>{
    if(!open)return
    function outside(event){if(!root.current?.contains(event.target))setOpen(false)}
    function escape(event){if(event.key==="Escape"){setOpen(false);trigger.current?.focus()}}
    document.addEventListener("pointerdown",outside)
    document.addEventListener("keydown",escape)
    return ()=>{
      document.removeEventListener("pointerdown",outside)
      document.removeEventListener("keydown",escape)
    }
  },[open])
  function select(id){
    if(disabled)return
    onChange(id)
    setOpen(false)
    trigger.current?.focus()
  }
  return <div className="df-mode-picker" ref={root} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOpen(false)}}>
    <button type="button" ref={trigger} className={"df-mode-trigger df-mode-"+mode} aria-label={"Narration mode: "+selected.label} aria-expanded={open&&!disabled} aria-controls="df-mode-options" disabled={disabled} onClick={()=>setOpen(value=>!value)}>
      <span className="df-mode-symbol"><ForgeIcon name={selected.icon}/></span>
      <span className="df-mode-trigger-text"><strong>{selected.label}</strong><small><ForgeIcon name="forge"/> {selected.coins} {selected.coins===1?"star":"stars"}</small></span>
      <svg className="df-mode-chevron" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/></svg>
    </button>
    <div id="df-mode-options" className="df-mode-popover" role="group" aria-label="Choose narration mode" hidden={!open||disabled}>
      {Object.values(STORY_MODES).map(option=><button key={option.id} type="button" className={"df-mode-option df-mode-"+option.id} aria-pressed={mode===option.id} onClick={()=>select(option.id)}>
        <span className="df-mode-symbol"><ForgeIcon name={option.icon}/></span>
        <span className="df-mode-option-copy"><strong>{option.label}</strong><span>{option.description}</span><small>{option.lengthLabel}</small></span>
        <span className="df-mode-option-price"><span aria-label={option.coins+(option.coins===1?" star":" stars")}><ForgeIcon name="forge"/> {option.coins}</span>{mode===option.id&&<span className="df-mode-check" aria-label="Selected">✓</span>}</span>
      </button>)}
    </div>
  </div>
}

export function NotesPanel({notes,onSave,onClose,busy=false}){
  const [draft,setDraft]=useState(notes||"")
  const [status,setStatus]=useState("")
  const [saving,setSaving]=useState(false)
  async function save(e){e.preventDefault();if(saving)return;setSaving(true);try{await onSave(draft);setStatus("Saved · included in the next narration request.")}catch(err){setStatus(err.message||"Could not save notes.")}finally{setSaving(false)}}
  return <PanelFrame kind="notes" title="Story notes" id="df-notes-panel" onClose={onClose}>
    <div className="df-notes-intro"><span><ForgeIcon name="lock"/></span><div><strong>Pinned memory</strong><p>Names, promises, secrets, and details you never want the narrator to lose. Private reminders are not NPC knowledge.</p></div></div>
    <form className="df-notes-form" onSubmit={save}>
      <label htmlFor="df-story-notes">Notes for this adventure</label>
      <textarea id="df-story-notes" maxLength={MEMORY_LIMITS.notes} value={draft} onChange={e=>{setDraft(e.target.value);setStatus("")}} placeholder={"• Aria promised to return at sunset.\n• The silver ring belonged to my mother.\n• Only Ren knows the secret passage."} rows={7}/>
      <div className="df-notes-footer"><small>{draft.length.toLocaleString("en-US")} / {MEMORY_LIMITS.notes.toLocaleString("en-US")}</small><button type="submit" disabled={busy||saving||draft===notes}><ForgeIcon name="notes"/> Save notes</button></div>
      {status&&<p role="status" className="df-notes-status">{status}</p>}
      {draft!==notes&&!status&&<p className="df-notes-status">Unsaved changes · save before closing.</p>}
      <p className="df-panel-note">Pinned notes are always sent to your narrator. Long-term memory also retrieves earlier scenes and tracks lasting facts automatically. Editing notes is free.</p>
    </form>
  </PanelFrame>
}

export function TurnArtwork({story,message}){
  const images=sceneArt(story,message.sceneImages)
  const ending=message.endingName?endingArt(story,message.endingName):null
  if(!images.length&&!ending)return null
  return <div className="df-turn-artwork">{images.map(image=><figure key={image.id}><img src={image.data} alt={image.name||"Scene image"} loading="lazy"/><figcaption><ForgeIcon name="media"/>{imageHint(image)||image.name||"Scene image"}</figcaption></figure>)}{ending&&<figure className="df-ending-art"><img src={ending.data} alt={ending.name+" ending"} loading="lazy"/><figcaption><ForgeIcon name="endings"/>{ending.name}{ending.hint?" · "+ending.hint:""}</figcaption></figure>}</div>
}

export function StoryGame({ story, character, messages, progress, coins, onSend, onRevise, onExit, onSaveNotes, revealingMessageId=null, onRevealComplete, turnPhase="" }) {
  const [input, setInput] = useState("")
  const [visibleCount,setVisibleCount]=useState(60)
  const revealEarlier=useRef(false)
  const [notes,setNotes]=useState(()=>{const saved=progress?.notes??readAdventureProgress(story.id,character.id)?.notes;return typeof saved==="string"?saved.slice(0,MEMORY_LIMITS.notes):""})
  const [menu,setMenu]=useState(null)
  const [editing,setEditing]=useState(null)
  const [draft,setDraft]=useState("")
  const [gamePanel,setGamePanel]=useState(null)
  const [suggestOpen,setSuggestOpen]=useState(false)
  const [suggestions,setSuggestions]=useState([])
  const [suggestStatus,setSuggestStatus]=useState("")
  // Resume the exact saved mode, including Combat; old Claude saves still use Pro.
  const [mode,setMode] = useState(()=>{
    const previous=messages.findLast(message=>message.type==="ai"&&(Object.hasOwn(STORY_MODES,message.storyMode)||["openai","claude"].includes(message.provider)))
    return Object.hasOwn(STORY_MODES,previous?.storyMode)?previous.storyMode:previous?.provider==="claude"?"pro":"basic"
  })
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState("")
  const sendLock=useRef(false)
  const requestController=useRef(null)
  const visibleReveal=useRef({id:null,count:0})
  const [stopping,setStopping]=useState(false)
  const transcript = useRef(null)
  const inputRef = useRef(null)
  const panelTrigger = useRef(null)
  const pinnedToEnd = useRef(true)
  const state = useMemo(()=>readTurnState(story,progress?.state??readAdventureState(story.id,character.id)),[story,character.id,progress,messages])
  const config = readWorldConfig(story)
  const {systems,fields} = config
  const ended = (systems.endings && !!state?.ending) || (systems.health && readWorldConfig(story).fields.deathRule==="permadeath" && state?.health===0)
  const selected=getStoryMode(mode)
  const coinCost=selected.coins
  const affordable=canAffordTurn(coins,mode)
  const slash=resolveSlash(input,config)
  const revealing=!!revealingMessageId&&messages.at(-1)?.id===revealingMessageId&&messages.at(-1)?.type==="ai"
  const turnPending=busy||revealing
  const canSend = !turnPending && !ended && (affordable||!!slash?.panel||!!slash?.error) && input.trim().length > 0

  const followNarration=useCallback(()=>{
    const element=transcript.current
    if(element&&pinnedToEnd.current)element.scrollTop=element.scrollHeight
  },[])
  const trackReveal=useCallback((id,count)=>{
    visibleReveal.current={id,count}
    followNarration()
  },[followNarration])
  function stopNarration(){
    if(revealing){
      setStopping(true)
      onRevealComplete(revealingMessageId,visibleReveal.current.id===revealingMessageId?visibleReveal.current.count:0)
    }else if(turnPhase==="generating"){
      setStopping(true)
      requestController.current?.abort()
    }
  }
  useLayoutEffect(()=>{followNarration()},[revealing,followNarration])
  useEffect(() => {
    const element = transcript.current
    if (element) {
      element.scrollTop = element.scrollHeight
      pinnedToEnd.current = true
    }
  }, [messages])
  useEffect(()=>{
    if(revealEarlier.current&&transcript.current){
      const element=transcript.current
      element.scrollTop=element.scrollHeight-revealEarlier.current.height+revealEarlier.current.top
      revealEarlier.current=false
    }
  },[visibleCount])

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
    if(!suggestOpen || turnPending || ended) return
    const controller=new AbortController()
    Promise.resolve().then(()=>{
      if(controller.signal.aborted)return
      setSuggestions([])
      setSuggestStatus("Generating possibilities…")
      return checkStoryServer({mode,signal:controller.signal})
    }).then(()=>{
      if(controller.signal.aborted)throw new DOMException("Aborted","AbortError")
      return fetch("/api/story/suggestions",{method:"POST",headers:{"Content-Type":"application/json"},signal:controller.signal,body:JSON.stringify({...buildMemoryContext({...(progress??readAdventureProgress(story.id,character.id)),messages,notes},"",state.location,8),story:storyForAI(story),character:Object.fromEntries(Object.entries(character).filter(([k])=>k!=="avatar")),state,messages:prepareRecentHistory(messages,8),mode})})
    })
      .then(async res=>{const data=await res.json().catch(()=>null);if(!res.ok) throw new Error(data?.error||"Restart npm run ai and retry.");if(data?.mode!==mode||data?.engine!==selected.engine||data?.protocol!==STORY_API_PROTOCOL)throw new Error("AI server changed. Restart both Dreamforge terminals.");return data})
      .then(data=>{if(!controller.signal.aborted){setSuggestions(data.options);setSuggestStatus("")}})
      .catch(e=>{if(!controller.signal.aborted)setSuggestStatus(e.message+" Toggle the star to retry.")})
    return ()=>controller.abort()
  },[suggestOpen,turnPending,ended,mode,messages,notes,progress,story,character,state,selected.engine])

  useEffect(()=>{const field=inputRef.current;if(field){field.style.height="auto";field.style.height=Math.min(field.scrollHeight,180)+"px"}},[input])

  function closePanel() {
    setGamePanel(null)
    setSuggestOpen(false)
    panelTrigger.current?.focus()
  }

  useEffect(()=>{
    if(!gamePanel&&!suggestOpen)return
    function handleEscape(event){
      if(event.key==="Escape"){
        setGamePanel(null)
        setSuggestOpen(false)
        panelTrigger.current?.focus()
      }
    }
    window.addEventListener("keydown",handleEscape)
    return ()=>window.removeEventListener("keydown",handleEscape)
  },[gamePanel,suggestOpen])

  async function sendMessage(continuing=false) {
    if (!(continuing ? !turnPending&&!ended&&affordable : canSend) || editing!==null || sendLock.current) return
    if(!continuing&&slash){
      if(slash.error){setError(slash.error);return}
      if(slash.panel){setInput("");setError("");setSuggestOpen(false);setGamePanel(slash.panel);return}
    }
    sendLock.current=true
    setMenu(null)
    setBusy(true)
    setError("")
    setStopping(false)
    const controller=new AbortController()
    requestController.current=controller
    try {
      if (await onSend(continuing?"":input.trim(),mode,continuing,controller.signal) !== false) {
        if(!continuing)setInput("")
        setSuggestOpen(false)
        inputRef.current?.focus()
      }
    } catch(err) {
      setError(err?.message || "Could not complete the turn. Your action is still here.")
    } finally {
      requestController.current=null
      sendLock.current=false
      setStopping(false)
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

  return (
    <main className="story-game df-adventure">
      <AdventureParticles/>
      <header className="story-game-header df-adventure-header">
        <div className="df-adventure-brand">
          <span className="df-adventure-emblem" aria-hidden="true"><ForgeIcon name="forge"/></span>
          <div className="df-adventure-title"><h1>{story.title}</h1><span>{genreLabel(story)} · Playing as {character.name}</span></div>
        </div>
        <div className="df-adventure-controls">
          <NarrationModePicker mode={mode} disabled={turnPending||ended} onChange={value=>{setMode(value);setSuggestOpen(false);setError("")}}/>
          <span className="df-game-coins" title={coinCost+(coinCost===1?" star":" stars")+" per response"} aria-label={`${coins} stars remaining`}><span className="df-currency-icon" aria-hidden="true"><ForgeIcon name="forge"/></span>{coins}</span>
          <button className="df-exit-button" disabled={turnPending} onClick={onExit}>Exit <span aria-hidden="true">↗</span></button>
        </div>
      </header>
      <div className="df-adventure-body df-rpg-body">
        <div className="df-adventure-reader">
          {(systems.health||systems.mana||systems.progression)&&<div className="df-rpg-hud"><div>{systems.health&&<HudMeter label="Health" icon="health" value={state.health} max={state.maxHealth} kind="hp"/>}</div><div className="df-hud-level">{systems.progression&&<><strong>LEVEL {state.stats.Level??1}</strong><div className="df-hud-track"><div style={{width:Math.min(100,(state.stats.XP||0)/xpRequired(fields,state.stats.Level)*100)+"%"}}/></div><small>{state.stats.XP||0} / {xpRequired(fields,state.stats.Level)} XP</small></>}</div><div>{systems.mana&&<HudMeter label="Mana" icon="mana" value={state.stats.Mana} max={fields.manaMax} kind="mp"/>}</div></div>}
          <div ref={transcript} className="story-game-content df-adventure-log" role="log" aria-busy={revealing} aria-label="Adventure narration" tabIndex={0}>
            <div className="df-log-inner">
              {messages.length>visibleCount&&<button type="button" className="df-load-earlier" onClick={()=>{const element=transcript.current;if(element)revealEarlier.current={height:element.scrollHeight,top:element.scrollTop};pinnedToEnd.current=false;setVisibleCount(n=>n+60)}}>Load earlier messages ({messages.length-visibleCount} remaining)</button>}
              {messages.slice(-visibleCount).map((message, offset) => {
                const index=Math.max(0,messages.length-visibleCount)+offset
                const player = message.type === "player"
                const typing=revealing&&!player&&message.id===revealingMessageId&&index===messages.length-1
                return (
                  <article key={`${message.id}-${index}`} className={`story-message ${player ? "player-message" : "ai-message"}`}>
                    <div className="df-message-header">
                      {player ? <Portrait character={character} className="df-message-portrait" /> : <span className="df-narrator-mark" aria-hidden="true">✦</span>}
                      <span className="message-name">{player ? character.name : index === 0 ? "Opening scene" : "Narrator"}</span>
                    </div>
                    {!player&&<TurnArtwork story={story} message={message}/>}
                    {editing===index?<div className="df-message-editor"><textarea aria-label="Edit message" value={draft} maxLength={message.type==="player"?16000:MAX_NARRATION_CHARS} onChange={e=>setDraft(e.target.value)}/><button type="button" disabled={busy||!draft.trim()} onClick={async()=>{setBusy(true);try{if(await onRevise(index,draft.trim())){setEditing(null);setSuggestOpen(false)}}catch(e){setError(e.message)}finally{setBusy(false)}}}>Save changes</button><button type="button" onClick={()=>setEditing(null)}>Cancel</button></div>:<div className="message-text" style={{whiteSpace:"pre-wrap"}}>{typing?<TypingNarration key={message.id} text={message.text} messageId={message.id} onComplete={onRevealComplete} onProgress={trackReveal}/>:<RoleplayText text={message.text} player={player}/>}</div>}
                    {index===0&&!player&&<PlayGuide story={story}/>}
                    {message.interrupted&&<small className="df-interrupted-message">Narration stopped · Unfinished gameplay changes not applied</small>}
                    {!typing&&message.receipts?.length>0 && <ul className="df-turn-receipts" aria-label="Gameplay changes">{message.receipts.map((receipt,i)=><li key={i}>{receipt}</li>)}</ul>}
                    <div className="df-message-tools">
                      <button type="button" aria-label="Message options" aria-expanded={menu===index} disabled={turnPending} onClick={()=>setMenu(menu===index?null:index)}>⋯</button>
                      {menu===index&&!turnPending&&<div className="df-message-menu">
                        <button type="button" onClick={()=>{setEditing(index);setDraft(message.text);setMenu(null)}}>Edit</button>
                        <button type="button" onClick={async()=>{try{await navigator.clipboard.writeText(message.text);setMenu(null)}catch{setError("Could not copy message.")}}}>Copy</button>
                        <button type="button" disabled={busy} onClick={async()=>{setBusy(true);try{if(await onRevise(index,null)){setMenu(null);setSuggestOpen(false)}}catch(e){setError(e.message)}finally{setBusy(false)}}}>Delete</button>
                      </div>}
                    </div>
                  </article>
                )
              })}
            </div>
          </div>
          <div className="df-composer">
            {(revealing||turnPhase==="generating")?<div className="df-narrator-progress df-narrator-reveal"><span role="status">{stopping?"Stopping…":revealing?"✦ Narrator is typing…":"✦ Dreamforge is weaving the next scene…"}</span><div className="df-reveal-actions">{revealing&&<button type="button" disabled={stopping} onClick={()=>onRevealComplete(revealingMessageId)}>Show all</button>}<button type="button" className="df-stop-narration" disabled={stopping} onClick={stopNarration}><span aria-hidden="true">■</span> Stop</button></div></div>:busy&&<div className="df-narrator-progress" role="status">{turnPhase==="saving"?"✦ Saving scene…":"✦ Dreamforge is weaving the next scene…"}</div>}
            {error&&<div className="df-turn-error" role="alert">{error}</div>}
            {ended&&<div className="df-turn-error" role="status">This adventure has ended.</div>}
            <div className="df-action-shortcuts df-tech-tools" aria-label="Chat tools">
              <button type="button" title="Format action" aria-label="Format action" disabled={busy||ended} onMouseDown={e=>e.preventDefault()} onClick={markAction}>✱</button>
              <button type="button" title="AI suggestions" aria-label="AI suggestions" aria-pressed={suggestOpen} disabled={turnPending||ended} aria-controls={suggestOpen?"df-suggestions-panel":undefined} onClick={e=>{panelTrigger.current=e.currentTarget;setGamePanel(null);setSuggestOpen(v=>!v)}}>✦</button>
              <button type="button" className="df-notes-trigger" title="Story notes" aria-label="Story notes" aria-pressed={gamePanel==="notes"} aria-controls={gamePanel==="notes"?"df-notes-panel":undefined} onClick={e=>{panelTrigger.current=e.currentTarget;setSuggestOpen(false);setGamePanel(v=>v==="notes"?null:"notes")}}><ForgeIcon name="notes"/>{notes.trim()&&<i/>}</button>
              {["inventory","equipment","economy","stats","skills","simulation","worldEvents","quests","relationships","memory","mana","progression","combat","conditions","npcs","media","commands","endings","multiplayer","profile"].filter(k=>k==="profile"||systems[k]).map(k=><button key={k} type="button" title={panelNames[k]} aria-label={panelNames[k]} aria-pressed={gamePanel===k} aria-controls={gamePanel===k?"df-game-panel":undefined} onClick={e=>{panelTrigger.current=e.currentTarget;setSuggestOpen(false);setGamePanel(v=>v===k?null:k)}}><ForgeIcon name={k}/></button>)}
              <button type="button" className="df-continue" title="Continue generating" aria-label="Continue generating" disabled={turnPending||ended||!affordable||editing!==null} onClick={()=>sendMessage(true)}><ForgeIcon name="progression"/><span>Continue</span></button>
            </div>
            {gamePanel==="notes"?<NotesPanel notes={notes} busy={busy} onSave={async value=>setNotes(await onSaveNotes(value))} onClose={closePanel}/>:gamePanel&&<GamePanel kind={gamePanel} state={state} config={config} character={character} story={story} messages={progress?.messages??messages} busy={turnPending||ended} onAction={text=>{setInput(text);setGamePanel(null);inputRef.current?.focus()}} onClose={closePanel}/>}
            <div className="story-input-area">
              <textarea ref={inputRef} onInput={e=>{e.currentTarget.style.height="auto";e.currentTarget.style.height=Math.min(e.currentTarget.scrollHeight,180)+"px"}} aria-label="Your action" maxLength={6000} disabled={busy||ended} value={input} onChange={event => setInput(event.target.value)} onKeyDown={handleKeyDown} placeholder="What do you do?" rows={1} />
              <button aria-label="Send action" title={slash?.panel?"Open "+slash.panel+" · free":"Send · "+coinCost+(coinCost===1?" star":" stars")} onClick={()=>sendMessage()} disabled={!canSend||editing!==null}><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg></button>
            </div>
            {suggestOpen&&!ended&&<PanelFrame kind="advanced" title="Possible responses" id="df-suggestions-panel" onClose={closePanel}>
              {suggestStatus&&<p className="df-panel-note" role="status">{suggestStatus}</p>}
              <div className="df-suggestion-options">{suggestions.map((option,i)=><button key={i} type="button" disabled={busy} onClick={()=>{setInput(option);setSuggestOpen(false);inputRef.current?.focus()}}><ForgeIcon name="advanced"/><span>{option}</span><span aria-hidden="true">↗</span></button>)}</div>
            </PanelFrame>}
            {!affordable&&!ended&&!slash?.panel&&<div className="df-turn-error" role="status">You need {coinCost} {coinCost===1?"star":"stars"} for this response. Balance: {coins}. {mode!=="basic"&&"Switch to Basic to continue."}</div>}
          </div>
        </div>

      </div>
    </main>
  )
}
