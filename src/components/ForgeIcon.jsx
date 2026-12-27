// Original line symbols for the Dreamforge interface. Decorative only; controls retain text labels.
const glyphs = {
  home: <><path d="M3 11 12 3l9 8v9h-6v-6H9v6H3z"/><path d="m8 8 4-3 4 3M10 20h4"/></>,
  categories: <><path d="m12 2 5 5-5 5-5-5zM2 12l5-5 5 5-5 5zm10 0 5-5 5 5-5 5zm0 0 5 5-5 5-5-5z"/><path d="M12 10v4m-2-2h4"/></>,
  multiplayer: <><path d="m5 4 7 2 7-2 2 6-2 7-7 4-7-4-2-7z"/><circle cx="8" cy="10" r="2"/><circle cx="16" cy="10" r="2"/><path d="M4.8 16c0-3.2 6.4-3.2 6.4 0m1.6 0c0-3.2 6.4-3.2 6.4 0M12 6v2"/></>,
  characters: <><path d="m12 2 8 5v10l-8 5-8-5V7z"/><circle cx="12" cy="9" r="3"/><path d="M6.5 17c.3-5 10.7-5 11 0"/></>,
  library: <><path d="M12 7C9 4 5 4 2 5v14c4-1 7-1 10 2 3-3 6-3 10-2V5c-3-1-7-1-10 2zm0 0v14M5 8l4 1M5 12l4 1m6-4 4-1m-4 5 4-1"/><path d="m12 2 1 2-1 2-1-2z"/></>,
  settings: <><path d="m12 2 2.3 3.4 4-.1.6 4 3.1 2.7-3.1 2.7-.6 4-4-.1L12 22l-2.3-3.4-4 .1-.6-4L2 12l3.1-2.7.6-4 4 .1z"/><path d="m12 7 5 5-5 5-5-5z"/><circle cx="12" cy="12" r="1"/></>,
  profile: <><path d="M6 3h12l3 3v15H3V6zM6 3v3H3m15-3v3h3"/><circle cx="12" cy="10" r="3"/><path d="M6 18c0-5 12-5 12 0"/></>,
  world: <><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18m-16-5h14M5 17h14"/></>,
  intro: <><path d="M5 3h14v18H5zM8 6h8M9 10l7 4-7 4z"/></>,
  stats: <><path d="M3 20h18M5 17V9h3v8m3 0V4h3v13m3 0v-5h3v5"/><path d="m4 5 2-2 2 2"/></>,
  health: <path d="M12 21 3 12C-2 5 7 0 12 7c5-7 14-2 9 5zM3.5 12h5l2-4 3 8 2-4h5"/>,
  mana: <><path d="m12 2 8 10-8 10-8-10zM12 2v20m-8-10h16"/><path d="m12 7 4 5-4 5-4-5z"/></>,
  progression: <><path d="m4 14 8-10 8 10M4 20l8-10 8 10M12 4v2"/></>,
  combat: <><path d="m3 3 5 1 12 12-4 4L4 8zm18 0-1 5-5 5M3 21l6-6m4 4-4-4m4-2 6 6m-3-3-3 3"/></>,
  inventory: <><path d="M4 8h16l2 4-2 9H4l-2-9zM8 8V4h8v4M2 12h20m-12 0v4h4v-4"/></>,
  relationships: <><path d="M12 20 4 12C-1 6 7 1 12 7c5-6 13-1 8 5z"/><path d="m8 12 4 4 4-4"/></>,
  simulation: <><circle cx="12" cy="12" r="9"/><path d="M12 5v7l5 3M3 12H1m22 0h-2M12 1v2m0 18v2"/></>,
  quests: <><path d="M6 3h13v18H5V8h11M6 3 2 8h4zM9 12l2 2 4-4m-6 8h6"/></>,
  media: <><path d="M3 4h18v16H3zM3 17l6-7 5 5 3-4 4 5"/><circle cx="16" cy="8" r="1.5"/></>,
  commands: <><path d="M3 4h18v16H3zM7 9l4 3-4 3m6 1h4"/></>,
  endings: <><path d="M4 3h16v18H4zM12 7v10m-5-5h10"/><path d="m12 7 3 5-3 5-3-5z"/></>,
  advanced: <><path d="m12 2 3 7 7 3-7 3-3 7-3-7-7-3 7-3z"/><path d="m12 9 3 3-3 3-3-3z"/></>,
  publish: <><path d="M12 19V3m-6 6 6-6 6 6M3 15v6h18v-6"/></>,
  npcs: <><circle cx="8" cy="8" r="3"/><circle cx="17" cy="9" r="3"/><path d="M2 20v-4c0-6 12-6 12 0v4zm13-6c4-2 7 0 7 3v3h-5"/></>,
  minimal: <path d="m12 3 9 9-9 9-9-9zM9 12h6"/>,
  romance: <path d="M12 21 3 12C-2 5 7 0 12 7c5-7 14-2 9 5z"/>,
  fantasy: <><path d="m12 2 3 7 7 3-7 3-3 7-3-7-7-3 7-3z"/><path d="m12 8 4 4-4 4-4-4z"/></>,
  shared: <><path d="m5 3 5 3v6l-5 3-4-3V6zm14 0 4 3v6l-4 3-5-3V6zM12 13l5 3v5l-5 2-5-2v-5z"/><path d="M10 9h4m-8 5 3 2m9-2-3 2"/></>,
  lock: <><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V6a4 4 0 0 1 8 0v4m-4 4v3"/></>,
  memory: <><path d="M4 4h13l3 3v14H4zM8 4v17M11 10h6m-6 4h6m-6 4h3"/><path d="m15 2 2 2-2 2-2-2z"/></>,
  skills: <><path d="M12 3v6M12 9 5 15m7-6 7 6M5 15v4m14-4v4"/><path d="m12 2 3 3-3 3-3-3zM3 16h4v5H3zm14 0h4v5h-4z"/></>,
  equipment: <><path d="m8 3 4 3 4-3 5 5-4 3v10H7V11L3 8zM9 4l3 5 3-5M7 16h10"/></>,
  economy: <><ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v6c0 4 16 4 16 0V6M4 12v6c0 4 16 4 16 0v-6M4 9c0 4 16 4 16 0"/></>,
  conditions: <><path d="m12 2 10 10-10 10L2 12zM12 6v7"/><circle cx="12" cy="16" r="1"/></>,
  worldEvents: <><circle cx="12" cy="12" r="9"/><path d="M3 12h4l2-5 4 10 3-5h5M12 3v2m0 14v2"/></>,
  testing: <><path d="M9 3h6m-5 0v7L4 20h16l-6-10V3M7 16h10"/><circle cx="12" cy="13" r="1"/></>,
  forge: <><path d="m12 1 4 7 7 4-7 4-4 7-4-7-7-4 7-4z"/><path d="m12 6 2 4 4 2-4 2-2 4-2-4-4-2 4-2z"/></>
}

export default function ForgeIcon({name,className=""}) {
  return <svg className={`forge-glyph ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{glyphs[name]||glyphs.forge}</svg>
}
