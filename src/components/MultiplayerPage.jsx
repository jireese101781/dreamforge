import {useState} from "react"
import ForgeIcon from "./ForgeIcon"
import {readWorldConfig,boundNumber,MODES} from "../game/worldConfig"
import {createParty,partyMode,allowedActor,submitIntent,visibleLog,leaveCombat} from "../game/partyEngine"
import "./CreatorStudio.css"
const PARTY_KEY="dreamforge_local_party_v1"
function loadParty(){try{const p=JSON.parse(localStorage.getItem(PARTY_KEY)||"null");return p?.version===1?p:null}catch{return null}}
export default function MultiplayerPage({stories,characters}){
  const worlds=stories.filter(s=>readWorldConfig(s).systems.multiplayer)
  const [party,setParty]=useState(loadParty)
  const [storyId,setStoryId]=useState("")
  const [roster,setRoster]=useState([])
  const [actorId,setActorId]=useState(()=>party?.players[0]?.id||"")
  const [type,setType]=useState("observe")
  const [target,setTarget]=useState("")
  const [text,setText]=useState("")
  const [notice,setNotice]=useState("")
  const story=worlds.find(s=>String(s.id)===storyId)
  const max=story?boundNumber(readWorldConfig(story).fields.maxPlayers,4,2,12):12
  function store(next){try{localStorage.setItem(PARTY_KEY,JSON.stringify(next));setParty(next);return true}catch{setNotice("Browser storage is full; session not saved.");return false}}
  function begin(){
    try{
      if(!story)throw Error("Select a multiplayer-enabled world.")
      const p=createParty(story,characters.filter(c=>roster.includes(String(c.id))))
      if(store(p)){setActorId(p.players[0].id);setNotice("")}
    }catch(e){setNotice(e.message)}
  }
  function submit(){try{const p=submitIntent(party,actorId,{type,target,text});if(store(p)){setText("");setNotice("");const next=p.players.find(c=>allowedActor(p,c.id));if(next&&!allowedActor(p,actorId)){setActorId(next.id);setTarget("")}}}catch(e){setNotice(e.message)}}
  if(!party)return <main className="df-page party-page"><div className="df-page-heading df-holo-page-heading"><span className="df-page-emblem"><ForgeIcon name="multiplayer"/></span><div><h1>Multiplayer</h1><p>Test shared-world mechanics with multiple characters on this device.</p></div></div><div className="party-launch-grid"><section className="party-launch-card is-local"><span className="df-page-emblem"><ForgeIcon name="shared"/></span><div><h2>Local party</h2><p>Ready on this device</p></div></section><section className="party-launch-card"><span className="df-page-emblem"><ForgeIcon name="world"/></span><div><h2>Online parties</h2><p>Coming soon · matchmaking and invites</p></div></section></div><section className="studio-panel"><div className="party-panel-heading"><ForgeIcon name="multiplayer"/><h2>Configure local party</h2></div><p className="studio-note">This is a hot-seat prototype, not online matchmaking. Each participant takes control of their character on this device. No AI responses are generated yet.</p>{worlds.length?<label className="studio-field"><span>Multiplayer world</span><select value={storyId} onChange={e=>{setStoryId(e.target.value);setRoster([])}}><option value="">Choose a world</option>{worlds.map(s=><option key={s.id} value={s.id}>{s.title}</option>)}</select></label>:<p>Enable Multiplayer in a world's Creator Studio Settings, then save it.</p>}
    <h3>Party members ({roster.length}/{max})</h3><div className="party-roster">{characters.map(c=><label key={c.id}><input type="checkbox" checked={roster.includes(String(c.id))} disabled={!story||(!roster.includes(String(c.id))&&roster.length>=max)} onChange={e=>setRoster(r=>e.target.checked?[...r,String(c.id)]:r.filter(id=>id!==String(c.id)))}/>{c.name}</label>)}</div>{characters.length<2&&<p>Create at least two characters to start a party.</p>}<button className="studio-primary" disabled={!story||roster.length<2} onClick={begin}>Start local party</button>{notice&&<p role="alert">{notice}</p>}</section></main>
  const actor=party.players.find(c=>c.id===actorId)||party.players[0]
  const {systems,fields}=party.config
  const mode=partyMode(party)
  const actions=[["observe","Observe"],["speak","Speak"],...(systems.combat?[["guard","Guard"]]:[]),...(systems.combat&&fields.pvp?[["attack","Attack player"]]:[]),...(systems.health&&systems.inventory?[["heal","Use healing potion"]]:[]),...(systems.simulation?[["travel","Travel"]]:[])]
  return <main className="df-page party-page">
    <div className="studio-heading df-holo-page-heading"><div className="df-heading-title"><span className="df-page-emblem"><ForgeIcon name="multiplayer"/></span><div><h1>{party.title}</h1><p>Local party · {MODES.find(([id])=>id===fields.multiplayerMode)?.[1]} · Round {party.round}</p></div></div><button onClick={()=>{if(window.confirm("End this local party and delete its local session? Single-player saves are unaffected.")){try{localStorage.removeItem(PARTY_KEY);setParty(null);setRoster([])}catch{setNotice("Unable to remove local party.")}}}}>End party</button></div>
    <p className="studio-note">Hot-seat simulation · Switch to a player's view before submitting their action. Location-scoped logs demonstrate separate knowledge, but this device is not a secure multiplayer server.</p>
    <div className="party-layout"><section className="studio-panel"><div className="studio-heading"><h2>Shared adventure</h2><span>{mode==="simultaneous"?`${Object.keys(party.pending).length} ready`:mode==="turn"?"Turn order":"Free actions"}</span></div>
    <label className="studio-field"><span>Player viewpoint</span><select value={actor.id} onChange={e=>{setActorId(e.target.value);setTarget("");setText("")}}>{party.players.map(c=><option key={c.id} value={c.id}>{c.name}{allowedActor(party,c.id)?" — ready":Object.hasOwn(party.pending,c.id)?" — submitted":" — waiting"}</option>)}</select></label>
    <div className="party-log" role="log" aria-label="Visible scene events">{visibleLog(party,actor.id).map(e=><p key={e.id}>{e.text}</p>)}</div>
    <div className="party-compose"><label className="studio-field"><span>Action for {actor.name}</span><select value={type} onChange={e=>{setType(e.target.value);setTarget("")}}>{actions.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
    {type==="speak"&&<textarea aria-label="Dialogue" placeholder="Say something as your character..." value={text} onChange={e=>setText(e.target.value)}/>}
    {(type==="attack"||type==="travel")&&<label className="studio-field"><span>{type==="attack"?"Opponent":"Destination"}</span><select value={target} onChange={e=>setTarget(e.target.value)}><option value="">Select</option>{(type==="attack"?party.players.filter(c=>c.id!==actor.id&&c.location===actor.location).map(c=>[c.id,c.name]):party.locations.filter(l=>l!==actor.location).map(l=>[l,l])).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>}
    <button className="studio-primary" disabled={!allowedActor(party,actor.id)} onClick={submit}>{mode==="simultaneous"?"Submit round action":"Submit action"}</button>
    {fields.multiplayerMode==="hybrid"&&party.combat&&<button disabled={Object.keys(party.pending).length>0} onClick={()=>{try{store(leaveCombat(party))}catch(e){setNotice(e.message)}}}>Return to exploration</button>}
    {notice&&<p role="alert" className="studio-note">{notice}</p>}</div></section>
    <aside className="studio-panel party-status"><h2>Party</h2>{party.players.filter(c=>c.location===actor.location||c.id===actor.id).map(c=><article key={c.id} className="studio-entry"><strong>{c.name}</strong><p>{c.location} · {Object.hasOwn(party.pending,c.id)?"Ready":allowedActor(party,c.id)?"Can act":"Waiting"}</p>{systems.health&&<><progress value={c.health} max={c.maxHealth}/><p>HP {c.health}/{c.maxHealth}</p></>}{c.id===actor.id&&systems.inventory&&<p>Inventory: {c.inventory.join(", ")||"Empty"}</p>}</article>)}<small>Players outside your location do not appear in this scene.</small></aside></div>
  </main>
}
