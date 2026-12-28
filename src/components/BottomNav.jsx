import {useState,useEffect} from "react"
import {HistoryList,readProfile} from "./WorldHub"
import ForgeIcon from "./ForgeIcon"
import {ProfileBadge} from "./ProfileAppearance"

const links = [
  ["home", "Home"],
  ["categories", "Categories"],
  ["multiplayer", "Multiplayer"],
  ["characters", "Characters"],
  ["library", "Library"],
  ["worlds","Worlds"],
  ["favorites","Favorites"],
  ["settings", "Settings"],
  ["profile","Profile"]
]

function BottomNav({ onNavigate, currentPage,stories=[],onPlay }) {
  const [profile,setProfile]=useState(readProfile)
  useEffect(()=>{const fn=()=>setProfile(readProfile());window.addEventListener("dreamforge-change",fn);return()=>window.removeEventListener("dreamforge-change",fn)},[])
  const activePage = currentPage === "category" ? "categories" : currentPage
  return (
    <nav className="df-nav" aria-label="Main navigation">
      <button className="df-brand" onClick={() => onNavigate("home")} aria-label="Dreamforge home">
        <span className="df-brand-mark" aria-hidden="true"><ForgeIcon name="forge"/></span> Dreamforge
      </button>
      <div className="df-nav-links">
        {links.map(([page, label]) => (
          <button key={page} onClick={() => onNavigate(page)} className={activePage === page ? "active" : ""} aria-current={activePage === page ? "page" : undefined}>
            <span className="df-nav-icon" aria-hidden="true"><ForgeIcon name={page}/></span><span className="df-nav-label">{label}</span>
          </button>
        ))}
      </div>
      <section className="df-nav-history"><h3>History</h3><HistoryList stories={stories} onPlay={onPlay} compact/></section>
      <button className="df-nav-profile" onClick={()=>onNavigate("profile")}><ProfileBadge image={profile.avatar}/><strong>{profile.name||"Player"}</strong><span>›</span></button>
    </nav>
  )
}

export default BottomNav
