const RELOAD_CIRCUMFERENCE = 2 * Math.PI * 24;
const CARDINALS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

export class HUDController {
  constructor(callbacks = {}) {
    this.callbacks = callbacks;

    this.els = {
      hud: document.getElementById('hud'),
      menu: document.getElementById('menu-overlay'),
      pause: document.getElementById('pause-overlay'),
      death: document.getElementById('death-overlay'),
      sniperScope: document.getElementById('sniper-scope'),
      damageVignette: document.getElementById('damage-vignette'),
      stimVignette: document.getElementById('stim-vignette'),
      lowHealthPulse: document.getElementById('low-health-pulse'),

      compass: document.getElementById('compass-heading'),
      minimap: document.getElementById('minimap-canvas'),
      wave: document.getElementById('hud-wave'),
      enemies: document.getElementById('hud-enemies'),
      pillUav: document.getElementById('pill-uav'),
      pillUavTime: document.getElementById('pill-uav-time'),
      pillStim: document.getElementById('pill-stim'),
      pillStimTime: document.getElementById('pill-stim-time'),
      pillAir: document.getElementById('pill-air'),

      fps: document.getElementById('hud-fps'),
      score: document.getElementById('hud-score'),
      streak: document.getElementById('hud-streak'),
      killFeed: document.getElementById('kill-feed'),

      crosshair: document.getElementById('crosshair'),
      hitmarker: document.getElementById('hitmarker'),
      damageIndicators: document.getElementById('damage-indicators'),
      reloadWrap: document.getElementById('reload-ring-wrap'),
      reloadFg: document.getElementById('reload-ring-fg'),
      lowAmmo: document.getElementById('low-ammo-prompt'),
      scorePopupStack: document.getElementById('score-popup-stack'),
      centerBanner: document.getElementById('center-banner'),
      bannerTitle: document.getElementById('banner-title'),
      bannerSubtitle: document.getElementById('banner-subtitle'),

      stance: document.getElementById('hud-stance'),
      stanceIcon: document.getElementById('hud-stance-icon'),
      stanceText: document.getElementById('hud-stance-text'),
      healthVal: document.getElementById('hud-health-val'),
      healthFill: document.getElementById('hud-health-fill'),
      healthTrail: document.getElementById('hud-health-trail'),

      weaponCat: document.getElementById('hud-weapon-cat'),
      weaponName: document.getElementById('hud-weapon-name'),
      ammoMag: document.getElementById('hud-ammo-mag'),
      ammoReserve: document.getElementById('hud-ammo-reserve'),
      fragCount: document.getElementById('hud-frag-count'),
      slots: [
        document.getElementById('slot-1'),
        document.getElementById('slot-2'),
        document.getElementById('slot-3'),
      ],
      ksQuickHint: document.getElementById('ks-quick-hint'),
      ks: {
        uav: {
          root: document.getElementById('ks-uav'),
          req: document.getElementById('ks-uav-req'),
          fill: document.getElementById('ks-uav-fill'),
        },
        overcharge: {
          root: document.getElementById('ks-overcharge'),
          req: document.getElementById('ks-overcharge-req'),
          fill: document.getElementById('ks-overcharge-fill'),
        },
        airstrike: {
          root: document.getElementById('ks-airstrike'),
          req: document.getElementById('ks-airstrike-req'),
          fill: document.getElementById('ks-airstrike-fill'),
        },
      },

      // Menu / Pause / Death
      btnDeploy: document.getElementById('btn-deploy'),
      btnResume: document.getElementById('btn-resume'),
      btnRestart: document.getElementById('btn-restart'),
      btnRedeploy: document.getElementById('btn-redeploy'),
      btnMenu: document.getElementById('btn-menu'),
      loadoutCards: Array.from(document.querySelectorAll('.loadout-card')),

      menuSens: document.getElementById('menu-sens'),
      menuSensVal: document.getElementById('menu-sens-val'),
      menuVol: document.getElementById('menu-vol'),
      menuVolVal: document.getElementById('menu-vol-val'),
      menuQuality: document.getElementById('menu-quality'),

      pauseSens: document.getElementById('pause-sens'),
      pauseSensVal: document.getElementById('pause-sens-val'),
      pauseVol: document.getElementById('pause-vol'),
      pauseVolVal: document.getElementById('pause-vol-val'),
      pauseQuality: document.getElementById('pause-quality'),

      statKills: document.getElementById('stat-kills'),
      statHeadshots: document.getElementById('stat-headshots'),
      statAccuracy: document.getElementById('stat-accuracy'),
      statWave: document.getElementById('stat-wave'),
      statScore: document.getElementById('stat-score'),
      statStreak: document.getElementById('stat-streak'),
    };

    this.minimapCtx = this.els.minimap ? this.els.minimap.getContext('2d') : null;
    this.radarSweepAngle = 0;
    this.bannerTimer = null;
    this.hitmarkerTimer = null;
    this.lastHealth = 100;
    this.hurtFlash = 0;

    this._bindEvents();
  }

  _bindEvents() {
    this.els.btnDeploy?.addEventListener('click', () => this.callbacks.onDeploy?.());
    this.els.btnResume?.addEventListener('click', () => this.callbacks.onResume?.());
    this.els.btnRestart?.addEventListener('click', () => this.callbacks.onRestart?.());
    this.els.btnRedeploy?.addEventListener('click', () => this.callbacks.onRestart?.());
    this.els.btnMenu?.addEventListener('click', () => this.callbacks.onMenu?.());

    // Loadout cards
    for (const card of this.els.loadoutCards) {
      card.addEventListener('click', () => {
        const weaponId = card.dataset.weapon;
        for (const c of this.els.loadoutCards) {
          c.classList.toggle('active', c === card);
        }
        this.callbacks.onLoadoutChange?.(weaponId);
      });
    }

    // Sync sensitivity sliders
    const syncSens = (val) => {
      const v = Math.max(0.2, Math.min(2.5, parseFloat(val) || 1.0));
      if (this.els.menuSens) this.els.menuSens.value = v;
      if (this.els.pauseSens) this.els.pauseSens.value = v;
      if (this.els.menuSensVal) this.els.menuSensVal.textContent = v.toFixed(2);
      if (this.els.pauseSensVal) this.els.pauseSensVal.textContent = v.toFixed(2);
      this.callbacks.onSensitivityChange?.(v);
    };
    this.els.menuSens?.addEventListener('input', (e) => syncSens(e.target.value));
    this.els.pauseSens?.addEventListener('input', (e) => syncSens(e.target.value));

    // Sync volume sliders
    const syncVol = (val) => {
      const v = Math.max(0, Math.min(1, parseFloat(val) || 0));
      const pct = `${Math.round(v * 100)}%`;
      if (this.els.menuVol) this.els.menuVol.value = v;
      if (this.els.pauseVol) this.els.pauseVol.value = v;
      if (this.els.menuVolVal) this.els.menuVolVal.textContent = pct;
      if (this.els.pauseVolVal) this.els.pauseVolVal.textContent = pct;
      this.callbacks.onVolumeChange?.(v);
    };
    this.els.menuVol?.addEventListener('input', (e) => syncVol(e.target.value));
    this.els.pauseVol?.addEventListener('input', (e) => syncVol(e.target.value));

    // Sync graphics quality segmented buttons
    const syncQuality = (quality) => {
      const groups = [this.els.menuQuality, this.els.pauseQuality];
      for (const g of groups) {
        if (!g) continue;
        for (const btn of g.querySelectorAll('.seg-btn')) {
          btn.classList.toggle('active', btn.dataset.quality === quality);
        }
      }
      this.callbacks.onQualityChange?.(quality);
    };
    for (const g of [this.els.menuQuality, this.els.pauseQuality]) {
      g?.addEventListener('click', (e) => {
        const btn = e.target.closest('.seg-btn');
        if (!btn) return;
        syncQuality(btn.dataset.quality);
      });
    }
  }

  showMenu() {
    this.els.menu?.classList.remove('hidden');
    this.els.hud?.classList.add('hidden');
    this.els.pause?.classList.add('hidden');
    this.els.death?.classList.add('hidden');
    this.els.sniperScope?.classList.add('hidden');
    if (this.els.damageVignette) this.els.damageVignette.style.opacity = '0';
    if (this.els.stimVignette) this.els.stimVignette.style.opacity = '0';
    if (this.els.lowHealthPulse) {
      this.els.lowHealthPulse.classList.remove('active');
      this.els.lowHealthPulse.style.opacity = '0';
    }
  }

  showPlaying() {
    this.els.menu?.classList.add('hidden');
    this.els.pause?.classList.add('hidden');
    this.els.death?.classList.add('hidden');
    this.els.hud?.classList.remove('hidden');
  }

  showPause() {
    this.els.menu?.classList.add('hidden');
    this.els.death?.classList.add('hidden');
    this.els.hud?.classList.remove('hidden');
    this.els.sniperScope?.classList.add('hidden');
    this.els.pause?.classList.remove('hidden');
  }

  showDeath(stats = {}) {
    this.els.menu?.classList.add('hidden');
    this.els.pause?.classList.add('hidden');
    this.els.hud?.classList.add('hidden');
    this.els.sniperScope?.classList.add('hidden');
    this.els.death?.classList.remove('hidden');
    if (this.els.lowHealthPulse) {
      this.els.lowHealthPulse.classList.remove('active');
      this.els.lowHealthPulse.style.opacity = '0';
    }

    if (this.els.statKills) this.els.statKills.textContent = String(stats.kills ?? 0);
    if (this.els.statHeadshots) this.els.statHeadshots.textContent = String(stats.headshots ?? 0);
    if (this.els.statAccuracy) this.els.statAccuracy.textContent = `${Math.round(stats.accuracy ?? 0)}%`;
    if (this.els.statWave) this.els.statWave.textContent = String(stats.wave ?? 1);
    if (this.els.statScore) this.els.statScore.textContent = (stats.score ?? 0).toLocaleString();
    if (this.els.statStreak) this.els.statStreak.textContent = String(stats.bestStreak ?? 0);
  }

  clearTransient() {
    clearTimeout(this.bannerTimer);
    clearTimeout(this.hitmarkerTimer);
    this.bannerTimer = null;
    this.hitmarkerTimer = null;
    if (this.els.killFeed) this.els.killFeed.innerHTML = '';
    if (this.els.scorePopupStack) this.els.scorePopupStack.innerHTML = '';
    if (this.els.damageIndicators) this.els.damageIndicators.innerHTML = '';
    this.els.hitmarker?.classList.remove('active', 'kill', 'headshot');
    this.els.centerBanner?.classList.add('hidden');
    this.els.reloadWrap?.classList.add('hidden');
    this.els.lowAmmo?.classList.add('hidden');
    if (this.els.lowHealthPulse) {
      this.els.lowHealthPulse.classList.remove('active');
      this.els.lowHealthPulse.style.opacity = '0';
    }
    if (this.els.damageVignette) this.els.damageVignette.style.opacity = '0';
    if (this.els.stimVignette) this.els.stimVignette.style.opacity = '0';
    this.hurtFlash = 0;
    this.lastHealth = 100;
  }

  triggerHitmarker(isKill = false, isHeadshot = false) {
    const hm = this.els.hitmarker;
    if (!hm) return;
    hm.classList.remove('active', 'kill', 'headshot');
    // Force reflow so rapid consecutive hits cleanly replay the pop animation
    void hm.offsetWidth;
    if (isKill) hm.classList.add('kill');
    if (isHeadshot) hm.classList.add('headshot');
    hm.classList.add('active');
    clearTimeout(this.hitmarkerTimer);
    this.hitmarkerTimer = setTimeout(() => {
      hm.classList.remove('active', 'kill', 'headshot');
    }, isKill ? 240 : 190);
  }

  triggerDamageIndicator(attackerWorldPos, playerPos, playerYaw) {
    if (!attackerWorldPos || !playerPos || !this.els.damageIndicators) return;
    const dx = attackerWorldPos.x - playerPos.x;
    const dz = attackerWorldPos.z - playerPos.z;
    const sinY = Math.sin(playerYaw);
    const cosY = Math.cos(playerYaw);
    const fwd = dx * -sinY + dz * -cosY;
    const right = dx * cosY + dz * -sinY;
    const deg = (Math.atan2(right, fwd) * 180) / Math.PI;

    const wrap = document.createElement('div');
    wrap.className = 'dmg-arc-wrap';
    wrap.style.transform = `translate(-50%, -50%) rotate(${deg.toFixed(1)}deg)`;
    wrap.innerHTML = `
      <svg viewBox="0 0 260 260">
        <path d="M 88 30 A 108 108 0 0 1 172 30" fill="none" stroke="rgba(239,68,68,0.92)" stroke-width="6.5" stroke-linecap="round" />
        <path d="M 102 41 A 94 94 0 0 1 158 41" fill="none" stroke="rgba(255,180,180,0.45)" stroke-width="2" stroke-linecap="round" />
      </svg>
    `;
    this.els.damageIndicators.appendChild(wrap);
    this.hurtFlash = Math.min(1, this.hurtFlash + 0.65);

    setTimeout(() => {
      wrap.remove();
    }, 980);
  }

  pushKillFeed(killer, victim, weaponName, isHeadshot = false) {
    const feed = this.els.killFeed;
    if (!feed) return;
    const row = document.createElement('div');
    row.className = `kf-entry${isHeadshot ? ' headshot' : ''}`;

    const kSpan = document.createElement('span');
    kSpan.className = 'kf-killer';
    kSpan.textContent = killer;

    const wSpan = document.createElement('span');
    wSpan.className = 'kf-weapon';
    wSpan.textContent = weaponName;

    row.appendChild(kSpan);
    row.appendChild(wSpan);

    if (isHeadshot) {
      const hs = document.createElement('span');
      hs.className = 'kf-hs-icon';
      hs.textContent = '⌖';
      row.appendChild(hs);
    }

    const vSpan = document.createElement('span');
    vSpan.className = 'kf-victim';
    vSpan.textContent = victim;
    row.appendChild(vSpan);

    feed.prepend(row);
    while (feed.children.length > 5) {
      feed.lastElementChild.remove();
    }

    setTimeout(() => row.classList.add('fading'), 4200);
    setTimeout(() => row.remove(), 4600);
  }

  showCenterBanner(title, subtitle = '', accentColor = '#f5a623', durationMs = 2400) {
    const banner = this.els.centerBanner;
    if (!banner) return;
    banner.style.setProperty('--banner-accent', accentColor);
    if (this.els.bannerTitle) this.els.bannerTitle.textContent = title;
    if (this.els.bannerSubtitle) {
      this.els.bannerSubtitle.textContent = subtitle;
      this.els.bannerSubtitle.style.display = subtitle ? 'block' : 'none';
    }
    banner.classList.remove('hidden');
    // Replay entrance animation
    banner.style.animation = 'none';
    void banner.offsetWidth;
    banner.style.animation = '';

    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => {
      banner.classList.add('hidden');
    }, durationMs);
  }

  showScorePopup(text, isHeadshot = false) {
    const stack = this.els.scorePopupStack;
    if (!stack) return;
    const el = document.createElement('div');
    el.className = `score-pop${isHeadshot ? ' headshot' : ''}`;
    el.textContent = text;
    stack.appendChild(el);
    while (stack.children.length > 4) {
      stack.firstElementChild.remove();
    }
    setTimeout(() => el.remove(), 1180);
  }

  updateFps(fps) {
    if (this.els.fps) {
      this.els.fps.textContent = `${Math.round(fps)} FPS`;
    }
  }

  updateHUD(state) {
    const dt = state.dt ?? 0.016;

    // 1. Health & Vignettes
    const hp = Math.max(0, Math.min(state.maxHealth ?? 100, state.health ?? 100));
    const hpPct = (hp / (state.maxHealth ?? 100)) * 100;
    if (hp < this.lastHealth - 0.1) {
      this.hurtFlash = Math.min(1, this.hurtFlash + ((this.lastHealth - hp) / 35));
    }
    this.lastHealth = hp;
    this.hurtFlash = Math.max(0, this.hurtFlash - dt * 1.65);

    if (this.els.healthVal) {
      this.els.healthVal.textContent = String(Math.ceil(hp));
      this.els.healthVal.classList.toggle('low', hp <= 35);
    }
    if (this.els.healthFill) {
      this.els.healthFill.style.width = `${hpPct.toFixed(1)}%`;
      this.els.healthFill.classList.toggle('warn', hp <= 60 && hp > 35);
      this.els.healthFill.classList.toggle('critical', hp <= 35);
    }
    if (this.els.healthTrail) {
      this.els.healthTrail.style.width = `${hpPct.toFixed(1)}%`;
    }

    const lowRatio = hp < 45 ? (45 - hp) / 45 : 0;
    if (this.els.damageVignette) {
      this.els.damageVignette.style.opacity = Math.min(0.92, this.hurtFlash * 0.8 + lowRatio * 0.35).toFixed(3);
    }
    if (this.els.lowHealthPulse) {
      const isCritical = lowRatio > 0.08;
      this.els.lowHealthPulse.classList.toggle('active', isCritical);
      this.els.lowHealthPulse.style.opacity = isCritical ? (lowRatio * 0.88).toFixed(3) : '0';
    }
    if (this.els.stimVignette) {
      this.els.stimVignette.style.opacity = state.stimTimeLeft > 0 ? '0.78' : '0';
    }

    // 2. Stance
    if (this.els.stance && this.els.stanceText && this.els.stanceIcon) {
      let label = 'STAND';
      let icon = '▲';
      let cls = '';
      if (state.isSliding) {
        label = 'SLIDE';
        icon = '»';
        cls = 'slide';
      } else if (state.isSprinting) {
        label = 'SPRINT';
        icon = '▲▲';
        cls = 'sprint';
      } else if (state.isCrouching) {
        label = 'CROUCH';
        icon = '▼';
        cls = 'crouch';
      }
      this.els.stanceText.textContent = label;
      this.els.stanceIcon.textContent = icon;
      this.els.stance.className = `stance-badge ${cls}`;
    }

    // 3. Crosshair & Sniper Scope
    const weapon = state.weapon;
    if (weapon) {
      const showScope = Boolean(weapon.isSniperScope);
      this.els.sniperScope?.classList.toggle('hidden', !showScope);

      if (this.els.crosshair) {
        const adsHide = weapon.isAds && weapon.adsProgress > 0.45;
        this.els.crosshair.style.opacity = adsHide || showScope ? '0' : '1';
        const spread = Math.max(5, Math.min(38, weapon.spreadPx ?? 10));
        this.els.crosshair.style.setProperty('--spread', `${spread.toFixed(1)}px`);
      }

      // Reload ring
      if (weapon.isReloading) {
        this.els.reloadWrap?.classList.remove('hidden');
        this.els.lowAmmo?.classList.add('hidden');
        if (this.els.reloadFg) {
          const p = Math.max(0, Math.min(1, weapon.reloadProgress ?? 0));
          this.els.reloadFg.style.strokeDashoffset = (RELOAD_CIRCUMFERENCE * (1 - p)).toFixed(2);
        }
      } else {
        this.els.reloadWrap?.classList.add('hidden');
        const outOfAllAmmo = weapon.mag === 0 && (weapon.reserve ?? 0) === 0;
        const lowRatioAmmo = weapon.magSize > 0 ? weapon.mag / weapon.magSize : 1;
        const showLow = (weapon.mag === 0 || lowRatioAmmo <= 0.25) && (weapon.reserve ?? 0) > 0;
        if (this.els.lowAmmo) {
          if (outOfAllAmmo) {
            this.els.lowAmmo.textContent = 'OUT OF AMMO • [1-3]';
            this.els.lowAmmo.classList.remove('hidden');
          } else if (showLow) {
            this.els.lowAmmo.textContent = '[R] RELOAD';
            this.els.lowAmmo.classList.remove('hidden');
          } else {
            this.els.lowAmmo.classList.add('hidden');
          }
        }
      }

      // Weapon & Ammo panel
      if (this.els.weaponCat) this.els.weaponCat.textContent = weapon.category || '';
      if (this.els.weaponName) this.els.weaponName.textContent = weapon.weaponName || '';
      if (this.els.ammoMag) {
        this.els.ammoMag.textContent = String(weapon.mag ?? 0);
        this.els.ammoMag.classList.toggle('low', weapon.mag <= Math.ceil((weapon.magSize ?? 1) * 0.25));
      }
      if (this.els.ammoReserve) this.els.ammoReserve.textContent = String(weapon.reserve ?? 0);
      if (this.els.fragCount) this.els.fragCount.textContent = String(weapon.grenades ?? 0);

      // Weapon slot chips
      const activeSlot = weapon.slot ?? 1;
      for (let i = 0; i < this.els.slots.length; i++) {
        const chip = this.els.slots[i];
        if (!chip) continue;
        chip.classList.toggle('active', i + 1 === activeSlot);
      }
    }

    // 4. Wave / Score / Streak
    if (this.els.wave) {
      this.els.wave.textContent = state.intermission ? 'INTERMISSION' : `WAVE ${state.wave ?? 1}`;
    }
    if (this.els.enemies) {
      this.els.enemies.textContent = String(state.enemiesRemaining ?? 0);
    }
    if (this.els.score) {
      this.els.score.textContent = (state.score ?? 0).toLocaleString();
    }
    if (this.els.streak) {
      this.els.streak.textContent = String(state.streak ?? 0);
    }

    // 5. Status Pills
    const uavLeft = state.uavTimeLeft ?? 0;
    const stimLeft = state.stimTimeLeft ?? 0;
    const airActive = Boolean(state.airstrikeActive);
    this.els.pillUav?.classList.toggle('hidden', uavLeft <= 0);
    if (this.els.pillUavTime && uavLeft > 0) {
      this.els.pillUavTime.textContent = `${Math.ceil(uavLeft)}s`;
    }
    this.els.pillStim?.classList.toggle('hidden', stimLeft <= 0);
    if (this.els.pillStimTime && stimLeft > 0) {
      this.els.pillStimTime.textContent = `${Math.ceil(stimLeft)}s`;
    }
    this.els.pillAir?.classList.toggle('hidden', !airActive);

    // 6. Killstreak Bar
    let anyReady = false;
    const ksDefs = state.killstreaks || {};
    for (const id of ['uav', 'overcharge', 'airstrike']) {
      const ui = this.els.ks[id];
      const info = ksDefs[id];
      if (!ui || !info) continue;
      const ready = Boolean(info.ready);
      const active = Boolean(info.active);
      if (ready) anyReady = true;
      ui.root?.classList.toggle('ready', ready);
      ui.root?.classList.toggle('active', active && !ready);
      if (ui.req) {
        ui.req.textContent = ready
          ? 'READY'
          : active
            ? 'ACTIVE'
            : `${Math.min(info.progress ?? 0, info.kills)}/${info.kills}`;
      }
      if (ui.fill) {
        const pct = ready ? 100 : Math.max(0, Math.min(100, ((info.progress ?? 0) / info.kills) * 100));
        ui.fill.style.width = `${pct.toFixed(1)}%`;
      }
    }
    this.els.ksQuickHint?.classList.toggle('hidden', !anyReady);

    // 7. Compass Heading
    const yaw = state.playerYaw ?? 0;
    const deg = (((-yaw * 180) / Math.PI) % 360 + 360) % 360;
    const cardinal = CARDINALS[Math.round(deg / 45) % 8];
    if (this.els.compass) {
      this.els.compass.textContent = `${cardinal} ${String(Math.round(deg)).padStart(3, '0')}°`;
    }

    // 8. Tactical Minimap
    this._drawMinimap(
      state.mapShapes || [],
      state.playerPos,
      yaw,
      state.radarBlips || [],
      uavLeft > 0,
      dt
    );
  }

  _drawMinimap(shapes, playerPos, playerYaw, blips, uavActive, dt) {
    const ctx = this.minimapCtx;
    const canvas = this.els.minimap;
    if (!ctx || !canvas || !playerPos) return;

    const cssSize = 170;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const backingSize = Math.round(cssSize * dpr);
    if (canvas.width !== backingSize || canvas.height !== backingSize) {
      canvas.width = backingSize;
      canvas.height = backingSize;
    }

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const size = cssSize;
    const cx = size * 0.5;
    const cy = size * 0.5;
    const scale = 2.7; // px per meter (~63m visible diameter)

    ctx.clearRect(0, 0, size, size);

    // Background
    ctx.fillStyle = uavActive ? 'rgba(6, 20, 28, 0.94)' : 'rgba(8, 13, 18, 0.92)';
    ctx.fillRect(0, 0, size, size);

    // Subtle polar grid
    ctx.strokeStyle = uavActive ? 'rgba(56, 189, 248, 0.18)' : 'rgba(148, 163, 184, 0.1)';
    ctx.lineWidth = 1;
    for (const r of [28, 56, 82]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, size);
    ctx.moveTo(0, cy);
    ctx.lineTo(size, cy);
    ctx.stroke();

    // Rotate map into player-forward-up frame
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(playerYaw);
    ctx.scale(scale, scale);
    ctx.translate(-playerPos.x, -playerPos.z);

    // Draw world boundary frame (-40..40)
    ctx.strokeStyle = 'rgba(245, 166, 35, 0.35)';
    ctx.lineWidth = 1 / scale;
    ctx.strokeRect(-40, -40, 80, 80);

    // Map geometry shapes
    for (const s of shapes) {
      const w = s.w ?? 2;
      const d = s.d ?? 2;
      ctx.fillStyle = s.color || 'rgba(148, 163, 184, 0.45)';
      if (s.type === 'building') {
        ctx.fillStyle = 'rgba(71, 85, 105, 0.85)';
      } else if (s.type === 'container') {
        ctx.fillStyle = s.color || 'rgba(180, 100, 60, 0.78)';
      } else if (s.type === 'heli' || s.type === 'wreck') {
        ctx.fillStyle = 'rgba(245, 166, 35, 0.52)';
      } else if (s.type === 'barrier' || s.type === 'crate') {
        ctx.fillStyle = 'rgba(100, 116, 139, 0.65)';
      }
      ctx.fillRect(s.x - w * 0.5, s.z - d * 0.5, w, d);
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.16)';
      ctx.lineWidth = 0.7 / scale;
      ctx.strokeRect(s.x - w * 0.5, s.z - d * 0.5, w, d);
    }

    ctx.restore();

    // Animated UAV radar sweep
    if (uavActive) {
      this.radarSweepAngle = (this.radarSweepAngle + dt * 2.5) % (Math.PI * 2);
      const sweepR = size * 0.62;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(this.radarSweepAngle);
      const grad = ctx.createLinearGradient(0, 0, sweepR * 0.7, -sweepR * 0.7);
      grad.addColorStop(0, 'rgba(56, 189, 248, 0.34)');
      grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, sweepR, -Math.PI * 0.32, 0);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(sweepR, 0);
      ctx.stroke();
      ctx.restore();
    }

    // Enemy blips
    const sinY = Math.sin(playerYaw);
    const cosY = Math.cos(playerYaw);
    const maxBlipDist = cx - 8;

    for (const b of blips) {
      const dx = b.x - playerPos.x;
      const dz = b.z - playerPos.z;
      const fwd = dx * -sinY + dz * -cosY;
      const right = dx * cosY + dz * -sinY;

      let bx = right * scale;
      let by = -fwd * scale;
      const dist = Math.hypot(bx, by);
      const clamped = dist > maxBlipDist;
      if (clamped) {
        bx = (bx / dist) * maxBlipDist;
        by = (by / dist) * maxBlipDist;
      }

      const px = cx + bx;
      const py = cy + by;

      // Blip halo when firing
      if (b.firing) {
        ctx.fillStyle = 'rgba(239, 68, 68, 0.34)';
        ctx.beginPath();
        ctx.arc(px, py, 7, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = b.type === 'heavy' ? '#f97316' : '#ef4444';
      ctx.beginPath();
      if (clamped) {
        ctx.arc(px, py, 3, 0, Math.PI * 2);
      } else {
        ctx.arc(px, py, b.type === 'heavy' ? 4.2 : 3.5, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }

    // Player FOV cone
    ctx.save();
    ctx.translate(cx, cy);
    const fovGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, 56);
    fovGrad.addColorStop(0, 'rgba(56, 189, 248, 0.24)');
    fovGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = fovGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 56, -Math.PI * 0.5 - 0.56, -Math.PI * 0.5 + 0.56);
    ctx.closePath();
    ctx.fill();

    // Player arrow
    ctx.fillStyle = '#38bdf8';
    ctx.strokeStyle = '#080d12';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(5.5, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5.5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Cardinal N marker rotating around perimeter
    const nRadius = cx - 9;
    const nx = cx + (0 * cosY - (-1) * sinY) * nRadius;
    const ny = cy + (0 * sinY + (-1) * cosY) * nRadius;
    ctx.fillStyle = '#f5a623';
    ctx.font = 'bold 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', nx, ny);
    ctx.restore();
  }
}
