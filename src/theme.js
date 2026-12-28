import { themeInk } from "./themeInk.js"

// Each palette recolors the original cool-toned UI inks, not images or story data.
export const PALETTES = [
  ["violet", "Dreamforge Violet", 265, "#a78bfa"],
  ["crimson", "Crimson", 355, "#f87171"],
  ["obsidian", "Obsidian & Ivory", 0, "#e5e5e5", 0],
  ["azure", "Azure", 218, "#60a5fa"],
  ["emerald", "Emerald", 150, "#34d399"],
  ["gold", "Royal Gold", 42, "#fbbf24"],
  ["rose", "Rose Quartz", 330, "#f472b6"],
  ["cyan", "Glacier", 188, "#67e8f9"],
  ["amber", "Solar Flare", 25, "#fb923c"],
  ["indigo", "Midnight Indigo", 237, "#818cf8"],
  ["jade", "Jade Mist", 168, "#5eead4"],
  ["lime", "Neon Lime", 86, "#bef264"],
  ["lavender", "Lavender Haze", 285, "#d8b4fe", .62],
  ["copper", "Copper", 18, "#d6a07d", .62],
  ["sapphire", "Sapphire", 207, "#38bdf8"],
  ["orchid", "Orchid", 305, "#e879f9"],
].map(([id,name,hue,swatch,saturation=1])=>({id,name,hue,swatch,saturation}))

export const DESIGNS = [
  {id:"holographic",name:"Holographic",description:"The original luminous, angled interface.",icon:"forge"},
  {id:"verdant",name:"Verdant",description:"Organic curves, botanical patterns.",icon:"world"},
  {id:"arcane",name:"Arcane",description:"Engraved frames and fantasy typography.",icon:"fantasy"},
  {id:"minimal",name:"Minimal",description:"Clean lines and quiet, flat surfaces.",icon:"minimal"},
  {id:"retro",name:"Retro Grid",description:"Pixel-era geometry and digital grids.",icon:"commands"},
  {id:"celestial",name:"Celestial",description:"Soft glass, orbital rings and starlight.",icon:"advanced"},
]

export const PARTICLES = [
  ["forge","Forge stars","✧"], ["spark","Tiny sparks","✦"], ["snow","Snowflakes","❄"],
  ["petals","Petals","✿"], ["embers","Embers","•"], ["leaves","Leaves","❧"],
  ["diamonds","Diamonds","◇"], ["bubbles","Bubbles","○"], ["moon","Crescent moons","☾"],
  ["rain","Rain streaks","╎"], ["runes","Runes","ᛟ"], ["hearts","Hearts","♡"],
  ["crosses","Crosslights","＋"], ["triangles","Triangles","△"], ["fireflies","Fireflies","·"],
  ["shards","Crystal shards","◈"], ["comets","Comets","⋆"], ["dust","Stardust","⸱"],
  ["off","None","—"],
].map(([id,name,glyph])=>({id,name,glyph}))

export const BANNER_THEMES = [
  ["forge","Forge Horizon","forge"],["nebula","Nebula","world"],["arcane","Arcane Seal","fantasy"],["grid","Cyber Grid","commands"],["eclipse","Eclipse","mana"],["aurora","Aurora","advanced"],["crystal","Crystal Rift","mana"],["verdant","Verdant","world"],["ocean","Deep Ocean","world"],["minimal","Minimal","minimal"]
].map(([id,name,icon])=>({id,name,icon}))
export const PROFILE_ICON_THEMES = [
  ["forge","Forge Star","forge"],["royal","Royal Crest","progression"],["moon","Moon Crest","moon"],["blade","Blade","combat"],["crystal","Crystal","mana"],["heart","Heart","romance"],["orbit","Orbit","world"],["arcane","Arcane","fantasy"],["phantom","Phantom","endings"],["circuit","Circuit","commands"]
].map(([id,name,icon])=>({id,name,icon}))

export const THEME_KEY = "dreamforge_theme_v1"
export const DEFAULT_THEME = Object.freeze({ palette:"violet", design:"holographic", particles:"forge", banner:"forge", profileIcon:"forge" })

export function normalizeTheme(value) {
  return {
    palette: PALETTES.some(p=>p.id===value?.palette)?value.palette:DEFAULT_THEME.palette,
    design: DESIGNS.some(d=>d.id===value?.design)?value.design:DEFAULT_THEME.design,
    particles: PARTICLES.some(p=>p.id===value?.particles)?value.particles:DEFAULT_THEME.particles,
    banner: BANNER_THEMES.some(p=>p.id===value?.banner)?value.banner:DEFAULT_THEME.banner,
    profileIcon: PROFILE_ICON_THEMES.some(p=>p.id===value?.profileIcon)?value.profileIcon:DEFAULT_THEME.profileIcon,
  }
}

let currentTheme = {...DEFAULT_THEME}
export function readTheme(storage) {
  try {
    const saved=(storage??globalThis.localStorage)?.getItem(THEME_KEY)
    return saved?normalizeTheme(JSON.parse(saved)):{...currentTheme}
  } catch { return {...currentTheme} }
}

export function recolorInk(hex,palette) {
  const rgb=hex.match(/../g).map(v=>parseInt(v,16)/255)
  const [r,g,b]=rgb, max=Math.max(...rgb), min=Math.min(...rgb), delta=max-min
  const l=(max+min)/2
  if(!delta||palette.id==="violet")return rgb.map(v=>Math.round(v*255)).join(" ")
  const s=delta/(1-Math.abs(2*l-1))
  const h=60*(max===r?((g-b)/delta+6)%6:max===g?(b-r)/delta+2:(r-g)/delta+4)
  // Preserve the contrast/lightness of the existing artwork and interface.
  const hue=((palette.hue+(h-265)*.32)%360+360)%360
  const sat=Math.min(1,s*palette.saturation)
  const a=sat*Math.min(l,1-l)
  const channel=n=>{const k=(n+hue/30)%12;return Math.round(255*(l-a*Math.max(-1,Math.min(k-3,9-k,1))))}
  return [channel(0),channel(8),channel(4)].join(" ")
}

export function applyTheme(value,doc=globalThis.document) {
  const theme=normalizeTheme(value)
  currentTheme=theme
  if(!doc?.documentElement)return theme
  const root=doc.documentElement
  root.dataset.dfPalette=theme.palette
  root.dataset.dfDesign=theme.design
  root.dataset.dfParticles=theme.particles
  root.dataset.dfBanner=theme.banner
  root.dataset.dfProfileIcon=theme.profileIcon
  let sheet=doc.getElementById("df-theme-inks")
  if(!sheet){sheet=doc.createElement("style");sheet.id="df-theme-inks";doc.head.appendChild(sheet)}
  const palette=PALETTES.find(p=>p.id===theme.palette)
  sheet.textContent=palette.id==="violet"?"":":root{"+themeInk.map(hex=>"--df-ink-"+hex+":"+recolorInk(hex,palette)+";").join("")+"}"
  return theme
}

export function saveTheme(value,storage,doc=globalThis.document) {
  const theme=applyTheme(value,doc)
  try { (storage??globalThis.localStorage)?.setItem(THEME_KEY,JSON.stringify(theme)) } catch { /* Still apply the theme for this session. */ }
  return theme
}
