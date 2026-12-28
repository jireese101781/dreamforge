import {useState} from "react"
import ForgeIcon from "./ForgeIcon"
import {SCENE_LIMIT,sceneId,isSceneImage,endingId,COMMAND_HUB,normalizeSlash,readMyCommands,saveMyCommands,ADULT_LOCK_MESSAGE} from "../game/creatorTools.js"
import "./CreatorExtras.css"

const id=()=>crypto.randomUUID()
const fileName=file=>file.name.replace(/\.[^.]+$/,"")||"Scene image"
async function compressImage(file){
  if(!file||!/^image\/(jpeg|png|webp|gif|avif)$/i.test(file.type))throw new Error("Choose a JPG, PNG, WebP, GIF or AVIF image.")
  if(file.size>5*1024*1024)throw new Error("Each image must be 5 MB or smaller.")
  const url=URL.createObjectURL(file)
  try {
    const img=new Image();img.src=url;await img.decode()
    const scale=Math.min(1,1280/Math.max(img.naturalWidth,img.naturalHeight))
    const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale))
    const ctx=canvas.getContext("2d");ctx.fillStyle="#11131c";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height)
    let quality=.82,data=canvas.toDataURL("image/jpeg",quality)
    while(data.length>240000&&quality>.35){quality-=.12;data=canvas.toDataURL("image/jpeg",quality)}
    if(data.length>350000)throw new Error("Image is too large after compression. Choose a smaller image.")
    return data
  } finally {URL.revokeObjectURL(url)}
}
function TextField({label,value,onChange,placeholder="",area=false,maxLength=2000}){
  const Tag=area?"textarea":"input"
  return <label className="studio-field"><span>{label}</span><span className="studio-input-frame"><Tag value={value||""} maxLength={maxLength} placeholder={placeholder} onChange={e=>onChange(e.target.value)}/></span></label>
}
function UploadButton({label,multiple=false,busy,onFiles}){
  return <label className={"df-file-button"+(busy?" is-busy":"")}><ForgeIcon name="media"/>{label}<input aria-label={label} type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" multiple={multiple} disabled={busy} onChange={e=>{const files=Array.from(e.target.files||[]);e.target.value="";if(files.length)onFiles(files)}}/></label>
}
export function MediaLibrary({items=[],onChange}){
  const [busy,setBusy]=useState(false),[notice,setNotice]=useState("")
  const [expanded,setExpanded]=useState({})
  const update=(index,patch)=>onChange(items.map((item,i)=>i===index?{...item,...patch}:item))
  async function upload(files){
    if(busy)return
    setBusy(true);setNotice("")
    const added=[],errors=[]
    for(const file of files.slice(0,Math.max(0,SCENE_LIMIT-items.length))){
      try{added.push({id:id(),name:fileName(file),type:"image/jpeg",data:await compressImage(file),scene:"",hint:""})}
      catch(error){errors.push(file.name+": "+error.message)}
    }
    if(added.length){onChange([...items,...added]);setExpanded(current=>({...current,...Object.fromEntries(added.map(x=>[x.id,true]))}))}
    setNotice([added.length?added.length+" image(s) uploaded.":null,files.length>SCENE_LIMIT-items.length?"The library limit is "+SCENE_LIMIT+" images.":null,...errors].filter(Boolean).join(" "))
    setBusy(false)
  }
  return <section className="df-extra-section">
    <div className="df-extra-heading"><div><h3>Scene images</h3><p>Upload an image, describe when it should appear, and add a hint for players.</p></div><span className="df-file-count">{items.length}/{SCENE_LIMIT}</span></div>
    <div className="df-extra-actions"><UploadButton label="Upload single" busy={busy} onFiles={upload}/><UploadButton label="Upload bundle" busy={busy} multiple onFiles={upload}/></div>
    <small className="studio-muted">Up to 5 MB per source image. Images are compressed locally; browser storage limits still apply.</small>
    {notice&&<p className="studio-note" role="status">{notice}</p>}
    {!items.length&&<div className="df-extra-empty"><ForgeIcon name="media"/><strong>No scene images yet</strong><p>Example: upload Johnny's portrait and write “Johnny speaks directly to the player.”</p></div>}
    <div className="df-asset-list">{items.map((item,index)=>{const key=sceneId(item,index),open=!!expanded[key];return <article className="df-asset-file" key={key}>
      <div className="df-asset-head">{isSceneImage(item.data)?<img src={item.data} alt=""/>:<span className="df-asset-icon"><ForgeIcon name="media"/></span>}
        <input aria-label={"Rename scene image "+(index+1)} value={item.name||""} maxLength={150} placeholder="Image name" disabled={busy} onChange={e=>update(index,{name:e.target.value})}/>
        <button type="button" onClick={()=>setExpanded(v=>({...v,[key]:!open}))} aria-expanded={open} aria-label={open?"Collapse image details":"Expand image details"}>{open?"▲":"▼"}</button>
        <button type="button" disabled={busy} className="studio-remove" onClick={()=>onChange(items.filter((_,i)=>i!==index))}>Delete</button>
      </div>
      {open&&<div className="df-asset-details">
        <TextField label="Scene" area value={item.scene??item.trigger??""} onChange={v=>update(index,{scene:v,trigger:v})} placeholder="When Johnny speaks to the player, show this portrait."/>
        <TextField label="Image unlock hint" area maxLength={500} value={item.hint} onChange={v=>update(index,{hint:v})} placeholder="Meet Johnny and talk with him."/>
        <small className="studio-muted">The AI matches the scene to the actual narration. Players see the hint before unlocking the image.</small>
      </div>}
    </article>})}</div>
  </section>
}
export function SlashCommandEditor({entries=[],onChange,allowImports=true}){
  const [source,setSource]=useState(""),[notice,setNotice]=useState("")
  const items=entries.map(item=>item.command!==undefined?item:normalizeSlash(item))
  const patch=(index,value)=>onChange(items.map((item,i)=>i===index?{...item,...value}:item))
  function importCommand(entry){
    const item=normalizeSlash(entry)
    if(items.some(x=>x.command&&x.command===item.command)){setNotice(item.command+" is already added.");return}
    onChange([...items,{...item,id:id()}]);setNotice("Added "+item.command)
  }
  const choices=source==="hub"?COMMAND_HUB:source==="mine"?readMyCommands():[]
  return <section className="df-extra-section">
    <div className="df-extra-heading"><div><h3>Add slash command</h3><p>Create a command or reuse one from your collection.</p></div></div>
    <div className="df-extra-actions">
      <button type="button" onClick={()=>{onChange([...items,{id:id(),name:"",command:"/",details:""}]);setSource("")}}>＋ New</button>
      {allowImports&&<><button type="button" aria-pressed={source==="hub"} onClick={()=>setSource(s=>s==="hub"?"":"hub")}>Import from hub</button><button type="button" aria-pressed={source==="mine"} onClick={()=>setSource(s=>s==="mine"?"":"mine")}>Import my slash commands</button></>}
    </div>
    {source&&<div className="df-command-import"><h4>{source==="hub"?"Dreamforge command hub":"My slash commands"}</h4><p>{source==="hub"?"Built-in templates; community sharing will come with online accounts.":"Saved reusable commands on this device."}</p>{choices.map(entry=><div key={entry.id||entry.command}><span><strong>{entry.command}</strong><small>{entry.details}</small></span><button type="button" disabled={items.some(x=>x.command===entry.command)} onClick={()=>importCommand(entry)}>Import</button></div>)}{!choices.length&&<p>No saved commands. Create one in Settings → Slash commands.</p>}</div>}
    {notice&&<p role="status" className="studio-note">{notice}</p>}
    {!items.length&&<div className="df-extra-empty"><ForgeIcon name="commands"/><strong>No slash commands</strong><p>Example: /stats opens a player's character stats.</p></div>}
    {items.map((item,index)=><article className="studio-entry df-command-entry" key={item.id||index}><div className="studio-heading"><strong>{item.command||"New command"}</strong><button type="button" className="studio-remove" onClick={()=>onChange(items.filter((_,i)=>i!==index))}>Delete</button></div><div className="studio-fields">
      <TextField label="Name" placeholder="Character stats" value={item.name} maxLength={80} onChange={v=>patch(index,{name:v})}/>
      <TextField label="Slash command" placeholder="/stats" value={item.command} maxLength={33} onChange={v=>patch(index,{command:v,panel:undefined})}/>
      <TextField label="Slash command details" area value={item.details} placeholder="Show all of the player's current stats." onChange={v=>patch(index,{details:v,panel:undefined})}/>
    </div>{item.panel&&<small className="studio-muted">Opens the {item.panel} panel instantly, without spending stars. Editing its trigger or behavior makes it a custom AI command.</small>}</article>)}
  </section>
}
export function MySlashCommands(){
  const [items,setItems]=useState(readMyCommands),[notice,setNotice]=useState("")
  return <section className="df-settings-panel df-command-settings"><h2><ForgeIcon name="commands"/> Slash commands</h2><p>Build reusable slash commands and import them into any world.</p><SlashCommandEditor entries={items} onChange={setItems}/><div className="df-extra-actions"><button type="button" className="studio-primary" onClick={()=>{try{setItems(saveMyCommands(items));setNotice("Your slash commands are saved.")}catch(e){setNotice(e.message)}}}>Save my slash commands</button></div>{notice&&<p role="status" className="studio-note">{notice}</p>}</section>
}
export function EndingEditor({entries=[],assets=[],onEntries,onAssets}){
  const [busy,setBusy]=useState(false),[notice,setNotice]=useState("")
  function update(index,patch){onEntries(entries.map((x,i)=>i===index?{...x,...patch}:x))}
  async function upload(ending,files){
    setBusy(true);setNotice("")
    try{const data=await compressImage(files[0]);onAssets([...assets.filter(x=>String(x.id)!==String(ending.id)),{id:ending.id,data,name:fileName(files[0])}])}catch(e){setNotice(e.message)}
    finally{setBusy(false)}
  }
  return <section className="df-extra-section"><div className="df-extra-heading"><div><h3>Endings</h3><p>Define how the story concludes, and the artwork unlocked when an ending is reached.</p></div><button type="button" disabled={busy} onClick={()=>onEntries([...entries,{id:id(),name:"",condition:"",scene:"",hint:""}])}>＋ Add ending</button></div>
    {notice&&<p role="alert" className="studio-note">{notice}</p>}
    {!entries.length&&<div className="df-extra-empty"><ForgeIcon name="endings"/><strong>No endings configured</strong><p>Leave this empty for an open-ended world.</p></div>}
    {entries.map((entry,index)=>{const key=endingId(entry,index),ending={...entry,id:key},asset=assets.find(x=>String(x.id)===key);return <article className="studio-entry df-ending-card" key={key}><div className="studio-heading"><strong>{ending.name||"New ending"}</strong><button type="button" className="studio-remove" disabled={busy} onClick={()=>{onEntries(entries.filter((_,i)=>i!==index));onAssets(assets.filter(x=>String(x.id)!==key))}}>Delete</button></div>
      <TextField label="Ending name" value={ending.name} maxLength={150} onChange={v=>update(index,{name:v})} placeholder="The final victory"/>
      <TextField label="Unlock condition" area value={ending.condition} onChange={v=>update(index,{condition:v})} placeholder="The final boss is defeated and the kingdom is saved."/>
      <div className="df-ending-upload">{asset&&isSceneImage(asset.data)?<img src={asset.data} alt="Ending artwork"/>:<div className="df-extra-empty"><ForgeIcon name="endings"/><span>Ending image</span></div>}<div><UploadButton label={asset?"Replace ending image":"Upload ending image"} busy={busy} onFiles={files=>upload(ending,files)}/>{asset&&<button type="button" className="studio-remove" disabled={busy} onClick={()=>onAssets(assets.filter(x=>String(x.id)!==key))}>Remove image</button>}</div></div>
      <TextField label="Ending scene" area value={ending.scene} onChange={v=>update(index,{scene:v})} placeholder="Describe what happens when this ending takes place."/>
      <TextField label="Ending hint" area value={ending.hint} maxLength={500} onChange={v=>update(index,{hint:v})} placeholder="A final battle decides the fate of the kingdom."/>
    </article>})}
  </section>
}
export function MatureContentSettings(){
  return <section className="df-settings-panel df-mature-settings"><h2><ForgeIcon name="lock"/> 18+ content</h2><label className="studio-toggle is-locked"><span className="studio-system-icon"><ForgeIcon name="lock"/></span><span className="studio-system-copy"><strong>Allow mature-rated worlds</strong><small>Only available to verified adult accounts.</small></span><span className="studio-switch-area"><small>Locked</small><input role="switch" type="checkbox" checked={false} disabled aria-label="Allow mature-rated worlds"/></span></label><p className="studio-muted">{ADULT_LOCK_MESSAGE} Mature ratings do not bypass AI provider safeguards.</p></section>
}
