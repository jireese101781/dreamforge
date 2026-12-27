# Creator Studio — optional world systems

Open an existing world in Library → Edit, or create a new story. In Settings, enable the optional systems you want. Fantasy RPG and Shared RPG templates now include the advanced systems; Romance includes journal and living-world events. Older worlds retain their previously enabled features. No additional required fields were introduced.

- **Memory**: public journal (40 entries), separate remembered facts (up to 12 per NPC, up to 40 NPCs), optional older-transcript recall (6 relevant excerpts) and rolling summary. Enable Story characters to track individual NPCs. Narrator and referee receive history; recall is keyword-based, not guaranteed perfect. Private here means hidden from the normal player UI, not secret from the device owner or external AI provider.
- **Skills & ranks**: named skills, starting unlock, minimum level, mana cost, turn cooldown, classes and ranks. Skill effects and other requirements are creator prose and are adjudicated by the AI.
- **Equipment**: configure an equipment item's slot, rarity, durability and ownership in Inventory. Each named item has a shared durability value, not per-copy durability. Broken/missing items unequip.
- **Economy**: named currencies with bounds and starting balances; buy/sell use configured prices, currency and owned quantity. Shop availability is narrative context, not an autonomous marketplace.
- **Combat and status effects**: configured guard/dodge mitigation for an AI-approved defense; named timed effects tick on completed turns. Other status effects and custom battle rules are narrator-driven.
- **Living world**: configured events, weather, NPC routines and private NPC activity records. These advance during narrated turns, not while the app is closed. Standard ISO starting date/time displays an elapsed calendar; custom calendars remain narrative.
- **Quests**: track start/complete status, configure branching and rewards; conditions and branches are AI-adjudicated.
- **Test lab**: try one or several event proposals against the current draft. No API usage, real game coins or adventure writes. Reset to the draft's starting state.
- **Media**: saved style/voice/ambience/video preferences only. No multimedia generator, audio playback or automatic media trigger added.

The adventure toolbar displays the new purple icons only for enabled modules. Panels show persisted state. Skill, equip and purchase buttons compose an attempted action but do not send it automatically. The narrator decides feasibility and the validated reducer commits the outcome. Existing save keys and character assignments remain unchanged; old saves gain defaults lazily. No online accounts, cloud saves, publishing service or multiplayer infrastructure was introduced. Local storage is not an authoritative multiplayer database; snapshots and transcript history are limited by browser storage.

Run `npm test` for reducer and mocked server tests and `npm run build` for the frontend. Full AI behavior needs testing with the owner's API key. The app makes two model calls for an AI turn (referee then narration).
