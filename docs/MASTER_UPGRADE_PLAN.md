# Dustline Ops — Master Upgrade Plan (Audio, Weapons, Graphics & Dopamine Feel)

> **Goal:** Turn *Dustline Ops* from a clever, good-playing browser shooter into something that **sounds hilarious and alive**, **feels addictive to unlock and shoot**, **looks genuinely striking on High while staying smooth and tiny on Chromebooks and phones**, and **hits like a true 1979 Bureau dopamine bomb** — all without cluttering menus, slowing down gameplay, or collapsing into generic neon rainbow slop.

> Everything in this plan focuses strictly on **what players will hear, hold, buy, feel, and see** — zero jargon.

---

## Recommended Order of Attack

1. **Upgrade 1 — Sound Effects, Music & Character Voices (Do First)**
   - Unlocks the huge story and comedy overhaul already shipped. Nobody wants to read dialogue strips mid-firefight — real voices and music immediately make the game's personality unmistakable in the first 30 seconds.
2. **Upgrade 2 — Loadouts, Gun Shop & Gun Design (Do Second)**
   - Turns earned Credits into a real, exciting progression chase across all 5 Tapes and 4v4 matches, gives every run stronger identity, and refreshes how every gun looks and feels *before* the big visual lighting pass.
3. **Upgrade 3 — Iterative Graphics Upgrade (Do Third)**
   - Upgrades the new guns, soldiers, maps, lighting, and weather together in one cohesive pass so we don't redo weapon lighting twice — and adds almost zero extra download weight because the game draws almost all of its own surfaces on the fly.
4. **Cross-Cutting Layer — "Dopamine Bomb" & Stamp Cascade Feel (Built Inside Upgrades 1–3)**
   - Clinical research confirms constant neon chaos stops working quickly because the brain tunes it out. Our **85/15 contrast rule** (85% calm vintage bureau, 15% explosive reward pops) turns every headshot, multi-kill, armor break, boss defeat, drop, and unlock into an unmistakable thrill — built directly into the audio ladder (Upgrade 1), gun punch (Upgrade 2), and visual bursts (Upgrade 3).
5. *(Parked for later: **Player Customization**, as agreed.)*

---

## Priority 1 — Sound Effects, Music & Character Voices

### What Feels Missing Right Now
- **Completely silent music-wise:** The main menu, 4v4 lobby, combat waves, boss fights, perk screen, pause screen, victory, defeat, and end-of-tape dossiers have zero music.
- **Same breeze everywhere:** Sunny Day, Midnight Raid, and Red Sandstorm all share the same soft desert wind — even when **Tape 05** dramatically turns into a red sandstorm at Wave 5.
- **Single tiny chirp for dialogue:** Characters currently play one brief beep when a line pops up instead of actually speaking.
- **Thin combat and menu feedback:** Missing enemy death sounds, bullet whiz near-misses, surface-specific bullet hits (sand, metal, wood, concrete), ticking warnings on nearby enemy grenades, sniper scope clicks, low-ammo warning ticks, wave-clear flourishes, boss alarms, and proper plastic cassette-deck sounds.
- **34 already-written lines never play:** The game already has 8 TDM win/loss/draw lines, 20 operator skin lines, 3 weapon lines, and 3 map-intro lines sitting unused.

### 1A. Music Plan (Global + Per-Tape / Level + Dynamic Shifts)
Add warm, catchy, slightly quirky **1979 analog-tape music** that fits a sunlit desert radar station run by stubborn bureaucrats — never generic loud action loops.

- **Global Menu & Lobby Loop:** A laid-back desert groove (warm bass, dusty electric piano, light ticking pulse, faint tape hiss). Gently muffles down when browsing **Armory**, **Operators**, or **Tape Cases** so it feels like stepping behind a glass booth.
- **4v4 Team Deathmatch Track:** A punchy, upbeat retro spy-action pulse for the lobby countdown and fast 4-minute skirmishes, picking up urgency in the final 30 seconds or close ties.
- **5 Distinct Tape / Combat Moods:**
  - **Tape 01 (*The Leased Espresso* — Day):** Cheeky desert-bureau funk with subtle espresso-steamer rhythm flavor.
  - **Tape 02 (*Haunted Hold Music* — Night):** Literally an eerie, slightly off-key **1979 hold-music jazz loop with flute**, growing spookier on later waves and playfully warped on Side B.
  - **Tape 03 (*Wrong Planet* — Night):** Hopeful, slightly goofy vintage space-station synth mixed with stealthy desert tension.
  - **Tape 04 (*The Audit* — Sandstorm):** Dry, paranoid bureaucratic thriller beat with steady clock-like ticking inside a howling storm.
  - **Tape 05 (*Reel-00* — Finale):** The payoff track — the legendary **1972 tax-shelter synth jingle** mentioned across the story! Catchy, triumphant, slightly ridiculous, and louder/bigger on Side B.
- **Boss Music Takeover:** Whenever a Wave 5 or Wave 10 boss arrives, heavy analog brass and drums take over — speeding up below half health and layering urgent alarm pulses below 20% health.
- **Live Mood Shifts:**
  - **Tape 05 Wave 5 Storm Shift:** Music and wind smoothly transform from sunlit jingle into a roaring, strained sandstorm arrangement the moment the sky turns red.
  - **Low-Health Tension:** Gently muffles music and brings forward a tight heartbeat/hum when health gets critical.
  - **Pause & Requisition Slip Softening:** Lowers and softens the music like pressing a heavy pause latch on a real cassette deck.
- **Short Stingers (1–3 seconds each):** Wave Clear flourish, Boss Defeat brassy tape-stop, TDM Victory fanfare, Survival Game Over / Defeat slow-down tape warble, Draw double-beep, Unlock / New Record bureau chime, and Tape 05 Finale auto-reverse tease.

### 1B. Character Voices (Fish Drama 3 Plan)
- **Exact Line Count:**
  - **Storylines (5 Tapes):** **91 two-line exchanges = 182 spoken story lines** total.
    - *Tape 01:* 38 lines (includes 1 secret bonus boss line when wearing Gold Master-Tape)
    - *Tape 02:* 36 lines
    - *Tape 03:* 36 lines
    - *Tape 04:* 36 lines
    - *Tape 05:* 36 lines
  - **Active Gameplay Radio Quips:** **31 spoken lines** (TDM match start, lead changes, killstreaks, field drops, rare bot-name jokes, Easter eggs).
  - **Bonus Unused Lines Ready to Wire In:** **34 lines** (TDM win/loss/draw, 20 operator skin jokes, 3 weapon lines, 3 map intros) + **4 optional background lines** (3 lobby announcements + 1 idle-menu whisper).
  - **Grand Total:** **213 core lines** (up to **251** with bonus flavor). *(The 60 tiny perk footnotes stay as silent printed text on the paper slips.)*

- **The 5 Cast Voices (Fish Drama 3 Direction Guide):**
  1. **D. Marlowe — "DISPATCH" (44 story lines):** Dry, tired, endlessly competent night-shift voice over a slightly crackly desk headset. Delivers insane news like reading a grocery list at 3:15 AM.
  2. **Director Vance — "DIRECTOR" (41 story lines):** Theatrical, defensive, self-important middle-manager obsessed with his espresso machine and 1978 blazer. Slight watchtower megaphone edge; gets louder when panicked or bragging.
  3. **A. Phipps — "PHIPPS" (38 story lines):** Crisp, polite, completely emotionless insurance adjuster. Denies claims and cancels dental coverage in the same calm voice used for fire-drill notices.
  4. **Toby "Tape" Kerr — "TOBY" (33 story lines):** Bright, fast, eager unpaid intern. Treats disasters and haunted hold music like awesome bullet points for his resume.
  5. **Cmdr. K. Volkov — "VOLKOV" (26 story lines):** Earnest, heroic, slightly booming lost cosmonaut inside a faint helmet radio. Totally sincere when reporting on a "lunar crater" behind a dumpster.

- **Smart Recording & Delivery Phases (So You Don't Have to Record All 250 at Once):**
  - **Phase 1 — First 5 Minutes Hook (~83 lines):** Record all of **Tape 01 (38 lines)** + **31 active gameplay quips** + **Tape 02 intro & Wave 1 clear (6 lines)** + **TDM Win/Loss/Draw (8 lines)**. Every player immediately hears full voice acting in their very first match!
  - **Phase 2 — Both Free Tapes Complete (+30 lines):** Finish the rest of **Tape 02**.
  - **Phase 3 — Complete Story Arc (+108 lines):** Record **Tapes 03, 04, and 05** for the full escalation and *Reel-00* finale.
  - **Phase 4 — Extra Personality Polish (+26–30 lines):** Wire up and voice the 20 operator skin jokes, 3 weapon quips, 3 map intros, and optional lobby whispers.
- **Keeping the Game Super Fast to Load:** Voice clips stay compact and are **only fetched for the Tape you actually pick** (while the tiny built-in radio chirps act as instant backup on slow connections or muted play). Before recording, we will prepare a clean, numbered **Actor Script Sheet** with exact character names, mood cues, and matching clip names so batch-generating in Fish Drama 3 is effortless.
- **Radio Polish Around Every Line:** Wrap each line with a brief walkie-talkie click + tiny static tail, and give each character subtle room personality (megaphone bite for Vance, faint helmet echo for Volkov, clean close headset for Marlowe, crisp intercom for Phipps, cozy tape room for Toby).

### 1C. Sound Effects Upgrade Checklist
- **Gunfire & Combat Punch:** Deeper, punchier shots with distant desert wall echo; tiny shell-casing clinks hitting sand/concrete/metal; incoming bullet whiz snaps when shots barely miss your head; distinct impact sounds for dirt puffs, metal pings, wood splinters, and concrete chips; brief gear clatter on enemy takedowns and heavy stagger thuds on armored units.
- **Weapons, Reloads & Warnings:** Sharper cloth/leather swap rustle, distinct magazine slaps and heavy bolt cycles per gun, crisp sniper scope click on zoom, and a subtle brass click warning when down to the last 20% of a magazine.
- **Map-Specific Atmosphere:**
  - *Outpost Day:* Warm dry breeze, faint cicadas, occasional distant radar-dish creak.
  - *Midnight Raid:* Soft electrical hum, quiet night crickets, eerie distant phone ring inside the compound.
  - *Red Sandstorm:* Howling iron-dust wind and flapping canvas tarps (ramping up live on **Tape 05 Wave 5**).
- **Threats, Drops & Bosses:** Unmistakable metallic bounce + urgent warning beep when an enemy frag lands near you; unique pickup sounds for each drop (ammo latch clack, medkit zip/hiss, double-points bright cash chime, overcharge warm hum-surge); boss entrance PA feedback horn and loud armor-crack warnings at 50% and 20% health; brief respawn wake-up chirp in 4v4 TDM.
- **Authentic Bureau & Cassette Deck Sounds:** Plastic cassette-case snap, tape slide-in, deck latch thunk, heavy play-button clunk, and fast-rewind whir when redeploying; crisp paper rustles for **Shift Memos** and **Requisition Slips**; typewriter carriage-return clack when a dossier opens; satisfying cash-register/stamp confirmation on purchases and unlocks.
- **Easter Eggs:** Hollow dented metal road-sign clang on the Incident Sign (getting more rattled by hit 5); creepy short voicemail tone/crackle after dialing `7-9-1-9`.

### 1D. Player Audio Controls & Comfort
- **4 Separate Volume Sliders** (saved automatically): **Master**, **Music**, **Voices & Radio**, and **Effects**.
- **Rename Quick Mute Button:** Change **"SFX"** to **"AUDIO"** (or a clear speaker icon) since it mutes everything, not just effects.
- **Dialogue Display Choice:** **Voices + Captions** (default, great for school/muted Chromebooks), **Captions Only**, or **Voices Only** (cleaner HUD).
- **Automatic Volume Dipping:** Softly lower music and non-essential background noise whenever a character speaks, so punchlines always land cleanly during gunfights.
- **Chatter Control & Anti-Spam:** **Full** / **Story Only** / **Minimal** option, plus short cooldowns on repeated pickup/gamertag lines so voices never talk over each other.
- **Ear Comfort:** Cap overlapping gunfire/explosion bursts during chaotic late waves, soften harsh ear-ringing on heavy hits (with a toggle), and gently fade audio in on the very first click so players never get blasted unexpectedly.

---

## Priority 2 — Weapon Loadouts, Gun Shop & Gun Design

### What Feels Weak Right Now
- **No real loadout decision:** Choosing a gun on the menu only picks *which one starts in your hands*. You still carry all 3 full-sized guns at full ammo immediately in both Story Survival and 4v4 TDM.
- **No gun ownership or chase:** Credits can buy upgrades, skins, camos, and early Tapes — but **zero guns**.
- **Swapping feels unnecessary:** Every gun swaps at the exact same speed, and ammo drops/perks/streaks refill *everything* so generously that players rarely run dry or need a backup gun.
- **Style mismatch:** Your menus, operators, and story scream **1979 Desert Radar Bureau**, while your 3 guns still look like modern tactical special-ops rifles.
- **Small visual bugs:** Weapon camos don't evenly repaint all parts of the sniper rifle (leaving some plastic pieces mismatched), and guns have no inspect flourish or varied sight styles.

### 2A. New Loadout Rules: 2 Guns + 1 Utility Gadget
Replace the "carry all 3 big guns free" setup with **3 clear, meaningful slots**:
1. **Primary Slot:** Your main identity weapon (carbine, SMG, shotgun, burst rifle, LMG, sniper, or prototype).
2. **Secondary Slot (Sidearm / Backup):** Fast-draw insurance — noticeably quicker to pull out than reloading a heavy Primary.
3. **Utility / Gadget Slot:** Frag Grenades today *(with future room for 1 fun unlockable Bureau gadget like a **Hold-Music Decoy Cassette** that lures enemies toward it before popping)*.

**Why 2 Guns Beats 3:**
- Every choice creates a fun pairing: sniper + fast pistol for rushers, shotgun + heavy revolver for range finishers, LMG + pocket sprayer for pure chaos.
- Every new gun you unlock in the shop immediately matters instead of disappearing into a crowded scroll wheel.
- Cleaner and easier to tap/swap on phones and tablets.

**How Both Modes Handle It:**
- **Story Survival (Tapes 01–05):** Pick Primary + Secondary before deploying. Ammo pickups now top off your *active* gun fully and give a *partial* top-up to your holstered gun (+1 frag) — creating just enough tension in Waves 4–5 that whipping out your Secondary actually saves your run!
- **4v4 TDM:** Pick Primary + Secondary before spawning, **AND allow swapping loadouts during the 2.5-second respawn screen** so you can counter enemy snipers or rushers mid-match. Respawning still gives full ammo to keep the pace brisk.
- **Swapping Feels Like a Reflex:** Sidearms snap up **nearly twice as fast** as rifles/SMGs and **more than twice as fast** as snipers/LMGs. Pulling your Secondary cleanly cancels a mid-reload panic.

### 2B. Full 10-Gun Bureau Roster (Kept Starters + 6 New Shop Guns)
All names, taglines, and designs stay **PEGI-12 / Poki-safe** and match the dry 1979 office-surplus humor.

#### Owned Free From Day One (Refreshed Visuals & Feel)
| Gun | Slot & Type | Bureau Flavor | Role & Tradeoff |
| :--- | :--- | :--- | :--- |
| **MK4 "DIAL TONE"** | Primary — Carbine | *"Reliable as a dial tone."* | Balanced all-rounder; steady accuracy at any range, rarely the fastest killer. |
| **K7 "HALLWAY BROOM"** | Primary — SMG | *"920 RPM of polite disagreement."* | Fast movement, huge 40-round mag, shreds close corridors; weak at distance. |
| **SR-24 "LONG DISTANCE"** | Primary — Sniper | *"One bolt, one stamp."* | Kept free so veteran players lose nothing. One-shot headshots and huge range; slow bolt and heavy walk. |
| **S-19 "NOTARY"** *(New!)* | Secondary — Service Pistol | *"For unsigned paperwork."* | Free mandatory starter sidearm. Instant draw speed and crisp headshot punch; small 12-round mag. |

#### 6 Brand-New Unlockable Shop Guns (All Offer a "Try 1 Run (AD)" Option)
| Gun | Slot & Type | Price | Bureau Flavor | Role, Tradeoff & Bonus Hook |
| :--- | :--- | :--- | :--- | :--- |
| **M-79 "STAMPEDE"** | Primary — Pump Shotgun | **150 CR** | *"Doors are just temporary suggestions."* | Brutal close-range burst + knockback, interruptible shell-by-shell reload; falls off fast at range. **Session 1 first unlock!** |
| **B-80 "FAX MACHINE"** | Secondary — Machine Pistol | **220 CR** | *"Urgent memo. All caps."* | Turns your backup slot into a panic melter for sniper/shotgun players; wild upward kick and drains 20 rounds fast. |
| **R-42 "CARBON COPY"** | Primary — 3-Round Burst Rifle | **280 CR** | *"Measures twice. Sends three."* | Laser-tight 3-round burst for rooftop duels and armored targets without full-scope tunnel vision; punishes sloppy aim up close. *(Discount perk for clearing Tape 02.)* |
| **357 "PINK SLIP"** | Secondary — Heavy Snub Revolver | **380 CR** | *"Termination notice, delivered manually."* | Massive per-shot damage and dramatic headshot pop; only 6 rounds and heavy kick. |
| **MG-79 "OVERTIME"** | Primary — Belt-Fed LMG | **460 CR** | *"Still jams less than the copier."* | Giant 80-round belt melts Wave 5 bosses and Juggernauts nonstop; slow movement and long dramatic belt reload. *(Discount perk for clearing Tape 03.)* |
| **TX-00 "DEGAUSSER"** | Primary — Magnetic-Tape Prototype | **750 CR** | *"Warranty voided in 1978."* | Aspirational trophy gun! Amber vacuum tubes that dim as you shoot, crisp anti-armor stagger bursts, and a reload where you **flip out a magnetic cassette reel**. *(50% off after earning 2+ Tape Side A stamps!)* |

### 2C. Gun Design, Feel & Visual Personality Upgrades
- **True 1979 Bureau Hardware Look:** Move away from glossy modern rifles to **worn brushed steel**, **olive & warm cream enamel**, **burgundy/brown bakelite grips**, **scratched walnut wood**, **yellow masking-tape wraps**, and tiny **embossed label strips** (`PROP. OF OP-79`).
- **Unmistakable Silhouette Per Gun:**
  - *Dial Tone:* Chunky carry-handle / amber prism optic, taped spare mag.
  - *Hallway Broom:* Boxy stamped metal, cloth-wrapped fat suppressor, bent wire stock.
  - *Long Distance:* Warm walnut stock with a **masking-tape distance card** stuck to the side, tall brass-trimmed scope.
  - *Notary:* Satin brushed steel slide, dark checkered bakelite grip.
  - *Stampede:* Ribbed wood pump, perforated steel heat shield, red shells visible on the side saddle.
  - *Fax Machine:* Brick-like stamped top body, long skinny stick mag jutting out underneath.
  - *Carbon Copy:* Heavy olive forearm, boxy amber-chevron scope, hazard-taped banana mag.
  - *Overtime:* Giant ammo box with visible brass rounds, heavy carry handle, **analog heat dial** on top.
  - *Pink Slip:* Worn chrome cylinder, thick walnut grip, bright vermilion-red front sight tip.
  - *Degausser:* Cream chassis, glowing amber glass tubes, copper wire coils, literal **cassette-reel magazine**.
- **Unique Reloads & Sights:** Stop giving every gun the same floating red ring — mix crisp iron sights (pistols/shotgun/LMG), warm amber prism/tube scopes (carbine/burst rifle), vintage brass crosshairs with soft lens edge (sniper), and glowing tube charge gauges (Degausser). Add **interruptible shotgun reloads**, **swing-out revolver cylinders**, **lifting LMG top covers**, and **cassette-reel ejects**.
- **Quick Inspect Flourish (`I` key or hold reload when full):** A snappy 1.5-second animation where you tilt the gun, smack the tape mag, or spin the revolver cylinder — great personality for screenshots and clips with zero HUD clutter.
- **Camo Consistency Fix:** Repainting guns with camos covers *every* intended metal/enamel part cleanly (fixing the sniper rifle's unmatched rear pieces) while leaving authentic walnut wood, brass dials, and glowing tubes looking custom-made instead of plastic-dipped.

### 2D. Simple, Clutter-Free Weapon Field Mods
Skip bloated 40-attachment spreadsheets. Give each gun **just 3 clean mod choices** (plain-English upside + small tradeoff, never number soup):
1. **Magazine:** Standard *or* **Taped Extended** (more rounds, slightly slower reload) *or* **Quick-Pull Tape** (faster reload, normal mag).
2. **Sight:** Factory Stock *or* **Clean Amber Lens** (faster aim-down-sights, clearer view).
3. **Barrel:** Standard *or* **Stabilizer** (tighter recoil control) *or* **Heavy Rifling** (longer effective punch).

### 2E. Economy Pacing & Clean Shop Layout
- **Session 1 Thrill (First 3–5 min):** Players earn ~90–125 CR from one short run (plus 90–200 CR from Daily Shift Memos) — **enough to buy the M-79 "Stampede" Shotgun (150 CR) on Day 1**.
- **Balanced Long-Term Goals:** All 6 new guns total **2,240 CR**, sitting comfortably alongside existing upgrades (3,555 CR total), camos (1,160 CR), and operators (120–550 CR) — no painful grind wall, and always something fun to save for across Tapes 01–05.
- **Daily Shift Memos Tie-In:** Add playful gun goals (e.g., *"Get 10 Shotgun kills"* or *"Land 8 Sidearm headshots"*) to nudge players to explore their new arsenal.
- **Clean Armory Layout:** Add a crisp **LOADOUT / GUNS** tab alongside **ARMORY** (upgrades & camos), **OPERATORS**, **SHIFT MEMOS**, and **TAPE CASES**. Show your **Primary**, **Secondary**, and **Utility** slots on top, and a tidy card rack below — each card limited to *Name · Role · 1 funny line · 2–3 tiny pips · Equip / Buy / Try (AD)*.

---

## Priority 3 — Graphics Iteration (High Quality, Tiny Size, Clean Scaling)

### The Big Advantage
Right now, *Dustline Ops* already draws almost all of its own ground, wall, sky, and metal surfaces fresh inside the browser — which means **huge visual upgrades add practically zero extra download size** (keeping the game lightweight and fast-loading on every portal).

### Why It Currently Looks Flatter Than It Can
- **No grounded shading:** Crates, barrels, sandbags, walls, and soldiers sit on the ground without soft dark grounding shadows underneath them, making objects feel slightly "pasted on."
- **Daytime sky reused at night:** **Midnight Raid** currently looks like a darkened blue day sky with daytime clouds — no real starfield or moon glow!
- **Sandstorm lacks physical drama:** **Red Sandstorm** mostly relies on thick orange fog rather than blowing sheets of dust, fluttering cloth, and a hazy dimmed sun.
- **Surfaces could feel much richer:** Walls, concrete slabs, corrugated steel, and wood can show stronger wear, sharper painted markings, sun-bleached edges, and clearer contrast between dusty matte concrete and sunlit metal.
- **Weak difference between High, Medium, and Low:** Currently the quality toggle barely shifts the overall look beyond shadow crispness and a couple of small lamps.

### 3A. Four Iterative Visual Passes (What We Will Add)

#### Pass A — Grounding, Surface Richness & Compound Wear
- **Soft Grounded Contact Shading:** Add subtle dark grounding rims underneath buildings, walls, crates, sandbags, barrels, parked props, and soldiers' feet so everything feels heavy and planted in the desert dust.
- **Richer Sun-Baked Materials:** Deepen surface contrast across concrete, brick, sandbags, rusted steel, corrugated tin, and wood — dusty chalky matte areas right next to worn bright metallic edges that catch sunlight.
- **Storytelling Compound Details:** Add painted hazard stripes near doorways and ramps, faint tire tracks and oil stains on the central yard, scorched blast marks near barrels, stenciled 1979 sector numbers on concrete walls, and sagging overhead utility wires swaying gently between poles.
- **Distant Desert Horizon:** Surround the outer walls with layered, sun-faded desert ridge and dune silhouettes (plus a distant old radar dish/tower) so the outpost feels part of a huge remote wasteland rather than floating on a flat square.

#### Pass B — Make All 3 Maps Feel Unmistakably Different
- **Outpost Day (*Dustline*):** Crisp golden-hour desert sun with warm sunlit highlights and cool dusty blue-gray shadows (classic 1979 vintage film color feel), soft drifting sunlit dust motes in the courtyard, subtle ground heat-shimmer tone near hot tarmac, and wispy high clouds.
- **Midnight Raid:** A **true night sky** dotted with stars and a pale glowing moon casting crisp cool-blue rim light onto soldiers and rooftops; **warm pools of amber/tungsten doorway and watchtower lighting** so indoor corners and stairwells feel moody and readable; subtle glowing green/amber station windows so silhouettes pop cleanly against the dark.
- **Red Sandstorm:** Sweeping translucent **sheets of blowing rust-orange dust** racing across the ground, **fluttering/rattling flags and canvas tarps**, a dimmed burning-orange sun disk barely punching through the haze, and an extra-dramatic live swirl when **Tape 05 transitions at Wave 5**.

#### Pass C — Punchier Combat Juice & Weapon Presentation
- **Brighter, Grounded Weapon Lighting:** Make your held gun pick up the actual warmth of the map around you (golden glint on Day, cool moonlight rim + warm lamp glint on Night, dusty orange sheen in Sandstorm) so the new 1979 wood, steel, bakelite, and glowing vacuum tubes look genuinely tactile in first person.
- **Richer Impact & Muzzle Drama:** Warmer sunlit muzzle flashes that briefly illuminate nearby walls/hands, lingering thin wisps of gunsmoke rising from barrels after long bursts, kicking sand puffs behind sliding boots and bullet strikes, bright spark arcs off metal crates, and soft amber glass glint on scopes.
- **Cleaner Enemy Readability:** Keep enemy silhouettes instantly readable in all 3 atmospheres (subtle rim separation in Night and Sandstorm so tough visuals *never* hide an attacker).

#### Pass D — True 3-Tier Quality Ladder (High / Medium / Low)

| Visual Feature | **HIGH** *(Modern PCs / Macs)* | **MEDIUM** *(Everyday Laptops)* | **LOW** *(4 GB Chromebooks & Phones)* |
| :--- | :--- | :--- | :--- |
| **Image Crispness** | Razor-sharp native resolution | Clean balanced crispness | Smooth lightweight resolution |
| **Shadows** | Crisp detailed sun shadows + full soft contact grounding | Medium shadows + key contact grounding | Lightweight fake grounding blobs under soldiers/props (zero stutter!) |
| **Sky & Horizon** | Full stars/moon, layered drifting clouds, distant ridges, heat/sun glow | Stars/moon, simple drifting clouds, distant ridges | Clean atmospheric sky gradient, simple moon/sun, horizon silhouettes |
| **Weather & Dust** | Full blowing sand sheets, floating sunlit motes, fluttering cloth, barrel smoke | Moderate dust/sand particles & light smoke | Light atmospheric tint + minimal wind streaks (keeps clear sightlines) |
| **Lamps & Glows** | All warm doorway/tower lamp pools + bright soft glare on sun/metal/tubes | Key landmark lamps + gentle flare accents | Baked warm window/lamp glow colors with no heavy extra lights |
| **Combat Effects** | Full tracers, sparks, smoke wisps, scorch marks, muzzle wall flash | Balanced sparks, tracers, shorter smoke | Clean readable tracers, hit flashes & muzzle pop |
| **Target Feel** | *Rich, cinematic 1979 film look* | *Warm, sharp, dependable* | *Crisp, fast, readable — never ugly* |

### 3B. Iterative "Look & Tune" Loop (No One-And-Done Guesswork)
Instead of guessing values once and calling it finished, we'll run **repeated visual review rounds**:
1. Capture side-by-side screenshots from the same camera angles across **Day**, **Midnight Raid**, **Red Sandstorm**, **Main Menu**, and **First-Person Gun View**.
2. Inspect all three presets (**High**, **Medium**, **Low**) side by side — checking contrast, groundedness, gun readability, and enemy visibility.
3. Critique what still looks flat, washed out, too dark, or cluttered → adjust lighting warmth, wear, dust density, and contact shading → re-capture and compare again until **High** genuinely turns heads and **Low** still looks cohesive and intentional.

---

## Cross-Cutting Layer — Clinical "Dopamine Bomb" & Stamp Cascade Feel

> **Core Principle (Why *Not* Neon Rainbow Chaos):** Brain science shows constant loud rainbow stimulation quickly triggers **sensory numbness** — when everything screams, nothing feels special. Real dopamine spikes fire hardest on **contrast, surprise, rising escalation, and tight impact loops**. Our calm, sun-bleached **1979 Desert Radar Bureau** world makes every high-energy burst hit *harder* than generic neon shooters.

### The 85/15 Color-Blast Rule
- **85% Calm Stage:** Warm desert sand, chalky concrete, olive drab, bakelite brown, and manila paper.
- **15% Explosive Reward Pops:**
  - **Normal Hit:** Crisp white/manila tick + brass spark.
  - **Headshot / Crit:** Oversized **gold-amber** number with dark ink outline + sharp crosshair ring.
  - **Kill Burst:** **Vermilion red** stamp flash + shredded paperwork & sparks bursting off the target.
  - **Armor / Shield / Special Break:** Electric **phosphor-teal** (classic glowing radar blip).
  - **Rare Field Drops:** Tall **amber or teal radar-beam pillar** + bouncing physical drop spawn.
  - **Boss Phase:** Warm amber screen-edge alert + booming klaxon + bold outline keeping the boss unmistakable through smoke and dust.

### Signature Momentum System: **Stamp Cascade ("Bureau Overdrive")**
Chaining kills inside a shrinking **amber fuse bar** under the crosshair climbs 5 tiers of speed, sound, and spectacle:
1. **`FILED` (×1)** — Clean crisp ink tick.
2. **`APPROVED` (×2)** — Subtle golden rim flash, faster score pops.
3. **`REDACTED` (×3)** — **Phosphor-teal** flare, slight speed-pull camera feel, extra flying brass.
4. **`OVERTIME` (×4)** — Heavy mechanical stamp thud, warm amber edge glow, punchier bass pulse in the music.
5. **`CLASS-A INCIDENT` (×5+)** — Full **Bureau Overdrive**: brief micro-freezes on crits, glowing CRT pulse, diagonal vermilion stamps slamming across kill popups, and a cash-register wave-clear payoff.

**Rotating Deadpan Kill Callouts:**
- *Headshot:* `PAPERWORK EXPEDITED`, `NOTARIZED`, `WRONG DEPARTMENT`
- *Multi-kill:* `BULK FILING`, `RED-TAPE SWEEP`, `AUDIT COMPLETE`
- *Heavy / Close:* `RETURN TO SENDER`, `SHREDDED`, `OUT FOR LUNCH`
- *Boss Down:* `BUDGET CUT`, `DEMOTED`, `CASE CLOSED`

### Top 12 Instant "Dopamine Bomb" Upgrades (Ranked by Thrill Per Effort)
1. **Multi-kill pitch-climbing sound ladder + shrinking crosshair combo fuse:** Double, Triple, and Fury kills climb higher in pitch and punch with typewriter *clack-bell*, bass thump, and vermilion stamp-slam.
2. **Headshot "Helmet Pop" burst + phosphor-amber crosshair flare:** Flying helmet/visor sparks, amber flare ring around the crosshair, and a bright brass chime over the *dink*.
3. **Kill micro-punch & brief hit-freeze:** Subtle camera nod + razor-thin warm vignette blink on every kill; short weighty freeze (0.04–0.08 s — never slow enough to feel like lag) on sniper and boss takedowns.
4. **Boss Death Finale:** Brief slow-mo breath, dust/ember shockwave, giant vermilion `TERMINATED` rubber stamp dead-center, tape-stop warble + brass chord sting, and a small fountain of glowing supply crates.
5. **Wave Clear Fanfare + Ammo Refill *Ka-Chunk*:** 3-note retro brass/radar chord, quick CRT scanline flash, and heavy magazine-lock sound before the Requisition Slips slide in.
6. **"ONE KILL AWAY" Streak Tension & Call-In Punch:** Pulsing amber relay tick at 1 kill from UAV/Stim/Airstrike; radial radar sweep flash on UAV; static burst + red flare marker on Airstrike.
7. **Field Drop Pickup Burst & Expiry Countdown Ticks:** Spark burst + brief colored border flash on pickup, plus urgent relay ticks in the final 3 seconds of `2× SCORE` or `OVERCHARGE`.
8. **Enemy Death Differentiation:** Heavy Juggernauts shower chipped steel plates and slam the dirt with a sub-bass thud; Rushers stumble harder forward; every fall kicks up desert dust.
9. **Purchase / Unlock / Perk "Bureau Stamp":** Buying a gun, camo, operator, tape, or picking a perk triggers a crisp typewriter *ding* + heavy rubber-stamp thump + quick amber flash on the card.
10. **Match Start "Tape Engaged" Snap:** Deploying fires a fast cassette *clack-whir*, automatic gun bolt-rack, and split-second CRT warm-up flash straight into targets already in your sightline.
11. **Last-3-Rounds Metallic Ping & Reload Complete Blink:** Sharper metallic tone on the final 3 bullets, distinct brass *ping* on empty, and a crisp amber blink + lock-in click when reload finishes.
12. **Death "Tape Stop" & Redeploy "Rewind Zip":** Dying warbles the audio down like a cassette stopping + CRT edge snap; Redeploy plays a snappy half-second tape-rewind zip straight back into combat (<1 second retry).

### Target Thrill Rhythm (Ages 13–24, 3–5 Min Browser Sessions)
- **First target in sight:** **3–5 seconds** after clicking Deploy.
- **First juicy kill payoff:** **Under 15 seconds**.
- **Micro-feedback ticks (hits, sparks, dust, brass):** Every **0.5–2 seconds** in combat.
- **Standard kill payoff:** Every **6–12 seconds**.
- **Surprise "Dopamine Bomb" spike (multi-kill, crit pop, jackpot crate, boss break):** Every **25–45 seconds** — alternating with **5–10 second breathers** (wave-clear ammo *ka-chunk*, deadpan radio joke, or Requisition Slip pick) so players stay thrilled instead of exhausted.
- **Retry / Redeploy + "Just One More" Hook:** **Under 1 second** back into action, plus **1–2 honest near-completion goals** on the end dossier (e.g., *"2 kills from unlocking M-79 Stampede"*).

---

## Decisions Needed Before Starting

1. **Where to start first:** **Priority 1 (Audio + Voices + Music)** *(recommended)*, or **Priority 2 (Weapons + Loadouts + Gun Shop)** first while generating voices in parallel.
2. **Voice recording scope:** Start with **Phase 1 (~83 lines: Tape 01 + active gameplay quips + Tape 02 intro + TDM endings)** before voicing Tapes 02–05.
3. **Loadout rule & legacy sniper:** Confirm **2 Guns (Primary + Secondary) + Utility** and keeping **SR-24 Recon free** alongside the new free **S-19 "Notary"** starter sidearm.
4. **Weapon Mods:** Include the **3 simple slots (Mag / Sight / Barrel)** per gun, or launch purely with the **10 distinct guns + gun shop** first.

---

## How We'll Verify Every Upgrade (Plain-English Checklist)
- **Audio & Voices:** Confirm every Tape 01 line plays on cue without cutting off unfairly, music smoothly ducks under jokes and shifts on **Tape 05 Wave 5**, all 4 volume sliders work and save, muted Chromebook play still reads clearly with captions, and initial game load stays fast.
- **Weapons & Shop:** Play through Tape 01–03 and 4v4 TDM verifying 2-gun swapping feels snappy, shotgun shell-by-shell reload interrupts cleanly, ammo pickups create real tension, mid-match TDM respawn swaps work, first gun unlock happens in Session 1, all camos tint cleanly, and mobile tap controls stay uncluttered.
- **Graphics:** Side-by-side visual review across **Day, Midnight Raid, and Red Sandstorm** on **High, Medium, and Low**, plus desktop and phone views, confirming clear enemy visibility, grounded objects, dramatic storm/night mood, zero visual glitches, and tiny download size.
- **Dopamine Feel:** Verify first kill payoff lands under 15 seconds, multi-kill audio visibly climbs in pitch with the crosshair fuse bar, headshots pop distinctly, boss deaths trigger the finale stamp + shockwave + crate shower, breathers prevent sensory fatigue, and Redeploy returns to action in under 1 second.
- **Documentation & Builds:** Keep `README.md` and the story/design guides updated on every push, and confirm clean builds for default web, CrazyGames, and Poki.
