import ForgeIcon from "./ForgeIcon"
import { PARTICLES, readTheme } from "../theme.js"

export function ParticleGlyph({ kind }) {
  return kind==="forge" ? <ForgeIcon name="forge"/> : <span>{PARTICLES.find(p=>p.id===kind)?.glyph||"✧"}</span>
}

// Deterministic motion: no per-frame React updates and no canvas or dependency.
function ParticleField({kind, count, side=""}) {
  if(kind==="off")return null
  return <div className={"df-particle-field "+side} data-kind={kind} aria-hidden="true">
    {Array.from({length:count},(_,i)=>{
      const seed=i+(side==="right"?43:0)
      const style={
        "--px":((seed*37+13)%97)+"%", "--py":((seed*61+21)%100)+"%",
        "--size":(5+(seed*7%13))+"px", "--drift":((seed*19%67)-33)+"px",
        "--rise":(-25-(seed*13%85))+"px", "--duration":(9+seed%12)+"s",
        "--delay":(-((seed*2.7)%20))+"s", "--brightness":(.22+(seed%5)*.12).toFixed(2),
        "--spin":((seed*49%110)-55)+"deg",
      }
      return <i key={i} style={style}><ParticleGlyph kind={kind}/></i>
    })}
  </div>
}

export function AdventureParticles({kind=readTheme().particles}) {
  if(kind==="off")return null
  return <div className="df-adventure-particles" aria-hidden="true">
    <ParticleField kind={kind} count={24} side="left"/>
    <ParticleField kind={kind} count={24} side="right"/>
  </div>
}

export function ParticlePreview({kind}) {
  return <div className="df-particle-preview" aria-hidden="true"><ParticleField kind={kind} count={12}/>{kind==="off"&&<span>—</span>}</div>
}

export function HomeParticles({kind=readTheme().particles}){
  return <div className="df-home-atmosphere" aria-hidden="true"><ParticleField kind={kind} count={38}/></div>
}
