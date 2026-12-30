/**
 * Locked-in 200 anti-botty gamertags + Fisher-Yates infinite rotation deck.
 * Zero cliché AI names (no ShadowSniper99 / ProGamer123 / DarkWolf / Bot_01).
 */

export const GAMERTAGS = [
  'kairo',
  'notmilo',
  'soggy_fries',
  'vex.fps',
  'RohanK',
  'bink',
  'coldbrew4u',
  'tavi',
  'justin_b',
  '[K9] dante',
  'waffles7',
  'noahhh',
  'arjun_m',
  'pebble',
  'lagging_irl',
  'sora.gg',
  'drift',
  'toasty',
  'cerealguy',
  'meek',
  'kieran',
  'zayn04',
  'finnick',
  'lowbattery',
  'momo',
  'ravi_p',
  'skye',
  'two_left_thumbs',
  'jude',
  '[404] ren',
  'mango_l',
  'pixelate',
  'kobe_d',
  'brb_snack',
  'nico',
  'taco_tuesday',
  'ashleyy',
  'vick',
  'omar99',
  'halfasleep',
  'luka.s',
  'bean_juice',
  'daksh',
  'cody_r',
  'minty',
  'sami',
  'flatline',
  'krispy',
  'pablo_e',
  'jinxed',
  'nyx',
  '[SOL] kay',
  'tobias',
  'ramen_bowl',
  'elii',
  'dev_m',
  'quiet_kid',
  'spud',
  'hari',
  'glitched',
  'maxwell',
  'tea_time',
  'lucas_v',
  'kaito',
  'breadstick',
  'zuri',
  'no_scope_alan',
  'felix',
  'caffein',
  'yash',
  'clumsy',
  'benny_b',
  'nori',
  '[VTX] cole',
  'maddie',
  'pesto',
  'seth_w',
  'oops_sry',
  'ivan',
  'drowsy',
  'taro',
  'chloe.m',
  'rafa',
  'wifi_down',
  'owen',
  'kunal_s',
  'fizz',
  'gravy',
  'theo',
  'mayo_pls',
  'ari',
  'kabir',
  'skittlez',
  'ttv_bobby',
  'milo.fps',
  'emily_k',
  'ronin_t',
  'nachos',
  'haze',
  'diego_c',
  'crumb',
  'leo98',
  'sarah_j',
  'alt_tabbed',
  'vikram',
  'wren',
  '[NXT] josh',
  'ketchup',
  'gabe',
  'nina.r',
  'squish',
  'ajay',
  'breeze',
  'todd_fps',
  'mochi',
  'chris_p',
  'snooze',
  'hana',
  'dylann',
  'pickle_jar',
  'reza',
  'foster',
  'megan_l',
  'zero_ping',
  'samir',
  'kyla',
  'pancake',
  '[EVO] ty',
  'blake',
  'joey_m',
  'pluto',
  'isha',
  'crunchy',
  'nathan_b',
  'soda',
  'tessa',
  'karl',
  'noob_dad',
  'amir',
  'jade.x',
  'rory',
  'butter',
  'zack_t',
  'aditi',
  'slushy',
  'cole_h',
  'mimi',
  'on_trackpad',
  'faisal',
  'gwen',
  'toastyy',
  'ryan_k',
  'peony',
  '[OPS] vic',
  'alex_d',
  'dimsum',
  'trent',
  'kiara',
  'puddle',
  'mateo',
  'chico',
  'lilly_w',
  'static_tv',
  'nikhil',
  'evan',
  'cookie_r',
  'darius',
  'maya_s',
  'wobble',
  'jesse_p',
  'boba',
  'troy',
  'ananya',
  'mid_frag',
  'marco',
  'holly',
  'shawn_r',
  'jelly',
  '[ZRO] ian',
  'pranav',
  'talia',
  'spaghetti',
  'caleb',
  'nolan_g',
  'kiwi',
  'farhan',
  'zoe_k',
  'fps_drop',
  'oliver',
  'priya',
  'tater_tot',
  'eddie_v',
  'citrus',
  'sidd',
  'paige',
  'skip_leg_day',
  'graham',
  'tina_m',
  'lo_fi',
  'drew.gg',
];

function fisherYatesShuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function rollBotRank() {
  const r = Math.random();
  if (r < 0.72) return 3 + Math.floor(Math.random() * 24); // Lv 3–26 (common)
  if (r < 0.93) return 28 + Math.floor(Math.random() * 20); // Lv 28–47 (regular)
  return 48 + Math.floor(Math.random() * 8); // Lv 48–55 (rare veteran)
}

function rollPingProfile() {
  const r = Math.random();
  let pingBase;
  if (r < 0.62) pingBase = 22 + Math.floor(Math.random() * 31); // 22–52ms
  else if (r < 0.90) pingBase = 55 + Math.floor(Math.random() * 31); // 55–85ms
  else pingBase = 95 + Math.floor(Math.random() * 36); // 95–130ms
  return {
    pingBase,
    pingJitter: 3 + Math.random() * 6,
    pingPhase: Math.random() * Math.PI * 2,
  };
}

export class GamertagDeck {
  constructor(tags = GAMERTAGS) {
    this.source = Array.isArray(tags) && tags.length > 0 ? [...tags] : ['kairo'];
    this.deck = [];
    this.lastBatch = new Set();
    this._refill();
  }

  _refill(avoidSet = null) {
    const next = fisherYatesShuffle([...this.source]);
    // Push any tags from the immediately preceding match to the back so back-to-back repeats never occur.
    if (avoidSet && avoidSet.size > 0 && next.length > avoidSet.size * 2) {
      const fresh = [];
      const held = [];
      for (const t of next) {
        if (avoidSet.has(t)) held.push(t);
        else fresh.push(t);
      }
      this.deck = [...held, ...fresh]; // pop() takes from the end -> fresh first
    } else {
      this.deck = next;
    }
  }

  draw(count = 1) {
    const n = Math.max(0, Math.floor(count));
    const out = [];
    const currentBatch = new Set();
    for (let i = 0; i < n; i++) {
      if (this.deck.length === 0) {
        this._refill(new Set([...this.lastBatch, ...currentBatch]));
      }
      const tag = this.deck.pop();
      out.push(tag);
      currentBatch.add(tag);
    }
    this.lastBatch = currentBatch;
    return out;
  }

  createBotIdentity(team, archetype, overrideTag = null) {
    const gamertag = overrideTag || this.draw(1)[0];
    const ping = rollPingProfile();
    return {
      gamertag,
      team,
      archetype,
      rank: rollBotRank(),
      pingBase: ping.pingBase,
      pingJitter: ping.pingJitter,
      pingPhase: ping.pingPhase,
    };
  }
}

export function sampleBotPing(identity, elapsedSec = 0) {
  if (!identity) return 38;
  const base = identity.pingBase ?? 38;
  const jitter = identity.pingJitter ?? 5;
  const phase = identity.pingPhase ?? 0;
  const wave =
    Math.sin(elapsedSec * 0.85 + phase) * 0.6 +
    Math.sin(elapsedSec * 2.15 + phase * 1.7) * 0.4;
  return Math.max(11, Math.round(base + wave * jitter));
}

export const gamertagDeck = new GamertagDeck(GAMERTAGS);
