import '@fontsource/archivo-black/latin-400.css';
import '@fontsource/ibm-plex-sans/latin-400.css';
import '@fontsource/ibm-plex-sans/latin-500.css';
import '@fontsource/ibm-plex-sans/latin-600.css';
import '@fontsource/ibm-plex-sans/latin-700.css';
import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/ibm-plex-mono/latin-500.css';
import '@fontsource/ibm-plex-mono/latin-700.css';
import '@fontsource/courier-prime/latin-400.css';
import '@fontsource/courier-prime/latin-700.css';

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { GAME_CONFIG, WEAPONS, SCORESTREAKS } from './config.js';
import { createTextureLibrary } from './textures.js';
import { SoundEngine } from './audio.js';
import { buildCombatMap } from './map.js';
import { PlayerController, hasLineOfSight } from './physics.js';
import { VFXManager } from './vfx.js';
import { WeaponSystem } from './weapons.js';
import { EnemyManager } from './enemies.js';
import { HUDController } from './hud.js';
import { platform } from './platform.js';
import {
  metaStore,
  UPGRADE_DEFS,
  CAMO_DEFS,
  MAP_DEFS,
  TRIAL_SKIN_IDS,
  computeRankInfo,
  getUpgradeCost,
} from './meta.js';
import { QUIPS, pickQuip, getRankTitle } from './quips.js';
import {
  PERK_DEFS,
  createPerkState,
  addPerk,
  rollPerkChoices,
  computePerkMods,
} from './perks.js';
import { FieldDropManager } from './drops.js';
import { TouchController } from './touch.js';
import { gamertagDeck, sampleBotPing } from './gamertags.js';
import { AdaptiveDDA, DIFFICULTY_TIERS } from './dda.js';
import { SKIN_CATALOG, SKINS_BY_ID, resolveBotSkin } from './skins.js';
import { SkinPreviewRenderer } from './skinPreview.js';
import {
  STORY_CAST,
  STORY_TAPES,
  STORY_TAPES_BY_ID,
  BanterQueue,
} from './storylines.js';

const runtimeErrors = [];
window.addEventListener('error', (e) => {
  runtimeErrors.push(`${e.message || e.error || 'Unknown error'}${e.filename ? ` (${e.filename}:${e.lineno})` : ''}`);
});
window.addEventListener('unhandledrejection', (e) => {
  runtimeErrors.push(`UnhandledPromiseRejection: ${e.reason?.message || e.reason}`);
});

platform.loadingStart();

// Easter Egg #9: Dev Console '79 Test Pattern & read-only ping
try {
  console.log(
    '%cOUTPOST DUSTLINE // ARCHIVE BOOT \'79 — If you\'re reading this, stop peeking at the tape deck.',
    'background:#1e1914;color:#f5a623;font-family:monospace;font-weight:bold;padding:6px 10px;border-left:3px solid #f5a623;'
  );
  Object.defineProperty(window, 'dustlinePing', {
    value: () => 'PONG (1979ms — normal for desert dial-up)',
    writable: false,
    configurable: true,
  });
} catch {}

const container = document.getElementById('canvas-container');

// -----------------------------------------------------------------------------
// Three.js Renderer, Scene, Camera & Optional Bloom Post-Processing
// -----------------------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(
  GAME_CONFIG.baseFov,
  window.innerWidth / window.innerHeight,
  0.04,
  420
);
camera.rotation.order = 'YXZ';
scene.add(camera);

let composer = null;
let bloomPass = null;
let quality = metaStore.data.settings.quality || 'high';

function initPostProcessing() {
  try {
    composer = new EffectComposer(renderer);
    const renderPass = new RenderPass(scene, camera);
    composer.addPass(renderPass);
    bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.24,
      0.32,
      0.92
    );
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());
  } catch (err) {
    composer = null;
    bloomPass = null;
    runtimeErrors.push(`PostProcessing fallback: ${err.message}`);
  }
}
initPostProcessing();

// -----------------------------------------------------------------------------
// Core Game Modules
// -----------------------------------------------------------------------------
const textureLib = createTextureLibrary(renderer);
if (textureLib.envMap) {
  scene.environment = textureLib.envMap;
}
const soundEngine = new SoundEngine();
const mapData = buildCombatMap(scene, textureLib);
const vfxManager = new VFXManager(scene);
if (typeof vfxManager.setMapData === 'function') {
  vfxManager.setMapData(mapData);
}
const drops = new FieldDropManager(scene);
const player = new PlayerController(camera, mapData, soundEngine);
const weapons = new WeaponSystem(camera, scene, textureLib, soundEngine, vfxManager, mapData);
const enemies = new EnemyManager(scene, mapData, textureLib, soundEngine, vfxManager);
enemies.setSkinResolver((info) =>
  resolveBotSkin({
    ...info,
    mapId:
      gameMode === 'survival'
        ? getEffectiveTape()?.mapId || 'dustline'
        : metaStore.data.selectedMap || 'dustline',
  })
);
let previewSkinId = metaStore.getActiveSkinId();
let trialSkinId = null;
function getEffectiveSkinId() {
  return trialSkinId || metaStore.getActiveSkinId();
}
const skinPreview = new SkinPreviewRenderer(document.getElementById('skin-preview-canvas'));

// Apply initial saved settings, camo & operator gloves
let isMuted = Boolean(metaStore.data.settings.muted);
let adForcedMute = false;
function syncAudioMute() {
  soundEngine.setMuted?.(isMuted || adForcedMute);
}

player.setSensitivity(metaStore.data.settings.sensitivity ?? 1.0);
soundEngine.setMasterVolume(metaStore.data.settings.volume ?? 0.8);
syncAudioMute();
weapons.applyCamo(metaStore.getActiveCamo());
weapons.applyOperatorSkin(SKINS_BY_ID[metaStore.getActiveSkinId()]);

function applyQuality(mode, save = true) {
  quality = ['high', 'medium', 'low'].includes(mode) ? mode : 'high';
  const dpr = window.devicePixelRatio || 1;
  const sun = mapData.sunLight;
  const staticLights = mapData.staticPointLights || [];

  if (quality === 'high') {
    renderer.setPixelRatio(Math.min(dpr, 2));
    renderer.shadowMap.enabled = true;
    if (sun) {
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    }
    staticLights.forEach((l) => { l.visible = true; });
    vfxManager.setDynamicLightsEnabled?.(true);
  } else if (quality === 'medium') {
    renderer.setPixelRatio(Math.min(dpr, 1.25));
    renderer.shadowMap.enabled = true;
    if (sun) {
      sun.castShadow = true;
      sun.shadow.mapSize.set(1024, 1024);
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    }
    staticLights.forEach((l, i) => { l.visible = i < 2; });
    vfxManager.setDynamicLightsEnabled?.(true);
  } else {
    // Low preset tailored for 4GB Chromebooks & mobile GPUs
    renderer.setPixelRatio(1);
    renderer.shadowMap.enabled = false;
    if (sun) sun.castShadow = false;
    staticLights.forEach((l) => { l.visible = false; });
    vfxManager.setDynamicLightsEnabled?.(false);
  }

  renderer.setSize(window.innerWidth, window.innerHeight);
  if (composer) composer.setSize(window.innerWidth, window.innerHeight);
  if (bloomPass) bloomPass.setSize(window.innerWidth, window.innerHeight);
  if (save) metaStore.updateSettings({ quality });
}
applyQuality(quality, false);

// Hide weapon viewmodel during menu orbit
function setViewmodelVisible(visible) {
  if (weapons.viewmodelGroup) {
    weapons.viewmodelGroup.visible = visible;
  }
}
setViewmodelVisible(false);

// -----------------------------------------------------------------------------
// Game State
// -----------------------------------------------------------------------------
const TDM_SCORE_LIMIT = 35;
const TDM_DURATION_SEC = 240;

let gameMode = metaStore.data.settings.gameMode === 'tdm' ? 'tdm' : 'survival';
let selectedTapeId = metaStore.data.storyProgress?.selectedTapeId || 'tape_01';
if (!STORY_TAPES_BY_ID[selectedTapeId]) selectedTapeId = 'tape_01';
let trialTapeId = null;
let selectedArchiveTapeId = selectedTapeId;
let storyWaveFlags = { mid: false, firstKill: false };
let tapeSideAClearedThisRun = false;
let tapeSideBClearedThisRun = false;
let lastDeathTapeSummary = null;

function getEffectiveTape() {
  return STORY_TAPES_BY_ID[trialTapeId || selectedTapeId] || STORY_TAPES[0];
}

function getTapeTag(tape) {
  if (!tape) return null;
  if (typeof tape.spineLabel === 'string' && tape.spineLabel.includes(':')) {
    return tape.spineLabel.split(':')[0].trim();
  }
  return `TAPE ${String(STORY_TAPES.findIndex((t) => t.id === tape.id) + 1 || 1).padStart(2, '0')}`;
}

function getPerkMemoForWave(tape, waveCleared) {
  const memos = tape?.perkMemos;
  if (!memos) return '';
  if (typeof memos[waveCleared] === 'string' && memos[waveCleared]) return memos[waveCleared];
  if (Array.isArray(memos.loop) && memos.loop.length > 0) {
    return memos.loop[Math.abs(waveCleared) % memos.loop.length];
  }
  return '';
}

function convertVoiceSweepToRatio(vp) {
  if (!vp) return {};
  const freq = Number(vp.freq) || 420;
  const rawSweep = Number(vp.sweep);
  // storylines.js stores sweep as Hz delta; audio.js expects ratio multiplier.
  const ratio = Number.isFinite(rawSweep)
    ? Math.max(0.45, Math.min(2.0, (freq + rawSweep) / Math.max(80, freq)))
    : 1.12;
  return { ...vp, sweep: ratio };
}

let banterQueue = null;
banterQueue = new BanterQueue({
  onShowBeat: (payload) => {
    const cast = STORY_CAST[payload.speaker] || null;
    if (cast?.voiceProfile) {
      soundEngine.playVoiceBlip?.(convertVoiceSweepToRatio(cast.voiceProfile), payload.beatIndex || 0);
    } else if (payload.voiceProfile) {
      soundEngine.playVoiceBlip?.(convertVoiceSweepToRatio(payload.voiceProfile), payload.beatIndex || 0);
    }
    if (payload.tapeId && payload.beatId) {
      metaStore.recordTapeBeat(payload.tapeId, payload.beatId);
    }
    const activeLines = banterQueue?.active?.lines || [];
    const partnerIdx = payload.isExchange
      ? activeLines.findIndex((ln, i) => i !== payload.beatIndex)
      : -1;
    const partnerLine = partnerIdx >= 0 ? activeLines[partnerIdx] : null;
    const partnerCast = partnerLine ? STORY_CAST[partnerLine.speaker] || null : null;

    const beatView = {
      speakerId: payload.speaker,
      speakerName: payload.name || cast?.name || payload.speaker || 'RADIO',
      speakerColor: payload.color || cast?.color || '#e89b2d',
      portraitSvg: payload.portraitSvg || cast?.portraitSvg || '',
      partnerPortraitSvg: partnerLine?.portraitSvg || partnerCast?.portraitSvg || '',
      partnerName: partnerLine?.name || partnerCast?.name || '',
      text: payload.text || '',
      stepIdx: payload.beatIndex || 0,
      totalSteps: payload.beatTotal || 1,
      isExchange: Boolean(payload.isExchange),
      label: payload.label || null,
    };

    if (typeof hud?.showBanterBeat === 'function') {
      hud.showBanterBeat(beatView);
    } else if (typeof hud?.showRadioToast === 'function') {
      hud.showRadioToast(beatView.text, {
        speaker: beatView.speakerName,
        accent: beatView.speakerColor,
        priority: payload.priority ?? 1,
        durationMs: payload.durationMs || 3000,
      });
    }
  },
  onHide: () => {
    hud?.hideBanterBeat?.();
  },
});

function enqueueRadioLine(text, { speaker = 'HR', accent = null, priority = 1, durationMs = 3200 } = {}) {
  if (!text) return false;
  const keyMap = {
    'STATION DIRECTOR': 'DIR',
    'OUTPOST RADIO': 'HR',
    'ALPHA COMMS': 'HR',
    'RECON': 'INT',
    'AIR OPS': 'DIR',
    'FACILITIES': 'INS',
    'FILTER CHECK': 'INS',
    'SUPPLY DROP': 'INT',
  };
  const norm = String(speaker || '').toUpperCase();
  const mappedId =
    STORY_CAST[norm]
      ? norm
      : Object.entries(keyMap).find(([k]) => norm.includes(k))?.[1] || 'HR';
  return banterQueue.enqueueLine({
    speaker: mappedId,
    text,
    accent: accent || STORY_CAST[mappedId]?.color || '#e89b2d',
    priority,
    durationMs,
  });
}
let difficulty = DIFFICULTY_TIERS[metaStore.data.settings.difficulty]
  ? metaStore.data.settings.difficulty
  : 'standard';
const dda = new AdaptiveDDA(difficulty, metaStore.getDdaBias(difficulty));
enemies.setDDA(dda);

let gameState = 'MENU'; // 'MENU' | 'LOBBY' | 'PLAYING' | 'RESPAWNING' | 'PAUSED' | 'PERK_DRAFT' | 'DEAD' | 'MATCH_END'
let selectedLoadout = 'm4a1';
let pointerLockedOnce = false;
let matchElapsed = 0;
let menuOrbitAngle = 0.6;
let perks = createPerkState();
let perkMods = computePerkMods(perks);
let currentPerkChoices = [];
let perkRerollUsed = false;
let pendingNextWave = 2;

// TDM-specific state
let tdmRoster = [];
let tdmAlphaScore = 0;
let tdmBravoScore = 0;
let tdmTimeLeft = TDM_DURATION_SEC;
let playerDeaths = 0;
let playerAssists = 0;
let playerRespawnTimer = 0;
let playerLastKiller = null;
let streakBoostUsed = false;
let scoreboardHeld = false;
let lobbyTimers = [];
let footstepSoundTimer = 0;
let playerPingPhase = Math.random() * Math.PI * 2;
let fragWarnActive = false;
let tdmLeadState = 'tied';
let bossPhaseFlags = { half: false, low: false };
let firedGamertagWinks = new Set();
let menuIdleSec = 0;
let idleWhirPlayed = false;
let defaultMenuNote = '';

function formatClock(sec) {
  const s = Math.max(0, Math.ceil(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

function clearLobbyTimers() {
  for (const id of lobbyTimers) clearTimeout(id);
  lobbyTimers = [];
}

function buildTDMRoster() {
  // Balanced realistic 4v4 lobby: Alpha = YOU + 3 allies; Bravo = 4 enemies
  const alphaArchs = ['rusher', 'support', 'anchor'];
  const bravoArchs = ['rusher', 'flanker', 'anchor', 'sniper'];
  const tags = gamertagDeck.draw(alphaArchs.length + bravoArchs.length);
  const roster = [];
  let cursor = 0;
  for (const arch of alphaArchs) {
    roster.push(gamertagDeck.createBotIdentity('alpha', arch, tags[cursor++]));
  }
  for (const arch of bravoArchs) {
    roster.push(gamertagDeck.createBotIdentity('bravo', arch, tags[cursor++]));
  }
  return roster;
}

function buildScoreboardRows() {
  const botRows = enemies.getRosterStats().map((b) => ({
    name: b.gamertag,
    team: b.team,
    rank: b.rank,
    kills: b.kills,
    deaths: b.deaths,
    assists: b.assists,
    score: b.score,
    ping: sampleBotPing(b, matchElapsed),
    alive: b.alive,
    isYou: false,
  }));
  const playerRank = computeRankInfo(metaStore.data.xp).rank;
  const playerPing = Math.max(11, Math.round(18 + Math.sin(matchElapsed * 0.9 + playerPingPhase) * 4));
  const youRow = {
    name: 'YOU',
    team: 'alpha',
    rank: playerRank,
    kills: stats.kills,
    deaths: playerDeaths,
    assists: playerAssists,
    score: stats.score,
    ping: playerPing,
    alive: gameState !== 'RESPAWNING',
    isYou: true,
  };
  return {
    alphaRows: [youRow, ...botRows.filter((r) => r.team === 'alpha')],
    bravoRows: botRows.filter((r) => r.team === 'bravo'),
  };
}

const stats = {
  health: GAME_CONFIG.maxHealth,
  maxHealth: GAME_CONFIG.maxHealth,
  timeSinceDamage: 99,
  invulnTimer: 0,
  score: 0,
  kills: 0,
  headshots: 0,
  fragKills: 0,
  shotsFired: 0,
  shotsHit: 0,
  streak: 0,
  streakCycle: 0, // loops every 7 kills so streaks can be earned repeatedly
  bestStreak: 0,
  wave: 1,
  intermissionTimer: 0,
  multikillCount: 0,
  multikillTimer: 0,
  doublePtsTimer: 0,
  instaKillTimer: 0,
  reviveUsed: false,
  lastRunCredits: 0,
  lastRunXp: 0,
  creditsDoubled: false,
  isNewRecord: false,
  lastRank: 1,
};

const killstreaks = {
  uav: { ready: false, earnedThisCycle: false, activeTime: 0 },
  overcharge: { ready: false, earnedThisCycle: false, activeTime: 0 },
  airstrike: { ready: false, earnedThisCycle: false, activeTime: 0 },
};

const tmpDir = new THREE.Vector3();
const tmpOrigin = new THREE.Vector3();
const tmpLookTarget = new THREE.Vector3(0, 2.8, 0);
const tmpBlastOrigin = new THREE.Vector3();
const tmpProj = new THREE.Vector3();
let adsToggled = false;
let rmbHeld = false;
let needsPauseRender = false;
let lockAcquireTime = 0;
let damageNumbersEnabled = metaStore.data.settings.damageNumbers !== false;
let touchMode = metaStore.data.settings.touchMode || 'auto';

function applyAtmosphere(envId, fogDensityMult = 1.0) {
  const res = mapData.setAtmosphere?.(envId);
  if (res) {
    if (scene.fog && Number.isFinite(fogDensityMult) && fogDensityMult !== 1.0) {
      scene.fog.density = Math.max(0.001, scene.fog.density * fogDensityMult);
    }
    renderer.toneMappingExposure = res.exposure ?? 1.05;
    hud.setCompassZone(res.name);
  }
}

function applyTapeAtmosphere(tape) {
  const target = tape || getEffectiveTape();
  if (!target) {
    applyAtmosphere(metaStore.data.selectedMap || 'dustline', 1.0);
    return;
  }
  applyAtmosphere(target.mapId || 'dustline', target.fogDensityMult ?? 1.0);
}

const touchControls = new TouchController({
  onMove: (fwd, right, sprint) => {
    player.setTouchMove(fwd, right, sprint);
  },
  onLook: (dx, dy) => {
    if (gameState !== 'PLAYING') return;
    const wState = weapons.getState();
    player.onMouseMove(dx, dy, wState.isAds);
    weapons.addMouseSway(dx, dy);
  },
  onFire: (down) => {
    if (gameState !== 'PLAYING') return;
    soundEngine.resume();
    weapons.setFiring(down);
  },
  onAdsToggle: () => {
    if (gameState !== 'PLAYING') return;
    adsToggled = !adsToggled;
    weapons.setAds(adsToggled);
    touchControls.setAdsActive(adsToggled);
  },
  onReload: () => {
    if (gameState !== 'PLAYING') return;
    adsToggled = false;
    weapons.setAds(false);
    touchControls.setAdsActive(false);
    weapons.startReload();
  },
  onJump: () => {
    if (gameState !== 'PLAYING') return;
    player.triggerTouchJump();
  },
  onSlide: () => {
    if (gameState !== 'PLAYING') return;
    player.triggerTouchSlide();
  },
  onSwap: () => {
    if (gameState !== 'PLAYING') return;
    adsToggled = false;
    weapons.setAds(false);
    touchControls.setAdsActive(false);
    weapons.cycleWeapon(1);
  },
  onFrag: () => {
    if (gameState !== 'PLAYING') return;
    camera.getWorldDirection(tmpDir);
    tmpOrigin.copy(player.eyePosition).addScaledVector(tmpDir, 0.5);
    weapons.throwGrenade(tmpOrigin, tmpDir);
  },
  onPause: () => {
    if (gameState === 'PLAYING') pauseMatch();
  },
});
touchControls.setMode(touchMode);

function syncWeaponModifiers() {
  const metaBonus = metaStore.getBonusStats();
  weapons.setModifiers({
    reloadMult: perkMods.reloadMult,
    damageMult: perkMods.damageMult,
    pierceCount: perkMods.pierceCount,
    adsSpeedMult: perkMods.adsSpeedMult,
    fragRadiusMult: perkMods.fragRadiusMult,
    fragDamageMult: perkMods.fragDamageMult,
    reserveMult: metaBonus.reserveMult,
    extraMaxFrags: metaBonus.extraFrags + perkMods.extraMaxFrags,
    instaKill: stats.instaKillTimer > 0,
  });
}

// Kinetic Slide perk hook
player.onSlide = () => {
  if (gameState === 'PLAYING' && perkMods.kineticSlide) {
    weapons.restoreMagFraction(0.35);
    hud.showScorePopup('KINETIC RELOAD', false);
  }
};

// -----------------------------------------------------------------------------
// Meta UI Helpers
// -----------------------------------------------------------------------------
function refreshMetaUI() {
  const d = metaStore.data;
  const rankInfo = computeRankInfo(d.xp);
  const hasClaimable = d.daily.items.some((c) => !c.claimed && c.progress >= c.target);
  hud.renderMetaSummary({
    rankInfo,
    rankTitle: getRankTitle(rankInfo.rank),
    credits: d.credits,
    bestWave: d.bestWave,
    bestScore: d.bestScore,
    hasClaimable,
  });
  hud.renderMapSelector({
    mapDefs: MAP_DEFS,
    unlockedMaps: d.unlockedMaps,
    selectedMap: d.selectedMap,
    bestWave: d.bestWave,
    credits: d.credits,
    onSelectMap: (mapId) => {
      const res = metaStore.selectOrBuyMap(mapId);
      if (res.ok) {
        soundEngine.resume();
        soundEngine.playTapeClick?.();
        if (gameMode === 'tdm') applyAtmosphere(mapId);
        refreshMetaUI();
      }
    },
  });
  hud.renderTapeRack?.({
    tapes: STORY_TAPES,
    storyProgress: d.storyProgress,
    selectedTapeId: trialTapeId || selectedTapeId,
    trialTapeId,
    credits: d.credits,
    isTapeUnlocked: (tapeIdOrObj, tapeDef) => {
      const id = typeof tapeIdOrObj === 'string' ? tapeIdOrObj : tapeIdOrObj?.id;
      const def = tapeDef || (typeof tapeIdOrObj === 'object' ? tapeIdOrObj : STORY_TAPES_BY_ID[id]);
      return metaStore.isTapeUnlocked(id, def);
    },
    onSelectTape: (tapeId) => {
      const tape = STORY_TAPES_BY_ID[tapeId];
      if (!tape) return;
      selectedTapeId = tape.id;
      selectedArchiveTapeId = tape.id;
      if (metaStore.isTapeUnlocked(tape.id, tape)) {
        metaStore.selectOrBuyTape(tape.id, tape);
      }
      soundEngine.resume();
      soundEngine.playTapeClick?.();
      soundEngine.playTapeWhir?.();
      if (gameMode === 'survival') applyTapeAtmosphere(tape);
      refreshMetaUI();
    },
    onBuyTape: (tapeId) => {
      const tape = STORY_TAPES_BY_ID[tapeId];
      if (!tape) return;
      const res = metaStore.selectOrBuyTape(tape.id, tape);
      if (res.ok) {
        selectedTapeId = tape.id;
        selectedArchiveTapeId = tape.id;
        if (trialTapeId === tape.id) trialTapeId = null;
        soundEngine.resume();
        soundEngine.playPerkSelect?.();
        if (gameMode === 'survival') applyTapeAtmosphere(tape);
        refreshMetaUI();
      }
    },
    onTrialTape: async (tapeId) => {
      const tape = STORY_TAPES_BY_ID[tapeId];
      if (!tape || !tape.unlock?.adTrial) return;
      const rewarded = await platform.requestRewardedAd({
        onStart: () => { adForcedMute = true; syncAudioMute(); },
        onEnd: () => { adForcedMute = false; syncAudioMute(); },
      });
      if (!rewarded) return;
      trialTapeId = tape.id;
      selectedTapeId = tape.id;
      soundEngine.resume();
      soundEngine.playPerkSelect?.();
      if (gameMode === 'survival') applyTapeAtmosphere(tape);
      refreshMetaUI();
    },
  });
  hud.renderTapeArchive?.({
    tapes: STORY_TAPES,
    storyProgress: d.storyProgress,
    selectedArchiveTapeId,
    isTapeUnlocked: (tapeIdOrObj, tapeDef) => {
      const id = typeof tapeIdOrObj === 'string' ? tapeIdOrObj : tapeIdOrObj?.id;
      const def = tapeDef || (typeof tapeIdOrObj === 'object' ? tapeIdOrObj : STORY_TAPES_BY_ID[id]);
      return metaStore.isTapeUnlocked(id, def);
    },
    onSelectArchiveTape: (tapeId) => {
      if (!STORY_TAPES_BY_ID[tapeId]) return;
      selectedArchiveTapeId = tapeId;
      soundEngine.resume();
      soundEngine.playTapeClick?.();
      refreshMetaUI();
    },
  });
  hud.renderArmory({
    upgrades: d.upgrades,
    upgradeDefs: UPGRADE_DEFS,
    camos: CAMO_DEFS,
    unlockedCamos: d.unlockedCamos,
    selectedCamo: d.selectedCamo,
    credits: d.credits,
    getCost: getUpgradeCost,
    onBuyUpgrade: (id) => {
      if (metaStore.buyUpgrade(id)) {
        soundEngine.resume();
        soundEngine.playPerkSelect?.();
        refreshMetaUI();
      }
    },
    onCamo: (id) => {
      const res = metaStore.selectOrBuyCamo(id);
      if (res.ok) {
        soundEngine.resume();
        soundEngine.playPerkSelect?.();
        weapons.applyCamo(metaStore.getActiveCamo());
        refreshMetaUI();
      }
    },
  });
  hud.renderSkins({
    skins: SKIN_CATALOG,
    unlockedSkins: d.unlockedSkins || ['cassette_tech'],
    selectedSkin: d.selectedSkin || 'cassette_tech',
    previewSkinId,
    trialSkinId,
    trialEligibleIds: TRIAL_SKIN_IDS,
    credits: d.credits,
    onPreviewSkin: (id) => {
      previewSkinId = id;
      const entry = SKINS_BY_ID[id];
      if (entry) skinPreview.setSkin(entry.skinDef);
      refreshMetaUI();
    },
    onEquipOrBuySkin: (id) => {
      const entry = SKINS_BY_ID[id];
      if (!entry) return;
      const res = metaStore.selectOrBuySkin(entry);
      if (res.ok) {
        if (trialSkinId === id) trialSkinId = null;
        soundEngine.resume();
        soundEngine.playPerkSelect?.();
        weapons.applyOperatorSkin(entry);
        refreshMetaUI();
      }
    },
    onTrialSkin: async (id) => {
      if (!TRIAL_SKIN_IDS.includes(id)) return;
      const entry = SKINS_BY_ID[id];
      if (!entry) return;
      const rewarded = await platform.requestRewardedAd({
        onStart: () => { adForcedMute = true; syncAudioMute(); },
        onEnd: () => { adForcedMute = false; syncAudioMute(); },
      });
      if (!rewarded) return;
      trialSkinId = id;
      weapons.applyOperatorSkin(entry);
      soundEngine.resume();
      soundEngine.playPerkSelect?.();
      refreshMetaUI();
    },
  });
  hud.renderContracts(d.daily.items, (contractId) => {
    const reward = metaStore.claimContract(contractId);
    if (reward > 0) {
      soundEngine.resume();
      soundEngine.playPerkSelect?.();
      refreshMetaUI();
    }
  });
}

// -----------------------------------------------------------------------------
// HUD & UI Callbacks
// -----------------------------------------------------------------------------
const hud = new HUDController({
  onDeploy: () => {
    if (gameMode === 'tdm') {
      openTDMLobby();
      return;
    }
    const tape = getEffectiveTape();
    const allowed = metaStore.isTapeUnlocked(tape.id, tape) || trialTapeId === tape.id;
    if (!allowed) {
      soundEngine.resume();
      soundEngine.playEmptyClick?.();
      return;
    }
    startMatch(selectedLoadout);
  },
  onNextTape: () => {
    const cur = STORY_TAPES_BY_ID[selectedTapeId] || getEffectiveTape();
    const nextId = cur?.nextTapeId;
    const nextTape = nextId ? STORY_TAPES_BY_ID[nextId] : null;
    if (!nextTape) return;
    if (metaStore.isTapeUnlocked(nextTape.id, nextTape)) {
      selectedTapeId = nextTape.id;
      selectedArchiveTapeId = nextTape.id;
      metaStore.selectOrBuyTape(nextTape.id, nextTape);
      refreshMetaUI();
      startMatch(selectedLoadout);
    }
  },
  onUiClick: () => {
    soundEngine.resume();
    soundEngine.playTapeClick?.();
  },
  onLobbySkip: () => finishLobbyAndDeploy(),
  onRespawnSkip: () => respawnPlayerNow(),
  onStreakBoostAd: () => handleStreakBoostAd(),
  onResume: () => resumeMatch(),
  onRestart: () => (gameMode === 'tdm' ? startTDMCombat() : startMatch(selectedLoadout)),
  onRedeploy: async () => {
    await platform.requestMidgameAd({
      onStart: () => { adForcedMute = true; syncAudioMute(); },
      onEnd: () => { adForcedMute = false; syncAudioMute(); },
    });
    if (gameMode === 'tdm') openTDMLobby();
    else startMatch(selectedLoadout);
  },
  onModeChange: (mode) => {
    gameMode = mode === 'survival' ? 'survival' : 'tdm';
    metaStore.updateSettings({ gameMode });
    if (gameMode === 'survival') {
      applyTapeAtmosphere(getEffectiveTape());
    } else {
      applyAtmosphere(metaStore.data.selectedMap || 'dustline');
    }
    refreshMetaUI();
  },
  onDifficultyChange: (diff) => {
    if (!DIFFICULTY_TIERS[diff]) return;
    difficulty = diff;
    dda.reset(difficulty, metaStore.getDdaBias(difficulty));
    enemies.setDDA(dda);
    metaStore.updateSettings({ difficulty });
  },
  onMenu: () => returnToMenu(),
  onReviveAd: () => handleReviveAd(),
  onDoubleCreditsAd: () => handleDoubleCreditsAd(),
  onPerkReroll: () => handlePerkRerollAd(),
  onMetaOpen: (tab) => {
    if (tab === 'skins') {
      previewSkinId = metaStore.getActiveSkinId();
      const entry = SKINS_BY_ID[previewSkinId] || SKIN_CATALOG[0];
      if (entry) skinPreview.setSkin(entry.skinDef);
    } else if (tab === 'tapes') {
      selectedArchiveTapeId = selectedTapeId;
    }
    refreshMetaUI();
  },
  onMetaTabChange: (tab) => {
    if (tab === 'skins') {
      const entry = SKINS_BY_ID[previewSkinId] || SKIN_CATALOG[0];
      if (entry) skinPreview.setSkin(entry.skinDef);
      skinPreview.resume();
    } else {
      skinPreview.pause();
    }
  },
  onMetaClose: () => {
    skinPreview.pause();
  },
  onSkinAngle: (angle) => {
    skinPreview.setViewAngle(angle);
  },
  onToggleMute: () => toggleMute(),
  onToggleFullscreen: () => toggleFullscreen(),
  onSlotClick: (slot) => {
    if (gameState !== 'PLAYING') return;
    adsToggled = false;
    weapons.setAds(rmbHeld);
    weapons.switchSlot(slot);
  },
  onGrenadeClick: () => {
    if (gameState !== 'PLAYING') return;
    camera.getWorldDirection(tmpDir);
    tmpOrigin.copy(player.eyePosition).addScaledVector(tmpDir, 0.5);
    weapons.throwGrenade(tmpOrigin, tmpDir);
  },
  onKillstreakClick: (id) => triggerKillstreak(id),
  onLoadoutChange: (weaponId) => {
    if (WEAPONS[weaponId]) selectedLoadout = weaponId;
  },
  onSensitivityChange: (val) => {
    player.setSensitivity(val);
    metaStore.updateSettings({ sensitivity: val });
  },
  onVolumeChange: (val) => {
    soundEngine.setMasterVolume(val);
    if (val > 0 && isMuted) {
      isMuted = false;
      metaStore.updateSettings({ volume: val, muted: false });
      hud.setMutedState(false);
      syncAudioMute();
    } else {
      metaStore.updateSettings({ volume: val });
    }
  },
  onQualityChange: (q) => applyQuality(q, true),
  onDamageNumbersChange: (enabled) => {
    damageNumbersEnabled = Boolean(enabled);
    metaStore.updateSettings({ damageNumbers: damageNumbersEnabled });
  },
  onTouchModeChange: (mode) => {
    touchMode = mode;
    metaStore.updateSettings({ touchMode: mode });
    const active = touchControls.setMode(mode);
    touchControls.setVisible(active && gameState === 'PLAYING');
    hud.setAimLockHintVisible(gameState === 'PLAYING' && !active && document.pointerLockElement !== renderer.domElement);
  },
});

hud.syncSettingsUI({
  sensitivity: metaStore.data.settings.sensitivity ?? 1.0,
  volume: metaStore.data.settings.volume ?? 0.8,
  quality,
  muted: isMuted,
  damageNumbers: damageNumbersEnabled,
  touchMode,
  gameMode,
  difficulty,
});
if (gameMode === 'survival') {
  applyTapeAtmosphere(getEffectiveTape());
} else {
  applyAtmosphere(metaStore.data.selectedMap || 'dustline');
}
refreshMetaUI();
hud.showMenu();
if (import.meta.env.DEV) {
  const qaView = new URLSearchParams(window.location.search).get('qa');
  if (qaView === 'perk') {
    setTimeout(() => openPerkDraft(1), 600);
  }
}

// Platform SDK hooks & initialization
platform.setHooks({
  onMuteChange: (muted) => {
    adForcedMute = Boolean(muted);
    syncAudioMute();
  },
  onPauseRequest: (pause) => {
    if (pause && gameState === 'PLAYING') pauseMatch();
  },
});
platform.init().finally(() => {
  platform.loadingStop();
  // Re-evaluate touch detection once CrazyGames SDK systemInfo is ready
  const active = touchControls.setMode(touchMode);
  touchControls.setVisible(active && gameState === 'PLAYING');
});

function fireMatchStartRadio(mode) {
  const mapId = mode === 'survival' ? getEffectiveTape().mapId : (metaStore.data.selectedMap || 'dustline');
  const skinId = getEffectiveSkinId();
  if (mode === 'tdm') {
    if (mapId === 'night' && skinId === 'desert_cosmonaut') {
      soundEngine.playTelemetryPing?.();
      enqueueRadioLine(QUIPS.easterEggs.cosmonautNight, { speaker: 'COS', accent: '#d8632d', priority: 2, durationMs: 3800 });
      return;
    }
    if (mapId === 'sandstorm') {
      const line = skinId === 'sandstorm_hazmat' ? QUIPS.easterEggs.hazmatSandstorm : QUIPS.easterEggs.nonHazmatSandstorm;
      enqueueRadioLine(line, { speaker: 'INS', accent: '#f97316', priority: 1, durationMs: 3600 });
      return;
    }
    enqueueRadioLine(pickQuip(QUIPS.tdm.start, 'tdmStart'), { speaker: 'HR', accent: '#38bdf8', priority: 1, durationMs: 3600 });
    return;
  }

  // Survival: story exchange takes top priority; skin×map Easter egg queues gently behind at P1
  const tape = getEffectiveTape();
  if (tape?.beats?.w1_start) {
    banterQueue.enqueueExchange(tape.beats.w1_start, { priority: 2, tapeId: tape.id });
  }
  if (mapId === 'night' && skinId === 'desert_cosmonaut') {
    soundEngine.playTelemetryPing?.();
    enqueueRadioLine(QUIPS.easterEggs.cosmonautNight, { speaker: 'COS', accent: '#d8632d', priority: 1, durationMs: 3600 });
  } else if (mapId === 'sandstorm') {
    const line = skinId === 'sandstorm_hazmat' ? QUIPS.easterEggs.hazmatSandstorm : QUIPS.easterEggs.nonHazmatSandstorm;
    enqueueRadioLine(line, { speaker: 'INS', accent: '#f97316', priority: 1, durationMs: 3400 });
  }
}

function maybeFireGamertagWink(tag) {
  if (!tag || firedGamertagWinks.has(tag)) return;
  const line = QUIPS.gamertags[tag];
  if (!line || Math.random() > 0.25) return;
  firedGamertagWinks.add(tag);
  enqueueRadioLine(line, { speaker: 'INT', accent: '#94a3b8', priority: 0, durationMs: 3000 });
}

function checkTDMLeadChange() {
  if (gameMode !== 'tdm') return;
  const next = tdmAlphaScore > tdmBravoScore ? 'alpha' : tdmBravoScore > tdmAlphaScore ? 'bravo' : 'tied';
  if (next === tdmLeadState) return;
  const prev = tdmLeadState;
  tdmLeadState = next;
  if (prev === 'tied' && tdmAlphaScore + tdmBravoScore <= 1) return;
  if (next === 'alpha') {
    enqueueRadioLine(pickQuip(QUIPS.tdm.alphaLead, 'alphaLead'), { speaker: 'HR', accent: '#38bdf8', priority: 1 });
  } else if (next === 'bravo') {
    enqueueRadioLine(pickQuip(QUIPS.tdm.bravoLead, 'bravoLead'), { speaker: 'DIR', accent: '#ef4444', priority: 1 });
  } else {
    enqueueRadioLine(pickQuip(QUIPS.tdm.tied, 'tdmTied'), { speaker: 'HR', accent: '#f5a623', priority: 1 });
  }
}

function handleWorldPropHit(worldHit) {
  const res = mapData.handleWorldPropHit?.(worldHit?.object);
  if (!res) return;
  if (res.type === 'incident_sign') {
    soundEngine.playHitmarker?.(false, false);
    if (res.hits === 5) {
      enqueueRadioLine(QUIPS.easterEggs.incidentSign5, { speaker: 'INS', accent: '#ef4444', priority: 1, durationMs: 3200 });
    }
  } else if (res.type === 'dtmf_key') {
    soundEngine.playDTMF?.(res.digit);
    if (res.completed) {
      soundEngine.playDTMFSuccess?.();
      enqueueRadioLine(QUIPS.easterEggs.dtmfComplete, { speaker: 'COS', accent: '#34d399', priority: 3, durationMs: 4200 });
      if (metaStore.claimEasterEgg('dtmf_7919', 25)) {
        hud.showScorePopup('+25 CR CALL LOG', true);
      }
    }
  }
}

function clearTrialSkinAfterMatch() {
  if (!trialSkinId) return;
  trialSkinId = null;
  weapons.applyOperatorSkin(SKINS_BY_ID[metaStore.getActiveSkinId()]);
}

function toggleMute() {
  isMuted = !isMuted;
  metaStore.updateSettings({ muted: isMuted });
  hud.setMutedState(isMuted);
  syncAudioMute();
}

function toggleFullscreen() {
  try {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  } catch {}
}

function requestLock() {
  try {
    const el = renderer.domElement;
    if (el && el.requestPointerLock) {
      const p = el.requestPointerLock();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    }
  } catch {}
}

function exitLock() {
  try {
    if (document.pointerLockElement && document.exitPointerLock) {
      document.exitPointerLock();
    }
  } catch {}
}

function resetKillstreaks() {
  for (const id of Object.keys(killstreaks)) {
    killstreaks[id].ready = false;
    killstreaks[id].earnedThisCycle = false;
    killstreaks[id].activeTime = 0;
  }
}

function clearAllInputs() {
  player.clearInputs?.();
  weapons.setFiring(false);
  weapons.setAds(false);
  adsToggled = false;
  rmbHeld = false;
}

function openTDMLobby() {
  clearLobbyTimers();
  soundEngine.resume();
  tdmRoster = buildTDMRoster();
  const alphaList = tdmRoster.filter((b) => b.team === 'alpha');
  const bravoList = tdmRoster.filter((b) => b.team === 'bravo');
  const mapDef = MAP_DEFS.find((m) => m.id === metaStore.data.selectedMap) || MAP_DEFS[0];
  const playerRank = computeRankInfo(metaStore.data.xp).rank;

  gameState = 'LOBBY';
  const slotEls = hud.showLobby({
    mapName: mapDef.name,
    diffLabel: 'QUICK PLAY',
    alphaList,
    bravoList,
    playerRank,
  });
  if (hud.els.lobbyStatusText) {
    hud.els.lobbyStatusText.textContent = pickQuip(QUIPS.tdm.lobby, 'tdmLobby').toUpperCase();
  }

  // Fill slots organically at staggered 180-320ms intervals, then deploy (~2.3s total)
  const queue = [];
  for (let i = 0; i < Math.max(slotEls.alphaEls.length, slotEls.bravoEls.length); i++) {
    if (slotEls.alphaEls[i]) queue.push(slotEls.alphaEls[i]);
    if (slotEls.bravoEls[i]) queue.push(slotEls.bravoEls[i]);
  }
  let t = 220;
  for (const s of queue) {
    lobbyTimers.push(
      setTimeout(() => {
        if (gameState !== 'LOBBY') return;
        hud.fillLobbySlot(s);
        soundEngine.playPickup?.('ammo');
      }, t)
    );
    t += 200 + Math.floor(Math.random() * 140);
  }
  lobbyTimers.push(
    setTimeout(() => {
      if (gameState !== 'LOBBY') return;
      hud.setLobbyReady();
    }, t + 100)
  );
  lobbyTimers.push(
    setTimeout(() => {
      if (gameState !== 'LOBBY') return;
      startTDMCombat();
    }, t + 550)
  );
}

function finishLobbyAndDeploy() {
  if (gameState !== 'LOBBY') return;
  clearLobbyTimers();
  startTDMCombat();
}

function startTDMCombat() {
  clearLobbyTimers();
  soundEngine.resume();
  soundEngine.stopTransient?.();
  soundEngine.setPaused?.(false);

  if (tdmRoster.length !== 7) tdmRoster = buildTDMRoster();
  dda.reset('standard', metaStore.getDdaBias('tdm_sbmm'), true);
  enemies.setDDA(dda);

  const metaBonus = metaStore.getBonusStats();
  perks = createPerkState();
  perkMods = computePerkMods(perks);
  currentPerkChoices = [];
  perkRerollUsed = false;

  stats.maxHealth = GAME_CONFIG.maxHealth + metaBonus.maxHealthBonus;
  stats.health = stats.maxHealth;
  stats.timeSinceDamage = 99;
  stats.invulnTimer = 1.5;
  stats.score = 0;
  stats.kills = 0;
  stats.headshots = 0;
  stats.fragKills = 0;
  stats.shotsFired = 0;
  stats.shotsHit = 0;
  stats.streak = 0;
  stats.streakCycle = 0;
  stats.bestStreak = 0;
  stats.wave = 1;
  stats.intermissionTimer = 0;
  stats.multikillCount = 0;
  stats.multikillTimer = 0;
  stats.doublePtsTimer = 0;
  stats.instaKillTimer = 0;
  stats.reviveUsed = false;
  stats.lastRunCredits = 0;
  stats.lastRunXp = 0;
  stats.creditsDoubled = false;
  stats.isNewRecord = false;
  tdmAlphaScore = 0;
  tdmBravoScore = 0;
  tdmTimeLeft = TDM_DURATION_SEC;
  playerDeaths = 0;
  playerAssists = 0;
  playerRespawnTimer = 0;
  playerLastKiller = null;
  streakBoostUsed = false;
  scoreboardHeld = false;
  fragWarnActive = false;
  matchElapsed = 0;
  tdmLeadState = 'tied';
  firedGamertagWinks.clear();
  resetKillstreaks();
  syncWeaponModifiers();
  weapons.applyCamo(metaStore.getActiveCamo());
  weapons.applyOperatorSkin(SKINS_BY_ID[getEffectiveSkinId()]);

  vfxManager.clear();
  drops.clear();
  banterQueue.clear();
  player.reset(mapData.playerSpawn);
  weapons.reset(selectedLoadout);
  clearAllInputs();
  enemies.startTDM({
    roster: tdmRoster,
    dda,
    onKillEvent: (ev) => handleTDMKillEvent(ev),
    onBotFragWarn: (dist) => {
      const warn = dist !== null && gameState === 'PLAYING';
      if (warn !== fragWarnActive) {
        fragWarnActive = warn;
        hud.setFragWarning(warn);
      }
    },
  });

  camera.fov = GAME_CONFIG.baseFov;
  camera.updateProjectionMatrix();
  setViewmodelVisible(true);

  hud.clearTransient();
  hud.renderActivePerks(perks, PERK_DEFS);
  hud.showPlaying();
  hud.showCenterBanner(
    'TEAM DEATHMATCH',
    `FIRST TO ${TDM_SCORE_LIMIT} • 4:00 LIMIT`,
    '#38bdf8',
    2400
  );
  fireMatchStartRadio('tdm');
  soundEngine.playWaveStart?.();

  gameState = 'PLAYING';
  pointerLockedOnce = false;
  needsPauseRender = false;
  lockAcquireTime = performance.now();
  touchControls.setVisible(true);
  platform.gameplayStart();
  if (!touchControls.active) {
    requestLock();
    hud.setAimLockHintVisible(document.pointerLockElement !== renderer.domElement);
  } else {
    hud.setAimLockHintVisible(false);
  }
}

function handleTDMKillEvent(ev) {
  if (gameState !== 'PLAYING' && gameState !== 'RESPAWNING') return;
  if (ev.killerTeam === 'alpha') tdmAlphaScore += 1;
  else tdmBravoScore += 1;

  if (ev.playerAssisted && ev.killerKey !== 'player') {
    playerAssists += 1;
    stats.score += 25;
    hud.showScorePopup('+25 ASSIST', false);
  }

  hud.pushKillFeed(
    ev.killerName,
    ev.victimName,
    ev.weaponLabel || 'MK4',
    Boolean(ev.isHeadshot),
    ev.killerTeam,
    ev.victimTeam
  );

  if (tdmAlphaScore >= TDM_SCORE_LIMIT || tdmBravoScore >= TDM_SCORE_LIMIT) {
    endTDMMatch();
    return;
  }
  checkTDMLeadChange();
  maybeFireGamertagWink(ev.killerName);
  maybeFireGamertagWink(ev.victimName);
}

function triggerTDMPlayerDeath(killerMeta) {
  if (gameState !== 'PLAYING') return;
  gameState = 'RESPAWNING';
  stats.health = 0;
  stats.streak = 0;
  stats.streakCycle = 0;
  playerDeaths += 1;
  tdmBravoScore += 1;
  playerRespawnTimer = 2.5;
  playerLastKiller = killerMeta || { gamertag: 'HOSTILE', weaponLabel: 'MK4', health: 50 };
  dda.recordPlayerDeath();

  // Credit killer bot stats if known
  if (killerMeta?.id) {
    const kBot = enemies.getBotById(killerMeta.id);
    if (kBot) {
      kBot.kills += 1;
      kBot.score += 100;
    }
  }

  hud.pushKillFeed(
    playerLastKiller.gamertag || 'HOSTILE',
    'YOU',
    playerLastKiller.weaponLabel || 'MK4',
    false,
    'bravo',
    'alpha'
  );
  clearAllInputs();
  touchControls.setVisible(false);
  hud.setAimLockHintVisible(false);
  hud.setFragWarning(false);
  setViewmodelVisible(false);
  soundEngine.stopTransient?.();
  hud.showRespawn({
    killerName: playerLastKiller.gamertag,
    weaponLabel: playerLastKiller.weaponLabel,
    killerHp: playerLastKiller.health,
    timeLeft: playerRespawnTimer,
    canBoost: !streakBoostUsed,
  });

  if (tdmBravoScore >= TDM_SCORE_LIMIT) {
    endTDMMatch();
    return;
  }
  checkTDMLeadChange();
  maybeFireGamertagWink(playerLastKiller?.gamertag);
}

function respawnPlayerNow() {
  if (gameState !== 'RESPAWNING') return;
  const sp = enemies.getTeamSpawnPoint('alpha', player.position);
  player.reset({ x: sp.x, y: sp.y || 0, z: sp.z, yaw: 0 });
  weapons.refillAllAmmo();
  stats.health = stats.maxHealth;
  stats.timeSinceDamage = 99;
  stats.invulnTimer = 1.5;
  setViewmodelVisible(true);
  hud.hideRespawn();
  gameState = 'PLAYING';
  lockAcquireTime = performance.now();
  touchControls.setVisible(true);
  if (!touchControls.active) {
    requestLock();
    hud.setAimLockHintVisible(document.pointerLockElement !== renderer.domElement);
  }
}

async function handleStreakBoostAd() {
  if (gameState !== 'RESPAWNING' || streakBoostUsed) return;
  const rewarded = await platform.requestRewardedAd({
    onStart: () => { adForcedMute = true; syncAudioMute(); },
    onEnd: () => { adForcedMute = false; syncAudioMute(); },
  });
  if (!rewarded) return;
  streakBoostUsed = true;
  stats.streakCycle = Math.max(stats.streakCycle, SCORESTREAKS.uav.kills);
  killstreaks.uav.ready = true;
  killstreaks.uav.earnedThisCycle = true;
  respawnPlayerNow();
  hud.showCenterBanner('UAV READY', 'PRESS [4] OR [E]', '#38bdf8', 2200);
}

function endTDMMatch() {
  if (gameState === 'MATCH_END') return;
  gameState = 'MATCH_END';
  clearAllInputs();
  banterQueue.clear();
  touchControls.setVisible(false);
  hud.setAimLockHintVisible(false);
  hud.setFragWarning(false);
  hud.hideRespawn();
  hud.setScoreboardVisible(false);
  scoreboardHeld = false;
  soundEngine.stopTransient?.();
  platform.gameplayStop();
  exitLock();

  const outcome = tdmAlphaScore > tdmBravoScore ? 'VICTORY' : tdmAlphaScore < tdmBravoScore ? 'DEFEAT' : 'DRAW';
  const won = outcome === 'VICTORY';
  clearTrialSkinAfterMatch();
  metaStore.setDdaBias('tdm_sbmm', dda.getNextSavedBias());
  const metaRes = metaStore.recordRunEnd({
    mode: 'tdm',
    won,
    kills: stats.kills,
    deaths: playerDeaths,
    headshots: stats.headshots,
    score: stats.score,
    bestStreak: stats.bestStreak,
    fragKills: stats.fragKills,
    mapId: metaStore.data.selectedMap,
  });
  stats.lastRunCredits = metaRes.earnedCredits;
  stats.lastRunXp = metaRes.earnedXp;
  stats.isNewRecord = metaRes.isNewBestScore;
  stats.lastRank = metaRes.rankInfo.rank;

  if (won) platform.happytime();

  const { alphaRows, bravoRows } = buildScoreboardRows();
  const allRows = [...alphaRows, ...bravoRows].sort((a, b) => (b.score - a.score) || (b.kills - a.kills));
  const mvp = allRows[0] || { name: 'YOU', kills: stats.kills };
  const mapDef = MAP_DEFS.find((m) => m.id === metaStore.data.selectedMap) || MAP_DEFS[0];
  const accuracy = stats.shotsFired > 0 ? (stats.shotsHit / stats.shotsFired) * 100 : 0;

  hud.showMatchEnd({
    outcome,
    mapName: mapDef.name,
    diffLabel: 'QUICK PLAY',
    alphaScore: tdmAlphaScore,
    bravoScore: tdmBravoScore,
    alphaRows,
    bravoRows,
    mvpName: mvp.name,
    mvpKills: mvp.kills,
    kills: stats.kills,
    deaths: playerDeaths,
    headshots: stats.headshots,
    accuracy,
    score: stats.score,
    bestStreak: stats.bestStreak,
    earnedCredits: stats.lastRunCredits,
    earnedXp: stats.lastRunXp,
    rank: stats.lastRank,
    isNewRecord: stats.isNewRecord,
    creditsDoubled: stats.creditsDoubled,
  });
}

function startMatch(loadoutWeaponId = selectedLoadout) {
  clearLobbyTimers();
  soundEngine.resume();
  soundEngine.stopTransient?.();
  soundEngine.setPaused?.(false);
  selectedLoadout = WEAPONS[loadoutWeaponId] ? loadoutWeaponId : 'm4a1';
  dda.reset(difficulty, metaStore.getDdaBias(difficulty), false);
  enemies.setDDA(dda);

  // Guard: ensure active tape is unlocked or on active 1-run ad trial
  let activeTape = getEffectiveTape();
  if (!metaStore.isTapeUnlocked(activeTape.id, activeTape) && trialTapeId !== activeTape.id) {
    selectedTapeId = 'tape_01';
    trialTapeId = null;
    activeTape = STORY_TAPES_BY_ID.tape_01 || STORY_TAPES[0];
  }
  applyTapeAtmosphere(activeTape);

  const metaBonus = metaStore.getBonusStats();
  perks = createPerkState();
  perkMods = computePerkMods(perks);
  currentPerkChoices = [];
  perkRerollUsed = false;

  stats.maxHealth = GAME_CONFIG.maxHealth + metaBonus.maxHealthBonus;
  stats.health = stats.maxHealth;
  stats.timeSinceDamage = 99;
  stats.invulnTimer = 0;
  stats.score = 0;
  stats.kills = 0;
  stats.headshots = 0;
  stats.fragKills = 0;
  stats.shotsFired = 0;
  stats.shotsHit = 0;
  stats.streak = 0;
  stats.streakCycle = 0;
  stats.bestStreak = 0;
  stats.wave = 1;
  stats.intermissionTimer = 0;
  stats.multikillCount = 0;
  stats.multikillTimer = 0;
  stats.doublePtsTimer = 0;
  stats.instaKillTimer = 0;
  stats.reviveUsed = false;
  stats.lastRunCredits = 0;
  stats.lastRunXp = 0;
  stats.creditsDoubled = false;
  stats.isNewRecord = false;
  matchElapsed = 0;
  bossPhaseFlags = { half: false, low: false };
  storyWaveFlags = { mid: false, firstKill: false };
  tapeSideAClearedThisRun = false;
  tapeSideBClearedThisRun = false;
  firedGamertagWinks.clear();
  resetKillstreaks();
  syncWeaponModifiers();
  weapons.applyCamo(metaStore.getActiveCamo());
  weapons.applyOperatorSkin(SKINS_BY_ID[getEffectiveSkinId()]);

  vfxManager.clear();
  drops.clear();
  banterQueue.clear();
  player.reset(mapData.playerSpawn);
  weapons.reset(selectedLoadout);
  clearAllInputs();
  enemies.reset();
  enemies.startWave(1, activeTape);

  camera.fov = GAME_CONFIG.baseFov;
  camera.updateProjectionMatrix();
  setViewmodelVisible(true);

  hud.clearTransient();
  hud.renderActivePerks(perks, PERK_DEFS);
  hud.showPlaying();
  hud.showCenterBanner(
    `${getTapeTag(activeTape)} — WAVE 1`,
    activeTape.title,
    activeTape.coverColor || '#e89b2d',
    2400
  );
  fireMatchStartRadio('survival');
  soundEngine.playWaveStart?.();

  gameState = 'PLAYING';
  pointerLockedOnce = false;
  needsPauseRender = false;
  lockAcquireTime = performance.now();
  touchControls.setVisible(true);
  platform.gameplayStart();
  if (!touchControls.active) {
    requestLock();
    hud.setAimLockHintVisible(document.pointerLockElement !== renderer.domElement);
  } else {
    hud.setAimLockHintVisible(false);
  }
}

function pauseMatch() {
  if (gameState !== 'PLAYING') return;
  gameState = 'PAUSED';
  clearAllInputs();
  touchControls.setVisible(false);
  hud.setAimLockHintVisible(false);
  soundEngine.setPaused?.(true);
  platform.gameplayStop();
  hud.showPause();
  needsPauseRender = true;
  exitLock();
}

function resumeMatch() {
  if (gameState !== 'PAUSED') return;
  soundEngine.resume();
  soundEngine.setPaused?.(false);
  gameState = 'PLAYING';
  needsPauseRender = false;
  lockAcquireTime = performance.now();
  hud.showPlaying();
  touchControls.setVisible(true);
  platform.gameplayStart();
  if (!touchControls.active) {
    requestLock();
    hud.setAimLockHintVisible(document.pointerLockElement !== renderer.domElement);
  } else {
    hud.setAimLockHintVisible(false);
  }
}

function returnToMenu() {
  clearLobbyTimers();
  gameState = 'MENU';
  scoreboardHeld = false;
  hud.setScoreboardVisible(false);
  clearAllInputs();
  touchControls.setVisible(false);
  hud.setAimLockHintVisible(false);
  hud.setFragWarning(false);
  soundEngine.stopTransient?.();
  soundEngine.setPaused?.(false);
  platform.gameplayStop();
  vfxManager.clear();
  drops.clear();
  banterQueue.clear();
  enemies.reset();
  weapons.reset(selectedLoadout);
  hud.clearTransient();
  setViewmodelVisible(false);
  needsPauseRender = false;
  menuIdleSec = 0;
  idleWhirPlayed = false;
  const noteEl = document.querySelector('.menu-note');
  if (noteEl && defaultMenuNote) noteEl.textContent = defaultMenuNote;
  exitLock();
  refreshMetaUI();
  hud.showMenu();
}

function openPerkDraft(waveCleared) {
  pendingNextWave = waveCleared + 1;
  perkRerollUsed = false;
  currentPerkChoices = rollPerkChoices(perks, 3);
  if (currentPerkChoices.length === 0) {
    startNextWaveNow();
    return;
  }
  gameState = 'PERK_DRAFT';
  clearAllInputs();
  touchControls.setVisible(false);
  hud.setAimLockHintVisible(false);
  platform.gameplayStop();
  exitLock();
  hud.showPerkDraft(
    waveCleared,
    currentPerkChoices,
    (perkId) => selectPerk(perkId),
    true,
    getPerkMemoForWave(getEffectiveTape(), waveCleared)
  );
}

function selectPerk(perkId) {
  if (gameState !== 'PERK_DRAFT') return;
  addPerk(perks, perkId);
  perkMods = computePerkMods(perks);
  syncWeaponModifiers();
  hud.renderActivePerks(perks, PERK_DEFS);
  soundEngine.resume();
  soundEngine.playPerkSelect?.();
  hud.hidePerkDraft();
  startNextWaveNow();
}

async function handlePerkRerollAd() {
  if (gameState !== 'PERK_DRAFT' || perkRerollUsed) return;
  const rewarded = await platform.requestRewardedAd({
    onStart: () => { adForcedMute = true; syncAudioMute(); },
    onEnd: () => { adForcedMute = false; syncAudioMute(); },
  });
  if (rewarded && gameState === 'PERK_DRAFT') {
    perkRerollUsed = true;
    currentPerkChoices = rollPerkChoices(perks, 3);
    hud.showPerkDraft(
      stats.wave,
      currentPerkChoices,
      (perkId) => selectPerk(perkId),
      false,
      getPerkMemoForWave(getEffectiveTape(), stats.wave)
    );
    soundEngine.playPerkSelect?.();
  }
}

function startNextWaveNow() {
  stats.wave = pendingNextWave;
  stats.intermissionTimer = 0;
  bossPhaseFlags = { half: false, low: false };
  storyWaveFlags = { mid: false, firstKill: false };
  const tape = getEffectiveTape();
  enemies.startWave(stats.wave, tape);
  soundEngine.playWaveStart?.();
  const isBossWave = stats.wave % 5 === 0;
  const bossTitle =
    stats.wave >= 10
      ? tape.boss?.encoreName || tape.boss?.name || 'DIRECTOR ENCORE'
      : tape.boss?.name || 'STATION DIRECTOR';
  if (isBossWave && tape.bossAtmosphereShift) {
    applyAtmosphere(tape.bossAtmosphereShift, tape.fogDensityMult ?? 1.0);
  }
  hud.showCenterBanner(
    `${getTapeTag(tape)} — WAVE ${stats.wave}`,
    isBossWave ? `${bossTitle} INBOUND` : 'HOSTILES DEPLOYING',
    isBossWave ? '#d94426' : (tape.coverColor || '#e89b2d'),
    2600
  );
  if (stats.wave === 5) {
    const bossBeat =
      tape.id === 'tape_01' &&
      getEffectiveSkinId() === 'gold_master_tape' &&
      tape.beats?.w5_boss_spawn_gold
        ? tape.beats.w5_boss_spawn_gold
        : tape.beats?.w5_boss_spawn;
    if (bossBeat) {
      banterQueue.enqueueExchange(bossBeat, { priority: 3, tapeId: tape.id });
    } else {
      enqueueRadioLine(pickQuip(QUIPS.boss.intro, 'bossIntro'), { speaker: 'DIR', accent: '#d94426', priority: 3, durationMs: 4000 });
    }
  } else if (isBossWave && stats.wave >= 10) {
    if (tape.beats?.w10_boss_spawn) {
      banterQueue.enqueueExchange(tape.beats.w10_boss_spawn, { priority: 3, tapeId: tape.id });
    } else {
      enqueueRadioLine(pickQuip(QUIPS.boss.wave10Return, 'boss10'), { speaker: 'DIR', accent: '#d94426', priority: 3, durationMs: 4000 });
    }
  } else {
    const wBeat = tape.beats?.[`w${stats.wave}_start`];
    if (wBeat) {
      banterQueue.enqueueExchange(wBeat, { priority: 2, tapeId: tape.id });
    } else {
      const wLine = QUIPS.survival.waveStart[stats.wave] || pickQuip(QUIPS.survival.waveStart.loop, 'waveStartLoop');
      enqueueRadioLine(wLine, { speaker: 'HR', accent: '#e89b2d', priority: 1, durationMs: 3200 });
    }
  }
  gameState = 'PLAYING';
  lockAcquireTime = performance.now();
  hud.showPlaying();
  touchControls.setVisible(true);
  platform.gameplayStart();
  if (!touchControls.active) {
    requestLock();
    hud.setAimLockHintVisible(document.pointerLockElement !== renderer.domElement);
  } else {
    hud.setAimLockHintVisible(false);
  }
}

function triggerPlayerDeath() {
  if (gameState === 'DEAD') return;
  gameState = 'DEAD';
  stats.health = 0;
  clearAllInputs();
  banterQueue.clear();
  touchControls.setVisible(false);
  hud.setAimLockHintVisible(false);
  soundEngine.stopTransient?.();
  soundEngine.playStampSlam?.();
  platform.gameplayStop();
  exitLock();

  const tape = getEffectiveTape();
  const completedSideA = tapeSideAClearedThisRun || stats.wave > 5;
  const completedSideB = tapeSideBClearedThisRun || stats.wave > 10;
  const stampText = completedSideB
    ? (tape.sideBStamp || tape.endingStamp)
    : completedSideA
      ? tape.endingStamp
      : null;

  metaStore.recordTapeRun(tape.id, {
    wave: stats.wave,
    completedSideA,
    completedSideB,
    stamp: stampText,
    nextTapeId: tape.nextTapeId,
  });

  const metaRes = metaStore.recordRunEnd({
    kills: stats.kills,
    headshots: stats.headshots,
    wave: stats.wave,
    score: stats.score,
    bestStreak: stats.bestStreak,
    fragKills: stats.fragKills,
    mapId: tape.mapId || metaStore.data.selectedMap,
  });
  clearTrialSkinAfterMatch();
  trialTapeId = null;
  stats.lastRunCredits = metaRes.earnedCredits;
  stats.lastRunXp = metaRes.earnedXp;
  stats.isNewRecord = metaRes.isNewBestScore || metaRes.isNewBestWave;
  stats.lastRank = metaRes.rankInfo.rank;

  if (stats.isNewRecord && stats.kills >= 3) {
    platform.happytime();
  }

  const nextTape = tape.nextTapeId ? STORY_TAPES_BY_ID[tape.nextTapeId] : null;
  const canPlayNext = Boolean(nextTape && metaStore.isTapeUnlocked(nextTape.id, nextTape));
  const tapeSummary = {
    tapeLabel: `${getTapeTag(tape)} — ${
      completedSideB ? 'SIDE B CLEARED' : completedSideA ? 'SIDE A CLEARED' : `WAVE ${stats.wave}`
    }`,
    stampLabel: completedSideB ? 'SIDE B CLEARED' : completedSideA ? 'SIDE A CLEARED' : 'TAPE EJECTED',
    stampVariant: completedSideA || completedSideB ? 'cleared' : 'ejected',
    endingStampText: (completedSideA || completedSideB)
      ? (stampText || tape.endingStamp || `BEST WAVE ${metaStore.getTapeState(tape.id).bestWave}`)
      : `EJECTED AT WAVE ${stats.wave} | CLEAR WAVE 5 FOR SIDE A STAMP`,
    nextTapeLabel: nextTape ? getTapeTag(nextTape) : '',
    nextTapeTeaser: tape.nextTapeTeaser || tape.postCreditsNote || '',
    canPlayNext,
  };
  lastDeathTapeSummary = tapeSummary;

  const accuracy = stats.shotsFired > 0 ? (stats.shotsHit / stats.shotsFired) * 100 : 0;
  hud.showDeath({
    kills: stats.kills,
    headshots: stats.headshots,
    accuracy,
    wave: stats.wave,
    bestWave: metaStore.data.bestWave,
    score: stats.score,
    bestStreak: stats.bestStreak,
    earnedCredits: stats.lastRunCredits,
    earnedXp: stats.lastRunXp,
    rank: stats.lastRank,
    isNewRecord: stats.isNewRecord,
    canRevive: !stats.reviveUsed,
    creditsDoubled: stats.creditsDoubled,
    tapeSummary,
  });
}

async function handleReviveAd() {
  if (gameState !== 'DEAD' || stats.reviveUsed) return;
  const rewarded = await platform.requestRewardedAd({
    onStart: () => { adForcedMute = true; syncAudioMute(); },
    onEnd: () => { adForcedMute = false; syncAudioMute(); },
  });
  if (!rewarded || gameState !== 'DEAD') return;

  stats.reviveUsed = true;
  stats.health = stats.maxHealth;
  stats.timeSinceDamage = 99;
  stats.invulnTimer = 3.2;
  weapons.refillAllAmmo();

  // Shockwave knocks back & damages nearby enemies on revive
  const results = enemies.knockbackNear(player.position, 16, 14, 70);
  for (const r of results) {
    if (r.killed) {
      registerKill({ enemyName: r.enemyName, scoreValue: r.scoreValue, isHeadshot: false, isBoss: r.isBoss, weaponLabel: 'REVIVE', pos: r.position });
    }
  }
  player.addCameraShake(0.32);
  soundEngine.resume();
  soundEngine.playKillstreak?.('overcharge');

  gameState = 'PLAYING';
  lockAcquireTime = performance.now();
  hud.showPlaying();
  hud.showCenterBanner('SECOND CHANCE', '3s INVULNERABLE • SHOCKWAVE', '#34d399', 2400);
  touchControls.setVisible(true);
  platform.gameplayStart();
  if (!touchControls.active) {
    requestLock();
    hud.setAimLockHintVisible(document.pointerLockElement !== renderer.domElement);
  } else {
    hud.setAimLockHintVisible(false);
  }
}

async function handleDoubleCreditsAd() {
  if ((gameState !== 'DEAD' && gameState !== 'MATCH_END') || stats.creditsDoubled || stats.lastRunCredits <= 0) return;
  const rewarded = await platform.requestRewardedAd({
    onStart: () => { adForcedMute = true; syncAudioMute(); },
    onEnd: () => { adForcedMute = false; syncAudioMute(); },
  });
  if (!rewarded || (gameState !== 'DEAD' && gameState !== 'MATCH_END')) return;

  metaStore.grantBonusCredits(stats.lastRunCredits);
  stats.creditsDoubled = true;
  stats.lastRunCredits *= 2;
  const accuracy = stats.shotsFired > 0 ? (stats.shotsHit / stats.shotsFired) * 100 : 0;
  if (gameState === 'MATCH_END') {
    const { alphaRows, bravoRows } = buildScoreboardRows();
    const allRows = [...alphaRows, ...bravoRows].sort((a, b) => (b.score - a.score) || (b.kills - a.kills));
    const mvp = allRows[0] || { name: 'YOU', kills: stats.kills };
    const mapDef = MAP_DEFS.find((m) => m.id === metaStore.data.selectedMap) || MAP_DEFS[0];
    hud.showMatchEnd({
      outcome: tdmAlphaScore > tdmBravoScore ? 'VICTORY' : tdmAlphaScore < tdmBravoScore ? 'DEFEAT' : 'DRAW',
      mapName: mapDef.name,
      diffLabel: 'QUICK PLAY',
      alphaScore: tdmAlphaScore,
      bravoScore: tdmBravoScore,
      alphaRows,
      bravoRows,
      mvpName: mvp.name,
      mvpKills: mvp.kills,
      kills: stats.kills,
      deaths: playerDeaths,
      headshots: stats.headshots,
      accuracy,
      score: stats.score,
      bestStreak: stats.bestStreak,
      earnedCredits: stats.lastRunCredits,
      earnedXp: stats.lastRunXp,
      rank: stats.lastRank,
      isNewRecord: stats.isNewRecord,
      creditsDoubled: true,
    });
  } else {
    hud.showDeath({
      kills: stats.kills,
      headshots: stats.headshots,
      accuracy,
      wave: stats.wave,
      bestWave: metaStore.data.bestWave,
      score: stats.score,
      bestStreak: stats.bestStreak,
      earnedCredits: stats.lastRunCredits,
      earnedXp: stats.lastRunXp,
      rank: stats.lastRank,
      isNewRecord: stats.isNewRecord,
      canRevive: !stats.reviveUsed,
      creditsDoubled: true,
      tapeSummary: lastDeathTapeSummary,
    });
  }
  soundEngine.resume();
  soundEngine.playPerkSelect?.();
}

// -----------------------------------------------------------------------------
// Combat, Killstreaks & Damage Callbacks
// -----------------------------------------------------------------------------
function registerKill({ enemyName, scoreValue, isHeadshot, isBoss, weaponLabel, pos }) {
  stats.kills += 1;
  stats.streak += 1;
  dda.recordPlayerKill();
  const cycleGain = isHeadshot && perkMods.headshotStreakDouble ? 2 : 1;
  stats.streakCycle += cycleGain;
  if (stats.streak > stats.bestStreak) stats.bestStreak = stats.streak;
  if (weaponLabel === 'FRAG') stats.fragKills += 1;

  // Siphon Rounds & Scavenger perks
  if (perkMods.killHeal > 0) {
    const heal = perkMods.killHeal + (isHeadshot ? perkMods.hsHealBonus : 0);
    stats.health = Math.min(stats.maxHealth, stats.health + heal);
  }
  if (perkMods.killMagRestorePct > 0) {
    weapons.restoreMagFraction(perkMods.killMagRestorePct);
  }

  // Chance to spawn field drop on enemy position (+ tape drop odds & item weights in Survival)
  if (pos) {
    const activeTapeWeights = gameMode === 'survival' ? (getEffectiveTape()?.dropWeights || null) : null;
    const tapeDropBonus = activeTapeWeights?.bonusChance || 0;
    drops.maybeSpawnDrop(pos, {
      isBoss: Boolean(isBoss),
      chanceBonus: perkMods.dropChanceBonus + tapeDropBonus,
      weights: activeTapeWeights,
    });
  }

  // Multikill detection (4.0s window)
  if (stats.multikillTimer > 0) stats.multikillCount += 1;
  else stats.multikillCount = 1;
  stats.multikillTimer = 4.0;

  const scoreMult = stats.doublePtsTimer > 0 ? 2 : 1;
  let totalAward = (scoreValue || 100) * scoreMult;
  let popupLabel = isBoss ? 'BOSS ELIMINATED' : 'ELIMINATION';
  if (isHeadshot) {
    stats.headshots += 1;
    totalAward += 50 * scoreMult;
    popupLabel = isBoss ? 'BOSS HEADSHOT' : 'HEADSHOT';
  }

  stats.score += totalAward;
  hud.showScorePopup(`+${totalAward} ${popupLabel}`, isHeadshot || isBoss);
  // In TDM mode, kill feed & team score are emitted via EnemyManager's onKillEvent hook.
  if (gameMode !== 'tdm') {
    hud.pushKillFeed('OPERATOR', enemyName || 'HOSTILE', weaponLabel || 'RIFLE', isHeadshot);
  }

  if (isBoss) {
    platform.happytime();
    const bossRes = metaStore.recordBossKill?.();
    const tape = getEffectiveTape();
    const isEncore = stats.wave >= 10;
    if (gameMode === 'survival' && tape) {
      if (isEncore) {
        tapeSideAClearedThisRun = true;
        tapeSideBClearedThisRun = true;
        metaStore.recordTapeRun(tape.id, {
          wave: stats.wave,
          completedSideA: true,
          completedSideB: true,
          stamp: tape.sideBStamp || tape.endingStamp,
          nextTapeId: tape.nextTapeId,
          bonusCredits: 120,
        });
      } else if (stats.wave >= 5) {
        tapeSideAClearedThisRun = true;
        metaStore.recordTapeRun(tape.id, {
          wave: stats.wave,
          completedSideA: true,
          stamp: tape.endingStamp,
          nextTapeId: tape.nextTapeId,
          bonusCredits: 75,
        });
      }
    }
    const bossLabel = isEncore
      ? (tape?.boss?.encoreName || tape?.boss?.name || 'DIRECTOR ENCORE')
      : (tape?.boss?.name || 'STATION DIRECTOR');
    const sub = bossRes?.unlockedGold
      ? `+${totalAward} | UNLOCKED GOLD MASTER-TAPE!`
      : `+${totalAward} BONUS | DROP DEPLOYED`;
    hud.showCenterBanner(`${bossLabel} ELIMINATED`, sub, '#e89b2d', 2800);
    if (gameMode === 'survival' && tape?.beats?.w5_boss_defeat) {
      banterQueue.enqueueExchange(tape.beats.w5_boss_defeat, { priority: 3, tapeId: tape.id });
    } else {
      enqueueRadioLine(pickQuip(QUIPS.boss.defeat, 'bossDefeat'), {
        speaker: 'DIR',
        accent: '#e89b2d',
        priority: 3,
        durationMs: 4200,
      });
    }
  } else if (stats.multikillCount === 2) {
    stats.score += 75 * scoreMult;
    hud.showCenterBanner('DOUBLE KILL', `+${75 * scoreMult} BONUS`, '#f5a623', 1800);
  } else if (stats.multikillCount === 3) {
    stats.score += 150 * scoreMult;
    hud.showCenterBanner('TRIPLE KILL', `+${150 * scoreMult} BONUS`, '#f97316', 2000);
  } else if (stats.multikillCount >= 4) {
    stats.score += 250 * scoreMult;
    hud.showCenterBanner('FURY KILL', `+${250 * scoreMult} BONUS`, '#ef4444', 2200);
  }

  // Check looping Killstreak cycle (UAV 3 -> STIM 5 -> AIRSTRIKE 7 -> wrap!)
  for (const id of ['uav', 'overcharge', 'airstrike']) {
    const def = SCORESTREAKS[id];
    const ks = killstreaks[id];
    if (!def || !ks) continue;
    if (!ks.earnedThisCycle && stats.streakCycle >= def.kills) {
      ks.earnedThisCycle = true;
      ks.ready = true;
      soundEngine.playKillstreak?.('ready');
      hud.showCenterBanner(`${def.name} READY`, `PRESS [${def.key}] OR [E]`, '#38bdf8', 2400);
    }
  }
  if (stats.streakCycle >= SCORESTREAKS.airstrike.kills) {
    // Wrap cycle cleanly so player can keep earning fresh streaks all match!
    stats.streakCycle = 0;
    for (const id of ['uav', 'overcharge', 'airstrike']) {
      killstreaks[id].earnedThisCycle = false;
    }
  }
}

function handleWeaponHit(hit) {
  if (!hit || gameState !== 'PLAYING') return;
  stats.shotsHit += 1;

  const weaponDef = WEAPONS[hit.weaponId];
  const weaponLabel = weaponDef ? (weaponDef.shortName || weaponDef.name.split(' ')[0]) : 'RIFLE';
  const result = enemies.damageEnemy(hit.enemyId, hit.damage, hit.hitbox, hit.point, hit.weaponId, {
    team: 'alpha',
    key: 'player',
    name: 'YOU',
    weaponLabel,
    pos: player.position,
  });

  if (result) {
    hud.triggerHitmarker(result.killed, result.isHeadshot);
    soundEngine.playHitmarker?.(result.killed, result.isHeadshot);

    // Floating damage number (pooled DOM projection)
    if (damageNumbersEnabled && hit.point) {
      tmpProj.copy(hit.point).project(camera);
      if (tmpProj.z < 1 && tmpProj.z > -1) {
        const sx = (tmpProj.x * 0.5 + 0.5) * window.innerWidth;
        const sy = (-tmpProj.y * 0.5 + 0.5) * window.innerHeight;
        hud.spawnDamageNumber(hit.damage, sx, sy, {
          isHeadshot: result.isHeadshot,
          isKill: result.killed,
          isOvercharge: stats.instaKillTimer > 0,
        });
      }
    }

    if (result.killed) {
      registerKill({
        enemyName: result.enemyName,
        scoreValue: result.scoreValue,
        isHeadshot: result.isHeadshot,
        isBoss: result.isBoss,
        weaponLabel,
        pos: result.position,
      });
    }
  } else {
    hud.triggerHitmarker(false, Boolean(hit.isHeadshot));
    soundEngine.playHitmarker?.(false, Boolean(hit.isHeadshot));
  }
}

function handleExplosiveDamage(posVec3, radius, maxDamage, sourceLabel) {
  if (!posVec3) return;
  const distToPlayer = player.position.distanceTo(posVec3);
  player.addCameraShake(Math.max(0.08, 0.45 - distToPlayer * 0.014));

  const results = enemies.damageInRadius(
    posVec3,
    radius,
    maxDamage,
    sourceLabel,
    gameMode === 'tdm' ? 'alpha' : null,
    { team: 'alpha', key: 'player', name: 'YOU', weaponLabel: sourceLabel, pos: player.position }
  );
  if (results && results.length > 0) {
    let anyKilled = false;
    for (const r of results) {
      if (r.killed) {
        anyKilled = true;
        registerKill({
          enemyName: r.enemyName,
          scoreValue: r.scoreValue,
          isHeadshot: false,
          isBoss: r.isBoss,
          weaponLabel: sourceLabel,
          pos: r.position,
        });
      }
    }
    hud.triggerHitmarker(anyKilled, false);
    soundEngine.playHitmarker?.(anyKilled, false);
  }

  if (gameState === 'PLAYING' && distToPlayer < radius) {
    const falloff = Math.max(0, 1 - distToPlayer / radius);
    const maxSelf = 55;
    tmpBlastOrigin.set(posVec3.x, posVec3.y + 0.35, posVec3.z);
    const clearLOS = hasLineOfSight(tmpBlastOrigin, player.eyePosition, mapData.raycastMeshes);
    let selfDmg = 0;
    if (clearLOS) selfDmg = Math.round(maxSelf * Math.pow(falloff, 1.15));
    else if (distToPlayer < radius * 0.45) selfDmg = Math.round(maxSelf * falloff * 0.2);
    if (selfDmg > 0) handlePlayerDamaged(selfDmg, tmpBlastOrigin);
  }
}

function handlePlayerDamaged(damage, attackerEyePos, killerMeta = null) {
  if (gameState !== 'PLAYING' || damage <= 0 || stats.invulnTimer > 0) return;
  stats.health = Math.max(0, stats.health - damage);
  stats.timeSinceDamage = 0;

  soundEngine.playDamage?.(Math.min(1, damage / 25));
  player.addDamagePunch?.(attackerEyePos);
  player.addCameraShake(Math.min(0.28, damage * 0.008));
  hud.triggerDamageIndicator(attackerEyePos, player.position, player.yaw);

  if (stats.health <= 0) {
    if (gameMode === 'tdm') {
      triggerTDMPlayerDeath(killerMeta);
    } else {
      dda.recordPlayerDeath();
      triggerPlayerDeath();
    }
  }
}

function triggerKillstreak(id) {
  if (gameState !== 'PLAYING') return false;
  const def = SCORESTREAKS[id];
  const ks = killstreaks[id];
  if (!def || !ks || !ks.ready) return false;

  ks.ready = false;

  if (id === 'uav') {
    ks.activeTime = def.duration || 22;
    soundEngine.playKillstreak?.('uav');
    hud.showCenterBanner('UAV ONLINE', 'HOSTILES REVEALED ON RADAR', '#38bdf8', 2400);
    enqueueRadioLine(pickQuip(QUIPS.scorestreaks.uav, 'ks_uav'), { speaker: 'INT', accent: '#38bdf8', priority: 1 });
  } else if (id === 'overcharge') {
    ks.activeTime = def.duration || 15;
    stats.health = stats.maxHealth;
    stats.timeSinceDamage = 99;
    weapons.refillAllAmmo();
    soundEngine.playKillstreak?.('overcharge');
    hud.showCenterBanner('COMBAT STIM ACTIVE', 'FULL HP | AMMO REFILLED | SPEED BOOST', '#34d399', 2600);
    enqueueRadioLine(pickQuip(QUIPS.scorestreaks.overcharge, 'ks_overcharge'), { speaker: 'HR', accent: '#34d399', priority: 1 });
  } else if (id === 'airstrike') {
    ks.activeTime = def.duration || 3.0;
    const target = enemies.getClusterCenter();
    soundEngine.playKillstreak?.('airstrike');
    hud.showCenterBanner('AIRSTRIKE INBOUND', 'DANGER CLOSE — STAND CLEAR', '#f5a623', 2800);
    enqueueRadioLine(pickQuip(QUIPS.scorestreaks.airstrike, 'ks_airstrike'), { speaker: 'DIR', accent: '#f5a623', priority: 1 });
    vfxManager.spawnAirstrike(target, soundEngine, (bombPos, radius) => {
      handleExplosiveDamage(bombPos, radius || 11, 220, 'AIRSTRIKE');
    });
  }
  return true;
}

function triggerHighestReadyKillstreak() {
  for (const id of ['airstrike', 'overcharge', 'uav']) {
    if (killstreaks[id].ready) return triggerKillstreak(id);
  }
  return false;
}

// -----------------------------------------------------------------------------
// Input Listeners
// -----------------------------------------------------------------------------
document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === renderer.domElement;
  if (locked) {
    pointerLockedOnce = true;
    lockAcquireTime = performance.now();
    hud.setAimLockHintVisible(false);
    soundEngine.resume();
  } else if (pointerLockedOnce && gameState === 'PLAYING' && !touchControls.active) {
    pauseMatch();
  } else if (gameState === 'PLAYING' && !touchControls.active) {
    hud.setAimLockHintVisible(true);
  }
});

document.addEventListener('pointerlockerror', () => {
  if (gameState === 'PLAYING' && !touchControls.active) {
    hud.setAimLockHintVisible(true);
  }
});

window.addEventListener('blur', () => {
  clearAllInputs();
  if (gameState === 'PLAYING') pauseMatch();
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearAllInputs();
    if (gameState === 'PLAYING') pauseMatch();
  }
});

window.addEventListener('mousemove', (e) => {
  if (gameState !== 'PLAYING') return;
  if (document.pointerLockElement !== renderer.domElement) return;
  if (performance.now() - lockAcquireTime < 120) return;
  if (Math.abs(e.movementX) > 220 || Math.abs(e.movementY) > 220) return;
  const wState = weapons.getState();
  player.onMouseMove(e.movementX, e.movementY, wState.isAds);
  weapons.addMouseSway(e.movementX, e.movementY);
});

window.addEventListener('mousedown', (e) => {
  if (gameState !== 'PLAYING' || touchControls.active) return;
  if (e.target.closest?.('button')) return;
  soundEngine.resume();
  if (document.pointerLockElement !== renderer.domElement) {
    requestLock();
  }
  if (e.button === 0) {
    weapons.setFiring(true);
  } else if (e.button === 2) {
    rmbHeld = true;
    adsToggled = false;
    weapons.setAds(true);
  }
});

window.addEventListener('mouseup', (e) => {
  if (e.button === 0) weapons.setFiring(false);
  else if (e.button === 2) {
    rmbHeld = false;
    weapons.setAds(adsToggled);
  }
});

window.addEventListener('contextmenu', (e) => {
  if (gameState === 'PLAYING') e.preventDefault();
});

window.addEventListener('wheel', (e) => {
  if (gameState !== 'PLAYING') return;
  e.preventDefault();
  if (e.deltaY === 0) return;
  adsToggled = false;
  weapons.setAds(rmbHeld);
  weapons.cycleWeapon(e.deltaY > 0 ? 1 : -1);
}, { passive: false });

window.addEventListener('pointerdown', () => {
  if (gameState === 'MENU') menuIdleSec = 0;
});

window.addEventListener('keydown', (e) => {
  if (gameState === 'MENU') menuIdleSec = 0;
  const tag = document.activeElement?.tagName;
  const inInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

  // Always prevent Space/Arrows/Tab from scrolling or leaving the game iframe
  if (!inInput && ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) {
    e.preventDefault();
  }

  if (e.code === 'Tab' && gameMode === 'tdm' && (gameState === 'PLAYING' || gameState === 'RESPAWNING')) {
    if (!scoreboardHeld) {
      scoreboardHeld = true;
      hud.setScoreboardVisible(true);
    }
    return;
  }

  if (gameState === 'LOBBY' && (e.code === 'Space' || e.code === 'Enter') && !e.repeat) {
    finishLobbyAndDeploy();
    return;
  }

  if (gameState === 'RESPAWNING' && e.code === 'Space' && !e.repeat) {
    respawnPlayerNow();
    return;
  }

  if (e.code === 'KeyM' && !e.repeat && !inInput) {
    toggleMute();
    return;
  }

  if (gameState === 'PERK_DRAFT' && !e.repeat) {
    if (e.code === 'Digit1' && currentPerkChoices[0]) selectPerk(currentPerkChoices[0].id);
    else if (e.code === 'Digit2' && currentPerkChoices[1]) selectPerk(currentPerkChoices[1].id);
    else if (e.code === 'Digit3' && currentPerkChoices[2]) selectPerk(currentPerkChoices[2].id);
    return;
  }

  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (e.repeat) return;
    if (gameState === 'PLAYING') pauseMatch();
    else if (gameState === 'PAUSED') resumeMatch();
    return;
  }

  if (gameState !== 'PLAYING') return;

  player.onKeyDown(e.code);
  if (e.repeat) return;

  switch (e.code) {
    case 'KeyF':
      adsToggled = !adsToggled;
      weapons.setAds(adsToggled || rmbHeld);
      break;
    case 'ShiftLeft':
    case 'ShiftRight':
      if (adsToggled) {
        adsToggled = false;
        weapons.setAds(rmbHeld);
      }
      break;
    case 'KeyR':
      adsToggled = false;
      weapons.setAds(rmbHeld);
      weapons.startReload();
      break;
    case 'Digit1':
      adsToggled = false;
      weapons.setAds(rmbHeld);
      weapons.switchSlot(1);
      break;
    case 'Digit2':
      adsToggled = false;
      weapons.setAds(rmbHeld);
      weapons.switchSlot(2);
      break;
    case 'Digit3':
      adsToggled = false;
      weapons.setAds(rmbHeld);
      weapons.switchSlot(3);
      break;
    case 'KeyQ':
      adsToggled = false;
      weapons.setAds(rmbHeld);
      weapons.quickSwap();
      break;
    case 'KeyG': {
      camera.getWorldDirection(tmpDir);
      tmpOrigin.copy(player.eyePosition).addScaledVector(tmpDir, 0.5);
      weapons.throwGrenade(tmpOrigin, tmpDir);
      break;
    }
    case 'Digit4':
      triggerKillstreak('uav');
      break;
    case 'Digit5':
      triggerKillstreak('overcharge');
      break;
    case 'Digit6':
      triggerKillstreak('airstrike');
      break;
    case 'KeyE':
      triggerHighestReadyKillstreak();
      break;
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'Tab' && scoreboardHeld) {
    scoreboardHeld = false;
    hud.setScoreboardVisible(false);
  }
  player.onKeyUp(e.code);
});

window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  if (composer) composer.setSize(w, h);
  if (bloomPass) bloomPass.setSize(w, h);
  if (gameState === 'PAUSED' || gameState === 'PERK_DRAFT') needsPauseRender = true;
});

// -----------------------------------------------------------------------------
// Main Fixed-Clamp Game Loop
// -----------------------------------------------------------------------------
let lastTime = performance.now();
let fpsAccum = 0;
let fpsFrames = 0;
let currentFps = 60;

function renderFrame() {
  if (quality === 'high' && composer) composer.render();
  else renderer.render(scene, camera);
}

function animate(now) {
  requestAnimationFrame(animate);

  const rawDt = (now - lastTime) * 0.001;
  lastTime = now;
  const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

  if (gameState === 'PAUSED' || gameState === 'PERK_DRAFT') {
    if (needsPauseRender) {
      needsPauseRender = false;
      renderFrame();
    }
    return;
  }

  fpsAccum += Math.min(Math.max(rawDt, 0), 0.25);
  fpsFrames += 1;
  if (fpsAccum >= 0.45) {
    currentFps = fpsFrames / fpsAccum;
    fpsAccum = 0;
    fpsFrames = 0;
    hud.updateFps(currentFps);
  }

  const elapsedSec = now * 0.001;
  if (mapData.animatedProps) {
    for (const prop of mapData.animatedProps) {
      prop.update?.(dt, elapsedSec);
    }
  }

  if (gameState === 'MENU' || gameState === 'LOBBY' || gameState === 'DEAD' || gameState === 'MATCH_END') {
    // Easter Egg #7: 45s idle menu cassette tape-whir
    if (gameState === 'MENU') {
      menuIdleSec += dt;
      if (menuIdleSec >= 45 && !idleWhirPlayed) {
        idleWhirPlayed = true;
        soundEngine.resume();
        soundEngine.playTapeWhir?.();
        const noteEl = document.querySelector('.menu-note');
        if (noteEl) {
          if (!defaultMenuNote) defaultMenuNote = noteEl.textContent || '';
          noteEl.textContent = QUIPS.easterEggs.idleMenu;
        }
      }
    } else {
      menuIdleSec = 0;
    }
    menuOrbitAngle += dt * 0.14;
    const radius = 34;
    const camX = Math.sin(menuOrbitAngle) * radius;
    const camZ = Math.cos(menuOrbitAngle) * radius;
    const camY = 14.5 + Math.sin(menuOrbitAngle * 0.7) * 2.5;
    camera.position.set(camX, camY, camZ);
    camera.lookAt(tmpLookTarget);
    if (Math.abs(camera.fov - 64) > 0.05) {
      camera.fov += (64 - camera.fov) * Math.min(1, dt * 4);
      camera.updateProjectionMatrix();
    }
    vfxManager.update(dt);
    renderFrame();
    return;
  }

  // --- PLAYING or RESPAWNING (bots keep fighting live during TDM respawn!) ---
  matchElapsed += dt;
  if (gameState === 'PLAYING') {
    banterQueue.update(dt);
  }

  // TDM match timer & adaptive DDA update
  if (gameMode === 'tdm') {
    tdmTimeLeft = Math.max(0, tdmTimeLeft - dt);
    dda.update(dt, { alphaScore: tdmAlphaScore, bravoScore: tdmBravoScore });
    if (tdmTimeLeft <= 0 && (gameState === 'PLAYING' || gameState === 'RESPAWNING')) {
      endTDMMatch();
      return;
    }
  } else {
    dda.update(dt, null);
  }

  if (gameState === 'RESPAWNING') {
    playerRespawnTimer -= dt;
    hud.showRespawn({
      killerName: playerLastKiller?.gamertag,
      weaponLabel: playerLastKiller?.weaponLabel,
      killerHp: playerLastKiller?.health,
      timeLeft: playerRespawnTimer,
      canBoost: !streakBoostUsed,
    });
    // Gentle elevated battlefield view while respawning
    enemies.update(dt, elapsedSec, player.position, player.eyePosition, handlePlayerDamaged, player.yaw, false);
    vfxManager.update(dt);
    if (scoreboardHeld) {
      const { alphaRows, bravoRows } = buildScoreboardRows();
      const mapDef = MAP_DEFS.find((m) => m.id === metaStore.data.selectedMap) || MAP_DEFS[0];
      hud.updateScoreboard({
        mapName: mapDef.name,
        diffLabel: 'QUICK PLAY',
        alphaScore: tdmAlphaScore,
        bravoScore: tdmBravoScore,
        clockText: formatClock(tdmTimeLeft),
        alphaRows,
        bravoRows,
      });
    }
    if (playerRespawnTimer <= 0) {
      respawnPlayerNow();
    }
    renderFrame();
    return;
  }

  if (stats.invulnTimer > 0) stats.invulnTimer = Math.max(0, stats.invulnTimer - dt);
  if (stats.doublePtsTimer > 0) stats.doublePtsTimer = Math.max(0, stats.doublePtsTimer - dt);
  if (stats.instaKillTimer > 0) {
    stats.instaKillTimer = Math.max(0, stats.instaKillTimer - dt);
    if (stats.instaKillTimer === 0) syncWeaponModifiers();
  }

  for (const id of Object.keys(killstreaks)) {
    if (killstreaks[id].activeTime > 0) {
      killstreaks[id].activeTime = Math.max(0, killstreaks[id].activeTime - dt);
    }
  }

  if (stats.multikillTimer > 0) {
    stats.multikillTimer = Math.max(0, stats.multikillTimer - dt);
    if (stats.multikillTimer === 0) stats.multikillCount = 0;
  }

  // Health Regeneration (scaled by Quick Regen armory upgrade)
  const metaBonus = metaStore.getBonusStats();
  stats.timeSinceDamage += dt;
  const regenDelay = GAME_CONFIG.healthRegenDelay * metaBonus.regenDelayMult;
  const regenRate = GAME_CONFIG.healthRegenRate * metaBonus.regenRateMult;
  if (stats.health > 0 && stats.health < stats.maxHealth && stats.timeSinceDamage >= regenDelay) {
    stats.health = Math.min(stats.maxHealth, stats.health + regenRate * dt);
  }

  const preWeaponState = weapons.getState();
  const activeWeaponDef = WEAPONS[preWeaponState.weaponId] || WEAPONS.m4a1;
  const speedBoost = (killstreaks.overcharge.activeTime > 0 ? 1.25 : 1.0) * perkMods.moveSpeedMult;
  const playerState = player.update(dt, activeWeaponDef.moveSpeedMult ?? 1, preWeaponState.isAds, speedBoost);

  const hitMeshes = enemies.getHitMeshes();
  if (touchControls.active) {
    touchControls.updateAutoFire(dt, camera, hitMeshes, mapData.raycastMeshes, activeWeaponDef.range || 130);
  }
  weapons.update(
    dt,
    playerState,
    hitMeshes,
    handleWeaponHit,
    (pos, radius, maxDmg) => handleExplosiveDamage(pos, radius, maxDmg, 'FRAG'),
    handleWorldPropHit
  );

  if (typeof weapons.consumeShotEvents === 'function') {
    const ev = weapons.consumeShotEvents();
    if (ev) {
      if (ev.shotsFired > 0) {
        stats.shotsFired += ev.shotsFired;
        if (gameMode === 'tdm') enemies.notifySound(player.position, 34, 'alpha', 'gunfire');
      }
      if (ev.recoilPitch || ev.recoilYaw) player.addRecoil(ev.recoilPitch || 0, ev.recoilYaw || 0);
      if (ev.shake) player.addCameraShake(ev.shake);
    }
  }

  // Sprinting footsteps alert nearby opposing bots in TDM (within 11m)
  if (gameMode === 'tdm' && playerState.isSprinting) {
    footstepSoundTimer -= dt;
    if (footstepSoundTimer <= 0) {
      footstepSoundTimer = 0.45;
      enemies.notifySound(player.position, 11, 'alpha', 'footstep');
    }
  }

  enemies.update(dt, elapsedSec, player.position, player.eyePosition, handlePlayerDamaged, player.yaw, true);

  // Field Drops pickup check (Survival only)
  if (gameMode === 'survival') {
    const activeTape = getEffectiveTape();
    drops.update(dt, player.position, (def) => {
      soundEngine.playPickup?.(def.id);
      hud.showScorePopup(def.label, def.id === 'insta_kill' || def.id === 'double_pts');
      if (QUIPS.drops[def.id]) {
        enqueueRadioLine(QUIPS.drops[def.id], { speaker: 'INT', accent: def.hex || '#38bdf8', priority: 0, durationMs: 2600 });
      }
      if (def.id === 'ammo') {
        weapons.refillAllAmmo();
      } else if (def.id === 'medkit') {
        stats.health = Math.min(stats.maxHealth, stats.health + 45);
      } else if (def.id === 'double_pts') {
        stats.doublePtsTimer = 15;
      } else if (def.id === 'insta_kill') {
        stats.instaKillTimer = 10;
        syncWeaponModifiers();
      }
    });

    // Mid-wave story escalation beat (<=50% enemies remaining)
    const remainingMid = enemies.getRemainingInWave();
    if (
      !storyWaveFlags.mid &&
      enemies.totalWaveEnemies > 0 &&
      remainingMid > 0 &&
      remainingMid <= Math.ceil(enemies.totalWaveEnemies * 0.5)
    ) {
      storyWaveFlags.mid = true;
      const midBeat = activeTape?.beats?.[`w${stats.wave}_mid`];
      if (midBeat) {
        banterQueue.enqueueExchange(midBeat, { priority: 2, tapeId: activeTape.id });
      }
    }

    // Tape Boss phase banter (<=50% and <=20% HP)
    const activeBoss = enemies.getActiveBoss();
    if (activeBoss) {
      const ratio = activeBoss.health / activeBoss.maxHealth;
      if (!bossPhaseFlags.half && ratio <= 0.5) {
        bossPhaseFlags.half = true;
        if (activeTape?.beats?.w5_boss_50) {
          banterQueue.enqueueExchange(activeTape.beats.w5_boss_50, { priority: 3, tapeId: activeTape.id });
        } else {
          enqueueRadioLine(pickQuip(QUIPS.boss.halfHp, 'bossHalf'), {
            speaker: 'DIR',
            accent: '#f97316',
            priority: 3,
            durationMs: 3600,
          });
        }
      } else if (!bossPhaseFlags.low && ratio <= 0.2) {
        bossPhaseFlags.low = true;
        if (activeTape?.beats?.w5_boss_20) {
          banterQueue.enqueueExchange(activeTape.beats.w5_boss_20, { priority: 3, tapeId: activeTape.id });
        } else {
          enqueueRadioLine(pickQuip(QUIPS.boss.enraged, 'bossLow'), {
            speaker: 'DIR',
            accent: '#ef4444',
            priority: 3,
            durationMs: 3800,
          });
        }
      }
    }

    // Wave Clear -> short celebration -> Between-Wave Perk Draft!
    const remaining = remainingMid;
    if (stats.intermissionTimer > 0) {
      stats.intermissionTimer -= dt;
      if (stats.intermissionTimer <= 0) {
        stats.intermissionTimer = 0;
        openPerkDraft(stats.wave);
        return;
      }
    } else if (remaining === 0) {
      const waveBonus = 250 * stats.wave;
      stats.score += waveBonus;
      weapons.refillAllAmmo();
      stats.intermissionTimer = 1.6;
      hud.showCenterBanner(
        `WAVE ${stats.wave} CLEAR`,
        `+${waveBonus} BONUS | SELECT PERK`,
        '#34d399',
        1500
      );
      const clearBeat = activeTape?.beats?.[`w${stats.wave}_clear`];
      if (clearBeat) {
        banterQueue.enqueueExchange(clearBeat, { priority: 1, tapeId: activeTape.id });
      } else {
        const cLine = QUIPS.survival.waveClear[stats.wave] || pickQuip(QUIPS.survival.waveClear.loop, 'waveClearLoop');
        enqueueRadioLine(cLine, { speaker: 'HR', accent: '#34d399', priority: 1, durationMs: 2800 });
      }
    }
  }

  // Project overhead blue ally tags in TDM
  if (gameMode === 'tdm') {
    const allies = enemies.getAllyTagData();
    const projected = [];
    for (const a of allies) {
      tmpProj.set(a.pos.x, a.pos.y + a.height + 0.32, a.pos.z);
      const dist = player.eyePosition.distanceTo(tmpProj);
      tmpProj.project(camera);
      const visible = tmpProj.z > -1 && tmpProj.z < 1 && Math.abs(tmpProj.x) <= 1.05 && Math.abs(tmpProj.y) <= 1.05;
      if (!visible) {
        projected.push({ visible: false });
        continue;
      }
      const sx = (tmpProj.x * 0.5 + 0.5) * window.innerWidth;
      const sy = (-tmpProj.y * 0.5 + 0.5) * window.innerHeight;
      projected.push({
        visible: true,
        gamertag: a.gamertag,
        health: a.health,
        maxHealth: a.maxHealth,
        x: sx,
        y: sy,
        dimmed: dist > 26,
      });
    }
    hud.updateAllyTags(projected);

    if (scoreboardHeld) {
      const { alphaRows, bravoRows } = buildScoreboardRows();
      const mapDef = MAP_DEFS.find((m) => m.id === metaStore.data.selectedMap) || MAP_DEFS[0];
      hud.updateScoreboard({
        mapName: mapDef.name,
        diffLabel: 'QUICK PLAY',
        alphaScore: tdmAlphaScore,
        bravoScore: tdmBravoScore,
        clockText: formatClock(tdmTimeLeft),
        alphaRows,
        bravoRows,
      });
    }
  } else {
    hud.updateAllyTags([]);
  }

  const remaining = gameMode === 'survival' ? enemies.getRemainingInWave() : 0;

  vfxManager.update(dt);
  const lowHealthRatio = stats.health < stats.maxHealth * 0.45 ? (stats.maxHealth * 0.45 - stats.health) / (stats.maxHealth * 0.45) : 0;
  soundEngine.updateAmbient?.(dt, lowHealthRatio);

  const wState = weapons.getState();
  const uavActive = killstreaks.uav.activeTime > 0;
  hud.updateHUD({
    dt,
    mode: gameMode,
    tdmAlphaScore,
    tdmBravoScore,
    tdmScoreLimit: TDM_SCORE_LIMIT,
    tdmClockText: formatClock(tdmTimeLeft),
    health: stats.health,
    maxHealth: stats.maxHealth,
    isSprinting: playerState.isSprinting,
    isCrouching: playerState.isCrouching,
    isSliding: playerState.isSliding,
    weapon: wState,
    wave: stats.wave,
    tapeTag: gameMode === 'survival' ? getTapeTag(getEffectiveTape()) : null,
    intermission: stats.intermissionTimer > 0,
    enemiesRemaining: remaining,
    boss: gameMode === 'survival' ? enemies.getActiveBoss() : null,
    score: stats.score,
    streak: stats.streak,
    uavTimeLeft: killstreaks.uav.activeTime,
    stimTimeLeft: killstreaks.overcharge.activeTime,
    airstrikeActive: killstreaks.airstrike.activeTime > 0,
    doublePtsLeft: stats.doublePtsTimer,
    instaKillLeft: stats.instaKillTimer,
    killstreaks: {
      uav: {
        ready: killstreaks.uav.ready,
        active: killstreaks.uav.activeTime > 0,
        kills: SCORESTREAKS.uav.kills,
        progress: killstreaks.uav.earnedThisCycle ? SCORESTREAKS.uav.kills : stats.streakCycle,
      },
      overcharge: {
        ready: killstreaks.overcharge.ready,
        active: killstreaks.overcharge.activeTime > 0,
        kills: SCORESTREAKS.overcharge.kills,
        progress: killstreaks.overcharge.earnedThisCycle ? SCORESTREAKS.overcharge.kills : stats.streakCycle,
      },
      airstrike: {
        ready: killstreaks.airstrike.ready,
        active: killstreaks.airstrike.activeTime > 0,
        kills: SCORESTREAKS.airstrike.kills,
        progress: killstreaks.airstrike.earnedThisCycle ? SCORESTREAKS.airstrike.kills : stats.streakCycle,
      },
    },
    playerPos: player.position,
    playerYaw: player.yaw,
    mapShapes: mapData.minimapShapes,
    radarBlips: enemies.getRadarBlips(elapsedSec, uavActive),
  });

  renderFrame();
}

requestAnimationFrame(animate);

// -----------------------------------------------------------------------------
// Verification / Debug API
// -----------------------------------------------------------------------------
window.__GAME__ = {
  getDebugState() {
    const wState = weapons.getState();
    return {
      platform: platform.id,
      gameMode,
      activeTapeId: getEffectiveTape()?.id || 'tape_01',
      selectedTapeId,
      banterState: banterQueue.getState(),
      difficulty,
      gameState,
      matchElapsed,
      fps: Math.round(currentFps),
      health: stats.health,
      maxHealth: stats.maxHealth,
      score: stats.score,
      kills: stats.kills,
      deaths: playerDeaths,
      assists: playerAssists,
      headshots: stats.headshots,
      streak: stats.streak,
      streakCycle: stats.streakCycle,
      bestStreak: stats.bestStreak,
      wave: stats.wave,
      tdmAlphaScore,
      tdmBravoScore,
      tdmTimeLeft: Math.round(tdmTimeLeft),
      ddaFactor: Number(dda.ddaFactor.toFixed(3)),
      rosterCount: tdmRoster.length,
      enemiesAlive: enemies.getAliveCount(),
      enemiesRemaining: enemies.getRemainingInWave(),
      playerPos: { x: player.position.x, y: player.position.y, z: player.position.z },
      weapon: wState,
      quality,
      perks: { ...perks },
      errorCount: runtimeErrors.length,
    };
  },
  startMatch(weaponId) { startMatch(weaponId || selectedLoadout); },
  startTDM() { openTDMLobby(); },
  pause() { pauseMatch(); },
  resume() { resumeMatch(); },
  previewPerkDraft() { openPerkDraft(stats.wave || 1); },
  getErrors() { return [...runtimeErrors]; },
};
