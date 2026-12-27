import { useEffect, useRef, useState } from "react"
import "./Adventure.css"
import ForgeIcon from "./ForgeIcon"
import { readWorldConfig } from "../game/worldConfig"

function readAdventureState(storyId, characterId) {
  try {
    const state = JSON.parse(localStorage.getItem(`dreamforge_state_${storyId}_${characterId}`) || "null")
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

const actions = [
  ["Observe", "I look around."],
  ["Speak", "I speak to someone nearby."],
  ["Rest", "I rest for a moment."],
  ["Inventory", "I check my inventory."]
]

export function StoryGame({ story, character, messages, coins, onSend, onExit }) {
  const [input, setInput] = useState("")
  const [dossierOpen, setDossierOpen] = useState(false)
  const transcript = useRef(null)
  const inputRef = useRef(null)
  const pinnedToEnd = useRef(true)
  const state = readAdventureState(story.id, character.id)
  const {systems} = readWorldConfig(story)
  const canSend = coins > 0 && input.trim().length > 0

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

  function sendMessage() {
    if (!canSend) return
    if (onSend(input.trim()) !== false) {
      setInput("")
      inputRef.current?.focus()
    }
  }

  function handleKeyDown(event) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      sendMessage()
    }
  }

  function chooseAction(text) {
    setInput(text)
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
          <button className="df-dossier-toggle" aria-controls="adventure-dossier" aria-expanded={dossierOpen} onClick={() => setDossierOpen(open => !open)}>{dossierOpen ? "Hide status" : "Status"}</button>
          <button className="df-exit-button" onClick={onExit}>Exit <span aria-hidden="true">↗</span></button>
        </div>
      </header>
      <div className="df-adventure-body">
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
                    <div className="message-text">{message.text}</div>
                  </article>
                )
              })}
            </div>
          </div>
          <div className="df-composer">
            <div className="df-action-shortcuts" aria-label="Suggested actions">
              {actions.filter(([label])=>label!=="Inventory"||systems.inventory).map(([label, text]) => <button key={label} type="button" disabled={coins <= 0} onClick={() => chooseAction(text)}>{label}</button>)}
            </div>
            <div className="story-input-area">
              <textarea ref={inputRef} aria-label="Your action" value={input} onChange={event => setInput(event.target.value)} onKeyDown={handleKeyDown} placeholder="What do you do?" rows={2} />
              <button aria-label="Send action" onClick={sendMessage} disabled={!canSend}>Send <span aria-hidden="true">↗</span></button>
            </div>
            <div className="df-composer-footer"><span>{coins <= 0 ? "No coins left. Return to the library to exit." : "Enter to send · Shift + Enter for a new line"}</span><span>1 coin / action</span></div>
          </div>
        </div>
        <AdventureDossier character={character} state={state} expanded={dossierOpen} systems={systems} />
      </div>
    </main>
  )
}
