import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import ForgeIcon from "./ForgeIcon"
import {readFavorites,toggleFavorite,readComments,saveComment,removeComment,recommendStories,storyGenres,genreLabel} from "../storyCatalog.js"
import {storyAudience,mayPlayStory} from "../game/creatorTools.js"
import {readProfile} from "../profileData.js"
import "./StoryCard.css"

function Cover({story}) {
  return story.cover?<img src={story.cover} alt={story.title+" cover"}/>:<div className="story-cover-art"><ForgeIcon name={({Action:"combat",Romance:"romance",Fantasy:"fantasy","Dark Fantasy":"endings","Sci-Fi":"world"})[story.genre]||"forge"}/></div>
}
export default function StoryCard({story,onOpen,triggerLabel}) {
  return triggerLabel?<button className="holo-primary" onClick={()=>onOpen(story)}>{triggerLabel} →</button>:<button className="story-card story-card-button" data-genre={story.genre} onClick={()=>onOpen(story)} aria-label={"View details for "+story.title}>
    <div className="story-cover"><Cover story={story}/></div>
    <div className="story-info"><h3>{story.title}</h3><p className="story-genre">{genreLabel(story)}{storyAudience(story)==="18+"?" · 18+":""}</p><p>{story.description||"No description yet."}</p><span className="story-view-label">View story →</span></div>
  </button>
}

export function StoryDetails({story,catalog=[],onClose,onOpen,onPlay,owned=false}) {
  const [favorites,setFavorites]=useState(readFavorites),[comments,setComments]=useState(()=>readComments(story.id))
  const [comment,setComment]=useState(""),[notice,setNotice]=useState("")
  const panel=useRef(null),close=useRef(null)
  useEffect(()=>{
    const previous=document.activeElement,overflow=document.body.style.overflow
    document.body.style.overflow="hidden";close.current?.focus()
    return()=>{document.body.style.overflow=overflow;previous?.focus?.()}
  },[])
  function keydown(e){
    if(e.key==="Escape"){e.preventDefault();onClose()}
    if(e.key==="Tab"){
      const items=[...panel.current.querySelectorAll('button:not([disabled]),textarea,input,select,a[href]')]
      if(e.shiftKey&&document.activeElement===items[0]){e.preventDefault();items.at(-1)?.focus()}
      else if(!e.shiftKey&&document.activeElement===items.at(-1)){e.preventDefault();items[0]?.focus()}
    }
  }
  const favorite=favorites.some(s=>String(s.id)===String(story.id))
  function updateFavorite(){try{setFavorites(toggleFavorite(story));window.dispatchEvent(new Event("dreamforge-change"));setNotice("")}catch{setNotice("Unable to save favorite on this device.")}}
  function post(e){e.preventDefault();try{setComments(saveComment(story.id,{id:crypto.randomUUID(),name:readProfile().name||"Player",text:comment,at:Date.now()}));setComment("");setNotice("")}catch(err){setNotice(err.message||"Unable to save comment.")}}
  const recs=recommendStories(story,catalog,favorites)
  const tags=Array.isArray(story.tags)?story.tags:typeof story.hashtags==="string"?story.hashtags.split(/[,\s]+/).filter(Boolean):[]
  const content=<div className="story-details-overlay" onClick={onClose}>
    <div ref={panel} className="story-details-panel df-world-detail" role="dialog" aria-modal="true" aria-label={story.title} onClick={e=>e.stopPropagation()} onKeyDown={keydown}>
      <button ref={close} className="story-details-close" onClick={onClose} aria-label="Close story details">×</button>
      <div className="df-world-detail-hero">
        {story.cover&&<img className="df-world-backdrop" src={story.cover} alt=""/>}
        <div className="df-world-portrait"><Cover story={story}/></div>
        <div className="df-world-title"><span className="df-world-kind"><ForgeIcon name="world"/>{owned?"Your created world":"Interactive story"}</span><h1>{story.title}</h1><p>Created by {owned?readProfile().name:story.creator||"Dreamforge"}</p><div className="story-details-tags">{[...new Set([...storyGenres(story),...tags,storyAudience(story)].filter(Boolean))].map(t=><span key={t}>{t}</span>)}</div>
          <div className="story-details-actions"><button className="story-play-button" disabled={!mayPlayStory(story)} title={!mayPlayStory(story)?"Verified adult account required":undefined} onClick={()=>onPlay(story)}><ForgeIcon name={mayPlayStory(story)?"intro":"lock"}/>{mayPlayStory(story)?"Start new world":"18+ · locked"}</button><button className={"story-secondary-button "+(favorite?"active":"")} aria-pressed={favorite} onClick={updateFavorite}>{favorite?"♥ Favorited":"♡ Favorite"}</button></div>
          {notice&&<p role="alert">{notice}</p>}
        </div>
      </div>
      <div className="df-world-detail-body">
        <section className="df-world-section"><h2><ForgeIcon name="library"/>Description</h2><p className="df-world-description">{story.description||"No description added yet."}</p></section>
        {recs.length>0&&<section className="df-world-section"><div className="df-world-section-head"><h2><ForgeIcon name="forge"/>Recommended</h2><small>From the Discover collection</small></div><div className="df-recommended-grid">{recs.map(s=><StoryCard key={s.id} story={s} onOpen={onOpen}/>)}</div></section>}
        <section className="df-world-section"><div className="df-world-section-head"><h2><ForgeIcon name="relationships"/>Comments <small>{comments.length}</small></h2><small>On this device</small></div>
          <form className="df-comment-form" onSubmit={post}><textarea aria-label="Write a comment" placeholder="Share your thoughts about this story…" value={comment} maxLength={1000} onChange={e=>setComment(e.target.value)}/><div><small>{comment.length}/1,000</small><button disabled={!comment.trim()}>Post comment</button></div></form>
          {comments.length?comments.slice().reverse().map(c=><article key={c.id} className="df-comment"><span className="df-comment-icon"><ForgeIcon name="profile"/></span><div><strong>{c.name}</strong> <small>{new Date(c.at).toLocaleDateString()}</small><p>{c.text}</p></div><button aria-label="Delete your comment" onClick={()=>{try{setComments(removeComment(story.id,c.id))}catch{setNotice("Unable to delete comment.")}}}>×</button></article>):<p className="df-comment-empty">No comments yet. Be the first to share your thoughts.</p>}
          {notice&&<p role="alert">{notice}</p>}
        </section>
      </div>
    </div>
  </div>
  return typeof document==="undefined"?content:createPortal(content,document.body)
}
