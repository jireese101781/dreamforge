import {useState} from "react"
import ForgeIcon from "./ForgeIcon"
import "./CreatorStudio.css"

const sections=[
  ["profile","Profile",["name","age","gender"]],
  ["appearance","Appearance",["appearance"]],
  ["personality","Personality",["personality","likes","dislikes","speechStyle","fears"]],
  ["backstory","Backstory",["backstory","goals"]],
  ["abilities","Abilities",["abilities"]],
  ["relationships","Relationships",["relationships","secrets"]],
  ["advanced","Extra notes",["extraNotes"]]
]
const fields={
  name:["Character name","text","Enter a character name…"],
  age:["Age","number","Optional"],
  gender:["Gender","select",""],
  appearance:["Appearance","area","Describe their face, hair, clothes, build and distinctive features…"],
  personality:["Personality","area","How do they behave, think and react?"],
  likes:["Likes","area","Things they enjoy…"],
  dislikes:["Dislikes","area","Things they avoid…"],
  speechStyle:["Speech style","area","How do they speak?"],
  fears:["Fears","area","What makes them afraid?"],
  backstory:["Backstory","area","Where did they come from? What happened to them?"],
  goals:["Goals","area","What do they want to achieve?"],
  abilities:["Abilities","area","Skills, powers, magic, talents and limitations…"],
  relationships:["Relationships","area","Friends, enemies, family…"],
  secrets:["Secrets","area","Secrets they keep hidden…"],
  extraNotes:["Extra notes","area","Anything else the storyteller should know…"]
}
const icons={profile:"profile",appearance:"media",personality:"relationships",backstory:"library",abilities:"combat",relationships:"npcs",advanced:"advanced"}
const advancedFields=Object.keys(fields).filter(key=>!["name","age","gender","appearance","personality"].includes(key))

export default function CharacterStudio({editingCharacter,onBack,onCreate}){
  const [character,setCharacter]=useState(()=>({...Object.fromEntries(Object.keys(fields).map(key=>[key,""])),avatar:"",advanced:false,...editingCharacter}))
  const [tab,setTab]=useState("profile")
  const [notice,setNotice]=useState("")
  const change=(key,value)=>{
    setCharacter(c=>({...c,[key]:value}))
    if(key==="name"&&value.trim()&&notice==="Enter a character name before saving.")setNotice("")
  }
  function upload(e){
    const file=e.target.files?.[0]
    if(!file)return
    if(!file.type.startsWith("image/")||file.size>5*1024*1024){setNotice("Choose an image up to 5 MB.");return}
    const reader=new FileReader();reader.onload=()=>{change("avatar",reader.result);setNotice("")};reader.onerror=()=>setNotice("Unable to load this image.");reader.readAsDataURL(file)
  }
  function save(){
    if(!character.name.trim()){setTab("profile");setNotice("Enter a character name before saving.");return}
    try{onCreate({...character,id:editingCharacter?.id??Date.now(),name:character.name.trim(),advanced:character.advanced||advancedFields.some(key=>!!String(character[key]||"").trim())})}catch{setNotice("Unable to save the character. Browser storage may be full.")}
  }
  function renderField(key){
    const [label,type,placeholder]=fields[key]
    return <label className="studio-field" key={key}><span>{label}{key==="name"&&<b className="studio-star">★</b>}</span><span className="studio-input-frame">
      {type==="area"?<textarea value={character[key]??""} placeholder={placeholder} onChange={e=>change(key,e.target.value)}/>:type==="select"?<select value={character[key]??""} onChange={e=>change(key,e.target.value)}><option value="">Select gender</option>{["Male","Female","Non-binary","Other","Prefer not to say"].map(g=><option key={g}>{g}</option>)}</select>:<input type={type} min={key==="age"?0:undefined} value={character[key]??""} onChange={e=>change(key,e.target.value)} placeholder={placeholder}/>}
    </span></label>
  }
  const current=sections.find(([id])=>id===tab)
  return <main className="df-page studio-page character-studio">
    <div className="studio-top"><button className="df-back" onClick={onBack}>← Back</button><div className="studio-top-actions"><button className="studio-primary" onClick={save}>{editingCharacter?"Save Changes":"Create Character"}</button></div></div>
    <div className="studio-title"><div className="studio-title-copy"><span className="studio-title-emblem"><ForgeIcon name="characters"/></span><div><h1>{editingCharacter?"Edit Character":"Character Studio"}</h1><p>{character.name.trim()||"Untitled character"}</p></div></div><div className="studio-progress"><strong>{character.name.trim()?"1 / 1":"0 / 1"} essentials</strong><progress max="1" value={character.name.trim()?1:0}/></div></div>
    <div className="studio-tabs" role="tablist" aria-label="Character sections">{sections.map(([id,label])=><button key={id} role="tab" aria-selected={tab===id} aria-controls="character-panel" id={`character-tab-${id}`} className={tab===id?"active":""} onClick={()=>setTab(id)}><ForgeIcon name={icons[id]}/><span>{label}</span>{id==="profile"&&!character.name.trim()&&<b className="studio-star">★</b>}</button>)}</div>
    {notice&&<p className="studio-note" role="alert">{notice}</p>}
    <div className="character-studio-layout">
      <section className="character-hologram">
        <div className="character-orbit" aria-hidden="true"/>
        <div className="character-holo-avatar">{character.avatar?<img src={character.avatar} alt="Character portrait"/>:<ForgeIcon name="characters"/>}</div>
        <div className="character-holo-platform" aria-hidden="true"/>
        <h2>{character.name.trim()||"Untitled character"}</h2>
        <p>{[character.age&&`Age ${character.age}`,character.gender].filter(Boolean).join(" · ")||"No age or gender set"}</p>
        <label className="character-portrait-upload">Upload portrait<input type="file" accept="image/*" onChange={upload}/></label>
        {character.avatar&&<button onClick={()=>change("avatar","")}>Remove portrait</button>}
        <div className="character-preview-details">{character.appearance&&<p><strong>Appearance</strong>{character.appearance}</p>}{character.personality&&<p><strong>Personality</strong>{character.personality}</p>}</div>
      </section>
      <section className="studio-panel" role="tabpanel" id="character-panel" aria-labelledby={`character-tab-${tab}`}>
        <div className="studio-panel-heading"><div className="studio-panel-title"><span className="studio-panel-icon"><ForgeIcon name={icons[tab]}/></span><h2>{current[1]}</h2></div></div>
        {current[2].map(renderField)}
        {tab==="profile"&&<p className="studio-note">Only the name is required. Customize any other section whenever you like.</p>}
        <div className="studio-bottom"><button disabled={tab===sections[0][0]} onClick={()=>setTab(sections[sections.findIndex(s=>s[0]===tab)-1][0])}>← Previous</button><button className="studio-primary" onClick={()=>tab===sections.at(-1)[0]?save():setTab(sections[sections.findIndex(s=>s[0]===tab)+1][0])}>{tab===sections.at(-1)[0]?"Save character":"Next →"}</button></div>
      </section>
    </div>
  </main>
}
