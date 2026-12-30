# Dustline Ops — Worldbuilding, Dialogue & Retention Blueprint

> **Purpose:** Implementation-ready master guide wrapping **smart, cliffhanger-driven 1979 storytelling** around the locked Dustline Ops gameplay loop — **zero cutscenes, zero lore dumps, <5s jump-in, Chromebook/mobile-safe.**  
> **Companion Reference:** [`docs/STORY_AND_SKINS_BIBLE.md`](STORY_AND_SKINS_BIBLE.md) (authoritative constants, rig specs, and 10-skin swatches).

---

## 0. Hard Constraints & Tone Guardrails

| Rule | Locked Standard |
|---|---|
| **Theme** | 1979 cassette-futurism desert radar base (*Outpost Dustline*) |
| **Voice** | Stylized pulp with a wink — dry, deadpan, punchy (*TF2* / *Deep Rock Galactic*). **No** grimdark mil-sim prose, **no** cringe slang. |
| **Safety & Rating** | **PEGI-12 / Poki-safe** — zero gore, torture, alcohol/tobacco, or swearing. |
| **Audience** | Browser portals (Poki / CrazyGames / GD / GamePix / GameMonetize), ages **13–24**, ~50/50 gender split, **3–5 min** rounds, Chromebook/mobile heavy. |
| **Gameplay-First** | Crosshair live in **<5 seconds**. Story rides in auto-dismissing ≤12-word radio toasts, decompression moments (Perk Draft / end stamp), and environmental states. |
| **Tech Budget** | Zero heavy assets. Everything ships as JS strings, `CanvasTexture` decals, Web Audio synth tones, existing emissive toggles, or 2-line `if` checks. |

---

## 1. Audience Retention & Micro-Narrative Playbook

### Top 5 Retention Truths (13–24 Browser Portal Shooters)
1. **The 5-Second First-Frame Contract:** Portal conversion requires **60–80% click-to-play** and **<10s load** (<20 MB initial payload for mobile placement). Skip splash screens, logos, and text tutorials — put players in a readable 3D frame and teach controls via sightlines.
2. **Low-Friction Agency Over Passive Scrolling:** On CrazyGames, **Shooting games average ~12 min/session** and **8.1–10% D1 retention** (vs. 6.7% site average; **15%+** top tier). Snappy gunfeel turns one 4-minute round into three.
3. **One-Tap "One More Try" Loop:** Post-match churn happens in bloated menus. End screens need **1-click replay** straight into action, with `try/catch` `localStorage` persistence so school Chromebooks and Incognito tabs never silently wipe progress.
4. **Universal Input & Silhouette Clarity:** High-contrast cyan vs. red-amber operators against warm desert sand read instantly across trackpads, mice, and touchscreens. Warm retro-futurism outperforms generic dark/brown military palettes for the ~50/50 split.
5. **Tomorrow's Hook = Unresolved Curiosity:** Web D7 drops sharply (typically **1–3%**) without home-screen icons. D1 return comes from crisp, visible short-term targets (*"1 more win to unlock Red Sandstorm"*, *"new shift memo tomorrow"*, *"beat Wave 5 Boss"*).

### Micro-Narrative Mechanics (Zero Paused Gameplay)
| Technique | Inspiration | Dustline Ops Implementation |
|---|---|---|
| **Ambient Radio Fragments** | *Hades* / *DRG* | ≤12-word auto-dismissing HUD toasts fired while the player is already moving/shooting. |
| **Decompression Storytelling** | *Hades* / *Balatro* | Tuck flavor winks into built-in lulls: 3-card Perk Draft, Armory equip tags, and the end-of-round cassette stamp. |
| **Environmental Escalation** | *Portal* / *Ultrakill* | `dustline` → `night` → `sandstorm` reads as an unfolding 3-hour incident through sky, fog, and beacon shifts alone. |
| **Boss Taunts & Encore Hook** | *Portal* / *TF2* | Station Director reacts to HP thresholds and trophy skins, then drops an unresolved defeat line that tees up Wave 10+. |
| **Diegetic Corporate Absurdity** | *Helldivers 2* / *Lethal Company* | Reframe the 4:00 clock, daily contracts, and credits as C-4 tape reel windows, shift memos, and hazard pay. |

### Shareability Hooks ("Lightweight Yet Smart")
- **First-5-Seconds Toy:** A shootable incident counter signboard in spawn gives players an instant screenshot gag.
- **ARG-Lite Secrets:** Blinking Morse code on the East Watchtower dish beacon and a DTMF keypad code reward observant players with Discord/TikTok mystery energy at near-zero byte cost.
- **Quotable Deadpan 1-Liners:** Short, dry lines (*"It's leased."*, *"Built like a toaster from '79."*) travel further in chat than heroic slogans.
- **Reactive Flex Callouts:** Recognizing a player's unlocked skin or map turns progression trophies into shareable moments.
- **Built-in Brag Cards:** End-of-round `TAPE EJECTED — BEST WAVE X` stamps and funny gamertag kill toasts naturally invite clips/screenshots.

### Anti-Patterns to Reject
- ❌ Mandatory lore dumps, codex walls, or unskippable log tabs before hitting Play (the shipped **`TAPE CASES`** archive tab is strictly optional off the main play path).
- ❌ Unskippable intros or camera fly-throughs before crosshair control.
- ❌ Forced slang (*"no cap"*, *"rizz"*, *"skibidi"*) — dry 1979 deadpan is timeless.
- ❌ Grimdark mil-sim jargon (*"neutralize hostile asset"*).
- ❌ Multi-sentence HUD banners that take >1.5s to read mid-firefight.

---

## 2. The Story & Progression Wrapper

### The 1-Sentence Premise & Faction Hook
> **Premise:** *In 1979, Outpost Dustline's rotating radar dish started broadcasting a master cassette nobody remembers recording — and now two competing crews will do anything except unplug it.*

- **What's broadcasting:** **Reel-00 ("The Master Tape")**, a mysteriously catchy 4-minute carrier loop from the East Watchtower dish that keeps every analog gauge reading `OK`, makes headquarters refuse to decommission the base, and never says who recorded it.
- **Alpha (Cyan `#38bdf8`) — Field Audit Crew:** Here to *recover* Reel-00 intact and prove the outpost exists on paper.
- **Bravo (Red-Amber `#ff453a` / `#ef4444`) — Signal Liquidators:** Here to *erase or override* the tape before their division loses the radar budget.
- Neither side built the dish. Both keep clocking in anyway.

### Escalating Level / Atmosphere Arc (`src/map.js` & `MAP_DEFS`)
One 80×80m compound, three escalating phases of **The 1979 Dustline Incident**:

| Stage / Map ID | Label | Incident Phase | Fog / Unlock | 1-Line Drop-In Hook | Stage-End Cliffhanger |
|---|---|---|---|---|---|
| 1. `dustline` | **OUTPOST DAY** | Hour 00:00 — Golden Hour Audit | `FogExp2` `0.0068` (Free, default) | `"Dish is spinning on its own again. Clock in."` | Beacon refuses to shut off at sundown — carrier tone just flipped sides. |
| 2. `night` | **MIDNIGHT RAID** | Hour 03:17 — Blackout Intercept | Free; unlocks `midnight_signal` | `"Power's out. The tape deck isn't. Keep moving."` | Someone inside North Command pushed transmitter output into the red. |
| 3. `sandstorm` | **RED SANDSTORM** | Hour 06:42 — Carrier Redline | Wave 3 clear / 1st TDM win / `100 CR` (unlocks `sandstorm_hazmat`) | `"Visibility: zero. Static: loud. Somebody's still broadcasting."` | The dish is pulling iron dust straight at the compound. *Who turned the dial past 10?* |

### Survival Wave Escalation (`survival` — 5 Selectable Tapes, Waves 1 → 5 → 10+)
Survival now runs through **5 selectable cassette storylines (`TAPES 01–05`, `src/storylines.js`)** — each pairing a deadpan workplace/sci-fi scenario with its own 2-speaker `BanterQueue` exchanges, wave archetype twists, weighted field drops (`src/drops.js`), custom Wave 5/10+ boss override, between-wave Requisition Slip `perkMemos` footnotes, and rubber-stamped Case File ending with `PLAY NEXT TAPE` chaining. Tape 05 (*Reel-00: The Exit Interview*) also triggers a live Wave 5 atmosphere shift to `sandstorm` (`bossAtmosphereShift`).

The 3-card Perk Draft (`src/perks.js`) is framed as punched-hole **"Field Requisition Slips — Pick 1 before the next burst."**
- **Wave 1 (`rifleman`):** Routine opener — light resistance in the Central Courtyard.
- **Wave 2 (`rusher` / `BREACHER`):** Tempo ramps — flank alleys heat up (heavy-themed Tape 04 introduces heavies early here).
- **Wave 3 (`marksman` / `MARKSMAN`):** Overwatch joins. Clearing Wave 3 unlocks **`sandstorm` / RED SANDSTORM** (and gates Tape 03 / Tape 04 progression).
- **Wave 4 (`heavy` / `JUGGERNAUT`):** Bakelite armor escalates before Side A climax.
- **Wave 5 (`boss` — per-tape boss, `560 HP` base × tape `hpMult`):** Side A climax. Defeating Wave 5 drops **`gold_master_tape`** (*"Archival grade. Handle with envy."*) — framed as pulling a *copy*, not the real Reel-00.
- **Waves 6–9 (Side B — The Flip):** Threat escalates as the tape flips; the radar keeps turning.
- **Wave 10+ (Encore Loop):** Every 5th wave (`10, 15, 20...`), each tape's Encore boss rebroadcasts louder (`encoreName`, `encoreHpMult`, `encoreSpeedMult`).
- **End-of-Run Stamp:** Defeat/completion stamps a rubber-stamped **Case File Dossier** (`playStampSlam`) with each tape's `endingStamp` / `sideBStamp` (e.g., `REPO DENIED | REEL-00 STILL WARM`, `REEL-00 CLEARED | STATUS: AUTO-REVERSING`).

### How 4v4 TDM Fits In (`tdm`)
- Every **4:00 match** (**first to 35 kills**, `2.5s` respawn) is **one C-4 tape reel broadcast window** before auto-reverse kicks in.
- Both squads are stranded at the same outpost beside the downed helicopter wreck in the Central Courtyard. Nobody reads a briefing; they fight to keep the dial.
- **Scorestreaks (`SCORESTREAKS`) as diegetic 1979 tech:**
  - `uav` (3 kills, `[4]`, `22s`): analog radar sweep blip.
  - `overcharge` (5 kills, `[5]`, `15s`): overclocked pack battery (`COMBAT STIM`).
  - `airstrike` (7 kills, `[6]`, `3.0s`): misrouted desert courier drop (`PRECISION AIRSTRIKE`).

### Cross-Session Breadcrumb Loop (`src/meta.js` — Zero Codex Pages)
- **Maps (`MAP_DEFS`):** Unlocking `dustline` → `night` → `sandstorm` advances the 3-hour incident clock.
- **10 Skins (`src/skins.js`):** Silhouettes + 1-line taglines act as a crime-board cast:
  - Starter: `cassette_tech`
  - Response tiers (`120–260 CR`): `reel_breacher`, `radar_ghost`, `survey_marksman`, `bakelite_heavy`
  - Mystery tier (`320–420 CR`): `desert_cosmonaut` (*why does a desert base have a pressure suit?*) and `station_director` (wear the boss's coat)
  - Milestone trophies: `midnight_signal` (`night`), `sandstorm_hazmat` (`sandstorm`), `gold_master_tape` (Beat Wave 5 Boss or `550 CR`)
- **Daily Contracts (`CONTRACT_POOL`):** Reframe the 3 daily slots as **"SHIFT MEMOS"** stamped with today's date (`kills_15`, `kills_30`, `hs_6`, `hs_12`, `wave_4`, `wave_6`, `streak_7`, `frag_3`). Tomorrow = *"New shift memo slid under the door."*
- **Upgrades (`UPGRADE_DEFS`) & Camos (`CAMO_DEFS`):** Surplus 1979 hardware (`vitality`, `munitions`, `bounty`, `recovery`) and camos (`desert_gold`, `arctic`, `crimson`, `emerald`) hinting at other forgotten outposts beyond Dustline.
- **Operator Rank (1–99):** Optional passive clearance stamp every 10 ranks (*Temp* → *Tape Runner* → *Signal Tech* → *Night Auditor* → *Archivist*) — pure string mapping, zero extra UI.

---

## 3. Ready-to-Paste Dialogue & Quip Bank

*Every line is ≤ 12 words, PEGI-12/Poki-safe, and verified against live repo IDs.*

### Station Director Boss (`station_director` / `WARLORD`)
| Trigger | Ready-to-Paste Lines |
|---|---|
| **Intro (Wave 5)** | `"Testing, testing. Your shift has been terminated."`<br>`"Outpost Dustline is now under new management."`<br>`"Please hold while I disconnect your signal."` |
| **Intro (if `gold_master_tape`)** | `"Hey! That's my archival copy! Give it back!"` |
| **Half-HP (≤ 50%)** | `"HR is going to hear about this."`<br>`"Stop shooting the dish. It's leased."`<br>`"Rude. That armor was waxed in '79."` |
| **Enraged (≤ 20%)** | `"Fine! Switching to AM frequency and bad manners."`<br>`"Overclocking the tubes. Stand clear, interns."`<br>`"Dead air? Not on my payroll!"` |
| **Defeat** | `"Signal severed... wait. Why is the tape still spinning?"`<br>`"Keep the gold tape. It skips anyway."`<br>`"We'll fix it in the rerun."` |
| **Wave 10+ Return** | `"Miss me? I pressed a B-side."`<br>`"Back by unpopular demand. Roll tape."`<br>`"Rewind complete. Same policy, louder speakers."` |

### Wave Survival (`survival`)
| Beat | Start Line | Clear Line |
|---|---|---|
| **Wave 1** | `"Clock in, Operator. Radar's humming, coffee's lukewarm."` | `"Warmup logged. Nobody tripped over a cable."` |
| **Wave 2** | `"Reel speed doubled. Hostiles didn't get the memo."` | `"Clean sweep. Dustline stays on the air."` |
| **Wave 3** | `"Overwatch on the Watchtower. Mind your head."` | `"Signal crisp. Storm wall rolling in soon."` |
| **Wave 4** | `"Bakelite armor deployed. Mind the heavy static."` | `"Deck's clear. Someone important just hit Record."` |
| **Wave 5 (Boss)** | `"SIDE A COMPLETE. Management is leaving the booth."` | `"Tape stopped. Take a perk and breathe."` |
| **Wave 6+ Pool** | `"Looping Side B. Hostiles packed extra batteries."`<br>`"Encore wave. Try not to scratch the reel."`<br>`"Overtime authorized. No extra hazard pay."` | `"Still broadcasting. Somehow."`<br>`"Outpost intact. Insurance agent is stunned."`<br>`"Rack up a perk. Next track's louder."` |

### 4v4 TDM (`tdm` — Alpha vs. Bravo)
| Beat | Ready-to-Paste Lines |
|---|---|
| **Lobby Assembling** | `"Tuning frequencies... syncing 8 operators."`<br>`"Checking tape tension. Almost live."`<br>`"Matchmaking via carrier pigeon. Stand by."` |
| **Match Start** | `"4 minutes on the reel. First to 35 keeps the dish."`<br>`"Tape rolling! Cyan are friends. Red are paperwork."`<br>`"4v4 live. Try not to dent the radar dish."` |
| **Alpha Takes Lead** | `"Alpha on top. Signal's crystal clear."` / `"Lead flipped. Keep the reel spinning."` |
| **Bravo Takes Lead** | `"Bravo stole the dial. Take it back."` / `"Down on points. Crank the volume."` |
| **Tied Up** | `"Dead even. Somebody break the tie."` |
| **Victory** | `"SIDE A SECURED. Outpost belongs to Alpha."`<br>`"Winner! You're on the company reel."`<br>`"Bravo silenced. Nice tape, Operator."` |
| **Defeat** | `"Signal lost. Blame the desert wind."`<br>`"Bravo kept the reel. Flip the tape and rematch."`<br>`"Rough broadcast. Better audio next take."` |
| **Draw** | `"Split decision. Both squads sign the dish."`<br>`"Tie game. Tape ran out before anyone won."` |

### Scorestreaks (`SCORESTREAKS` in `src/config.js`)
| ID / Key | Kill Cost | Lines |
|---|---|---|
| `uav` (`[4]`) | 3 kills | `"UAV overhead. Smile for the phosphor screen."`<br>`"Radar sweep live. Nowhere left to lurk."`<br>`"Pinging every boot in the sand."` |
| `overcharge` (`[5]`) | 5 kills | `"Combat Stim injected. Tastes like static and lime."`<br>`"Overclocked! Don't blink or vibrate."`<br>`"Caffeine budget exceeded. Go win something."` |
| `airstrike` (`[6]`) | 7 kills | `"Airstrike inbound. Clear the patio."`<br>`"Special delivery from the desert skies."`<br>`"Hold your ears—actually, it's too late."` |

### Operator / Skin 1-Liners (`src/skins.js`)
*(Trigger on spawn, first kill of match, or Armory equip)*

| Skin ID | Line A | Line B |
|---|---|---|
| `cassette_tech` | `"Side A for work. Side B for firefights."` | `"CRT visor clean. Spare mixtape secure."` |
| `reel_breacher` | `"Lockpicks are slow. Boots are faster."` | `"Knock knock. Never mind."` |
| `radar_ghost` | `"You heard a ping? Wasn't me."` | `"Static's my favorite cologne."` |
| `survey_marksman` | `"Wind's east. Target's standing still."` | `"One tripod. One click. Done."` |
| `bakelite_heavy` | `"Built like a toaster from '79."` | `"Dents add character."` |
| `station_director` | `"Mind the trench coat. It's archival."` | `"Consider this your exit interview."` |
| `desert_cosmonaut` | `"Ground control said it'd be sunny."` | `"Still beats lunar dust."` |
| `midnight_signal` | `"Green tubes on. Lights off."` | `"Don't hum. I can hear your fillings."` |
| `sandstorm_hazmat` | `"Red dust smells like burnt toast."` | `"Fresh filter, fresh trouble."` |
| `gold_master_tape` | `"First pressing. Do not fold."` | `"Shines bright enough to jam radar."` |

### Weapons (`src/config.js`), Perks (`src/perks.js`) & Drops (`src/drops.js`)
- **Weapons:**
  - `m4a1` (**MK4 Carbine**): `"Reliable as a dial tone."`
  - `mp7` (**K7 PDW**): `"920 RPM of polite disagreement."`
  - `m24` (**SR-24 Recon**): `"Long-distance customer service."`
- **Perks (card sub-wink):**
  - `sleight`: `"Thumbs greased. Tape flips fast."`
  - `hollow`: `"Extra crunch per brass casing."`
  - `fmj`: `"Wait—stand in a neat line."`
  - `quickdraw`: `"Coffee kicked in early."`
  - `scavenger`: `"Waste not, reload not."`
  - `vampiric`: `"Totally doctor-approved."`
  - `shockwave`: `"Clear the zip code."`
  - `kinetic`: `"Knee pads earn their keep."`
  - `overkill`: `"Manager rewards precision."`
- **Field Drops (pickup micro-toast):**
  - `ammo`: `"Mag topped. Frag tucked."`
  - `medkit`: `"Duct tape & mint. Good as new."`
  - `double_pts`: `"2× Score! Act busy."`
  - `insta_kill`: `"Overcharge! Everything's paper."`

---

## 4. Nine Lightweight, Chromebook-Safe Easter Eggs

| # | Easter Egg | How It Works (Zero Bloat) | Reward / Shareability |
|---|---|---|---|
| **1** | **Incident Counter Signboard** (`dustline` spawn) | Single `CanvasTexture` board on spawn wall: `"DAYS WITHOUT SIGNAL INCIDENT: 000"`. Shoot it → metallic clank, flips to `"00-1"` / `"000"`; after 5 hits → `"STOP SHOOTING THE SIGN"`. | Instant first-5-seconds screenshot gag; teaches players the world reacts to bullets. |
| **2** | **DTMF Keypad Code** (`src/audio.js` + console decal) | Wall sticky note reads `"7-9-1-9"`. Shoot the 4 console keypad decals in order (no hotkey conflicts) → authentic Web Audio dual-tone DTMF beeps (`1209/1336/1477 Hz`) + `"Voicemail full. Leave a beep after the explosion."` | Retro audio-nerd delight + one-time `+25 CR` Call Log bonus. |
| **3** | **Morse Code Watchtower Beacon** (`night`) | Reuse the existing blinking red beacon pulse loop in `src/map.js` on the East Watchtower dish to toggle real Morse code spelling `DUST79` (or `HELP COFFEE`). | Zero new geometry/lights; feeds Discord/TikTok sleuthing. |
| **4** | **Gold Master-Tape vs. Boss Intro** (`survival` Wave 5) | If `selectedSkin === 'gold_master_tape'`, swap Boss intro to `"Hey! That's my archival copy! Give it back!"` and briefly pulse his visor red-gold (2s). | Secret flex reward for beating Wave 5 once. |
| **5** | **Desert Cosmonaut on `night`** (`src/main.js`) | Spawn check: `selectedSkin === 'desert_cosmonaut'` on `night` plays a 2-note retro telemetry beep + start toast `"Wait. This isn't Mare Tranquillitatis."` | Turns the shop icon skin into a hidden combo reaction. |
| **6** | **Sandstorm Hazmat Filter Check** (`sandstorm`) | Once-per-round toast: non-hazmat skins get `"Dust in the respirator. Pack a spare filter."`; `sandstorm_hazmat` gets `"Filter check: 100%. Smug check: 100%."` | Connects map unlock directly to skin identity in 2 lines of code. |
| **7** | **Idle Menu Tape-Whir** (`src/audio.js`) | After 45s idle on title/Armory screen, play a subtle 3s Web Audio cassette *click-whir* + faint beep + toast: `"Still recording... press Play, Operator."` | Makes 1979 hardware feel alive before pressing Play. |
| **8** | **Rare Gamertag Squad Winks** (`src/gamertags.js`) | Verified existing tags (`on_trackpad`, `lagging_irl`, `static_tv`, `zero_ping`, `fps_drop`) trigger occasional first-kill/death toasts — e.g. `on_trackpad` kill → `"Wait, was that really on a trackpad?"`; `lagging_irl` death → `"Connection reset by desert wind."` | Turns anti-botty gamertags into memorable lobby clips. |
| **9** | **Dev Console '79 Test Pattern** (`src/main.js`) | On boot, log one styled amber `%c` banner: `OUTPOST DUSTLINE // ARCHIVE BOOT '79 — If you're reading this, stop peeking at the tape deck.` + read-only `window.dustlinePing()` returning `"PONG (1979ms — normal for desert dial-up)"`. | Zero-cost browser-game charm for curious players and portal reviewers. |

---

## 5. Implementation Status (All Phases Shipped)

### P0 — Core Worldbuilding & Micro-Narrative (Shipped)
- [x] **1. Centralized Radio Quip Bank** (`src/quips.js`) — TDM, scorestreaks, drops, weapons, perks, skins, map intros, gamertag winks & Easter eggs with anti-repeat `pickQuip()`.
- [x] **2. Auto-Dismissing Priority Radio Toast** (`src/hud.js` / `src/main.js`) — Single-slot non-blocking toast with cast portrait slots & mobile safe-zone placement.
- [x] **3. End-of-Round Cassette Stamps & 1-Click Replay** (`src/hud.js` / `index.html`) — Rubber-stamped Case File dossier in Survival (`endingStamp` / `sideBStamp`) + `SIDE A SECURED` / `BRAVO KEPT THE REEL` in TDM.
- [x] **4. Daily Contracts Renamed to "SHIFT MEMOS"** (`index.html` / `src/hud.js`).
- [x] **5. Perk Sub-Winks & Weapon Taglines** (`src/perks.js` / `src/hud.js`) — Shown on punched-hole Requisition Slips and Armory loadouts.

### P1 — High-Shareability Polish (Shipped)
- [x] **6. Skin × Map & Boss Reactive Checks** (`src/main.js`) — Easter Eggs #4 (`gold_master_tape` vs. Boss), #5 (`desert_cosmonaut` on `night`), and #6 (`sandstorm_hazmat` on `sandstorm`).
- [x] **7. East Watchtower Morse Code Beacon** (`src/map.js`) — Easter Egg #3: `DUST79` Morse pattern on `night`.
- [x] **8. Rare Gamertag Toast Winks** (`src/main.js` / `src/gamertags.js`) — Easter Egg #8.
- [x] **9. Shootable Incident Counter Signboard** (`src/map.js`) — Easter Egg #1.

### P2 — Secret Club Extras (Shipped)
- [x] **10. Dev Console '79 Banner + `window.dustlinePing()`** (`src/main.js`) — Easter Egg #9.
- [x] **11. 45s Idle Menu Cassette Whir** (`src/audio.js`) — Easter Egg #7.
- [x] **12. Shootable DTMF `7-9-1-9` Keypad + `+25 CR` Bonus** (`src/map.js` + `src/audio.js` + `src/meta.js`) — Easter Egg #2.

### Phase 2 — 5-Tape Survival Storylines & 1979 Bureau UI/UX Overhaul (Shipped)
- [x] **13. 5 Selectable Survival Storylines (`TAPES 01–05`, `src/storylines.js`)** — *The Leased Espresso* (`DL-79-01`), *Haunted Hold Music* (`DL-79-02`), *Wrong Planet, Still on the Clock* (`DL-79-03`), *Red Sandstorm: The Audit* (`DL-79-04`), and *Reel-00: The Exit Interview* (`DL-79-00`). Includes custom wave composition twists (`buildTapeWaveComposition`), per-tape bosses/skins/HP/speed multipliers, weighted field drops (`src/drops.js`), `fogDensityMult`, and Tape 05's live Wave 5 shift to `sandstorm` (`bossAtmosphereShift`).
- [x] **14. 5 Recurring Cast Voices & Zero-Pause `BanterQueue` (`src/storylines.js` + `src/audio.js`)** — `[DIR]` Director Vance, `[HR]` D. Marlowe, `[INT]` Toby "Tape" Kerr, `[COS]` Cmdr. K. Volkov, and `[INS]` A. Phipps with inline SVG stamp portraits, 2-speaker priority-preempting banter cadence (2.7s / 0.12s gap / 3.1s), and throttled Web Audio voice blips (`playVoiceBlip`).
- [x] **15. Decompression Story Payoffs (`src/hud.js` + `src/meta.js`)** — Between-wave Requisition Slip `perkMemos` footnotes, end-of-tape rubber-stamped Case File dossier (`playStampSlam`) with `PLAY NEXT TAPE` chaining, persistent `storyProgress` (`tapes`, `unlockedTapes`, `stampsCollected`, `unlockedBeats`), and the optional **`TAPE CASES`** archive tab with 5 Swiss/TDK inline SVG J-cards.
- [x] **16. 1979 Desert Radar Bureau UI/UX & Typography Overhaul (`index.html`, `styles.css`, `src/skinPreview.js`, `src/audio.js`)** — Zero glassmorphism (`0` `backdrop-filter`), local bundled `@fontsource/archivo-black`, `@fontsource/ibm-plex-sans`, `@fontsource/ibm-plex-mono`, `@fontsource/courier-prime`, bolted stencil plaque, right-side tactile **Cassette Deck** rack (`playTapeClick`), Bakelite CRT radar & masking-tape wave tag, Braun VU-meter health bezel, mechanical flip-counter ammo readout, punched-hole Requisition Slips, and warm tungsten cream-stage 3D Operator preview turntable.
