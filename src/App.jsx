import { useState } from "react"
import BottomNav from "./components/BottomNav"
import ForgeIcon from "./components/ForgeIcon"
import StoryCard from "./components/StoryCard"
import { PrologueScreen, StoryGame } from "./components/Adventure"
import StoryCreator from "./components/CreatorStudio"
import MultiplayerPage from "./components/MultiplayerPage"
import { initialWorldState, readWorldConfig, boundNumber } from "./game/worldConfig"
import "./obsidian.css"

const starterStories = [
  {
    title: "The Last Shinobi",
    genre: "Action",
    category: "Action",
    description: "A young warrior discovers a hidden power."
  },
  {
    title: "Moonlit Hearts",
    genre: "Romance",
    category: "Romance",
    description: "Two strangers meet beneath the night sky."
  },
  {
    title: "Kingdom of Ash",
    genre: "Fantasy",
    category: "Fantasy",
    description: "A forgotten kingdom begins to awaken."
  },
  {
    title: "Demon's Oath",
    genre: "Dark Fantasy",
    category: "Fantasy",
    description: "A cursed warrior makes a dangerous pact."
  },
  {
    title: "Cyber Tokyo",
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
]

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
    <main className="df-page">
      <div className="df-page-heading"><h1>Categories</h1><p>Find a world that fits your next adventure.</p></div>
      <div className="category-grid">
        {categories.map(([icon, name, description]) => (
          <button key={name} data-genre={name} onClick={() => onNavigate(name)}>
            <span className="df-category-icon" aria-hidden="true">{icon}</span>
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

function CharacterCreator({
  onBack,
  onCreate,
  editingCharacter
}) {
  const [advanced, setAdvanced] = useState(
    editingCharacter?.advanced || false
  )

  const [name, setName] = useState(
    editingCharacter?.name || ""
  )

  const [age, setAge] = useState(
    editingCharacter?.age || ""
  )

  const [gender, setGender] = useState(
    editingCharacter?.gender || ""
  )

  const [appearance, setAppearance] = useState(
    editingCharacter?.appearance || ""
  )

  const [personality, setPersonality] = useState(
    editingCharacter?.personality || ""
  )

  const [avatar, setAvatar] = useState(
    editingCharacter?.avatar || ""
  )

  const [backstory, setBackstory] = useState(
    editingCharacter?.backstory || ""
  )

  const [abilities, setAbilities] = useState(
    editingCharacter?.abilities || ""
  )

  const [goals, setGoals] = useState(
    editingCharacter?.goals || ""
  )

  const [fears, setFears] = useState(
    editingCharacter?.fears || ""
  )

  const [likes, setLikes] = useState(
    editingCharacter?.likes || ""
  )

  const [dislikes, setDislikes] = useState(
    editingCharacter?.dislikes || ""
  )

  const [speechStyle, setSpeechStyle] = useState(
    editingCharacter?.speechStyle || ""
  )

  const [relationships, setRelationships] = useState(
    editingCharacter?.relationships || ""
  )

  const [secrets, setSecrets] = useState(
    editingCharacter?.secrets || ""
  )

  const [extraNotes, setExtraNotes] = useState(
    editingCharacter?.extraNotes || ""
  )

  function handleAvatarUpload(event) {
    const file = event.target.files[0]

    if (!file) return

    const reader = new FileReader()

    reader.onload = () => {
      setAvatar(reader.result)
    }

    reader.readAsDataURL(file)
  }

  function saveCharacter() {
    if (!name.trim()) {
      alert("Please enter a character name.")
      return
    }

    onCreate({
      id: editingCharacter?.id || Date.now(),
      name,
      age,
      gender,
      appearance,
      personality,
      avatar,
      advanced,
      backstory,
      abilities,
      goals,
      fears,
      likes,
      dislikes,
      speechStyle,
      relationships,
      secrets,
      extraNotes
    })
  }

  return (
    <main>
      <button onClick={onBack}>← Back</button>

      <h1>
        {editingCharacter
          ? "✏️ Edit Character"
          : "✨ Create Character"}
      </h1>

      <p className="creator-description">
        Create a simple character or open Advanced Settings
        for deeper customization.
      </p>

      <div className="character-form">

        <label>Name *</label>

        <input
          value={name}
          onChange={(event) =>
            setName(event.target.value)
          }
          placeholder="Character name"
        />

        <label>Age</label>

        <input
          type="number"
          value={age}
          onChange={(event) =>
            setAge(event.target.value)
          }
          placeholder="Character age"
        />

        <label>Gender</label>

        <select
          value={gender}
          onChange={(event) =>
            setGender(event.target.value)
          }
        >
          <option value="">Select gender</option>
          <option value="Male">Male</option>
          <option value="Female">Female</option>
          <option value="Non-binary">Non-binary</option>
          <option value="Other">Other</option>
          <option value="Prefer not to say">
            Prefer not to say
          </option>
        </select>

        <label>Avatar</label>

        <div className="avatar-upload">
          {avatar ? (
            <img
              src={avatar}
              alt={name || "Character"}
              className="avatar-preview"
            />
          ) : (
            <div className="avatar-placeholder">
              👤
            </div>
          )}

          <input
            type="file"
            accept="image/*"
            onChange={handleAvatarUpload}
          />
        </div>

        <label>Appearance</label>

        <textarea
          value={appearance}
          onChange={(event) =>
            setAppearance(event.target.value)
          }
          placeholder="Describe their appearance..."
        />

        <label>Personality</label>

        <textarea
          value={personality}
          onChange={(event) =>
            setPersonality(event.target.value)
          }
          placeholder="Describe their personality..."
        />

        <button
          type="button"
          className="advanced-toggle"
          onClick={() => setAdvanced(!advanced)}
        >
          ⚙️ {advanced ? "Hide" : "Show"} Advanced Settings
          <span>{advanced ? "▲" : "▼"}</span>
        </button>

        {advanced && (
          <div className="advanced-settings">

            <div className="advanced-title">
              <h2>⚙️ Advanced Character Settings</h2>

              <p>
                Optional fields for detailed characters,
                RPGs, and deeper storytelling.
              </p>
            </div>

            <label>📖 Backstory</label>

            <textarea
              value={backstory}
              onChange={(event) =>
                setBackstory(event.target.value)
              }
              placeholder="Where did they come from? What happened to them?"
            />

            <label>⚔️ Abilities</label>

            <textarea
              value={abilities}
              onChange={(event) =>
                setAbilities(event.target.value)
              }
              placeholder="Powers, skills, weapons, talents..."
            />

            <label>🎯 Goals</label>

            <textarea
              value={goals}
              onChange={(event) =>
                setGoals(event.target.value)
              }
              placeholder="What does this character want?"
            />

            <label>😨 Fears</label>

            <textarea
              value={fears}
              onChange={(event) =>
                setFears(event.target.value)
              }
              placeholder="What are they afraid of?"
            />

            <label>❤️ Likes</label>

            <textarea
              value={likes}
              onChange={(event) =>
                setLikes(event.target.value)
              }
              placeholder="Things they enjoy..."
            />

            <label>💢 Dislikes</label>

            <textarea
              value={dislikes}
              onChange={(event) =>
                setDislikes(event.target.value)
              }
              placeholder="Things they dislike..."
            />

            <label>🗣️ Speech Style</label>

            <textarea
              value={speechStyle}
              onChange={(event) =>
                setSpeechStyle(event.target.value)
              }
              placeholder="How do they talk?"
            />

            <label>👥 Relationships</label>

            <textarea
              value={relationships}
              onChange={(event) =>
                setRelationships(event.target.value)
              }
              placeholder="Friends, enemies, family..."
            />

            <label>🔒 Secrets</label>

            <textarea
              value={secrets}
              onChange={(event) =>
                setSecrets(event.target.value)
              }
              placeholder="Secrets the character keeps hidden..."
            />

            <label>📝 Extra Notes</label>

            <textarea
              value={extraNotes}
              onChange={(event) =>
                setExtraNotes(event.target.value)
              }
              placeholder="Anything else the AI should know..."
            />

          </div>
        )}

        <button
          className="create-button"
          onClick={saveCharacter}
        >
          {editingCharacter
            ? "Save Changes"
            : "Create Character"}
        </button>

      </div>
    </main>
  )
}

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
          👤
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

      <div className="page-header">

        <div>
          <h1>Characters</h1>
          <p>Build your roster and equip a character for your next story.</p>
        </div>

        <button onClick={() => setCreating(true)}>
          ＋ Create Character
        </button>

      </div>

      {characters.length === 0 ? (
        <div className="empty-state">

          <div className="df-empty-icon" aria-hidden="true">♙</div>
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

      <div className="page-header">

        <div>
          <h1>My Library</h1>

          <p>
            Your created stories and adventures.
          </p>
        </div>

        <button onClick={() => setCreating(true)}>
          ＋ Create Story
        </button>

      </div>

      {stories.length === 0 ? (

        <div className="empty-state">

          <div className="df-empty-icon" aria-hidden="true">▤</div>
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
                  📖
                </div>
              )}

              <div className="library-story-info">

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
  const groups = [
    ["library", "Your collection", [
      ["characters", "Characters", characters.length],
      ["library", "Created stories", stories.length],
      ["mana", "Coin balance", coins]
    ]],
    ["settings", "Application", [
      ["forge", "Appearance", "Obsidian violet"],
      ["inventory", "Story and character storage", "This browser"],
      ["lock", "Account services", "Not connected"]
    ]]
  ]
  return (
    <main className="df-page df-arcane-settings">
      <div className="df-page-heading df-settings-heading">
        <span className="df-settings-emblem"><ForgeIcon name="settings"/></span>
        <div><h1>Settings</h1><p>Manage your Dreamforge experience.</p></div>
      </div>
      <div className="df-settings-grid">
        {groups.map(([icon, title, rows]) => (
          <section className="df-settings-panel" key={title}>
            <h2><ForgeIcon name={icon}/>{title}</h2>
            {rows.map(([symbol, label, value]) => (
              <div className="df-setting-row" key={label}>
                <span className="df-setting-label"><span className="df-setting-icon"><ForgeIcon name={symbol}/></span>{label}</span>
                <strong className={value === "Not connected" ? "df-setting-inactive" : ""}>{value}</strong>
              </div>
            ))}
          </section>
        ))}
      </div>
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

        <h1>💰 Coin Store</h1>

        <p>
          Get more coins to continue your adventures.
        </p>

        <div className="coin-packages">

          <button>
            <strong>100 Coins</strong>
            <span>$0.99</span>
          </button>

          <button>
            <strong>500 Coins</strong>
            <span>$4.99</span>
          </button>

          <button>
            <strong>1,000 Coins</strong>
            <span>$8.99</span>
          </button>

          <button>
            <strong>2,500 Coins</strong>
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

  function startPlayingStory(story) {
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

  function createPlayerCharacter() {
    setPage("characters")
  }

  function choosePlayerCharacter(character) {
    setPlayerCharacter(character)
    setPlayStage("prologue")
  }

  function beginAdventure() {
  if (!playingStory || !playerCharacter) {
    return
  }

  const stateKey =
    `dreamforge_state_${playingStory.id}_${playerCharacter.id}`

  const initialState = initialWorldState(playingStory)

  localStorage.setItem(
    stateKey,
    JSON.stringify(initialState)
  )

  const startingMessage = {
    id: Date.now(),
    type: "ai",
    text:
      `${playingStory.prologue}\n\n` +
      `${playerCharacter.name} is now at the center of the story. ` +
      `What happens next depends on your choices.`
  }

  setStoryMessages([startingMessage])
  setPlayStage("game")

  const saveKey =
    `dreamforge_progress_${playingStory.id}`

  localStorage.setItem(
    saveKey,
    JSON.stringify({
      storyId: playingStory.id,
      characterId: playerCharacter.id,
      messages: [startingMessage],
      updatedAt: Date.now()
    })
  )
}
function generateLocalStoryResponse(text) {
  const story = playingStory
  const character = playerCharacter

  if (!story || !character) {
    return "Something went wrong. Please restart the adventure."
  }

  const action = text.toLowerCase().trim()

  // Basic persistent story state
  const stateKey = `dreamforge_state_${story.id}_${character.id}`

  let state
  try { state = JSON.parse(localStorage.getItem(stateKey) || "null") } catch { state = null }
  state = state || initialWorldState(story)
  const {systems, fields} = readWorldConfig(story)

  state.turn += 1

  let response = ""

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

    state.location = "Unknown Area"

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
      `${character.name} decides to ${text}.\n\n`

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
  // SAVE STATE
  // --------------------------------------------------

  localStorage.setItem(
    stateKey,
    JSON.stringify(state)
  )

  return response
}
  function sendStoryAction(text) {
  if (!playingStory || !playerCharacter) {
    return
  }

  if (coins <= 0) {
    alert(
      "You don't have enough coins to continue this adventure."
    )
    return
  }

  const playerMessage = {
    id: Date.now(),
    type: "player",
    text
  }

  const responseText =
    generateLocalStoryResponse(text)

  const aiMessage = {
    id: Date.now() + 1,
    type: "ai",
    text: responseText
  }

  const updatedMessages = [
    ...storyMessages,
    playerMessage,
    aiMessage
  ]

  setStoryMessages(updatedMessages)

  // 1 coin per player message
  setCoins((currentCoins) =>
    Math.max(0, currentCoins - 1)
  )

  if (playingStory && playerCharacter) {
    const saveKey =
      `dreamforge_progress_${playingStory.id}`

    localStorage.setItem(
      saveKey,
      JSON.stringify({
        storyId: playingStory.id,
        characterId: playerCharacter.id,
        messages: updatedMessages,
        updatedAt: Date.now()
      })
    )
  }
}

  function exitStory() {
    setPlayingStory(null)
    setPlayerCharacter(null)
    setStoryMessages([])
    setPlayStage(null)
    setPage("library")
  }

  function navigate(destination) {
    window.scrollTo(0, 0)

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
          currentPage={page}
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
          currentPage={page}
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
          currentPage={page}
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
          currentPage={page}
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
          currentPage={page}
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
          currentPage={page}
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
          <h1>Discover</h1>
          <div className="coin-display">
            <span>🪙 {coins}</span>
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
          <section className="df-hero">
            <div className="df-hero-content">
              <h2>Every world.<br/>Your story.</h2>
              <p>Discover new adventures or forge a world of your own.</p>
              <div className="df-hero-actions">
                <button className="df-primary" onClick={() => navigate("categories")}>Explore worlds →</button>
                <button className="df-secondary" onClick={() => navigate("library")}>My library</button>
              </div>
            </div>
          </section>
          <StorySection title="Featured stories" onSeeAll={navigate} />
          <StorySection title="Fantasy worlds" category="Fantasy" onSeeAll={navigate} />
          <StorySection title="Romance" category="Romance" onSeeAll={navigate} />
          <StorySection title="Action & adventure" category="Action" onSeeAll={navigate} />
        </>}
      </main>
      <BottomNav onNavigate={navigate} currentPage={page} />
      {showCoinStore && <CoinStore onClose={() => setShowCoinStore(false)} />}
    </div>
  )
}

export default App
