/**
 * Explicit Difficulty Tiers + Subtle Intra-Tier Adaptive DDA.
 * Clamps adaptation strictly within [-0.18, +0.18] so the player's chosen tier
 * always feels respected while keeping matches exciting and close.
 */

export const DIFFICULTY_TIERS = {
  rookie: {
    id: 'rookie',
    label: 'ROOKIE',
    reactionMin: 0.42,
    reactionMax: 0.62,
    aimErrorDeg: 4.8,
    burstDiscipline: 0.35,
    maneuverFreq: 0.12,
    grenadeChance: 0.15,
    damageMult: 0.72,
    speedMult: 0.94,
    slewRate: 4.6,
  },
  standard: {
    id: 'standard',
    label: 'STANDARD',
    reactionMin: 0.27,
    reactionMax: 0.41,
    aimErrorDeg: 3.1,
    burstDiscipline: 0.62,
    maneuverFreq: 0.30,
    grenadeChance: 0.32,
    damageMult: 0.90,
    speedMult: 1.0,
    slewRate: 6.4,
  },
  veteran: {
    id: 'veteran',
    label: 'VET',
    reactionMin: 0.19,
    reactionMax: 0.30,
    aimErrorDeg: 1.9,
    burstDiscipline: 0.82,
    maneuverFreq: 0.52,
    grenadeChance: 0.50,
    damageMult: 1.05,
    speedMult: 1.04,
    slewRate: 8.6,
  },
  spec_ops: {
    id: 'spec_ops',
    label: 'SPEC OPS',
    reactionMin: 0.14,
    reactionMax: 0.22,
    aimErrorDeg: 1.2,
    burstDiscipline: 0.95,
    maneuverFreq: 0.72,
    grenadeChance: 0.68,
    damageMult: 1.18,
    speedMult: 1.08,
    slewRate: 11.2,
  },
};

export const DIFFICULTY_ORDER = ['rookie', 'standard', 'veteran', 'spec_ops'];

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

export class AdaptiveDDA {
  constructor(tierId = 'standard', initialBias = 0, wideMode = false) {
    this.reset(tierId, initialBias, wideMode);
  }

  reset(tierId = 'standard', initialBias = 0, wideMode = false) {
    this.tierId = DIFFICULTY_TIERS[tierId] ? tierId : 'standard';
    this.tier = DIFFICULTY_TIERS[this.tierId];
    this.maxClamp = wideMode ? 0.32 : 0.18;
    this.biasClamp = wideMode ? 0.16 : 0.08;
    const start = clamp(Number(initialBias) || 0, -this.biasClamp, this.biasClamp);
    this.ddaFactor = start;
    this.targetFactor = start;
    this.evalTimer = 6.0;
    this.recentKills = 0;
    this.recentDeaths = 0;
    this.deathStreak = 0;
    this.killStreak = 0;
  }

  recordPlayerKill() {
    this.recentKills += 1;
    this.killStreak += 1;
    this.deathStreak = 0;
    this._recomputeTarget(null);
  }

  recordPlayerDeath() {
    this.recentDeaths += 1;
    this.deathStreak += 1;
    this.killStreak = 0;
    this._recomputeTarget(null);
  }

  _recomputeTarget(scores = null) {
    const scale = this.maxClamp / 0.18;
    const kdSignal = clamp((this.recentKills - this.recentDeaths) * 0.032 * scale, -this.maxClamp * 0.78, this.maxClamp * 0.78);
    const streakSignal =
      this.deathStreak >= 2
        ? -Math.min(this.maxClamp * 0.56, (this.deathStreak - 1) * 0.045 * scale)
        : this.killStreak >= 3
          ? Math.min(this.maxClamp * 0.56, (this.killStreak - 2) * 0.03 * scale)
          : 0;

    let scoreSignal = 0;
    if (scores && Number.isFinite(scores.alphaScore) && Number.isFinite(scores.bravoScore)) {
      scoreSignal = clamp((scores.alphaScore - scores.bravoScore) * 0.012 * scale, -this.maxClamp * 0.56, this.maxClamp * 0.56);
    }

    this.targetFactor = clamp(kdSignal * 0.55 + streakSignal * 0.55 + scoreSignal * 0.65, -this.maxClamp, this.maxClamp);
  }

  update(dt, scores = null) {
    const safeDt = Math.max(0, Math.min(0.1, Number(dt) || 0));
    this.evalTimer -= safeDt;
    if (this.evalTimer <= 0) {
      this.evalTimer = 12.0;
      this._recomputeTarget(scores);
      // Gently decay rolling window so old streaks don't lock the difficulty forever.
      this.recentKills *= 0.6;
      this.recentDeaths *= 0.6;
    }
    const lerpRate = 1 - Math.exp(-0.22 * safeDt);
    this.ddaFactor = clamp(this.ddaFactor + (this.targetFactor - this.ddaFactor) * lerpRate, -this.maxClamp, this.maxClamp);
  }

  getEffectiveParams(team = 'bravo') {
    const t = this.tier;
    const f = this.ddaFactor;
    const lo = 1 - this.maxClamp;
    const hi = 1 + this.maxClamp;
    if (team === 'alpha') {
      // Allies ease slightly when player dominates and sharpen slightly when player struggles.
      return {
        ...t,
        reactionMult: clamp(1 + f * 0.45, lo, hi),
        aimErrorMult: clamp(1 + f * 0.35, lo, hi),
        damageMult: t.damageMult * clamp(1 - f * 0.25, lo, hi),
      };
    }
    // Enemies tighten when player dominates, loosen when player struggles.
    return {
      ...t,
      reactionMult: clamp(1 - f, lo, hi),
      aimErrorMult: clamp(1 - f * 0.85, lo, hi),
      damageMult: t.damageMult * clamp(1 + f * 0.35, lo, hi),
    };
  }

  getNextSavedBias() {
    return Number(clamp(this.ddaFactor * 0.35, -this.biasClamp, this.biasClamp).toFixed(4));
  }
}
