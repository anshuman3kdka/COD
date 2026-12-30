const RELOAD_CIRCUMFERENCE = 2 * Math.PI * 24;
const CARDINALS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

const LOADOUT_SPECS = {
  m4a1: 'MK4 CARBINE | 30 MAG | Reliable as a dial tone.',
  mp7: 'K7 PDW | 40 MAG | 920 RPM hallway broom.',
  m24: 'SR-24 RECON | 5 MAG | One bolt, one stamp.',
};

const MAP_LABELS = {
  dustline: 'DAY',
  night: 'NIGHT',
  sandstorm: 'SANDSTORM',
};

const BEAT_WAVE_HINTS = {
  w1_start: 1,
  w1_mid: 1,
  w1_clear: 1,
  w2_start: 2,
  w2_clear: 2,
  w3_start: 3,
  w3_clear: 3,
  w4_start: 4,
  w4_clear: 4,
  w5_boss_spawn: 5,
  w5_boss_spawn_gold: 5,
  w5_boss_50: 5,
  w5_boss_20: 5,
  w5_boss_defeat: 5,
  w6_start: 6,
  w7_start: 7,
  w8_start: 8,
  w9_start: 9,
  w10_boss_spawn: 10,
};

const SPEAKER_BADGES = {
  DIR: { name: 'DIRECTOR', color: '#c23b2b' },
  HR: { name: 'DISPATCH', color: '#4e6c75' },
  INT: { name: 'TOBY', color: '#4f8c7a' },
  COS: { name: 'VOLKOV', color: '#d8632d' },
  INS: { name: 'PHIPPS', color: '#3a3631' },
};

function cleanBureauText(text) {
  if (typeof text !== 'string') return '';
  return text.replace(/\s*\/\/\s*/g, ' | ').replace(/\s*\u2022\s*/g, ' | ').trim();
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getBeatWaveNumber(beatId) {
  if (BEAT_WAVE_HINTS[beatId]) return BEAT_WAVE_HINTS[beatId];
  const m = /^w(\d+)/.exec(String(beatId || ''));
  return m ? Number(m[1]) : 1;
}

export class HUDController {
  constructor(callbacks = {}) {
    this.callbacks = callbacks;
    this._currentMode = 'survival';
    this._tapeLockedForDeploy = false;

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
      compassZone: document.getElementById('compass-zone'),
      minimap: document.getElementById('minimap-canvas'),
      waveBadge: document.getElementById('wave-badge'),
      tdmScorebar: document.getElementById('tdm-scorebar'),
      tdmAlphaScore: document.getElementById('tdm-alpha-score'),
      tdmBravoScore: document.getElementById('tdm-bravo-score'),
      tdmAlphaFill: document.getElementById('tdm-alpha-fill'),
      tdmBravoFill: document.getElementById('tdm-bravo-fill'),
      tdmClock: document.getElementById('tdm-clock'),
      allyTags: document.getElementById('ally-tags'),
      fragWarning: document.getElementById('frag-warning'),
      bossBar: document.getElementById('boss-bar'),
      bossBarName: document.getElementById('boss-bar-name'),
      bossBarHp: document.getElementById('boss-bar-hp'),
      bossBarFill: document.getElementById('boss-bar-fill'),
      radioToast: document.getElementById('radio-toast'),
      radioPortraitA: document.getElementById('radio-portrait-a'),
      radioPortraitB: document.getElementById('radio-portrait-b'),
      radioToastSpeaker: document.getElementById('radio-toast-speaker'),
      radioToastText: document.getElementById('radio-toast-text'),
      radioToastDots: document.getElementById('radio-toast-dots'),
      damageNumbers: document.getElementById('damage-numbers'),
      aimLockHint: document.getElementById('aim-lock-hint'),
      activePerks: document.getElementById('active-perks'),
      mapSelector: document.getElementById('map-selector'),
      deckBayLabel: document.getElementById('deck-bay-label'),
      wave: document.getElementById('hud-wave'),
      enemies: document.getElementById('hud-enemies'),
      pillUav: document.getElementById('pill-uav'),
      pillUavTime: document.getElementById('pill-uav-time'),
      pillStim: document.getElementById('pill-stim'),
      pillStimTime: document.getElementById('pill-stim-time'),
      pillAir: document.getElementById('pill-air'),
      pillDbl: document.getElementById('pill-dbl'),
      pillDblTime: document.getElementById('pill-dbl-time'),
      pillInsta: document.getElementById('pill-insta'),
      pillInstaTime: document.getElementById('pill-insta-time'),

      btnHudMute: document.getElementById('btn-hud-mute'),
      btnHudFs: document.getElementById('btn-hud-fs'),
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
      btnDeployText: document.querySelector('#btn-deploy .deploy-text'),
      btnResume: document.getElementById('btn-resume'),
      btnRestart: document.getElementById('btn-restart'),
      btnPauseMenu: document.getElementById('btn-pause-menu'),
      btnRedeploy: document.getElementById('btn-redeploy'),
      btnMenu: document.getElementById('btn-menu'),
      btnReviveAd: document.getElementById('btn-revive-ad'),
      btnDoubleCreditsAd: document.getElementById('btn-double-credits-ad'),
      btnGrenades: document.getElementById('hud-grenades'),
      loadoutCards: Array.from(document.querySelectorAll('.loadout-card')),
      loadoutDetail: document.getElementById('loadout-detail'),

      // Drawers & Tape Deck
      btnOpenSettings: document.getElementById('btn-open-settings'),
      btnCloseSettings: document.getElementById('btn-close-settings'),
      settingsDrawer: document.getElementById('settings-drawer'),
      btnOpenControls: document.getElementById('btn-open-controls'),
      btnCloseControls: document.getElementById('btn-close-controls'),
      controlsDrawer: document.getElementById('controls-drawer'),
      btnOpenTapes: document.getElementById('btn-open-tapes'),
      tapeRack: document.getElementById('tape-rack'),
      tapeDetailStrip: document.getElementById('tape-detail-strip'),
      tapeDetailArt: document.getElementById('tape-detail-art'),
      tapeDetailTitle: document.getElementById('tape-detail-title'),
      tapeDetailTagline: document.getElementById('tape-detail-tagline'),
      tapeDetailMeta: document.getElementById('tape-detail-meta'),
      tapeUnlockBar: document.getElementById('tape-unlock-bar'),
      btnTapeBuy: document.getElementById('btn-tape-buy'),
      btnTapeTrial: document.getElementById('btn-tape-trial'),

      // Meta / Armory / Contracts / Tape Cases
      metaRank: document.getElementById('meta-rank'),
      metaCredits: document.getElementById('meta-credits'),
      metaBest: document.getElementById('meta-best'),
      metaXpFill: document.getElementById('meta-xp-fill'),
      contractsBadge: document.getElementById('contracts-badge'),
      btnOpenArmory: document.getElementById('btn-open-armory'),
      btnOpenContracts: document.getElementById('btn-open-contracts'),
      metaOverlay: document.getElementById('meta-overlay'),
      metaModalTitle: document.getElementById('meta-modal-title'),
      metaModalCredits: document.getElementById('meta-modal-credits'),
      btnMetaClose: document.getElementById('btn-meta-close'),
      metaTabs: Array.from(document.querySelectorAll('.meta-tab')),
      tabArmory: document.getElementById('tab-armory'),
      tabSkins: document.getElementById('tab-skins'),
      tabContracts: document.getElementById('tab-contracts'),
      tabTapes: document.getElementById('tab-tapes'),
      upgradeGrid: document.getElementById('upgrade-grid'),
      camoGrid: document.getElementById('camo-grid'),
      skinGrid: document.getElementById('skin-grid'),
      skinPreviewCanvas: document.getElementById('skin-preview-canvas'),
      skinPreviewRole: document.getElementById('skin-preview-role'),
      skinPreviewName: document.getElementById('skin-preview-name'),
      skinPreviewTagline: document.getElementById('skin-preview-tagline'),
      btnSkinAction: document.getElementById('btn-skin-action'),
      btnSkinTrial: document.getElementById('btn-skin-trial'),
      skinAngleBtns: Array.from(document.querySelectorAll('.skin-angle-btn')),
      contractList: document.getElementById('contract-list'),
      tapeArchiveGrid: document.getElementById('tape-archive-grid'),
      tapeTranscriptPanel: document.getElementById('tape-transcript-panel'),

      // Perk Draft
      perkOverlay: document.getElementById('perk-overlay'),
      perkEyebrow: document.getElementById('perk-eyebrow'),
      perkCards: document.getElementById('perk-cards'),
      perkMemoFootnote: document.getElementById('perk-memo-footnote'),
      btnPerkReroll: document.getElementById('btn-perk-reroll'),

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
      menuDmgNums: document.getElementById('menu-dmg-nums'),
      pauseDmgNums: document.getElementById('pause-dmg-nums'),
      menuTouchMode: document.getElementById('menu-touch-mode'),
      pauseTouchMode: document.getElementById('pause-touch-mode'),
      menuMode: document.getElementById('menu-mode'),
      menuDifficulty: document.getElementById('menu-difficulty'),
      menuDiffWrap: document.getElementById('menu-diff-wrap'),
      modeDiffRow: document.getElementById('mode-diff-row'),
      menuSubtitle: document.getElementById('menu-subtitle'),

      // Lobby
      lobbyOverlay: document.getElementById('lobby-overlay'),
      lobbyEyebrow: document.getElementById('lobby-eyebrow'),
      lobbyStatusText: document.getElementById('lobby-status-text'),
      lobbyAlphaSlots: document.getElementById('lobby-alpha-slots'),
      lobbyBravoSlots: document.getElementById('lobby-bravo-slots'),
      lobbyDiffLabel: document.getElementById('lobby-diff-label'),
      btnLobbySkip: document.getElementById('btn-lobby-skip'),

      // Live Tab Scoreboard
      scoreboardOverlay: document.getElementById('scoreboard-overlay'),
      sbMapLabel: document.getElementById('sb-map-label'),
      sbAlphaScore: document.getElementById('sb-alpha-score'),
      sbBravoScore: document.getElementById('sb-bravo-score'),
      sbClock: document.getElementById('sb-clock'),
      sbDiffLabel: document.getElementById('sb-diff-label'),
      sbAlphaRows: document.getElementById('sb-alpha-rows'),
      sbBravoRows: document.getElementById('sb-bravo-rows'),

      // Respawn overlay
      respawnOverlay: document.getElementById('respawn-overlay'),
      respawnKiller: document.getElementById('respawn-killer'),
      respawnCount: document.getElementById('respawn-count'),
      btnRespawnSkip: document.getElementById('btn-respawn-skip'),
      btnStreakBoostAd: document.getElementById('btn-streak-boost-ad'),

      // End card extras
      endModalCard: document.getElementById('end-modal-card'),
      endStamp: document.getElementById('end-stamp'),
      endEyebrow: document.getElementById('end-eyebrow'),
      endTitle: document.getElementById('end-title'),
      endSubtitle: document.getElementById('end-subtitle'),
      endTapeStrip: document.getElementById('end-tape-strip'),
      endTapeLabel: document.getElementById('end-tape-label'),
      tapeStampCard: document.getElementById('tape-stamp-card'),
      endStampText: document.getElementById('end-stamp-text'),
      endTeaserText: document.getElementById('end-teaser-text'),
      btnNextTape: document.getElementById('btn-next-tape'),
      tdmEndSummary: document.getElementById('tdm-end-summary'),
      endAlphaScore: document.getElementById('end-alpha-score'),
      endBravoScore: document.getElementById('end-bravo-score'),
      endMvpLabel: document.getElementById('end-mvp-label'),
      endScoreboard: document.getElementById('end-scoreboard'),
      statSlot4Label: document.getElementById('stat-slot4-label'),
      btnRedeployLabel: document.getElementById('btn-redeploy-label'),

      statKills: document.getElementById('stat-kills'),
      statHeadshots: document.getElementById('stat-headshots'),
      statAccuracy: document.getElementById('stat-accuracy'),
      statWave: document.getElementById('stat-wave'),
      statScore: document.getElementById('stat-score'),
      statStreak: document.getElementById('stat-streak'),
      statCredits: document.getElementById('stat-credits'),
      statXp: document.getElementById('stat-xp'),
      statRank: document.getElementById('stat-rank'),
      newRecordBadge: document.getElementById('new-record-badge'),
    };

    this.minimapCtx = this.els.minimap ? this.els.minimap.getContext('2d') : null;
    this.radarSweepAngle = 0;
    this.bannerTimer = null;
    this.hitmarkerTimer = null;
    this._radioToastTimer = null;
    this._radioToastPriority = -1;
    this.lastHealth = 100;
    this.hurtFlash = 0;

    // Pooled floating damage number DOM nodes (zero GC churn)
    this._dmgPool = [];
    this._dmgCursor = 0;
    if (this.els.damageNumbers) {
      for (let i = 0; i < 18; i++) {
        const span = document.createElement('span');
        span.className = 'dmg-num';
        this.els.damageNumbers.appendChild(span);
        this._dmgPool.push(span);
      }
    }

    // Pooled overhead ally nametags (max 3 allies in 4v4 TDM)
    this._allyTagPool = [];
    if (this.els.allyTags) {
      for (let i = 0; i < 3; i++) {
        const el = document.createElement('div');
        el.className = 'ally-tag';
        el.innerHTML = `<span class="ally-tag-name"></span><div class="ally-tag-hp"><i></i></div><span class="ally-tag-chev">▼</span>`;
        this.els.allyTags.appendChild(el);
        this._allyTagPool.push({
          root: el,
          name: el.querySelector('.ally-tag-name'),
          hpFill: el.querySelector('.ally-tag-hp > i'),
        });
      }
    }

    this._bindEvents();
  }

  _emitUiClick() {
    this.callbacks.onUiClick?.();
  }

  closeDrawers(playSfx = false) {
    const wasOpen =
      (this.els.settingsDrawer && !this.els.settingsDrawer.classList.contains('hidden')) ||
      (this.els.controlsDrawer && !this.els.controlsDrawer.classList.contains('hidden'));
    this.els.settingsDrawer?.classList.add('hidden');
    this.els.controlsDrawer?.classList.add('hidden');
    if (playSfx && wasOpen) this._emitUiClick();
  }

  switchMetaTab(tab = 'armory') {
    const safeTab = ['armory', 'skins', 'contracts', 'tapes'].includes(tab) ? tab : 'armory';
    this.els.metaOverlay?.classList.remove('hidden');
    if (this.els.metaModalTitle) {
      this.els.metaModalTitle.textContent =
        safeTab === 'contracts'
          ? 'SHIFT MEMOS'
          : safeTab === 'skins'
            ? 'OPERATORS'
            : safeTab === 'tapes'
              ? 'TAPE CASES'
              : 'ARMORY';
    }
    for (const b of this.els.metaTabs) {
      b.classList.toggle('active', b.dataset.tab === safeTab);
    }
    this.els.tabArmory?.classList.toggle('hidden', safeTab !== 'armory');
    this.els.tabSkins?.classList.toggle('hidden', safeTab !== 'skins');
    this.els.tabContracts?.classList.toggle('hidden', safeTab !== 'contracts');
    this.els.tabTapes?.classList.toggle('hidden', safeTab !== 'tapes');
    return safeTab;
  }

  setMode(mode) {
    const safeMode = mode === 'tdm' ? 'tdm' : 'survival';
    this._currentMode = safeMode;
    if (this.els.menuMode) {
      for (const b of this.els.menuMode.querySelectorAll('.seg-btn')) {
        b.classList.toggle('active', b.dataset.mode === safeMode);
      }
    }
    this._syncModeLayout(safeMode);
  }

  _updateDeployButtonState() {
    if (!this.els.btnDeploy) return;
    const locked = this._currentMode === 'survival' && this._tapeLockedForDeploy;
    this.els.btnDeploy.disabled = locked;
    this.els.btnDeploy.classList.toggle('locked', locked);
    const label = locked ? 'LOCKED — UNLOCK ABOVE' : 'PLAY / DEPLOY';
    if (this.els.btnDeployText) {
      this.els.btnDeployText.textContent = label;
    } else {
      this.els.btnDeploy.textContent = label;
    }
  }

  _updateLoadoutDetail(card) {
    if (!this.els.loadoutDetail || !card) return;
    const weaponId = card.dataset.weapon;
    const text = LOADOUT_SPECS[weaponId] || card.dataset.spec || '';
    this.els.loadoutDetail.textContent = cleanBureauText(text);
  }

  _bindEvents() {
    this.els.btnDeploy?.addEventListener('click', () => {
      if (this._currentMode === 'survival' && this._tapeLockedForDeploy) return;
      this.callbacks.onDeploy?.();
    });
    this.els.btnResume?.addEventListener('click', () => this.callbacks.onResume?.());
    this.els.btnRestart?.addEventListener('click', () => this.callbacks.onRestart?.());
    this.els.btnPauseMenu?.addEventListener('click', () => this.callbacks.onMenu?.());
    this.els.btnRedeploy?.addEventListener('click', () => this.callbacks.onRedeploy?.());
    this.els.btnMenu?.addEventListener('click', () => this.callbacks.onMenu?.());
    this.els.btnNextTape?.addEventListener('click', () => {
      this._emitUiClick();
      this.callbacks.onNextTape?.();
    });
    this.els.btnReviveAd?.addEventListener('click', () => this.callbacks.onReviveAd?.());
    this.els.btnDoubleCreditsAd?.addEventListener('click', () => this.callbacks.onDoubleCreditsAd?.());
    this.els.btnPerkReroll?.addEventListener('click', () => this.callbacks.onPerkReroll?.());
    this.els.btnLobbySkip?.addEventListener('click', () => this.callbacks.onLobbySkip?.());
    this.els.btnRespawnSkip?.addEventListener('click', () => this.callbacks.onRespawnSkip?.());
    this.els.btnStreakBoostAd?.addEventListener('click', () => this.callbacks.onStreakBoostAd?.());
    this.els.btnHudMute?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.callbacks.onToggleMute?.();
    });
    this.els.btnHudFs?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.callbacks.onToggleFullscreen?.();
    });

    // Clickable weapon slots, frag chip & killstreak chips
    this.els.slots.forEach((chip, i) => {
      chip?.addEventListener('click', (e) => {
        e.stopPropagation();
        this.callbacks.onSlotClick?.(i + 1);
      });
    });
    this.els.btnGrenades?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.callbacks.onGrenadeClick?.();
    });
    for (const id of ['uav', 'overcharge', 'airstrike']) {
      this.els.ks[id]?.root?.addEventListener('click', (e) => {
        e.stopPropagation();
        this.callbacks.onKillstreakClick?.(id);
      });
    }

    // Settings & Controls drawers
    const toggleDrawer = (target, other) => {
      if (!target) return;
      const willOpen = target.classList.contains('hidden');
      other?.classList.add('hidden');
      target.classList.toggle('hidden', !willOpen);
      this._emitUiClick();
    };
    this.els.btnOpenSettings?.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleDrawer(this.els.settingsDrawer, this.els.controlsDrawer);
    });
    this.els.btnCloseSettings?.addEventListener('click', () => {
      this.els.settingsDrawer?.classList.add('hidden');
      this._emitUiClick();
    });
    this.els.btnOpenControls?.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleDrawer(this.els.controlsDrawer, this.els.settingsDrawer);
    });
    this.els.btnCloseControls?.addEventListener('click', () => {
      this.els.controlsDrawer?.classList.add('hidden');
      this._emitUiClick();
    });

    // Close open drawers on outside click or Escape while in menu
    document.addEventListener('click', (e) => {
      const target = e.target;
      if (!(target instanceof Node)) return;
      const settingsOpen = this.els.settingsDrawer && !this.els.settingsDrawer.classList.contains('hidden');
      const controlsOpen = this.els.controlsDrawer && !this.els.controlsDrawer.classList.contains('hidden');
      if (!settingsOpen && !controlsOpen) return;
      if (settingsOpen && !this.els.settingsDrawer.contains(target) && !this.els.btnOpenSettings?.contains(target)) {
        this.els.settingsDrawer.classList.add('hidden');
      }
      if (controlsOpen && !this.els.controlsDrawer.contains(target) && !this.els.btnOpenControls?.contains(target)) {
        this.els.controlsDrawer.classList.add('hidden');
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      const inMenu = this.els.menu && !this.els.menu.classList.contains('hidden');
      if (!inMenu) return;
      const settingsOpen = this.els.settingsDrawer && !this.els.settingsDrawer.classList.contains('hidden');
      const controlsOpen = this.els.controlsDrawer && !this.els.controlsDrawer.classList.contains('hidden');
      if (settingsOpen || controlsOpen) {
        this.closeDrawers(true);
      }
    });

    // Armory / Operators / Shift Memos / Tape Cases modal
    const openMetaTab = (tab) => {
      this.closeDrawers(false);
      const safeTab = this.switchMetaTab(tab);
      this._emitUiClick();
      this.callbacks.onMetaOpen?.(safeTab);
      this.callbacks.onMetaTabChange?.(safeTab);
    };
    this.els.btnOpenArmory?.addEventListener('click', () => openMetaTab('armory'));
    this.els.btnOpenContracts?.addEventListener('click', () => openMetaTab('contracts'));
    this.els.btnOpenTapes?.addEventListener('click', () => openMetaTab('tapes'));
    this.els.btnMetaClose?.addEventListener('click', () => {
      this.els.metaOverlay?.classList.add('hidden');
      this._emitUiClick();
      this.callbacks.onMetaClose?.();
    });
    for (const tabBtn of this.els.metaTabs) {
      tabBtn.addEventListener('click', () => {
        const safeTab = this.switchMetaTab(tabBtn.dataset.tab);
        this._emitUiClick();
        this.callbacks.onMetaTabChange?.(safeTab);
      });
    }
    for (const angleBtn of this.els.skinAngleBtns || []) {
      angleBtn.addEventListener('click', () => {
        this._emitUiClick();
        this.callbacks.onSkinAngle?.(angleBtn.dataset.angle);
      });
    }

    // Loadout cards
    for (const card of this.els.loadoutCards) {
      if (card.classList.contains('active')) {
        this._updateLoadoutDetail(card);
      }
      card.addEventListener('click', () => {
        const weaponId = card.dataset.weapon;
        for (const c of this.els.loadoutCards) {
          c.classList.toggle('active', c === card);
        }
        this._updateLoadoutDetail(card);
        this._emitUiClick();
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
      this._emitUiClick();
      this.callbacks.onQualityChange?.(quality);
    };
    for (const g of [this.els.menuQuality, this.els.pauseQuality]) {
      g?.addEventListener('click', (e) => {
        const btn = e.target.closest('.seg-btn');
        if (!btn) return;
        syncQuality(btn.dataset.quality);
      });
    }

    // Sync damage numbers toggle
    const syncDmgNums = (val) => {
      const enabled = val !== 'off';
      for (const g of [this.els.menuDmgNums, this.els.pauseDmgNums]) {
        if (!g) continue;
        for (const btn of g.querySelectorAll('.seg-btn')) {
          btn.classList.toggle('active', btn.dataset.val === (enabled ? 'on' : 'off'));
        }
      }
      this._emitUiClick();
      this.callbacks.onDamageNumbersChange?.(enabled);
    };
    for (const g of [this.els.menuDmgNums, this.els.pauseDmgNums]) {
      g?.addEventListener('click', (e) => {
        const btn = e.target.closest('.seg-btn');
        if (!btn) return;
        syncDmgNums(btn.dataset.val);
      });
    }

    // Sync touch UI mode toggle
    const syncTouchMode = (mode) => {
      for (const g of [this.els.menuTouchMode, this.els.pauseTouchMode]) {
        if (!g) continue;
        for (const btn of g.querySelectorAll('.seg-btn')) {
          btn.classList.toggle('active', btn.dataset.val === mode);
        }
      }
      this._emitUiClick();
      this.callbacks.onTouchModeChange?.(mode);
    };
    for (const g of [this.els.menuTouchMode, this.els.pauseTouchMode]) {
      g?.addEventListener('click', (e) => {
        const btn = e.target.closest('.seg-btn');
        if (!btn) return;
        syncTouchMode(btn.dataset.val);
      });
    }

    // Mode toggle (STORY / TDM 4v4)
    this.els.menuMode?.addEventListener('click', (e) => {
      const btn = e.target.closest('.seg-btn');
      if (!btn) return;
      const mode = btn.dataset.mode === 'tdm' ? 'tdm' : 'survival';
      this.setMode(mode);
      this._emitUiClick();
      this.callbacks.onModeChange?.(mode);
    });

    // Difficulty toggle
    this.els.menuDifficulty?.addEventListener('click', (e) => {
      const btn = e.target.closest('.seg-btn');
      if (!btn) return;
      const diff = btn.dataset.diff || 'standard';
      for (const b of this.els.menuDifficulty.querySelectorAll('.seg-btn')) {
        b.classList.toggle('active', b.dataset.diff === diff);
      }
      this._emitUiClick();
      this.callbacks.onDifficultyChange?.(diff);
    });
  }

  showMenu() {
    this.els.menu?.classList.remove('hidden');
    this.els.hud?.classList.add('hidden');
    this.els.pause?.classList.add('hidden');
    this.els.death?.classList.add('hidden');
    this.els.lobbyOverlay?.classList.add('hidden');
    this.els.scoreboardOverlay?.classList.add('hidden');
    this.els.respawnOverlay?.classList.add('hidden');
    this.els.perkOverlay?.classList.add('hidden');
    this.els.sniperScope?.classList.add('hidden');
    this.closeDrawers(false);
    if (this.els.damageVignette) this.els.damageVignette.style.opacity = '0';
    if (this.els.stimVignette) this.els.stimVignette.style.opacity = '0';
    if (this.els.lowHealthPulse) {
      this.els.lowHealthPulse.classList.remove('active');
      this.els.lowHealthPulse.style.opacity = '0';
    }
  }

  showPlaying() {
    this.closeDrawers(false);
    this.els.menu?.classList.add('hidden');
    this.els.pause?.classList.add('hidden');
    this.els.death?.classList.add('hidden');
    this.els.lobbyOverlay?.classList.add('hidden');
    this.els.respawnOverlay?.classList.add('hidden');
    this.els.perkOverlay?.classList.add('hidden');
    this.els.metaOverlay?.classList.add('hidden');
    this.els.hud?.classList.remove('hidden');
  }

  showLobby({ mapName, diffLabel, alphaList = [], bravoList = [], playerRank = 1 }) {
    this.closeDrawers(false);
    this.els.menu?.classList.add('hidden');
    this.els.hud?.classList.add('hidden');
    this.els.pause?.classList.add('hidden');
    this.els.death?.classList.add('hidden');
    this.els.scoreboardOverlay?.classList.add('hidden');
    this.els.respawnOverlay?.classList.add('hidden');
    this.els.lobbyOverlay?.classList.remove('hidden');

    if (this.els.lobbyEyebrow) this.els.lobbyEyebrow.textContent = `TDM 4v4 | ${mapName || 'OUTPOST DUSTLINE'}`;
    if (this.els.lobbyDiffLabel) this.els.lobbyDiffLabel.textContent = diffLabel || 'QUICK PLAY';
    if (this.els.lobbyStatusText) this.els.lobbyStatusText.textContent = 'TUNING FREQUENCIES...';

    const makeSlot = (rank, name, ping, isYou = false, filled = false) => {
      const div = document.createElement('div');
      div.className = `lobby-slot${filled ? ' filled' : ''}${isYou ? ' is-you' : ''}`;
      div.innerHTML = `<span class="ls-rank">${filled ? `LV ${rank}` : '--'}</span><span class="ls-name">${filled ? escapeHtml(name) : 'Searching...'}</span><span class="ls-ping">${filled ? `${ping}ms` : ''}</span>`;
      return div;
    };

    const alphaEls = [];
    const bravoEls = [];
    if (this.els.lobbyAlphaSlots) {
      this.els.lobbyAlphaSlots.innerHTML = '';
      const youEl = makeSlot(playerRank, 'YOU', 14, true, true);
      this.els.lobbyAlphaSlots.appendChild(youEl);
      for (const b of alphaList) {
        const el = makeSlot(b.rank, b.gamertag, b.pingBase, false, false);
        this.els.lobbyAlphaSlots.appendChild(el);
        alphaEls.push({ el, b });
      }
    }
    if (this.els.lobbyBravoSlots) {
      this.els.lobbyBravoSlots.innerHTML = '';
      for (const b of bravoList) {
        const el = makeSlot(b.rank, b.gamertag, b.pingBase, false, false);
        this.els.lobbyBravoSlots.appendChild(el);
        bravoEls.push({ el, b });
      }
    }
    return { alphaEls, bravoEls };
  }

  fillLobbySlot(slotObj) {
    if (!slotObj?.el || !slotObj.b) return;
    slotObj.el.classList.add('filled');
    slotObj.el.innerHTML = `<span class="ls-rank">LV ${slotObj.b.rank}</span><span class="ls-name">${escapeHtml(slotObj.b.gamertag)}</span><span class="ls-ping">${slotObj.b.pingBase}ms</span>`;
  }

  setLobbyReady() {
    if (this.els.lobbyStatusText) this.els.lobbyStatusText.textContent = 'SQUADS READY — DEPLOYING';
  }

  setScoreboardVisible(visible) {
    this.els.scoreboardOverlay?.classList.toggle('hidden', !visible);
  }

  updateScoreboard({ mapName, diffLabel, alphaScore, bravoScore, clockText, alphaRows = [], bravoRows = [] }) {
    if (this.els.sbMapLabel) this.els.sbMapLabel.textContent = `${mapName || 'OUTPOST DUSTLINE'} | TDM 4v4`;
    if (this.els.sbAlphaScore) this.els.sbAlphaScore.textContent = String(alphaScore ?? 0);
    if (this.els.sbBravoScore) this.els.sbBravoScore.textContent = String(bravoScore ?? 0);
    if (this.els.sbClock) this.els.sbClock.textContent = clockText || '4:00';
    if (this.els.sbDiffLabel) this.els.sbDiffLabel.textContent = diffLabel || 'QUICK PLAY';

    const renderTeam = (container, rows) => {
      if (!container) return;
      container.innerHTML = '';
      const sorted = [...rows].sort((a, b) => (b.score - a.score) || (b.kills - a.kills));
      for (const r of sorted) {
        const div = document.createElement('div');
        div.className = `sb-row${r.isYou ? ' is-you' : ''}${r.alive === false ? ' is-dead' : ''}`;
        const pCls = r.ping >= 95 ? 'ping-high' : r.ping >= 55 ? 'ping-mid' : 'ping-good';
        div.innerHTML = `
          <span class="sb-op"><span class="sb-rank">LV${r.rank}</span><span>${escapeHtml(r.name)}</span></span>
          <span>${r.kills}</span>
          <span>${r.deaths}</span>
          <span>${r.assists}</span>
          <span>${r.score}</span>
          <span class="${pCls}">${r.ping}ms</span>
        `;
        container.appendChild(div);
      }
    };
    renderTeam(this.els.sbAlphaRows, alphaRows);
    renderTeam(this.els.sbBravoRows, bravoRows);
  }

  showRespawn({ killerName, weaponLabel, killerHp, timeLeft, canBoost = false }) {
    this.els.respawnOverlay?.classList.remove('hidden');
    this.els.sniperScope?.classList.add('hidden');
    if (this.els.respawnKiller) {
      this.els.respawnKiller.textContent = `Tagged by ${killerName || 'HOSTILE'} | ${weaponLabel || 'MK4'} | ${killerHp ?? 0} HP`;
    }
    if (this.els.respawnCount) {
      this.els.respawnCount.textContent = `RESPAWNING IN ${Math.max(0, timeLeft).toFixed(1)}s`;
    }
    this.els.btnStreakBoostAd?.classList.toggle('hidden', !canBoost);
  }

  hideRespawn() {
    this.els.respawnOverlay?.classList.add('hidden');
  }

  updateAllyTags(items = []) {
    for (let i = 0; i < this._allyTagPool.length; i++) {
      const slot = this._allyTagPool[i];
      const item = items[i];
      if (!item || !item.visible) {
        slot.root.style.transform = 'translate(-9999px, -9999px)';
        continue;
      }
      slot.name.textContent = item.gamertag;
      slot.hpFill.style.width = `${Math.max(0, Math.min(100, (item.health / item.maxHealth) * 100)).toFixed(0)}%`;
      slot.root.style.opacity = item.dimmed ? '0.45' : '0.92';
      slot.root.style.transform = `translate(${item.x.toFixed(1)}px, ${item.y.toFixed(1)}px) translate(-50%, -100%)`;
    }
  }

  setFragWarning(visible) {
    this.els.fragWarning?.classList.toggle('hidden', !visible);
  }

  showPause() {
    this.els.menu?.classList.add('hidden');
    this.els.death?.classList.add('hidden');
    this.els.perkOverlay?.classList.add('hidden');
    this.els.hud?.classList.remove('hidden');
    this.els.sniperScope?.classList.add('hidden');
    this.els.pause?.classList.remove('hidden');
  }

  showPerkDraft(waveCleared, choices, onSelect, canReroll = true, memoText = '') {
    this.els.sniperScope?.classList.add('hidden');
    this.els.pause?.classList.add('hidden');
    this.els.perkOverlay?.classList.remove('hidden');
    if (this.els.perkEyebrow) {
      this.els.perkEyebrow.textContent = `WAVE ${waveCleared} CLEARED | FIELD REQUISITION`;
    }
    if (this.els.perkMemoFootnote) {
      const cleanedMemo = cleanBureauText(memoText);
      this.els.perkMemoFootnote.textContent = cleanedMemo;
      this.els.perkMemoFootnote.classList.toggle('hidden', !cleanedMemo);
    }
    if (this.els.btnPerkReroll) {
      this.els.btnPerkReroll.disabled = !canReroll;
      this.els.btnPerkReroll.style.opacity = canReroll ? '' : '0.45';
    }
    if (this.els.perkCards) {
      this.els.perkCards.innerHTML = '';
      (choices || []).forEach((perk, idx) => {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'perk-card';
        card.style.setProperty('--perk-color', perk.color || '#d24226');
        const effectText = cleanBureauText(perk.desc || perk.effect || '');
        const winkText = cleanBureauText(perk.wink || '');
        card.innerHTML = `
          <div class="perk-top">
            <span class="perk-tag">${escapeHtml(perk.tag || 'FIELD ISSUE')}</span>
            <span class="perk-key">[${idx + 1}]</span>
          </div>
          <div class="perk-name">${escapeHtml(perk.name)}</div>
          <div class="perk-desc">${escapeHtml(effectText)}</div>
          ${winkText ? `<div class="perk-wink">${escapeHtml(winkText)}</div>` : ''}
          <div class="perk-rarity">${escapeHtml(perk.rarity || 'STANDARD')}</div>
        `;
        card.addEventListener('click', () => {
          this._emitUiClick();
          onSelect?.(perk.id);
        });
        this.els.perkCards.appendChild(card);
      });
    }
  }

  hidePerkDraft() {
    this.els.perkOverlay?.classList.add('hidden');
  }

  syncSettingsUI({
    sensitivity = 1.0,
    volume = 0.8,
    quality = 'high',
    muted = false,
    damageNumbers = true,
    touchMode = 'auto',
    gameMode = 'survival',
    difficulty = 'standard',
  } = {}) {
    if (this.els.menuSens) this.els.menuSens.value = sensitivity;
    if (this.els.pauseSens) this.els.pauseSens.value = sensitivity;
    if (this.els.menuSensVal) this.els.menuSensVal.textContent = Number(sensitivity).toFixed(2);
    if (this.els.pauseSensVal) this.els.pauseSensVal.textContent = Number(sensitivity).toFixed(2);
    const pct = `${Math.round(volume * 100)}%`;
    if (this.els.menuVol) this.els.menuVol.value = volume;
    if (this.els.pauseVol) this.els.pauseVol.value = volume;
    if (this.els.menuVolVal) this.els.menuVolVal.textContent = pct;
    if (this.els.pauseVolVal) this.els.pauseVolVal.textContent = pct;
    for (const g of [this.els.menuQuality, this.els.pauseQuality]) {
      if (!g) continue;
      for (const btn of g.querySelectorAll('.seg-btn')) {
        btn.classList.toggle('active', btn.dataset.quality === quality);
      }
    }
    for (const g of [this.els.menuDmgNums, this.els.pauseDmgNums]) {
      if (!g) continue;
      for (const btn of g.querySelectorAll('.seg-btn')) {
        btn.classList.toggle('active', btn.dataset.val === (damageNumbers ? 'on' : 'off'));
      }
    }
    for (const g of [this.els.menuTouchMode, this.els.pauseTouchMode]) {
      if (!g) continue;
      for (const btn of g.querySelectorAll('.seg-btn')) {
        btn.classList.toggle('active', btn.dataset.val === touchMode);
      }
    }
    this.setMode(gameMode);
    if (this.els.menuDifficulty) {
      for (const btn of this.els.menuDifficulty.querySelectorAll('.seg-btn')) {
        btn.classList.toggle('active', btn.dataset.diff === difficulty);
      }
    }
    this.setMutedState(muted);
  }

  _syncModeLayout(mode) {
    const isTdm = mode === 'tdm';
    this.els.tapeRack?.classList.toggle('hidden', isTdm);
    this.els.tapeDetailStrip?.classList.toggle('hidden', isTdm);
    if (isTdm) {
      this.els.tapeUnlockBar?.classList.add('hidden');
    }
    this.els.mapSelector?.classList.toggle('hidden', !isTdm);
    this.els.menuDiffWrap?.classList.toggle('hidden', isTdm);
    this.els.modeDiffRow?.classList.toggle('tdm-only', isTdm);
    if (this.els.deckBayLabel) {
      this.els.deckBayLabel.textContent = isTdm ? 'SECTOR SELECT — TDM 4v4' : 'CASSETTE DECK — DL-79';
    }
    if (this.els.menuSubtitle) {
      this.els.menuSubtitle.textContent = isTdm
        ? '4v4 Team Deathmatch | First to 35 Kills'
        : 'Outpost 79 — Field Operations';
    }
    this._updateDeployButtonState();
  }

  renderTapeRack({
    tapes = [],
    storyProgress = {},
    selectedTapeId,
    trialTapeId = null,
    credits = 0,
    isTapeUnlocked,
    onSelectTape,
    onBuyTape,
    onTrialTape,
  } = {}) {
    if (!this.els.tapeRack || !Array.isArray(tapes) || tapes.length === 0) return;

    const progressMap = storyProgress?.tapes || {};
    const unlockedCheck = (tape) => {
      if (typeof isTapeUnlocked === 'function') return Boolean(isTapeUnlocked(tape.id, tape));
      if (tape.unlock?.free) return true;
      return Array.isArray(storyProgress?.unlockedTapes) && storyProgress.unlockedTapes.includes(tape.id);
    };

    const activeTape = tapes.find((t) => t.id === selectedTapeId) || tapes[0];
    this.els.tapeRack.innerHTML = '';

    for (const tape of tapes) {
      const unlocked = unlockedCheck(tape);
      const isTrial = Boolean(trialTapeId && trialTapeId === tape.id && !unlocked);
      const entry = progressMap[tape.id];
      const stamped = Boolean(entry?.completedSideA || entry?.completedSideB);
      const active = activeTape && tape.id === activeTape.id;
      const badge = stamped ? 'STAMPED' : isTrial ? 'TRIAL' : unlocked ? (tape.unlock?.free ? 'FREE' : 'OPEN') : 'LOCKED';

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `tape-spine${active ? ' active' : ''}${unlocked || isTrial ? '' : ' locked'}${stamped ? ' stamped' : ''}`;
      btn.dataset.tapeId = tape.id;
      btn.style.setProperty('--tape-accent', tape.coverColor || '#d24226');
      btn.innerHTML = `
        <div class="tape-spools" aria-hidden="true">
          <span class="spool"></span>
          <span class="spool"></span>
        </div>
        <div class="tape-spine-face">
          <span class="tape-spine-band" aria-hidden="true"></span>
          <span class="tape-spine-play" aria-hidden="true">▶</span>
          <span class="tape-spine-label">${escapeHtml(cleanBureauText(tape.spineLabel || tape.title))}</span>
          <span class="tape-spine-badge">${badge}</span>
        </div>
      `;
      btn.addEventListener('click', () => {
        this._emitUiClick();
        onSelectTape?.(tape.id);
      });
      this.els.tapeRack.appendChild(btn);
    }

    if (activeTape) {
      const activeUnlocked = unlockedCheck(activeTape);
      const activeTrial = Boolean(trialTapeId && trialTapeId === activeTape.id && !activeUnlocked);
      const entry = progressMap[activeTape.id] || {};
      const mapLabel = MAP_LABELS[activeTape.mapId] || String(activeTape.mapId || 'DAY').toUpperCase();
      const bestWave = entry.bestWave || 0;
      const stampStatus = entry.completedSideB
        ? 'SIDE B STAMPED'
        : entry.completedSideA
          ? 'SIDE A STAMPED'
          : activeTrial
            ? 'TRIAL ACTIVE'
            : activeUnlocked
              ? (activeTape.unlock?.free ? 'FREE' : 'UNLOCKED')
              : 'LOCKED';

      if (this.els.tapeDetailArt) {
        this.els.tapeDetailArt.innerHTML = activeTape.coverSvg || '';
      }
      if (this.els.tapeDetailTitle) {
        this.els.tapeDetailTitle.textContent = cleanBureauText(activeTape.title);
      }
      if (this.els.tapeDetailTagline) {
        this.els.tapeDetailTagline.textContent = cleanBureauText(activeTape.tagline || '');
      }
      if (this.els.tapeDetailMeta) {
        const parts = [mapLabel];
        if (bestWave > 0) parts.push(`BEST W${bestWave}`);
        parts.push(stampStatus);
        this.els.tapeDetailMeta.textContent = parts.join(' | ');
      }

      const showUnlockBar = !activeUnlocked && !activeTrial;
      this._tapeLockedForDeploy = showUnlockBar;
      if (this._currentMode === 'survival') {
        this.els.tapeUnlockBar?.classList.toggle('hidden', !showUnlockBar);
      } else {
        this.els.tapeUnlockBar?.classList.add('hidden');
      }

      if (showUnlockBar) {
        const cost = Number(activeTape.unlock?.cost) || 0;
        if (this.els.btnTapeBuy) {
          this.els.btnTapeBuy.textContent = `UNLOCK ${cost} CR`;
          this.els.btnTapeBuy.disabled = credits < cost;
          this.els.btnTapeBuy.onclick = () => {
            this._emitUiClick();
            onBuyTape?.(activeTape.id);
          };
        }
        if (this.els.btnTapeTrial) {
          const canTrial = Boolean(activeTape.unlock?.adTrial);
          this.els.btnTapeTrial.classList.toggle('hidden', !canTrial);
          this.els.btnTapeTrial.textContent = 'PLAY 1 RUN (AD)';
          this.els.btnTapeTrial.disabled = false;
          this.els.btnTapeTrial.onclick = canTrial
            ? () => {
                this._emitUiClick();
                onTrialTape?.(activeTape.id);
              }
            : null;
        }
      }
      this._updateDeployButtonState();
    }
  }

  renderTapeArchive({
    tapes = [],
    storyProgress = {},
    selectedArchiveTapeId,
    isTapeUnlocked,
    onSelectArchiveTape,
  } = {}) {
    if (!this.els.tapeArchiveGrid) return;

    const progressMap = storyProgress?.tapes || {};
    const unlockedCheck = (tape) => {
      if (typeof isTapeUnlocked === 'function') return Boolean(isTapeUnlocked(tape.id, tape));
      if (tape.unlock?.free) return true;
      return Array.isArray(storyProgress?.unlockedTapes) && storyProgress.unlockedTapes.includes(tape.id);
    };
    const selectedTape = tapes.find((t) => t.id === selectedArchiveTapeId) || tapes[0];
    this.els.tapeArchiveGrid.innerHTML = '';

    for (const tape of tapes) {
      const entry = progressMap[tape.id] || {};
      const unlockedBeats = Array.isArray(entry.unlockedBeats) ? entry.unlockedBeats : [];
      const beatEntries = Object.entries(tape.beats || {});
      const totalBeats = beatEntries.length || 18;
      const unlockedCount = beatEntries.filter(([id]) => unlockedBeats.includes(id)).length;
      const stamped = Boolean(entry.completedSideA || entry.completedSideB);
      const tapeUnlocked = unlockedCheck(tape);
      const isSelected = selectedTape && tape.id === selectedTape.id;
      const shortLabel = cleanBureauText(
        tape.shortTitle || (tape.spineLabel ? tape.spineLabel.replace(/^TAPE\s+\d+:\s*/i, '') : tape.title)
      );
      const stampText = entry.completedSideB
        ? 'SIDE B'
        : entry.completedSideA
          ? 'SIDE A'
          : entry.bestWave > 0
            ? `BEST W${entry.bestWave}`
            : tapeUnlocked || unlockedCount > 0
              ? 'OPEN'
              : 'LOCKED';

      const card = document.createElement('button');
      card.type = 'button';
      card.className = `jcard${isSelected ? ' selected' : ''}${tapeUnlocked || unlockedCount > 0 || stamped ? '' : ' locked'}`;
      card.title = `${tape.serial} — ${cleanBureauText(tape.title)} | ${unlockedCount}/${totalBeats} BEATS`;
      card.innerHTML = `
        <div class="jcard-art">${tape.coverSvg || ''}</div>
        <div class="jcard-foot">
          <span>${escapeHtml(tape.serial)}</span>
          <span class="jcard-stamp">${escapeHtml(stampText)}</span>
        </div>
        <div class="jcard-foot">
          <span>${escapeHtml(shortLabel)}</span>
          <span>${unlockedCount}/${totalBeats} BEATS</span>
        </div>
      `;
      card.addEventListener('click', () => {
        this._emitUiClick();
        onSelectArchiveTape?.(tape.id);
      });
      this.els.tapeArchiveGrid.appendChild(card);
    }

    if (!this.els.tapeTranscriptPanel || !selectedTape) return;
    const entry = progressMap[selectedTape.id] || {};
    const unlockedSet = new Set(Array.isArray(entry.unlockedBeats) ? entry.unlockedBeats : []);
    const beatList = Object.values(selectedTape.beats || {});
    const stampLabel = entry.completedSideB
      ? cleanBureauText(selectedTape.sideBStamp || selectedTape.endingStamp)
      : entry.completedSideA
        ? cleanBureauText(entry.endingStamp || selectedTape.endingStamp)
        : 'UNSTAMPED — COMPLETE SIDE A AT WAVE 5';

    const beatsHtml = beatList
      .map((beat) => {
        const isUnlocked = unlockedSet.has(beat.id);
        const waveNum = getBeatWaveNumber(beat.id);
        if (!isUnlocked) {
          return `
            <div class="transcript-beat redacted">
              <div class="transcript-beat-head">${escapeHtml(beat.label || `WAVE ${waveNum}`)} | LOCKED</div>
              <div>[REDACTED — REACH WAVE ${waveNum}]</div>
            </div>
          `;
        }
        const linesHtml = (beat.lines || [])
          .map((line) => {
            const sp = SPEAKER_BADGES[line.speaker] || { name: line.speaker, color: '#5a5143' };
            return `<div><strong style="color:${sp.color}">[${escapeHtml(sp.name)}]</strong> ${escapeHtml(cleanBureauText(line.text))}</div>`;
          })
          .join('');
        return `
          <div class="transcript-beat">
            <div class="transcript-beat-head">${escapeHtml(beat.label || `WAVE ${waveNum}`)} | TRANSCRIBED</div>
            ${linesHtml}
          </div>
        `;
      })
      .join('');

    this.els.tapeTranscriptPanel.innerHTML = `
      <div class="transcript-beat">
        <div class="transcript-beat-head">${escapeHtml(selectedTape.serial)} | ${escapeHtml(cleanBureauText(selectedTape.title))} | ${escapeHtml(stampLabel)}</div>
        <div>${escapeHtml(cleanBureauText(selectedTape.synopsis || selectedTape.tagline || ''))}</div>
      </div>
      ${beatsHtml}
    `;
  }

  setCompassZone(name) {
    if (this.els.compassZone) {
      this.els.compassZone.textContent = cleanBureauText(name || 'OUTPOST 79');
    }
  }

  renderMapSelector({ mapDefs, unlockedMaps, selectedMap, bestWave, credits, onSelectMap }) {
    if (!this.els.mapSelector) return;
    this.els.mapSelector.innerHTML = '';
    for (const m of mapDefs) {
      const unlocked = unlockedMaps.includes(m.id) || (m.unlockWave > 0 && bestWave >= m.unlockWave);
      const active = selectedMap === m.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `map-chip${active ? ' active' : ''}${unlocked ? '' : ' locked'}`;
      const sub = active ? 'ACTIVE' : unlocked ? 'SELECT' : `W${m.unlockWave} | ${m.cost} CR`;
      btn.innerHTML = `
        <span class="map-chip-name">${escapeHtml(m.label)}</span>
        <span class="map-chip-sub">${escapeHtml(sub)}</span>
      `;
      if (!unlocked && credits < m.cost) {
        btn.title = `Reach Wave ${m.unlockWave} or earn ${m.cost} Credits`;
      }
      btn.addEventListener('click', () => {
        this._emitUiClick();
        onSelectMap?.(m.id);
      });
      this.els.mapSelector.appendChild(btn);
    }
  }

  renderActivePerks(perkState = {}, perkDefs = []) {
    if (!this.els.activePerks) return;
    this.els.activePerks.innerHTML = '';
    for (const def of perkDefs) {
      const stacks = perkState[def.id] || 0;
      if (stacks <= 0) continue;
      const chip = document.createElement('span');
      chip.className = 'active-perk-chip';
      chip.style.setProperty('--perk-color', def.color || '#d24226');
      const shortName = def.name.split(' ')[0];
      chip.textContent = stacks > 1 ? `${shortName} ×${stacks}` : shortName;
      this.els.activePerks.appendChild(chip);
    }
  }

  spawnDamageNumber(amount, screenX, screenY, { isHeadshot = false, isKill = false, isOvercharge = false } = {}) {
    if (this._dmgPool.length === 0) return;
    const el = this._dmgPool[this._dmgCursor];
    this._dmgCursor = (this._dmgCursor + 1) % this._dmgPool.length;
    el.className = `dmg-num${isOvercharge ? ' overcharge' : isKill ? ' kill' : isHeadshot ? ' hs' : ''}`;
    el.textContent = isHeadshot ? `${amount}!` : String(amount);
    const jitterX = (Math.random() - 0.5) * 18;
    const jitterY = (Math.random() - 0.5) * 10;
    el.style.transform = `translate(${(screenX + jitterX).toFixed(1)}px, ${(screenY + jitterY).toFixed(1)}px) translate(-50%, -50%)`;
    void el.offsetWidth;
    el.classList.add('pop');
  }

  setAimLockHintVisible(visible) {
    this.els.aimLockHint?.classList.toggle('hidden', !visible);
  }

  setMutedState(muted) {
    if (!this.els.btnHudMute) return;
    this.els.btnHudMute.classList.toggle('muted', Boolean(muted));
    this.els.btnHudMute.textContent = muted ? 'MUTE' : 'SFX';
  }

  renderMetaSummary({ rankInfo, rankTitle, credits, bestWave, bestScore, hasClaimable }) {
    if (this.els.metaRank) {
      this.els.metaRank.textContent = rankTitle ? `LV ${rankInfo.rank} | ${rankTitle}` : `LV ${rankInfo.rank}`;
    }
    if (this.els.metaCredits) this.els.metaCredits.textContent = credits.toLocaleString();
    if (this.els.metaModalCredits) this.els.metaModalCredits.textContent = credits.toLocaleString();
    if (this.els.metaBest) this.els.metaBest.textContent = `W${Math.max(1, bestWave || 0)} | ${(bestScore || 0).toLocaleString()}`;
    if (this.els.metaXpFill) this.els.metaXpFill.style.width = `${rankInfo.pct.toFixed(1)}%`;
    this.els.contractsBadge?.classList.toggle('hidden', !hasClaimable);
  }

  renderArmory({ upgrades, upgradeDefs, camos, unlockedCamos, selectedCamo, credits, getCost, onBuyUpgrade, onCamo }) {
    if (this.els.upgradeGrid) {
      this.els.upgradeGrid.innerHTML = '';
      for (const def of upgradeDefs) {
        const tier = upgrades[def.id] || 0;
        const cost = getCost(def.id, tier);
        const card = document.createElement('div');
        card.className = 'upgrade-card';
        const pips = Array.from({ length: def.maxTier }, (_, i) =>
          `<span class="u-pip${i < tier ? ' filled' : ''}"></span>`
        ).join('');
        card.innerHTML = `
          <div>
            <div class="u-name">${escapeHtml(def.name)}</div>
            <div class="u-desc">${escapeHtml(cleanBureauText(def.desc))}</div>
            <div class="u-pips">${pips}</div>
          </div>
        `;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'buy-btn';
        if (cost === null) {
          btn.textContent = 'MAX';
          btn.disabled = true;
        } else {
          btn.textContent = `${cost} CR`;
          btn.disabled = credits < cost;
          btn.addEventListener('click', () => onBuyUpgrade?.(def.id));
        }
        card.appendChild(btn);
        this.els.upgradeGrid.appendChild(card);
      }
    }

    if (this.els.camoGrid) {
      this.els.camoGrid.innerHTML = '';
      for (const camo of camos) {
        const owned = unlockedCamos.includes(camo.id);
        const active = selectedCamo === camo.id;
        const card = document.createElement('button');
        card.type = 'button';
        card.className = `camo-card${active ? ' active' : ''}`;
        card.innerHTML = `
          <div class="camo-swatch" style="background: linear-gradient(135deg, #${camo.gunmetal.toString(16).padStart(6, '0')} 50%, #${camo.tan.toString(16).padStart(6, '0')} 50%)"></div>
          <div class="camo-name">${escapeHtml(camo.name)}</div>
          <div class="camo-cost">${active ? 'EQUIPPED' : owned ? 'EQUIP' : `${camo.cost} CR`}</div>
        `;
        card.addEventListener('click', () => onCamo?.(camo.id));
        this.els.camoGrid.appendChild(card);
      }
    }
  }

  renderSkins({
    skins,
    unlockedSkins,
    selectedSkin,
    previewSkinId,
    trialSkinId = null,
    trialEligibleIds = [],
    credits,
    onPreviewSkin,
    onEquipOrBuySkin,
    onTrialSkin,
  }) {
    const activePreview =
      skins.find((s) => s.id === previewSkinId) ||
      skins.find((s) => s.id === selectedSkin) ||
      skins[0];
    if (activePreview) {
      if (this.els.skinPreviewRole) this.els.skinPreviewRole.textContent = cleanBureauText(activePreview.roleLabel);
      if (this.els.skinPreviewName) this.els.skinPreviewName.textContent = cleanBureauText(activePreview.name);
      if (this.els.skinPreviewTagline) this.els.skinPreviewTagline.textContent = cleanBureauText(activePreview.tagline);
      const owned = unlockedSkins.includes(activePreview.id);
      const equipped = selectedSkin === activePreview.id;
      const isTrialActive = trialSkinId === activePreview.id;
      const canTrial = !owned && Array.isArray(trialEligibleIds) && trialEligibleIds.includes(activePreview.id);
      if (this.els.btnSkinAction) {
        const btn = this.els.btnSkinAction;
        btn.className = `buy-btn skin-action-btn${equipped ? ' equipped' : ''}`;
        if (equipped) {
          btn.textContent = 'EQUIPPED';
          btn.disabled = true;
        } else if (owned) {
          btn.textContent = 'EQUIP OPERATOR';
          btn.disabled = false;
        } else {
          btn.textContent = `UNLOCK | ${activePreview.cost} CR`;
          btn.disabled = credits < activePreview.cost;
        }
        btn.onclick = () => onEquipOrBuySkin?.(activePreview.id);
      }
      if (this.els.btnSkinTrial) {
        const tBtn = this.els.btnSkinTrial;
        if (canTrial) {
          tBtn.classList.remove('hidden');
          if (isTrialActive) {
            tBtn.textContent = 'TRIAL ACTIVE (NEXT MATCH)';
            tBtn.disabled = true;
            tBtn.onclick = null;
          } else {
            tBtn.textContent = 'TEST 1 MATCH (AD)';
            tBtn.disabled = false;
            tBtn.onclick = () => onTrialSkin?.(activePreview.id);
          }
        } else {
          tBtn.classList.add('hidden');
          tBtn.onclick = null;
        }
      }
    }

    if (!this.els.skinGrid) return;
    this.els.skinGrid.innerHTML = '';
    for (const skin of skins) {
      const owned = unlockedSkins.includes(skin.id);
      const equipped = selectedSkin === skin.id;
      const isTrial = trialSkinId === skin.id && !owned;
      const isPreviewing = activePreview && activePreview.id === skin.id;
      const [c0, c1, c2] = skin.swatch || [0x555555, 0x333333, 0xffaa22];
      const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `skin-card${equipped ? ' active' : ''}${isPreviewing ? ' selected' : ''}`;
      card.innerHTML = `
        <div class="skin-swatch-tri">
          <span style="background:${hex(c0)}"></span>
          <span style="background:${hex(c1)}"></span>
          <span style="background:${hex(c2)}"></span>
        </div>
        <div class="skin-card-name">${escapeHtml(skin.name)}</div>
        <div class="skin-card-meta">
          <span class="skin-card-role">${escapeHtml(skin.roleLabel)}</span>
          <span class="skin-card-status">${equipped ? 'EQUIPPED' : isTrial ? 'TRIAL' : owned ? 'OWNED' : `${skin.cost} CR`}</span>
        </div>
      `;
      card.addEventListener('click', () => onPreviewSkin?.(skin.id));
      this.els.skinGrid.appendChild(card);
    }
  }

  renderContracts(items, onClaim) {
    if (!this.els.contractList) return;
    this.els.contractList.innerHTML = '';
    for (const c of items) {
      const done = c.progress >= c.target;
      const row = document.createElement('div');
      row.className = 'contract-row';
      row.innerHTML = `
        <div>
          <div class="c-label">${escapeHtml(cleanBureauText(c.label))}</div>
          <div class="c-prog">${Math.min(c.progress, c.target)} / ${c.target} | REWARD: ${c.reward} CR</div>
        </div>
      `;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `buy-btn${c.claimed ? ' equipped' : ''}`;
      if (c.claimed) {
        btn.textContent = 'CLAIMED';
        btn.disabled = true;
      } else if (done) {
        btn.textContent = `CLAIM +${c.reward}`;
        btn.addEventListener('click', () => onClaim?.(c.id));
      } else {
        btn.textContent = 'ACTIVE';
        btn.disabled = true;
      }
      row.appendChild(btn);
      this.els.contractList.appendChild(row);
    }
  }

  _slamStamp(label) {
    const stamp = this.els.endStamp;
    if (!stamp) return;
    stamp.textContent = cleanBureauText(label || 'TAPE EJECTED');
    stamp.style.animation = 'none';
    void stamp.offsetWidth;
    stamp.style.animation = '';
  }

  showDeath(stats = {}) {
    this.els.menu?.classList.add('hidden');
    this.els.pause?.classList.add('hidden');
    this.els.perkOverlay?.classList.add('hidden');
    this.els.respawnOverlay?.classList.add('hidden');
    this.els.scoreboardOverlay?.classList.add('hidden');
    this.els.hud?.classList.add('hidden');
    this.els.sniperScope?.classList.add('hidden');
    this.els.death?.classList.remove('hidden');
    if (this.els.lowHealthPulse) {
      this.els.lowHealthPulse.classList.remove('active');
      this.els.lowHealthPulse.style.opacity = '0';
    }

    const tapeSummary = stats.tapeSummary || null;
    const isCleared = tapeSummary?.stampVariant === 'cleared' || tapeSummary?.stampVariant === 'victory';
    const cardCls = isCleared ? 'victory-card' : 'kia-card';
    if (this.els.endModalCard) {
      this.els.endModalCard.className = `dossier-folder ${cardCls}`;
    }

    if (this.els.endEyebrow) {
      this.els.endEyebrow.textContent = 'OUTPOST 79 | SIDE A REPORT';
      this.els.endEyebrow.className = `modal-eyebrow ${isCleared ? 'victory' : 'kia'}`;
    }
    if (this.els.endTitle) {
      const titleText = tapeSummary?.stampLabel || 'TAPE EJECTED';
      this.els.endTitle.textContent = cleanBureauText(titleText);
      this.els.endTitle.className = `modal-title ${isCleared ? 'victory' : 'kia'}`;
    }
    const bestW = Math.max(stats.wave ?? 1, stats.bestWave ?? 1);
    if (this.els.endSubtitle) {
      this.els.endSubtitle.textContent = `INCIDENT REPORT | BEST WAVE ${bestW}`;
    }
    if (this.els.statSlot4Label) this.els.statSlot4Label.textContent = 'WAVE REACHED';
    if (this.els.btnRedeployLabel) this.els.btnRedeployLabel.textContent = 'REPLAY';
    this.els.tdmEndSummary?.classList.add('hidden');

    // Tape dossier extras
    if (tapeSummary) {
      this._slamStamp(tapeSummary.stampLabel || 'TAPE EJECTED');
      if (this.els.endTapeStrip) this.els.endTapeStrip.classList.remove('hidden');
      if (this.els.endTapeLabel) {
        this.els.endTapeLabel.textContent = cleanBureauText(tapeSummary.tapeLabel || 'TAPE 01');
      }
      const hasStampCard = Boolean(tapeSummary.endingStampText || tapeSummary.nextTapeTeaser);
      this.els.tapeStampCard?.classList.toggle('hidden', !hasStampCard);
      if (this.els.endStampText) {
        this.els.endStampText.textContent = cleanBureauText(
          tapeSummary.endingStampText || (tapeSummary.nextTapeLabel ? `NEXT TAPE: ${tapeSummary.nextTapeLabel}` : '')
        );
      }
      if (this.els.endTeaserText) {
        this.els.endTeaserText.textContent = cleanBureauText(tapeSummary.nextTapeTeaser || tapeSummary.nextTapeLabel || '');
      }
      if (this.els.btnNextTape) {
        const showNext = Boolean(tapeSummary.canPlayNext && tapeSummary.nextTapeLabel);
        this.els.btnNextTape.classList.toggle('hidden', !showNext);
        if (showNext) {
          this.els.btnNextTape.textContent = `PLAY NEXT: ${cleanBureauText(tapeSummary.nextTapeLabel)}`;
        }
      }
    } else {
      this._slamStamp('TAPE EJECTED');
      this.els.endTapeStrip?.classList.add('hidden');
      this.els.tapeStampCard?.classList.add('hidden');
      this.els.btnNextTape?.classList.add('hidden');
    }

    if (this.els.statKills) this.els.statKills.textContent = String(stats.kills ?? 0);
    if (this.els.statHeadshots) this.els.statHeadshots.textContent = String(stats.headshots ?? 0);
    if (this.els.statAccuracy) this.els.statAccuracy.textContent = `${Math.round(stats.accuracy ?? 0)}%`;
    if (this.els.statWave) this.els.statWave.textContent = String(stats.wave ?? 1);
    if (this.els.statScore) this.els.statScore.textContent = (stats.score ?? 0).toLocaleString();
    if (this.els.statStreak) this.els.statStreak.textContent = String(stats.bestStreak ?? 0);
    if (this.els.statCredits) this.els.statCredits.textContent = String(stats.earnedCredits ?? 0);
    if (this.els.statXp) this.els.statXp.textContent = String(stats.earnedXp ?? 0);
    if (this.els.statRank) this.els.statRank.textContent = String(stats.rank ?? 1);
    this.els.newRecordBadge?.classList.toggle('hidden', !stats.isNewRecord);

    if (this.els.btnReviveAd) {
      this.els.btnReviveAd.disabled = !stats.canRevive;
      this.els.btnReviveAd.classList.toggle('hidden', !stats.canRevive);
    }
    if (this.els.btnDoubleCreditsAd) {
      this.els.btnDoubleCreditsAd.disabled = Boolean(stats.creditsDoubled);
      this.els.btnDoubleCreditsAd.textContent = stats.creditsDoubled ? '2x CREDITS CLAIMED' : '2x CREDITS (AD)';
    }
  }

  showMatchEnd(stats = {}) {
    this.showDeath({ ...stats, tapeSummary: null, canRevive: false });
    const outcome = stats.outcome || 'DEFEAT';
    const cls = outcome === 'VICTORY' ? 'victory' : outcome === 'DRAW' ? 'draw' : 'kia';
    const stampLabel = outcome === 'VICTORY' ? 'ALPHA VICTORY' : outcome === 'DRAW' ? 'SPLIT DECISION' : 'REEL LOST';

    if (this.els.endModalCard) {
      this.els.endModalCard.className = `dossier-folder wide-end ${cls}-card`;
    }
    this._slamStamp(stampLabel);
    this.els.endTapeStrip?.classList.add('hidden');
    this.els.tapeStampCard?.classList.add('hidden');
    this.els.btnNextTape?.classList.add('hidden');

    if (this.els.endEyebrow) {
      this.els.endEyebrow.textContent = `TDM 4v4 | ${stats.mapName || 'OUTPOST 79'}`;
      this.els.endEyebrow.className = `modal-eyebrow ${cls}`;
    }
    if (this.els.endTitle) {
      this.els.endTitle.textContent = outcome;
      this.els.endTitle.className = `modal-title ${cls}`;
    }
    if (this.els.endSubtitle) {
      this.els.endSubtitle.textContent =
        outcome === 'VICTORY'
          ? 'SIDE A SECURED | +60 CR HAZARD PAY'
          : outcome === 'DRAW'
            ? 'SPLIT DECISION | BOTH SQUADS SIGN THE DISH'
            : 'BRAVO KEPT THE REEL | AUTO-REVERSING';
    }
    if (this.els.statSlot4Label) this.els.statSlot4Label.textContent = 'DEATHS';
    if (this.els.statWave) this.els.statWave.textContent = String(stats.deaths ?? 0);
    if (this.els.btnRedeployLabel) this.els.btnRedeployLabel.textContent = 'PLAY AGAIN';

    this.els.tdmEndSummary?.classList.remove('hidden');
    if (this.els.endAlphaScore) this.els.endAlphaScore.textContent = String(stats.alphaScore ?? 0);
    if (this.els.endBravoScore) this.els.endBravoScore.textContent = String(stats.bravoScore ?? 0);
    if (this.els.endMvpLabel) this.els.endMvpLabel.textContent = `MVP: ${stats.mvpName || 'YOU'} (${stats.mvpKills ?? 0} K)`;
    if (this.els.endScoreboard) {
      const renderCol = (rows) => {
        const sorted = [...rows].sort((a, b) => (b.score - a.score) || (b.kills - a.kills));
        return `<div class="tdm-end-col">${sorted
          .map((r) => `<div class="tdm-end-row${r.isYou ? ' is-you' : ''}"><span>${escapeHtml(r.name)}</span><span>${r.kills}/${r.deaths}/${r.assists}</span></div>`)
          .join('')}</div>`;
      };
      this.els.endScoreboard.innerHTML = renderCol(stats.alphaRows || []) + renderCol(stats.bravoRows || []);
    }
  }

  clearTransient() {
    clearTimeout(this.bannerTimer);
    clearTimeout(this.hitmarkerTimer);
    clearTimeout(this._radioToastTimer);
    this.bannerTimer = null;
    this.hitmarkerTimer = null;
    this._radioToastTimer = null;
    this._radioToastPriority = -1;
    if (this.els.killFeed) this.els.killFeed.innerHTML = '';
    if (this.els.scorePopupStack) this.els.scorePopupStack.innerHTML = '';
    if (this.els.damageIndicators) this.els.damageIndicators.innerHTML = '';
    this.els.hitmarker?.classList.remove('active', 'kill', 'headshot');
    this.els.centerBanner?.classList.add('hidden');
    this.hideBanterBeat();
    this.els.reloadWrap?.classList.add('hidden');
    this.els.lowAmmo?.classList.add('hidden');
    this.els.bossBar?.classList.add('hidden');
    this.els.aimLockHint?.classList.add('hidden');
    this.els.fragWarning?.classList.add('hidden');
    this.els.respawnOverlay?.classList.add('hidden');
    this.els.scoreboardOverlay?.classList.add('hidden');
    this.updateAllyTags([]);
    if (this.els.activePerks) this.els.activePerks.innerHTML = '';
    for (const el of this._dmgPool) {
      el.className = 'dmg-num';
    }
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
        <path d="M 88 30 A 108 108 0 0 1 172 30" fill="none" stroke="rgba(210,66,38,0.92)" stroke-width="6.5" stroke-linecap="round" />
        <path d="M 102 41 A 94 94 0 0 1 158 41" fill="none" stroke="rgba(246,176,159,0.45)" stroke-width="2" stroke-linecap="round" />
      </svg>
    `;
    this.els.damageIndicators.appendChild(wrap);
    this.hurtFlash = Math.min(1, this.hurtFlash + 0.65);

    setTimeout(() => {
      wrap.remove();
    }, 980);
  }

  pushKillFeed(killer, victim, weaponName, isHeadshot = false, killerTeam = null, victimTeam = null) {
    const feed = this.els.killFeed;
    if (!feed) return;
    const row = document.createElement('div');
    row.className = `kf-entry${isHeadshot ? ' headshot' : ''}`;

    const kSpan = document.createElement('span');
    kSpan.className = `kf-killer${killerTeam ? ` team-${killerTeam}` : ''}`;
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
    vSpan.className = `kf-victim${victimTeam ? ` team-${victimTeam}` : ''}`;
    vSpan.textContent = victim;
    row.appendChild(vSpan);

    feed.prepend(row);
    while (feed.children.length > 5) {
      feed.lastElementChild.remove();
    }

    setTimeout(() => row.classList.add('fading'), 4200);
    setTimeout(() => row.remove(), 4600);
  }

  _fillPortraitSlot(slot, svg, name, isActive) {
    if (!slot) return;
    if (!svg) {
      slot.classList.add('hidden');
      slot.classList.remove('active', 'speaking', 'dim', 'listening');
      slot.innerHTML = '';
      return;
    }
    const labelHtml = name ? `<span class="portrait-name">${escapeHtml(name)}</span>` : '';
    slot.innerHTML = `${svg}${labelHtml}`;
    slot.classList.remove('hidden');
    slot.classList.toggle('active', Boolean(isActive));
    slot.classList.toggle('speaking', Boolean(isActive));
    slot.classList.toggle('dim', !isActive);
    slot.classList.toggle('listening', !isActive);
  }

  showBanterBeat(beat = {}) {
    const toast = this.els.radioToast;
    const text = cleanBureauText(beat?.text || '');
    if (!toast || !text) return false;

    const speakerName = cleanBureauText(beat.speakerName || beat.name || beat.speaker || 'DISPATCH');
    const speakerColor = beat.speakerColor || beat.color || beat.accent || '#d24226';
    const stepIdx = Math.max(0, Number(beat.stepIdx ?? beat.beatIndex ?? 0));
    const totalSteps = Math.max(1, Number(beat.totalSteps ?? beat.beatTotal ?? 1));
    const isExchange = Boolean(beat.isExchange && beat.partnerPortraitSvg);

    toast.style.setProperty('--toast-accent', speakerColor);
    const bossVisible = this.els.bossBar && !this.els.bossBar.classList.contains('hidden');
    toast.classList.toggle('below-boss', Boolean(bossVisible));

    if (isExchange) {
      if (stepIdx % 2 === 1) {
        this._fillPortraitSlot(this.els.radioPortraitA, beat.partnerPortraitSvg, beat.partnerName || '', false);
        this._fillPortraitSlot(this.els.radioPortraitB, beat.portraitSvg, speakerName, true);
      } else {
        this._fillPortraitSlot(this.els.radioPortraitA, beat.portraitSvg, speakerName, true);
        this._fillPortraitSlot(this.els.radioPortraitB, beat.partnerPortraitSvg, beat.partnerName || '', false);
      }
    } else {
      this._fillPortraitSlot(this.els.radioPortraitA, beat.portraitSvg, speakerName, true);
      this._fillPortraitSlot(this.els.radioPortraitB, null, '', false);
    }

    if (this.els.radioToastSpeaker) this.els.radioToastSpeaker.textContent = speakerName;
    if (this.els.radioToastText) this.els.radioToastText.textContent = text;
    if (this.els.radioToastDots) {
      if (totalSteps > 1) {
        this.els.radioToastDots.classList.remove('hidden');
        this.els.radioToastDots.innerHTML = Array.from(
          { length: totalSteps },
          (_, i) => `<i class="r-dot${i === stepIdx ? ' active' : ''}"></i>`
        ).join('');
      } else {
        this.els.radioToastDots.innerHTML = '';
        this.els.radioToastDots.classList.add('hidden');
      }
    }

    toast.classList.remove('hidden');
    toast.setAttribute('aria-hidden', 'false');
    toast.style.animation = 'none';
    void toast.offsetWidth;
    toast.style.animation = '';

    clearTimeout(this._radioToastTimer);
    this._radioToastTimer = null;
    if (typeof beat.durationMs === 'number' && beat.durationMs > 0) {
      this._radioToastTimer = setTimeout(() => {
        this.hideBanterBeat();
      }, beat.durationMs);
    }
    return true;
  }

  hideBanterBeat() {
    clearTimeout(this._radioToastTimer);
    this._radioToastTimer = null;
    this._radioToastPriority = -1;
    if (this.els.radioToast) {
      this.els.radioToast.classList.add('hidden');
      this.els.radioToast.setAttribute('aria-hidden', 'true');
    }
    this._fillPortraitSlot(this.els.radioPortraitA, null, '', false);
    this._fillPortraitSlot(this.els.radioPortraitB, null, '', false);
    if (this.els.radioToastDots) {
      this.els.radioToastDots.innerHTML = '';
    }
  }

  showRadioToast(text, { speaker = 'OUTPOST RADIO', accent = '#d24226', priority = 0, durationMs = 3200, portraitSvg = null } = {}) {
    const toast = this.els.radioToast;
    if (!toast || !text) return false;
    const isVisible = !toast.classList.contains('hidden');
    if (isVisible && priority < this._radioToastPriority) {
      return false;
    }
    this._radioToastPriority = priority;
    return this.showBanterBeat({
      speakerName: speaker,
      speakerColor: accent,
      portraitSvg,
      text,
      stepIdx: 0,
      totalSteps: 1,
      isExchange: false,
      durationMs,
    });
  }

  showCenterBanner(title, subtitle = '', accentColor = '#d24226', durationMs = 2400) {
    const banner = this.els.centerBanner;
    if (!banner) return;
    banner.style.setProperty('--banner-accent', accentColor);
    if (this.els.bannerTitle) this.els.bannerTitle.textContent = cleanBureauText(title);
    if (this.els.bannerSubtitle) {
      const sub = cleanBureauText(subtitle);
      this.els.bannerSubtitle.textContent = sub;
      this.els.bannerSubtitle.style.display = sub ? 'block' : 'none';
    }
    banner.classList.remove('hidden');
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

  updateWave(wave, enemies, tapeTag = null) {
    if (this.els.wave) {
      this.els.wave.textContent = tapeTag ? `${cleanBureauText(tapeTag)} — W${wave ?? 1}` : `WAVE ${wave ?? 1}`;
    }
    if (this.els.enemies && enemies !== undefined && enemies !== null) {
      this.els.enemies.textContent = String(enemies);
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
            this.els.lowAmmo.textContent = 'OUT OF AMMO | [1-3]';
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

    // 4. Wave / TDM Scorebar / Score / Streak
    const isTdm = state.mode === 'tdm';
    this.els.waveBadge?.classList.toggle('hidden', isTdm);
    this.els.tdmScorebar?.classList.toggle('hidden', !isTdm);
    if (isTdm) {
      const a = state.tdmAlphaScore ?? 0;
      const b = state.tdmBravoScore ?? 0;
      const goal = state.tdmScoreLimit ?? 35;
      if (this.els.tdmAlphaScore) this.els.tdmAlphaScore.textContent = String(a);
      if (this.els.tdmBravoScore) this.els.tdmBravoScore.textContent = String(b);
      if (this.els.tdmAlphaFill) this.els.tdmAlphaFill.style.width = `${Math.min(100, (a / goal) * 100).toFixed(1)}%`;
      if (this.els.tdmBravoFill) this.els.tdmBravoFill.style.width = `${Math.min(100, (b / goal) * 100).toFixed(1)}%`;
      if (this.els.tdmClock) this.els.tdmClock.textContent = state.tdmClockText || '4:00';
    } else if (state.intermission) {
      if (this.els.wave) {
        this.els.wave.textContent = state.tapeTag ? `${cleanBureauText(state.tapeTag)} — HOLD` : 'INTERMISSION';
      }
      if (this.els.enemies) {
        this.els.enemies.textContent = String(state.enemiesRemaining ?? 0);
      }
    } else {
      this.updateWave(state.wave ?? 1, state.enemiesRemaining ?? 0, state.tapeTag || null);
    }

    if (this.els.score) {
      this.els.score.textContent = (state.score ?? 0).toLocaleString();
    }
    if (this.els.streak) {
      this.els.streak.textContent = String(state.streak ?? 0);
    }

    // 4b. Boss Health Bar
    const boss = state.boss;
    this.els.bossBar?.classList.toggle('hidden', !boss);
    if (boss) {
      if (this.els.bossBarName) this.els.bossBarName.textContent = cleanBureauText(boss.name);
      if (this.els.bossBarHp) this.els.bossBarHp.textContent = `${boss.health} / ${boss.maxHealth}`;
      if (this.els.bossBarFill) {
        const bpct = Math.max(0, Math.min(100, (boss.health / boss.maxHealth) * 100));
        this.els.bossBarFill.style.width = `${bpct.toFixed(1)}%`;
      }
    }
    if (this.els.radioToast && !this.els.radioToast.classList.contains('hidden')) {
      this.els.radioToast.classList.toggle('below-boss', Boolean(boss));
    }

    // 5. Status Pills
    const uavLeft = state.uavTimeLeft ?? 0;
    const stimLeft = state.stimTimeLeft ?? 0;
    const airActive = Boolean(state.airstrikeActive);
    const dblLeft = state.doublePtsLeft ?? 0;
    const instaLeft = state.instaKillLeft ?? 0;
    this.els.pillUav?.classList.toggle('hidden', uavLeft <= 0);
    if (this.els.pillUavTime && uavLeft > 0) {
      this.els.pillUavTime.textContent = `${Math.ceil(uavLeft)}s`;
    }
    this.els.pillStim?.classList.toggle('hidden', stimLeft <= 0);
    if (this.els.pillStimTime && stimLeft > 0) {
      this.els.pillStimTime.textContent = `${Math.ceil(stimLeft)}s`;
    }
    this.els.pillAir?.classList.toggle('hidden', !airActive);
    this.els.pillDbl?.classList.toggle('hidden', dblLeft <= 0);
    if (this.els.pillDblTime && dblLeft > 0) {
      this.els.pillDblTime.textContent = `${Math.ceil(dblLeft)}s`;
    }
    this.els.pillInsta?.classList.toggle('hidden', instaLeft <= 0);
    if (this.els.pillInstaTime && instaLeft > 0) {
      this.els.pillInstaTime.textContent = `${Math.ceil(instaLeft)}s`;
    }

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

    // 8. Amber Phosphor CRT Minimap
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

    const cssSize = 152;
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
    const scale = 2.45;

    ctx.clearRect(0, 0, size, size);

    // Dark amber phosphor CRT screen background
    ctx.fillStyle = uavActive ? '#1c160b' : '#14120e';
    ctx.fillRect(0, 0, size, size);

    // Amber polar range rings & crosshairs
    ctx.strokeStyle = uavActive ? 'rgba(232, 155, 45, 0.34)' : 'rgba(232, 155, 45, 0.18)';
    ctx.lineWidth = 1;
    for (const r of [24, 48, 72]) {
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

    // World perimeter frame
    ctx.strokeStyle = 'rgba(232, 155, 45, 0.42)';
    ctx.lineWidth = 1 / scale;
    ctx.strokeRect(-40, -40, 80, 80);

    // Map geometry silhouettes in warm amber/umber phosphor
    for (const s of shapes) {
      const w = s.w ?? 2;
      const d = s.d ?? 2;
      ctx.fillStyle = 'rgba(232, 155, 45, 0.18)';
      if (s.type === 'building') {
        ctx.fillStyle = 'rgba(232, 155, 45, 0.34)';
      } else if (s.type === 'container') {
        ctx.fillStyle = 'rgba(210, 122, 42, 0.32)';
      } else if (s.type === 'heli' || s.type === 'wreck') {
        ctx.fillStyle = 'rgba(232, 155, 45, 0.46)';
      } else if (s.type === 'barrier' || s.type === 'crate') {
        ctx.fillStyle = 'rgba(232, 155, 45, 0.22)';
      }
      ctx.fillRect(s.x - w * 0.5, s.z - d * 0.5, w, d);
      ctx.strokeStyle = 'rgba(232, 155, 45, 0.38)';
      ctx.lineWidth = 0.7 / scale;
      ctx.strokeRect(s.x - w * 0.5, s.z - d * 0.5, w, d);
    }

    ctx.restore();

    // Subtle idle phosphor sweep (brightens when UAV is active)
    this.radarSweepAngle = (this.radarSweepAngle + dt * (uavActive ? 2.5 : 0.9)) % (Math.PI * 2);
    const sweepR = size * 0.62;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.radarSweepAngle);
    const grad = ctx.createLinearGradient(0, 0, sweepR * 0.7, -sweepR * 0.7);
    grad.addColorStop(0, uavActive ? 'rgba(232, 155, 45, 0.36)' : 'rgba(232, 155, 45, 0.14)');
    grad.addColorStop(1, 'rgba(232, 155, 45, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, sweepR, -Math.PI * 0.3, 0);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = uavActive ? 'rgba(232, 155, 45, 0.9)' : 'rgba(232, 155, 45, 0.35)';
    ctx.lineWidth = uavActive ? 1.6 : 1;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(sweepR, 0);
    ctx.stroke();
    ctx.restore();

    // Blips (Alpha cyan & Bravo red kept razor-readable against dark amber CRT)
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

      const isAlly = b.team === 'alpha';
      if (b.firing && !isAlly) {
        ctx.fillStyle = 'rgba(255, 69, 58, 0.38)';
        ctx.beginPath();
        ctx.arc(px, py, 7, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = isAlly ? '#38bdf8' : b.type === 'heavy' ? '#e89b2d' : '#ff453a';
      ctx.beginPath();
      ctx.arc(px, py, clamped ? 3 : isAlly ? 3.5 : b.type === 'heavy' ? 4.2 : 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(242, 235, 218, 0.85)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }

    // Player amber FOV cone & crisp cyan chevron
    ctx.save();
    ctx.translate(cx, cy);
    const fovGrad = ctx.createRadialGradient(0, 0, 3, 0, 0, 48);
    fovGrad.addColorStop(0, 'rgba(232, 155, 45, 0.28)');
    fovGrad.addColorStop(1, 'rgba(232, 155, 45, 0)');
    ctx.fillStyle = fovGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 48, -Math.PI * 0.5 - 0.56, -Math.PI * 0.5 + 0.56);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#38bdf8';
    ctx.strokeStyle = '#14120e';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -7.5);
    ctx.lineTo(5, 5.5);
    ctx.lineTo(0, 2.8);
    ctx.lineTo(-5, 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Cardinal N marker rotating around perimeter
    const nRadius = cx - 9;
    const nx = cx + (0 * cosY - (-1) * sinY) * nRadius;
    const ny = cy + (0 * sinY + (-1) * cosY) * nRadius;
    ctx.fillStyle = '#e89b2d';
    ctx.font = 'bold 10px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', nx, ny);
    ctx.restore();
  }
}
