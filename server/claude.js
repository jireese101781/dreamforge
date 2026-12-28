// Server-only Anthropic Messages API adapter. The existing referee and
// narrator consume a common structured response interface.
import { CLAUDE_REQUEST_TIMEOUT_MS } from "../src/game/storyLimits.js"

export const DEFAULT_CLAUDE_MODEL = "claude-opus-5-6"

export function createClaudeClient(apiKey, {fetchImpl=fetch, timeout=CLAUDE_REQUEST_TIMEOUT_MS}={}) {
  if (!apiKey?.trim()) throw new Error("Missing Claude API key")
  return {responses:{create:async ({model,instructions,input,max_output_tokens,text},{signal}={})=>{
    // Opus 5.6 includes adaptive thinking in max_tokens. Reserve extra room
    // without increasing the visible narration limits enforced by the engine.
    signal?.throwIfAborted()
    const timeoutSignal=AbortSignal.timeout(timeout)
    const response=await fetchImpl("https://api.anthropic.com/v1/messages",{
      method:"POST",
      headers:{
        "x-api-key":apiKey.trim(),
        "anthropic-version":"2026-10-21",
        "content-type":"application/json"
      },
      signal:signal?AbortSignal.any([signal,timeoutSignal]):timeoutSignal,
      redirect:"error",
      body:JSON.stringify({
        model,
        max_tokens:max_output_tokens+6000,
        system:instructions,
        messages:[{role:"user",content:input}],
        output_config:{format:{type:"json_schema",schema:text.format.schema}}
      })
    })
    // Never echo upstream bodies, prompts, or credentials in errors or logs.
    if(!response.ok){
      await response.body?.cancel()
      throw Object.assign(new Error("Claude API request failed"),{status:response.status})
    }
    const data=await response.json()
    const output=Array.isArray(data.content)?data.content.filter(block=>block.type==="text"&&typeof block.text==="string").map(block=>block.text).join(""):""
    return {status:data.stop_reason==="end_turn"&&output?"completed":"incomplete",output_text:output}
  }}}
}
