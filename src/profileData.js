export function readProfile(storage=globalThis.localStorage){
  const fallback={name:"Dreamforge Player",avatar:"",banner:"",bio:""}
  try{const value=JSON.parse(storage?.getItem("dreamforge_profile")||"null");return {...fallback,...(value&&typeof value==="object"?value:{})}}catch{return fallback}
}
export const PROFILE_CROP={avatar:[512,512],banner:[1440,320]}
export function cropRect(width,height,targetWidth,targetHeight,zoom=1,x=.5,y=.5){
  if(![width,height,targetWidth,targetHeight].every(n=>Number.isFinite(n)&&n>0))throw Error("Invalid image dimensions")
  const scale=Math.max(targetWidth/width,targetHeight/height)*Math.max(1,Math.min(3,zoom))
  const w=targetWidth/scale,h=targetHeight/scale
  return {x:Math.max(0,width-w)*Math.max(0,Math.min(1,x)),y:Math.max(0,height-h)*Math.max(0,Math.min(1,y)),width:w,height:h}
}
