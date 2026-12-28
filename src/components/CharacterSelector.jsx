import {genreLabel} from "../storyCatalog.js"
import {useState} from "react"
import ForgeIcon from "./ForgeIcon"
import {AdventureParticles} from "./ThemeParticles"
import "./CharacterSelector.css"

function CharacterPortrait({character}){
  return character?.avatar?<img src={character.avatar} alt="" draggable={false}/>:<span className="df-select-avatar-fallback"><ForgeIcon name="characters"/></span>
}
export default function CharacterSelector({characters,story,onSelect,onCreate,onBack}){
  const [selectedId,setSelectedId]=useState(null)
  const selected=characters.find(c=>c.id===selectedId)
  return <main className="play-page df-character-select">
    <AdventureParticles/>
    <div className="df-select-top"><button onClick={onBack} className="df-adventure-back">← Back</button><span className="df-select-brand"><ForgeIcon name="forge"/> Dreamforge</span></div>
    <section className="df-select-hero">
      {story?.cover&&<img src={story.cover} className="df-select-background" alt=""/>}
      <div className="df-select-world-art">{story?.cover?<img src={story.cover} alt={story.title+" cover"}/>:<ForgeIcon name="world"/>}</div>
      <div className="df-select-hero-copy"><p className="df-select-world-title"><ForgeIcon name="world"/>{story?.title||"New adventure"}{story?.genre&&<span>{genreLabel(story)}</span>}</p><h1>Choose your character</h1><p>Enter the world as one of your characters. Your choice will be locked once the adventure begins.</p></div>
    </section>
    {characters.length===0?<section className="df-select-empty"><span className="df-select-empty-emblem"><ForgeIcon name="characters"/></span><h2>Your roster is empty</h2><p>Create a character to begin this adventure.</p><button className="df-select-primary" onClick={onCreate}>＋ Create character</button></section>:<div className="df-select-layout">
      <section className="df-select-roster"><div className="df-select-section-head"><h2>Your characters <span>{characters.length}</span></h2><button className="df-select-secondary" onClick={onCreate}>＋ New character</button></div>
        <div className="player-character-grid df-select-grid" role="group" aria-label="Available characters">{characters.map(character=><button key={character.id} type="button" className={"player-character-card df-select-card"+(selectedId===character.id?" selected":"")} aria-pressed={selectedId===character.id} onClick={()=>setSelectedId(character.id)}><div className="df-select-card-art"><CharacterPortrait character={character}/>{selectedId===character.id&&<span className="df-select-check" aria-label="Selected">✓</span>}</div><div className="df-select-card-copy"><h2>{character.name}</h2><p>{[character.species,character.age&&"Age "+character.age,character.gender].filter(Boolean).join(" · ")||"Custom character"}</p></div></button>)}</div>
      </section>
      <aside className="df-select-preview" aria-label="Character preview">
        <div className="df-select-preview-art"><CharacterPortrait character={selected}/></div>
        {selected?<><h2>{selected.name}</h2><div className="df-select-tags">{[selected.species,selected.age&&"Age "+selected.age,selected.gender].filter(Boolean).map((t,i)=><span key={i}>{t}</span>)}</div>{(selected.personality||selected.appearance)&&<p className="df-select-profile-detail">{selected.personality||selected.appearance}</p>}<p className="df-select-lock"><ForgeIcon name="lock"/> This character will be locked to this adventure.</p></>:<><h2>Select a character</h2><p>Choose a character from your roster to see their profile.</p></>}
        <button type="button" className="df-select-primary" disabled={!selected} onClick={()=>selected&&onSelect(selected)}><ForgeIcon name="intro"/> Continue to adventure →</button>
      </aside>
    </div>}
  </main>
}
