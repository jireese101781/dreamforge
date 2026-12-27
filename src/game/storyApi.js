import { STORY_API_PROTOCOL, getNarrationTier } from "./storyLimits.js"

const RESTART_MESSAGE="Outdated AI server detected. Stop both running terminals with Ctrl+C, then start npm run ai and npm run dev in the same updated Dreamforge folder."

// A free local health check prevents requests reaching an outdated paid narrator.
export async function checkStoryServer({tier="basic",signal,fetchImpl=fetch}={}) {
  const expected=getNarrationTier(tier)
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
  const offered=Array.isArray(data?.narrationTiers)?data.narrationTiers.find(item=>item?.id===expected.id):null
  if(data?.success!==true||data.protocol!==STORY_API_PROTOCOL||!offered||offered.coins!==expected.coins||offered.min!==expected.min||offered.max!==expected.max)throw new Error(RESTART_MESSAGE)
  if(!data.configured)throw new Error("AI server is running, but no API key is configured. Check the .env file in this Dreamforge folder and restart npm run ai.")
  return data
}
