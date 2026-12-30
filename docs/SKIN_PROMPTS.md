# Dustline Ops — 10 Cassette-Futurism Skin Turnaround Prompts (Nano Banana)

> **Theme:** 1979 Cassette-Futurism Desert Radar Base (*Outpost Dustline* — Day / Midnight Raid / Red Sandstorm)  
> **Output:** Exactly **10 images** — **1 image per skin**, each containing **Front + Side + Back** profiles on one wide sheet.  
> **Recommended Aspect Ratio:** `16:9` (gives plenty of room for 3 full-body views side by side without cropping boots or antennas).  
> **Target Rig:** `src/characterRig.js` (`1.82m` standardized humanoid, `+Y` up, 9 material slots, toggleable parts, 11 attachment sockets).

---

## Global Consistency Rules (Built Into Every Prompt)
- **Layout:** Left = Front view, Center = Left-Side Profile, Right = Back view, all aligned on the exact same ground line and height scale.
- **Pose:** Neutral standing A-pose, feet flat and shoulder-width apart, arms slightly away from the torso, **no weapon held** so chest/back armor and pouches stay 100% readable for 3D replication.
- **Geometry style:** Stylized, chunky, low-poly-friendly tactical shapes (beveled plates, cylinders, boxes, rounded domes) — easy to recreate cleanly in Three.js and fast on 4GB Chromebooks.
- **Background:** Flat, uniform mid-grey studio background (`#808080`), soft even studio lighting, subtle ground contact shadow, **zero text, zero letters, zero logos, zero watermarks**.

### Faction Palette Reference (for later 4v4 TDM auto-recoloring)
- **Alpha (Station Crew — Friendly):** Cream/off-white vinyl, slate-teal armor, cyan-blue CRT glow
- **Bravo (Rogue Signal — Enemy):** Burnt-orange/ochre vinyl, dark-brown bakelite armor, amber/red CRT glow

---

## Core 6 Role Silhouettes (Cover Every Survival & TDM Bot)

### 1. Cassette Tech — `rifleman` / `support`
- **Save as:** `01_cassette_tech.png`
- **Rig spec:** `scale: 1.00`, `buildScale: 1.00` | **Parts:** all visible | **Sockets:** `head`, `chest`, `back`
- **Key palette:** Cream vinyl `#d8d0be`, slate-teal plates `#3b5d6b`, dark-brown bakelite gear `#3e2f24`, glowing amber CRT visor `#ff9d2e`

```text
1979 cassette-futurism desert tactical operator character turnaround sheet, showing three full-body views side by side on a single level ground line: FRONT view on the left, SIDE PROFILE view in the center, and BACK view on the right. "Cassette Tech" standard field operator, 1.82m athletic proportions, neutral standing A-pose with feet flat and arms slightly angled out, holding no weapon. Wearing a matte cream off-white vinyl utility jumpsuit with ribbed knee and elbow joints, dusty slate-teal beveled chest and back plate carrier with three chunky front mag pouches, dark-brown molded bakelite belt, knee pads, gloves, and thick-soled lace-up desert combat boots. Rounded slate-teal retro tactical helmet with dark comms ear cups, chinstrap, jaw respirator mask, and a boxy glowing amber CRT visor screen across the eyes. On the back: a chunky beige-and-brown cassette-deck radio backpack with visible tape reels, analog rocker switches, and one tall thin whip antenna rising from the left shoulder. Styled with clean, chunky, beveled low-poly-friendly shapes suitable for a 3D browser FPS. Flat uniform mid-grey studio background, even neutral lighting, subtle contact shadows under boots, crisp high-contrast silhouette, no text, no labels, no numbers, no watermarks.
```

---

### 2. Reel Breacher — `rusher`
- **Save as:** `02_reel_breacher.png`
- **Rig spec:** `scale: 0.96`, `buildScale: 0.94` | **Parts:** hide `nvgMount`, `plateBack` | **Sockets:** `head`, `back`, `leftThigh`, `rightThigh`
- **Key palette:** Charcoal-slate vinyl `#363c42`, burnt-orange armor/trim `#c9542b`, dark rubber boots `#201e1c`, red-orange glowing goggles `#ff4a2e`

```text
1979 cassette-futurism desert tactical operator character turnaround sheet, showing three full-body views side by side on a single level ground line: FRONT view on the left, SIDE PROFILE view in the center, and BACK view on the right. "Reel Breacher" fast agile rusher, compact 1.75m lean athletic build, neutral standing A-pose with feet flat and arms slightly angled out, holding no weapon. Wearing a matte charcoal-slate fitted vinyl undersuit with bold burnt-orange shoulder trim, orange knee pads, and orange stripe cuffs. Compact lightweight burnt-orange chest rig with slim utility pouches and a dark-brown bakelite belt. Rounded charcoal tactical helmet with no NVG mount, chunky dark comms ear cups, dark ribbed lower-face mask, and oversized twin round flipped-goggle visor lenses glowing bright red-orange. Compact twin cylindrical mini-tape canisters mounted vertically on the back with orange retaining straps and twin thigh tape pouches. Chunky thick-soled black-brown rubber boots. Clean, stylized, beveled low-poly-friendly geometry suitable for a 3D browser FPS. Flat uniform mid-grey studio background, even neutral lighting, subtle contact shadows under boots, bold high-contrast silhouette, no text, no labels, no numbers, no watermarks.
```

---

### 3. Radar Ghost — `flanker`
- **Save as:** `03_radar_ghost.png`
- **Rig spec:** `scale: 0.98`, `buildScale: 0.96` | **Parts:** hide `helmet`, `pack`, `nvgMount` | **Sockets:** `head`, `back`, `rightShoulder`
- **Key palette:** Warm olive-grey fabric/vinyl `#555b50`, dark bakelite chest/pads `#2d2622`, matte tan scarf/hood `#b69f78`, cyan-teal glowing slit visor `#2fd4c6`

```text
1979 cassette-futurism desert tactical operator character turnaround sheet, showing three full-body views side by side on a single level ground line: FRONT view on the left, SIDE PROFILE view in the center, and BACK view on the right. "Radar Ghost" slim stealth flanker, 1.78m agile build, neutral standing A-pose with feet flat and arms slightly angled out, holding no weapon. No hard helmet; instead wearing a structured desert-tan matte vinyl radio hood and high collar tucked over a dark bakelite lower-face mask, chunky retro over-ear headset with a short stub antenna on the right side, and a sleek horizontal glowing cyan-teal slit visor. Matte olive-grey fitted tactical jumpsuit with dark-brown bakelite lightweight chest straps, slim armored shoulder caps with teal accent strips, compact knee pads, fingerless dark gloves, and sleek lace-up desert boots. No bulky backpack; back features a flat slim radar transponder harness with a small coiled cable and battery pack. Clean, stylized, chunky low-poly-friendly geometry suitable for a 3D browser FPS. Flat uniform mid-grey studio background, even neutral lighting, subtle contact shadows under boots, crisp high-contrast silhouette, no text, no labels, no numbers, no watermarks.
```

---

### 4. Survey Marksman — `marksman` / `sniper`
- **Save as:** `04_survey_marksman.png`
- **Rig spec:** `scale: 0.99`, `buildScale: 0.96` | **Parts:** hide `pack`, `nvgMount` | **Sockets:** `head`, `chest`, `leftShoulder`, `rightShoulder`, `back`
- **Key palette:** Sand-tan canvas/vinyl `#a8936e`, olive-drab armor `#48503f`, rust-orange accent strips `#c96b2b`, amber telephoto monocle `#ffb42e`

```text
1979 cassette-futurism desert tactical operator character turnaround sheet, showing three full-body views side by side on a single level ground line: FRONT view on the left, SIDE PROFILE view in the center, and BACK view on the right. "Survey Marksman" long-range desert sniper, 1.80m lean build, neutral standing A-pose with feet flat and arms slightly angled out, holding no weapon. Wearing a matte sand-tan desert utility jumpsuit, an asymmetrical cropped olive-drab canvas-and-vinyl poncho drape over the shoulders and upper back with rust-orange trim, slim olive chest harness with rangefinder pouch, leather-brown thigh strap pouch, knee pads, and rugged desert boots. Headgear: wide-brimmed retro desert sun-visor helmet in olive-drab with side comms cups, beige fabric neck flap at the back, dark jaw mask, and a distinctive glowing amber telephoto cylindrical monocle optic mounted over the right eye on a dark visor frame. Slim flat leather field satchel and folded tripod cylinder strapped diagonally across the back. Clean, stylized, chunky low-poly-friendly geometry suitable for a 3D browser FPS. Flat uniform mid-grey studio background, even neutral lighting, subtle contact shadows under boots, high-contrast silhouette, no text, no labels, no numbers, no watermarks.
```

---

### 5. Bakelite Heavy — `heavy` / `anchor`
- **Save as:** `05_bakelite_heavy.png`
- **Rig spec:** `scale: 1.12`, `buildScale: 1.18` | **Parts:** all visible | **Sockets:** `head`, `chest`, `back`, `leftShoulder`, `rightShoulder`
- **Key palette:** Olive-drab heavy suit `#464b3b`, glossy dark-brown bakelite armor `#3b261c`, mustard-yellow hazard collar/trim `#d9a426`, warm amber slit visor `#ffaa22`

```text
1979 cassette-futurism desert tactical operator character turnaround sheet, showing three full-body views side by side on a single level ground line: FRONT view on the left, SIDE PROFILE view in the center, and BACK view on the right. "Bakelite Heavy" armored juggernaut, imposing 2.04m broad-shouldered muscular build, neutral standing A-pose with feet flat and arms slightly angled out, holding no weapon. Wearing a thick matte olive-drab quilted heavy suit beneath oversized chunky glossy dark-brown molded bakelite armor plates: massive boxy shoulder pauldrons with mustard-yellow hazard stripe tabs, a thick rounded mustard-yellow blast collar around the neck, heavy riveted front chest plate featuring two small recessed circular analog dial gauges, wide armored belt with buckle, heavy thigh plates, bulky knee guards, and wide armored steel-toe boots. Heavy domed olive-and-brown helmet with reinforced rim, ear armor, sealed lower jaw guard, and a narrow recessed horizontal visor glowing warm amber. On the back: a bulky twin-tank olive-and-brass oxygen backpack with chunky pressure valves and mustard warning stripes. Clean, stylized, chunky beveled low-poly-friendly shapes suitable for a 3D browser FPS. Flat uniform mid-grey studio background, even neutral lighting, subtle contact shadows under boots, unmistakable heavy silhouette, no text, no labels, no numbers, no watermarks.
```

---

### 6. Station Director — `boss` (`WARLORD`)
- **Save as:** `06_station_director.png`
- **Rig spec:** `scale: 1.24`, `buildScale: 1.24` | **Parts:** all visible | **Sockets:** `head`, `chest`, `back`, `leftShoulder`, `rightShoulder`
- **Key palette:** Vintage cream armor coat `#dfd6c3`, deep crimson armor/epaulets `#7d2024`, brushed brass/gold trim `#d4a23c`, glowing amber-gold aviator visor `#ffc43d`

```text
1979 cassette-futurism desert tactical operator character turnaround sheet, showing three full-body views side by side on a single level ground line: FRONT view on the left, SIDE PROFILE view in the center, and BACK view on the right. "Station Director" commander boss, towering 2.25m broad-shouldered heroic-villain silhouette, neutral standing A-pose with feet flat and arms slightly angled out, holding no weapon. Wearing a regal retro-industrial cream vinyl armored trench torso and deep crimson chest/back plates trimmed in brushed brass-gold edging, heavy crimson shoulder pauldrons with gold commander bar stripes, dark-brown leather-and-brass utility belt, crimson forearm bracers, reinforced knee armor, and tall heavy brass-buckled combat boots. Distinctive domed cream-and-crimson command helmet with wide brushed-gold rim, armored comms ear cups, dark respirator jaw plate, and sweeping gold-rimmed aviator visor glowing bright amber-gold. On the back: an ornate retro broadcast-command backpack featuring a chunky miniature parabolic dish, vacuum-tube amber glow cylinder, and twin brass radio antennas. Clean, stylized, chunky beveled low-poly-friendly geometry suitable for a 3D browser FPS. Flat uniform mid-grey studio background, even neutral lighting, subtle contact shadows under boots, commanding silhouette, no text, no labels, no numbers, no watermarks.
```

---

## +4 Collectible / Progression & Player-Flex Skins

### 7. Desert Cosmonaut — *Hero Mascot / Credit Shop*
- **Save as:** `07_desert_cosmonaut.png`
- **Rig spec:** `scale: 1.00`, `buildScale: 1.05` | **Parts:** hide `helmet`, `nvgMount`, `jawMask` | **Sockets:** `head`, `chest`, `back`
- **Key palette:** International burnt-orange vinyl `#d95b26`, off-white hard chest rig `#e6e1d5`, brushed brass rings/tanks `#c29b45`, reflective gold-amber bubble dome `#ffbb44`

```text
1979 cassette-futurism desert tactical operator character turnaround sheet, showing three full-body views side by side on a single level ground line: FRONT view on the left, SIDE PROFILE view in the center, and BACK view on the right. "Desert Cosmonaut" iconic retro space-age operator, 1.82m sturdy athletic build, neutral standing A-pose with feet flat and arms slightly angled out, holding no weapon. Wearing a bright matte international burnt-orange ribbed pressure jumpsuit with off-white reinforced shoulder yoke, chunky off-white hard-shell chest control box with three colored analog buttons and tiny gauge, thick brushed-brass neck ring, wide dark belt, ribbed knee cuffs, thick white-trimmed gauntlets, and chunky rounded orange-and-grey moon-combat boots. Headgear: full rounded retro cosmonaut bubble-dome helmet with white outer shell, brushed-brass collar clamp, and a large curved reflective gold-amber glass faceplate visor. On the back: a boxy off-white life-support backpack housing twin vertical brushed-brass oxygen tanks with curved dark rubber hoses. Clean, stylized, chunky beveled low-poly-friendly shapes suitable for a 3D browser FPS. Flat uniform mid-grey studio background, even neutral lighting, subtle contact shadows under boots, super high-contrast iconic silhouette, no text, no labels, no numbers, no watermarks.
```

---

### 8. Midnight Signal — *Unlock: `MIDNIGHT RAID`*
- **Save as:** `08_midnight_signal.png`
- **Rig spec:** `scale: 0.99`, `buildScale: 0.98` | **Parts:** all visible | **Sockets:** `head`, `chest`, `back`
- **Key palette:** Matte obsidian charcoal `#202428`, brushed gunmetal chrome `#707882`, dark leather gear `#1a1816`, phosphor-green NVG glow `#4dff88`

```text
1979 cassette-futurism desert tactical operator character turnaround sheet, showing three full-body views side by side on a single level ground line: FRONT view on the left, SIDE PROFILE view in the center, and BACK view on the right. "Midnight Signal" night-ops radar specialist, 1.80m athletic build, neutral standing A-pose with feet flat and arms slightly angled out, holding no weapon. Wearing a matte obsidian-charcoal stealth vinyl jumpsuit with brushed gunmetal-chrome ribbed chest plate, subtle chrome shoulder trim strips, three dark analog signal pouches on the waist, matte black elbow and knee armor, dark tactical gloves, and chunky black rubber-soled boots. Rounded matte charcoal retro helmet with dark ear cups, black jaw mask, and a distinctive chunky twin-tube 1979 night-vision goggle rig mounted on the brow glowing bright phosphor green. On the back: a compact matte-black signal-jammer pack with chrome cooling fins and a small glowing green power indicator bar. Clean, stylized, chunky beveled low-poly-friendly geometry suitable for a 3D browser FPS. Flat uniform mid-grey studio background, even neutral lighting, subtle contact shadows under boots, crisp stealth-with-glow silhouette, no text, no labels, no numbers, no watermarks.
```

---

### 9. Sandstorm Hazmat — *Unlock: `RED SANDSTORM` (Wave 3)*
- **Save as:** `09_sandstorm_hazmat.png`
- **Rig spec:** `scale: 1.01`, `buildScale: 1.06` | **Parts:** hide `nvgMount` | **Sockets:** `head`, `chest`, `back`
- **Key palette:** High-vis dusty mustard-yellow vinyl `#d4a82a`, matte charcoal-grey straps/plates `#343638`, dark rubber boots/gloves `#20201f`, bright amber-red visor `#ff6e26`

```text
1979 cassette-futurism desert tactical operator character turnaround sheet, showing three full-body views side by side on a single level ground line: FRONT view on the left, SIDE PROFILE view in the center, and BACK view on the right. "Sandstorm Hazmat" heavy-weather containment operator, 1.84m sturdy build, neutral standing A-pose with feet flat and arms slightly angled out, holding no weapon. Wearing a puffy matte high-visibility dusty mustard-yellow vinyl hazmat suit with charcoal-grey reinforced chest harness, dark matte shoulder caps, heavy charcoal belt with black buckle, reinforced dark grey knee pads, thick black rubber gloves, and heavy yellow-and-black storm boots. Sealed mustard-yellow rounded containment helmet blended with a chunky charcoal double-canister respirator mask covering the lower face and a wide curved dark visor glowing warm amber-orange inside. On the back: a chunky rectangular charcoal air-filtration canister pack with ribbed twin hoses looping up toward the sides of the helmet and subtle black-and-yellow hazard chevron trim. Clean, stylized, chunky beveled low-poly-friendly geometry suitable for a 3D browser FPS. Flat uniform mid-grey studio background, even neutral lighting, subtle contact shadows under boots, bold high-visibility silhouette, no text, no labels, no numbers, no watermarks.
```

---

### 10. Gold Master-Tape — *Unlock: Beat Wave 5 `WARLORD` (Trophy Flex)*
- **Save as:** `10_gold_master_tape.png`
- **Rig spec:** `scale: 1.02`, `buildScale: 1.02` | **Parts:** all visible | **Sockets:** `head`, `chest`, `back`, `leftShoulder`, `rightShoulder`
- **Key palette:** Satin ivory-cream suit `#e5dec9`, brushed desert-gold armor `#c99836`, matte obsidian trim `#1f1c18`, glowing crimson visor `#ff2e3a`

```text
1979 cassette-futurism desert tactical operator character turnaround sheet, showing three full-body views side by side on a single level ground line: FRONT view on the left, SIDE PROFILE view in the center, and BACK view on the right. "Gold Master-Tape" prestigious mastery trophy operator, 1.85m heroic athletic build, neutral standing A-pose with feet flat and arms slightly angled out, holding no weapon. Wearing a crisp satin ivory-cream tailored retro vinyl jumpsuit accented with matte obsidian side panels, gleaming brushed desert-gold front and back beveled armor plates, gold-edged shoulder pauldrons with crisp black stripe accents, obsidian belt with gold buckle, gold forearm guards, obsidian knee pads, and sharp ivory-and-gold combat boots. Rounded brushed-gold retro tactical helmet with obsidian ear cups, matte black sculpted jaw mask, gold NVG mount, and a fierce horizontal visor strip glowing bright crimson red. On the back: a sleek commemorative brushed-gold cassette master-reel backpack featuring two recessed black-and-gold spinning tape reels and a short stub gold antenna. Clean, stylized, chunky beveled low-poly-friendly geometry suitable for a 3D browser FPS. Flat uniform mid-grey studio background, even neutral lighting, subtle contact shadows under boots, prestigious flex silhouette, no text, no labels, no numbers, no watermarks.
```

---

## Handoff Checklist
Once you generate any or all of these 10 turnaround sheets:
1. Drop the image files here (keeping filenames `01_...` through `10_...` makes mapping instant).
2. I'll replicate each design into `src/skins.js` onto `characterRig.js` (material slots, part toggles, procedural `CanvasTexture` decals, and socket props) and hook up Alpha/Bravo TDM palettes.
