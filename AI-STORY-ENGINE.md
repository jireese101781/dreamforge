# Dreamforge story engine (local development)

From the Dreamforge folder, run `npm install` if needed. Copy `.env.example` to `.env` in the project root and enter your own API key after `OPENAI_API_KEY=`. Keep this file private. The model defaults to `gpt-4.1-mini`; change `OPENAI_MODEL` to a supported structured-output model if desired. Do not put the key in React or prefix it with VITE_.

Start two terminals:

- `npm run ai` (local server on port 3001)
- `npm run dev` (Vite frontend, with local API proxy)

Open the Vite URL, play a library story, and select AI narrator. No key is needed to use the explicitly labeled offline test mode. Real AI requests use API credits; in-game coins are still a local demo balance. Failed/invalid turns do not spend app coins or overwrite progress, but an API request may still incur provider charges.

The story engine sends the text of the world, selected character, recent chat, state, and rolling memory to OpenAI. It does not send avatars or cover/media images. Progress, memory and the locked character assignment are stored on the device. Existing saved adventures continue using their existing transcript and character.

AI proposes structured actions; the server commits only supported changes to enabled systems. Health is capped by creator damage/recovery values; mana and custom stats are bounded; item additions may be narratively discovered, removal requires possession; relationships are bounded; XP uses 100 XP per level; quests and endings must be defined; location can be narratively established. Simulation tracks elapsed minutes. Creator prose rules (NPC behavior, custom effects, quest conditions, commands, etc.) guide the narrator; they are not a deterministic scripting language. Permadeath and explicit endings block subsequent turns. Respawn, full crafting recipes, custom calendars, always-running autonomous NPCs, online multiplayer, image/video generation and production authentication/persistence remain future work. Local saves are editable and must not be used as trusted multiplayer state.

Checks: `npm test` for mocked server/reducer tests; `npm run build` for the production frontend.

See [Advanced world systems](ADVANCED-WORLD-SYSTEMS.md) for the new modules and limits.

## Narration fidelity

The AI referee now returns ordered rulings for each meaningful part of the submitted message (including speech, failed attempts and dependent actions). The narrator depicts the submitted actions and their immediate observable consequences in scene, with appropriate cinematic detail for important techniques, while respecting resource limits, character knowledge, player agency and creator canon. Failed or unavailable powers are narrated as attempts, not granted effects. Speech is responded to rather than silently skipped. The narrator also supplies an internal beat-to-block coverage map; the server validates its references and rejects incomplete maps before committing a turn. This is a structural check, not a guarantee that AI prose is semantically perfect.

This uses the same two AI requests per turn, with a larger referee output allowance for complex messages. No separate AI service or model configuration changes are required. Longer detailed responses and rulings can use more API tokens.

### Longer narration by default

Narration normally targets 1,000–1,500 visible words, or 1,500–2,200 for substantial dramatic scenes when appropriate. Smaller meaningful turns generally target 500–900 words. These are creative word targets, but every successful AI-narrated turn now has a hard 2,000-visible-character floor (excluding speaker labels, markup, discarded dialogue and excess whitespace). If the first response is short, one additional AI request expands the same narration without changing its original memory or mechanical events. If it is still short, the server rejects the turn without saving or spending an app coin. The optional extra request can incur API charges and latency; offline test responses and suggestions are not subject to this floor. Player agency and creator canon still take precedence over padding. Maximum rendered narration is 24,000 characters, with matching message editor capacity. Recent context keeps the latest two messages intact within that limit and preserves both ends of longer older messages. The narrator has a larger output allowance (8,500 tokens including structured metadata) and a turn deadline that allows one optional expansion request; longer responses use more API tokens, take longer to generate, and take up more local save space. Existing saves are not rewritten.
