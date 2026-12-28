import { displayTranscript, settleNarrationTurn } from "./game/narrationReveal.js"
import { useState, useRef, useCallback } from "react"
import BottomNav from "./components/BottomNav"
import { readFavorites, ProfilePage, HistoryList } from "./components/WorldHub"
import ForgeIcon from "./components/ForgeIcon"
import ThemeSettings from "./components/ThemeSettings"
import {MySlashCommands,MatureContentSettings} from "./components/CreatorExtras"
import {mayPlayStory,ADULT_LOCK_MESSAGE,storyForAI} from "./game/creatorTools.js"
import HologramCarousel from "./components/HologramCarousel"
import CharacterCreator from "./components/CharacterStudio"
import StoryCard, {StoryDetails} from "./components/StoryCard"
import {categories,matchesCategory,filterStories,genreLabel} from "./storyCatalog.js"
import {HomeParticles} from "./components/ThemeParticles"
import {ProfileBadge} from "./components/ProfileAppearance"
import {readProfile} from "./profileData.js"
import { PrologueScreen, StoryGame } from "./components/Adventure"
import StoryCreator from "./components/CreatorStudio"
import MultiplayerPage from "./components/MultiplayerPage"
import { initialWorldState, readWorldConfig, openingNarration } from "./game/worldConfig"
import { readTurnState } from "./game/storyTurn"
import { buildMemoryContext, checkpointMemory, rewindMemory, withAdventureNotes } from "./game/recall"
import {readAdventureProgress,writeAdventureProgress} from "./game/adventureStorage.js"
import {resolveEquippedCharacter,equipCharacter} from "./game/characterSelection"
import CharacterSelector from "./components/CharacterSelector"
import { checkStoryServer } from "./game/storyApi"
import { AI_TURN_TIMEOUT_MS, CLAUDE_TURN_TIMEOUT_MS, STORY_API_PROTOCOL, prepareRecentHistory, getStoryMode, canAffordTurn } from "./game/storyLimits"
import "./obsidian.css"
import "./holographic.css"

const starterStories = [
  {
    title: "The Last Shinobi",
    cover: "/art/featured-shinobi.webp",
    genre: "Action",
    category: "Action",
    description: "A young warrior discovers a hidden power."
  },
  {
    title: "Moonlit Hearts",
    cover: "/art/featured-moonlit.webp",
    genre: "Romance",
    category: "Romance",
    description: "Two strangers meet beneath the night sky."
  },
  {
    title: "Kingdom of Ash",
    cover: "/art/featured-kingdom.webp",
    genre: "Fantasy",
    category: "Fantasy",
    description: "A forgotten kingdom begins to awaken."
  },
  {
    title: "Demon's Oath",
    cover: "/art/featured-demon.webp",
    genre: "Dark Fantasy",
    category: "Fantasy",
    description: "A cursed warrior makes a dangerous pact."
  },
  {
    title: "Cyber Tokyo",
    cover: "/art/featured-cyber.webp",
    genre: "Sci-Fi",
    category: "Action",
    description: "A hacker uncovers a secret buried beneath the city."
  },
  {
    title: "Summer Promise",
    genre: "Romance",
    category: "Romance",
    description: "A summer friendship slowly becomes something more."
  },
  {
    title: "Across the Stars",
    genre: "Romance",
    category: "Romance",
    description: "Two souls meet across impossible worlds."
  },
  {
    title: "Warborn",
    genre: "Action",
    category: "Action",
    description: "A forgotten soldier rises from the ruins."
  },
  {
    title: "Dragon Hunter",
    genre: "Action",
    category: "Action",
    description: "A lone hunter takes on creatures thought extinct."
  },
  {
    title: "The Arcane Crown",
    genre: "Fantasy",
    category: "Fantasy",
    description: "A mysterious crown chooses an unlikely heir."
  },
  {
    title: "Realm of Dragons",
    cover: "/art/featured-dragons.webp",
    genre: "Fantasy",
    category: "Fantasy",
    description: "An ancient dragon awakens beneath the mountains."
  },
  {
    title: "Blood Moon",
    genre: "Dark Fantasy",
    category: "Fantasy",
    description: "A strange moon appears over a cursed kingdom."
  }
].map((story,i)=>({...story,id:"starter-"+i}))

function StorySection({ title, category, onSeeAll, onOpen }) {
  const sectionStories = category
    ? starterStories.filter(story => matchesCategory(story, category))
    : [starterStories[0], starterStories[2], starterStories[1], starterStories[4], starterStories[3]]
  return (
    <section className="df-section">
      <div className="section-header">
        <h2>{title}</h2>
        <button onClick={() => onSeeAll(category || "categories")}>See All →</button>
      </div>
      <div className="story-row">
        {sectionStories.map(story => <StoryCard key={story.id} story={story} onOpen={onOpen} />)}
      </div>
    </section>
  )
}

function CategoriesPage({ onNavigate }) {
  return (
    <main className="df-page df-category-page">
      <div className="df-page-heading df-holo-page-heading"><span className="df-page-emblem"><ForgeIcon name="categories"/></span><div><h1>Categories</h1><p>Find a world that fits your next adventure.</p></div></div>
      <div className="category-grid">
        {categories.map(([icon, name, description]) => (
          <button key={name} data-genre={name} onClick={() => onNavigate(name)}>
            <span className="df-category-icon" aria-hidden="true"><ForgeIcon name={icon}/></span>
            <strong>{name}</strong>
            <small>{description}</small>
            <span className="df-category-count">{starterStories.filter(story => matchesCategory(story, name)).length} stories →</span>
          </button>
        ))}
      </div>
    </main>
  )
}

/* =========================
   CHARACTER CREATOR
========================= */

/* =========================
   CHARACTER CARD
========================= */

function CharacterCard({
  character,
  onEdit,
  onDelete, equipped, onEquip
}) {
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <div className="character-card">

      {character.avatar ? (
        <img
          src={character.avatar}
          alt={character.name}
          className="character-card-image"
        />
      ) : (
        <div className="character-avatar">
          <ForgeIcon name="characters"/>
        </div>
      )}

      <h2>{character.name}</h2>

      {character.age && (
        <p>Age: {character.age}</p>
      )}

      {character.gender && (
        <p>Gender: {character.gender}</p>
      )}

      {character.personality && (
        <p>{character.personality}</p>
      )}

      {character.advanced && (
        <div className="advanced-badge">
          ⚙️ Advanced
        </div>
      )}

      <button type="button" className={"character-equip-button"+(equipped?" equipped":"")} aria-pressed={!!equipped} onClick={()=>onEquip(character)}>{equipped?"✓ Equipped":"Equip"}</button>

      <button
        className="character-menu-button"
        aria-label={`Options for ${character.name}`}
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen(!menuOpen)}
      >
        ⋯
      </button>

      {menuOpen && (
        <div className="character-menu">

          <button
            onClick={() => {
              setMenuOpen(false)
              onEdit(character)
            }}
          >
            ✏️ Edit
          </button>

          <button
            className="delete-option"
            onClick={() => {
              setMenuOpen(false)
              onDelete(character.id)
            }}
          >
            🗑️ Delete
          </button>

        </div>
      )}

    </div>
  )
}

/* =========================
   CHARACTERS PAGE
========================= */

function CharactersPage({
  characters,
  onCreate,
  onDelete
}) {
  const [equippedId,setEquippedId]=useState(()=>resolveEquippedCharacter(characters)?.id)
  const [creating, setCreating] = useState(false)
  const [editingCharacter, setEditingCharacter] =
    useState(null)

  function startEditing(character) {
    setEditingCharacter(character)
    setCreating(true)
  }

  function saveCharacter(character) {
    onCreate(character)
    setCreating(false)
    setEditingCharacter(null)
  }

  if (creating) {
    return (
      <CharacterCreator
        editingCharacter={editingCharacter}
        onBack={() => {
          setCreating(false)
          setEditingCharacter(null)
        }}
        onCreate={saveCharacter}
      />
    )
  }

  return (
    <main className="df-page">

      <div className="page-header df-holo-page-heading">

        <div className="df-heading-title"><span className="df-page-emblem"><ForgeIcon name="characters"/></span><div>
          <h1>Characters</h1>
          <p>Build your roster and equip a character for your next story.</p>
        </div></div>

        <button onClick={() => setCreating(true)}>
          ＋ Create Character
        </button>

      </div>

      {characters.length === 0 ? (
        <div className="empty-state">

          <div className="df-empty-icon" aria-hidden="true"><ForgeIcon name="characters"/></div>
          <h2>No Characters Yet</h2>

          <p>
            Create your first character and use them
            across your stories.
          </p>

          <button onClick={() => setCreating(true)}>
            ＋ Create Your First Character
          </button>

        </div>
      ) : (
        <div className="character-grid">

          {characters.map((character) => (
            <CharacterCard
              key={character.id}
              character={character}
              onEdit={startEditing}
              onDelete={onDelete}
              equipped={equippedId===character.id}
              onEquip={c=>{try{setEquippedId(equipCharacter(c))}catch{alert("Could not save equipped character.")}}}
            />
          ))}

        </div>
      )}

    </main>
  )
}

/* =========================
   PLAY STORY
========================= */

/* =========================
   LIBRARY
========================= */

function hasStoryProgress(storyId) {
  try {
    const progress = JSON.parse(localStorage.getItem(`dreamforge_progress_${storyId}`) || "null")
    return Array.isArray(progress?.messages) && progress.messages.length > 0
  } catch {
    return false
  }
}

function LibraryPage({
  stories,
  onCreate,
  onDelete,
  onPlay,
  onOpen
}) {
  const [creating, setCreating] = useState(false)
  const [editingStory, setEditingStory] = useState(null)
  const [libraryTab,setLibraryTab]=useState("library")
  const [selecting,setSelecting]=useState(false)
  const [selected,setSelected]=useState([])
  const drafts=Object.keys(localStorage).filter(k=>k.startsWith("dreamforge_creator_draft_v3_")).flatMap(key=>{try{const data=JSON.parse(localStorage.getItem(key));return data?.story?[{key,story:data.story,id:key.slice("dreamforge_creator_draft_v3_".length)}]:[]}catch{return []}})
  function bulkDelete(){if(!selected.length||!window.confirm("Delete selected entries?"))return;if(libraryTab==="drafts"){selected.forEach(key=>localStorage.removeItem(key));setSelected([])}else{onDelete(selected);setSelected([])}setSelecting(false)}

  function saveStory(story) {
    if (onCreate(story) === false) return false
    setCreating(false)
    setEditingStory(null)
    return true
  }

  function editStory(story) {
    setEditingStory(story)
    setCreating(true)
  }

  if (creating) {
    return (
      <StoryCreator
        editingStory={editingStory}
        onBack={() => {
          setCreating(false)
          setEditingStory(null)
        }}
        onSave={saveStory}
      />
    )
  }

  return (
    <main className="df-page">

      <div className="page-header df-holo-page-heading">

        <div className="df-heading-title"><span className="df-page-emblem"><ForgeIcon name="library"/></span><div>
          <h1>My Library</h1>

          <p>
            Your created stories and adventures.
          </p>
        </div></div>

        <button onClick={() => setCreating(true)}>
          ＋ Create Story
        </button>

      </div>

      <div className="df-library-toolbar"><button aria-pressed={libraryTab==="drafts"} onClick={()=>{setLibraryTab("drafts");setSelected([]);setSelecting(false)}}>Saved drafts ({drafts.length})</button><button aria-pressed={libraryTab==="library"} onClick={()=>{setLibraryTab("library");setSelected([]);setSelecting(false)}}>My Library ({stories.length})</button><button onClick={()=>{setSelecting(v=>!v);setSelected([])}}>{selecting?"Cancel":"Edit"}</button>{selecting&&<button disabled={!selected.length} onClick={bulkDelete}>Delete selected ({selected.length})</button>}</div>
      {libraryTab==="drafts"?<div className="library-story-grid">{drafts.length?drafts.map(d=><div className="library-story-card" key={d.key}><div className="library-story-info">{selecting&&<input type="checkbox" aria-label={"Select "+(d.story.title||"Untitled draft")} checked={selected.includes(d.key)} onChange={e=>setSelected(v=>e.target.checked?[...v,d.key]:v.filter(k=>k!==d.key))}/>}<h2>{d.story.title||"Untitled draft"}</h2><p>Saved draft</p><button onClick={()=>{setEditingStory(d.id==="new"?null:stories.find(s=>String(s.id)===d.id)||{id:d.id});setCreating(true)}}>Resume editing</button></div></div>):<p>No saved drafts yet. Use Save draft in Creator Studio.</p>}</div>:stories.length === 0 ? (

        <div className="empty-state">

          <div className="df-empty-icon" aria-hidden="true"><ForgeIcon name="library"/></div>
          <h2>Your Library Is Empty</h2>

          <p>
            Create your first interactive story.
          </p>

          <button onClick={() => setCreating(true)}>
            ✨ Create Your First Story
          </button>

        </div>

      ) : (

        <div className="library-story-grid">

          {stories.map((story) => (

            <div
              className="library-story-card"
              key={story.id}
            >

              {story.cover ? (
                <img
                  src={story.cover}
                  alt={story.title}
                  className="library-story-cover"
                />
              ) : (
                <div className="library-story-placeholder">
                  <ForgeIcon name="library"/>
                </div>
              )}

              <div className="library-story-info">

                {selecting&&<input type="checkbox" aria-label={"Select "+story.title} checked={selected.includes(story.id)} onChange={e=>setSelected(v=>e.target.checked?[...v,story.id]:v.filter(id=>id!==story.id))}/>}
                <h2>{story.title}</h2>

                <p className="story-genre">
                  {genreLabel(story)}
                </p>

                <p>
                  {story.description ||
                    "No description added."}
                </p>

                <div className="library-story-actions">

                  <button
                    onClick={() => onPlay(story)}
                  >
                    {hasStoryProgress(story.id) ? "▶ Resume" : "▶ Play"}
                  </button>
                  <button onClick={()=>onOpen(story)}>＋ New world</button>

                  <button
                    onClick={() => editStory(story)}
                  >
                    ✏️ Edit
                  </button>

                  <button
                    className="delete-option"
                    onClick={() => onDelete(story.id)}
                  >
                    🗑️ Delete
                  </button>

                </div>

              </div>

            </div>

          ))}

        </div>
      )}

    </main>
  )
}

/* =========================
   SETTINGS
========================= */

function SettingsPage({ coins, characters, stories, initialTab }) {
  const [selected,setSelected]=useState(null)
  const [section,setSection]=useState("general")
  const future = [
    ["profile","Profile","Display name, profile photo, biography and public profile"],
    ["lock","Account security","Email address, password, two-factor authentication and sessions"],
    ["npcs","Social and friends","Friend requests, blocked players and privacy preferences"],
    ["settings","Preferences","Language, accessibility and notification options"],
    ["inventory","Payments and subscriptions","Star purchases, billing history and plan management"],
    ["library","Cloud saves and data","Sync adventures across devices and manage stored information"],
    ["quests","Help and support","Help center, feedback, report an issue and community guidelines"]
  ]
  return (
    <main className="df-page df-arcane-settings">
      <div className="df-page-heading df-settings-heading">
        <span className="df-settings-emblem"><ForgeIcon name="settings"/></span>
        <div><h1>Settings</h1><p>Manage your account and Dreamforge experience.</p></div>
      </div>
      <div className="df-profile-tabs" aria-label="Settings sections">{[["general","settings","General & theme"],["commands","commands","Slash commands"],["mature","lock","18+ content"]].map(([key,icon,label])=><button key={key} aria-pressed={section===key} onClick={()=>setSection(key)}><ForgeIcon name={icon}/>{label}</button>)}</div>
      {section==="commands"?<MySlashCommands/>:section==="mature"?<MatureContentSettings/>:<>
      <section className="df-account-banner">
        <ProfileBadge image={readProfile().avatar}/><div className="df-account-identity"><h2>{readProfile().name||"Guest profile"}</h2><p>Adventures and characters are stored in this browser.</p></div>
        <div className="df-account-actions"><button disabled title="Account services are not connected">Log in</button><button disabled title="Account services are not connected">Create account</button><button disabled title="No account is signed in">Log out</button><small>Account services coming soon</small></div>
      </section>
      <div className="df-settings-grid">
        <section className="df-settings-panel"><h2><ForgeIcon name="library"/>Your collection</h2>
          {[["characters","Characters",characters.length],["library","Created stories",stories.length],["forge","Star balance",coins]].map(([icon,label,value])=><div className="df-setting-row" key={label}><span className="df-setting-label"><span className="df-setting-icon"><ForgeIcon name={icon}/></span>{label}</span><strong>{value}</strong></div>)}
        </section>
        <section className="df-settings-panel"><h2><ForgeIcon name="settings"/>Application</h2>
          {[["inventory","Story and character storage","This browser"],["lock","Account services","Not connected"]].map(([icon,label,value])=><div className="df-setting-row" key={label}><span className="df-setting-label"><span className="df-setting-icon"><ForgeIcon name={icon}/></span>{label}</span><strong className={value==="Not connected"?"df-setting-inactive":""}>{value}</strong></div>)}
        </section>
      </div>
      <ThemeSettings initialTab={initialTab}/>
      <div className="df-future-heading"><h2>Account and preferences</h2><p>Planned settings · no account services connected yet.</p></div>
      <div className="df-future-grid">{future.map(([icon,label,description])=><button key={label} className={selected===label?"df-future-card active":"df-future-card"} onClick={()=>setSelected(selected===label?null:label)} aria-expanded={selected===label}><span className="df-future-icon"><ForgeIcon name={icon}/></span><span className="df-future-copy"><strong>{label}</strong><small>{description}</small>{selected===label&&<span className="df-future-note">Coming soon · this section is a preview only.</span>}</span><span className="df-future-status"><ForgeIcon name="lock"/><small>Planned</small></span></button>)}</div>
      </>}
    </main>
  )
}

/* =========================
   COIN STORE
========================= */

function StarStore({ onClose }) {
  return (
    <div className="coin-store-overlay">

      <div className="coin-store">

        <button
          className="close-button"
          onClick={onClose}
        >
          ✕
        </button>

        <h1 className="df-coin-store-title"><span className="df-currency-icon" aria-hidden="true"><ForgeIcon name="forge"/></span>Star Store</h1>

        <p>
          Get more stars to continue your adventures.
        </p>

        <div className="coin-packages">

          <button>
            <strong className="df-coin-amount"><span className="df-currency-icon" aria-hidden="true"><ForgeIcon name="forge"/></span>100 Stars</strong>
            <span>$0.99</span>
          </button>

          <button>
            <strong className="df-coin-amount"><span className="df-currency-icon" aria-hidden="true"><ForgeIcon name="forge"/></span>500 Stars</strong>
            <span>$4.99</span>
          </button>

          <button>
            <strong className="df-coin-amount"><span className="df-currency-icon" aria-hidden="true"><ForgeIcon name="forge"/></span>1,000 Stars</strong>
            <span>$8.99</span>
          </button>

          <button>
            <strong className="df-coin-amount"><span className="df-currency-icon" aria-hidden="true"><ForgeIcon name="forge"/></span>2,500 Stars</strong>
            <span>$19.99</span>
          </button>

        </div>

      </div>

    </div>
  )
}

/* =========================
   APP
========================= */

function App() {
  const [page, setPage] = useState("home")
  const [search, setSearch] = useState("")
  const [genreFilter, setGenreFilter] = useState("All")
  const [sort,setSort]=useState("featured")
  const [favoritesOnly,setFavoritesOnly]=useState(false)
  const [coverOnly,setCoverOnly]=useState(false)
  const [filtersOpen,setFiltersOpen]=useState(false)
  const [detailStory,setDetailStory]=useState(null)
  const [settingsTab,setSettingsTab]=useState("palette")
  const [,refreshFavorites]=useState(0)

  const [selectedCategory, setSelectedCategory] =
    useState(null)

  const [coins, setCoins] = useState(50)

  const [showCoinStore, setShowCoinStore] =
    useState(false)

  const [characters, setCharacters] = useState(() => {
    try {
      const saved =
        localStorage.getItem(
          "dreamforge_characters"
        )

      return saved ? JSON.parse(saved) : []
    } catch {
      return []
    }
  })

  const [userStories, setUserStories] = useState(() => {
    try {
      const saved =
        localStorage.getItem(
          "dreamforge_stories"
        )

      return saved ? JSON.parse(saved) : []
    } catch {
      return []
    }
  })

  /* =========================
     PLAY STATE
  ========================= */

  const [playingStory, setPlayingStory] =
    useState(null)

  const [playerCharacter, setPlayerCharacter] =
    useState(null)

  const [playStage, setPlayStage] =
    useState(null)

  // Stage a validated draft and its reveal marker together. Commit only the
  // accepted portion, never the unseen suffix of an interrupted turn.
  const [storyTranscript,setStoryTranscript]=useState(()=>displayTranscript([]))
  const {messages:storyMessages,revealingMessageId}=storyTranscript
  const [adventureProgress,setAdventureProgress]=useState(null)
  const [turnPhase,setTurnPhase]=useState("")
  const pendingReveal=useRef(null)
  const completeNarrationReveal=useCallback((id,count=Infinity)=>{
    const pending=pendingReveal.current
    if(pending?.id!==id)return
    pendingReveal.current=null
    pending.resolve(count)
  },[])
  const turnLock = useRef(false)
  function openStory(story){
    setDetailStory(userStories.find(s=>String(s.id)===String(story.id))||starterStories.find(s=>String(s.id)===String(story.id))||story)
  }
  function closeDetails(){setDetailStory(null);refreshFavorites(v=>v+1)}
  const details=detailStory&&<StoryDetails key={detailStory.id} story={detailStory} catalog={starterStories} owned={userStories.some(s=>String(s.id)===String(detailStory.id))} onClose={closeDetails} onOpen={openStory} onPlay={s=>{closeDetails();startPlayingStory(s,true)}}/>

  function saveCharacters(updatedCharacters) {
    setCharacters(updatedCharacters)

    localStorage.setItem(
      "dreamforge_characters",
      JSON.stringify(updatedCharacters)
    )
  }

  function saveStories(updatedStories) {
    try {
      localStorage.setItem("dreamforge_stories", JSON.stringify(updatedStories))
      setUserStories(updatedStories)
      return true
    } catch {
      alert("Unable to save stories. Browser storage may be full.")
      return false
    }
  }

  /* =========================
     PLAY STORY FUNCTIONS
  ========================= */

  async function startPlayingStory(story, fresh=false) {
    if(turnLock.current)return
    if(!mayPlayStory(story)){alert(ADULT_LOCK_MESSAGE);return}
    if(fresh) story={...story,sourceStoryId:story.sourceStoryId||story.id,id:crypto.randomUUID()};
    let progress = null
    turnLock.current=true
    try {
      progress = await readAdventureProgress(story.id)
    } catch(error) {
      alert("This adventure's saved progress could not be read. It has not been overwritten. "+error.message)
      return
    } finally{turnLock.current=false}

    if(progress?.story&&!mayPlayStory(progress.story)){alert(ADULT_LOCK_MESSAGE);return}
    if (progress && Array.isArray(progress.messages) && progress.messages.length > 0) {
      const savedCharacter = characters.find(character => String(character.id) === String(progress.characterId))
      if (!savedCharacter) {
        alert("This adventure belongs to a character that is no longer available. Your saved progress has not been changed.")
        return
      }
      const savedStory=progress.story?.title?{...progress.story,id:story.id}:story
      let savedState
      try{savedState=readTurnState(savedStory,progress.state||JSON.parse(localStorage.getItem(`dreamforge_state_${story.id}_${savedCharacter.id}`)||"null"))}
      catch{alert("The saved gameplay state could not be read. It has not been overwritten.");return}
      setPlayingStory(savedStory)
      setPlayerCharacter(savedCharacter)
      setAdventureProgress({...progress,state:savedState})
      setStoryTranscript(displayTranscript(progress.messages))
      setPlayStage("game")
      setPage("play")
      return
    }

    const equipped=resolveEquippedCharacter(characters)
    setPlayingStory(story)
    setAdventureProgress(null)
    setPlayerCharacter(equipped)
    setStoryTranscript(displayTranscript([]))
    setPlayStage(equipped?"prologue":"character")
    setPage("play")
  }

  function choosePlayerCharacter(character) {
    setPlayerCharacter(character)
    setPlayStage("prologue")
  }

  async function beginAdventure() {
    if (!playingStory || !playerCharacter || turnLock.current) return
    turnLock.current=true
    const state = initialWorldState(playingStory)
    const startingMessage = {id:"prologue",type:"ai",text:openingNarration(playingStory)}
    try {
      const old=await readAdventureProgress(playingStory.id)
      if(old?.messages?.length)throw new Error("An adventure already exists. Reopen it to continue.")
      await saveTurnProgress(old,[startingMessage], state, "")
      setStoryTranscript(displayTranscript([startingMessage]))
      setPlayStage("game")
    } catch(error) {
      alert("Could not save your adventure. "+error.message)
    } finally{turnLock.current=false}
  }

  async function loadTurnProgress() {
    const saved = await readAdventureProgress(playingStory.id)
    if(!saved || String(saved.characterId)!==String(playerCharacter.id)) throw new Error("The saved character assignment could not be verified.")
    if(adventureProgress&&Number(saved.updatedAt||0)!==Number(adventureProgress.updatedAt||0))throw new Error("This adventure changed in another tab. Exit and reopen it before continuing.")
    const state = saved.state || JSON.parse(localStorage.getItem(`dreamforge_state_${playingStory.id}_${playerCharacter.id}`) || "null")
    return {...saved,state:readTurnState(playingStory,state)}
  }

  async function saveTurnProgress(previous,messages,state,memory,rewoundCheckpoints) {
    const progress={...previous,story:playingStory,storyId:playingStory.id,characterId:playerCharacter.id,messages,state,memory,memoryCheckpoints:rewoundCheckpoints??checkpointMemory(previous,memory,messages.length),updatedAt:Math.max(Date.now(),Number(previous?.updatedAt||0)+1)}
    await writeAdventureProgress(progress,previous)
    setAdventureProgress(progress)
  }

  async function saveAdventureNotes(notes){
    if(turnLock.current)throw new Error("Wait for the current turn to finish.")
    turnLock.current=true
    try{
      const saved=await loadTurnProgress()
      const next=withAdventureNotes(saved,notes)
      await writeAdventureProgress(next,saved)
      setAdventureProgress(next)
      return next.notes
    }finally{turnLock.current=false}
  }

  async function sendStoryAction(text, mode="basic", continuing=false, signal) {
    if (!playingStory || !playerCharacter || turnLock.current) return false
    const selected=getStoryMode(mode)
    const coinCost=selected.coins
    const engine=selected.engine
    if(!canAffordTurn(coins,mode))throw new Error("You need "+coinCost+(coinCost===1?" star":" stars")+" for this response.")
    turnLock.current = true
    setTurnPhase("generating")
    let saved
    try {
      saved=await loadTurnProgress()
      if(signal?.aborted)return false
      const {systems,fields}=readWorldConfig(playingStory)
      if(systems.endings&&saved.state.ending) throw new Error("This adventure has reached its ending.")
      if(systems.health&&fields.deathRule==="permadeath"&&saved.state.health===0) throw new Error("This character's adventure has ended.")
      const beforeState=JSON.parse(JSON.stringify(saved.state))
      let result
      // Exclude base64 media and avatars; send only story/character text and recent turns.
      const story=storyForAI(playingStory)
      const character=Object.fromEntries(Object.entries(playerCharacter).filter(([key])=>key!=="avatar"))
      const controller=new AbortController()
      const requestSignal=signal?AbortSignal.any([signal,controller.signal]):controller.signal
      const timeout=setTimeout(()=>controller.abort(),engine==="claude"?CLAUDE_TURN_TIMEOUT_MS:AI_TURN_TIMEOUT_MS)
      try {
        await checkStoryServer({mode,signal:requestSignal})
        const response=await fetch("/api/story/turn",{
          method:"POST",headers:{"Content-Type":"application/json"},signal:requestSignal,
          body:JSON.stringify({story,character,state:saved.state,...buildMemoryContext(saved,text,saved.state.location),messages:prepareRecentHistory(saved.messages),action:continuing?"Continue the scene without any new player action.":text,continuing,mode})
        })
        const data=await response.json().catch(()=>null)
        if(!response.ok||!data?.state||typeof data.narration!=="string") throw new Error(data?.error||"AI server unavailable. Start npm run ai in a second terminal.")
        if(data.protocol!==STORY_API_PROTOCOL||data.engine!==engine||data.mode!==mode||data.coinCost!==coinCost||data.narration.length>selected.max||Array.from(data.narration.trim()).length<selected.min)throw new Error("The AI server changed while generating. Stop both terminals, then restart npm run ai and npm run dev from the same Dreamforge folder. Your adventure and stars are unchanged.")
        result=data
      } catch(error) {
        if(signal?.aborted)return false
        if(error.name==="AbortError") throw new Error("The narrator timed out. Your action was not saved.",{cause:error})
        if(error instanceof TypeError) throw new Error("AI server unavailable. Start npm run ai in a second terminal.",{cause:error})
        throw error
      } finally {clearTimeout(timeout)}
      if(signal?.aborted)return false
      // If another tab advanced the story while we waited, the final save
      // checks the original version and refuses to overwrite it.
      const updatedMessages=[...saved.messages,...(continuing?[]:[{id:crypto.randomUUID(),type:"player",text,beforeState}]),{id:crypto.randomUUID(),type:"ai",text:result.narration,continuity:result.continuity||[],receipts:result.receipts,sceneImages:result.sceneImages||[],endingName:result.state.ending||"",engine:"ai",coinCost,storyMode:mode,provider:engine,...(continuing?{beforeState}:{})}]
      const count=await new Promise(resolve=>{
        const id=updatedMessages.at(-1).id
        // A Stop click racing the first reveal render still cancels safely.
        const abort=()=>completeNarrationReveal(id,0)
        pendingReveal.current={id,resolve:count=>{
          signal?.removeEventListener("abort",abort)
          resolve(count)
        }}
        signal?.addEventListener("abort",abort,{once:true})
        if(signal?.aborted){abort();return}
        setTurnPhase("revealing")
        setStoryTranscript(displayTranscript(updatedMessages,true))
      })
      const accepted=settleNarrationTurn(saved,updatedMessages,result,count)
      setTurnPhase("saving")
      // Remove the reveal marker and its unshown suffix in the same render.
      setStoryTranscript(displayTranscript(accepted?.messages??saved.messages))
      if(!accepted)return false
      await saveTurnProgress(saved,accepted.messages,accepted.state,accepted.memory)
      setCoins(current=>Math.max(0,current-coinCost))
      return true
    } catch(error) {
      if(saved)setStoryTranscript(displayTranscript(saved.messages))
      throw error
    } finally {
      pendingReveal.current=null
      setTurnPhase("")
      turnLock.current=false
    }
  }

  async function reviseStoryMessage(index, replacement) {
    if(turnLock.current) throw new Error("Wait for the current turn to finish.")
    turnLock.current=true
    try{
    const saved=await loadTurnProgress()
    const target=saved.messages[index]
    if(!target || target.id!==storyMessages[index]?.id) throw new Error("Message changed. Reopen the adventure.")
    const previous=saved.messages.slice(0,index)
    const turnStart=target.type==="player"?target:previous[previous.length-1]
    const checkpoint=target.beforeState||turnStart?.beforeState
    const state=checkpoint||initialWorldState(playingStory)
    const warning="This rewrites the story from this message onward, removes later messages and rewinds AI memory. Your pinned notes are kept; review them if the story changes. "+(checkpoint?"Gameplay state returns to before this turn.":"No older checkpoint exists; gameplay stats reset to initial values.")+" Continue?"
    if(!window.confirm(warning)) return false
    const next=replacement===null?previous:[...previous,{...target,text:replacement,receipts:[],sceneImages:[],endingName:"",continuity:[],edited:true}]
    if(!next.length) throw new Error("Keep at least one message in the adventure.")
    const restored=rewindMemory(saved,previous.length)
    await saveTurnProgress(saved,next,state,restored.memory,restored.memoryCheckpoints)
    setStoryTranscript(displayTranscript(next))
    return true
    }finally{turnLock.current=false}
  }

  function exitStory() {
    if(turnLock.current)return
    setPlayingStory(null)
    setAdventureProgress(null)
    setPlayerCharacter(null)
    setStoryTranscript(displayTranscript([]))
    setPlayStage(null)
    setPage("worlds")
  }

  function navigate(destination) {
    setDetailStory(null)
    window.scrollTo(0, 0)
    if(destination==="theme"){setSettingsTab("banner");setPage("settings");return}
    if(["worlds","favorites","profile"].includes(destination)){setPage(destination);return}

    if (destination === "home") {
      setPage("home")
      setSelectedCategory(null)
      return
    }

    if (destination === "categories") {
      setPage("categories")
      setSelectedCategory(null)
      return
    }

    if (destination === "multiplayer") {
      setPage("multiplayer")
      setSelectedCategory(null)
      return
    }

    if (destination === "characters") {
      setPage("characters")
      setSelectedCategory(null)
      return
    }

    if (destination === "library") {
      setPage("library")
      setSelectedCategory(null)
      return
    }

    if (destination === "settings") {
      setSettingsTab("palette")
      setPage("settings")
      setSelectedCategory(null)
      return
    }

    setPage("category")
    setSelectedCategory(destination)
  }

  /* =========================
     PLAY PAGE
  ========================= */

  if (page === "play") {

    if (
      playStage === "character" &&
      playingStory
    ) {
      return (
        <CharacterSelector
          characters={characters}
          story={playingStory}
          onSelect={choosePlayerCharacter}
          onCreate={() => {
            setPage("play-create-character")
          }}
          onBack={() => {
            setPlayingStory(null)
            setPlayStage(null)
            setPage("library")
          }}
        />
      )
    }

    if (
      playStage === "prologue" &&
      playingStory &&
      playerCharacter
    ) {
      return (
        <PrologueScreen
          story={playingStory}
          character={playerCharacter}
          onBegin={beginAdventure}
          onBack={() => {
            setPlayerCharacter(null)
            setPlayStage("character")
          }}
        />
      )
    }

    if (
      playStage === "game" &&
      playingStory &&
      playerCharacter
    ) {
      return (
        <StoryGame
          story={playingStory}
          character={playerCharacter}
          messages={storyMessages}
          revealingMessageId={revealingMessageId}
          onRevealComplete={completeNarrationReveal}
          turnPhase={turnPhase}
          progress={adventureProgress}
          coins={coins}
          onSend={sendStoryAction}
          onRevise={reviseStoryMessage}
          onSaveNotes={saveAdventureNotes}
          onExit={exitStory}
        />
      )
    }
  }

  /* =========================
     CREATE PLAYER CHARACTER
  ========================= */

  if (page === "play-create-character") {
    return (
      <CharacterCreator
        onBack={() => {
          setPage("play")
        }}
        onCreate={(character) => {

          const updatedCharacters = [
            ...characters,
            character
          ]

          saveCharacters(updatedCharacters)

          setPlayerCharacter(character)
          setPage("play")
          setPlayStage("prologue")
        }}
      />
    )
  }

  if(["worlds","favorites","profile"].includes(page)) return <div className="df-shell"><main className="df-page"><h1>{page==="worlds"?"World history":page==="favorites"?"Favorites":"Profile"}</h1>{page==="worlds"?<HistoryList stories={[...userStories,...starterStories]} onPlay={startPlayingStory}/>:page==="favorites"?<div className="library-story-grid">{readFavorites().map(s=><StoryCard key={s.id||s.title} story={s} onOpen={openStory}/>)}</div>:<ProfilePage stories={userStories} catalog={starterStories} onNavigate={navigate} onOpen={openStory} onPlay={startPlayingStory}/>}</main><BottomNav onNavigate={navigate} currentPage={page} stories={[...userStories,...starterStories]} onPlay={startPlayingStory}/>{details}</div>

  /* =========================
     CATEGORIES
  ========================= */

  if (page === "categories") {
    return (
      <div className="df-shell">
        <CategoriesPage
          onNavigate={navigate}
        />

        <BottomNav
          onNavigate={navigate}
          currentPage={page} stories={[...userStories,...starterStories]} onPlay={startPlayingStory}
        />
      </div>
    )
  }

  /* =========================
     MULTIPLAYER
  ========================= */

  if (page === "multiplayer") {
    return (
      <div className="df-shell">

        <MultiplayerPage stories={userStories} characters={characters} />

        <BottomNav
          onNavigate={navigate}
          currentPage={page} stories={[...userStories,...starterStories]} onPlay={startPlayingStory}
        />

      </div>
    )
  }

  /* =========================
     CHARACTERS
  ========================= */

  if (page === "characters") {
    return (
      <div className="df-shell">

        <CharactersPage
          characters={characters}

          onCreate={(character) => {

            const exists =
              characters.some(
                (item) =>
                  item.id === character.id
              )

            if (exists) {
              saveCharacters(
                characters.map((item) =>
                  item.id === character.id
                    ? character
                    : item
                )
              )
            } else {
              saveCharacters([
                ...characters,
                character
              ])
            }

          }}

          onDelete={(id) => {

            saveCharacters(
              characters.filter(
                (character) =>
                  character.id !== id
              )
            )

          }}
        />

        <BottomNav
          onNavigate={navigate}
          currentPage={page} stories={[...userStories,...starterStories]} onPlay={startPlayingStory}
        />

      </div>
    )
  }

  /* =========================
     LIBRARY
  ========================= */

  if (page === "library") {
    return (
      <div className="df-shell">

        <LibraryPage
          stories={userStories}

          onCreate={(story) => {

            const exists =
              userStories.some(
                (item) =>
                  item.id === story.id
              )

            if (exists) {

              return saveStories(
                userStories.map((item) =>
                  item.id === story.id
                    ? story
                    : item
                )
              )

            } else {

              return saveStories([
                ...userStories,
                story
              ])

            }

          }}

          onDelete={(id) => {

            saveStories(
              userStories.filter(
                (story) =>
                  story.id !== id
              )
            )

          }}

          onPlay={startPlayingStory}
          onOpen={openStory}
        />

        <BottomNav
          onNavigate={navigate}
          currentPage={page} stories={[...userStories,...starterStories]} onPlay={startPlayingStory}
        />

        {details}
      </div>
    )
  }

  /* =========================
     SETTINGS
  ========================= */

  if (page === "settings") {
    return (
      <div className="df-shell">

        <SettingsPage coins={coins} characters={characters} stories={userStories} initialTab={settingsTab} />

        <BottomNav
          onNavigate={navigate}
          currentPage={page} stories={[...userStories,...starterStories]} onPlay={startPlayingStory}
        />

      </div>
    )
  }

  /* =========================
     CATEGORY
  ========================= */

  if (page === "category") {

    const categoryStories =
      starterStories.filter(
        (story) =>
          matchesCategory(story, selectedCategory)
      )

    return (
      <div className="df-shell">

        <main className="df-page">
          <button className="df-back" onClick={() => navigate("categories")}>← Categories</button>
          <div className="df-page-heading"><h1>{selectedCategory} Stories</h1><p>{categoryStories.length} stories to discover</p></div>
          {categoryStories.length ? (
            <div className="all-stories">
              {categoryStories.map(story => <StoryCard key={story.id} story={story} onOpen={openStory} />)}
            </div>
          ) : <div className="empty-state"><h2>No stories yet</h2><p>Explore another category or create your own story in the library.</p><button onClick={() => navigate("library")}>Go to Library</button></div>}
        </main>

        <BottomNav
          onNavigate={navigate}
          currentPage={page} stories={[...userStories,...starterStories]} onPlay={startPlayingStory}
        />

        {details}
      </div>
    )
  }

  /* =========================
     HOME
  ========================= */

  const filteredStories=filterStories(starterStories,{query:search,genre:genreFilter,sort,favoritesOnly,coverOnly},readFavorites())
  const filtering=search.trim()!==""||genreFilter!=="All"||sort!=="featured"||favoritesOnly||coverOnly
  function clearFilters(){setSearch("");setGenreFilter("All");setSort("featured");setFavoritesOnly(false);setCoverOnly(false)}
  return (
    <div className="df-shell df-discover-shell">
      <HomeParticles/>
      <header className="home-header">
        <div className="header-top">
          <div className="holo-home-title"><span className="holo-orbit-icon"><ForgeIcon name="world"/></span><div><h1>Discover</h1><p>Explore interactive worlds</p></div></div>
          <div className="coin-display">
            <span className="df-coin-amount" aria-label={`${coins} stars`}><span className="df-currency-icon" aria-hidden="true"><ForgeIcon name="forge"/></span>{coins}</span>
            <button aria-label="Open star store" onClick={() => setShowCoinStore(true)}>+</button>
          </div>
        </div>
        <div className="df-discover-search">
          <div className="df-search-input"><ForgeIcon name="quests"/><input aria-label="Search stories" type="search" placeholder="Search stories, genres, worlds…" value={search} onChange={e=>setSearch(e.target.value)}/></div>
          <div className="df-genre-picker"><ForgeIcon name="categories"/><select aria-label="Filter by genre" value={genreFilter} onChange={e=>setGenreFilter(e.target.value)}><option value="All">All genres</option>{categories.map(([,name])=><option key={name}>{name}</option>)}</select></div>
          <button className="df-filter-toggle" aria-expanded={filtersOpen} aria-controls="df-search-filters" onClick={()=>setFiltersOpen(v=>!v)}><ForgeIcon name="settings"/>Filters{(sort!=="featured"||favoritesOnly||coverOnly)&&<i/>}</button>
        </div>
        {filtersOpen&&<div id="df-search-filters" className="df-search-filters"><label>Sort by<select value={sort} onChange={e=>setSort(e.target.value)}><option value="featured">Featured order</option><option value="az">Title A–Z</option><option value="za">Title Z–A</option></select></label><label><input type="checkbox" checked={favoritesOnly} onChange={e=>setFavoritesOnly(e.target.checked)}/> My favorites</label><label><input type="checkbox" checked={coverOnly} onChange={e=>setCoverOnly(e.target.checked)}/> With cover art</label><button onClick={clearFilters}>Reset filters</button></div>}
      </header>
      <main className="df-page df-home">
        {filtering ? (
          <section className="df-section">
            <div className="section-header"><h2>Search results ({filteredStories.length})</h2><button onClick={clearFilters}>Clear filters</button></div>
            {filteredStories.length ? <div className="all-stories">{filteredStories.map(story => <StoryCard key={story.id} story={story} onOpen={openStory} />)}</div> : <div className="empty-state"><h2>No matching stories</h2><p>Try a different search or genre.</p></div>}
          </section>
        ) : <>
          <HologramCarousel stories={[starterStories[0],starterStories[2],starterStories[1],starterStories[4],starterStories[3]]} onNavigate={navigate} onOpen={openStory} detailOpen={!!detailStory}/>
          <StorySection title="Fantasy worlds" category="Fantasy" onSeeAll={navigate} onOpen={openStory} />
          <StorySection title="Romance" category="Romance" onSeeAll={navigate} onOpen={openStory} />
          <StorySection title="Action & adventure" category="Action" onSeeAll={navigate} onOpen={openStory} />
        </>}
      </main>
      <BottomNav onNavigate={navigate} currentPage={page} stories={[...userStories,...starterStories]} onPlay={startPlayingStory} />
      {details}
      {showCoinStore && <StarStore onClose={() => setShowCoinStore(false)} />}
    </div>
  )
}

export default App
