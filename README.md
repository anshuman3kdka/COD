# DUSTLINE OPS

A lightweight, fast-loading **3D tactical FPS** (4v4 Team Deathmatch + Wave Survival) built with **Three.js + Vite** and **100% procedural PBR textures & Web Audio**, engineered for zero external CDN requests in default builds and ready-to-upload multi-portal ad monetization (CrazyGames, Poki, GameDistribution, GamePix, GameMonetize, Y8, itch.io, Newgrounds).

## Highlights

- **Ultra-lightweight bundle:** Self-contained HTML/CSS/JS + tree-shaken Three.js + locally bundled Latin webfonts (`@fontsource/archivo-black`, `@fontsource/ibm-plex-sans`, `@fontsource/ibm-plex-mono`, `@fontsource/courier-prime`; zero external CDN requests in default `dist/` builds).
- **1979 Desert Radar Bureau UI/UX Overhaul (Zero Glassmorphism):**
  - Tactile hardware-and-paper visual language with **zero `backdrop-filter`** anywhere in `styles.css`.
  - **Title Screen:** Bolted stencil title plaque, right-side **Cassette Deck** (`CASSETTE DECK — DL-79`) with stacked physical tape spines in a recessed bakelite well, and folder-tab navigation (`ARMORY`, `SHIFT MEMOS`, `TAPE CASES`, with `OPERATORS` inside the Armory overlay).
  - **In-Game Hardware HUD:** Bakelite **CRT Radar** minimap with compass bar and tilted masking-tape wave tag, **Braun analog VU-meter** health bezel, mechanical **flip-counter** ammo readout & weapon keycaps, punched-hole **Requisition Slip** Perk Draft cards with tape-specific memo footnotes, rubber-stamped **Case File** end-of-tape dossiers, and a warm tungsten cream-stage **3D Operator Preview** (`src/skinPreview.js`).
  - **Tactile Bureau Audio (`src/audio.js`):** Deferred Web Audio engine with mechanical cassette detent clicks (`playTapeClick`), rubber-stamp slam thumps (`playStampSlam`), and throttled per-character voice blips (`playVoiceBlip`).
- **5 Selectable Survival Storylines (`TAPES 01–05`, `src/storylines.js`):**
  - **Default mode (`SURVIVAL`):** Play 5 self-contained, deadpan 1979 cassette cases with zero paused cutscenes:
    1. **TAPE 01 — `THE LEASED ESPRESSO`** (`DL-79-01`, `COFFEE AUDIT`, `dustline`, free) — Armed repo crew vs. Director Vance's unpaid 1979 espresso lease (`REPO SUPERVISOR VANCE`).
    2. **TAPE 02 — `HAUNTED HOLD MUSIC`** (`DL-79-02`, `HOLD MUSIC`, `night`, free) — 3 AM blackout switchboard summoning pajama-clad insomniacs (`CUSTOMER SERVICE UNIT 9`).
    3. **TAPE 03 — `WRONG PLANET, STILL ON THE CLOCK`** (`DL-79-03`, `WRONG PLANET`, `night`, Wave 3 on Tape 01/02 or `120 CR` + ad trial) — Stranded cosmonaut insisting Outpost 79 is the Moon (`COMMANDER VOLKOV`).
    4. **TAPE 04 — `RED SANDSTORM: THE AUDIT`** (`DL-79-04`, `THE AUDIT`, `sandstorm`, Wave 3 on Tape 03 or `200 CR` + ad trial) — Surprise hazmat insurance audit under red iron dust (`LEAD AUDITOR PHIPPS`).
    5. **TAPE 05 — `REEL-00: THE EXIT INTERVIEW`** (`DL-79-00`, `REEL-00`, `dustline` → live Wave 5 shift to `sandstorm`, 2 Side A clears or `350 CR` + ad trial) — Finale revealing the load-bearing 1972 tax-shelter synth jingle (`ARCHIVIST VANCE [GOLD MASTER]`).
  - **5 Recurring Cast Voices:** `[DIR]` Director Vance, `[HR]` D. Marlowe (Dispatch), `[INT]` Toby "Tape" Kerr (Intern), `[COS]` Cmdr. K. Volkov, and `[INS]` A. Phipps — each with an inline SVG stamp portrait and distinct Web Audio voice blip profile.
  - **Zero-Pause 2-Speaker `BanterQueue`:** Priority-preempting live banter scheduler (`P0`–`P3`) running seamlessly during combat with automatic speaker-A → speaker-B cadence (2.7s / 0.12s gap / 3.1s).
  - **Per-Tape Gameplay Twists:** Custom wave archetype weights, `earlyHeavyWave`, and `waveSizeDelta` (`buildTapeWaveComposition`), unique bosses/skins/HP/speed multipliers, per-tape weighted field drops (`FieldDropManager.maybeSpawn`), `fogDensityMult`, and Tape 05's live Wave 5 atmosphere shift to `sandstorm` (`bossAtmosphereShift`).
  - **Decompression Payoffs:** Between-wave **Requisition Slip** `perkMemos` footnotes, end-of-tape rubber-stamped **Case File** dossier (`endingStamp` / `sideBStamp`) with **`PLAY NEXT TAPE`** chaining, and the optional **`TAPE CASES`** archive tab displaying 5 Swiss/TDK inline SVG J-cards and unlocked transmission transcripts.
- **Wave Survival Loop (`SURVIVAL` default):**
  - Explicit **Difficulty selector** (`ROOKIE` / `STD` / `VET` / `SPEC` with adaptive ±18% intra-tier tuning).
  - **Between-Wave 3-Card Requisition Slip (Perk Draft)** (9 perks: Sleight of Hand, Hollow Points, FMJ Piercing, Quickdraw, Scavenger, Siphon Rounds, Shockwave Frags, Kinetic Slide, Overkill Cell) + `[AD] Reroll` + tape memo footnote.
  - **Active Perks Strip**, **Boss Health Bar** (per-tape boss every 5th wave), and **Field Drops** (Ammo, Medkit, 2× Score, Overcharge — weighted per active tape).
- **4v4 Team Deathmatch (`TDM 4v4` toggle):**
  - **Offline Instant Skirmish** — 3 allies + you vs. 4 opponents (first to **35 kills** or **4:00 timer**, **2.5s respawn** with click/`Space` skip and 1.5s spawn protection).
  - **Full skirmish presentation:** Skippable squad-forming lobby (`ASSEMBLING SQUADS...`), top-center scorebar, overhead blue ally nametags, team-colored kill feed, blue ally minimap dots, hold `Tab` live scoreboard (K/D/A, Score, Rank, live status ping), and Victory/Defeat/Draw MVP debrief.
  - **Silent adaptive balancing (SBMM):** Hidden rolling-window difficulty adjustment tunes match tension dynamically without exposing a bot-difficulty menu in TDM.
- **5-Layer Human-Like Squad AI (`src/enemies.js`, `src/gamertags.js`, `src/dda.js`):**
  - **5 personality archetypes:** Rusher, Flanker, Anchor, Support, and Sniper — actively fighting bot-vs-bot with kill credits and 6s assists.
  - **Human perception & aim kinematics:** 110° forward sight cone (no 360° vision), reaction latency (+120ms peripheral penalty), panic whip-turns when hit from behind, damped aim tracking with strafe-reversal lag, first-shot imperfection, recoil bloom, and burst discipline.
  - **Sound, movement & teamwork:** Reacts to gunfire (34m), sprinting footsteps (11m), and explosions (38m); last-known-position corner holding; trade-kill alerts within 14m; jiggle-peeking, corner slides/jump-peeks, low-HP retreats with regen, and frag grenades with proximity warning.
  - **200 unique gamertags deck (`src/gamertags.js`):** Fisher-Yates shuffled rotation with zero back-to-back repeats across matches.
- **3 Mission Environments (0 KB extra geometry):**
  - **OUTPOST DAY** (`dustline`) — Golden-hour desert compound (unlocked).
  - **MIDNIGHT RAID** (`night`) — Moonlit blue ops (unlocked).
  - **RED SANDSTORM** (`sandstorm`) — High-tension low-visibility haze (unlocks at Wave 3, TDM win, or 100 CR).
- **Persistent Meta-Progression & Combat Micro-Juice:**
  - Safe `localStorage` (`try/catch`): Credits, Operator Rank/XP (with passive clearance titles every 10 ranks from `TEMP` to `DIRECTORATE`), Personal Bests (Survival & TDM), 4 permanent Armory upgrades, 5 zero-asset Weapon Camos, 3 rotating **Shift Memos** (Daily Contracts), pooled floating damage numbers, looping 3/5/7 killstreaks (UAV / Combat Stim / Precision Airstrike), and `HIGH` / `MED` / `LOW` graphics presets for 4 GB Chromebooks.
- **Standardized Humanoid Rig & Grounded IK Locomotion (`src/characterRig.js`, `src/characterLocomotion.js`):**
  - `1.82m` rig with 11 material slots, toggleable parts, and 15 hit-tagged attachment sockets.
  - Exact 2-bone analytical leg IK with grounded sole contact, distance-locked stride, directional strafe/backpedal, sprint carry, slide/jump/landing transitions, and spatialized surface-aware bot footsteps + dust puffs.
- **10 Cassette-Futurism Operator Skins & 3D Preview (`src/skins.js`, `src/skinPreview.js`):**
  - 10 procedural 1979 desert radar base skins with cached `CanvasTexture` decals (Cassette Tech, Reel Breacher, Radar Ghost, Survey Marksman, Bakelite Heavy, Station Director, Desert Cosmonaut, Midnight Signal, Sandstorm Hazmat, Gold Master-Tape) synced to first-person gloves/sleeves and Alpha/Bravo TDM palettes.
  - Live rotating **OPERATORS** 3D preview tab in the Armory on a **warm 1979 tungsten cream stage** with anodized inspection turntable (`FRONT` / `SIDE` / `BACK` / `SPIN` + drag-to-orbit) and pre-round rewarded-ad **"Test 1 Match"** trials for locked high-tier skins (`desert_cosmonaut`, `station_director`, `gold_master_tape`).
- **Zero-Bloat Micro-Narrative & Radio Quip System (`src/storylines.js`, `src/quips.js`):**
  - Survival wave & boss narratives run through the 5-tape `BanterQueue` in `src/storylines.js` with cast portraits & voice blips; `src/quips.js` handles TDM, scorestreaks, field drops, weapon taglines, perk winks, skin/map intros, gamertag winks, and cassette end-of-round stamps.
  - Single-slot priority radio toast pinned safely below the top scorebar / CRT radar & wave tag (mobile safe zone aware) — high-priority events overwrite ambient lines immediately with zero screen crowding.
- **9 Chromebook-Safe Easter Eggs:**
  - Shootable Incident Counter Signboard in spawn (`000` → `00-1` → `STOP SHOOTING THE SIGN`), forgiving shootable `7-9-1-9` DTMF keypad with generous hitboxes + Web Audio dual-tone beeps + one-time `+25 CR` Call Log bonus, `DUST79` Morse code Watchtower beacon on **Midnight Raid**, skin×map/boss reactions (`gold_master_tape` vs. Station Director, `desert_cosmonaut` on `night`, `sandstorm_hazmat` on `sandstorm`), 45s idle menu tape-whir, rare gamertag kill/death winks, and Dev Console `'79` test pattern + `window.dustlinePing()`.
- **Mobile / Touch Controls (`src/touch.js`):** Virtual twin-stick + ergonomic Fire / ADS / Reload / Jump / Slide / Swap / Frag arc + center-screen **Auto-Fire** toggle (`TOUCH UI: AUTO / ON / OFF`), using **CrazyGames SDK v3 device-type detection** (falling back to `(pointer: coarse) and (hover: none)` / mobile UA instead of raw `maxTouchPoints`) so touchscreen laptops stay on desktop controls.
- **Portal SDK Adapter (`src/platform.js`):** Single interface for `loadingStart/Stop`, `gameplayStart/Stop`, `happytime`, midgame ads (on Redeploy), and opt-in rewarded ads (`Second Chance` revive, `Streak Boost` in TDM, `2× Credits`, `Reroll Perks`, and `Test 1 Match` operator skin trial).

## Architecture

```text
src/
  main.js                 # Loop, @fontsource imports, Survival/TDM/Lobby states, BanterQueue, Wave 5 shifts, trials, quality
  storylines.js           # 5 selectable Survival tapes (DL-79-01..00), 5-cast SVGs/profiles, Swiss J-cards, BanterQueue, wave twists
  quips.js                # TDM, scorestreak, drop, weapon, skin/map, gamertag & Easter-egg radio quip bank + pickQuip()
  config.js               # Weapons (MK4, K7, SR-24), Survival archetypes (+ Boss), killstreaks
  enemies.js              # 4v4 TDM & Survival 5-layer AI, per-tape wave twists/boss overrides, bot-vs-bot combat, grenades
  characterRig.js         # Standardized 1.82m humanoid rig, 11 material slots, 15 attachment sockets
  characterLocomotion.js  # Exact 2-bone analytical leg IK, stride lock, sprint/slide/jump, foot-plant events
  skins.js                # 10 procedural 1979 cassette-futurism skins, CanvasTexture decals, resolveBotSkin()
  skinPreview.js          # Warm tungsten cream-stage 3D OPERATORS preview (anodized turntable, drag-to-spin, views)
  gamertags.js            # 200 unique anti-botty gamertags, shuffled deck, rank/ping profiles
  dda.js                  # Difficulty tiers, Survival adaptive DDA & hidden TDM SBMM controller
  platform.js             # Unified portal SDK adapter (CrazyGames, Poki, GD, GamePix, GameMonetize, none)
  meta.js                 # Safe localStorage persistence, storyProgress (tapes/beats/stamps), XP/Rank, Armory, Camos, Skins, Maps, Shift Memos
  perks.js                # Between-wave 3-card Requisition Slip perk definitions, winks & modifiers
  drops.js                # Field drop pickups (Ammo, Medkit, 2x Score, Overcharge) with per-tape weighted spawn tables
  touch.js                # Mobile/touch virtual twin-stick, action arc, auto-fire & CrazyGames-aware detection
  weapons.js              # Viewmodels, recoil, ADS/scope fade, piercing, camo/skin tinting, frags, world-prop hits
  physics.js              # Player controller, keyboard + touch axes, sprint/crouch/slide, ramps, LOS
  map.js                  # 80×80m compound, setAtmosphere(), DUST79 Morse beacon, Incident sign & DTMF keypad
  textures.js             # Procedural PBR CanvasTexture generator + PMREM golden-hour envMap
  vfx.js                  # Pooled tracers, particles, decals, shells, dust puffs, airstrike & flash lights
  audio.js                # Deferred Web Audio guns, footsteps, voice blips, tape clicks, stamp slams, DTMF, tape whir, reverb
  hud.js                  # 1979 Bureau UI, Cassette Deck rack, Tape Cases archive, VU/flip-counter HUD, CRT radar, Case File dossier
docs/
  STORY_AND_SKINS_BIBLE.md       # Tone rules, 5-tape & 5-cast roster, constants, faction palette & 10-skin reference
  WORLDBUILDING_AND_RETENTION.md # Retention playbook, Reel-00 arc, 5-tape storylines, Easter eggs & shipped checklist
  MASTER_UPGRADE_PLAN.md         # Non-jargon roadmap for audio/voices/music, 10-gun shop, graphics & dopamine feel
  SKIN_PROMPTS.md                # Turnaround reference prompts for all 10 cassette-futurism skins
```

## Local Development & Portal Builds

```bash
npm install
npm run dev                  # Local dev server (http://127.0.0.1:8000)

npm run build                # Standard / itch.io / Newgrounds build -> dist/ (0 external URLs)
npm run build:crazygames     # CrazyGames SDK v3 injected -> dist-crazygames/
npm run build:poki           # Poki SDK v2 injected -> dist-poki/
npm run build:gd             # GameDistribution SDK injected -> dist-gd/
npm run build:gamepix        # GamePix SDK v3 injected -> dist-gamepix/
npm run build:gamemonetize   # GameMonetize SDK injected -> dist-gamemonetize/
```

> **Note:** Before uploading to **GameDistribution** or **GameMonetize**, replace `REPLACE_WITH_GD_GAME_ID` / `REPLACE_WITH_GM_GAME_ID` in `vite.config.js` with your real dashboard Game ID.

> **GitHub Pages Auto-Deploy:** Pushes to `main` automatically run `npm ci && npm run build` and deploy the built `./dist` bundle to GitHub Pages via `.github/workflows/deploy-pages.yml` (using `base: './'` so assets resolve cleanly under `/COD/`).

## Portal Launch Roadmap

1. **Pre-launch QA:** Playtest on itch.io / Newgrounds to tune TDM/wave pacing & time-to-first-kill.
2. **CrazyGames Basic Launch** (7–21d, 500+ plays, ads disabled) → optimize CTR, C2P, avg playtime (5–8+ min), and D1 retention.
3. **CrazyGames Full Launch** (SDK v3 active: midgame on Redeploy, rewarded for Revive / Streak Boost / 2× Credits / Reroll, Mobile Homepage via `src/touch.js`).
4. **Syndication Rollout:** GameDistribution, GamePix, GameMonetize, Y8 (and pitch Poki once avg playtime clears 5+ min).

> **Store Copy Note:** Describe TDM accurately as an *offline instant 4v4 tactical skirmish with smart squads* (never claim real-time online human matchmaking).

<!-- AUTO-UPDATE:START -->
## Repository Status

- **Last Updated:** 2026-12-30 20:15 UTC
- **Total Commits:** 18

### Recent Updates

| Commit | Message | Author | Date |
| :--- | :--- | :--- | :--- |
| `cc4758f` | Add 5 selectable cassette storylines and 1979 Desert Radar Bureau UI overhaul | anshuman3kdka | 2026-12-31 |
| `9bdc0b1` | chore: auto-update README [skip ci] | github-actions[bot] | 2026-12-30 |
| `fa05dc4` | Add GitHub Pages Vite build-and-deploy workflow | anshuman3kdka | 2026-12-30 |
| `d8dc194` | chore: auto-update README [skip ci] | github-actions[bot] | 2026-12-30 |
| `c213e7d` | Add docs-update rule in AGENTS.md and update README for recent features | anshuman3kdka | 2026-12-30 |
| `7d0c87c` | chore: auto-update README [skip ci] | github-actions[bot] | 2026-12-30 |
| `ca4bc12` | Add worldbuilding quips, radio toast, Easter eggs, CrazyGames touch detection, and skin trial ad | anshuman3kdka | 2026-12-30 |
| `9a2640c` | chore: auto-update README [skip ci] | github-actions[bot] | 2026-12-30 |
| `abc059b` | Add grounded IK bot locomotion, 10 cassette-futurism skins, 3D Armory preview, and story bible | anshuman3kdka | 2026-12-30 |
| `b233967` | chore: auto-update README [skip ci] | github-actions[bot] | 2026-12-30 |
<!-- AUTO-UPDATE:END -->
