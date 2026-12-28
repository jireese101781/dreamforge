import { useState } from "react"
import ForgeIcon from "./ForgeIcon"
import { DEFAULT_THEME, PALETTES, DESIGNS, PARTICLES, readTheme, saveTheme } from "../theme.js"
import { ParticlePreview, ParticleGlyph } from "./ThemeParticles"

export default function ThemeSettings() {
  const [theme,setTheme]=useState(readTheme)
  const [tab,setTab]=useState("palette")
  const palette=PALETTES.find(p=>p.id===theme.palette)
  const design=DESIGNS.find(d=>d.id===theme.design)
  const particle=PARTICLES.find(p=>p.id===theme.particles)
  const change=(key,value)=>setTheme(saveTheme({...theme,[key]:value}))
  return <section className="df-theme-studio" aria-labelledby="df-theme-title">
    <div className="df-theme-head">
      <span className="df-theme-emblem"><ForgeIcon name="forge"/></span>
      <div><h2 id="df-theme-title">Theme</h2><p>Personalize the world around your stories.</p></div>
      <button className="df-theme-reset" type="button" onClick={()=>setTheme(saveTheme(DEFAULT_THEME))}>Reset to default</button>
    </div>
    <div className="df-theme-current">
      <div className="df-theme-live" data-preview-design={theme.design}>
        <ParticlePreview kind={theme.particles}/>
        <div className="df-theme-preview-window"><div className="df-theme-preview-top"><ForgeIcon name="forge"/><span>Dreamforge</span><i/><i/></div><div className="df-theme-preview-text"><span/><span/><span/></div><div className="df-theme-preview-toolbar"><span/><span/><span/><b/></div></div>
      </div>
      <div className="df-theme-active"><small>Current appearance</small><h3>{palette.name}</h3><p>{design.name} · {particle.name}</p><span className="df-theme-saved"><i/> Applies instantly · saved on this device</span></div>
    </div>
    <div className="df-theme-tabs" aria-label="Theme settings">
      {[["palette","forge","Color themes"],["design","advanced","Design themes"],["particles","mana","Background particles"]].map(([id,icon,label])=><button type="button" key={id} aria-pressed={tab===id} onClick={()=>setTab(id)}><ForgeIcon name={icon}/><span>{label}</span></button>)}
    </div>
    {tab==="palette"&&<div className="df-theme-options" aria-label="Color themes">
      <p>Change the accent, backgrounds, borders and glow across Dreamforge.</p>
      <div className="df-palette-grid">{PALETTES.map(p=><button type="button" key={p.id} aria-pressed={theme.palette===p.id} onClick={()=>change("palette",p.id)} className="df-palette-card"><span className="df-palette-swatch" style={{"--swatch":p.swatch}}><span/><span/><span/><span/></span><span className="df-theme-choice-label">{p.name}<span className="df-theme-selected" aria-hidden="true">✓</span></span></button>)}</div>
    </div>}
    {tab==="design"&&<div className="df-theme-options" aria-label="Design themes">
      <p>Choose a visual style independently of your colors.</p>
      <div className="df-design-grid">{DESIGNS.map(d=><button type="button" key={d.id} className="df-design-card" aria-pressed={theme.design===d.id} onClick={()=>change("design",d.id)}><div className="df-design-sample" data-preview-design={d.id}><div><ForgeIcon name={d.icon}/><i/><i/></div><span/><span/><b/></div><span className="df-theme-choice-label">{d.name}<span className="df-theme-selected" aria-hidden="true">✓</span></span><small>{d.description}</small></button>)}</div>
    </div>}
    {tab==="particles"&&<div className="df-theme-options" aria-label="Background particles">
      <p>White floating effects in the story reader's side margins. Motion is reduced with your device's accessibility settings.</p>
      <div className="df-particle-grid">{PARTICLES.map(p=><button type="button" key={p.id} className="df-particle-card" aria-pressed={theme.particles===p.id} onClick={()=>change("particles",p.id)}><span className="df-particle-sample"><ParticleGlyph kind={p.id}/></span><span className="df-theme-choice-label">{p.name}<span className="df-theme-selected" aria-hidden="true">✓</span></span></button>)}</div>
    </div>}
  </section>
}
