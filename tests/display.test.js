import {test} from "node:test"
import assert from "node:assert/strict"
import React from "react"
import {renderToStaticMarkup} from "react-dom/server"
import {createServer} from "vite"
import {GENRES,filterStories,recommendStories,readFavorites,toggleFavorite,saveComment,readComments,removeComment} from "../src/storyCatalog.js"
import {cropRect,PROFILE_CROP,readProfile} from "../src/profileData.js"
import {DEFAULT_THEME,normalizeTheme,BANNER_THEMES,PROFILE_ICON_THEMES} from "../src/theme.js"
function storage(initial={}){const data=new Map(Object.entries(initial));return {getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}}
const stories=[{id:"s1",title:"Moonlight",genre:"Romance",description:"A mysterious encounter"},{id:"s2",title:"Afterlife",genre:"Fantasy",description:"Moonlight quest",cover:"/test.webp"},{id:"s3",title:"Lunar Hearts",genre:"Romance",description:"Two friends",cover:"/lunar.webp"}]
test("extended genres, text, sorting and favorites filters work without mutating stories",()=>{
  assert.equal(new Set(GENRES).size,GENRES.length);assert.ok(GENRES.length>=30)
  assert.deepEqual(filterStories(stories,{query:"moonlight quest"}).map(s=>s.id),["s2"])
  assert.deepEqual(filterStories(stories,{genre:"Romance",sort:"az"}).map(s=>s.id),["s3","s1"])
  assert.deepEqual(filterStories(stories,{coverOnly:true,favoritesOnly:true},[stories[2]]),[stories[2]])
  assert.equal(stories[0].id,"s1")
  assert.equal(recommendStories(stories[0],stories)[0].id,"s3")
  assert.ok(!recommendStories({...stories[0],id:"new",sourceStoryId:"s1"},stories).some(s=>s.id==="s1"))
})
test("favorites, comments and profile settings leave world progress untouched",()=>{
  const store=storage({dreamforge_stories:"important",dreamforge_characters:"characters",dreamforge_progress_s1:"progress",dreamforge_profile:JSON.stringify({name:"Jireese",avatar:"old"})})
  assert.equal(readProfile(store).avatar,"old");assert.equal(readProfile(store).banner,"")
  toggleFavorite(stories[0],store);assert.equal(readFavorites(store).length,1)
  toggleFavorite(stories[0],store);assert.equal(readFavorites(store).length,0)
  assert.throws(()=>saveComment("s1",{text:" "},store))
  assert.throws(()=>saveComment("s1",{text:"x".repeat(1001)},store))
  saveComment("s1",{id:1,name:"Player",text:"  Great world!  ",at:1},store)
  assert.equal(readComments("s1",store)[0].text,"Great world!")
  assert.equal(readComments("s2",store).length,0)
  removeComment("s1",1,store);assert.equal(readComments("s1",store).length,0)
  for(const [k,v] of [["dreamforge_stories","important"],["dreamforge_characters","characters"],["dreamforge_progress_s1","progress"]])assert.equal(store.getItem(k),v)
})
test("crop geometry respects aspect ratio, zoom and source bounds for both profile images",()=>{
  for(const [tw,th] of Object.values(PROFILE_CROP))for(const [w,h] of [[250,1300],[2500,700],[512,512]])for(const zoom of [1,2,3])for(const pos of [0,.5,1]){
    const r=cropRect(w,h,tw,th,zoom,pos,pos)
    assert.ok(Math.abs(r.width/r.height-tw/th)<1e-8)
    assert.ok(r.x>=0&&r.y>=0&&r.x+r.width<=w+1e-8&&r.y+r.height<=h+1e-8)
  }
  assert.equal(BANNER_THEMES.length,10);assert.equal(PROFILE_ICON_THEMES.length,10)
  assert.deepEqual(normalizeTheme({palette:"azure",design:"arcane",particles:"hearts"}),{...DEFAULT_THEME,palette:"azure",design:"arcane",particles:"hearts"})
})
test("shared story detail, theme previews, Discover and profile render with real controls",async()=>{
  const vite=await createServer({server:{middlewareMode:true,watch:null,hmr:false},appType:"custom"})
  try{
    const {StoryDetails}=await vite.ssrLoadModule("/src/components/StoryCard.jsx")
    const {ProfilePage}=await vite.ssrLoadModule("/src/components/WorldHub.jsx")
    const {default:ThemeSettings}=await vite.ssrLoadModule("/src/components/ThemeSettings.jsx")
    const {HomeParticles}=await vite.ssrLoadModule("/src/components/ThemeParticles.jsx")
    const {default:Carousel}=await vite.ssrLoadModule("/src/components/HologramCarousel.jsx")
    const render=(component,props)=>renderToStaticMarkup(React.createElement(component,props))
    for(const owned of [true,false]){
      const page=render(StoryDetails,{story:stories[0],catalog:stories,owned,onClose(){},onOpen(){},onPlay(){}})
      assert.match(page,/Start new world/);assert.match(page,/Favorite/)
      assert.doesNotMatch(page,/About This Story|＋ Library|Add to library/)
      assert.ok(page.indexOf("Description")<page.indexOf("Recommended")&&page.indexOf("Recommended")<page.indexOf("Comments"))
      assert.match(page,/On this device/)
    }
    const profile=render(ProfilePage,{stories,catalog:stories,onNavigate(){},onOpen(){},onPlay(){}})
    assert.match(profile,/Change banner/);assert.match(profile,/Change profile picture/);assert.match(profile,/Account settings/)
    const banners=render(ThemeSettings,{initialTab:"banner"}),icons=render(ThemeSettings,{initialTab:"profileIcon"})
    for(const t of BANNER_THEMES)assert.ok(banners.includes(t.name))
    for(const t of PROFILE_ICON_THEMES)assert.ok(icons.includes(t.name))
    assert.match(render(HomeParticles,{kind:"forge"}),/df-home-atmosphere/)
    assert.doesNotMatch(render(HomeParticles,{kind:"off"}),/df-particle-field/)
    const carousel=render(Carousel,{stories,onOpen(){},onNavigate(){}})
    assert.doesNotMatch(carousel,/df-holo-pause|Pause automatic slides|Resume automatic slides/);assert.match(carousel,/View story/)
  }finally{await vite.close()}
})
