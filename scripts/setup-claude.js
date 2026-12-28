import { existsSync, readFileSync, appendFileSync, writeFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { resolve, dirname, relative } from "node:path"
import process from "node:process"
import dotenv from "dotenv"
import { DEFAULT_CLAUDE_MODEL } from "../server/claude.js"

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..")
const paths=[resolve(root,".env"),resolve(root,"server/.env")]
const files=paths.filter(existsSync)
const entries=files.map(path=>({path,values:dotenv.parse(readFileSync(path))}))
// The server loads root .env before server/.env. Reuse whichever holds
// the effective key, or the existing root file. Never overwrite other keys.
const target=entries.find(entry=>Object.hasOwn(entry.values,"ANTHROPIC_API_KEY"))?.path||files[0]||paths[0]
const original=existsSync(target)?readFileSync(target,"utf8"):""
const values=dotenv.parse(original)
const lines=[]
if(!Object.hasOwn(values,"ANTHROPIC_API_KEY"))lines.push("ANTHROPIC_API_KEY=")
if(!entries.some(entry=>Object.hasOwn(entry.values,"ANTHROPIC_MODEL")))lines.push("ANTHROPIC_MODEL="+DEFAULT_CLAUDE_MODEL)
if(lines.length){
  const addition=(original&&!original.endsWith("\n")?"\n":"")+lines.join("\n")+"\n"
  if(existsSync(target))appendFileSync(target,addition)
  else writeFileSync(target,addition,{flag:"wx",mode:0o600})
}
console.log("Claude setup ready. Open "+relative(root,target)+" and paste your Claude key after ANTHROPIC_API_KEY=.")
console.log("Keep this file private. Your OpenAI settings have not been changed. Restart npm run ai after saving.")
if(process.env.ANTHROPIC_API_KEY)console.log("An ANTHROPIC_API_KEY is already present in the shell environment; it takes priority over the file.")
