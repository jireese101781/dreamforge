const links = [
  ["home", "⌂", "Home"],
  ["categories", "▦", "Categories"],
  ["multiplayer", "♧", "Multiplayer"],
  ["characters", "♙", "Characters"],
  ["library", "▤", "Library"],
  ["settings", "⚙", "Settings"]
]

function BottomNav({ onNavigate, currentPage }) {
  const activePage = currentPage === "category" ? "categories" : currentPage
  return (
    <nav className="df-nav" aria-label="Main navigation">
      <button className="df-brand" onClick={() => onNavigate("home")} aria-label="Dreamforge home">
        <span aria-hidden="true">✦</span> Dreamforge
      </button>
      <div className="df-nav-links">
        {links.map(([page, icon, label]) => (
          <button key={page} onClick={() => onNavigate(page)} className={activePage === page ? "active" : ""} aria-current={activePage === page ? "page" : undefined}>
            <span className="df-nav-icon" aria-hidden="true">{icon}</span><span>{label}</span>
          </button>
        ))}
      </div>
    </nav>
  )
}

export default BottomNav
