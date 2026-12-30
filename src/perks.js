/**
 * Between-Wave Tactical Perk Draft (3 randomized cards per clear)
 * Every perk noticeably changes gunfeel, survivability, or streak pacing.
 */

export const PERK_DEFS = [
  {
    id: 'sleight',
    name: 'SLEIGHT OF HAND',
    tag: 'HANDLING',
    rarity: 'common',
    color: '#38bdf8',
    desc: '+30% faster reload speed on all weapons',
    wink: 'Thumbs greased. Tape flips fast.',
    maxStacks: 2,
  },
  {
    id: 'hollow',
    name: 'HOLLOW POINTS',
    tag: 'FIREPOWER',
    rarity: 'rare',
    color: '#f5a623',
    desc: '+22% bullet damage & stronger punch',
    wink: 'Extra crunch per brass casing.',
    maxStacks: 3,
  },
  {
    id: 'fmj',
    name: 'FMJ PIERCING',
    tag: 'BALLISTICS',
    rarity: 'rare',
    color: '#fb923c',
    desc: 'Rounds pierce +1 additional hostile',
    wink: 'Wait—stand in a neat line.',
    maxStacks: 2,
  },
  {
    id: 'quickdraw',
    name: 'QUICKDRAW',
    tag: 'MOBILITY',
    rarity: 'common',
    color: '#38bdf8',
    desc: '+25% ADS speed & +10% move speed',
    wink: 'Coffee kicked in early.',
    maxStacks: 2,
  },
  {
    id: 'scavenger',
    name: 'SCAVENGER',
    tag: 'LOGISTICS',
    rarity: 'common',
    color: '#34d399',
    desc: 'Kills restore 18% mag & higher drop odds',
    wink: 'Waste not, reload not.',
    maxStacks: 2,
  },
  {
    id: 'vampiric',
    name: 'SIPHON ROUNDS',
    tag: 'SURVIVAL',
    rarity: 'rare',
    color: '#f43f5e',
    desc: '+7 HP per kill (+14 HP on headshots)',
    wink: 'Totally doctor-approved.',
    maxStacks: 2,
  },
  {
    id: 'shockwave',
    name: 'SHOCKWAVE FRAGS',
    tag: 'ORDNANCE',
    rarity: 'rare',
    color: '#f97316',
    desc: '+35% blast radius, +45% dmg & +1 max frag',
    wink: 'Clear the zip code.',
    maxStacks: 2,
  },
  {
    id: 'kinetic',
    name: 'KINETIC SLIDE',
    tag: 'MOMENTUM',
    rarity: 'epic',
    color: '#a78bfa',
    desc: 'Sliding reloads 35% mag instantly',
    wink: 'Knee pads earn their keep.',
    maxStacks: 1,
  },
  {
    id: 'overkill',
    name: 'OVERKILL CELL',
    tag: 'STREAKS',
    rarity: 'epic',
    color: '#facc15',
    desc: 'Headshots count 2× toward killstreaks',
    wink: 'Manager rewards precision.',
    maxStacks: 1,
  },
];

export function createPerkState() {
  return {};
}

export function getPerkStacks(perkState, id) {
  return perkState?.[id] || 0;
}

export function addPerk(perkState, id) {
  const def = PERK_DEFS.find((p) => p.id === id);
  if (!def) return false;
  const cur = perkState[id] || 0;
  if (cur >= def.maxStacks) return false;
  perkState[id] = cur + 1;
  return true;
}

export function rollPerkChoices(perkState, count = 3) {
  const available = PERK_DEFS.filter((p) => (perkState[p.id] || 0) < p.maxStacks);
  const pool = [...available];
  const picked = [];
  while (picked.length < count && pool.length > 0) {
    const idx = Math.floor(Math.random() * pool.length);
    picked.push(pool.splice(idx, 1)[0]);
  }
  return picked;
}

export function computePerkMods(perkState) {
  const sleight = perkState.sleight || 0;
  const hollow = perkState.hollow || 0;
  const fmj = perkState.fmj || 0;
  const quickdraw = perkState.quickdraw || 0;
  const scavenger = perkState.scavenger || 0;
  const vampiric = perkState.vampiric || 0;
  const shockwave = perkState.shockwave || 0;
  const kinetic = perkState.kinetic || 0;
  const overkill = perkState.overkill || 0;

  return {
    reloadMult: Math.max(0.45, Math.pow(0.7, sleight)),
    damageMult: 1 + hollow * 0.22,
    pierceCount: fmj,
    adsSpeedMult: 1 + quickdraw * 0.25,
    moveSpeedMult: 1 + quickdraw * 0.1,
    killMagRestorePct: scavenger * 0.18,
    dropChanceBonus: scavenger * 0.12,
    killHeal: vampiric * 7,
    hsHealBonus: vampiric * 7,
    fragRadiusMult: 1 + shockwave * 0.35,
    fragDamageMult: 1 + shockwave * 0.45,
    extraMaxFrags: shockwave,
    kineticSlide: kinetic > 0,
    headshotStreakDouble: overkill > 0,
  };
}
