import { STORY_API_PROTOCOL, getStoryMode } from "./storyLimits.js"

const RESTART_MESSAGE="Outdated AI server detected. Stop both running terminals with Ctrl+C, then start npm run ai and npm run dev in the same updated Dreamforge folder."

// A free local health check prevents requests reaching an outdated paid narrator.
export async function checkStoryServer({mode="basic",signal,fetchImpl=fetch}={}) {
  const selected=getStoryMode(mode)
  const controller=new AbortController()
  const abort=()=>controller.abort()
  if(signal?.aborted)abort()
  signal?.addEventListener("abort",abort,{once:true})
  const timeout=setTimeout(abort,5000)
  let data
  try {
    const response=await fetchImpl("/api/health",{cache:"no-store",signal:controller.signal})
    if(!response.ok)throw new Error("Health check failed")
    data=await response.json()
  }catch(error){
    if(signal?.aborted)throw error
    throw new Error("Cannot reach the AI server on port 3001. Start npm run ai from the same Dreamforge folder as npm run dev, and check its terminal for errors.",{cause:error})
  }finally{
    clearTimeout(timeout)
    signal?.removeEventListener("abort",abort)
  }
  const offered=Array.isArray(data?.modes)?data.modes.find(item=>item?.id===selected.id):null
  if(data?.success!==true||data.protocol!==STORY_API_PROTOCOL||!offered||offered.engine!==selected.engine||offered.coins!==selected.coins||offered.min!==selected.min||offered.max!==selected.max||typeof offered.configured!=="boolean")throw new Error(RESTART_MESSAGE)
  if(!offered.configured)throw new Error(selected.label+" ("+selected.providerLabel+") is not configured. Add "+selected.key+" to your private .env file and restart npm run ai.")
  return data
}
