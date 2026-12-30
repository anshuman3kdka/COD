/**
 * Dustline Ops — Centralized 1979 Cassette-Futurism Radio Quip Bank
 * - Zero lore dumps, every line <= 12 words, PEGI-12 / Poki-safe.
 * - Distinct namespaces: scorestreaks.overcharge (COMBAT STIM) vs. drops.insta_kill (OVERCHARGE drop).
 */

export const QUIPS = {
  boss: {
    intro: [
      'Testing, testing. Your shift has been terminated.',
      'Outpost Dustline is now under new management.',
      'Please hold while I disconnect your signal.',
    ],
    introGold: "Hey! That's my archival copy! Give it back!",
    halfHp: [
      'HR is going to hear about this.',
      "Stop shooting the dish. It's leased.",
      "Rude. That armor was waxed in '79.",
    ],
    enraged: [
      'Fine! Switching to AM frequency and bad manners.',
      'Overclocking the tubes. Stand clear, interns.',
      'Dead air? Not on my payroll!',
    ],
    defeat: [
      'Signal severed... wait. Why is the tape still spinning?',
      'Keep the gold tape. It skips anyway.',
      "We'll fix it in the rerun.",
    ],
    wave10Return: [
      'Miss me? I pressed a B-side.',
      'Back by unpopular demand. Roll tape.',
      'Rewind complete. Same policy, louder speakers.',
    ],
  },

  survival: {
    waveStart: {
      1: "Clock in, Operator. Radar's humming, coffee's lukewarm.",
      2: "Reel speed doubled. Hostiles didn't get the memo.",
      3: 'Overwatch on the Watchtower. Mind your head.',
      4: 'Bakelite armor deployed. Mind the heavy static.',
      5: 'SIDE A COMPLETE. Management is leaving the booth.',
      loop: [
        'Looping Side B. Hostiles packed extra batteries.',
        'Encore wave. Try not to scratch the reel.',
        'Overtime authorized. No extra hazard pay.',
      ],
    },
    waveClear: {
      1: 'Warmup logged. Nobody tripped over a cable.',
      2: 'Clean sweep. Dustline stays on the air.',
      3: 'Signal crisp. Storm wall rolling in soon.',
      4: "Deck's clear. Someone important just hit Record.",
      5: 'Tape stopped. Take a perk and breathe.',
      loop: [
        'Still broadcasting. Somehow.',
        'Outpost intact. Insurance agent is stunned.',
        "Rack up a perk. Next track's louder.",
      ],
    },
  },

  tdm: {
    lobby: [
      'Tuning frequencies... syncing 8 operators.',
      'Checking tape tension. Almost live.',
      'Matchmaking via carrier pigeon. Stand by.',
    ],
    start: [
      '4 minutes on the reel. First to 35 keeps the dish.',
      'Tape rolling! Cyan are friends. Red are paperwork.',
      '4v4 live. Try not to dent the radar dish.',
    ],
    alphaLead: [
      "Alpha on top. Signal's crystal clear.",
      'Lead flipped. Keep the reel spinning.',
    ],
    bravoLead: [
      'Bravo stole the dial. Take it back.',
      'Down on points. Crank the volume.',
    ],
    tied: ['Dead even. Somebody break the tie.'],
    victory: [
      'SIDE A SECURED. Outpost belongs to Alpha.',
      "Winner! You're on the company reel.",
      'Bravo silenced. Nice tape, Operator.',
    ],
    defeat: [
      'Signal lost. Blame the desert wind.',
      'Bravo kept the reel. Flip the tape and rematch.',
      'Rough broadcast. Better audio next take.',
    ],
    draw: [
      'Split decision. Both squads sign the dish.',
      'Tie game. Tape ran out before anyone won.',
    ],
  },

  // Scorestreaks keyed by SCORESTREAKS IDs in src/config.js
  scorestreaks: {
    uav: [
      'UAV overhead. Smile for the phosphor screen.',
      'Radar sweep live. Nowhere left to lurk.',
      'Pinging every boot in the sand.',
    ],
    overcharge: [
      'Combat Stim injected. Tastes like static and lime.',
      "Overclocked! Don't blink or vibrate.",
      'Caffeine budget exceeded. Go win something.',
    ],
    airstrike: [
      'Airstrike inbound. Clear the patio.',
      'Special delivery from the desert skies.',
      "Hold your ears—actually, it's too late.",
    ],
  },

  // Field Drops keyed by DROP_DEFS IDs in src/drops.js (separate namespace from scorestreaks.overcharge)
  drops: {
    ammo: 'Mag topped. Frag tucked.',
    medkit: 'Duct tape & mint. Good as new.',
    double_pts: '2× Score! Act busy.',
    insta_kill: "Overcharge! Everything's paper.",
  },

  skins: {
    cassette_tech: ['Side A for work. Side B for firefights.', 'CRT visor clean. Spare mixtape secure.'],
    reel_breacher: ['Lockpicks are slow. Boots are faster.', 'Knock knock. Never mind.'],
    radar_ghost: ["You heard a ping? Wasn't me.", "Static's my favorite cologne."],
    survey_marksman: ["Wind's east. Target's standing still.", 'One tripod. One click. Done.'],
    bakelite_heavy: ["Built like a toaster from '79.", 'Dents add character.'],
    station_director: ["Mind the trench coat. It's archival.", 'Consider this your exit interview.'],
    desert_cosmonaut: ["Ground control said it'd be sunny.", 'Still beats lunar dust.'],
    midnight_signal: ['Green tubes on. Lights off.', "Don't hum. I can hear your fillings."],
    sandstorm_hazmat: ['Red dust smells like burnt toast.', 'Fresh filter, fresh trouble.'],
    gold_master_tape: ['First pressing. Do not fold.', 'Shines bright enough to jam radar.'],
  },

  weapons: {
    m4a1: 'Reliable as a dial tone.',
    mp7: '920 RPM of polite disagreement.',
    m24: 'Long-distance customer service.',
  },

  mapIntro: {
    dustline: 'Dish is spinning on its own again. Clock in.',
    night: "Power's out. The tape deck isn't. Keep moving.",
    sandstorm: "Visibility: zero. Static: loud. Somebody's still broadcasting.",
  },

  gamertags: {
    on_trackpad: 'Wait, was that really on a trackpad?',
    lagging_irl: 'Connection reset by desert wind.',
    static_tv: 'Adjust the rabbit ears and try again.',
    zero_ping: 'Plugged straight into the radar mast.',
    fps_drop: 'Frames borrowed from next Tuesday.',
  },

  easterEggs: {
    incidentSign5: 'STOP SHOOTING THE SIGN',
    dtmfComplete: 'Voicemail full. Leave a beep after the explosion.',
    cosmonautNight: "Wait. This isn't Mare Tranquillitatis.",
    hazmatSandstorm: 'Filter check: 100%. Smug check: 100%.',
    nonHazmatSandstorm: 'Dust in the respirator. Pack a spare filter.',
    idleMenu: 'Still recording... press Play, Operator.',
  },

  rankTitles: [
    'TEMP',
    'TAPE RUNNER',
    'SIGNAL TECH',
    'DISH AUDITOR',
    'NIGHT AUDITOR',
    'REEL KEEPER',
    'STATIC HANDLER',
    'TAPE ARCHIVIST',
    'CHIEF ARCHIVIST',
    'DIRECTORATE',
  ],
};

const _lastIdx = new Map();

/**
 * Picks a line from a string or array pool with per-key anti-repeat.
 */
export function pickQuip(pool, key = 'default') {
  if (!pool) return '';
  if (typeof pool === 'string') return pool;
  if (!Array.isArray(pool) || pool.length === 0) return '';
  if (pool.length === 1) return pool[0];

  const prev = _lastIdx.has(key) ? _lastIdx.get(key) : -1;
  let idx = Math.floor(Math.random() * pool.length);
  if (idx === prev) {
    idx = (idx + 1 + Math.floor(Math.random() * (pool.length - 1))) % pool.length;
  }
  _lastIdx.set(key, idx);
  return pool[idx];
}

/**
 * Passive clearance stamp for Operator Rank 1–99 (zero UI bloat).
 */
export function getRankTitle(rank = 1) {
  const r = Math.max(1, Math.floor(Number(rank) || 1));
  const tier = Math.min(QUIPS.rankTitles.length - 1, Math.floor((r - 1) / 10));
  return QUIPS.rankTitles[tier];
}
