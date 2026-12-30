# DUSTLINE OPS

A lightweight, fast-loading **3D tactical wave-survival FPS** built with **Three.js + Vite** and **100% procedural PBR textures & Web Audio**, engineered for zero external CDN requests in default builds and ready-to-upload multi-portal ad monetization (CrazyGames, Poki, GameDistribution, GamePix, GameMonetize, Y8, itch.io, Newgrounds).

## Highlights

- **Ultra-lightweight bundle:** Self-contained HTML/CSS/JS + tree-shaken Three.js + local Latin webfonts (zero external requests in `dist/`).
- **3 Mission Environments (0 KB extra geometry):**
  - **OUTPOST DAY** (`dustline`) — Golden-hour desert compound (unlocked).
  - **MIDNIGHT RAID** (`night`) — Moonlit blue ops (unlocked).
  - **RED SANDSTORM** (`sandstorm`) — High-tension low-visibility haze (auto-unlocks at Wave 3 or 100 CR).
- **Addictive loop & combat micro-juice:**
  - **Between-Wave 3-Card Perk Draft** (9 gameplay-altering perks: Sleight of Hand, Hollow Points, FMJ Piercing, Quickdraw, Scavenger, Siphon Rounds, Shockwave Frags, Kinetic Slide, Overkill Cell) + `[AD] Reroll`.
  - **Active Perks Strip**, **Boss Health Bar** (`WARLORD` every 5th wave), and pooled **Floating Damage Numbers** (toggleable ON/OFF).
  - **Persistent Meta-Progression (`localStorage` safe w/ `try/catch`):** Credits, Operator Rank/XP, Personal Best Wave/Score, 4 permanent Armory upgrades, 5 zero-asset Weapon Camos, and 3 rotating Daily Contracts.
  - **Looping 3/5/7 killstreaks** (UAV / Combat Stim / Precision Airstrike), **Field Drops** (Ammo, Medkit, 2× Score, Overcharge), First-Blood opening sightline, and `HIGH` / `MED` / `LOW` graphics presets for 4 GB Chromebooks.
- **Mobile / Touch Controls (`src/touch.js`):** Virtual twin-stick + ergonomic Fire / ADS / Reload / Jump / Slide / Swap / Frag arc + center-screen **Auto-Fire** toggle (`TOUCH UI: AUTO / ON / OFF`). Unlocks CrazyGames Mobile Homepage eligibility.
- **Portal SDK Adapter (`src/platform.js`):** Single interface for `loadingStart/Stop`, `gameplayStart/Stop`, `happytime`, midgame ads (on Redeploy), and opt-in rewarded ads (`Second Chance` revive, `2× Credits`, `Reroll Perks`).

## Architecture

```text
src/
  main.js       # Loop, game states, input/iframe guards, quality presets, combat wiring
  config.js     # Weapons (MK4, K7, SR-24), enemy archetypes (+ Boss), killstreaks
  platform.js   # Unified portal SDK adapter (CrazyGames, Poki, GD, GamePix, GameMonetize, none)
  meta.js       # Safe localStorage persistence, XP/Rank, Armory, Camos, Maps, Daily Contracts
  perks.js      # Between-wave 3-card roguelite perk definitions & modifiers
  drops.js      # Field drop pickups (Ammo, Medkit, 2x Score, Overcharge)
  touch.js      # Mobile/touch virtual twin-stick, action arc & LOS-verified auto-fire
  weapons.js    # Viewmodels, recoil, ADS/scope fade, piercing, camo tinting, frags
  enemies.js    # 4 archetypes + Wave-5 Boss, A* navmesh, cached hitMeshes, scaling
  physics.js    # Player controller, keyboard + touch axes, sprint/crouch/slide, ramps, LOS
  map.js        # 80×80m multi-level compound + setAtmosphere() presets + staticPointLights
  textures.js   # Procedural PBR CanvasTexture generator + PMREM golden-hour envMap
  vfx.js        # Pooled tracers, particles, decals, shells, airstrike & toggleable flash lights
  audio.js      # Deferred Web Audio procedural guns, footsteps, reverb, heartbeat, chimes
  hud.js        # Minimap, boss bar, perks strip, damage numbers, Armory/Contracts, Death debrief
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

1. **Pre-launch QA:** Playtest on itch.io / Newgrounds to tune wave pacing & time-to-first-kill.
2. **CrazyGames Basic Launch** (7–21d, 500+ plays, ads disabled) → optimize CTR, C2P, avg playtime (5–8+ min), and D1 retention.
3. **CrazyGames Full Launch** (SDK v3 active: midgame on Redeploy, rewarded for Revive / 2× Credits / Reroll, Mobile Homepage via `src/touch.js`).
4. **Syndication Rollout:** GameDistribution, GamePix, GameMonetize, Y8 (and pitch Poki once avg playtime clears 5+ min).

<!-- AUTO-UPDATE:START -->
## Repository Status

- **Last Updated:** 2026-12-30 14:46 UTC
- **Total Commits:** 6

### Recent Updates

| Commit | Message | Author | Date |
| :--- | :--- | :--- | :--- |
| `aebdb9d` | Add portal-ready Vite build, retention loop, 4v4 TDM, and human-like bot AI | anshuman3kdka | 2026-12-30 |
| `ccb2dcf` | chore: auto-update README [skip ci] | github-actions[bot] | 2026-12-29 |
| `4519b01` | feat: add 3D Call of Duty-inspired Three.js tactical FPS game | anshuman3kdka | 2026-12-29 |
| `3f4685f` | chore: auto-update README [skip ci] | github-actions[bot] | 2026-12-29 |
| `57fff52` | chore: add self-updating README workflow | anshuman3kdka | 2026-12-29 |
| `a8358f1` | Initial commit | Anshuman Pandey | 2026-12-30 |
<!-- AUTO-UPDATE:END -->
