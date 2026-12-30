# DUSTLINE OPS

A lightweight, fast-loading **3D tactical FPS** (4v4 Team Deathmatch + Wave Survival) built with **Three.js + Vite** and **100% procedural PBR textures & Web Audio**, engineered for zero external CDN requests in default builds and ready-to-upload multi-portal ad monetization (CrazyGames, Poki, GameDistribution, GamePix, GameMonetize, Y8, itch.io, Newgrounds).

## Highlights

- **Ultra-lightweight bundle:** Self-contained HTML/CSS/JS + tree-shaken Three.js + local Latin webfonts (~240 KB gzipped core, 22 files, zero external requests in `dist/`).
- **4v4 Team Deathmatch (`TDM 4v4` Quick Play default):**
  - **Offline Instant Skirmish** — 3 allies + you vs. 4 opponents (first to **35 kills** or **4:00 timer**, **2.5s respawn** with click/`Space` skip and 1.5s spawn protection).
  - **Full skirmish presentation:** Skippable squad-forming lobby (`ASSEMBLING SQUADS...`), top-center scorebar, overhead blue ally nametags, team-colored kill feed, blue ally minimap dots, hold `Tab` live scoreboard (K/D/A, Score, Rank, live status ping), and Victory/Defeat/Draw MVP debrief.
  - **Silent adaptive balancing (SBMM):** Hidden rolling-window difficulty adjustment tunes match tension dynamically without exposing a bot-difficulty menu in TDM.
- **5-Layer Human-Like Squad AI (`src/enemies.js`, `src/gamertags.js`, `src/dda.js`):**
  - **5 personality archetypes:** Rusher, Flanker, Anchor, Support, and Sniper — actively fighting bot-vs-bot with kill credits and 6s assists.
  - **Human perception & aim kinematics:** 110° forward sight cone (no 360° vision), reaction latency (+120ms peripheral penalty), panic whip-turns when hit from behind, damped aim tracking with strafe-reversal lag, first-shot imperfection, recoil bloom, and burst discipline.
  - **Sound, movement & teamwork:** Reacts to gunfire (34m), sprinting footsteps (11m), and explosions (38m); last-known-position corner holding; trade-kill alerts within 14m; jiggle-peeking, corner slides/jump-peeks, low-HP retreats with regen, and frag grenades with proximity warning.
  - **200 unique gamertags deck (`src/gamertags.js`):** Fisher-Yates shuffled rotation with zero back-to-back repeats across matches.
- **Wave Survival Mode (`SURVIVAL` toggle):**
  - Explicit **Difficulty selector** (`ROOKIE` / `STD` / `VET` / `SPEC` with adaptive ±18% intra-tier tuning).
  - **Between-Wave 3-Card Perk Draft** (9 perks: Sleight of Hand, Hollow Points, FMJ Piercing, Quickdraw, Scavenger, Siphon Rounds, Shockwave Frags, Kinetic Slide, Overkill Cell) + `[AD] Reroll`.
  - **Active Perks Strip**, **Boss Health Bar** (`WARLORD` every 5th wave), and **Field Drops** (Ammo, Medkit, 2× Score, Overcharge).
- **3 Mission Environments (0 KB extra geometry):**
  - **OUTPOST DAY** (`dustline`) — Golden-hour desert compound (unlocked).
  - **MIDNIGHT RAID** (`night`) — Moonlit blue ops (unlocked).
  - **RED SANDSTORM** (`sandstorm`) — High-tension low-visibility haze (unlocks at Wave 3, TDM win, or 100 CR).
- **Persistent Meta-Progression & Combat Micro-Juice:**
  - Safe `localStorage` (`try/catch`): Credits, Operator Rank/XP, Personal Bests (Survival & TDM), 4 permanent Armory upgrades, 5 zero-asset Weapon Camos, 3 rotating Daily Contracts, pooled floating damage numbers, looping 3/5/7 killstreaks (UAV / Combat Stim / Precision Airstrike), and `HIGH` / `MED` / `LOW` graphics presets for 4 GB Chromebooks.
- **Mobile / Touch Controls (`src/touch.js`):** Virtual twin-stick + ergonomic Fire / ADS / Reload / Jump / Slide / Swap / Frag arc + center-screen **Auto-Fire** toggle (`TOUCH UI: AUTO / ON / OFF`). Unlocks CrazyGames Mobile Homepage eligibility.
- **Portal SDK Adapter (`src/platform.js`):** Single interface for `loadingStart/Stop`, `gameplayStart/Stop`, `happytime`, midgame ads (on Redeploy), and opt-in rewarded ads (`Second Chance` revive, `Streak Boost` in TDM, `2× Credits`, `Reroll Perks`).

## Architecture

```text
src/
  main.js       # Loop, game states (TDM/Survival/Lobby/Respawn), inputs, quality, wiring
  config.js     # Weapons (MK4, K7, SR-24), Survival archetypes (+ Boss), killstreaks
  enemies.js    # 4v4 TDM & Survival 5-layer AI, bot-vs-bot combat, grenades, respawns
  gamertags.js  # 200 unique anti-botty gamertags, shuffled deck, rank/ping profiles
  dda.js        # Difficulty tiers, Survival adaptive DDA & hidden TDM SBMM controller
  platform.js   # Unified portal SDK adapter (CrazyGames, Poki, GD, GamePix, GameMonetize, none)
  meta.js       # Safe localStorage persistence, XP/Rank, Armory, Camos, Maps, Daily Contracts
  perks.js      # Between-wave 3-card roguelite perk definitions & modifiers
  drops.js      # Field drop pickups (Ammo, Medkit, 2x Score, Overcharge)
  touch.js      # Mobile/touch virtual twin-stick, action arc & LOS-verified auto-fire
  weapons.js    # Viewmodels, recoil, ADS/scope fade, piercing, camo tinting, frags
  physics.js    # Player controller, keyboard + touch axes, sprint/crouch/slide, ramps, LOS
  map.js        # 80×80m multi-level compound + setAtmosphere() presets + staticPointLights
  textures.js   # Procedural PBR CanvasTexture generator + PMREM golden-hour envMap
  vfx.js        # Pooled tracers, particles, decals, shells, airstrike & toggleable flash lights
  audio.js      # Deferred Web Audio procedural guns, footsteps, reverb, heartbeat, chimes
  hud.js        # TDM scorebar, lobby, Tab scoreboard, ally tags, minimap, boss bar, Armory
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

## Portal Launch Roadmap

1. **Pre-launch QA:** Playtest on itch.io / Newgrounds to tune TDM/wave pacing & time-to-first-kill.
2. **CrazyGames Basic Launch** (7–21d, 500+ plays, ads disabled) → optimize CTR, C2P, avg playtime (5–8+ min), and D1 retention.
3. **CrazyGames Full Launch** (SDK v3 active: midgame on Redeploy, rewarded for Revive / Streak Boost / 2× Credits / Reroll, Mobile Homepage via `src/touch.js`).
4. **Syndication Rollout:** GameDistribution, GamePix, GameMonetize, Y8 (and pitch Poki once avg playtime clears 5+ min).

> **Store Copy Note:** Describe TDM accurately as an *offline instant 4v4 tactical skirmish with smart squads* (never claim real-time online human matchmaking).

<!-- AUTO-UPDATE:START -->
## Repository Status

- **Last Updated:** 2026-12-30 18:06 UTC
- **Total Commits:** 12

### Recent Updates

| Commit | Message | Author | Date |
| :--- | :--- | :--- | :--- |
| `ca4bc12` | Add worldbuilding quips, radio toast, Easter eggs, CrazyGames touch detection, and skin trial ad | anshuman3kdka | 2026-12-30 |
| `9a2640c` | chore: auto-update README [skip ci] | github-actions[bot] | 2026-12-30 |
| `abc059b` | Add grounded IK bot locomotion, 10 cassette-futurism skins, 3D Armory preview, and story bible | anshuman3kdka | 2026-12-30 |
| `b233967` | chore: auto-update README [skip ci] | github-actions[bot] | 2026-12-30 |
| `580aa3e` | docs: update README with 4v4 TDM, human-like bot AI, and SBMM | anshuman3kdka | 2026-12-30 |
| `c5a3d7e` | chore: auto-update README [skip ci] | github-actions[bot] | 2026-12-30 |
| `aebdb9d` | Add portal-ready Vite build, retention loop, 4v4 TDM, and human-like bot AI | anshuman3kdka | 2026-12-30 |
| `ccb2dcf` | chore: auto-update README [skip ci] | github-actions[bot] | 2026-12-29 |
| `4519b01` | feat: add 3D Call of Duty-inspired Three.js tactical FPS game | anshuman3kdka | 2026-12-29 |
| `3f4685f` | chore: auto-update README [skip ci] | github-actions[bot] | 2026-12-29 |
<!-- AUTO-UPDATE:END -->
