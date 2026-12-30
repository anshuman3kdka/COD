# Dustline Ops — Story Style, Archetypes & Skins Reference

> Purpose: Quick handoff sheet for writing dialogue, quips, boss lines, UI copy, and creative direction in the next session. **No heavy worldbuilding or lore dumps** — just tone, rules, constants, and the 10-skin roster.

---

## 1. Story Style & Tone
- **Theme:** 1979 Cassette-Futurism Desert Radar Base (*Outpost Dustline*)
- **Voice:** Stylized pulp with a wink — deadpan, dry, punchy, slightly self-aware. Think *TF2* / *Deep Rock Galactic* energy, **not** grimdark "save the world / tactical brotherhood" military-sim prose.
- **Audience & Ratings:** Browser portals (Poki / CrazyGames / GD / GamePix / GameMonetize) — core age **13–24**, ~50/50 gender split, **3–5 min** rounds, Chromebook/mobile heavy. Keep tone **PEGI-12 / Poki-safe** (no gratuitous gore, torture, alcohol/tobacco, or edgy grimdark).
- **Delivery Format (Zero Lore Dumps):**
  - No multi-paragraph intros, codex screens, or unskippable cutscenes.
  - Deliver personality through **1-line wave/boss/kill quips**, squad callsigns, faction badges, and short weapon/skin taglines.
  - Players should be able to jump in within 5 seconds without reading anything, and still catch the vibe from silhouettes + short punchy lines.

---

## 2. Basic Game Constants

### Map & Atmospheres (Single 80×80m Desert Outpost)
| Map ID | Label | Notes |
|---|---|---|
| `dustline` | **OUTPOST DAY** | Golden-hour desert radar compound (default, free) |
| `night` | **MIDNIGHT RAID** | Moonlit raid (free; unlocks `midnight_signal` skin) |
| `sandstorm` | **RED SANDSTORM** | Red haze storm (Wave 3 / TDM win / 100 CR; unlocks `sandstorm_hazmat`) |

### Modes
- **4v4 TDM (`tdm`):** First to 35 kills or 4:00 clock, 2.5s respawn, **Alpha** (friendly, cyan accents) vs. **Bravo** (enemy, red-amber accents).
- **Wave Survival (`survival`):** Escalating waves, roguelite perks, field drops, **Station Director** boss every 5th wave.

### Weapons (`src/config.js`)
- **MK4 Carbine** (`m4a1`) — Assault Rifle, 30 mag, 720 RPM
- **K7 PDW** (`mp7`) — SMG, 40 mag, 920 RPM
- **SR-24 Recon** (`m24`) — Bolt-action Sniper, 5 mag, 52 RPM

### Killstreaks
- **3 kills:** `UAV RECON`
- **5 kills:** `COMBAT STIM`
- **7 kills:** `PRECISION AIRSTRIKE`

### Standard Humanoid Rig (`src/characterRig.js`)
- Height: **`1.82m`** (eye `1.64m`, shoulder `1.48m`, radius `0.38m`, hip pivot `0.96m`)
- Exact 2-bone analytical leg IK (`src/characterLocomotion.js`) — grounded soles, distance-locked stride, directional strafe/backpedal, sprint carry, slide/jump/landing, footstep audio + dust VFX.

---

## 3. Faction Palette Rule (4v4 TDM Readability)
- **Alpha (Friendly):** Cyan visor glow (`#38bdf8`) & cyan accent trim (`#38bdf8`)
- **Bravo (Enemy):** Red-amber visor glow (`#ff453a`) & crimson accent trim (`#ef4444`)

---

## 4. The 10 Operator Skins & Archetypes (`src/skins.js`)

| # | ID | Name | Role / Code Mapping | Unlock / Cost | Swatch (Suit / Armor / Glow) | Visual Signature | Current Tagline |
|---|---|---|---|---|---|---|---|
| **1** | `cassette_tech` | **CASSETTE TECH** | `rifleman` / `support` | Free (default) | `#dcd1b8` / `#526d75` / `#ffaa22` | Cream vinyl, slate-teal plates, boxy amber CRT visor, respirator snout, dual-reel cassette backpack + whip antenna | *Field signal ops. Always carries a spare mixtape.* |
| **2** | `reel_breacher` | **REEL BREACHER** | `rusher` | `120 CR` | `#3e464e` / `#d66235` / `#ff3e24` | Charcoal/burnt-orange rig, twin glowing red-orange goggles, orange cuff stripes, twin steel tape canisters | *Doors are just temporary suggestions.* |
| **3** | `radar_ghost` | **RADAR GHOST** | `flanker` | `160 CR` | `#6e7262` / `#b89f78` / `#2ef2e8` | Desert-tan radio hood & scarf, cyan slit visor, over-ear headset w/ stub antennas, slim transponder pack | *Dead zone specialist. You only catch the ping.* |
| **4** | `survey_marksman` | **SURVEY MARKSMAN** | `marksman` / `sniper` | `200 CR` | `#cdb58c` / `#74795d` / `#ffb42e` | Wide-brimmed sun helmet, glowing amber telephoto monocle, contoured olive poncho w/ orange trim, folded tripod, leather satchel | *Measures twice. Sends the signal once.* |
| **5** | `bakelite_heavy` | **BAKELITE HEAVY** | `heavy` / `anchor` | `260 CR` | `#596045` / `#6a422c` / `#d9a536` | Mustard blast collar, glossy brown bakelite chest w/ dual analog dial gauges, hazard pauldrons, twin brass O2 tanks, bracers & greaves | *Over-engineered in 1979. Still not dented.* |
| **6** | `station_director` | **STATION DIRECTOR** | `boss` (`WARLORD`) | `420 CR` | `#e0d7c2` / `#8f2b2e` / `#ffc43d` | Cream/crimson/gold trench armor, helmet crest, twin gold antennas, amber aviator visor, broadcast dish + glowing vacuum-tube pack | *Broadcasting termination notices since ’79.* |
| **7** | `desert_cosmonaut` | **DESERT COSMONAUT** | Hero / Shop Icon | `320 CR` | `#d8632d` / `#dfd8c8` / `#e09a24` | Bright orange pressure suit, white bubble-dome helmet + reflective gold faceplate + brass neck collar, chest control panel, twin brass O2 tanks | *Wrong planet. Still on the clock.* |
| **8** | `midnight_signal` | **MIDNIGHT SIGNAL** | Night Map Unlock | `night` map or `280 CR` | `#2a2e33` / `#8b929a` / `#3dff7f` | Matte charcoal + brushed silver chest grille, protruding phosphor-green twin NVG tubes, signal-jammer pack | *If you hear static, stop moving.* |
| **9** | `sandstorm_hazmat` | **SANDSTORM HAZMAT** | Storm Unlock | `sandstorm` map or `300 CR` | `#d9ae46` / `#383a3d` / `#ff7828` | High-vis mustard suit, curved amber visor, double-canister respirator, twin shoulder hoses, hazard-striped filter pack | *Filter rated for dust, fallout, and bad calls.* |
| **10** | `gold_master_tape` | **GOLD MASTER-TAPE** | Boss Trophy Flex | Beat Wave 5 Boss or `550 CR` | `#e3dcc8` / `#cfa352` / `#ff2233` | Satin ivory & brushed desert-gold armor, glowing crimson visor, gold master-reel cassette backpack | *Archival grade. Handle with envy.* |

---

## 5. Summary of What Was Implemented
- **`src/characterRig.js`:** Standardized `1.82m` humanoid rig, 11 material slots (`uniform`, `armor`, `helmet`, `gear`, `knee`, `glove`, `skin`, `boot`, `visor`, `visorGlow`, `accent`), toggleable part groups, and 15 hit-tagged attachment sockets.
- **`src/characterLocomotion.js`:** Exact 2-bone analytical leg IK, grounded sole contact (`0.0000m`), actual-velocity stride lock, strafe/backpedal/crouch/slide/jump/landing, tactical sprint-carry, and foot-plant callbacks.
- **`src/audio.js` & `src/vfx.js`:** Spatialized surface-aware bot footsteps + boot dust puffs.
- **`src/skins.js`:** All 10 procedural skins + cached `CanvasTexture` decals + `resolveBotSkin()` for Survival & TDM.
- **`src/skinPreview.js` + `index.html` + `styles.css` + `src/hud.js`:** Live 3D rotating **OPERATORS** preview tab in the Armory (drag-to-spin, FRONT/SIDE/BACK/SPIN, Buy/Equip).
- **`src/meta.js`, `src/weapons.js`, `src/main.js`:** Persistent skin unlocks/selection, first-person glove/sleeve sync, and boss/map auto-unlocks.
