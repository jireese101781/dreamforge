import {useState,useEffect} from "react"
import StoryCard from "./StoryCard"
import ForgeIcon from "./ForgeIcon"
import {ProfileBadge,ProfileBannerArt} from "./ProfileAppearance"
import ProfileCropper from "./ProfileCropper"
import {readFavorites} from "../storyCatalog.js"
import {readProfile} from "../profileData.js"
import {localAdventureHistory,listAdventureProgress,readAdventureProgress,writeAdventureProgress,deleteAdventureProgress} from "../game/adventureStorage.js"
export {readFavorites,readProfile}
function formatHistory(rows,stories=[]){
 return rows.flatMap(p=>{
  const source=stories.find(s=>String(s.id)===String(p.story?.sourceStoryId??p.storyId))
  const story=p.story?.title?{...p.story,cover:p.story.cover||source?.cover||""}:source
  return story&&p.messages?.length?[{...p,story}]:[]
 }).sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned)||(b.updatedAt||0)-(a.updatedAt||0))
}
export function readHistory(stories=[]){return formatHistory(localAdventureHistory(),stories)}
function useHistory(stories){
 const [rows,setRows]=useState(()=>localAdventureHistory())
 const [error,setError]=useState("")
 useEffect(()=>{
  let alive=true
  const reload=()=>listAdventureProgress().then(items=>{if(alive){setRows(items);setError("")}}).catch(()=>{if(alive)setError("Some saved adventures could not be loaded. Your saves have not been changed.")})
  reload()
  window.addEventListener("dreamforge-change",reload)
  window.addEventListener("storage",reload)
  return()=>{alive=false;window.removeEventListener("dreamforge-change",reload);window.removeEventListener("storage",reload)}
 },[])
 return {entries:formatHistory(rows,stories),error}
}
export function HistoryList({stories=[],onPlay,compact=false}){
 const {entries,error}=useHistory(stories)
 const [menu,setMenu]=useState(null),[notice,setNotice]=useState(""),[saving,setSaving]=useState(false)
 async function edit(entry,action){
  if(saving)return
  setSaving(true);setNotice("")
  try{
   const p=await readAdventureProgress(entry.storyId)
   if(!p)throw Error("This adventure no longer exists.")
   if(action==="delete"){
    if(!confirm("Delete this saved adventure? The original story will remain."))return
    await deleteAdventureProgress(entry.storyId,p)
   }else if(action==="new"){
    onPlay(p.story||entry.story,true)
   }else{
    let changes
    if(action==="pin")changes={pinned:!p.pinned}
    else{const name=prompt("Adventure name",p.label||entry.story.title);if(!name?.trim())return;changes={label:name.trim().slice(0,100)}}
    await writeAdventureProgress({...p,...changes,updatedAt:Math.max(Date.now(),Number(p.updatedAt||0)+1)},p)
   }
   setMenu(null);window.dispatchEvent(new Event("dreamforge-change"))
  }catch(e){setNotice(e.message||"Unable to update this adventure.")}
  finally{setSaving(false)}
 }
 return <div className={"df-history-list "+(compact?"compact":"")}>{(error||notice)&&<p role="alert" className="df-history-empty">{notice||error}</p>}{entries.length?entries.map(e=><div className="df-history-entry" key={e.key}><button className="df-history-open" onClick={()=>onPlay(e.story)}>{e.story.cover?<img src={e.story.cover} alt=""/>:<span className="df-history-art">✦</span>}<span><strong>{e.pinned?"⌖ ":""}{e.label||e.story.title}</strong><small>{String(e.messages.at(-1)?.text||"").replace(/[*]/g,"").replace(/\s+/g," ")}</small></span></button><button aria-label="Adventure options" className="df-history-more" onClick={()=>setMenu(menu===e.key?null:e.key)}>⋮</button>{menu===e.key&&<div className="df-history-menu"><button onClick={()=>edit(e,"pin")}>{e.pinned?"Unpin":"Pin"}</button><button onClick={()=>edit(e,"rename")}>Rename</button><button disabled={saving} onClick={()=>edit(e,"new")}>New world</button><button onClick={()=>edit(e,"delete")}>Delete</button></div>}</div>):<p className="df-history-empty">Your adventures will appear here.</p>}</div>
}

export function ProfilePage({stories=[],catalog=[],onNavigate,onOpen,onPlay}){
  const [profile,setProfile]=useState(readProfile),[tab,setTab]=useState("library"),[editing,setEditing]=useState(false),[draft,setDraft]=useState(null),[crop,setCrop]=useState(null),[notice,setNotice]=useState("")
  const [,refresh]=useState(0)
  useEffect(()=>{const update=()=>{refresh(v=>v+1);setProfile(readProfile())};window.addEventListener("dreamforge-change",update);return()=>window.removeEventListener("dreamforge-change",update)},[])
  const favorites=readFavorites(),{entries:history}=useHistory([...stories,...catalog])
  function save(p){try{localStorage.setItem("dreamforge_profile",JSON.stringify(p));setProfile(p);window.dispatchEvent(new Event("dreamforge-change"));setNotice("");return true}catch{setNotice("Unable to save. Browser storage may be full.");return false}}
  function upload(kind,file){if(!file)return;if(!file.type.startsWith("image/")||file.size>5*1024*1024){setNotice("Choose an image up to 5 MB.");return}setCrop({kind,file});setNotice("")}
  function edit(){setDraft({...profile});setEditing(true)}
  const tabItems=[["library","library","My Library"],["favorites","romance","Favorites"],["activity","simulation","Activity"],["account","settings","Account settings"]]
  return <div className="df-profile-display">
    <section className="df-profile-hero">
      <div className="df-profile-banner-wrap"><ProfileBannerArt image={profile.banner}/><label className="df-image-edit"><ForgeIcon name="media"/>Change banner<input type="file" accept="image/*" onChange={e=>{upload("banner",e.target.files[0]);e.target.value=""}}/></label></div>
      <div className="df-profile-main"><div className="df-profile-avatar-wrap"><ProfileBadge image={profile.avatar}/><label className="df-avatar-edit" title="Change profile picture"><ForgeIcon name="media"/><input aria-label="Change profile picture" type="file" accept="image/*" onChange={e=>{upload("avatar",e.target.files[0]);e.target.value=""}}/></label></div><div className="df-profile-name"><h1>{profile.name||"Dreamforge Player"}</h1><p>{profile.bio||"Your worlds. Your adventures."}</p></div><button className="df-profile-edit-button" onClick={edit}>Edit profile</button></div>
      {editing&&<form className="df-profile-edit-form" onSubmit={e=>{e.preventDefault();if(save({...profile,name:draft.name.trim()||"Dreamforge Player",bio:draft.bio.trim()}))setEditing(false)}}><label>Display name<input value={draft.name} maxLength={60} onChange={e=>setDraft({...draft,name:e.target.value})}/></label><label>Bio<textarea value={draft.bio} maxLength={500} placeholder="Tell other adventurers about yourself…" onChange={e=>setDraft({...draft,bio:e.target.value})}/></label><div className="df-profile-edit-actions"><button type="button" onClick={()=>setEditing(false)}>Cancel</button><button>Save profile</button></div></form>}
      {notice&&<p className="df-profile-notice" role="alert">{notice}</p>}
      <div className="df-profile-stats">{[["library","Created worlds",stories.length,"library"],["romance","Favorites",favorites.length,"favorites"],["world","Adventures",history.length,"activity"]].map(([icon,label,count,target])=><button key={label} onClick={()=>setTab(target)}><span><ForgeIcon name={icon}/></span><div><strong>{count}</strong><small>{label}</small></div></button>)}</div>
    </section>
    <div className="df-profile-tabs" aria-label="Profile sections">{tabItems.map(([id,icon,label])=><button key={id} aria-pressed={tab===id} onClick={()=>setTab(id)}><ForgeIcon name={icon}/>{label}</button>)}</div>
    {tab==="account"?<section className="df-profile-account"><div className="df-profile-section-head"><h2>Account settings</h2><p>Manage your local identity and appearance.</p></div>
      <div className="df-profile-account-row"><span><ForgeIcon name="profile"/></span><div><h3>Profile information</h3><p>Display name and biography</p></div><button onClick={()=>{edit();window.scrollTo({top:0,behavior:"smooth"})}}>Edit</button></div>
      <div className="df-profile-account-row"><span><ForgeIcon name="media"/></span><div><h3>Profile artwork</h3><p>Use preset themes or your own cropped images.</p></div><div className="df-art-actions">{profile.avatar&&<button onClick={()=>save({...profile,avatar:""})}>Remove avatar</button>}{profile.banner&&<button onClick={()=>save({...profile,banner:""})}>Remove banner</button>}<button onClick={()=>onNavigate("theme")}>Theme settings</button></div></div>
      <div className="df-profile-account-row"><span><ForgeIcon name="lock"/></span><div><h3>Account and security</h3><p>Local guest profile · accounts and cloud sync are not connected.</p></div><button onClick={()=>onNavigate("settings")}>Account options</button></div>
    </section>:tab==="activity"?<section className="df-profile-account"><div className="df-profile-section-head"><h2>Adventure history</h2><p>Continue your saved worlds.</p></div><HistoryList stories={[...stories,...catalog]} onPlay={onPlay}/></section>:<section><div className="df-profile-section-head"><h2>{tab==="library"?"My Library":"Favorite worlds"}</h2><button onClick={()=>onNavigate(tab==="library"?"library":"home")}>{tab==="library"?"Manage worlds":"Discover worlds"} →</button></div>{(tab==="library"?stories:favorites).length?<div className="library-story-grid df-profile-story-grid">{(tab==="library"?stories:favorites).map(s=><StoryCard key={s.id||s.title} story={s} onOpen={onOpen}/>)}</div>:<div className="df-profile-empty"><ForgeIcon name={tab==="library"?"library":"romance"}/><h3>{tab==="library"?"Your collection starts here":"No favorite worlds yet"}</h3><button onClick={()=>onNavigate(tab==="library"?"library":"home")}>{tab==="library"?"Open library":"Explore Discover"}</button></div>}</section>}
    {crop&&<ProfileCropper kind={crop.kind} file={crop.file} onClose={()=>setCrop(null)} onSave={data=>{const saved=save({...profile,[crop.kind]:data});if(saved)setCrop(null);return saved}}/>}
  </div>
}
