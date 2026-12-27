import { useState } from "react"
import { applyStoryTurn, EVENT_TYPES } from "../game/storyTurn"
import { initialWorldState } from "../game/worldConfig"
import ForgeIcon from "./ForgeIcon"

export default function CreatorSandbox({story}) {
  const [state,setState]=useState(()=>initialWorldState(story))
  const [events,setEvents]=useState([])
  const [type,setType]=useState("health")
  const [target,setTarget]=useState("")
  const [amount,setAmount]=useState("-5")
  const [reason,setReason]=useState("Creator test")
  const [notice,setNotice]=useState("")
  function test() {
    try {
      const result=applyStoryTurn(story,state,{narration:"Creator sandbox test.",memory:"",events:[...events,{type,target,amount:Number(amount),reason}]})
      setState(result.state);setEvents([]);setNotice(result.receipts.join(" · ")||"Valid turn — no visible change")
    } catch(error){setNotice("Rejected: "+error.message)}
  }
  return <section className="studio-section df-sandbox"><h3><ForgeIcon name="testing"/> Mechanics sandbox</h3><p className="studio-muted">Try a proposed game event using this draft's actual rules. Nothing here saves to an adventure or calls OpenAI. For multi-event turns, queue events first.</p>
    <div className="studio-fields">
      <label className="studio-field"><span>Event type</span><select value={type} onChange={e=>setType(e.target.value)}>{EVENT_TYPES.map(t=><option key={t}>{t}</option>)}</select></label>
      <label className="studio-field"><span>Target (exact configured name; blank for health, XP, time)</span><input value={target} onChange={e=>setTarget(e.target.value)}/></label>
      <label className="studio-field"><span>Amount (signed number)</span><input type="number" value={amount} onChange={e=>setAmount(e.target.value)}/></label>
      <label className="studio-field"><span>Reason / public fact</span><input value={reason} onChange={e=>setReason(e.target.value)}/></label>
    </div>
    <div className="df-sandbox-actions"><button type="button" onClick={()=>setEvents(e=>[...e,{type,target,amount:Number(amount),reason}])} disabled={events.length>=15}>Queue event ({events.length})</button><button type="button" onClick={test}>Test turn</button><button type="button" onClick={()=>{setState(initialWorldState(story));setEvents([]);setNotice("Reset to current draft defaults.")}}>Reset sandbox</button></div>
    {notice&&<p role="status" className="studio-note">{notice}</p>}
    <details open><summary>Test state</summary><pre>{JSON.stringify(state,null,2)}</pre></details>
    {events.length>0&&<button onClick={()=>setEvents([])}>Clear queued events</button>}
  </section>
}
