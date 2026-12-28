export const categories = [
  ["combat","Action","Combat and high-stakes adventures"],["romance","Romance","Connections and slow-burn stories"],["fantasy","Fantasy","Magic and mythical worlds"],["endings","Dark Fantasy","Dangerous magic and cursed realms"],["world","Sci-Fi","Futures and distant stars"],["endings","Horror","Mysteries in the shadows"],["advanced","Comedy","Lighthearted adventures"],["library","School","Friendships and everyday life"],["relationships","Drama","Choices and consequences"],["quests","Mystery","Secrets and investigations"],["world","Adventure","Exploration and discovery"],["stats","RPG","Progression, quests and exploration"],["world","Isekai","A new life in another world"],["fantasy","Supernatural","Beyond the ordinary"],["conditions","Thriller","Tension and suspense"],["home","Slice of Life","Everyday moments"],["library","Historical","Stories across eras"],["combat","Medieval","Kingdoms and knights"],["worldEvents","Post-Apocalyptic","Life after catastrophe"],["commands","Cyberpunk","Neon cities and technology"],["equipment","Steampunk","Steam and invention"],["inventory","Survival","Against the odds"],["lock","Crime","The criminal underworld"],["quests","Detective","Clues and deduction"],["combat","Martial Arts","Training and duels"],["fantasy","Mythology","Gods and legends"],["progression","Sports","Competition and growth"],["conditions","Psychological","Minds and secrets"],["world","Dystopian","Societies under pressure"],["home","Cozy","Comfort and companionship"],["forge","Superhero","Extraordinary abilities"],["world","Space Opera","Galactic adventures"],["forge","Other","Beyond genre boundaries"]
]
export const GENRES=categories.map(([,name])=>name)
export function storyGenres(story) {
  const values=Array.isArray(story?.genres)&&story.genres.length?story.genres:[story?.genre]
  return [...new Set(values.filter(v=>typeof v==="string"&&v.trim()).map(v=>v.trim()))].slice(0,3)
}
export const genreLabel=story=>storyGenres(story).join(" · ")
export const matchesCategory=(story,category)=>story.category===category||storyGenres(story).includes(category)
export function readArray(key,storage=globalThis.localStorage){try{const data=JSON.parse(storage?.getItem(key)||"[]");return Array.isArray(data)?data:[]}catch{return []}}
export const readFavorites=storage=>readArray("dreamforge_favorites",storage)
const same=(a,b)=>String(a)===String(b)
export function toggleFavorite(story,storage=globalThis.localStorage){
  const all=readFavorites(storage),exists=all.some(s=>same(s.id,story.id))
  const {id,title,genre,genres,description,cover,creator,tags,category,audience}=story
  const next=exists?all.filter(s=>!same(s.id,id)):[...all,{id,title,genre,genres,description,cover,creator,tags,category,audience}]
  storage.setItem("dreamforge_favorites",JSON.stringify(next))
  return next
}
export function filterStories(stories,{query="",genre="All",sort="featured",favoritesOnly=false,coverOnly=false}={},favorites=[]){
  const words=query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const list=stories.filter(s=>{
    const haystack=[s.title,storyGenres(s),s.category,s.description,s.creator,s.tags,s.hashtags].flat().join(" ").toLowerCase()
    return (genre==="All"||matchesCategory(s,genre))&&words.every(w=>haystack.includes(w))&&(!favoritesOnly||favorites.some(f=>same(f.id,s.id)))&&(!coverOnly||s.cover)
  })
  if(sort==="az"||sort==="za")list.sort((a,b)=>a.title.localeCompare(b.title)*(sort==="az"?1:-1))
  return list
}
export function recommendStories(story,catalog,favorites=[],limit=4){
  return catalog.filter(s=>!same(s.id,story.id)&&!same(s.id,story.sourceStoryId)).map((s,i)=>({s,i,score:(storyGenres(story).some(g=>matchesCategory(s,g))?4:0)+(story.category&&matchesCategory(s,story.category)?2:0)+(favorites.some(f=>same(f.id,s.id))?1:0)+(s.cover?.length?0.5:0)})).sort((a,b)=>b.score-a.score||a.i-b.i).slice(0,limit).map(x=>x.s)
}
export const readComments=(id,storage)=>readArray("dreamforge_comments_"+id,storage)
export function saveComment(id,comment,storage=globalThis.localStorage){
  const text=String(comment.text||"").trim()
  if(!text||text.length>1000)throw Error("Write a comment between 1 and 1,000 characters.")
  const next=[...readComments(id,storage),{...comment,text}].slice(-100)
  storage.setItem("dreamforge_comments_"+id,JSON.stringify(next))
  return next
}
export function removeComment(id,commentId,storage=globalThis.localStorage){
  const next=readComments(id,storage).filter(c=>c.id!==commentId)
  storage.setItem("dreamforge_comments_"+id,JSON.stringify(next))
  return next
}
