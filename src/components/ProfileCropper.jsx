import {useEffect,useRef,useState} from "react"
import {createPortal} from "react-dom"
import {cropRect,PROFILE_CROP} from "../profileData.js"
import {readTheme} from "../theme.js"
export default function ProfileCropper({kind,file,onSave,onClose}){
  const [url,setUrl]=useState(""),[size,setSize]=useState(null),[zoom,setZoom]=useState(1),[x,setX]=useState(.5),[y,setY]=useState(.5),[error,setError]=useState("")
  const image=useRef(null),drag=useRef(null),cancel=useRef(null)
  const [w,h]=PROFILE_CROP[kind],rect=size?cropRect(size[0],size[1],w,h,zoom,x,y):null
  useEffect(()=>{const src=URL.createObjectURL(file);setUrl(src);return()=>URL.revokeObjectURL(src)},[file])
  useEffect(()=>{const previous=document.activeElement;const overflow=document.body.style.overflow;document.body.style.overflow="hidden";cancel.current?.focus();return()=>{document.body.style.overflow=overflow;previous?.focus?.()}},[])
  function save(){try{if(!rect||!image.current)return;const canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;canvas.getContext("2d").drawImage(image.current,rect.x,rect.y,rect.width,rect.height,0,0,w,h);if(onSave(canvas.toDataURL("image/jpeg",.9))===false)setError("Browser storage is full. Close the editor or free space and try again.")}catch{setError("Could not crop this image. Please choose another.")}}
  function move(e){if(!drag.current||!rect)return;const d=drag.current,b=e.currentTarget.getBoundingClientRect();const clamp=n=>Math.max(0,Math.min(1,n));if(size[0]>rect.width+.01)setX(clamp(d.x-(e.clientX-d.cx)*rect.width/b.width/(size[0]-rect.width)));if(size[1]>rect.height+.01)setY(clamp(d.y-(e.clientY-d.cy)*rect.height/b.height/(size[1]-rect.height)))}
  return createPortal(<div className="df-crop-overlay" onClick={onClose}><section className="df-crop-dialog" role="dialog" aria-modal="true" aria-label={"Adjust "+kind} onClick={e=>e.stopPropagation()} onKeyDown={e=>{if(e.key==="Escape"){e.stopPropagation();onClose()}if(e.key==="Tab"){const items=[...e.currentTarget.querySelectorAll("button:not([disabled]),input:not([disabled])")];if(e.shiftKey&&document.activeElement===items[0]){e.preventDefault();items.at(-1)?.focus()}else if(!e.shiftKey&&document.activeElement===items.at(-1)){e.preventDefault();items[0]?.focus()}}}}>
    <h2>Adjust {kind==="avatar"?"profile picture":"banner"}</h2><p>Drag the image or use the controls to frame it.</p>
    <div className={"df-crop-frame "+kind} data-icon={kind==="avatar"?readTheme().profileIcon:undefined} style={{aspectRatio:w+"/"+h}} onPointerDown={e=>{if(!rect)return;drag.current={x,y,cx:e.clientX,cy:e.clientY};e.currentTarget.setPointerCapture(e.pointerId)}} onPointerMove={move} onPointerUp={()=>drag.current=null} onPointerCancel={()=>drag.current=null}>
      {url&&<img ref={image} src={url} alt="Crop preview" draggable={false} onLoad={e=>setSize([e.currentTarget.naturalWidth,e.currentTarget.naturalHeight])} onError={()=>setError("This image could not be opened.")} style={rect?{width:size[0]/rect.width*100+"%",height:size[1]/rect.height*100+"%",left:-rect.x/rect.width*100+"%",top:-rect.y/rect.height*100+"%"}:{visibility:"hidden"}}/>}
    </div>
    <div className="df-crop-controls"><label>Zoom <output>{zoom.toFixed(1)}×</output><input type="range" min="1" max="3" step=".05" value={zoom} onChange={e=>setZoom(+e.target.value)}/></label><label>Horizontal position<input type="range" min="0" max="1" step=".01" value={x} onChange={e=>setX(+e.target.value)} disabled={!rect||size[0]-rect.width<.01}/></label><label>Vertical position<input type="range" min="0" max="1" step=".01" value={y} onChange={e=>setY(+e.target.value)} disabled={!rect||size[1]-rect.height<.01}/></label></div>
    {error&&<p role="alert">{error}</p>}<div className="df-crop-actions"><button ref={cancel} onClick={onClose}>Cancel</button><button onClick={()=>{setZoom(1);setX(.5);setY(.5)}}>Reset</button><button disabled={!rect} onClick={save}>Save picture</button></div>
  </section></div>,document.body)
}
