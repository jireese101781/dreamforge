import { useState, useRef } from "react"
import BottomNav from "./components/BottomNav"
import { readFavorites, ProfilePage, HistoryList } from "./components/WorldHub"
import ForgeIcon from "./components/ForgeIcon"
import HologramCarousel from "./components/HologramCarousel"
import CharacterCreator from "./components/CharacterStudio"
import StoryCard from "./components/StoryCard"
import { PrologueScreen, StoryGame } from "./components/Adventure"
import StoryCreator from "./components/CreatorStudio"
import MultiplayerPage from "./components/MultiplayerPage"
import { initialWorldState, readWorldConfig, boundNumber } from "./game/worldConfig"
import { readTurnState } from "./game/storyTurn"
import { recallAdventure } from "./game/recall"
import { checkStoryServer } from "./game/storyApi"
import { AI_TURN_TIMEOUT_MS, CLAUDE_TURN_TIMEOUT_MS, STORY_API_PROTOCOL, prepareRecentHistory, turnCoinCost, canAffordTurn } from "./game/storyLimits"
import { finishAdvancedTurn } from "./game/advancedSystems"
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

const categories = [
  ["⚔", "Action", "Combat and high-stakes adventures"],
  ["♡", "Romance", "Connections and slow-burn stories"],
  ["✦", "Fantasy", "Magic, kingdoms and mythical worlds"],
  ["◉", "Sci-Fi", "Futures, technology and distant stars"],
  ["☾", "Horror", "Mysteries in the shadows"],
  ["✧", "Comedy", "Lighthearted adventures"],
  ["⌂", "School", "Friendships and everyday life"],
  ["◈", "Drama", "Choices and consequences"]
]

function matchesCategory(story, category) {
  return story.category === category || story.genre === category
}

function StorySection({ title, category, onSeeAll }) {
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
        {sectionStories.map(story => <StoryCard key={story.title} {...story} />)}
      </div>
    </section>
  )
}

function CategoriesPage({ onNavigate }) {
  return (
    <main className="df-page df-category-page">
      <div className="df-page-heading df-holo-page-heading"><span className="df-page-emblem"><ForgeIcon name="categories"/></span><div><h1>Categories</h1><p>Find a world that fits your next adventure.</p></div></div>
      <div className="category-grid">
        {categories.map(([, name, description]) => (
          <button key={name} data-genre={name} onClick={() => onNavigate(name)}>
            <span className="df-category-icon" aria-hidden="true"><ForgeIcon name={({Action:"combat",Romance:"romance",Fantasy:"fantasy","Sci-Fi":"world",Horror:"endings",Comedy:"advanced",School:"library",Drama:"relationships"})[name]}/></span>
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
  onDelete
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

function CharacterSelector({
  characters,
  onSelect,
  onCreate,
  onBack
}) {
  const [selectedId, setSelectedId] = useState(null)

  function continueWithCharacter() {
    if (!selectedId) {
      alert("Please choose a character.")
      return
    }

    const character = characters.find(
      (item) => item.id === selectedId
    )

    if (character) {
      onSelect(character)
    }
  }

  return (
    <main className="play-page">

      <button onClick={onBack}>
        ← Back to Library
      </button>

      <div className="play-header">
        <h1>👤 Choose Your Character</h1>

        <p>
          Who will you become in this adventure?
        </p>
      </div>

      {characters.length === 0 ? (
        <div className="empty-state">

          <h2>You Don't Have Any Characters Yet</h2>

          <p>
            Create a character to begin your adventure.
          </p>

          <button onClick={onCreate}>
            ✨ Create Character
          </button>

        </div>
      ) : (
        <>
          <div className="player-character-grid">

            {characters.map((character) => (
              <button
                key={character.id}
                className={
                  selectedId === character.id
                    ? "player-character-card selected"
                    : "player-character-card"
                }
                onClick={() =>
                  setSelectedId(character.id)
                }
              >

                {character.avatar ? (
                  <img
                    src={character.avatar}
                    alt={character.name}
                  />
                ) : (
                  <div className="player-character-avatar">
                    👤
                  </div>
                )}

                <h2>{character.name}</h2>

                {character.age && (
                  <span>
                    Age {character.age}
                  </span>
                )}

                {selectedId === character.id && (
                  <strong>✓ Selected</strong>
                )}

              </button>
            ))}

          </div>

          <div className="play-character-actions">

            <button
              className="create-button"
              onClick={continueWithCharacter}
            >
              ▶ Continue
            </button>

            <button onClick={onCreate}>
              ＋ Create New Character
            </button>

          </div>
        </>
      )}

    </main>
  )
}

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
  onPlay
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
                  {story.genre}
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
                  <button onClick={()=>onPlay(story,true)}>＋ New world</button>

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

function SettingsPage({ coins, characters, stories }) {
  const [selected,setSelected]=useState(null)
  const future = [
    ["profile","Profile","Display name, profile photo, biography and public profile"],
    ["lock","Account security","Email address, password, two-factor authentication and sessions"],
    ["npcs","Social and friends","Friend requests, blocked players and privacy preferences"],
    ["settings","Preferences","Language, accessibility, theme and notification options"],
    ["inventory","Payments and subscriptions","Coin purchases, billing history and plan management"],
    ["library","Cloud saves and data","Sync adventures across devices and manage stored information"],
    ["quests","Help and support","Help center, feedback, report an issue and community guidelines"]
  ]
  return (
    <main className="df-page df-arcane-settings">
      <div className="df-page-heading df-settings-heading">
        <span className="df-settings-emblem"><ForgeIcon name="settings"/></span>
        <div><h1>Settings</h1><p>Manage your account and Dreamforge experience.</p></div>
      </div>
      <section className="df-account-banner">
        <span className="df-account-avatar"><ForgeIcon name="characters"/></span><div className="df-account-identity"><h2>Guest profile</h2><p>Adventures and characters are stored in this browser.</p></div>
        <div className="df-account-actions"><button disabled title="Account services are not connected">Log in</button><button disabled title="Account services are not connected">Create account</button><button disabled title="No account is signed in">Log out</button><small>Account services coming soon</small></div>
      </section>
      <div className="df-settings-grid">
        <section className="df-settings-panel"><h2><ForgeIcon name="library"/>Your collection</h2>
          {[["characters","Characters",characters.length],["library","Created stories",stories.length],["forge","Coin balance",coins]].map(([icon,label,value])=><div className="df-setting-row" key={label}><span className="df-setting-label"><span className="df-setting-icon"><ForgeIcon name={icon}/></span>{label}</span><strong>{value}</strong></div>)}
        </section>
        <section className="df-settings-panel"><h2><ForgeIcon name="settings"/>Application</h2>
          {[["forge","Appearance","Obsidian violet"],["inventory","Story and character storage","This browser"],["lock","Account services","Not connected"]].map(([icon,label,value])=><div className="df-setting-row" key={label}><span className="df-setting-label"><span className="df-setting-icon"><ForgeIcon name={icon}/></span>{label}</span><strong className={value==="Not connected"?"df-setting-inactive":""}>{value}</strong></div>)}
        </section>
      </div>
      <div className="df-future-heading"><h2>Account and preferences</h2><p>Planned settings · no account services connected yet.</p></div>
      <div className="df-future-grid">{future.map(([icon,label,description])=><button key={label} className={selected===label?"df-future-card active":"df-future-card"} onClick={()=>setSelected(selected===label?null:label)} aria-expanded={selected===label}><span className="df-future-icon"><ForgeIcon name={icon}/></span><span className="df-future-copy"><strong>{label}</strong><small>{description}</small>{selected===label&&<span className="df-future-note">Coming soon · this section is a preview only.</span>}</span><span className="df-future-status"><ForgeIcon name="lock"/><small>Planned</small></span></button>)}</div>
    </main>
  )
}

/* =========================
   COIN STORE
========================= */

function CoinStore({ onClose }) {
  return (
    <div className="coin-store-overlay">

      <div className="coin-store">

        <button
          className="close-button"
          onClick={onClose}
        >
          ✕
        </button>

        <h1 className="df-coin-store-title"><span className="df-currency-icon" aria-hidden="true"><ForgeIcon name="forge"/></span>Coin Store</h1>

        <p>
          Get more coins to continue your adventures.
        </p>

        <div className="coin-packages">

          <button>
            <strong className="df-coin-amount"><span className="df-currency-icon" aria-hidden="true"><ForgeIcon name="forge"/></span>100 Coins</strong>
            <span>$0.99</span>
          </button>

          <button>
            <strong className="df-coin-amount"><span className="df-currency-icon" aria-hidden="true"><ForgeIcon name="forge"/></span>500 Coins</strong>
            <span>$4.99</span>
          </button>

          <button>
            <strong className="df-coin-amount"><span className="df-currency-icon" aria-hidden="true"><ForgeIcon name="forge"/></span>1,000 Coins</strong>
            <span>$8.99</span>
          </button>

          <button>
            <strong className="df-coin-amount"><span className="df-currency-icon" aria-hidden="true"><ForgeIcon name="forge"/></span>2,500 Coins</strong>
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

  const [storyMessages, setStoryMessages] =
    useState([])

  const turnLock = useRef(false)
  // Story detail cards dispatch through the shared application entry point.
  window.dreamforgePlayStory=startPlayingStory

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

  function startPlayingStory(story, fresh=false) {
    if(fresh) story={...story,sourceStoryId:story.sourceStoryId||story.id,id:crypto.randomUUID()};
    let progress = null
    try {
      progress = JSON.parse(localStorage.getItem(`dreamforge_progress_${story.id}`) || "null")
    } catch {
      alert("This adventure's saved progress could not be read. It has not been overwritten.")
      return
    }

    if (progress && Array.isArray(progress.messages) && progress.messages.length > 0) {
      const savedCharacter = characters.find(character => String(character.id) === String(progress.characterId))
      if (!savedCharacter) {
        alert("This adventure belongs to a character that is no longer available. Your saved progress has not been changed.")
        return
      }
      setPlayingStory(story)
      setPlayerCharacter(savedCharacter)
      setStoryMessages(progress.messages)
      setPlayStage("game")
      setPage("play")
      return
    }

    setPlayingStory(story)
    setPlayerCharacter(null)
    setStoryMessages([])
    setPlayStage("character")
    setPage("play")
  }

  function choosePlayerCharacter(character) {
    setPlayerCharacter(character)
    setPlayStage("prologue")
  }

  function beginAdventure() {
    if (!playingStory || !playerCharacter) return
    const state = initialWorldState(playingStory)
    const startingMessage = {id:"prologue",type:"ai",text:playingStory.openingScene?.trim() || playingStory.prologue || playingStory.description || "Your adventure begins."}
    try {
      saveTurnProgress([startingMessage], state, "")
      setStoryMessages([startingMessage])
      setPlayStage("game")
    } catch {
      alert("Could not save your adventure. Please free some browser storage and try again.")
    }
  }

  function loadTurnProgress() {
    const saved = JSON.parse(localStorage.getItem(`dreamforge_progress_${playingStory.id}`) || "null")
    if(!saved || String(saved.characterId)!==String(playerCharacter.id)) throw new Error("The saved character assignment could not be verified.")
    const state = saved.state || JSON.parse(localStorage.getItem(`dreamforge_state_${playingStory.id}_${playerCharacter.id}`) || "null")
    return {...saved,state:readTurnState(playingStory,state)}
  }

  function saveTurnProgress(messages,state,memory) {
    const previous=JSON.parse(localStorage.getItem(`dreamforge_progress_${playingStory.id}`)||"null")
    const progress={label:previous?.label,pinned:previous?.pinned,story:playingStory,storyId:playingStory.id,characterId:playerCharacter.id,messages,state,memory,updatedAt:Date.now()}
    // The complete progress record is the source of truth; the old key is a compatibility mirror.
    localStorage.setItem(`dreamforge_progress_${playingStory.id}`,JSON.stringify(progress))
    try {localStorage.setItem(`dreamforge_state_${playingStory.id}_${playerCharacter.id}`,JSON.stringify(state))} catch { /* snapshot already saved */ }
  }

function generateLocalStoryResponse(text, state) {
  const story = playingStory
  const character = playerCharacter
  const action = text.toLowerCase().trim()

  const {systems, fields} = readWorldConfig(story)

  state.turn += 1

  let response

  // --------------------------------------------------
  // LOOK / OBSERVE
  // --------------------------------------------------

  if (
    action.includes("look") ||
    action.includes("observe") ||
    action.includes("search") ||
    action.includes("examine")
  ) {
    response =
      `${character.name} carefully examines the surroundings.\n\n`

    if (story.world) {
      response += `${story.world}\n\n`
    }

    if (story.tone) {
      response +=
        `The atmosphere carries a ${story.tone.toLowerCase()} feeling. `
    }

    response +=
      `As ${character.name} looks closer, small details begin to stand out. ` +
      `There may be more here than initially appeared.`

    state.discovered.push(`turn_${state.turn}`)
  }

  // --------------------------------------------------
  // TALK / SPEAK
  // --------------------------------------------------

  else if (
    action.includes("talk") ||
    action.includes("speak") ||
    action.includes("ask") ||
    action.includes("conversation")
  ) {
    response =
      `Someone nearby notices ${character.name}.\n\n`

    if (story.characterBehavior) {
      response +=
        `The person watches ${character.name} carefully before responding. ` +
        `Their behavior suggests they are cautious about revealing too much.`
    } else {
      response +=
        `The conversation begins cautiously. The stranger seems willing ` +
        `to listen, but their intentions aren't immediately clear.`
    }
  }

  // --------------------------------------------------
  // ATTACK / FIGHT
  // --------------------------------------------------

  else if (
    action.includes("attack") ||
    action.includes("fight") ||
    action.includes("hit") ||
    action.includes("punch") ||
    action.includes("kick")
  ) {
    response =
      `${character.name} moves into action.\n\n`

    if (character.abilities) {
      response +=
        `Drawing on their abilities, ${character.name} prepares to fight. `
    } else {
      response +=
        `${character.name} prepares to defend themselves. `
    }

    if (systems.combat && systems.health) {
      const damageTaken = story.worldConfig ? boundNumber(fields.combatDamage,10,1,1000000) : Math.floor(Math.random() * 10) + 1
      state.health = Math.max(0, state.health - damageTaken)
      response += `The confrontation is dangerous, and ${character.name} takes ${damageTaken} damage.\n\nHealth: ${state.health}/${state.maxHealth}`
      if (state.health <= 0) response += `\n\n${character.name} collapses.`
    } else {
      response += `The confrontation unfolds without a numerical combat system.`
    }

  }

  // --------------------------------------------------
  // RUN / ESCAPE
  // --------------------------------------------------

  else if (
    action.includes("run") ||
    action.includes("escape") ||
    action.includes("leave") ||
    action.includes("flee")
  ) {
    response =
      `${character.name} decides that staying would be too dangerous ` +
      `and quickly moves away.\n\n`

    if (systems.simulation) state.location = "Unknown Area"

    response +=
      `After putting some distance between themselves and the danger, ` +
      `${character.name} finds themselves somewhere unfamiliar.`
  }

  // --------------------------------------------------
  // REST / SLEEP
  // --------------------------------------------------

  else if (
    action.includes("rest") ||
    action.includes("sleep") ||
    action.includes("heal")
  ) {
    if (systems.health) {
      const recovery = story.worldConfig ? boundNumber(fields.healthRecovery,15,0,1000000) : Math.floor(Math.random() * 15) + 5
      const healed = Math.min(recovery, Math.max(0,state.maxHealth-state.health))
      state.health += healed
      response = `${character.name} rests and recovers ${healed} health.\n\nHealth: ${state.health}/${state.maxHealth}`
    } else {
      response = `${character.name} takes a moment to rest.`
    }

  }

  // --------------------------------------------------
  // INVENTORY
  // --------------------------------------------------

  else if (
    action.includes("inventory") ||
    action.includes("items") ||
    action.includes("bag")
  ) {
    if (!systems.inventory) {
      response = "This world does not use a tracked inventory."
    } else if (state.inventory.length === 0) {
      response =
        `${character.name} checks their belongings, but their inventory is empty.`
    } else {
      response =
        `${character.name} checks their inventory.\n\n` +
        state.inventory.map(item => `• ${item}`).join("\n")
    }
  }

  // --------------------------------------------------
  // STATUS / STATS
  // --------------------------------------------------

  else if (
    action.includes("status") ||
    action.includes("stats") ||
    action.includes("health")
  ) {
    response =
      `${character.name}'s current status:\n\n` +
      (systems.health ? `❤️ Health: ${state.health}/${state.maxHealth}\n` : "") +
      `📍 Location: ${state.location}\n` +
      `🔄 Turn: ${state.turn}`

    if (character.abilities) {
      response +=
        `\n\n⚔️ Abilities:\n${character.abilities}`
    }
  }

  // --------------------------------------------------
  // LOCATION
  // --------------------------------------------------

  else if (
    action.includes("where am i") ||
    action.includes("location") ||
    action.includes("where")
  ) {
    response =
      `${character.name} looks around and tries to determine where they are.\n\n` +
      `Current location: ${state.location}`
  }

  // --------------------------------------------------
  // GENERIC ACTION
  // --------------------------------------------------

  else {
    response =
      `The moment hangs in the balance.\n\n`

    response +=
      `The world reacts to the decision. ` +
      `Events continue to unfold around ${character.name}, ` +
      `and the consequences of this choice may become clearer later.`

    // Occasionally create something interesting
    const randomEvent = Math.random()

    if (randomEvent < 0.25) {
      response +=
        `\n\nSomething unexpected happens nearby. ` +
        `A sound draws ${character.name}'s attention.`
    }

    if (randomEvent > 0.75) {
      response +=
        `\n\n${character.name} notices something unusual ` +
        `that could become important later.`
    }
  }

  // --------------------------------------------------
  // STORY CONTEXT INFLUENCES THE ENGINE
  // --------------------------------------------------

  /*
    These are intentionally NOT printed to the player.

    They are used internally so the story's creator-defined
    information can influence future engine behavior.
  */

  if (story.lore) {
    state.flags.hasLore = true
  }

  if (story.rules) {
    state.flags.hasRules = true
  }

  if (story.aiInstructions) {
    state.flags.hasStoryPrompt = true
  }

  if (story.characterBehavior) {
    state.flags.hasCharacterBehavior = true
  }

  // --------------------------------------------------
  // Return a proposed local test turn. It is saved only together with the transcript.
  // --------------------------------------------------
  const receipts=[]
  finishAdvancedTurn(state,readWorldConfig(story),receipts)
  return {narration:response,state,receipts}
}

  async function sendStoryAction(text, mode, continuing=false, narrationTier="basic", engine="openai") {
    if (!playingStory || !playerCharacter || turnLock.current) return false
    const coinCost=turnCoinCost(mode,narrationTier)
    if(!canAffordTurn(coins,mode,narrationTier))throw new Error("You need "+coinCost+" coins for this response.")
    turnLock.current = true
    try {
      const saved=loadTurnProgress()
      const {systems,fields}=readWorldConfig(playingStory)
      if(systems.endings&&saved.state.ending) throw new Error("This adventure has reached its ending.")
      if(systems.health&&fields.deathRule==="permadeath"&&saved.state.health===0) throw new Error("This character's adventure has ended.")
      const beforeState=JSON.parse(JSON.stringify(saved.state))
      let result
      if(mode==="local") {
        result=generateLocalStoryResponse(text,saved.state)
        result.memory=saved.memory||""
      } else {
        // Exclude base64 media and avatars; send only story/character text and recent turns.
        const story=Object.fromEntries(Object.entries(playingStory).filter(([key])=>!["cover","media"].includes(key)))
        const character=Object.fromEntries(Object.entries(playerCharacter).filter(([key])=>key!=="avatar"))
        const controller=new AbortController()
        const timeout=setTimeout(()=>controller.abort(),engine==="claude"?CLAUDE_TURN_TIMEOUT_MS:AI_TURN_TIMEOUT_MS)
        try {
          await checkStoryServer({tier:narrationTier,engine,signal:controller.signal})
          const response=await fetch("/api/story/turn",{
            method:"POST",headers:{"Content-Type":"application/json"},signal:controller.signal,
            body:JSON.stringify({story,character,state:saved.state,memory:saved.memory||"",messages:prepareRecentHistory(saved.messages),recall:systems.memory?recallAdventure(saved.messages,text,saved.state.location):[],action:continuing?"Continue the scene without any new player action.":text,continuing,narrationTier,engine})
          })
          const data=await response.json().catch(()=>null)
          if(!response.ok||!data?.state||typeof data.narration!=="string") throw new Error(data?.error||"AI server unavailable. Start npm run ai in a second terminal.")
          if(data.protocol!==STORY_API_PROTOCOL||data.engine!==engine||data.narrationTier!==narrationTier||data.coinCost!==coinCost)throw new Error("The AI server changed while generating. Stop both terminals, then restart npm run ai and npm run dev from the same Dreamforge folder. Your adventure and coins are unchanged.")
          result=data
        } catch(error) {
          if(error.name==="AbortError") throw new Error("The narrator timed out. Your action was not saved.",{cause:error})
          if(error instanceof TypeError) throw new Error("AI server unavailable. Start npm run ai in a second terminal.",{cause:error})
          throw error
        } finally {clearTimeout(timeout)}
      }
      // If another tab advanced the story while we waited, don't overwrite its save.
      if(loadTurnProgress().updatedAt!==saved.updatedAt) throw new Error("This adventure changed in another tab. Exit and reopen it before continuing.")
      const updatedMessages=[...saved.messages,...(continuing?[]:[{id:crypto.randomUUID(),type:"player",text,beforeState}]),{id:crypto.randomUUID(),type:"ai",text:result.narration,receipts:result.receipts,engine:mode,coinCost,...(mode==="ai"?{narrationTier,provider:engine}:{}),...(continuing?{beforeState}:{})}]
      saveTurnProgress(updatedMessages,result.state,result.memory||"")
      setStoryMessages(updatedMessages)
      setCoins(current=>Math.max(0,current-coinCost))
      return true
    } finally {turnLock.current=false}
  }

  function reviseStoryMessage(index, replacement) {
    if(turnLock.current) throw new Error("Wait for the current turn to finish.")
    const saved=loadTurnProgress()
    const target=saved.messages[index]
    if(!target || target.id!==storyMessages[index]?.id) throw new Error("Message changed. Reopen the adventure.")
    const previous=saved.messages.slice(0,index)
    const turnStart=target.type==="player"?target:previous[previous.length-1]
    const checkpoint=target.beforeState||turnStart?.beforeState
    const state=checkpoint||initialWorldState(playingStory)
    const warning="This rewrites the story from this message onward, removes later messages and clears AI memory. "+(checkpoint?"Gameplay state returns to before this turn.":"No older checkpoint exists; gameplay stats reset to initial values.")+" Continue?"
    if(!window.confirm(warning)) return false
    const next=replacement===null?previous:[...previous,{...target,text:replacement,receipts:[],edited:true}]
    if(!next.length) throw new Error("Keep at least one message in the adventure.")
    saveTurnProgress(next,state,"")
    setStoryMessages(next)
    return true
  }

  function exitStory() {
    setPlayingStory(null)
    setPlayerCharacter(null)
    setStoryMessages([])
    setPlayStage(null)
    setPage("worlds")
  }

  function navigate(destination) {
    window.scrollTo(0, 0)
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
          coins={coins}
          onSend={sendStoryAction}
          onRevise={reviseStoryMessage}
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

  if(["worlds","favorites","profile"].includes(page)) return <div className="df-shell"><main className="df-page"><h1>{page==="worlds"?"World history":page==="favorites"?"Favorites":"Profile"}</h1>{page==="worlds"?<HistoryList stories={[...userStories,...starterStories]} onPlay={startPlayingStory}/>:page==="favorites"?<div className="library-story-grid">{readFavorites().map(s=><StoryCard key={s.id||s.title} {...s}/>)}</div>:<ProfilePage stories={userStories} onNavigate={navigate}/>}</main><BottomNav onNavigate={navigate} currentPage={page} stories={[...userStories,...starterStories]} onPlay={startPlayingStory}/></div>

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
        />

        <BottomNav
          onNavigate={navigate}
          currentPage={page} stories={[...userStories,...starterStories]} onPlay={startPlayingStory}
        />

      </div>
    )
  }

  /* =========================
     SETTINGS
  ========================= */

  if (page === "settings") {
    return (
      <div className="df-shell">

        <SettingsPage coins={coins} characters={characters} stories={userStories} />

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
              {categoryStories.map(story => <StoryCard key={story.title} {...story} />)}
            </div>
          ) : <div className="empty-state"><h2>No stories yet</h2><p>Explore another category or create your own story in the library.</p><button onClick={() => navigate("library")}>Go to Library</button></div>}
        </main>

        <BottomNav
          onNavigate={navigate}
          currentPage={page} stories={[...userStories,...starterStories]} onPlay={startPlayingStory}
        />

      </div>
    )
  }

  /* =========================
     HOME
  ========================= */

  const filteredStories = starterStories.filter(story =>
    (genreFilter === "All" || matchesCategory(story, genreFilter)) &&
    [story.title, story.genre, story.description].join(" ").toLowerCase().includes(search.trim().toLowerCase())
  )
  const filtering = search.trim() !== "" || genreFilter !== "All"
  return (
    <div className="df-shell">
      <header className="home-header">
        <div className="header-top">
          <div className="holo-home-title"><span className="holo-orbit-icon"><ForgeIcon name="world"/></span><div><h1>Discover</h1><p>Explore interactive worlds</p></div></div>
          <div className="coin-display">
            <span className="df-coin-amount" aria-label={`${coins} coins`}><span className="df-currency-icon" aria-hidden="true"><ForgeIcon name="forge"/></span>{coins}</span>
            <button aria-label="Open coin store" onClick={() => setShowCoinStore(true)}>+</button>
          </div>
        </div>
        <div className="search-bar">
          <input aria-label="Search stories" type="search" placeholder="Search stories, genres, worlds..." value={search} onChange={event => setSearch(event.target.value)} />
          <select aria-label="Filter by genre" value={genreFilter} onChange={event => setGenreFilter(event.target.value)}>
            <option value="All">All genres</option>
            {categories.map(([,name]) => <option key={name}>{name}</option>)}
          </select>
        </div>
      </header>
      <main className="df-page df-home">
        {filtering ? (
          <section className="df-section">
            <div className="section-header"><h2>Search results ({filteredStories.length})</h2><button onClick={() => {setSearch("");setGenreFilter("All")}}>Clear filters</button></div>
            {filteredStories.length ? <div className="all-stories">{filteredStories.map(story => <StoryCard key={story.title} {...story} />)}</div> : <div className="empty-state"><h2>No matching stories</h2><p>Try a different search or genre.</p></div>}
          </section>
        ) : <>
          <HologramCarousel stories={[starterStories[0],starterStories[2],starterStories[1],starterStories[4],starterStories[3]]} onNavigate={navigate}/>
          <StorySection title="Fantasy worlds" category="Fantasy" onSeeAll={navigate} />
          <StorySection title="Romance" category="Romance" onSeeAll={navigate} />
          <StorySection title="Action & adventure" category="Action" onSeeAll={navigate} />
        </>}
      </main>
      <BottomNav onNavigate={navigate} currentPage={page} stories={[...userStories,...starterStories]} onPlay={startPlayingStory} />
      {showCoinStore && <CoinStore onClose={() => setShowCoinStore(false)} />}
    </div>
  )
}

export default App
