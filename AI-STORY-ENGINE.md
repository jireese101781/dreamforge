# Dreamforge story engine (local development)

From the Dreamforge folder, run `npm install` if needed. Copy `.env.example` to `.env` in the project root and enter your own API key after `OPENAI_API_KEY=`. Keep this file private. The model defaults to `gpt-4.1-mini`; change `OPENAI_MODEL` to a supported structured-output model if desired. Do not put the key in React or prefix it with VITE_.

Start two terminals:

- `npm run ai` (local server on port 3001)
- `npm run dev` (Vite frontend, with local API proxy)

Open the Vite URL, play a library story, and choose Basic, Combat or Pro Realism in the top-right chat header. Basic uses OpenAI; Combat and Pro Realism use Claude. Real AI requests use API credits; in-game stars are still a local demo balance. Basic charges 1 star, Combat charges 3 stars and Pro Realism charges 5 in-game stars only after a successful saved turn. Failed/invalid turns do not spend app stars or overwrite progress, but an API request may still incur provider charges.

The story engine sends the text of the world, selected character, recent chat, state, and rolling memory to the selected provider (OpenAI or Anthropic). It does not send avatars or cover/media images. Progress, memory and the locked character assignment are stored on the device. Existing saved adventures continue using their existing transcript and character.

AI proposes structured actions; the server commits only supported changes to enabled systems. Health is capped by creator damage/recovery values; mana and custom stats are bounded; item additions may be narratively discovered, removal requires possession; relationships are bounded; XP uses a configurable base threshold (100 by default) plus optional growth per level; quests and endings must be defined; location can be narratively established. Simulation tracks elapsed minutes. Creator prose rules (NPC behavior, custom effects, quest conditions, commands, etc.) guide the narrator; they are not a deterministic scripting language. Permadeath and explicit endings block subsequent turns. Respawn, full crafting recipes, custom calendars, always-running autonomous NPCs, online multiplayer, image/video generation and production authentication/persistence remain future work. Local saves are editable and must not be used as trusted multiplayer state.

Checks: `npm test` for mocked server/reducer tests; `npm run build` for the production frontend.

See [Advanced world systems](ADVANCED-WORLD-SYSTEMS.md) for the new modules and limits.

## Narration fidelity

The AI referee now returns ordered rulings for each meaningful part of the submitted message (including speech, failed attempts and dependent actions). The narrator depicts the submitted actions and their immediate observable consequences in scene, with appropriate cinematic detail for important techniques, while respecting resource limits, character knowledge, player agency and creator canon. Failed or unavailable powers are narrated as attempts, not granted effects. Speech is responded to rather than silently skipped. The narrator also supplies an internal beat-to-block coverage map; the server validates its references and rejects incomplete maps before committing a turn. This is a structural check, not a guarantee that AI prose is semantically perfect.

This uses the same two AI requests per turn, with a larger referee output allowance for complex messages. The selected provider handles both requests; no other provider is silently called. Longer detailed responses and rulings can use more API tokens.

### Narration modes

The top-right chat header has a single mode dropdown. **Basic** (OpenAI) costs 1 star, with a 1,500 rendered-character cap. **Combat** (Claude) costs 3 stars, with a 6,000-character cap and detailed, proportionate technique, outcome and counterplay. **Pro Realism** (Claude) costs 10 stars, with a 10,000-character cap and emphasis on lifelike dialogue, characterization, subtext and important scenes. All modes now adapt to the actual interaction, without any forced minimum beyond nonempty narration. The existing referee classifies the adjudicated outcome as brief, standard or extended, rather than guessing from the length of the player's input. Brief, uncomplicated exchanges have a 650-character rendered cap across modes; multi-beat actions (more than two beats) cannot be forced into that cap. Significant scenes can still use the full mode limit. The narrator defaults to consistent second-person narration unless the creator explicitly specifies another perspective. Unnecessary stage directions, repeated physical descriptions and overlong dialogue are discouraged. No mandatory alternation of action and dialogue. A single optional correction condenses an overlong draft without changing its events or memory; valid short replies are never expanded. If it still fails validation, nothing is saved or deducted. The mode fixes provider, price and maximum length on the server; it never changes gameplay odds, activates disabled systems or grants extra powers. Continue and suggestions retain the selected mode. The client checks the server protocol, provider, mode, limits and cost before saving. Costs are local demo stars, not server-enforced payments.

The existing 24,000-character save/editor limit remains for historical messages. Recent history preserves the latest scenes and both ends of longer older passages. The larger output allowances and optional correction request may increase API costs, latency, and local save space. Existing saves are not rewritten.

### Troubleshooting a server version mismatch

The app checks the free local `/api/health` endpoint before sending a narration or suggestions request. A current server advertises `protocol: "story-pacing-v9"` and the configured modes and providers. If the check reports an outdated server, stop both terminals with Ctrl+C, run `git pull origin main` from the folder you actually use, then run `npm run ai` and `npm run dev` in separate terminals in that same folder. The AI terminal should print `story-pacing-v9 — OpenAI configured | Claude configured (claude-opus-5-6)`. If port 3001 is already in use, stop the older server before starting the new one. The health check does not call either provider or deduct stars.

## Claude setup (optional)

Run `npm run setup:claude` from the project root. This creates a private .env file if needed, or adds only missing Claude settings to an existing .env or server/.env, leaving OpenAI settings unchanged. Open the file the command identifies and paste your Anthropic developer API key after `ANTHROPIC_API_KEY=`. Save it and restart `npm run ai` (and `npm run dev` if updating from an older version). Do not paste keys into GitHub, React, or chat.

Claude defaults to Claude Opus 5.6 (`claude-opus-5-6`), configured with `ANTHROPIC_MODEL`. The backend calls the Anthropic Messages API with JSON-schema structured outputs; no new package is needed. Claude uses the same referee, narrator, length correction, suggestions, memory and validated gameplay state as OpenAI. Select any mode mid-adventure; no new save or character selection is required. Switching providers sends the current text context to that provider. Failed calls do not silently fall back to another provider, and only a validated saved turn deducts in-game stars. Anthropic billing is separate from OpenAI and actual API expenses may differ, especially for long replies and suggestions.

The startup and health check report whether the key is present, not whether billing or model access is working. A real request is required to verify access.

### Persistent memory and story notes

The entire transcript stays in the existing per-adventure progress record. Every generation and suggestion receives the latest cumulative summary, recent context, relevant exact passages (including omitted middles of long messages), selected historical summary checkpoints, and the player's saved notes (up to 6,000 characters, verbatim). Checkpoints are bounded at 16, with approximately 10 messages between them; older transcript text remains searchable. Core continuity is always on, independent of the optional in-world journal mechanics. No extra AI calls are required. The notes panel is free to edit and notes are scoped to the unique adventure ID, not the original story or character alone. Rewinding a message drops later checkpoints, restores a valid earlier summary, and keeps notes for the player to review. Start new world begins a fresh memory. Notes and fictional context are sent to the selected AI provider during generation; do not include personal secrets or credentials. Models can still forget or misinterpret details; context is bounded and this is not perfect recall.

## Scene images and slash commands
The client sends descriptions and IDs, never uploaded image bytes. Narration proposes a validated scene_image event when the actual current scene matches a trigger (up to three per turn); matching assets and hints render from local data, with unlocks derived from saved transcript IDs. Ending artwork follows the validated ending state. Local hub panel commands open panels without using stars; custom defined slash commands use standard AI turn rules. The Everyone audience is the default. Rated 18+ stories are blocked from AI play in this local beta until trusted adult-account verification and consent exist; ratings do not override provider safeguards. No online sharing or age verification is implemented.

## Beta: persistent story continuity

- Every accepted narration can add up to eight evidence-backed continuity changes. NPC identity, knowledge, goals, relationships, locations, injuries, chronology, established abilities, promises and consequences are stored with their original message. Revising or deleting a turn removes that turn's later records; unresolved records are not silently discarded when the rolling summary changes.
- Both providers receive the latest summary, complete pinned notes, exact relevant excerpts from the full historical transcript, and up to 36 relevant continuity records. Attempts and outcomes are distinguished. The same referee and narrator calls enforce current mechanics, separate NPC knowledge, and preserve player agency. No additional model calls or star prices were added; additional context can increase provider token usage.
- Full adventure saves are now stored in IndexedDB when available, with a small localStorage history index. Existing saves migrate only after a successful save transaction; characters, creator drafts, themes and original stories are unchanged. The reader initially mounts the latest 60 messages, with a Load earlier messages button. All messages remain available to recall. IndexedDB is device/browser-local, not a cloud backup, and browser quotas still apply.
- AI continuity is best-effort: relevance retrieval and evidence checks improve reliability, but cannot guarantee perfect recall, factual interpretation or semantic player-agency compliance. Legacy adventures retain their original transcript and summary; structured records accumulate from new turns.
