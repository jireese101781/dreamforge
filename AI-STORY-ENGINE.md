# Dreamforge story engine (local development)

From the Dreamforge folder, run `npm install` if needed. Copy `.env.example` to `.env` in the project root and enter your own API key after `OPENAI_API_KEY=`. Keep this file private. The model defaults to `gpt-4.1-mini`; change `OPENAI_MODEL` to a supported structured-output model if desired. Do not put the key in React or prefix it with VITE_.

Start two terminals:

- `npm run ai` (local server on port 3001)
- `npm run dev` (Vite frontend, with local API proxy)

Open the Vite URL, play a library story, and choose OpenAI narrator or Claude narrator in the Story engine menu. No key is needed to use the explicitly labeled offline test mode. Real AI requests use API credits; in-game coins are still a local demo balance. Narration tiers charge 1, 5, or 10 in-game coins only after a successful saved turn. Failed/invalid turns do not spend app coins or overwrite progress, but an API request may still incur provider charges.

The story engine sends the text of the world, selected character, recent chat, state, and rolling memory to the selected provider (OpenAI or Anthropic). It does not send avatars or cover/media images. Progress, memory and the locked character assignment are stored on the device. Existing saved adventures continue using their existing transcript and character.

AI proposes structured actions; the server commits only supported changes to enabled systems. Health is capped by creator damage/recovery values; mana and custom stats are bounded; item additions may be narratively discovered, removal requires possession; relationships are bounded; XP uses 100 XP per level; quests and endings must be defined; location can be narratively established. Simulation tracks elapsed minutes. Creator prose rules (NPC behavior, custom effects, quest conditions, commands, etc.) guide the narrator; they are not a deterministic scripting language. Permadeath and explicit endings block subsequent turns. Respawn, full crafting recipes, custom calendars, always-running autonomous NPCs, online multiplayer, image/video generation and production authentication/persistence remain future work. Local saves are editable and must not be used as trusted multiplayer state.

Checks: `npm test` for mocked server/reducer tests; `npm run build` for the production frontend.

See [Advanced world systems](ADVANCED-WORLD-SYSTEMS.md) for the new modules and limits.

## Narration fidelity

The AI referee now returns ordered rulings for each meaningful part of the submitted message (including speech, failed attempts and dependent actions). The narrator depicts the submitted actions and their immediate observable consequences in scene, with appropriate cinematic detail for important techniques, while respecting resource limits, character knowledge, player agency and creator canon. Failed or unavailable powers are narrated as attempts, not granted effects. Speech is responded to rather than silently skipped. The narrator also supplies an internal beat-to-block coverage map; the server validates its references and rejects incomplete maps before committing a turn. This is a structural check, not a guarantee that AI prose is semantically perfect.

This uses the same two AI requests per turn, with a larger referee output allowance for complex messages. The selected provider handles both requests; no other provider is silently called. Longer detailed responses and rulings can use more API tokens.

### Narration tiers

Select a response length in the adventure composer. Basic is 1 coin for 2,000–10,000 characters; Extended is 5 coins for 10,000–15,000 characters; Epic is 10 coins for 15,000–20,000 characters. The minimum counts visible prose/dialogue, excluding speaker labels and outer markup; the maximum counts the rendered narration including formatting. Higher tiers change detail only, never gameplay outcomes or power. A single optional length-correction request expands or condenses a draft without changing the original events or memory. If the correction still falls outside the selected range, the turn is rejected without saving or deducting app coins. The client blocks unaffordable selections from sending (including Continue), checks the server's returned tier/cost, and deducts the fixed price after saving. Offline test mode remains 1 coin and is not range-constrained; AI suggestions retain their existing behavior. Costs are local demo coins, not server-enforced payments.

The existing 24,000-character save/editor limit remains for historical messages. Recent history preserves the latest scenes and both ends of longer older passages. The larger output allowances and optional correction request may increase API costs, latency, and local save space. Existing saves are not rewritten.

### Troubleshooting a server version mismatch

The app checks the free local `/api/health` endpoint before sending a narration or suggestions request. A current server advertises `protocol: "narration-engines-v2"` and the configured tiers and engines. If the check reports an outdated server, stop both terminals with Ctrl+C, run `git pull origin main` from the folder you actually use, then run `npm run ai` and `npm run dev` in separate terminals in that same folder. The AI terminal should print `narration-engines-v2 — OpenAI configured | Claude configured (claude-opus-5-6)`. If port 3001 is already in use, stop the older server before starting the new one. The health check does not call either provider or deduct coins.

## Claude setup (optional)

Run `npm run setup:claude` from the project root. This creates a private .env file if needed, or adds only missing Claude settings to an existing .env or server/.env, leaving OpenAI settings unchanged. Open the file the command identifies and paste your Anthropic developer API key after `ANTHROPIC_API_KEY=`. Save it and restart `npm run ai` (and `npm run dev` if updating from an older version). Do not paste keys into GitHub, React, or chat.

Claude defaults to Claude Opus 5.6 (`claude-opus-5-6`), configured with `ANTHROPIC_MODEL`. The backend calls the Anthropic Messages API with JSON-schema structured outputs; no new package is needed. Claude uses the same referee, narrator, length correction, suggestions, memory and validated gameplay state as OpenAI. Select either narrator mid-adventure; no new save or character selection is required. Switching providers sends the current text context to that provider. Failed calls do not silently fall back to another provider, and only a validated saved turn deducts in-game coins. Anthropic billing is separate from OpenAI and actual API expenses may differ, especially for long replies and suggestions.

The startup and health check report whether the key is present, not whether billing or model access is working. A real request is required to verify access.
