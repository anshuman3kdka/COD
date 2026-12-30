/**
 * Safe Meta-Progression & Persistence Manager
 * - Always wraps storage access in try/catch (incognito / sandboxed iframes safe)
 * - Tracks Credits, Operator Rank/XP, Personal Bests, Settings, Armory Upgrades,
 *   zero-asset Weapon Camos, and 3 rotating Daily Contracts.
 */

import { platform } from './platform.js';

const STORAGE_KEY = 'dustline_ops_save_v1';

export const UPGRADE_DEFS = [
  {
    id: 'vitality',
    name: 'VITAL VEST',
    desc: '+15 Max HP per tier',
    maxTier: 4,
    baseCost: 120,
    costStep: 110,
  },
  {
    id: 'munitions',
    name: 'TACTICAL RIG',
    desc: '+1 Max Frag & +20% Reserve',
    maxTier: 3,
    baseCost: 150,
    costStep: 140,
  },
  {
    id: 'bounty',
    name: 'HEADHUNTER',
    desc: '+20% Credits from headshots',
    maxTier: 3,
    baseCost: 130,
    costStep: 120,
  },
  {
    id: 'recovery',
    name: 'QUICK REGEN',
    desc: 'Faster HP regen delay & rate',
    maxTier: 3,
    baseCost: 140,
    costStep: 125,
  },
];

export const CAMO_DEFS = [
  { id: 'standard', name: 'STANDARD', cost: 0, gunmetal: 0x3b424c, polymer: 0x1e2226, tan: 0x9b8662, accent: '#94a3b8' },
  { id: 'desert_gold', name: 'DESERT GOLD', cost: 180, gunmetal: 0xc29338, polymer: 0x262118, tan: 0xdab45e, accent: '#f5a623' },
  { id: 'arctic', name: 'ARCTIC OPS', cost: 240, gunmetal: 0xb8c8d8, polymer: 0x2d3a46, tan: 0xdbe6f0, accent: '#38bdf8' },
  { id: 'crimson', name: 'CRIMSON FURY', cost: 320, gunmetal: 0x7c1f24, polymer: 0x1f191a, tan: 0xb52f35, accent: '#ef4444' },
  { id: 'emerald', name: 'VIPER', cost: 420, gunmetal: 0x1f5c48, polymer: 0x17211e, tan: 0x2fa07c, accent: '#34d399' },
];

export const MAP_DEFS = [
  { id: 'dustline', label: 'OUTPOST DAY', name: 'OUTPOST DUSTLINE', cost: 0, unlockWave: 0 },
  { id: 'night', label: 'MIDNIGHT RAID', name: 'MIDNIGHT RAID', cost: 0, unlockWave: 0 },
  { id: 'sandstorm', label: 'RED SANDSTORM', name: 'RED SANDSTORM', cost: 100, unlockWave: 3 },
];

export const TRIAL_SKIN_IDS = ['desert_cosmonaut', 'station_director', 'gold_master_tape'];

const CONTRACT_POOL = [
  { id: 'kills_15', label: 'Eliminate 15 hostiles', metric: 'kills', target: 15, reward: 90 },
  { id: 'kills_30', label: 'Eliminate 30 hostiles', metric: 'kills', target: 30, reward: 150 },
  { id: 'hs_6', label: 'Land 6 headshots', metric: 'headshots', target: 6, reward: 110 },
  { id: 'hs_12', label: 'Land 12 headshots', metric: 'headshots', target: 12, reward: 180 },
  { id: 'wave_4', label: 'Reach Wave 4 in one run', metric: 'bestWaveRun', target: 4, reward: 120 },
  { id: 'wave_6', label: 'Reach Wave 6 in one run', metric: 'bestWaveRun', target: 6, reward: 200 },
  { id: 'streak_7', label: 'Hit a 7 killstreak', metric: 'bestStreakRun', target: 7, reward: 130 },
  { id: 'frag_3', label: 'Score 3 frag kills', metric: 'fragKills', target: 3, reward: 110 },
];

function getTodayKey() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function seededHash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function buildDailyContracts(dateKey) {
  const seed = seededHash(`dustline-${dateKey}`);
  const picked = [];
  const pool = [...CONTRACT_POOL];
  let s = seed;
  while (picked.length < 3 && pool.length > 0) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const idx = s % pool.length;
    const tpl = pool.splice(idx, 1)[0];
    picked.push({ ...tpl, progress: 0, claimed: false });
  }
  return { date: dateKey, items: picked };
}

function detectDefaultQuality() {
  if (typeof navigator === 'undefined') return 'high';
  const cores = navigator.hardwareConcurrency || 4;
  const isMobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent || '');
  if (isMobile || cores <= 2) return 'low';
  if (cores <= 4) return 'medium';
  return 'high';
}

function defaultState() {
  return {
    credits: 0,
    xp: 0,
    bestScore: 0,
    bestWave: 0,
    bestStreak: 0,
    totalKills: 0,
    totalHeadshots: 0,
    bossKills: 0,
    runsPlayed: 0,
    tdmMatches: 0,
    tdmWins: 0,
    bestTdmScore: 0,
    selectedCamo: 'standard',
    unlockedCamos: ['standard'],
    selectedSkin: 'cassette_tech',
    unlockedSkins: ['cassette_tech'],
    selectedMap: 'dustline',
    unlockedMaps: ['dustline', 'night'],
    easterEggs: {},
    upgrades: {
      vitality: 0,
      munitions: 0,
      bounty: 0,
      recovery: 0,
    },
    ddaBias: {
      rookie: 0,
      standard: 0,
      veteran: 0,
      spec_ops: 0,
    },
    settings: {
      sensitivity: 1.0,
      volume: 0.8,
      muted: false,
      quality: detectDefaultQuality(),
      damageNumbers: true,
      touchMode: 'auto',
      gameMode: 'tdm',
      difficulty: 'standard',
    },
    daily: buildDailyContracts(getTodayKey()),
  };
}

export function getXpForRank(rank) {
  return 250 + (rank - 1) * 180;
}

export function computeRankInfo(totalXp) {
  let rank = 1;
  let rem = Math.max(0, Math.floor(totalXp || 0));
  while (rem >= getXpForRank(rank) && rank < 99) {
    rem -= getXpForRank(rank);
    rank++;
  }
  const needed = getXpForRank(rank);
  return { rank, xpInRank: rem, xpNeeded: needed, pct: Math.min(100, (rem / needed) * 100) };
}

export function getUpgradeCost(upgradeId, currentTier) {
  const def = UPGRADE_DEFS.find((u) => u.id === upgradeId);
  if (!def || currentTier >= def.maxTier) return null;
  return def.baseCost + currentTier * def.costStep;
}

class MetaStore {
  constructor() {
    this.data = this._load();
    this._ensureDailyFresh();
  }

  _load() {
    const base = defaultState();
    try {
      const raw = platform.storageGet(STORAGE_KEY);
      if (!raw) return base;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return base;
      return {
        ...base,
        ...parsed,
        upgrades: { ...base.upgrades, ...(parsed.upgrades || {}) },
        ddaBias: { ...base.ddaBias, ...(parsed.ddaBias || {}) },
        settings: { ...base.settings, ...(parsed.settings || {}) },
        unlockedCamos: Array.isArray(parsed.unlockedCamos)
          ? Array.from(new Set(['standard', ...parsed.unlockedCamos]))
          : ['standard'],
        unlockedSkins: Array.isArray(parsed.unlockedSkins)
          ? Array.from(new Set(['cassette_tech', ...parsed.unlockedSkins]))
          : ['cassette_tech'],
        selectedSkin: typeof parsed.selectedSkin === 'string' && parsed.selectedSkin
          ? parsed.selectedSkin
          : 'cassette_tech',
        unlockedMaps: Array.isArray(parsed.unlockedMaps)
          ? Array.from(new Set(['dustline', 'night', ...parsed.unlockedMaps]))
          : ['dustline', 'night'],
        selectedMap: MAP_DEFS.some((m) => m.id === parsed.selectedMap) ? parsed.selectedMap : 'dustline',
        easterEggs: parsed.easterEggs && typeof parsed.easterEggs === 'object' ? { ...parsed.easterEggs } : {},
        daily: parsed.daily && Array.isArray(parsed.daily.items) ? parsed.daily : base.daily,
      };
    } catch {
      return base;
    }
  }

  _ensureDailyFresh() {
    const today = getTodayKey();
    if (!this.data.daily || this.data.daily.date !== today) {
      this.data.daily = buildDailyContracts(today);
      this.save();
    }
  }

  save() {
    try {
      platform.storageSet(STORAGE_KEY, JSON.stringify(this.data));
    } catch {}
  }

  getUpgradeTier(id) {
    return this.data.upgrades[id] || 0;
  }

  getBonusStats() {
    const vit = this.getUpgradeTier('vitality');
    const mun = this.getUpgradeTier('munitions');
    const bnt = this.getUpgradeTier('bounty');
    const rec = this.getUpgradeTier('recovery');
    return {
      maxHealthBonus: vit * 15,
      extraFrags: mun,
      reserveMult: 1 + mun * 0.2,
      hsCreditMult: 1 + bnt * 0.2,
      regenDelayMult: Math.max(0.55, 1 - rec * 0.14),
      regenRateMult: 1 + rec * 0.22,
    };
  }

  getActiveCamo() {
    return CAMO_DEFS.find((c) => c.id === this.data.selectedCamo) || CAMO_DEFS[0];
  }

  getActiveSkinId() {
    return this.data.selectedSkin || 'cassette_tech';
  }

  selectOrBuySkin(skinEntry) {
    if (!skinEntry?.id) return { ok: false, reason: 'missing' };
    if (!Array.isArray(this.data.unlockedSkins)) this.data.unlockedSkins = ['cassette_tech'];
    if (this.data.unlockedSkins.includes(skinEntry.id)) {
      this.data.selectedSkin = skinEntry.id;
      this.save();
      return { ok: true, equipped: true };
    }
    const cost = Math.max(0, Number(skinEntry.cost) || 0);
    if (this.data.credits < cost) {
      return { ok: false, reason: 'funds', cost };
    }
    this.data.credits -= cost;
    this.data.unlockedSkins.push(skinEntry.id);
    this.data.selectedSkin = skinEntry.id;
    this.save();
    return { ok: true, purchased: true };
  }

  unlockSkin(skinId) {
    if (!skinId) return false;
    if (!Array.isArray(this.data.unlockedSkins)) this.data.unlockedSkins = ['cassette_tech'];
    if (this.data.unlockedSkins.includes(skinId)) return false;
    this.data.unlockedSkins.push(skinId);
    this.save();
    return true;
  }

  recordBossKill() {
    this.data.bossKills = (this.data.bossKills || 0) + 1;
    const unlockedGold = this.unlockSkin('gold_master_tape');
    this.save();
    return { unlockedGold };
  }

  buyUpgrade(id) {
    const def = UPGRADE_DEFS.find((u) => u.id === id);
    if (!def) return false;
    const tier = this.getUpgradeTier(id);
    const cost = getUpgradeCost(id, tier);
    if (cost === null || this.data.credits < cost) return false;
    this.data.credits -= cost;
    this.data.upgrades[id] = tier + 1;
    this.save();
    return true;
  }

  selectOrBuyCamo(id) {
    const def = CAMO_DEFS.find((c) => c.id === id);
    if (!def) return { ok: false, reason: 'missing' };
    if (this.data.unlockedCamos.includes(id)) {
      this.data.selectedCamo = id;
      this.save();
      return { ok: true, equipped: true };
    }
    if (this.data.credits < def.cost) {
      return { ok: false, reason: 'funds' };
    }
    this.data.credits -= def.cost;
    this.data.unlockedCamos.push(id);
    this.data.selectedCamo = id;
    this.save();
    return { ok: true, purchased: true };
  }

  selectOrBuyMap(id) {
    const def = MAP_DEFS.find((m) => m.id === id);
    if (!def) return { ok: false, reason: 'missing' };
    const unlocked = this.data.unlockedMaps.includes(id) || (def.unlockWave > 0 && this.data.bestWave >= def.unlockWave);
    if (unlocked) {
      if (!this.data.unlockedMaps.includes(id)) this.data.unlockedMaps.push(id);
      this.data.selectedMap = id;
      this.save();
      return { ok: true, equipped: true };
    }
    if (this.data.credits < def.cost) {
      return { ok: false, reason: 'funds', cost: def.cost };
    }
    this.data.credits -= def.cost;
    this.data.unlockedMaps.push(id);
    this.data.selectedMap = id;
    this.save();
    return { ok: true, purchased: true };
  }

  claimContract(contractId) {
    this._ensureDailyFresh();
    const item = this.data.daily.items.find((c) => c.id === contractId);
    if (!item || item.claimed || item.progress < item.target) return 0;
    item.claimed = true;
    this.data.credits += item.reward;
    this.data.xp += Math.round(item.reward * 1.2);
    this.save();
    return item.reward;
  }

  updateSettings(patch = {}) {
    this.data.settings = { ...this.data.settings, ...patch };
    this.save();
  }

  getDdaBias(tierId) {
    const val = this.data.ddaBias?.[tierId];
    return Number.isFinite(val) ? val : 0;
  }

  setDdaBias(tierId, val) {
    if (!this.data.ddaBias) this.data.ddaBias = {};
    if (Number.isFinite(val)) {
      this.data.ddaBias[tierId] = Math.max(-0.16, Math.min(0.16, val));
      this.save();
    }
  }

  recordRunEnd({
    mode = 'survival',
    won = false,
    kills = 0,
    deaths = 0,
    headshots = 0,
    wave = 1,
    score = 0,
    bestStreak = 0,
    fragKills = 0,
    mapId = null,
  }) {
    this._ensureDailyFresh();
    const bonuses = this.getBonusStats();
    const isTdm = mode === 'tdm';
    const isNewBestScore = isTdm ? score > (this.data.bestTdmScore || 0) : score > this.data.bestScore;
    const isNewBestWave = !isTdm && wave > this.data.bestWave;

    this.data.runsPlayed += 1;
    this.data.totalKills += kills;
    this.data.totalHeadshots += headshots;
    if (score > this.data.bestScore) this.data.bestScore = score;
    if (isTdm) {
      this.data.tdmMatches = (this.data.tdmMatches || 0) + 1;
      if (won) this.data.tdmWins = (this.data.tdmWins || 0) + 1;
      if (score > (this.data.bestTdmScore || 0)) this.data.bestTdmScore = score;
    } else if (isNewBestWave) {
      this.data.bestWave = wave;
    }
    if (bestStreak > this.data.bestStreak) this.data.bestStreak = bestStreak;

    // Auto-unlock Red Sandstorm on reaching Wave 3 or winning a TDM match
    if (((!isTdm && wave >= 3) || (isTdm && won)) && !this.data.unlockedMaps.includes('sandstorm')) {
      this.data.unlockedMaps.push('sandstorm');
    }
    // Auto-unlock themed Cassette-Futurism skins on map milestones
    if ((mapId || this.data.selectedMap) === 'night') {
      this.unlockSkin('midnight_signal');
    }
    if (this.data.unlockedMaps.includes('sandstorm')) {
      this.unlockSkin('sandstorm_hazmat');
    }

    // Earn credits & XP
    const baseCredits = isTdm
      ? kills * 5 + Math.round(headshots * 5 * bonuses.hsCreditMult) + (won ? 60 : 20)
      : kills * 4 + Math.round(headshots * 5 * bonuses.hsCreditMult) + Math.max(0, wave - 1) * 18;
    const earnedCredits = Math.max(10, baseCredits);
    const earnedXp = isTdm
      ? kills * 14 + headshots * 10 + (won ? 120 : 45) + Math.round(score * 0.03)
      : kills * 12 + headshots * 10 + wave * 35 + Math.round(score * 0.04);

    this.data.credits += earnedCredits;
    this.data.xp += earnedXp;

    // Update daily contracts
    for (const c of this.data.daily.items) {
      if (c.claimed) continue;
      if (c.metric === 'kills') c.progress = Math.min(c.target, c.progress + kills);
      else if (c.metric === 'headshots') c.progress = Math.min(c.target, c.progress + headshots);
      else if (c.metric === 'fragKills') c.progress = Math.min(c.target, c.progress + fragKills);
      else if (c.metric === 'bestWaveRun' && !isTdm) c.progress = Math.min(c.target, Math.max(c.progress, wave));
      else if (c.metric === 'bestStreakRun') c.progress = Math.min(c.target, Math.max(c.progress, bestStreak));
    }

    this.save();
    return {
      earnedCredits,
      earnedXp,
      isNewBestScore,
      isNewBestWave,
      deaths,
      rankInfo: computeRankInfo(this.data.xp),
    };
  }

  grantBonusCredits(amount) {
    const val = Math.max(0, Math.round(amount || 0));
    this.data.credits += val;
    this.save();
    return val;
  }

  claimEasterEgg(id, rewardCredits = 0) {
    if (!id) return false;
    if (!this.data.easterEggs || typeof this.data.easterEggs !== 'object') {
      this.data.easterEggs = {};
    }
    if (this.data.easterEggs[id]) return false;
    this.data.easterEggs[id] = true;
    const reward = Math.max(0, Math.round(rewardCredits || 0));
    if (reward > 0) this.data.credits += reward;
    this.save();
    return true;
  }
}

export const metaStore = new MetaStore();
