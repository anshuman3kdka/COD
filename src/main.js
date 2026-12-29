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

const runtimeErrors = [];
window.addEventListener('error', (e) => {
  runtimeErrors.push(`${e.message || e.error || 'Unknown error'}${e.filename ? ` (${e.filename}:${e.lineno})` : ''}`);
});
window.addEventListener('unhandledrejection', (e) => {
  runtimeErrors.push(`UnhandledPromiseRejection: ${e.reason?.message || e.reason}`);
});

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
let quality = 'high';

function initPostProcessing() {
  try {
    composer = new EffectComposer(renderer);
    const renderPass = new RenderPass(scene, camera);
    composer.addPass(renderPass);
    bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.24, // subtle glow on tracers, muzzle flashes, reticles, explosions
      0.32,
      0.92  // high threshold prevents washing out sunlit desert map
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

function applyQuality(mode) {
  quality = mode === 'medium' ? 'medium' : 'high';
  if (quality === 'high') {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
  } else {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    renderer.shadowMap.enabled = true;
  }
  renderer.setSize(window.innerWidth, window.innerHeight);
  if (composer) composer.setSize(window.innerWidth, window.innerHeight);
  if (bloomPass) bloomPass.setSize(window.innerWidth, window.innerHeight);
}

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
const player = new PlayerController(camera, mapData, soundEngine);
const weapons = new WeaponSystem(camera, scene, textureLib, soundEngine, vfxManager, mapData);
const enemies = new EnemyManager(scene, mapData, textureLib, soundEngine, vfxManager);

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
let gameState = 'MENU'; // 'MENU' | 'PLAYING' | 'PAUSED' | 'DEAD'
let selectedLoadout = 'm4a1';
let pointerLockedOnce = false;
let matchElapsed = 0;
let menuOrbitAngle = 0.6;

const stats = {
  health: GAME_CONFIG.maxHealth,
  timeSinceDamage: 99,
  score: 0,
  kills: 0,
  headshots: 0,
  shotsFired: 0,
  shotsHit: 0,
  streak: 0,
  bestStreak: 0,
  wave: 1,
  intermissionTimer: 0,
  multikillCount: 0,
  multikillTimer: 0,
};

const killstreaks = {
  uav: { ready: false, earnedThisStreak: false, activeTime: 0 },
  overcharge: { ready: false, earnedThisStreak: false, activeTime: 0 },
  airstrike: { ready: false, earnedThisStreak: false, activeTime: 0 },
};

// Reusable scratch vectors
const tmpDir = new THREE.Vector3();
const tmpOrigin = new THREE.Vector3();
const tmpLookTarget = new THREE.Vector3(0, 2.8, 0);

// -----------------------------------------------------------------------------
// HUD & UI Callbacks
// -----------------------------------------------------------------------------
const hud = new HUDController({
  onDeploy: () => startMatch(selectedLoadout),
  onResume: () => resumeMatch(),
  onRestart: () => startMatch(selectedLoadout),
  onMenu: () => returnToMenu(),
  onLoadoutChange: (weaponId) => {
    if (WEAPONS[weaponId]) selectedLoadout = weaponId;
  },
  onSensitivityChange: (val) => player.setSensitivity(val),
  onVolumeChange: (val) => soundEngine.setMasterVolume(val),
  onQualityChange: (q) => applyQuality(q),
});

hud.showMenu();

function requestLock() {
  try {
    const el = renderer.domElement;
    if (el && el.requestPointerLock) {
      const p = el.requestPointerLock();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    }
  } catch {
    // Ignore in environments without pointer lock support
  }
}

function exitLock() {
  try {
    if (document.pointerLockElement && document.exitPointerLock) {
      document.exitPointerLock();
    }
  } catch {
    // ignore
  }
}

function resetKillstreaks() {
  for (const id of Object.keys(killstreaks)) {
    killstreaks[id].ready = false;
    killstreaks[id].earnedThisStreak = false;
    killstreaks[id].activeTime = 0;
  }
}

const tmpBlastOrigin = new THREE.Vector3();
let adsToggled = false;
let rmbHeld = false;
let needsPauseRender = false;
let lockAcquireTime = 0;

function clearAllInputs() {
  if (typeof player.clearInputs === 'function') {
    player.clearInputs();
  }
  weapons.setFiring(false);
  weapons.setAds(false);
  adsToggled = false;
  rmbHeld = false;
}

function startMatch(loadoutWeaponId = selectedLoadout) {
  soundEngine.resume();
  soundEngine.stopTransient?.();
  soundEngine.setPaused?.(false);
  selectedLoadout = WEAPONS[loadoutWeaponId] ? loadoutWeaponId : 'm4a1';

  stats.health = GAME_CONFIG.maxHealth;
  stats.timeSinceDamage = 99;
  stats.score = 0;
  stats.kills = 0;
  stats.headshots = 0;
  stats.shotsFired = 0;
  stats.shotsHit = 0;
  stats.streak = 0;
  stats.bestStreak = 0;
  stats.wave = 1;
  stats.intermissionTimer = 0;
  stats.multikillCount = 0;
  stats.multikillTimer = 0;
  matchElapsed = 0;
  resetKillstreaks();

  vfxManager.clear();
  player.reset(mapData.playerSpawn);
  weapons.reset(selectedLoadout);
  clearAllInputs();
  enemies.reset();
  enemies.startWave(1);

  camera.fov = GAME_CONFIG.baseFov;
  camera.updateProjectionMatrix();
  setViewmodelVisible(true);

  hud.clearTransient();
  hud.showPlaying();
  hud.showCenterBanner('WAVE 1', 'HOSTILES INBOUND', '#f5a623', 2400);
  soundEngine.playWaveStart?.();

  gameState = 'PLAYING';
  pointerLockedOnce = false;
  needsPauseRender = false;
  lockAcquireTime = performance.now();
  requestLock();
}

function pauseMatch() {
  if (gameState !== 'PLAYING') return;
  gameState = 'PAUSED';
  clearAllInputs();
  soundEngine.setPaused?.(true);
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
  requestLock();
}

function returnToMenu() {
  gameState = 'MENU';
  clearAllInputs();
  soundEngine.stopTransient?.();
  soundEngine.setPaused?.(false);
  vfxManager.clear();
  enemies.reset();
  weapons.reset(selectedLoadout);
  hud.clearTransient();
  setViewmodelVisible(false);
  needsPauseRender = false;
  exitLock();
  hud.showMenu();
}

function triggerPlayerDeath() {
  if (gameState === 'DEAD') return;
  gameState = 'DEAD';
  stats.health = 0;
  clearAllInputs();
  soundEngine.stopTransient?.();
  exitLock();

  const accuracy = stats.shotsFired > 0 ? (stats.shotsHit / stats.shotsFired) * 100 : 0;
  hud.showDeath({
    kills: stats.kills,
    headshots: stats.headshots,
    accuracy,
    wave: stats.wave,
    score: stats.score,
    bestStreak: stats.bestStreak,
  });
}

// -----------------------------------------------------------------------------
// Combat, Killstreaks & Damage Callbacks
// -----------------------------------------------------------------------------
function registerKill({ enemyName, scoreValue, isHeadshot, weaponLabel }) {
  stats.kills += 1;
  stats.streak += 1;
  if (stats.streak > stats.bestStreak) stats.bestStreak = stats.streak;

  // Multikill detection (4.0s window)
  if (stats.multikillTimer > 0) {
    stats.multikillCount += 1;
  } else {
    stats.multikillCount = 1;
  }
  stats.multikillTimer = 4.0;

  let totalAward = scoreValue || 100;
  let popupLabel = 'ELIMINATION';
  if (isHeadshot) {
    stats.headshots += 1;
    totalAward += 50;
    popupLabel = 'HEADSHOT';
  }

  stats.score += totalAward;
  hud.showScorePopup(`+${totalAward} ${popupLabel}`, isHeadshot);
  hud.pushKillFeed('OPERATOR', enemyName || 'HOSTILE', weaponLabel || 'RIFLE', isHeadshot);

  if (stats.multikillCount === 2) {
    stats.score += 75;
    hud.showCenterBanner('DOUBLE KILL', '+75 BONUS', '#f5a623', 1800);
  } else if (stats.multikillCount === 3) {
    stats.score += 150;
    hud.showCenterBanner('TRIPLE KILL', '+150 BONUS', '#f97316', 2000);
  } else if (stats.multikillCount >= 4) {
    stats.score += 250;
    hud.showCenterBanner('FURY KILL', '+250 BONUS', '#ef4444', 2200);
  }

  // Check Killstreak unlocks
  for (const id of ['uav', 'overcharge', 'airstrike']) {
    const def = SCORESTREAKS[id];
    const ks = killstreaks[id];
    if (!def || !ks) continue;
    if (!ks.earnedThisStreak && stats.streak >= def.kills) {
      ks.earnedThisStreak = true;
      ks.ready = true;
      soundEngine.playKillstreak?.('ready');
      hud.showCenterBanner(`${def.name} READY`, `PRESS [${def.key}] OR [E]`, '#38bdf8', 2400);
    }
  }
}

function handleWeaponHit(hit) {
  if (!hit || gameState !== 'PLAYING') return;
  stats.shotsHit += 1;

  const weaponDef = WEAPONS[hit.weaponId];
  const weaponLabel = weaponDef ? weaponDef.name.split(' ')[0] : 'RIFLE';
  const result = enemies.damageEnemy(hit.enemyId, hit.damage, hit.hitbox, hit.point, hit.weaponId);

  if (result) {
    hud.triggerHitmarker(result.killed, result.isHeadshot);
    soundEngine.playHitmarker?.(result.killed, result.isHeadshot);
    if (result.killed) {
      registerKill({
        enemyName: result.enemyName,
        scoreValue: result.scoreValue,
        isHeadshot: result.isHeadshot,
        weaponLabel,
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

  // Enemy splash damage
  const results = enemies.damageInRadius(posVec3, radius, maxDamage, sourceLabel);
  if (results && results.length > 0) {
    let anyKilled = false;
    for (const r of results) {
      if (r.killed) {
        anyKilled = true;
        registerKill({
          enemyName: r.enemyName,
          scoreValue: r.scoreValue,
          isHeadshot: false,
          weaponLabel: sourceLabel,
        });
      }
    }
    hud.triggerHitmarker(anyKilled, false);
    soundEngine.playHitmarker?.(anyKilled, false);
  }

  // Player explosive self-damage (respects cover via LOS check)
  if (gameState === 'PLAYING' && distToPlayer < radius) {
    const falloff = Math.max(0, 1 - distToPlayer / radius);
    const maxSelf = 65;
    tmpBlastOrigin.set(posVec3.x, posVec3.y + 0.35, posVec3.z);
    const clearLOS = hasLineOfSight(tmpBlastOrigin, player.eyePosition, mapData.raycastMeshes);
    let selfDmg = 0;
    if (clearLOS) {
      selfDmg = Math.round(maxSelf * Math.pow(falloff, 1.15));
    } else if (distToPlayer < radius * 0.45) {
      selfDmg = Math.round(maxSelf * falloff * 0.2);
    }
    if (selfDmg > 0) {
      handlePlayerDamaged(selfDmg, tmpBlastOrigin);
    }
  }
}

function handlePlayerDamaged(damage, attackerEyePos) {
  if (gameState !== 'PLAYING' || damage <= 0) return;
  stats.health = Math.max(0, stats.health - damage);
  stats.timeSinceDamage = 0;

  soundEngine.playDamage?.(Math.min(1, damage / 25));
  player.addDamagePunch?.(attackerEyePos);
  player.addCameraShake(Math.min(0.28, damage * 0.008));
  hud.triggerDamageIndicator(attackerEyePos, player.position, player.yaw);

  if (stats.health <= 0) {
    triggerPlayerDeath();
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
  } else if (id === 'overcharge') {
    ks.activeTime = def.duration || 15;
    stats.health = GAME_CONFIG.maxHealth;
    stats.timeSinceDamage = 99;
    weapons.refillAllAmmo();
    soundEngine.playKillstreak?.('overcharge');
    hud.showCenterBanner('COMBAT STIM ACTIVE', 'FULL HP • AMMO REFILLED • SPEED BOOST', '#34d399', 2600);
  } else if (id === 'airstrike') {
    ks.activeTime = def.duration || 3.0;
    const target = enemies.getClusterCenter();
    soundEngine.playKillstreak?.('airstrike');
    hud.showCenterBanner('AIRSTRIKE INBOUND', 'DANGER CLOSE — STAND CLEAR', '#f5a623', 2800);
    vfxManager.spawnAirstrike(target, soundEngine, (bombPos, radius) => {
      handleExplosiveDamage(bombPos, radius || 11, 210, 'AIRSTRIKE');
    });
  }
  return true;
}

function triggerHighestReadyKillstreak() {
  for (const id of ['airstrike', 'overcharge', 'uav']) {
    if (killstreaks[id].ready) {
      return triggerKillstreak(id);
    }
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
    soundEngine.resume();
  } else if (pointerLockedOnce && gameState === 'PLAYING') {
    pauseMatch();
  }
});

window.addEventListener('blur', () => {
  clearAllInputs();
  if (gameState === 'PLAYING') {
    pauseMatch();
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearAllInputs();
    if (gameState === 'PLAYING') {
      pauseMatch();
    }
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
  if (gameState !== 'PLAYING') return;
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
  if (e.button === 0) {
    weapons.setFiring(false);
  } else if (e.button === 2) {
    rmbHeld = false;
    weapons.setAds(adsToggled);
  }
});

window.addEventListener('contextmenu', (e) => {
  if (gameState === 'PLAYING') e.preventDefault();
});

window.addEventListener('wheel', (e) => {
  if (gameState !== 'PLAYING') return;
  if (e.deltaY === 0) return;
  adsToggled = false;
  weapons.setAds(rmbHeld);
  weapons.cycleWeapon(e.deltaY > 0 ? 1 : -1);
}, { passive: true });

window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (e.repeat) return;
    if (gameState === 'PLAYING') {
      pauseMatch();
    } else if (gameState === 'PAUSED') {
      resumeMatch();
    }
    return;
  }

  if (gameState !== 'PLAYING') return;

  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
    e.preventDefault();
  }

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
  if (gameState === 'PAUSED') needsPauseRender = true;
});

// -----------------------------------------------------------------------------
// Main Fixed-Clamp Game Loop
// -----------------------------------------------------------------------------
let lastTime = performance.now();
let fpsAccum = 0;
let fpsFrames = 0;
let currentFps = 60;

function renderFrame() {
  if (quality === 'high' && composer) {
    composer.render();
  } else {
    renderer.render(scene, camera);
  }
}

function animate(now) {
  requestAnimationFrame(animate);

  const rawDt = (now - lastTime) * 0.001;
  lastTime = now;
  const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

  if (gameState === 'PAUSED') {
    if (needsPauseRender) {
      needsPauseRender = false;
      renderFrame();
    }
    return;
  }

  // FPS telemetry (clamped so tab refocus doesn't briefly display 0 FPS)
  fpsAccum += Math.min(Math.max(rawDt, 0), 0.25);
  fpsFrames += 1;
  if (fpsAccum >= 0.45) {
    currentFps = fpsFrames / fpsAccum;
    fpsAccum = 0;
    fpsFrames = 0;
    hud.updateFps(currentFps);
  }

  // Always animate map props (radar dish, beacons, helicopter dust, sky atmosphere)
  const elapsedSec = now * 0.001;
  if (mapData.animatedProps) {
    for (const prop of mapData.animatedProps) {
      prop.update?.(dt, elapsedSec);
    }
  }

  if (gameState === 'MENU' || gameState === 'DEAD') {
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

  // --- PLAYING ---
  matchElapsed += dt;

  // Update killstreak active timers
  for (const id of Object.keys(killstreaks)) {
    if (killstreaks[id].activeTime > 0) {
      killstreaks[id].activeTime = Math.max(0, killstreaks[id].activeTime - dt);
    }
  }

  // Multikill timer
  if (stats.multikillTimer > 0) {
    stats.multikillTimer = Math.max(0, stats.multikillTimer - dt);
    if (stats.multikillTimer === 0) stats.multikillCount = 0;
  }

  // CoD Health Regeneration
  stats.timeSinceDamage += dt;
  if (stats.health > 0 && stats.health < GAME_CONFIG.maxHealth && stats.timeSinceDamage >= GAME_CONFIG.healthRegenDelay) {
    stats.health = Math.min(GAME_CONFIG.maxHealth, stats.health + GAME_CONFIG.healthRegenRate * dt);
  }

  // Player Movement
  const preWeaponState = weapons.getState();
  const activeWeaponDef = WEAPONS[preWeaponState.weaponId] || WEAPONS.m4a1;
  const speedBoost = killstreaks.overcharge.activeTime > 0 ? 1.25 : 1.0;
  const playerState = player.update(dt, activeWeaponDef.moveSpeedMult ?? 1, preWeaponState.isAds, speedBoost);

  // Weapon Update & Combat Raycast
  const hitMeshes = enemies.getHitMeshes();
  weapons.update(
    dt,
    playerState,
    hitMeshes,
    handleWeaponHit,
    (pos, radius, maxDmg) => handleExplosiveDamage(pos, radius, maxDmg, 'FRAG')
  );

  // Sync recoil / shake / shotsFired from WeaponSystem
  if (typeof weapons.consumeShotEvents === 'function') {
    const ev = weapons.consumeShotEvents();
    if (ev) {
      if (ev.shotsFired > 0) stats.shotsFired += ev.shotsFired;
      if (ev.recoilPitch || ev.recoilYaw) player.addRecoil(ev.recoilPitch || 0, ev.recoilYaw || 0);
      if (ev.shake) player.addCameraShake(ev.shake);
    }
  }

  // Enemy AI Update
  enemies.update(dt, elapsedSec, player.position, player.eyePosition, handlePlayerDamaged, player.yaw);

  // Wave Clear & Intermission
  const remaining = enemies.getRemainingInWave();
  if (stats.intermissionTimer > 0) {
    stats.intermissionTimer -= dt;
    if (stats.intermissionTimer <= 0) {
      stats.wave += 1;
      stats.intermissionTimer = 0;
      enemies.startWave(stats.wave);
      soundEngine.playWaveStart?.();
      hud.showCenterBanner(`WAVE ${stats.wave}`, 'HOSTILES DEPLOYING', '#f5a623', 2400);
    }
  } else if (remaining === 0) {
    const waveBonus = 250 * stats.wave;
    stats.score += waveBonus;
    weapons.refillAllAmmo();
    stats.intermissionTimer = 3.5;
    hud.showCenterBanner(
      `WAVE ${stats.wave} CLEAR`,
      `+${waveBonus} BONUS • AMMO RESUPPLIED`,
      '#34d399',
      2900
    );
  }

  // VFX & Ambient Audio
  vfxManager.update(dt);
  const lowHealthRatio = stats.health < 45 ? (45 - stats.health) / 45 : 0;
  soundEngine.updateAmbient?.(dt, lowHealthRatio);

  // Update HUD
  const wState = weapons.getState();
  const uavActive = killstreaks.uav.activeTime > 0;
  hud.updateHUD({
    dt,
    health: stats.health,
    maxHealth: GAME_CONFIG.maxHealth,
    isSprinting: playerState.isSprinting,
    isCrouching: playerState.isCrouching,
    isSliding: playerState.isSliding,
    weapon: wState,
    wave: stats.wave,
    intermission: stats.intermissionTimer > 0,
    enemiesRemaining: remaining,
    score: stats.score,
    streak: stats.streak,
    uavTimeLeft: killstreaks.uav.activeTime,
    stimTimeLeft: killstreaks.overcharge.activeTime,
    airstrikeActive: killstreaks.airstrike.activeTime > 0,
    killstreaks: {
      uav: {
        ready: killstreaks.uav.ready,
        active: killstreaks.uav.activeTime > 0,
        kills: SCORESTREAKS.uav.kills,
        progress: stats.streak,
      },
      overcharge: {
        ready: killstreaks.overcharge.ready,
        active: killstreaks.overcharge.activeTime > 0,
        kills: SCORESTREAKS.overcharge.kills,
        progress: stats.streak,
      },
      airstrike: {
        ready: killstreaks.airstrike.ready,
        active: killstreaks.airstrike.activeTime > 0,
        kills: SCORESTREAKS.airstrike.kills,
        progress: stats.streak,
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
window.__COD_GAME__ = {
  getDebugState() {
    const wState = weapons.getState();
    return {
      gameState,
      matchElapsed,
      fps: Math.round(currentFps),
      health: stats.health,
      score: stats.score,
      kills: stats.kills,
      headshots: stats.headshots,
      shotsFired: stats.shotsFired,
      shotsHit: stats.shotsHit,
      streak: stats.streak,
      bestStreak: stats.bestStreak,
      wave: stats.wave,
      enemiesAlive: enemies.getAliveCount(),
      enemiesRemaining: enemies.getRemainingInWave(),
      playerPos: { x: player.position.x, y: player.position.y, z: player.position.z },
      playerYaw: player.yaw,
      playerPitch: player.pitch,
      weapon: wState,
      killstreaks: {
        uav: { ...killstreaks.uav },
        overcharge: { ...killstreaks.overcharge },
        airstrike: { ...killstreaks.airstrike },
      },
      quality,
      errorCount: runtimeErrors.length,
    };
  },
  startMatch(weaponId) {
    startMatch(weaponId || selectedLoadout);
  },
  pause() {
    pauseMatch();
  },
  resume() {
    resumeMatch();
  },
  setAds(active) {
    adsToggled = Boolean(active);
    weapons.setAds(adsToggled || rmbHeld);
    return adsToggled;
  },
  lookAt(yaw, pitch = 0) {
    if (typeof yaw === 'number') player.yaw = yaw;
    if (typeof pitch === 'number') {
      player.pitch = Math.max(-1.45, Math.min(1.45, pitch));
    }
    camera.rotation.order = 'YXZ';
    camera.rotation.set(player.pitch, player.yaw, 0);
  },
  fireOnce() {
    if (gameState !== 'PLAYING') return false;
    let fired = false;
    weapons.setFiring(true);
    const hitMeshes = enemies.getHitMeshes();
    weapons.update(
      0.016,
      { speed: 0, isMoving: false, isSprinting: false, isCrouching: false, isSliding: false, isGrounded: true, surface: 'concrete' },
      hitMeshes,
      handleWeaponHit,
      (pos, radius, maxDmg) => handleExplosiveDamage(pos, radius, maxDmg, 'FRAG')
    );
    if (typeof weapons.consumeShotEvents === 'function') {
      const ev = weapons.consumeShotEvents();
      if (ev) {
        if (ev.shotsFired > 0) {
          stats.shotsFired += ev.shotsFired;
          fired = true;
        }
        if (ev.recoilPitch || ev.recoilYaw) player.addRecoil(ev.recoilPitch || 0, ev.recoilYaw || 0);
        if (ev.shake) player.addCameraShake(ev.shake);
      }
    }
    weapons.setFiring(false);
    return fired;
  },
  triggerKillstreak(id) {
    if (!killstreaks[id]) return false;
    killstreaks[id].ready = true;
    return triggerKillstreak(id);
  },
  getErrors() {
    return [...runtimeErrors];
  },
};
