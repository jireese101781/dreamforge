import { useRef, useState, useEffect } from "react"
import ForgeIcon from "./ForgeIcon"
import StoryCard from "./StoryCard"

// Starter collection has no live popularity analytics; the featured five are curated.
export default function HologramCarousel({stories,onNavigate,onOpen,detailOpen=false}) {
  const [index,setIndex]=useState(0)
  const start=useRef(null)
  const suppressClick=useRef(false)
  const [paused,setPaused]=useState(false),[hovered,setHovered]=useState(false),[focused,setFocused]=useState(false),[hidden,setHidden]=useState(false),[reduced,setReduced]=useState(false)
  useEffect(()=>{
    const media=window.matchMedia("(prefers-reduced-motion: reduce)")
    const motion=()=>setReduced(media.matches),visibility=()=>setHidden(document.hidden)
    motion();visibility();media.addEventListener("change",motion);document.addEventListener("visibilitychange",visibility)
    return()=>{media.removeEventListener("change",motion);document.removeEventListener("visibilitychange",visibility)}
  },[])
  const auto=!paused&&!hovered&&!focused&&!hidden&&!reduced&&!detailOpen&&stories.length>1
  useEffect(()=>{if(!auto)return;const timer=setTimeout(()=>setIndex(i=>(i+1)%stories.length),5000);return()=>clearTimeout(timer)},[auto,index,stories.length])
  const story=stories[index%stories.length]
  const move=delta=>setIndex(i=>(i+delta+stories.length)%stories.length)
  function pointerStart(e) {
    if(!e.currentTarget.contains(e.target)||(e.button!==0 && e.pointerType==="mouse")) return
    start.current={x:e.clientX,y:e.clientY}
    suppressClick.current=false
  }
  function pointerEnd(e) {
    if(!start.current||!e.currentTarget.contains(e.target)) return
    const dx=e.clientX-start.current.x,dy=e.clientY-start.current.y
    start.current=null
    if(Math.abs(dx)>45 && Math.abs(dx)>Math.abs(dy)*1.3){suppressClick.current=true;move(dx<0?1:-1)}
  }
  if(!story)return null
  return <section className="holo-carousel" onMouseEnter={()=>setHovered(true)} onMouseLeave={()=>setHovered(false)} onFocusCapture={()=>setFocused(true)} onBlurCapture={e=>{if(!e.currentTarget.contains(e.relatedTarget))setFocused(false)}} aria-roledescription="carousel" aria-label="Featured stories">
    <div className="holo-heading"><div><span className="holo-orbit-icon"><ForgeIcon name="forge"/></span><h2>Featured stories</h2></div><div className="df-holo-status"><button className="df-holo-pause" onClick={()=>setPaused(p=>!p)} disabled={reduced} aria-label={paused?"Resume automatic slides":"Pause automatic slides"}>{reduced?"Manual":paused?"▶ Auto":"Ⅱ Pause"}</button><span className="holo-counter">{String(index+1).padStart(2,"0")} / {String(stories.length).padStart(2,"0")}</span></div></div>
    <div className="holo-stage" onPointerDown={pointerStart} onPointerUp={pointerEnd} onPointerCancel={()=>{start.current=null}} onClickCapture={e=>{if(suppressClick.current){e.stopPropagation();e.preventDefault();suppressClick.current=false}}} onKeyDown={e=>{if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();move(e.key==="ArrowLeft"?-1:1)}}}>
      <div className="holo-grid" aria-hidden="true"/>
      <div className="holo-beam" aria-hidden="true"/>
      <div className="holo-story" key={story.title}>
        <div className="holo-copy">
          <span className="holo-genre"><ForgeIcon name="world"/>{story.genre}</span>
          <h3>{story.title}</h3>
          <p>{story.description}</p>
          <div className="holo-actions"><StoryCard story={story} onOpen={onOpen} triggerLabel="View story" /><button className="holo-secondary" onClick={()=>onNavigate("library")}>My library</button></div>
        </div>
        <div className="holo-projector" aria-hidden="true">
          <div className="holo-ring ring-one"/><div className="holo-ring ring-two"/>
          <div className="holo-portrait" data-genre={story.genre}>
            {story.cover?<img src={story.cover} alt="" draggable={false}/>:<ForgeIcon name="forge"/>}
            <div className="holo-scanlines"/><div className="holo-corner top"/><div className="holo-corner bottom"/>
          </div>
          <div className="holo-platform"><i/><i/><i/></div>
        </div>
      </div>
    </div>
    <div className="holo-controls">
      <button className="holo-arrow" aria-label="Previous featured story" onClick={()=>move(-1)}>‹</button>
      <div className="holo-thumbnails">{stories.map((item,i)=><button key={item.title} onClick={()=>setIndex(i)} className={index===i?"active":""} aria-label={`Featured story ${i+1}: ${item.title}`} aria-pressed={index===i}>{item.cover?<img src={item.cover} alt="" draggable={false}/>:<ForgeIcon name="forge"/>}<span>{item.title}</span></button>)}</div>
      <button className="holo-arrow" aria-label="Next featured story" onClick={()=>move(1)}>›</button>
    </div>
    <div className="holo-sr" aria-live={auto?"off":"polite"}>{story.title}, story {index+1} of {stories.length}</div>
  </section>
}
