import { useState } from "react"
import { createPortal } from "react-dom"
import "./StoryCard.css"

function StoryCard({
  title,
  genre,
  description,
  cover,
  creator = "Dreamforge Creator",
  rating,
  players,
  tags = [],
  triggerLabel
}) {
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [favorite, setFavorite] = useState(false)
  const [saved, setSaved] = useState(false)

  const storyTags = tags.length > 0 ? tags : [genre, "Interactive"]

  return (
    <>
      {triggerLabel ? <button className="holo-primary" onClick={() => setDetailsOpen(true)} aria-label={`View details for ${title}`}>{triggerLabel} →</button> : <button
        className="story-card story-card-button"
        data-genre={genre}
        onClick={() => setDetailsOpen(true)}
        aria-label={`View details for ${title}`}
      >
        <div className="story-cover">
          {cover ? (
            <img src={cover} alt={`${title} cover`} />
          ) : (
            <div className="story-cover-art">
              <span aria-hidden="true">{({Action:"⚔", Romance:"♡", Fantasy:"✦", "Dark Fantasy":"☾", "Sci-Fi":"◉"})[genre] || "✧"}</span>
            </div>
          )}
        </div>

        <div className="story-info">
          <h3>{title}</h3>
          <p className="story-genre">{genre}</p>
          <p>{description}</p>
          <span className="story-view-label">View Story →</span>
        </div>
      </button>}

      {detailsOpen && createPortal(
        <div
          className="story-details-overlay"
          onClick={() => setDetailsOpen(false)}
        >
          <div
            className="story-details-panel"
            role="dialog" aria-modal="true" aria-label={title}
            onKeyDown={event=>{if(event.key==="Escape")setDetailsOpen(false)}}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              className="story-details-close"
              onClick={() => setDetailsOpen(false)}
              aria-label="Close story details"
            >
              ✕
            </button>

            <div className="story-details-hero">
              <div className="story-details-cover">
                {cover ? (
                  <img src={cover} alt={`${title} cover`} />
                ) : (
                  <div className="story-details-cover-placeholder">
                    <span>✦</span>
                    <strong>{title}</strong>
                  </div>
                )}
              </div>

              <div className="story-details-heading">
                <div className="story-details-eyebrow">INTERACTIVE STORY</div>
                <h1>{title}</h1>
                <p className="story-details-creator">Created by {creator}</p>

                <div className="story-details-tags">
                  {storyTags.map((tag) => (
                    <span key={tag}>{tag}</span>
                  ))}
                </div>

                <div className="story-details-actions">
                  <button className="story-play-button" disabled title="Starter story playback is not connected yet">
                    Play unavailable
                  </button>

                  <button
                    className={`story-secondary-button ${favorite ? "active" : ""}`}
                    onClick={() => setFavorite(!favorite)}
                  >
                    {favorite ? "♥ Favorited" : "♡ Favorite"}
                  </button>

                  <button
                    className={`story-secondary-button ${saved ? "active" : ""}`}
                    onClick={() => setSaved(!saved)}
                  >
                    {saved ? "✓ Saved" : "＋ Library"}
                  </button>
                </div>
              </div>
            </div>

            <div className="story-details-content">
              <section className="story-details-description">
                <h2>About This Story</h2>
                <p>{description}</p>
                <p>
                  This starter story is available to preview. Playing it will be available when the starter collection is connected to the story engine.
                </p>
              </section>

              <aside className="story-details-stats">
                {rating && <div><strong>⭐ {rating}</strong><span>Rating</span></div>}
                {players && <div><strong>👥 {players}</strong><span>Players</span></div>}
                <div>
                  <strong>🎭 {genre}</strong>
                  <span>Genre</span>
                </div>
                <div>
                  <strong>Starter story</strong>
                  <span>Collection</span>
                </div>
              </aside>
            </div>

            <div className="story-details-footer">
              <span>Dreamforge starter collection</span>
              <button onClick={() => navigator.clipboard?.writeText(title)}>
                🔗 Share
              </button>
            </div>
          </div>
        </div>, document.body
      )}
    </>
  )
}

export default StoryCard