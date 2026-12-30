import * as THREE from 'three';
import { ENEMY_TYPES, SURFACE_TYPES } from './config.js';
import {
  getSurfaceHeightAt,
  resolveCapsuleXZ,
  hasLineOfSight,
  findNavPath,
} from './physics.js';

const AI_STATE = {
  ADVANCE: 'ADVANCE',
  FLANK: 'FLANK',
  TAKE_COVER: 'TAKE_COVER',
  ENGAGE: 'ENGAGE',
  INVESTIGATE: 'INVESTIGATE',
  RELOAD: 'RELOAD',
  DEAD: 'DEAD',
};

const MAX_ACTIVE_ENEMIES = 8;
const BODY_PERSIST_SEC = 5.0;
const BODY_SINK_SEC = 1.25;
const TDM_RESPAWN_MIN = 2.0;
const TDM_RESPAWN_MAX = 3.2;
const HP_BAR_SHOW_SEC = 2.5;
const RADAR_FIRE_WINDOW_SEC = 3.0;
const ENEMY_BASE_HEIGHT = 1.72;
const ENEMY_BASE_RADIUS = 0.40;
const ENEMY_EYE_OFFSET = 1.52;
const ENEMY_SHOULDER_OFFSET = 1.38;
const FOV_HALF_COS = Math.cos((55 * Math.PI) / 180); // 110 deg horizontal sight cone
const ASSIST_WINDOW_SEC = 6.0;
const TDM_REGEN_DELAY = 4.2;
const TDM_REGEN_RATE = 16;

// Safe South Hangar / south-flank spawn points for Alpha team in 4v4 TDM
const ALPHA_SPAWN_POINTS = [
  { x: -12, y: 0, z: 24, lane: 'south_west' },
  { x: 12, y: 0, z: 24, lane: 'south_east' },
  { x: -6, y: 0, z: 18, lane: 'south' },
  { x: 6, y: 0, z: 18, lane: 'south' },
  { x: -20, y: 0, z: 16, lane: 'west' },
  { x: 20, y: 0, z: 16, lane: 'east' },
  { x: -2, y: 0, z: 25, lane: 'south' },
  { x: 2, y: 0, z: 25, lane: 'south' },
];

// Human-like TDM personality archetype definitions
const ARCHETYPE_DEFS = {
  rusher: {
    id: 'rusher',
    name: 'BREACHER',
    weaponId: 'mp7',
    weaponLabel: 'K7',
    maxHealth: 100,
    speed: 6.0,
    damage: 9,
    fireRate: 9.2,
    burstCount: 6,
    burstCooldown: 0.78,
    accuracy: 0.68,
    range: 30,
    scoreValue: 100,
    scale: 0.96,
    idealMin: 4.5,
    idealMax: 13.5,
    holdPatience: 1.5,
    flankBias: 0.55,
    slideBias: 0.85,
  },
  flanker: {
    id: 'flanker',
    name: 'FLANKER',
    weaponId: 'mp7',
    weaponLabel: 'K7',
    maxHealth: 100,
    speed: 5.5,
    damage: 10,
    fireRate: 8.5,
    burstCount: 5,
    burstCooldown: 0.92,
    accuracy: 0.72,
    range: 34,
    scoreValue: 100,
    scale: 0.97,
    idealMin: 6.0,
    idealMax: 17.5,
    holdPatience: 2.4,
    flankBias: 0.9,
    slideBias: 0.72,
  },
  anchor: {
    id: 'anchor',
    name: 'ANCHOR',
    weaponId: 'm4a1',
    weaponLabel: 'MK4',
    maxHealth: 105,
    speed: 4.4,
    damage: 12,
    fireRate: 6.2,
    burstCount: 4,
    burstCooldown: 1.15,
    accuracy: 0.78,
    range: 46,
    scoreValue: 100,
    scale: 1.0,
    idealMin: 10.5,
    idealMax: 26.0,
    holdPatience: 6.2,
    flankBias: 0.18,
    slideBias: 0.25,
  },
  support: {
    id: 'support',
    name: 'SUPPORT',
    weaponId: 'm4a1',
    weaponLabel: 'MK4',
    maxHealth: 100,
    speed: 4.8,
    damage: 11,
    fireRate: 6.4,
    burstCount: 4,
    burstCooldown: 1.1,
    accuracy: 0.76,
    range: 42,
    scoreValue: 100,
    scale: 1.0,
    idealMin: 8.5,
    idealMax: 22.0,
    holdPatience: 3.6,
    flankBias: 0.35,
    slideBias: 0.38,
  },
  sniper: {
    id: 'sniper',
    name: 'MARKSMAN',
    weaponId: 'm24',
    weaponLabel: 'SR-24',
    maxHealth: 95,
    speed: 4.1,
    damage: 36,
    fireRate: 1.0,
    burstCount: 1,
    burstCooldown: 1.95,
    accuracy: 0.90,
    range: 74,
    scoreValue: 100,
    scale: 0.98,
    idealMin: 20.0,
    idealMax: 52.0,
    holdPatience: 7.5,
    flankBias: 0.15,
    slideBias: 0.15,
  },
};

function getWeaponLabelForType(typeId) {
  if (typeId === 'rusher' || typeId === 'flanker') return 'K7';
  if (typeId === 'marksman' || typeId === 'sniper') return 'SR-24';
  if (typeId === 'heavy' || typeId === 'boss') return 'LMG';
  return 'MK4';
}

const _tmpVecA = new THREE.Vector3();
const _tmpVecB = new THREE.Vector3();
const _tmpVecC = new THREE.Vector3();
const _tmpVecD = new THREE.Vector3();
const _tmpVecE = new THREE.Vector3();
const _tmpVecF = new THREE.Vector3();
const _tmpHitOrigin = new THREE.Vector3();
const _laserRaycaster = new THREE.Raycaster();
const _tmpBotEye = new THREE.Vector3();
const _tmpTargetEye = new THREE.Vector3();

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function dampAngle(current, target, lambda, dt) {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const step = 1 - Math.exp(-lambda * dt);
  return current + diff * step;
}

function isFiniteVec3(v) {
  return !!v && Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z);
}

function distXZ(ax, az, bx, bz) {
  return Math.hypot(bx - ax, bz - az);
}

function buildWaveComposition(waveNumber) {
  const wave = Math.max(1, Math.floor(waveNumber || 1));
  if (wave === 1) {
    return ['rifleman', 'rifleman', 'rifleman', 'rusher', 'rifleman', 'rifleman'];
  }
  if (wave === 2) {
    return [
      'rifleman',
      'rusher',
      'rifleman',
      'marksman',
      'rifleman',
      'rusher',
      'rifleman',
      'marksman',
      'rifleman',
    ];
  }

  const total = Math.min(28, 6 + (wave - 1) * 3);
  const heavies = Math.min(Math.floor(total * 0.2), 1 + Math.floor((wave - 3) * 0.7));
  const marksmen = Math.min(Math.floor(total * 0.22), 2 + Math.floor((wave - 2) * 0.45));
  const rushers = Math.min(Math.floor(total * 0.28), 2 + Math.floor((wave - 1) * 0.5));
  const riflemen = Math.max(2, total - heavies - marksmen - rushers);

  const pool = [];
  for (let i = 0; i < riflemen; i++) pool.push('rifleman');
  for (let i = 0; i < rushers; i++) pool.push('rusher');
  for (let i = 0; i < marksmen; i++) pool.push('marksman');
  for (let i = 0; i < heavies; i++) pool.push('heavy');

  // Interleave so threats arrive organically across the wave rather than all at once.
  const result = [];
  const buckets = {
    rifleman: pool.filter((t) => t === 'rifleman'),
    rusher: pool.filter((t) => t === 'rusher'),
    marksman: pool.filter((t) => t === 'marksman'),
    heavy: pool.filter((t) => t === 'heavy'),
  };

  while (result.length < pool.length) {
    if (buckets.rifleman.length > 0) result.push(buckets.rifleman.pop());
    if (buckets.rusher.length > 0) result.push(buckets.rusher.pop());
    if (buckets.rifleman.length > 0) result.push(buckets.rifleman.pop());
    if (buckets.marksman.length > 0) result.push(buckets.marksman.pop());
    if (buckets.heavy.length > 0 && result.length >= 2) result.push(buckets.heavy.pop());
    if (
      buckets.rifleman.length === 0 &&
      buckets.rusher.length === 0 &&
      buckets.marksman.length === 0 &&
      buckets.heavy.length > 0
    ) {
      result.push(buckets.heavy.pop());
    }
  }

  // Boss wave every 5th wave: spawn a Warlord Juggernaut commander!
  if (wave % 5 === 0) {
    result.push('boss');
  }

  return result;
}

function getMagSizeForType(typeId) {
  switch (typeId) {
    case 'rusher':
      return 25;
    case 'heavy':
      return 48;
    case 'marksman':
      return 5;
    default:
      return 24;
  }
}

function getReloadTimeForType(typeId) {
  switch (typeId) {
    case 'rusher':
      return 1.75;
    case 'heavy':
      return 2.9;
    case 'marksman':
      return 2.35;
    default:
      return 2.05;
  }
}

function getWeaponSoundId(typeId) {
  if (typeId === 'rusher' || typeId === 'marksman' || typeId === 'heavy' || typeId === 'rifleman') {
    return typeId;
  }
  return 'rifleman';
}

function getIdealRange(typeDef) {
  if (Number.isFinite(typeDef.idealMin) && Number.isFinite(typeDef.idealMax)) {
    return { min: typeDef.idealMin, max: typeDef.idealMax };
  }
  switch (typeDef.id) {
    case 'rusher':
    case 'flanker':
      return { min: 4.5, max: 14.5 };
    case 'heavy':
    case 'boss':
      return { min: 10.0, max: 25.0 };
    case 'marksman':
    case 'sniper':
      return { min: 20.0, max: Math.max(40, typeDef.range * 0.85) };
    default:
      return { min: 9.0, max: 23.0 };
  }
}

export class EnemyManager {
  constructor(scene, mapData, textureLib, soundEngine, vfxManager) {
    this.scene = scene;
    this.mapData = mapData || {
      colliders: [],
      ramps: [],
      raycastMeshes: [],
      coverNodes: [],
      navNodes: [],
      spawnPoints: [],
      bounds: { minX: -39, maxX: 39, minZ: -39, maxZ: 39 },
    };
    this.textureLib = textureLib || { materials: {} };
    this.soundEngine = soundEngine || null;
    this.vfxManager = vfxManager || null;

    this.enemies = [];
    this.enemiesById = new Map();
    this.nextEnemyId = 1;
    this._hitMeshesCache = [];
    this._hitMeshesDirty = true;

    // Mode & TDM hooks
    this.mode = 'survival'; // 'survival' | 'tdm'
    this.dda = null;
    this.onKillEvent = null;
    this.onBotFragWarn = null;
    this.playerAlive = true;
    this.playerTeam = 'alpha';
    this.botGrenades = [];
    this._grenadeGeom = new THREE.SphereGeometry(0.11, 8, 6);
    this._grenadeMatEnemy = new THREE.MeshBasicMaterial({ color: 0xff3b30, toneMapped: false });
    this._grenadeMatAlly = new THREE.MeshBasicMaterial({ color: 0x38bdf8, toneMapped: false });
    this._grenadeGlowGeom = new THREE.SphereGeometry(0.24, 8, 6);
    this._grenadeGlowMatEnemy = new THREE.MeshBasicMaterial({
      color: 0xff5a36,
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    this._grenadeGlowMatAlly = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });

    this.waveNumber = 0;
    this.totalWaveEnemies = 0;
    this.spawnQueue = [];
    this.spawnTimer = 0;
    this.spawnCursor = 0;
    this.elapsedSec = 0;

    this.prevPlayerFeet = null;
    this.playerMoveSpeed = 0;
    this.playerAirborne = false;
    this.lastPlayerPos = new THREE.Vector3(0, 0, 0);
    this.lastPlayerEyePos = new THREE.Vector3(0, 1.6, 0);

    // Build shared geometry/material pools for fast instantiation and crisp rendering.
    this.sharedGeoms = this._createSharedGeometries();
    this.sharedMats = this._createSharedMaterials();
    this.classMats = this._createClassMaterials();
    this.teamMats = this._createTeamMaterials();
    this.muzzleFlashMat = new THREE.MeshBasicMaterial({
      color: 0xffe4a0,
      transparent: true,
      opacity: 1.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    this.laserMat = new THREE.MeshBasicMaterial({
      color: 0xff2b20,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    this.glintMat = new THREE.MeshBasicMaterial({
      color: 0xff7052,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
  }

  _createSharedGeometries() {
    return {
      // Torso & armor
      pelvis: new THREE.BoxGeometry(0.32, 0.16, 0.22),
      beltBuckle: new THREE.BoxGeometry(0.08, 0.06, 0.04),
      chest: new THREE.BoxGeometry(0.38, 0.44, 0.23),
      plateFront: new THREE.BoxGeometry(0.30, 0.34, 0.06),
      plateBack: new THREE.BoxGeometry(0.28, 0.34, 0.06),
      pack: new THREE.BoxGeometry(0.25, 0.30, 0.12),
      pouch: new THREE.BoxGeometry(0.075, 0.11, 0.055),
      heavyCollar: new THREE.CylinderGeometry(0.18, 0.21, 0.10, 8),
      shoulderPad: new THREE.BoxGeometry(0.15, 0.11, 0.19),
      heavyShoulderPad: new THREE.BoxGeometry(0.21, 0.17, 0.25),
      neck: new THREE.CylinderGeometry(0.072, 0.082, 0.11, 8),

      // Head & tactical helmet
      head: new THREE.SphereGeometry(0.145, 12, 10),
      jawMask: new THREE.BoxGeometry(0.19, 0.10, 0.12),
      earCup: new THREE.BoxGeometry(0.055, 0.10, 0.09),
      helmetShell: new THREE.SphereGeometry(0.175, 12, 9, 0, Math.PI * 2, 0, Math.PI * 0.58),
      helmetRim: new THREE.CylinderGeometry(0.178, 0.184, 0.035, 12, 1, true),
      nvgMount: new THREE.BoxGeometry(0.065, 0.06, 0.04),
      chinstrap: new THREE.BoxGeometry(0.25, 0.024, 0.024),
      visor: new THREE.BoxGeometry(0.22, 0.068, 0.08),
      visorGlowStrip: new THREE.BoxGeometry(0.19, 0.028, 0.02),

      // Limbs
      upperArm: new THREE.CylinderGeometry(0.064, 0.056, 0.28, 8),
      forearm: new THREE.CylinderGeometry(0.054, 0.046, 0.26, 8),
      elbowPad: new THREE.BoxGeometry(0.085, 0.085, 0.085),
      glove: new THREE.BoxGeometry(0.07, 0.08, 0.09),
      thigh: new THREE.CylinderGeometry(0.088, 0.074, 0.42, 8),
      thighPouch: new THREE.BoxGeometry(0.055, 0.14, 0.11),
      kneePad: new THREE.BoxGeometry(0.095, 0.10, 0.075),
      shin: new THREE.CylinderGeometry(0.072, 0.060, 0.39, 8),
      bootUpper: new THREE.BoxGeometry(0.115, 0.095, 0.19),
      bootSole: new THREE.BoxGeometry(0.125, 0.032, 0.25),

      // Weapon components
      receiver: new THREE.BoxGeometry(0.065, 0.10, 0.34),
      handguard: new THREE.BoxGeometry(0.058, 0.072, 0.28),
      stock: new THREE.BoxGeometry(0.052, 0.11, 0.22),
      pistolGrip: new THREE.BoxGeometry(0.042, 0.12, 0.06),
      rifleMag: new THREE.BoxGeometry(0.042, 0.16, 0.075),
      heavyBoxMag: new THREE.BoxGeometry(0.12, 0.16, 0.13),
      barrelShort: new THREE.CylinderGeometry(0.015, 0.017, 0.22, 6),
      barrelMid: new THREE.CylinderGeometry(0.016, 0.019, 0.36, 6),
      barrelLong: new THREE.CylinderGeometry(0.016, 0.021, 0.56, 7),
      opticBase: new THREE.BoxGeometry(0.045, 0.048, 0.10),
      scopeTube: new THREE.CylinderGeometry(0.028, 0.028, 0.26, 8),
      bipodLeg: new THREE.CylinderGeometry(0.008, 0.008, 0.22, 5),
      muzzleFlashPlane: new THREE.PlaneGeometry(0.38, 0.38),
      muzzleFlashCore: new THREE.PlaneGeometry(0.22, 0.62),
      laserBeam: (() => {
        const geo = new THREE.CylinderGeometry(0.0055, 0.0055, 1.0, 5);
        geo.rotateX(Math.PI / 2);
        geo.translate(0, 0, 0.5);
        return geo;
      })(),
      glintPlane: new THREE.PlaneGeometry(0.24, 0.24),

      // Floating world-space health bar
      hpBg: new THREE.PlaneGeometry(0.68, 0.095),
      hpFill: new THREE.PlaneGeometry(0.62, 0.058),
    };
  }

  _createSharedMaterials() {
    const lib = this.textureLib.materials || {};
    return {
      skinDark: new THREE.MeshStandardMaterial({ color: 0x453b33, roughness: 0.88, metalness: 0.05 }),
      gearDark:
        lib.polymer ||
        new THREE.MeshStandardMaterial({ color: 0x252a32, roughness: 0.72, metalness: 0.16 }),
      gunmetal:
        lib.gunmetal ||
        new THREE.MeshStandardMaterial({ color: 0x464e5a, roughness: 0.34, metalness: 0.78 }),
      weaponTan:
        lib.weaponTan ||
        new THREE.MeshStandardMaterial({ color: 0x8f7c5e, roughness: 0.62, metalness: 0.2 }),
      metalDark:
        lib.metalDark ||
        new THREE.MeshStandardMaterial({ color: 0x38404c, roughness: 0.46, metalness: 0.62 }),
      visorDark: new THREE.MeshStandardMaterial({
        color: 0x1e2c3d,
        emissive: 0x1b2c40,
        emissiveIntensity: 0.35,
        roughness: 0.14,
        metalness: 0.85,
      }),
      visorRed: new THREE.MeshStandardMaterial({
        color: 0xff453a,
        emissive: 0xff2b1f,
        emissiveIntensity: 2.15,
        roughness: 0.18,
        metalness: 0.35,
      }),
      visorAmber: new THREE.MeshStandardMaterial({
        color: 0xffad2e,
        emissive: 0xff8400,
        emissiveIntensity: 2.0,
        roughness: 0.18,
        metalness: 0.35,
      }),
      visorHeavy: new THREE.MeshStandardMaterial({
        color: 0xffc845,
        emissive: 0xea8500,
        emissiveIntensity: 1.45,
        roughness: 0.2,
        metalness: 0.6,
      }),
      visorBlue: new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 2.0,
        roughness: 0.16,
        metalness: 0.35,
      }),
      boot: new THREE.MeshStandardMaterial({ color: 0x22201d, roughness: 0.84, metalness: 0.08 }),
    };
  }

  _createTeamMaterials() {
    return {
      alpha: {
        uniform: new THREE.MeshStandardMaterial({ color: 0x334e68, roughness: 0.78, metalness: 0.14 }),
        armor: new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.56, metalness: 0.32 }),
        helmet: new THREE.MeshStandardMaterial({ color: 0x244c75, roughness: 0.44, metalness: 0.36 }),
      },
      bravo: {
        uniform: new THREE.MeshStandardMaterial({ color: 0x5c473e, roughness: 0.82, metalness: 0.10 }),
        armor: new THREE.MeshStandardMaterial({ color: 0x452222, roughness: 0.60, metalness: 0.28 }),
        helmet: new THREE.MeshStandardMaterial({ color: 0x6b2c26, roughness: 0.48, metalness: 0.30 }),
      },
    };
  }

  _createClassMaterials() {
    const out = {};
    for (const [id, def] of Object.entries(ENEMY_TYPES)) {
      const uniformColor = new THREE.Color(def.primaryColor).offsetHSL(0, 0.02, 0.05);
      const armorColor = new THREE.Color(def.accentColor).offsetHSL(0, 0.02, 0.03);
      out[id] = {
        uniform: new THREE.MeshStandardMaterial({
          color: uniformColor,
          roughness: 0.82,
          metalness: 0.08,
        }),
        armor: new THREE.MeshStandardMaterial({
          color: armorColor,
          roughness: 0.64,
          metalness: id === 'heavy' ? 0.42 : 0.22,
        }),
        helmet: new THREE.MeshStandardMaterial({
          color: armorColor.clone().multiplyScalar(0.95),
          roughness: 0.5,
          metalness: 0.3,
        }),
      };
    }
    return out;
  }

  _buildSoldierModel(typeDef, enemyId, team = 'bravo', useTeamMats = false) {
    const g = this.sharedGeoms;
    const m = this.sharedMats;
    const cm = useTeamMats
      ? (this.teamMats[team] || this.teamMats.bravo)
      : (this.classMats[typeDef.id] || this.classMats.rifleman);
    const isHeavy = typeDef.id === 'heavy' || typeDef.id === 'boss';
    const isRusher = typeDef.id === 'rusher' || typeDef.id === 'flanker';
    const isMarksman = typeDef.id === 'marksman' || typeDef.id === 'sniper';

    const hitMeshes = [];
    const registerHitMesh = (mesh, hitbox) => {
      mesh.userData = {
        enemyId,
        hitbox,
        origHitbox: hitbox,
        surface: SURFACE_TYPES.FLESH,
      };
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      hitMeshes.push(mesh);
      return mesh;
    };

    const root = new THREE.Group();
    root.name = `enemy_${typeDef.id}_${enemyId}`;
    root.scale.setScalar(typeDef.scale || 1.0);

    const bodyPivot = new THREE.Group();
    root.add(bodyPivot);

    // Legs (children of bodyPivot, facing +Z)
    const buildLeg = (sideSign) => {
      const hipPivot = new THREE.Group();
      hipPivot.position.set(sideSign * (isHeavy ? 0.135 : 0.115), 0.86, 0);

      const thigh = registerHitMesh(new THREE.Mesh(g.thigh, cm.uniform), 'limb');
      thigh.position.set(0, -0.20, 0);
      hipPivot.add(thigh);

      const thighPouch = new THREE.Mesh(g.thighPouch, m.gearDark);
      thighPouch.position.set(sideSign * 0.088, -0.22, 0.01);
      thighPouch.castShadow = true;
      hipPivot.add(thighPouch);

      const kneePivot = new THREE.Group();
      kneePivot.position.set(0, -0.41, 0);
      hipPivot.add(kneePivot);

      const kneePad = new THREE.Mesh(g.kneePad, m.gearDark);
      kneePad.position.set(0, 0.0, 0.062);
      kneePad.castShadow = true;
      kneePivot.add(kneePad);

      const shin = registerHitMesh(new THREE.Mesh(g.shin, cm.uniform), 'limb');
      shin.position.set(0, -0.20, 0);
      kneePivot.add(shin);

      const bootUpper = registerHitMesh(new THREE.Mesh(g.bootUpper, m.boot), 'limb');
      bootUpper.position.set(0, -0.39, 0.02);
      kneePivot.add(bootUpper);

      const bootSole = new THREE.Mesh(g.bootSole, m.boot);
      bootSole.position.set(0, -0.435, 0.048);
      bootSole.castShadow = true;
      kneePivot.add(bootSole);

      bodyPivot.add(hipPivot);
      return { hipPivot, kneePivot };
    };

    const leftLeg = buildLeg(1);
    const rightLeg = buildLeg(-1);

    // Torso pivot sits on hips for realistic crouch lean, twist, and hit flinch.
    const torsoPivot = new THREE.Group();
    torsoPivot.position.set(0, 0.88, 0);
    bodyPivot.add(torsoPivot);

    const pelvis = registerHitMesh(new THREE.Mesh(g.pelvis, cm.armor), 'torso');
    pelvis.position.set(0, 0.02, 0);
    torsoPivot.add(pelvis);

    const buckle = new THREE.Mesh(g.beltBuckle, m.gunmetal);
    buckle.position.set(0, 0.02, 0.115);
    torsoPivot.add(buckle);

    const chestScaleX = isHeavy ? 1.2 : 1.0;
    const chestScaleZ = isHeavy ? 1.22 : 1.0;
    const chest = registerHitMesh(new THREE.Mesh(g.chest, cm.uniform), 'torso');
    chest.position.set(0, 0.30, 0);
    chest.scale.set(chestScaleX, isHeavy ? 1.05 : 1.0, chestScaleZ);
    torsoPivot.add(chest);

    const plateFront = registerHitMesh(new THREE.Mesh(g.plateFront, cm.armor), 'torso');
    plateFront.position.set(0, 0.31, isHeavy ? 0.135 : 0.112);
    plateFront.scale.set(isHeavy ? 1.18 : 1.0, isHeavy ? 1.08 : 1.0, 1.0);
    torsoPivot.add(plateFront);

    const plateBack = registerHitMesh(new THREE.Mesh(g.plateBack, cm.armor), 'torso');
    plateBack.position.set(0, 0.31, isHeavy ? -0.135 : -0.112);
    plateBack.scale.set(isHeavy ? 1.18 : 1.0, isHeavy ? 1.08 : 1.0, 1.0);
    torsoPivot.add(plateBack);

    const pack = new THREE.Mesh(g.pack, m.gearDark);
    pack.position.set(0, 0.31, isHeavy ? -0.20 : -0.165);
    pack.scale.set(isHeavy ? 1.25 : 0.92, isHeavy ? 1.15 : 0.95, isHeavy ? 1.28 : 0.9);
    pack.castShadow = true;
    torsoPivot.add(pack);

    // Front tactical mag pouches on plate carrier
    for (let i = -1; i <= 1; i++) {
      const pouch = new THREE.Mesh(g.pouch, m.gearDark);
      pouch.position.set(i * 0.088, 0.21, isHeavy ? 0.18 : 0.15);
      pouch.castShadow = true;
      torsoPivot.add(pouch);
    }

    if (isHeavy) {
      const collar = registerHitMesh(new THREE.Mesh(g.heavyCollar, cm.armor), 'torso');
      collar.position.set(0, 0.56, 0.0);
      torsoPivot.add(collar);
    }

    // Shoulder pads
    const padGeom = isHeavy ? g.heavyShoulderPad : g.shoulderPad;
    const padOffsetX = isHeavy ? 0.295 : 0.24;
    const leftPad = registerHitMesh(new THREE.Mesh(padGeom, cm.armor), 'torso');
    leftPad.position.set(padOffsetX, 0.48, 0);
    torsoPivot.add(leftPad);

    const rightPad = registerHitMesh(new THREE.Mesh(padGeom, cm.armor), 'torso');
    rightPad.position.set(-padOffsetX, 0.48, 0);
    torsoPivot.add(rightPad);

    const neck = new THREE.Mesh(g.neck, m.skinDark);
    neck.position.set(0, 0.55, 0.01);
    torsoPivot.add(neck);

    // Head & tactical combat helmet
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.68, 0.015);
    torsoPivot.add(headPivot);

    const headMesh = registerHitMesh(new THREE.Mesh(g.head, m.skinDark), 'head');
    headMesh.scale.set(0.95, 1.06, 1.0);
    headPivot.add(headMesh);

    const jawMask = registerHitMesh(new THREE.Mesh(g.jawMask, m.gearDark), 'head');
    jawMask.position.set(0, -0.068, 0.075);
    headPivot.add(jawMask);

    // Tactical comms ear cups
    const earL = registerHitMesh(new THREE.Mesh(g.earCup, m.gearDark), 'head');
    earL.position.set(0.145, -0.01, -0.01);
    headPivot.add(earL);
    const earR = registerHitMesh(new THREE.Mesh(g.earCup, m.gearDark), 'head');
    earR.position.set(-0.145, -0.01, -0.01);
    headPivot.add(earR);

    // Helmet shell + rim + NVG mount + chinstrap
    const helmet = registerHitMesh(new THREE.Mesh(g.helmetShell, cm.helmet), 'head');
    helmet.position.set(0, 0.032, -0.008);
    helmet.scale.set(1.04, 1.02, 1.08);
    headPivot.add(helmet);

    const helmetRim = new THREE.Mesh(g.helmetRim, m.gearDark);
    helmetRim.position.set(0, 0.042, -0.008);
    helmetRim.scale.set(1.04, 1.0, 1.08);
    headPivot.add(helmetRim);

    const nvgMount = new THREE.Mesh(g.nvgMount, m.gunmetal);
    nvgMount.position.set(0, 0.11, 0.175);
    headPivot.add(nvgMount);

    const chinstrap = new THREE.Mesh(g.chinstrap, m.gearDark);
    chinstrap.position.set(0, -0.105, 0.02);
    headPivot.add(chinstrap);

    // Visor / goggles with class-specific glow strip for instant silhouette readability
    const visorFrame = registerHitMesh(new THREE.Mesh(g.visor, m.visorDark), 'head');
    visorFrame.position.set(0, 0.028, 0.125);
    headPivot.add(visorFrame);

    if (useTeamMats) {
      const stripMat = team === 'alpha' ? m.visorBlue : (isMarksman ? m.visorAmber : m.visorRed);
      const strip = new THREE.Mesh(g.visorGlowStrip, stripMat);
      strip.position.set(0, 0.028, 0.16);
      headPivot.add(strip);
    } else if (isRusher || isMarksman || isHeavy) {
      const stripMat = isRusher ? m.visorRed : isMarksman ? m.visorAmber : m.visorHeavy;
      const strip = new THREE.Mesh(g.visorGlowStrip, stripMat);
      strip.position.set(0, 0.028, 0.16);
      strip.scale.set(isHeavy ? 0.85 : 1.0, isHeavy ? 0.65 : 1.0, 1.0);
      headPivot.add(strip);
    }

    // Gun rig mounted on torso right shoulder pocket so aiming pitch aligns cleanly
    const gunPivot = new THREE.Group();
    gunPivot.position.set(-0.20, 0.36, 0.16);
    torsoPivot.add(gunPivot);

    const gunMat = isMarksman ? m.weaponTan : m.gunmetal;
    const stock = new THREE.Mesh(g.stock, isMarksman ? m.weaponTan : m.gearDark);
    stock.position.set(0, -0.01, -0.14);
    stock.castShadow = true;
    gunPivot.add(stock);

    const receiver = new THREE.Mesh(g.receiver, gunMat);
    receiver.position.set(0, 0.01, 0.09);
    receiver.scale.set(isHeavy ? 1.3 : 1.0, isHeavy ? 1.2 : 1.0, isRusher ? 0.8 : 1.0);
    receiver.castShadow = true;
    gunPivot.add(receiver);

    const grip = new THREE.Mesh(g.pistolGrip, m.gearDark);
    grip.position.set(0, -0.08, 0.02);
    grip.rotation.x = 0.25;
    gunPivot.add(grip);

    const handguard = new THREE.Mesh(g.handguard, isMarksman ? m.weaponTan : m.metalDark);
    handguard.position.set(0, 0.012, isRusher ? 0.29 : isMarksman ? 0.38 : 0.35);
    handguard.scale.set(isHeavy ? 1.3 : 1.0, isHeavy ? 1.25 : 1.0, isRusher ? 0.62 : isMarksman ? 1.22 : 0.95);
    handguard.castShadow = true;
    gunPivot.add(handguard);

    const mag = new THREE.Mesh(
      isHeavy ? g.heavyBoxMag : g.rifleMag,
      isHeavy ? cm.armor : m.gearDark
    );
    mag.position.set(0, isHeavy ? -0.11 : -0.10, isRusher ? 0.15 : 0.18);
    mag.rotation.x = isHeavy ? 0 : 0.18;
    mag.scale.set(1.0, isMarksman ? 0.6 : 1.0, 1.0);
    mag.castShadow = true;
    gunPivot.add(mag);

    const barrelGeom = isRusher ? g.barrelShort : isMarksman ? g.barrelLong : g.barrelMid;
    const barrelLen = isRusher ? 0.22 : isMarksman ? 0.56 : 0.36;
    const barrelZ = (isRusher ? 0.36 : isMarksman ? 0.52 : 0.48) + barrelLen * 0.5;
    const barrel = new THREE.Mesh(barrelGeom, m.metalDark);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, barrelZ - 0.14);
    barrel.castShadow = true;
    gunPivot.add(barrel);

    // Class-distinct optic / scope
    if (isMarksman) {
      const scope = new THREE.Mesh(g.scopeTube, m.metalDark);
      scope.rotation.x = Math.PI / 2;
      scope.position.set(0, 0.088, 0.18);
      scope.castShadow = true;
      gunPivot.add(scope);

      const bipodL = new THREE.Mesh(g.bipodLeg, m.metalDark);
      bipodL.position.set(0.045, -0.05, 0.52);
      bipodL.rotation.set(1.25, 0, -0.25);
      gunPivot.add(bipodL);
      const bipodR = new THREE.Mesh(g.bipodLeg, m.metalDark);
      bipodR.position.set(-0.045, -0.05, 0.52);
      bipodR.rotation.set(1.25, 0, 0.25);
      gunPivot.add(bipodR);
    } else {
      const optic = new THREE.Mesh(g.opticBase, m.gearDark);
      optic.position.set(0, 0.075, isHeavy ? 0.10 : 0.13);
      optic.scale.set(isHeavy ? 1.15 : 0.9, 0.9, isHeavy ? 1.45 : 0.9);
      gunPivot.add(optic);
    }

    const muzzleTipZ = isRusher ? 0.56 : isMarksman ? 0.96 : 0.72;
    const muzzleAnchor = new THREE.Object3D();
    muzzleAnchor.position.set(0, 0.02, muzzleTipZ);
    gunPivot.add(muzzleAnchor);

    // Additive crossed-plane muzzle flash
    const muzzleFlashGroup = new THREE.Group();
    muzzleFlashGroup.position.set(0, 0, 0.08);
    muzzleFlashGroup.visible = false;
    const flashMat = this.muzzleFlashMat.clone();
    const fp1 = new THREE.Mesh(g.muzzleFlashPlane, flashMat);
    const fp2 = new THREE.Mesh(g.muzzleFlashCore, flashMat);
    fp2.rotation.y = Math.PI / 2;
    fp2.rotation.z = Math.PI / 2;
    fp2.position.z = 0.09;
    const fp3 = new THREE.Mesh(g.muzzleFlashPlane, flashMat);
    fp3.rotation.y = Math.PI / 4;
    muzzleFlashGroup.add(fp1, fp2, fp3);
    muzzleAnchor.add(muzzleFlashGroup);

    // Sniper telegraph laser (world-space, attached to scene) + muzzle glint (marksman only)
    let laserMesh = null;
    let glintMesh = null;
    if (isMarksman) {
      laserMesh = new THREE.Mesh(g.laserBeam, this.laserMat.clone());
      laserMesh.visible = false;
      laserMesh.frustumCulled = false;
      this.scene.add(laserMesh);

      glintMesh = new THREE.Mesh(g.glintPlane, this.glintMat.clone());
      glintMesh.position.set(0, 0.088, 0.34);
      glintMesh.visible = false;
      gunPivot.add(glintMesh);
    }

    // Articulated Arms (posed gripping rifle stock/pistol grip & forward handguard)
    const buildArm = (sideSign) => {
      const armPivot = new THREE.Group();
      armPivot.position.set(sideSign * (isHeavy ? 0.29 : 0.24), 0.43, 0.02);

      const upper = registerHitMesh(new THREE.Mesh(g.upperArm, cm.uniform), 'limb');
      upper.position.set(0, -0.12, 0.0);
      armPivot.add(upper);

      const elbowPivot = new THREE.Group();
      elbowPivot.position.set(0, -0.25, 0.0);
      armPivot.add(elbowPivot);

      const elbowPad = new THREE.Mesh(g.elbowPad, m.gearDark);
      elbowPad.position.set(0, 0, -0.02);
      elbowPivot.add(elbowPad);

      const forearm = registerHitMesh(new THREE.Mesh(g.forearm, cm.uniform), 'limb');
      forearm.position.set(0, -0.12, 0.02);
      elbowPivot.add(forearm);

      const glove = registerHitMesh(new THREE.Mesh(g.glove, m.gearDark), 'limb');
      glove.position.set(0, -0.26, 0.04);
      elbowPivot.add(glove);

      torsoPivot.add(armPivot);
      return { armPivot, elbowPivot };
    };

    const rightArm = buildArm(-1);
    const leftArm = buildArm(1);

    // Base weapon-holding arm pose
    rightArm.armPivot.rotation.set(-0.95, 0.08, -0.12);
    rightArm.elbowPivot.rotation.set(-0.62, 0, 0.14);
    leftArm.armPivot.rotation.set(-1.12, -0.58, 0.18);
    leftArm.elbowPivot.rotation.set(-0.48, 0, -0.18);

    // World-space floating health bar (hidden until damaged, shown for 2.5s)
    const hpGroup = new THREE.Group();
    hpGroup.position.set(0, 2.16, 0);
    hpGroup.visible = false;

    const hpBgMat = new THREE.MeshBasicMaterial({
      color: 0x0b0f14,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const hpBg = new THREE.Mesh(g.hpBg, hpBgMat);
    hpGroup.add(hpBg);

    const hpFillMat = new THREE.MeshBasicMaterial({
      color: 0x4ade80,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const hpFill = new THREE.Mesh(g.hpFill, hpFillMat);
    hpFill.position.set(0, 0, 0.005);
    hpGroup.add(hpFill);
    root.add(hpGroup);

    return {
      root,
      bodyPivot,
      torsoPivot,
      headPivot,
      gunPivot,
      muzzleAnchor,
      muzzleFlashGroup,
      flashMat,
      laserMesh,
      glintMesh,
      leftLeg,
      rightLeg,
      leftArm,
      rightArm,
      hpGroup,
      hpBgMat,
      hpFill,
      hpFillMat,
      hitMeshes,
    };
  }

  reset() {
    for (const enemy of this.enemies) {
      this._removeEnemyFromScene(enemy);
    }
    this.clearBotGrenades();
    this.enemies = [];
    this.enemiesById.clear();
    this._hitMeshesCache = [];
    this._hitMeshesDirty = true;
    this.mode = 'survival';
    this.onKillEvent = null;
    this.onBotFragWarn = null;
    this.waveNumber = 0;
    this.totalWaveEnemies = 0;
    this.spawnQueue = [];
    this.spawnTimer = 0;
    this.spawnCursor = 0;
    this.prevPlayerFeet = null;
    this.playerMoveSpeed = 0;
    this.playerAirborne = false;
    this.playerAlive = true;
  }

  setDDA(dda) {
    this.dda = dda || null;
  }

  clearBotGrenades() {
    for (const g of this.botGrenades) {
      if (g.mesh && g.mesh.parent) g.mesh.parent.remove(g.mesh);
    }
    this.botGrenades = [];
  }

  startWave(waveNumber) {
    this.mode = 'survival';
    this.waveNumber = Math.max(1, Math.floor(waveNumber || 1));
    const composition = buildWaveComposition(this.waveNumber);
    this.spawnQueue = composition;
    this.totalWaveEnemies = composition.length;
    this.spawnTimer = 0.15;

    // Immediately bring in the initial squad (staggered slightly so they populate cleanly).
    const initialCount = Math.min(4, this.spawnQueue.length, MAX_ACTIVE_ENEMIES - this.getAliveCount());
    for (let i = 0; i < initialCount; i++) {
      // First-blood onboarding: Wave 1 puts 2 enemies forward in clear sightline for <5s first kill
      const overrideSpawn =
        this.waveNumber === 1 && i < 2
          ? { x: i === 0 ? -4.5 : 5.5, y: 0, z: i === 0 ? 1.5 : -2.5, lane: 'center' }
          : null;
      this._spawnNextFromQueue(this.lastPlayerPos, this.lastPlayerEyePos, overrideSpawn);
    }
    this.spawnTimer = 0.9;
  }

  startTDM({ roster = [], dda = null, onKillEvent = null, onBotFragWarn = null } = {}) {
    this.reset();
    this.mode = 'tdm';
    this.dda = dda;
    this.onKillEvent = onKillEvent;
    this.onBotFragWarn = onBotFragWarn;
    this.waveNumber = 1;

    roster.forEach((identity, idx) => {
      const team = identity.team === 'alpha' ? 'alpha' : 'bravo';
      const arch = ARCHETYPE_DEFS[identity.archetype] || ARCHETYPE_DEFS.support;
      this._spawnTDMBot(identity, arch, team, idx);
    });
    this._hitMeshesDirty = true;
  }

  getTeamSpawnPoint(team = 'alpha', excludePlayerPos = null) {
    const candidates =
      team === 'alpha'
        ? [...ALPHA_SPAWN_POINTS]
        : (this.mapData.spawnPoints && this.mapData.spawnPoints.length > 0
            ? [...this.mapData.spawnPoints]
            : [{ x: 0, y: 0, z: -26, lane: 'north' }]);

    const rayMeshes = this.mapData.raycastMeshes || [];
    const scored = [];
    for (let i = 0; i < candidates.length; i++) {
      const sp = candidates[i];
      let minEnemyDist = 999;
      let losPenalty = 0;
      let matePenalty = 0;

      // Score against opposing team bots
      for (const e of this.enemies) {
        if (!e.alive) continue;
        const d = distXZ(sp.x, sp.z, e.pos.x, e.pos.z);
        if (e.team !== team) {
          if (d < minEnemyDist) minEnemyDist = d;
          if (d < 10) losPenalty += 50;
          else if (d < 16) losPenalty += 20;
          if (rayMeshes.length > 0 && d < 42) {
            _tmpVecA.set(sp.x, (sp.y || 0) + 1.4, sp.z);
            _tmpTargetEye.set(e.pos.x, e.pos.y + 1.45, e.pos.z);
            if (hasLineOfSight(_tmpTargetEye, _tmpVecA, rayMeshes)) {
              losPenalty += 28;
            }
          }
        } else {
          if (d < 2.2) matePenalty += 38;
          else if (d < 4.5) matePenalty += 8;
        }
      }

      // Bravo also avoids spawning right next to / in front of the player
      if (team === 'bravo' && this.playerAlive && excludePlayerPos) {
        const dp = distXZ(sp.x, sp.z, excludePlayerPos.x, excludePlayerPos.z);
        if (dp < minEnemyDist) minEnemyDist = dp;
        if (dp < 12) losPenalty += 55;
        else if (dp < 18) losPenalty += 22;
        if (rayMeshes.length > 0 && dp < 45) {
          _tmpVecA.set(sp.x, (sp.y || 0) + 1.4, sp.z);
          if (hasLineOfSight(this.lastPlayerEyePos, _tmpVecA, rayMeshes)) {
            losPenalty += 32;
          }
        }
      }

      const score = Math.min(minEnemyDist, 45) * 1.4 - losPenalty - matePenalty + Math.random() * 14;
      scored.push({ sp, score });
    }

    scored.sort((a, b) => b.score - a.score);
    const pickTop = Math.min(3, scored.length);
    return scored[Math.floor(Math.random() * pickTop)].sp;
  }

  _spawnTDMBot(identity, archDef, team, idx) {
    const enemyId = this.nextEnemyId++;
    const spawn = this.getTeamSpawnPoint(team, this.lastPlayerPos);
    const model = this._buildSoldierModel(archDef, enemyId, team, true);
    const startX = Number.isFinite(spawn.x) ? spawn.x : 0;
    const startZ = Number.isFinite(spawn.z) ? spawn.z : (team === 'alpha' ? 20 : -24);
    const surf = getSurfaceHeightAt(startX, startZ, spawn.y || 0, this.mapData);
    const startY = Number.isFinite(surf?.y) ? surf.y : (spawn.y || 0);

    model.root.position.set(startX, startY, startZ);
    const yaw = team === 'alpha' ? Math.PI : 0; // alpha looks north (-Z => PI? wait +Z is forward in soldier model)
    // Soldier model faces +Z when rotation.y === 0; so north (-Z) is Math.PI, south (+Z) is 0
    model.root.rotation.y = yaw;
    this.scene.add(model.root);

    const magSize = getMagSizeForType(archDef.id === 'sniper' ? 'marksman' : archDef.id === 'flanker' ? 'rusher' : 'rifleman');
    const laneSide = idx % 2 === 0 ? 1 : -1;

    const bot = {
      id: enemyId,
      team,
      typeId: archDef.id,
      typeDef: archDef,
      archetype: archDef.id,
      gamertag: identity.gamertag || `player_${enemyId}`,
      rank: identity.rank || 10,
      pingBase: identity.pingBase || 38,
      pingJitter: identity.pingJitter || 5,
      pingPhase: identity.pingPhase || 0,
      weaponLabel: archDef.weaponLabel || getWeaponLabelForType(archDef.id),
      isBoss: false,
      alive: true,
      health: archDef.maxHealth,
      maxHealth: archDef.maxHealth,
      pos: new THREE.Vector3(startX, startY, startZ),
      vel: new THREE.Vector3(),
      yaw,
      aimPitch: 0,
      radius: ENEMY_BASE_RADIUS * (archDef.scale || 1.0),
      height: ENEMY_BASE_HEIGHT * (archDef.scale || 1.0),

      // Match stats
      kills: 0,
      deaths: 0,
      assists: 0,
      score: 0,
      damageContributors: new Map(), // key -> lastDamageSec
      lastKillStreak: 0,

      // AI state & human perception
      state: Math.random() < archDef.flankBias ? AI_STATE.FLANK : AI_STATE.ADVANCE,
      stateTimer: 0,
      laneSide,
      lanePreference: spawn.lane || 'center',
      currentTargetKey: null, // 'player' | botId
      hasLos: false,
      muzzleHasLos: false,
      losCheckTimer: Math.random() * 0.1,
      losLostTimer: 0,
      reactionTimer: 0.32 + Math.random() * 0.22,
      spottedTarget: false,
      lastSeenPos: new THREE.Vector3(startX, startY, team === 'alpha' ? -10 : 10),
      heardPos: null,
      investigateTimer: 0,
      lkpHoldTimer: 0,
      tradeTargetPos: null,
      spawnProtTimer: 1.5,

      // Human aim kinematics
      aimPoint: new THREE.Vector3(startX, startY + 1.4, team === 'alpha' ? -10 : 10),
      prevTargetPos: null,
      prevTargetVel: new THREE.Vector3(),
      trackingLagTimer: 0,
      recoilBloom: 0,
      firstShotPending: true,
      aimOffset: new THREE.Vector3(),

      // Movement, parkour & jiggle-peek
      path: [],
      pathIndex: 0,
      repathTimer: 0.15 + Math.random() * 0.35,
      targetCoverNode: null,
      coverWaitTimer: 0,
      stuckCheckPos: new THREE.Vector3(startX, startY, startZ),
      stuckTimer: 0,
      strafeDir: Math.random() < 0.5 ? -1 : 1,
      strafeTimer: 1.1 + Math.random() * 1.4,
      jiggleTimer: 0,
      slideTimer: 0,
      jumpTimer: 0,
      jumpOffsetY: 0,
      maneuverCooldown: 3.5 + Math.random() * 4.0,
      fragsLeft: 1,
      fragCooldown: 4.0 + Math.random() * 5.0,

      // Combat & weapon cycling
      magSize,
      ammo: magSize,
      reloadTime: getReloadTimeForType(archDef.id === 'sniper' ? 'marksman' : archDef.id === 'flanker' ? 'rusher' : 'rifleman'),
      reloadTimer: 0,
      burstRemaining: 0,
      fireTimer: 0.1 + Math.random() * 0.2,
      burstCooldownTimer: 0.3 + Math.random() * 0.35,
      muzzleFlashTimer: 0,
      sniperChargeTimer: 0,
      lastFiredSec: -999,
      lastHitBySec: -999,
      hpBarTimer: 0,

      // Animation
      stridePhase: Math.random() * Math.PI * 2,
      crouchAmount: 0,
      flinchAmount: 0,
      gunKick: 0,
      deathTimer: 0,
      respawnTimer: 0,
      deathFallDir: Math.random() < 0.5 ? 1 : -1,
      deathPitchDir: -1,

      model,
    };

    this.enemies.push(bot);
    this.enemiesById.set(enemyId, bot);
    this._hitMeshesDirty = true;
    return bot;
  }

  _respawnTDMBot(bot) {
    const spawn = this.getTeamSpawnPoint(bot.team, this.lastPlayerPos);
    const sx = Number.isFinite(spawn.x) ? spawn.x : 0;
    const sz = Number.isFinite(spawn.z) ? spawn.z : (bot.team === 'alpha' ? 20 : -24);
    const surf = getSurfaceHeightAt(sx, sz, spawn.y || 0, this.mapData);
    const sy = Number.isFinite(surf?.y) ? surf.y : (spawn.y || 0);

    bot.alive = true;
    bot.health = bot.maxHealth;
    bot.pos.set(sx, sy, sz);
    bot.vel.set(0, 0, 0);
    bot.yaw = bot.team === 'alpha' ? Math.PI : 0;
    bot.aimPitch = 0;
    bot.spawnProtTimer = 1.5;
    bot.ammo = bot.magSize;
    bot.reloadTimer = 0;
    bot.burstRemaining = 0;
    bot.burstCooldownTimer = 0.35;
    bot.sniperChargeTimer = 0;
    bot.fragsLeft = 1;
    bot.fragCooldown = 4.0 + Math.random() * 5.0;
    bot.slideTimer = 0;
    bot.jumpTimer = 0;
    bot.jumpOffsetY = 0;
    bot.jiggleTimer = 0;
    bot.crouchAmount = 0;
    bot.flinchAmount = 0;
    bot.gunKick = 0;
    bot.deathTimer = 0;
    bot.respawnTimer = 0;
    bot.hpBarTimer = 0;
    bot.lastKillStreak = 0;
    bot.damageContributors.clear();
    bot.currentTargetKey = null;
    bot.spottedTarget = false;
    bot.hasLos = false;
    bot.muzzleHasLos = false;
    bot.heardPos = null;
    bot.tradeTargetPos = null;
    bot.investigateTimer = 0;
    bot.lkpHoldTimer = 0;
    bot.targetCoverNode = null;
    bot.path = [];
    bot.pathIndex = 0;
    bot.repathTimer = 0.1;
    bot.laneSide = Math.random() < 0.5 ? 1 : -1;
    bot.state = Math.random() < (bot.typeDef.flankBias || 0.35) ? AI_STATE.FLANK : AI_STATE.ADVANCE;
    bot.stateTimer = 0;
    bot.prevTargetPos = null;
    bot.firstShotPending = true;
    bot.recoilBloom = 0;

    bot.model.root.position.set(sx, sy, sz);
    bot.model.root.rotation.y = bot.yaw;
    bot.model.bodyPivot.position.y = 0;
    bot.model.bodyPivot.rotation.set(0, 0, 0);
    bot.model.hpFill.scale.x = 1;
    bot.model.hpFill.position.x = 0;
    bot.model.hpFillMat.color.setHex(0x4ade80);
    bot.model.hpGroup.visible = false;
    bot.model.muzzleFlashGroup.visible = false;

    for (const mesh of bot.model.hitMeshes) {
      mesh.userData = { enemyId: bot.id, hitbox: mesh.userData.origHitbox || 'torso', surface: SURFACE_TYPES.FLESH };
    }
    this._hitMeshesDirty = true;
  }

  notifySound(pos, radius = 34, sourceTeam = 'alpha', kind = 'gunfire') {
    if (!isFiniteVec3(pos) || radius <= 0) return;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.alive) continue;
      if (this.mode === 'tdm' && e.team === sourceTeam) continue;
      const d = distXZ(e.pos.x, e.pos.z, pos.x, pos.z);
      if (d > radius) continue;
      // Only override heardPos if not already actively seeing a target
      if (!e.hasLos) {
        if (!e.heardPos) e.heardPos = new THREE.Vector3();
        e.heardPos.copy(pos);
        e.investigateTimer = kind === 'footstep' ? 2.2 : 4.2;
        if (e.state === AI_STATE.ADVANCE && (kind === 'explosion' || kind === 'gunfire')) {
          if (e.typeId === 'anchor' || e.typeId === 'sniper') {
            // Anchors hold/pre-aim toward the noise rather than blindly rushing
            e.lkpHoldTimer = Math.max(e.lkpHoldTimer, 2.5);
          } else {
            e.state = AI_STATE.INVESTIGATE;
            e.repathTimer = 0;
          }
        }
      } else if (kind === 'footstep' && d < 8) {
        e.reactionTimer = Math.min(e.reactionTimer, 0.14);
      }
    }
  }

  _pickSpawnPoint(playerFeetPos, playerEyePos) {
    const spawns = this.mapData.spawnPoints || [];
    if (spawns.length === 0) {
      return { x: 0, y: 0, z: -22, lane: 'center' };
    }

    // Approximate player facing if available from last camera eye->feet delta isn't directional;
    // prefer spawns farthest from player and out of direct LOS.
    const scored = [];
    for (let i = 0; i < spawns.length; i++) {
      const sp = spawns[i];
      const dPlayer = playerFeetPos ? distXZ(sp.x, sp.z, playerFeetPos.x, playerFeetPos.z) : 30;
      let score = dPlayer * 1.4;

      // Strongly penalize spawns right next to the player
      if (dPlayer < 12) score -= 45;
      else if (dPlayer < 18) score -= 18;

      // Prefer spawns not directly visible from player's eye
      if (playerEyePos && this.mapData.raycastMeshes && this.mapData.raycastMeshes.length > 0) {
        _tmpVecA.set(sp.x, (sp.y || 0) + 1.4, sp.z);
        if (!hasLineOfSight(playerEyePos, _tmpVecA, this.mapData.raycastMeshes)) {
          score += 24;
        }
      }

      // Avoid stacking right on top of another active enemy
      let tooClose = false;
      for (const e of this.enemies) {
        if (!e.alive) continue;
        const dEnemy = distXZ(sp.x, sp.z, e.pos.x, e.pos.z);
        if (dEnemy < 2.2) {
          score -= 40;
          tooClose = true;
        } else if (dEnemy < 4.5) {
          score -= 10;
        }
      }
      if (!tooClose) score += 6;

      // Small variety jitter so spawns spread around the map
      score += Math.random() * 14;
      scored.push({ sp, score });
    }

    scored.sort((a, b) => b.score - a.score);
    const pickTop = Math.min(3, scored.length);
    return scored[Math.floor(Math.random() * pickTop)].sp;
  }

  _spawnNextFromQueue(playerFeetPos, playerEyePos, overrideSpawn = null) {
    if (this.spawnQueue.length === 0) return null;
    const typeId = this.spawnQueue.shift();
    const typeDef = ENEMY_TYPES[typeId] || ENEMY_TYPES.rifleman;
    const spawn = overrideSpawn || this._pickSpawnPoint(playerFeetPos, playerEyePos);
    const enemyId = this.nextEnemyId++;

    const model = this._buildSoldierModel(typeDef, enemyId);
    const startX = Number.isFinite(spawn.x) ? spawn.x : 0;
    const startZ = Number.isFinite(spawn.z) ? spawn.z : -20;
    const surf = getSurfaceHeightAt(startX, startZ, spawn.y || 0, this.mapData);
    const startY = Number.isFinite(surf?.y) ? surf.y : (spawn.y || 0);

    model.root.position.set(startX, startY, startZ);
    const yawToPlayer = playerFeetPos
      ? Math.atan2(playerFeetPos.x - startX, playerFeetPos.z - startZ)
      : 0;
    model.root.rotation.y = yawToPlayer;
    this.scene.add(model.root);

    const laneSide = this.spawnCursor % 2 === 0 ? 1 : -1;
    this.spawnCursor++;
    const magSize = getMagSizeForType(typeDef.id);
    const initialState =
      typeDef.id === 'rusher' && Math.random() < 0.72
        ? AI_STATE.FLANK
        : typeDef.id === 'rifleman' && Math.random() < 0.35
        ? AI_STATE.FLANK
        : AI_STATE.ADVANCE;

    // Gentle HP scaling past Wave 3 so late waves stay thrilling (capped at 2.2x)
    const hpScale = this.waveNumber > 3 ? Math.min(2.2, 1 + (this.waveNumber - 3) * 0.08) : 1.0;
    const scaledMaxHp = Math.round(typeDef.maxHealth * hpScale);

    const enemy = {
      id: enemyId,
      team: 'bravo',
      typeId: typeDef.id,
      typeDef,
      archetype: typeDef.id,
      gamertag: typeDef.name,
      rank: 1,
      weaponLabel: getWeaponLabelForType(typeDef.id),
      isBoss: Boolean(typeDef.isBoss),
      alive: true,
      health: scaledMaxHp,
      maxHealth: scaledMaxHp,
      pos: new THREE.Vector3(startX, startY, startZ),
      vel: new THREE.Vector3(),
      yaw: yawToPlayer,
      aimPitch: 0,
      radius: ENEMY_BASE_RADIUS * (typeDef.scale || 1.0),
      height: ENEMY_BASE_HEIGHT * (typeDef.scale || 1.0),

      kills: 0,
      deaths: 0,
      assists: 0,
      score: 0,
      damageContributors: new Map(),
      lastKillStreak: 0,

      state: initialState,
      stateTimer: 0,
      laneSide,
      lanePreference: spawn.lane || 'center',
      currentTargetKey: 'player',
      hasLos: false,
      muzzleHasLos: false,
      losCheckTimer: Math.random() * 0.1,
      losLostTimer: 0,
      reactionTimer: 0.38 + Math.random() * 0.25,
      spottedPlayer: false,
      spottedTarget: false,
      lastSeenPos: playerFeetPos ? playerFeetPos.clone() : new THREE.Vector3(0, 0, 0),
      heardPos: null,
      investigateTimer: 0,
      lkpHoldTimer: 0,
      tradeTargetPos: null,
      spawnProtTimer: 0,

      // Human aim kinematics
      aimPoint: playerEyePos ? playerEyePos.clone() : new THREE.Vector3(0, 1.5, 0),
      prevTargetPos: null,
      prevTargetVel: new THREE.Vector3(),
      trackingLagTimer: 0,
      recoilBloom: 0,
      firstShotPending: true,
      aimOffset: new THREE.Vector3(),

      // Navigation & movement
      path: [],
      pathIndex: 0,
      repathTimer: 0.2 + Math.random() * 0.4,
      targetCoverNode: null,
      coverWaitTimer: 0,
      stuckCheckPos: new THREE.Vector3(startX, startY, startZ),
      stuckTimer: 0,
      strafeDir: Math.random() < 0.5 ? -1 : 1,
      strafeTimer: 1.2 + Math.random() * 1.4,
      jiggleTimer: 0,
      slideTimer: 0,
      jumpTimer: 0,
      jumpOffsetY: 0,
      maneuverCooldown: 5.0 + Math.random() * 4.0,
      fragsLeft: 0,
      fragCooldown: 8.0,

      // Combat & weapon cycling
      magSize,
      ammo: magSize,
      reloadTime: getReloadTimeForType(typeDef.id),
      reloadTimer: 0,
      burstRemaining: 0,
      fireTimer: 0.1 + Math.random() * 0.25,
      burstCooldownTimer: 0.4 + Math.random() * 0.4,
      muzzleFlashTimer: 0,
      sniperChargeTimer: 0,
      lastFiredSec: -999,
      lastHitBySec: -999,
      hpBarTimer: 0,

      // Animation
      stridePhase: Math.random() * Math.PI * 2,
      crouchAmount: 0,
      flinchAmount: 0,
      gunKick: 0,
      deathTimer: 0,
      respawnTimer: 0,
      deathFallDir: Math.random() < 0.5 ? 1 : -1,
      deathPitchDir: -1,

      model,
    };

    this.enemies.push(enemy);
    this.enemiesById.set(enemyId, enemy);
    this._hitMeshesDirty = true;
    return enemy;
  }

  _removeEnemyFromScene(enemy) {
    if (!enemy?.model) return;
    if (enemy.model.root && enemy.model.root.parent) {
      enemy.model.root.parent.remove(enemy.model.root);
    }
    if (enemy.model.laserMesh && enemy.model.laserMesh.parent) {
      enemy.model.laserMesh.parent.remove(enemy.model.laserMesh);
    }
    enemy.model.flashMat?.dispose();
    enemy.model.hpBgMat?.dispose();
    enemy.model.hpFillMat?.dispose();
    if (enemy.model.laserMesh?.material) enemy.model.laserMesh.material.dispose();
    if (enemy.model.glintMesh?.material) enemy.model.glintMesh.material.dispose();
  }

  getHitMeshes() {
    if (!this._hitMeshesDirty) return this._hitMeshesCache;
    const meshes = [];
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.alive) continue;
      // Friendly fire off: in TDM only Bravo enemies are hittable by the player.
      if (this.mode === 'tdm' && e.team === 'alpha') continue;
      const list = e.model.hitMeshes;
      for (let j = 0; j < list.length; j++) {
        meshes.push(list[j]);
      }
    }
    this._hitMeshesCache = meshes;
    this._hitMeshesDirty = false;
    return meshes;
  }

  getBotById(id) {
    return this.enemiesById.get(id) || null;
  }

  getAllyTagData() {
    if (this.mode !== 'tdm') return [];
    const out = [];
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.alive || e.team !== 'alpha') continue;
      out.push({
        id: e.id,
        gamertag: e.gamertag,
        pos: e.pos,
        height: e.height,
        health: e.health,
        maxHealth: e.maxHealth,
      });
    }
    return out;
  }

  getRosterStats() {
    if (this.mode !== 'tdm') return [];
    const out = [];
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      out.push({
        id: e.id,
        team: e.team,
        gamertag: e.gamertag,
        rank: e.rank,
        archetype: e.archetype,
        kills: e.kills,
        deaths: e.deaths,
        assists: e.assists,
        score: e.score,
        pingBase: e.pingBase,
        pingJitter: e.pingJitter,
        pingPhase: e.pingPhase,
        alive: e.alive,
      });
    }
    return out;
  }

  knockbackNear(centerPos, radius = 14, pushForce = 12, damage = 55) {
    if (!isFiniteVec3(centerPos)) return [];
    const results = [];
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.alive) continue;
      const dx = e.pos.x - centerPos.x;
      const dz = e.pos.z - centerPos.z;
      const d = Math.hypot(dx, dz);
      if (d > radius) continue;
      const nx = d > 0.01 ? dx / d : Math.cos(i);
      const nz = d > 0.01 ? dz / d : Math.sin(i);
      const falloff = 1 - d / radius;
      e.pos.x += nx * pushForce * (0.45 + falloff * 0.55);
      e.pos.z += nz * pushForce * (0.45 + falloff * 0.55);
      resolveCapsuleXZ(e.pos, e.radius, e.pos.y, e.height, this.mapData.colliders, this.mapData.bounds);
      e.model.root.position.copy(e.pos);
      if (damage > 0) {
        const res = this.damageEnemy(e.id, Math.round(damage * (0.4 + 0.6 * falloff)), 'torso', null, 'SHOCKWAVE');
        if (res) results.push(res);
      }
    }
    return results;
  }

  getAliveCount() {
    let count = 0;
    for (let i = 0; i < this.enemies.length; i++) {
      if (this.enemies[i].alive) count++;
    }
    return count;
  }

  getActiveBoss() {
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.alive && e.isBoss) {
        return {
          name: e.typeDef?.name || 'WARLORD',
          health: Math.max(0, Math.ceil(e.health)),
          maxHealth: Math.max(1, e.maxHealth),
        };
      }
    }
    return null;
  }

  getRemainingInWave() {
    return this.getAliveCount() + this.spawnQueue.length;
  }

  getTotalWaveEnemies() {
    return this.totalWaveEnemies;
  }

  getRadarBlips(nowSec, uavActive) {
    const blips = [];
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.alive) continue;
      if (this.mode === 'tdm' && e.team === 'alpha') {
        blips.push({
          x: e.pos.x,
          z: e.pos.z,
          firing: false,
          type: e.typeId,
          team: 'alpha',
        });
        continue;
      }
      const firing = nowSec - e.lastFiredSec <= RADAR_FIRE_WINDOW_SEC;
      if (uavActive || firing) {
        blips.push({
          x: e.pos.x,
          z: e.pos.z,
          firing,
          type: e.typeId,
          team: 'bravo',
        });
      }
    }
    return blips;
  }

  getClusterCenter() {
    const alive = this.enemies.filter((e) => e.alive && (this.mode !== 'tdm' || e.team === 'bravo'));
    if (alive.length === 0) {
      return new THREE.Vector3(0, 0, 0);
    }
    if (alive.length === 1) {
      return alive[0].pos.clone();
    }

    // Pick the enemy with the highest neighbor density within 14m, then average that cluster.
    let bestCluster = [alive[0]];
    for (let i = 0; i < alive.length; i++) {
      const a = alive[i];
      const cluster = [a];
      for (let j = 0; j < alive.length; j++) {
        if (i === j) continue;
        const b = alive[j];
        if (distXZ(a.pos.x, a.pos.z, b.pos.x, b.pos.z) <= 14.0) {
          cluster.push(b);
        }
      }
      if (cluster.length > bestCluster.length) {
        bestCluster = cluster;
      }
    }

    const center = new THREE.Vector3();
    for (const e of bestCluster) {
      center.add(e.pos);
    }
    center.divideScalar(bestCluster.length);
    return center;
  }

  damageEnemy(enemyId, damage, hitbox = 'torso', hitPoint = null, _weaponId = null, attackerInfo = null) {
    const enemy = this.enemiesById.get(enemyId);
    if (!enemy || !enemy.alive) return null;

    const attackerTeam = attackerInfo?.team || 'alpha';
    const attackerKey = attackerInfo?.key || 'player';
    const attackerName = attackerInfo?.name || 'OPERATOR';
    const attackerWeapon = attackerInfo?.weaponLabel || _weaponId || 'MK4';

    // Friendly fire off & spawn protection in TDM
    if (this.mode === 'tdm' && attackerTeam === enemy.team) return null;
    if (enemy.spawnProtTimer > 0) return null;

    const dmg = Math.max(0, Number(damage) || 0);
    if (dmg <= 0) return null;

    const isHeadshot = hitbox === 'head';
    enemy.health -= dmg;
    enemy.hpBarTimer = HP_BAR_SHOW_SEC;
    enemy.lastHitBySec = this.elapsedSec;
    enemy.flinchAmount = Math.min(1.0, enemy.flinchAmount + (isHeadshot ? 0.95 : 0.65));

    // Track damage contributor for assists (6s window)
    enemy.damageContributors.set(attackerKey, this.elapsedSec);

    // Alert enemy toward shooter (panic whip-turn if attacked from outside FOV!)
    const atkPos = attackerInfo?.pos || this.lastPlayerPos;
    if (isFiniteVec3(atkPos)) {
      const toAtkX = atkPos.x - enemy.pos.x;
      const toAtkZ = atkPos.z - enemy.pos.z;
      const atkLen = Math.hypot(toAtkX, toAtkZ) || 1;
      const fwdX = Math.sin(enemy.yaw);
      const fwdZ = Math.cos(enemy.yaw);
      const dot = (toAtkX * fwdX + toAtkZ * fwdZ) / atkLen;
      const fromBehind = dot < FOV_HALF_COS;

      if (!enemy.hasLos || fromBehind) {
        enemy.reactionTimer = fromBehind ? (0.22 + Math.random() * 0.16) : Math.min(enemy.reactionTimer, 0.14);
        if (!enemy.heardPos) enemy.heardPos = new THREE.Vector3();
        enemy.heardPos.copy(atkPos);
        enemy.lastSeenPos.copy(atkPos);
        enemy.lkpHoldTimer = 2.0;
        if (this.mode === 'tdm' && attackerKey !== enemy.currentTargetKey && !enemy.hasLos) {
          enemy.currentTargetKey = attackerKey;
        }
      }
    }
    enemy.spottedPlayer = true;
    enemy.spottedTarget = true;
    enemy.losCheckTimer = 0;

    // Update health bar fill immediately
    const hpRatio = clamp(enemy.health / enemy.maxHealth, 0, 1);
    enemy.model.hpFill.scale.x = Math.max(0.01, hpRatio);
    enemy.model.hpFill.position.x = -0.31 * (1 - hpRatio);
    if (hpRatio > 0.55) {
      enemy.model.hpFillMat.color.setHex(0x4ade80);
    } else if (hpRatio > 0.28) {
      enemy.model.hpFillMat.color.setHex(0xfacc15);
    } else {
      enemy.model.hpFillMat.color.setHex(0xef4444);
    }

    const killed = enemy.health <= 0;
    const resultPos = hitPoint && isFiniteVec3(hitPoint)
      ? hitPoint.clone()
      : new THREE.Vector3(enemy.pos.x, enemy.pos.y + enemy.height * 0.65, enemy.pos.z);

    if (killed) {
      this._killEnemy(enemy, isHeadshot, {
        attackerTeam,
        attackerKey,
        attackerName,
        attackerWeapon,
        attackerPos: atkPos,
      });
    } else {
      // Tactical retreat below 35% HP (non-rushers), or cover peek below 65% HP
      const retreatThreshold = enemy.typeId === 'rusher' ? 0.25 : 0.45;
      const dAtk = isFiniteVec3(atkPos) ? distXZ(enemy.pos.x, enemy.pos.z, atkPos.x, atkPos.z) : 15;
      const canSeekCover = enemy.typeId !== 'rusher' || dAtk > 9;
      if (
        canSeekCover &&
        hpRatio < (this.mode === 'tdm' ? retreatThreshold : 0.65) &&
        enemy.state !== AI_STATE.TAKE_COVER &&
        enemy.state !== AI_STATE.RELOAD
      ) {
        const cover = this._findBestCoverNode(enemy, isFiniteVec3(atkPos) ? atkPos : this.lastPlayerPos);
        if (cover) {
          enemy.targetCoverNode = cover;
          enemy.state = AI_STATE.TAKE_COVER;
          enemy.coverWaitTimer = 1.6 + Math.random() * 1.1;
          this._planPathTo(enemy, cover.x, cover.y || 0, cover.z);
        }
      }
    }

    return {
      killed,
      isHeadshot,
      isBoss: Boolean(enemy.isBoss),
      enemyType: enemy.typeId,
      enemyName: this.mode === 'tdm' ? enemy.gamertag : enemy.typeDef.name,
      scoreValue: enemy.typeDef.scoreValue,
      position: resultPos,
    };
  }

  damageInRadius(centerVec3, radius, maxDamage, _sourceLabel = 'explosion', excludeTeam = null, attackerInfo = null) {
    if (!isFiniteVec3(centerVec3) || !Number.isFinite(radius) || radius <= 0) return [];
    const results = [];
    const rayMeshes = this.mapData.raycastMeshes || [];
    _tmpVecE.set(centerVec3.x, centerVec3.y + 0.35, centerVec3.z);

    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.alive) continue;
      if (excludeTeam && this.mode === 'tdm' && e.team === excludeTeam) continue;

      _tmpVecA.set(e.pos.x, e.pos.y + e.height * 0.55, e.pos.z);
      const dist = _tmpVecA.distanceTo(centerVec3);
      if (dist > radius) continue;

      // Solid walls/containers block direct shrapnel; only close concussion bleeds through.
      let blocked = false;
      if (rayMeshes.length > 0) {
        blocked = !hasLineOfSight(_tmpVecE, _tmpVecA, rayMeshes);
        if (blocked && dist > radius * 0.45) {
          continue;
        }
      }

      // Smooth splash falloff with generous center punch (or 20% concussion through thin cover)
      const falloff = clamp(1 - dist / radius, 0, 1);
      const dmg = blocked
        ? Math.max(4, maxDamage * 0.2 * falloff)
        : Math.max(8, maxDamage * (0.25 + 0.75 * falloff));

      const res = this.damageEnemy(e.id, dmg, 'torso', _tmpVecA, _sourceLabel, attackerInfo);
      if (res) {
        results.push({
          enemyId: e.id,
          killed: res.killed,
          isHeadshot: false,
          isBoss: res.isBoss,
          enemyName: res.enemyName,
          scoreValue: res.scoreValue,
          position: res.position,
        });
      }
    }
    return results;
  }

  _killEnemy(enemy, isHeadshot, killerInfo = null) {
    enemy.alive = false;
    enemy.health = 0;
    enemy.state = AI_STATE.DEAD;
    enemy.deathTimer = 0;
    enemy.respawnTimer = this.mode === 'tdm'
      ? TDM_RESPAWN_MIN + Math.random() * (TDM_RESPAWN_MAX - TDM_RESPAWN_MIN)
      : 0;
    enemy.deathFallDir = Math.random() < 0.5 ? -1 : 1;
    enemy.deathPitchDir = isHeadshot ? -1 : (Math.random() < 0.7 ? -1 : 1);
    enemy.model.muzzleFlashGroup.visible = false;
    enemy.model.hpGroup.visible = false;
    if (enemy.model.laserMesh) enemy.model.laserMesh.visible = false;
    if (enemy.model.glintMesh) enemy.model.glintMesh.visible = false;

    // Disable hitboxes immediately so dead bodies never absorb shots.
    for (const mesh of enemy.model.hitMeshes) {
      mesh.userData = {
        enemyId: enemy.id,
        hitbox: null,
        origHitbox: mesh.userData.origHitbox || 'torso',
        surface: SURFACE_TYPES.FLESH,
      };
    }
    this._hitMeshesDirty = true;

    if (this.mode === 'tdm') {
      enemy.deaths += 1;
      enemy.lastKillStreak = 0;
      const attackerKey = killerInfo?.attackerKey;
      const attackerTeam = killerInfo?.attackerTeam || 'alpha';
      const killerBot = typeof attackerKey === 'number' ? this.enemiesById.get(attackerKey) : null;
      if (killerBot) {
        killerBot.kills += 1;
        killerBot.score += isHeadshot ? 150 : 100;
        killerBot.lastKillStreak += 1;
        // Flankers rotate right after a kill so they feel unpredictable
        if (killerBot.typeId === 'flanker') {
          killerBot.laneSide = -killerBot.laneSide;
          killerBot.state = AI_STATE.FLANK;
          killerBot.repathTimer = 0;
        }
      }

      // Compute assists within 6s window
      let playerAssisted = false;
      for (const [key, hitSec] of enemy.damageContributors.entries()) {
        if (key === attackerKey) continue;
        if (this.elapsedSec - hitSec <= ASSIST_WINDOW_SEC) {
          if (key === 'player') {
            playerAssisted = true;
          } else {
            const assistBot = this.enemiesById.get(key);
            if (assistBot && assistBot.team === attackerTeam) {
              assistBot.assists += 1;
              assistBot.score += 25;
            }
          }
        }
      }

      // Trade-kill instinct: alert nearby teammates within 14m to swing on killer LKP
      const killerPos = killerInfo?.attackerPos;
      if (isFiniteVec3(killerPos)) {
        for (const mate of this.enemies) {
          if (!mate.alive || mate.team !== enemy.team || mate.id === enemy.id) continue;
          const d = distXZ(mate.pos.x, mate.pos.z, enemy.pos.x, enemy.pos.z);
          if (d <= 14.5) {
            const isTrader = mate.typeId === 'support' || mate.typeId === 'anchor' || Math.random() < 0.6;
            if (isTrader && !mate.hasLos) {
              if (!mate.tradeTargetPos) mate.tradeTargetPos = new THREE.Vector3();
              mate.tradeTargetPos.copy(killerPos);
              mate.investigateTimer = 3.5;
              mate.state = AI_STATE.INVESTIGATE;
              mate.repathTimer = 0;
            }
          }
        }
      }

      if (typeof this.onKillEvent === 'function') {
        this.onKillEvent({
          killerKey: attackerKey,
          killerName: killerInfo?.attackerName || 'OPERATOR',
          killerTeam: attackerTeam,
          victimName: enemy.gamertag,
          victimTeam: enemy.team,
          weaponLabel: killerInfo?.attackerWeapon || 'MK4',
          isHeadshot,
          playerAssisted,
        });
      }
    }
  }

  _planPathTo(enemy, tx, ty, tz) {
    const nodes = this.mapData.navNodes || [];
    if (nodes.length === 0) {
      enemy.path = [new THREE.Vector3(tx, ty, tz)];
      enemy.pathIndex = 0;
      return;
    }

    _tmpVecB.set(enemy.pos.x, enemy.pos.y, enemy.pos.z);
    _tmpVecC.set(tx, ty, tz);
    const computed = findNavPath(nodes, _tmpVecB, _tmpVecC);
    if (Array.isArray(computed) && computed.length > 0) {
      enemy.path = computed.map((p) => new THREE.Vector3(p.x, p.y || 0, p.z));
      const last = enemy.path[enemy.path.length - 1];
      if (!last || Math.hypot(last.x - tx, last.z - tz) > 0.15) {
        enemy.path.push(new THREE.Vector3(tx, ty, tz));
      }
      enemy.pathIndex = 0;
      // Skip first node if already essentially standing on it
      if (
        enemy.path.length > 1 &&
        distXZ(enemy.pos.x, enemy.pos.z, enemy.path[0].x, enemy.path[0].z) < 1.2
      ) {
        enemy.pathIndex = 1;
      }
    } else {
      enemy.path = [new THREE.Vector3(tx, ty, tz)];
      enemy.pathIndex = 0;
    }
  }

  _findFlankTarget(enemy, playerPos) {
    const nodes = this.mapData.navNodes || [];
    if (nodes.length === 0) {
      return new THREE.Vector3(playerPos.x + enemy.laneSide * 10, playerPos.y || 0, playerPos.z);
    }

    const dx = playerPos.x - enemy.pos.x;
    const dz = playerPos.z - enemy.pos.z;
    const len = Math.hypot(dx, dz) || 1;
    const fwdX = dx / len;
    const fwdZ = dz / len;
    const sideX = -fwdZ * enemy.laneSide;
    const sideZ = fwdX * enemy.laneSide;

    const desiredX = playerPos.x + sideX * 14 - fwdX * (enemy.typeId === 'rusher' ? 2 : 8);
    const desiredZ = playerPos.z + sideZ * 14 - fwdZ * (enemy.typeId === 'rusher' ? 2 : 8);

    let bestNode = nodes[0];
    let bestScore = -Infinity;
    for (const n of nodes) {
      const dDesired = distXZ(n.x, n.z, desiredX, desiredZ);
      const dPlayer = distXZ(n.x, n.z, playerPos.x, playerPos.z);
      let score = -dDesired * 1.4;
      if (dPlayer < 5) score -= 25;
      if (enemy.typeId === 'marksman' && (n.y || 0) > 1.5) score += 16;
      if (score > bestScore) {
        bestScore = score;
        bestNode = n;
      }
    }

    return new THREE.Vector3(bestNode.x, bestNode.y || 0, bestNode.z);
  }

  _findMarksmanVantageNode(enemy, playerPos) {
    const nodes = this.mapData.coverNodes || [];
    if (nodes.length === 0) return null;

    let best = null;
    let bestScore = -Infinity;
    for (const cn of nodes) {
      const dPlayer = distXZ(cn.x, cn.z, playerPos.x, playerPos.z);
      const dSelf = distXZ(cn.x, cn.z, enemy.pos.x, enemy.pos.z);
      if (dPlayer < 16 || dPlayer > 68) continue;

      let score = (cn.y || 0) * 8.0 + dPlayer * 0.45 - dSelf * 0.55;
      // Favor cover oriented between the sniper and player
      const toPlayerX = (playerPos.x - cn.x) / (dPlayer || 1);
      const toPlayerZ = (playerPos.z - cn.z) / (dPlayer || 1);
      const align = (cn.coverNormalX || 0) * toPlayerX + (cn.coverNormalZ || 0) * toPlayerZ;
      score += Math.abs(align) * 10;

      if (score > bestScore) {
        bestScore = score;
        best = cn;
      }
    }
    return best;
  }

  _findBestCoverNode(enemy, playerPos) {
    const nodes = this.mapData.coverNodes || [];
    if (nodes.length === 0) return null;

    let best = null;
    let bestScore = -Infinity;

    for (const cn of nodes) {
      const dSelf = distXZ(cn.x, cn.z, enemy.pos.x, enemy.pos.z);
      if (dSelf > 26) continue;
      const dPlayer = distXZ(cn.x, cn.z, playerPos.x, playerPos.z);
      if (dPlayer < 5.5) continue;

      const toPlayerX = (playerPos.x - cn.x) / (dPlayer || 1);
      const toPlayerZ = (playerPos.z - cn.z) / (dPlayer || 1);
      // Cover normal shields against player when it points toward the player (wall sits between node & player)
      // or opposite if authored outward; evaluate alignment cleanly.
      const dot = (cn.coverNormalX || 0) * toPlayerX + (cn.coverNormalZ || 0) * toPlayerZ;
      const shieldScore = dot > 0.25 ? dot * 22 : dot < -0.25 ? Math.abs(dot) * 4 : -10;

      // Avoid picking a cover node already occupied by another squadmate
      let occupiedPenalty = 0;
      for (const other of this.enemies) {
        if (!other.alive || other.id === enemy.id) continue;
        if (distXZ(cn.x, cn.z, other.pos.x, other.pos.z) < 2.1) {
          occupiedPenalty += 22;
        }
      }

      const elevBonus = enemy.typeId === 'marksman' ? (cn.y || 0) * 6 : 0;
      const score = shieldScore - dSelf * 0.9 - occupiedPenalty + elevBonus;
      if (score > bestScore) {
        bestScore = score;
        best = cn;
      }
    }

    return best;
  }

  update(dt, elapsedSec, playerFeetPos, playerEyePos, onPlayerDamaged, playerYaw = null, playerAlive = true) {
    const safeDt = Math.min(Math.max(Number(dt) || 0, 0), 0.1);
    if (safeDt <= 0) return;

    this.elapsedSec = Number.isFinite(elapsedSec) ? elapsedSec : this.elapsedSec + safeDt;
    if (!isFiniteVec3(playerFeetPos) || !isFiniteVec3(playerEyePos)) return;

    this.playerAlive = Boolean(playerAlive);
    this.lastPlayerPos.copy(playerFeetPos);
    this.lastPlayerEyePos.copy(playerEyePos);

    // Estimate player movement speed & jump/slide state for fair hit-probability dodge scaling
    if (this.prevPlayerFeet) {
      const movedXZ = distXZ(
        this.prevPlayerFeet.x,
        this.prevPlayerFeet.z,
        playerFeetPos.x,
        playerFeetPos.z
      );
      const rawSpeed = movedXZ / safeDt;
      this.playerMoveSpeed = lerp(this.playerMoveSpeed, Math.min(rawSpeed, 20), clamp(safeDt * 10, 0, 1));
      const vertVel = Math.abs((playerFeetPos.y - this.prevPlayerFeet.y) / safeDt);
      this.playerAirborne = vertVel > 1.8;
    } else {
      this.prevPlayerFeet = playerFeetPos.clone();
    }
    this.prevPlayerFeet.copy(playerFeetPos);

    // Update active bot frag grenades
    this._updateBotGrenades(safeDt, playerFeetPos, playerEyePos, onPlayerDamaged);

    // Trickle reinforcements in Survival mode only
    if (this.mode === 'survival' && this.spawnQueue.length > 0 && this.getAliveCount() < MAX_ACTIVE_ENEMIES) {
      this.spawnTimer -= safeDt;
      if (this.spawnTimer <= 0) {
        this._spawnNextFromQueue(playerFeetPos, playerEyePos);
        this.spawnTimer = 1.05 + Math.random() * 0.45;
      }
    }

    const toRemove = [];
    for (let i = 0; i < this.enemies.length; i++) {
      const enemy = this.enemies[i];
      if (!enemy.alive) {
        this._updateDeadEnemy(enemy, safeDt);
        if (this.mode === 'tdm') {
          enemy.respawnTimer -= safeDt;
          if (enemy.respawnTimer <= 0) {
            this._respawnTDMBot(enemy);
          }
        } else if (enemy.deathTimer >= BODY_PERSIST_SEC + BODY_SINK_SEC) {
          toRemove.push(enemy);
        }
        continue;
      }

      if (enemy.spawnProtTimer > 0) {
        enemy.spawnProtTimer = Math.max(0, enemy.spawnProtTimer - safeDt);
      }
      // Gentle out-of-combat health regen in TDM so low-HP retreats feel human & rewarding
      if (
        this.mode === 'tdm' &&
        enemy.health < enemy.maxHealth &&
        this.elapsedSec - enemy.lastHitBySec >= TDM_REGEN_DELAY
      ) {
        enemy.health = Math.min(enemy.maxHealth, enemy.health + TDM_REGEN_RATE * safeDt);
      }

      this._updateAliveEnemy(enemy, safeDt, playerFeetPos, playerEyePos, onPlayerDamaged, playerYaw);
    }

    // Clean up fully expired corpses in Survival
    if (toRemove.length > 0) {
      for (const dead of toRemove) {
        this._removeEnemyFromScene(dead);
        this.enemiesById.delete(dead.id);
        const idx = this.enemies.indexOf(dead);
        if (idx >= 0) this.enemies.splice(idx, 1);
      }
    }
  }

  _updateDeadEnemy(enemy, dt) {
    enemy.deathTimer += dt;
    const t = clamp(enemy.deathTimer / 0.55, 0, 1);
    const eased = 1 - Math.pow(1 - t, 3);
    const bounce = t > 0.72 ? Math.sin(((t - 0.72) / 0.28) * Math.PI) * 0.08 : 0;

    enemy.model.bodyPivot.rotation.x = enemy.deathPitchDir * (eased * (Math.PI * 0.48) - bounce);
    enemy.model.bodyPivot.rotation.z = enemy.deathFallDir * eased * 0.26;
    enemy.model.bodyPivot.position.y = lerp(0, 0.14, eased);
    enemy.model.torsoPivot.rotation.x = lerp(enemy.model.torsoPivot.rotation.x, 0, dt * 8);
    enemy.model.leftLeg.hipPivot.rotation.x = lerp(enemy.model.leftLeg.hipPivot.rotation.x, 0.18, dt * 8);
    enemy.model.rightLeg.hipPivot.rotation.x = lerp(enemy.model.rightLeg.hipPivot.rotation.x, -0.1, dt * 8);

    // Sink smoothly into ground after persist duration
    const persistLimit = this.mode === 'tdm' ? 1.5 : BODY_PERSIST_SEC;
    if (enemy.deathTimer > persistLimit) {
      const sinkT = clamp((enemy.deathTimer - persistLimit) / BODY_SINK_SEC, 0, 1);
      enemy.model.root.position.y = enemy.pos.y - sinkT * 1.15;
    }
  }

  _getDdaParams(team) {
    if (this.dda && typeof this.dda.getEffectiveParams === 'function') {
      return this.dda.getEffectiveParams(team);
    }
    return {
      reactionMin: 0.27,
      reactionMax: 0.41,
      aimErrorDeg: 3.1,
      burstDiscipline: 0.62,
      maneuverFreq: 0.30,
      grenadeChance: 0.32,
      damageMult: 0.90,
      speedMult: 1.0,
      slewRate: 6.4,
      reactionMult: 1.0,
      aimErrorMult: 1.0,
    };
  }

  _resolveTargetByKey(key, playerFeetPos, playerEyePos) {
    if (key === 'player') {
      if (!this.playerAlive) return null;
      return {
        key: 'player',
        isPlayer: true,
        bot: null,
        team: this.playerTeam,
        pos: playerFeetPos,
        eyePos: playerEyePos,
        speed: this.playerMoveSpeed,
        airborne: this.playerAirborne,
        name: 'OPERATOR',
      };
    }
    if (typeof key === 'number') {
      const b = this.enemiesById.get(key);
      if (!b || !b.alive) return null;
      return {
        key: b.id,
        isPlayer: false,
        bot: b,
        team: b.team,
        pos: b.pos,
        eyePos: _tmpTargetEye.set(b.pos.x, b.pos.y + ENEMY_EYE_OFFSET * (b.typeDef.scale || 1) - b.crouchAmount * 0.32, b.pos.z),
        speed: Math.hypot(b.vel.x, b.vel.z),
        airborne: b.jumpTimer > 0,
        name: b.gamertag,
      };
    }
    return null;
  }

  _selectTarget(enemy, playerFeetPos, playerEyePos) {
    if (this.mode !== 'tdm') {
      return this._resolveTargetByKey('player', playerFeetPos, playerEyePos);
    }

    const fwdX = Math.sin(enemy.yaw);
    const fwdZ = Math.cos(enemy.yaw);
    const rayMeshes = this.mapData.raycastMeshes || [];
    const scale = enemy.typeDef.scale || 1.0;
    _tmpBotEye.set(enemy.pos.x, enemy.pos.y + ENEMY_EYE_OFFSET * scale - enemy.crouchAmount * 0.32, enemy.pos.z);

    let bestCandidate = null;
    let bestScore = -Infinity;

    const consider = (key, tPos, tEyeY, isPlayer, botObj) => {
      const d = distXZ(enemy.pos.x, enemy.pos.z, tPos.x, tPos.z);
      if (d > Math.max(enemy.typeDef.range * 1.35, 58)) return;
      const dx = tPos.x - enemy.pos.x;
      const dz = tPos.z - enemy.pos.z;
      const inv = 1 / Math.max(0.01, d);
      const dot = (dx * fwdX + dz * fwdZ) * inv;
      const inFov = dot >= FOV_HALF_COS || d < 5.5 || key === enemy.currentTargetKey;
      if (!inFov) return;

      let score = 50 - d * 0.8 + dot * 18;
      // Mild stickiness so bots don't jitter between two targets every tick
      if (key === enemy.currentTargetKey) score += 16;
      // Check LOS only for plausible top candidates on repick
      if (score > bestScore - 18 && rayMeshes.length > 0 && d < enemy.typeDef.range * 1.15) {
        _tmpVecF.set(tPos.x, tEyeY, tPos.z);
        if (hasLineOfSight(_tmpBotEye, _tmpVecF, rayMeshes)) {
          score += 34;
        }
      }
      if (score > bestScore) {
        bestScore = score;
        bestCandidate = { key, isPlayer, bot: botObj };
      }
    };

    if (enemy.team === 'bravo' && this.playerAlive) {
      consider('player', playerFeetPos, playerEyePos.y, true, null);
    }

    for (let i = 0; i < this.enemies.length; i++) {
      const other = this.enemies[i];
      if (!other.alive || other.team === enemy.team) continue;
      const ey = other.pos.y + ENEMY_EYE_OFFSET * (other.typeDef.scale || 1) - other.crouchAmount * 0.32;
      consider(other.id, other.pos, ey, false, other);
    }

    if (bestCandidate) {
      return this._resolveTargetByKey(bestCandidate.key, playerFeetPos, playerEyePos);
    }

    // Fallback: stick with current target if still alive, else pick nearest opposing unit position
    if (enemy.currentTargetKey !== null) {
      const cur = this._resolveTargetByKey(enemy.currentTargetKey, playerFeetPos, playerEyePos);
      if (cur) return cur;
    }
    return null;
  }

  _pickIdlePatrolPos(enemy) {
    const nodes = this.mapData.navNodes || [];
    if (nodes.length === 0) {
      return new THREE.Vector3(enemy.laneSide * 10, 0, enemy.team === 'alpha' ? -8 : 8);
    }
    const targetZ = enemy.team === 'alpha' ? -6 - Math.random() * 16 : 6 + Math.random() * 16;
    const targetX = enemy.laneSide * (8 + Math.random() * 18);
    let best = nodes[0];
    let bestDist = Infinity;
    for (const n of nodes) {
      const d = Math.hypot(n.x - targetX, n.z - targetZ);
      if (d < bestDist) {
        bestDist = d;
        best = n;
      }
    }
    return new THREE.Vector3(best.x, best.y || 0, best.z);
  }

  _updateAliveEnemy(enemy, dt, playerFeetPos, playerEyePos, onPlayerDamaged, playerYaw) {
    const ddaP = this._getDdaParams(enemy.team);
    const botSpeed = enemy.typeDef.speed * (ddaP.speedMult || 1.0);

    enemy.stateTimer += dt;
    enemy.repathTimer -= dt;
    enemy.strafeTimer -= dt;
    enemy.maneuverCooldown = Math.max(0, enemy.maneuverCooldown - dt);
    enemy.fragCooldown = Math.max(0, enemy.fragCooldown - dt);
    enemy.recoilBloom = Math.max(0, enemy.recoilBloom - dt * 1.9);
    if (enemy.trackingLagTimer > 0) enemy.trackingLagTimer = Math.max(0, enemy.trackingLagTimer - dt);
    if (enemy.investigateTimer > 0) enemy.investigateTimer = Math.max(0, enemy.investigateTimer - dt);
    if (enemy.lkpHoldTimer > 0) enemy.lkpHoldTimer = Math.max(0, enemy.lkpHoldTimer - dt);
    if (enemy.strafeTimer <= 0) {
      enemy.strafeDir = -enemy.strafeDir;
      enemy.strafeTimer = enemy.typeId === 'anchor' ? (1.8 + Math.random() * 1.8) : (0.95 + Math.random() * 1.45);
    }

    // Active jump-peek arc
    if (enemy.jumpTimer > 0) {
      enemy.jumpTimer = Math.max(0, enemy.jumpTimer - dt);
      const u = 1 - enemy.jumpTimer / 0.44;
      enemy.jumpOffsetY = Math.max(0, Math.sin(u * Math.PI) * 0.92);
    } else {
      enemy.jumpOffsetY = 0;
    }
    // Active tactical slide decay
    if (enemy.slideTimer > 0) {
      enemy.slideTimer = Math.max(0, enemy.slideTimer - dt);
    }

    const scale = enemy.typeDef.scale || 1.0;
    const eyeY = enemy.pos.y + enemy.jumpOffsetY + ENEMY_EYE_OFFSET * scale - enemy.crouchAmount * 0.32;
    const shoulderY = enemy.pos.y + enemy.jumpOffsetY + ENEMY_SHOULDER_OFFSET * scale - enemy.crouchAmount * 0.28;
    _tmpVecA.set(enemy.pos.x, eyeY, enemy.pos.z);

    // Choose target (supports bot-vs-bot in TDM + player)
    const target = this._selectTarget(enemy, playerFeetPos, playerEyePos);
    const prevKey = enemy.currentTargetKey;
    enemy.currentTargetKey = target ? target.key : null;
    if (enemy.currentTargetKey !== prevKey) {
      enemy.hasLos = false;
      enemy.muzzleHasLos = false;
      enemy.losCheckTimer = 0;
      enemy.spottedTarget = false;
      enemy.firstShotPending = true;
      enemy.prevTargetPos = null;
    }

    const targetPos = target ? target.pos : (enemy.tradeTargetPos || enemy.heardPos || enemy.lastSeenPos);
    const targetEye = target ? target.eyePos : _tmpTargetEye.set(targetPos.x, (targetPos.y || 0) + 1.45, targetPos.z);
    const dToTarget = target ? distXZ(enemy.pos.x, enemy.pos.z, targetPos.x, targetPos.z) : 999;
    const inSightRange = Boolean(target) && dToTarget <= Math.max(enemy.typeDef.range * 1.25, 58);
    const rayMeshes = this.mapData.raycastMeshes || [];

    // Staggered ~10 Hz LOS raycast + 110 deg FOV cone awareness
    enemy.losCheckTimer -= dt;
    if (!inSightRange || !target) {
      enemy.hasLos = false;
      enemy.muzzleHasLos = false;
    } else if (enemy.losCheckTimer <= 0) {
      enemy.losCheckTimer = 0.095 + Math.random() * 0.025;
      const dxT = targetPos.x - enemy.pos.x;
      const dzT = targetPos.z - enemy.pos.z;
      const fwdX = Math.sin(enemy.yaw);
      const fwdZ = Math.cos(enemy.yaw);
      const dotFov = (dxT * fwdX + dzT * fwdZ) / Math.max(0.01, dToTarget);
      const canSpot = enemy.spottedTarget || dotFov >= FOV_HALF_COS || dToTarget < 6.0;
      if (canSpot) {
        enemy.hasLos = hasLineOfSight(_tmpVecA, targetEye, rayMeshes);
        if (enemy.hasLos) {
          _tmpVecE.set(enemy.pos.x, Math.max(shoulderY, enemy.pos.y + ENEMY_SHOULDER_OFFSET * scale * 0.92), enemy.pos.z);
          enemy.muzzleHasLos = hasLineOfSight(_tmpVecE, targetEye, rayMeshes);
        } else {
          enemy.muzzleHasLos = false;
        }
      } else {
        enemy.hasLos = false;
        enemy.muzzleHasLos = false;
      }
    }
    const losNow = enemy.hasLos && Boolean(target);

    if (losNow && target) {
      enemy.losLostTimer = 0;
      enemy.lastSeenPos.copy(targetPos);
      enemy.lkpHoldTimer = 1.4 + Math.random() * 1.2;
      enemy.tradeTargetPos = null;
      if (!enemy.spottedTarget) {
        enemy.spottedTarget = true;
        enemy.spottedPlayer = target.isPlayer;
        const rBase = lerp(ddaP.reactionMin, ddaP.reactionMax, Math.random());
        // Peripheral penalty (>45 deg off-center) adds +120ms human reaction delay
        const dxT = targetPos.x - enemy.pos.x;
        const dzT = targetPos.z - enemy.pos.z;
        const dotP = (dxT * Math.sin(enemy.yaw) + dzT * Math.cos(enemy.yaw)) / Math.max(0.01, dToTarget);
        const peripheralPenalty = dotP < Math.cos((45 * Math.PI) / 180) ? 0.12 : 0;
        enemy.reactionTimer = (rBase + peripheralPenalty) * (ddaP.reactionMult || 1.0);
        enemy.firstShotPending = true;
        enemy.aimOffset.set(
          (Math.random() - 0.5) * 0.9,
          (Math.random() - 0.5) * 0.45,
          (Math.random() - 0.5) * 0.9
        );
      } else {
        enemy.reactionTimer = Math.max(0, enemy.reactionTimer - dt);
      }

      // Smooth human virtual aim point tracking + velocity-change lag
      if (enemy.prevTargetPos) {
        const curVx = (targetPos.x - enemy.prevTargetPos.x) / Math.max(0.001, dt);
        const curVz = (targetPos.z - enemy.prevTargetPos.z) / Math.max(0.001, dt);
        const dvDot = curVx * enemy.prevTargetVel.x + curVz * enemy.prevTargetVel.z;
        const speedSq = curVx * curVx + curVz * curVz;
        if (speedSq > 9 && dvDot < -2) {
          // Target reversed strafe direction: lag human tracking briefly!
          enemy.trackingLagTimer = 0.18 + Math.random() * 0.08;
        }
        enemy.prevTargetVel.set(curVx, 0, curVz);
      } else {
        enemy.prevTargetPos = targetPos.clone();
      }
      enemy.prevTargetPos.copy(targetPos);

      const aimLagScale = enemy.trackingLagTimer > 0 ? 0.22 : 1.0;
      const slew = (ddaP.slewRate || 6.4) * aimLagScale;
      const aimAlpha = 1 - Math.exp(-slew * dt);
      _tmpVecF.set(targetEye.x, targetEye.y - 0.16, targetEye.z);
      enemy.aimPoint.lerp(_tmpVecF, aimAlpha);
    } else {
      enemy.losLostTimer += dt;
      if (enemy.losLostTimer > 3.2) {
        enemy.spottedTarget = false;
        enemy.spottedPlayer = false;
      }
    }

    // Occasional bot frag grenade when target ducks behind cover (TDM only)
    if (
      this.mode === 'tdm' &&
      target &&
      !losNow &&
      enemy.fragsLeft > 0 &&
      enemy.fragCooldown <= 0 &&
      enemy.losLostTimer > 0.35 &&
      enemy.losLostTimer < 3.5 &&
      dToTarget >= 10 &&
      dToTarget <= 26
    ) {
      this._maybeThrowBotGrenade(enemy, enemy.lastSeenPos, ddaP);
    }

    // State transitions & desired movement velocity
    let moveX = 0;
    let moveZ = 0;
    let targetCrouch = enemy.slideTimer > 0 ? 0.85 : 0;
    let wantsToAimAtTarget = losNow || (enemy.lkpHoldTimer > 0 && Boolean(target));
    const ideal = getIdealRange(enemy.typeDef);

    if (enemy.state === AI_STATE.RELOAD) {
      enemy.reloadTimer -= dt;
      targetCrouch = 0.65;
      wantsToAimAtTarget = false;

      if (enemy.targetCoverNode) {
        const move = this._followPathStep(enemy, botSpeed * 0.85, dt);
        moveX = move.x;
        moveZ = move.z;
      }

      if (enemy.reloadTimer <= 0) {
        enemy.ammo = enemy.magSize;
        enemy.burstRemaining = 0;
        enemy.burstCooldownTimer = 0.25;
        enemy.losCheckTimer = 0;
        enemy.state = losNow ? AI_STATE.ENGAGE : AI_STATE.ADVANCE;
        enemy.stateTimer = 0;
      }
    } else if (enemy.state === AI_STATE.TAKE_COVER) {
      const cover = enemy.targetCoverNode;
      if (!cover) {
        enemy.state = AI_STATE.ENGAGE;
        enemy.stateTimer = 0;
      } else {
        const dCover = distXZ(enemy.pos.x, enemy.pos.z, cover.x, cover.z);
        if (dCover > 1.05 && enemy.stateTimer < 4.5) {
          const move = this._followPathStep(enemy, botSpeed * 1.08, dt);
          moveX = move.x;
          moveZ = move.z;
        } else {
          // Jiggle-peek in cover: briefly stand/peek to fire 1-2 shots, then duck back!
          targetCrouch = cover.crouchCover === false ? 0.22 : 0.72;
          enemy.coverWaitTimer -= dt;
          wantsToAimAtTarget = true;
          const jigglePhase = Math.sin(enemy.stateTimer * 2.6);
          if (losNow && jigglePhase > 0.35 && enemy.coverWaitTimer < 1.2 && dToTarget <= enemy.typeDef.range) {
            targetCrouch = 0.12;
            const perpX = -Math.cos(enemy.yaw) * enemy.strafeDir;
            const perpZ = Math.sin(enemy.yaw) * enemy.strafeDir;
            moveX = perpX * botSpeed * 0.45;
            moveZ = perpZ * botSpeed * 0.45;
            if (enemy.crouchAmount <= 0.26) {
              this._handleCombatFire(enemy, dt, _tmpVecA, target, dToTarget, onPlayerDamaged, playerYaw, ddaP);
            }
          }
          if (enemy.coverWaitTimer <= 0 || dToTarget < 6.0) {
            enemy.targetCoverNode = null;
            enemy.losCheckTimer = 0;
            enemy.state = losNow ? AI_STATE.ENGAGE : AI_STATE.ADVANCE;
            enemy.stateTimer = 0;
          }
        }
      }
    } else if (enemy.state === AI_STATE.INVESTIGATE) {
      const goal = enemy.tradeTargetPos || enemy.heardPos || enemy.lastSeenPos;
      if (!goal || enemy.investigateTimer <= 0) {
        enemy.tradeTargetPos = null;
        enemy.heardPos = null;
        enemy.state = AI_STATE.ADVANCE;
        enemy.stateTimer = 0;
      } else {
        if (enemy.repathTimer <= 0 || enemy.path.length === 0) {
          this._planPathTo(enemy, goal.x, goal.y || 0, goal.z);
          enemy.repathTimer = 1.6 + Math.random() * 0.6;
        }
        const move = this._followPathStep(enemy, botSpeed * 1.05, dt);
        moveX = move.x;
        moveZ = move.z;
        if (losNow && dToTarget <= enemy.typeDef.range * 0.95) {
          enemy.state = AI_STATE.ENGAGE;
          enemy.stateTimer = 0;
        } else if (distXZ(enemy.pos.x, enemy.pos.z, goal.x, goal.z) < 3.0) {
          enemy.tradeTargetPos = null;
          enemy.heardPos = null;
          enemy.state = AI_STATE.ADVANCE;
          enemy.stateTimer = 0;
        }
      }
    } else if (enemy.state === AI_STATE.FLANK) {
      if (enemy.repathTimer <= 0 || enemy.path.length === 0) {
        const flankAnchor = target ? targetPos : this._pickIdlePatrolPos(enemy);
        const flankTarget = this._findFlankTarget(enemy, flankAnchor);
        this._planPathTo(enemy, flankTarget.x, flankTarget.y, flankTarget.z);
        enemy.repathTimer = 2.4 + Math.random() * 0.9;
      }

      const speedBoost = enemy.slideTimer > 0 ? 1.32 : 1.08;
      const move = this._followPathStep(enemy, botSpeed * speedBoost, dt);
      moveX = move.x;
      moveZ = move.z;

      // Occasional corner slide / jump-peek when rushing into LOS
      if (
        losNow &&
        dToTarget < 18 &&
        enemy.maneuverCooldown <= 0 &&
        Math.random() < (enemy.typeDef.slideBias || 0.3) * (ddaP.maneuverFreq || 0.3)
      ) {
        if (Math.random() < 0.62) enemy.slideTimer = 0.44;
        else enemy.jumpTimer = 0.44;
        enemy.maneuverCooldown = 5.5 + Math.random() * 4.0;
      }

      if (
        (losNow && dToTarget <= enemy.typeDef.range * 0.85 && enemy.reactionTimer <= 0) ||
        enemy.pathIndex >= enemy.path.length ||
        enemy.stateTimer > 5.2
      ) {
        enemy.state = losNow ? AI_STATE.ENGAGE : AI_STATE.ADVANCE;
        enemy.stateTimer = 0;
      } else if (losNow && (enemy.typeId === 'rusher' || enemy.typeId === 'flanker') && dToTarget <= enemy.typeDef.range) {
        this._handleCombatFire(enemy, dt, _tmpVecA, target, dToTarget, onPlayerDamaged, playerYaw, ddaP);
      }
    } else if (enemy.state === AI_STATE.ADVANCE) {
      if ((enemy.typeId === 'marksman' || enemy.typeId === 'sniper') && enemy.repathTimer <= 0) {
        const vantage = this._findMarksmanVantageNode(enemy, targetPos);
        if (vantage) {
          this._planPathTo(enemy, vantage.x, vantage.y || 0, vantage.z);
        } else {
          const goal = target ? enemy.lastSeenPos : this._pickIdlePatrolPos(enemy);
          this._planPathTo(enemy, goal.x, goal.y || 0, goal.z);
        }
        enemy.repathTimer = 3.0 + Math.random() * 1.0;
      } else if (enemy.repathTimer <= 0 || enemy.path.length === 0) {
        const goal = this.mode === 'tdm' && !target ? this._pickIdlePatrolPos(enemy) : enemy.lastSeenPos;
        this._planPathTo(enemy, goal.x, goal.y || 0, goal.z);
        enemy.repathTimer = 1.4 + Math.random() * 0.6;
      }

      const move = this._followPathStep(enemy, botSpeed, dt);
      moveX = move.x;
      moveZ = move.z;

      if (losNow && dToTarget <= enemy.typeDef.range * 0.96) {
        enemy.state = AI_STATE.ENGAGE;
        enemy.stateTimer = 0;
      }
    } else {
      // ENGAGE state
      if (!losNow && enemy.losLostTimer > (enemy.typeId === 'anchor' ? 2.8 : 1.7)) {
        enemy.state =
          (enemy.typeId === 'rusher' || enemy.typeId === 'flanker') && Math.random() < 0.62
            ? AI_STATE.FLANK
            : AI_STATE.ADVANCE;
        enemy.repathTimer = 0;
        enemy.stateTimer = 0;
      } else if (target) {
        const dirX = (targetPos.x - enemy.pos.x) / (dToTarget || 1);
        const dirZ = (targetPos.z - enemy.pos.z) / (dToTarget || 1);
        const strafeX = -dirZ * enemy.strafeDir;
        const strafeZ = dirX * enemy.strafeDir;
        const needPeek = losNow && !enemy.muzzleHasLos;

        // Occasional slide or jump-peek on combat strafe for agile archetypes
        if (
          enemy.maneuverCooldown <= 0 &&
          (enemy.typeId === 'rusher' || enemy.typeId === 'flanker' || enemy.typeId === 'support') &&
          dToTarget < 22 &&
          Math.random() < (enemy.typeDef.slideBias || 0.35) * (ddaP.maneuverFreq || 0.3) * dt * 2.5
        ) {
          if (Math.random() < 0.55) enemy.slideTimer = 0.42;
          else enemy.jumpTimer = 0.44;
          enemy.maneuverCooldown = 5.5 + Math.random() * 4.2;
        }

        const slideBoost = enemy.slideTimer > 0 ? 1.32 : 1.0;

        if (enemy.typeId === 'rusher' || enemy.typeId === 'flanker') {
          if (dToTarget > ideal.min) {
            moveX = (dirX * 0.8 + strafeX * 0.55) * botSpeed * slideBoost;
            moveZ = (dirZ * 0.8 + strafeZ * 0.55) * botSpeed * slideBoost;
          } else {
            moveX = strafeX * botSpeed * 0.9 * slideBoost;
            moveZ = strafeZ * botSpeed * 0.9 * slideBoost;
          }
        } else if (enemy.typeId === 'marksman' || enemy.typeId === 'sniper') {
          targetCrouch = needPeek ? 0.12 : 0.24;
          if (dToTarget < ideal.min * 0.72) {
            moveX = (-dirX * 0.7 + strafeX * 0.35) * botSpeed;
            moveZ = (-dirZ * 0.7 + strafeZ * 0.35) * botSpeed;
          } else {
            // Subtle sniper jiggle-peek strafe
            moveX = strafeX * botSpeed * 0.34;
            moveZ = strafeZ * botSpeed * 0.34;
          }
        } else {
          if (needPeek) targetCrouch = 0.12;
          if (dToTarget > ideal.max) {
            moveX = (dirX * 0.72 + strafeX * 0.42) * botSpeed;
            moveZ = (dirZ * 0.72 + strafeZ * 0.42) * botSpeed;
          } else if (dToTarget < ideal.min) {
            moveX = (-dirX * 0.5 + strafeX * 0.6) * botSpeed * 0.8;
            moveZ = (-dirZ * 0.5 + strafeZ * 0.6) * botSpeed * 0.8;
          } else {
            const strafeMult = enemy.typeId === 'heavy' || enemy.typeId === 'boss' ? 0.36 : enemy.typeId === 'anchor' ? 0.42 : 0.65;
            moveX = strafeX * botSpeed * strafeMult * slideBoost;
            moveZ = strafeZ * botSpeed * strafeMult * slideBoost;
          }
        }

        if (losNow && dToTarget <= enemy.typeDef.range) {
          this._handleCombatFire(enemy, dt, _tmpVecA, target, dToTarget, onPlayerDamaged, playerYaw, ddaP);
        }
      }
    }

    // Soft separation from nearby squadmates so bots never clump onto a single point
    let sepX = 0;
    let sepZ = 0;
    for (let j = 0; j < this.enemies.length; j++) {
      const other = this.enemies[j];
      if (!other.alive || other.id === enemy.id) continue;
      const sx = enemy.pos.x - other.pos.x;
      const sz = enemy.pos.z - other.pos.z;
      const sd = Math.hypot(sx, sz);
      const minSep = enemy.radius + other.radius + (enemy.team === other.team ? 1.15 : 0.55);
      if (sd > 0.001 && sd < minSep) {
        const push = ((minSep - sd) / minSep) * 2.5;
        sepX += (sx / sd) * push;
        sepZ += (sz / sd) * push;
      }
    }
    moveX += sepX;
    moveZ += sepZ;

    // Anti-stuck check
    const wantsToMove = Math.hypot(moveX, moveZ) > 0.65;
    if (
      wantsToMove &&
      (enemy.state === AI_STATE.ADVANCE ||
        enemy.state === AI_STATE.FLANK ||
        enemy.state === AI_STATE.INVESTIGATE ||
        enemy.state === AI_STATE.ENGAGE ||
        (enemy.state === AI_STATE.TAKE_COVER && enemy.targetCoverNode))
    ) {
      enemy.stuckTimer += dt;
      if (enemy.stuckTimer >= 1.15) {
        const moved = distXZ(
          enemy.pos.x,
          enemy.pos.z,
          enemy.stuckCheckPos.x,
          enemy.stuckCheckPos.z
        );
        const threshold = enemy.state === AI_STATE.ENGAGE ? 0.30 : 0.38;
        if (moved < threshold) {
          enemy.strafeDir = -enemy.strafeDir;
          enemy.laneSide = -enemy.laneSide;
          if (enemy.state !== AI_STATE.ENGAGE) {
            enemy.repathTimer = 0;
            if (enemy.pathIndex < enemy.path.length - 1) enemy.pathIndex++;
            else enemy.path = [];
          }
          moveX += enemy.strafeDir * 2.6;
          moveZ += (Math.random() - 0.5) * 2.6;
        }
        enemy.stuckCheckPos.copy(enemy.pos);
        enemy.stuckTimer = 0;
      }
    } else {
      enemy.stuckTimer = 0;
      enemy.stuckCheckPos.copy(enemy.pos);
    }

    // Clamp max velocity and apply position + collision resolution
    const speedMag = Math.hypot(moveX, moveZ);
    const maxSpd = botSpeed * (enemy.slideTimer > 0 ? 1.4 : 1.25);
    if (speedMag > maxSpd) {
      moveX = (moveX / speedMag) * maxSpd;
      moveZ = (moveZ / speedMag) * maxSpd;
    }

    enemy.vel.x = lerp(enemy.vel.x, moveX, clamp(dt * 9, 0, 1));
    enemy.vel.z = lerp(enemy.vel.z, moveZ, clamp(dt * 9, 0, 1));

    const prevX = enemy.pos.x;
    const prevZ = enemy.pos.z;
    enemy.pos.x += enemy.vel.x * dt;
    enemy.pos.z += enemy.vel.z * dt;

    if (!Number.isFinite(enemy.pos.x) || !Number.isFinite(enemy.pos.z)) {
      enemy.pos.x = prevX;
      enemy.pos.z = prevZ;
      enemy.vel.set(0, 0, 0);
    }

    resolveCapsuleXZ(
      enemy.pos,
      enemy.radius,
      enemy.pos.y,
      enemy.height,
      this.mapData.colliders || [],
      this.mapData.bounds
    );

    const surf = getSurfaceHeightAt(enemy.pos.x, enemy.pos.z, enemy.pos.y, this.mapData);
    const targetY = Number.isFinite(surf?.y) ? surf.y : 0;
    enemy.pos.y = lerp(enemy.pos.y, targetY, clamp(dt * 14, 0, 1));

    // Smooth facing rotation (aims toward LKP/virtual aim point or movement direction)
    let desiredYaw = enemy.yaw;
    if (wantsToAimAtTarget && (losNow || enemy.lkpHoldTimer > 0)) {
      const lookX = losNow ? enemy.aimPoint.x : enemy.lastSeenPos.x;
      const lookZ = losNow ? enemy.aimPoint.z : enemy.lastSeenPos.z;
      desiredYaw = Math.atan2(lookX - enemy.pos.x, lookZ - enemy.pos.z);
    } else if (enemy.heardPos && enemy.investigateTimer > 0) {
      desiredYaw = Math.atan2(enemy.heardPos.x - enemy.pos.x, enemy.heardPos.z - enemy.pos.z);
    } else if (Math.hypot(enemy.vel.x, enemy.vel.z) > 0.35) {
      desiredYaw = Math.atan2(enemy.vel.x, enemy.vel.z);
    }
    enemy.yaw = dampAngle(enemy.yaw, desiredYaw, wantsToAimAtTarget ? 9.2 : 6.8, dt);

    // Pitch aim smoothly toward virtual aimPoint when engaging
    const targetPitch = wantsToAimAtTarget && losNow
      ? clamp(-Math.atan2(enemy.aimPoint.y - eyeY, Math.max(0.5, dToTarget)), -0.58, 0.58)
      : 0;
    enemy.aimPitch = lerp(enemy.aimPitch, targetPitch, clamp(dt * 10, 0, 1));

    // Crouch, flinch, recoil & muzzle flash decay
    enemy.crouchAmount = lerp(enemy.crouchAmount, targetCrouch, clamp(dt * 8, 0, 1));
    enemy.flinchAmount = Math.max(0, enemy.flinchAmount - dt * 4.5);
    enemy.gunKick = Math.max(0, enemy.gunKick - dt * 7.5);
    if (enemy.muzzleFlashTimer > 0) {
      enemy.muzzleFlashTimer -= dt;
      enemy.model.muzzleFlashGroup.visible = enemy.muzzleFlashTimer > 0;
    }

    // Update marksman laser sight telegraph when actively aiming at player
    if (target && target.isPlayer) {
      this._updateMarksmanLaser(enemy, losNow, dToTarget, targetEye);
    } else if (enemy.model.laserMesh) {
      enemy.model.laserMesh.visible = false;
      if (enemy.model.glintMesh) enemy.model.glintMesh.visible = false;
    }

    // Update articulated soldier pose & world-space health bar
    this._animateSoldier(enemy, dt, playerEyePos);
  }

  _followPathStep(enemy, speed, _dt) {
    if (!enemy.path || enemy.pathIndex >= enemy.path.length) {
      return { x: 0, z: 0 };
    }
    const wp = enemy.path[enemy.pathIndex];
    const dx = wp.x - enemy.pos.x;
    const dz = wp.z - enemy.pos.z;
    const d = Math.hypot(dx, dz);

    if (d < 1.05 && enemy.pathIndex < enemy.path.length - 1) {
      enemy.pathIndex++;
      const next = enemy.path[enemy.pathIndex];
      const ndx = next.x - enemy.pos.x;
      const ndz = next.z - enemy.pos.z;
      const nd = Math.hypot(ndx, ndz) || 1;
      return { x: (ndx / nd) * speed, z: (ndz / nd) * speed };
    }
    if (d < 0.35) {
      enemy.pathIndex = enemy.path.length;
      return { x: 0, z: 0 };
    }
    return { x: (dx / d) * speed, z: (dz / d) * speed };
  }

  _handleCombatFire(enemy, dt, enemyEyePos, target, distToTarget, onPlayerDamaged, playerYaw, ddaP) {
    if (enemy.reactionTimer > 0 || !target) return;

    // Start reload when magazine runs empty
    if (enemy.ammo <= 0) {
      enemy.state = AI_STATE.RELOAD;
      enemy.reloadTimer = enemy.reloadTime;
      enemy.burstRemaining = 0;
      enemy.sniperChargeTimer = 0;
      const cover = this._findBestCoverNode(enemy, target.pos);
      enemy.targetCoverNode = cover;
      if (cover) {
        this._planPathTo(enemy, cover.x, cover.y || 0, cover.z);
      }
      return;
    }

    // Marksman / Sniper telegraphs laser before taking a high-damage precision shot
    if (enemy.typeId === 'marksman' || enemy.typeId === 'sniper') {
      enemy.burstCooldownTimer -= dt;
      if (enemy.burstCooldownTimer > 0) {
        enemy.sniperChargeTimer = 0;
        return;
      }
      enemy.sniperChargeTimer += dt;
      const telegraphDuration = this.mode === 'tdm'
        ? (target.isPlayer ? 0.68 : 0.45)
        : 0.72 + Math.max(0, 0.25 - this.waveNumber * 0.02);
      if (enemy.sniperChargeTimer < telegraphDuration) {
        return;
      }
      enemy.sniperChargeTimer = 0;
      enemy.burstCooldownTimer = enemy.typeDef.burstCooldown * (0.88 + Math.random() * 0.26);
      this._fireShot(enemy, enemyEyePos, target, distToTarget, onPlayerDamaged, playerYaw, ddaP);
      return;
    }

    // Burst discipline: higher-tier bots tap shorter bursts at long range (>22m)
    if (enemy.burstRemaining <= 0) {
      enemy.burstCooldownTimer -= dt;
      if (enemy.burstCooldownTimer <= 0) {
        let burst = enemy.typeDef.burstCount || 3;
        if (distToTarget > 22 && Math.random() < (ddaP.burstDiscipline || 0.5)) {
          burst = Math.min(burst, 2);
        }
        enemy.burstRemaining = Math.min(enemy.ammo, burst);
        enemy.fireTimer = 0;
      }
      return;
    }

    enemy.fireTimer -= dt;
    if (enemy.fireTimer <= 0) {
      this._fireShot(enemy, enemyEyePos, target, distToTarget, onPlayerDamaged, playerYaw, ddaP);
      enemy.burstRemaining--;
      enemy.fireTimer = 1 / Math.max(0.5, enemy.typeDef.fireRate || 4);
      if (enemy.burstRemaining <= 0) {
        enemy.burstCooldownTimer =
          (enemy.typeDef.burstCooldown || 1.3) * (0.85 + Math.random() * 0.35);
      }
    }
  }

  _fireShot(enemy, _enemyEyePos, target, distToTarget, onPlayerDamaged, playerYaw, ddaP) {
    if (!target) return;
    enemy.model.root.updateMatrixWorld(true);
    enemy.model.muzzleAnchor.getWorldPosition(_tmpVecB);

    const rayMeshes = this.mapData.raycastMeshes || [];
    if (rayMeshes.length > 0 && !hasLineOfSight(_tmpVecB, target.eyePos, rayMeshes)) {
      enemy.muzzleHasLos = false;
      enemy.losCheckTimer = 0;
      return;
    }

    enemy.muzzleHasLos = true;
    enemy.ammo = Math.max(0, enemy.ammo - 1);
    enemy.lastFiredSec = this.elapsedSec;
    enemy.gunKick = 1.0;

    // Alert opposing bots to gunfire sound
    if (this.mode === 'tdm') {
      this.notifySound(_tmpVecB, 34, enemy.team, 'gunfire');
    }

    // Pop muzzle flash
    enemy.muzzleFlashTimer = 0.06;
    enemy.model.muzzleFlashGroup.visible = true;
    enemy.model.muzzleFlashGroup.rotation.z = Math.random() * Math.PI * 2;
    const isSniper = enemy.typeId === 'marksman' || enemy.typeId === 'sniper';
    const fScale =
      (isSniper ? 1.5 : enemy.typeId === 'heavy' || enemy.typeId === 'boss' ? 1.35 : 1.05) *
      (0.85 + Math.random() * 0.38);
    enemy.model.muzzleFlashGroup.scale.setScalar(fScale);

    // Human aim kinematics hit check: combines virtual aimPoint tracking error,
    // first-shot imperfection, recoil bloom, tier aimErrorDeg, and target movement dodge.
    const aimLagDist = enemy.aimPoint.distanceTo(target.eyePos);
    const trackingPenalty = clamp(aimLagDist * 0.22, 0, 0.38);
    const errDeg = (ddaP.aimErrorDeg || 3.1) * (ddaP.aimErrorMult || 1.0);
    const baseAcc = clamp(enemy.typeDef.accuracy * (1.12 - errDeg * 0.075), 0.22, 0.92);
    const distFactor = clamp(1 - Math.max(0, distToTarget - 8) / (enemy.typeDef.range * 1.2), 0.30, 1.0);
    const firstShotPenalty = enemy.firstShotPending ? 0.80 : 1.0;
    enemy.firstShotPending = false;
    const bloomPenalty = Math.max(0.58, 1 - enemy.recoilBloom * 0.16);
    enemy.recoilBloom = Math.min(2.2, enemy.recoilBloom + 0.34);

    let dodgeFactor = 1.0;
    if (target.speed > 7.4) dodgeFactor = 0.56;
    else if (target.speed > 4.0) dodgeFactor = 0.78;
    else if (target.speed > 1.2) dodgeFactor = 0.90;
    if (target.airborne) dodgeFactor *= 0.72;
    if (enemy.trackingLagTimer > 0) dodgeFactor *= 0.70;

    const waveAccMult = this.mode === 'survival'
      ? 1 + Math.min(0.18, Math.max(0, this.waveNumber - 1) * 0.025)
      : 1.0;
    const hitChance = clamp(
      (baseAcc * distFactor * dodgeFactor * firstShotPenalty * bloomPenalty * waveAccMult) - trackingPenalty * 0.45,
      0.10,
      0.86
    );
    const didHit = Math.random() < hitChance;
    const isHeadshot = didHit && Math.random() < (isSniper ? 0.26 : 0.10);

    // Tracer endpoint (dramatic near miss when missing)
    _tmpVecC.copy(target.eyePos);
    if (!didHit) {
      const spread = 0.42 + Math.min(1.8, distToTarget * 0.038 + enemy.recoilBloom * 0.18);
      _tmpVecC.x += (Math.random() < 0.5 ? -1 : 1) * (0.28 + Math.random() * spread);
      _tmpVecC.y += (Math.random() - 0.5) * spread * 0.9;
      _tmpVecC.z += (Math.random() < 0.5 ? -1 : 1) * (0.28 + Math.random() * spread);
    } else {
      _tmpVecC.y -= isHeadshot ? 0.02 : 0.16;
    }

    if (this.vfxManager) {
      const tracerColor =
        enemy.team === 'alpha' && this.mode === 'tdm'
          ? 0x7dd3fc
          : isSniper
            ? 0xff9f43
            : enemy.typeId === 'heavy' || enemy.typeId === 'boss'
              ? 0xffb347
              : 0xffd27a;
      const thickness = isSniper ? 1.5 : enemy.typeId === 'heavy' || enemy.typeId === 'boss' ? 1.3 : 1.0;
      this.vfxManager.spawnTracer(_tmpVecB, _tmpVecC, tracerColor, thickness);
      if (typeof this.vfxManager.spawnMuzzleSmoke === 'function') {
        _tmpVecD.subVectors(_tmpVecC, _tmpVecB).normalize();
        this.vfxManager.spawnMuzzleSmoke(_tmpVecB, _tmpVecD);
      }
    }

    if (this.soundEngine && typeof this.soundEngine.playGunshot === 'function') {
      const distToPlayer = distXZ(_tmpVecB.x, _tmpVecB.z, this.lastPlayerEyePos.x, this.lastPlayerEyePos.z);
      if (distToPlayer < 48) {
        let pan = 0;
        if (Number.isFinite(playerYaw)) {
          const dx = _tmpVecB.x - this.lastPlayerEyePos.x;
          const dz = _tmpVecB.z - this.lastPlayerEyePos.z;
          const rightX = Math.cos(playerYaw);
          const rightZ = -Math.sin(playerYaw);
          const invD = 1 / Math.max(0.5, Math.hypot(dx, dz));
          pan = clamp((dx * rightX + dz * rightZ) * invD, -0.95, 0.95);
        }
        const sndKey = enemy.typeId === 'flanker' ? 'rusher' : enemy.typeId === 'sniper' ? 'marksman' : getWeaponSoundId(enemy.typeId);
        this.soundEngine.playGunshot(sndKey, distToPlayer, pan);
      }
    }

    if (didHit) {
      const rawDmg = enemy.typeDef.damage * (ddaP.damageMult || 1.0) * (0.85 + Math.random() * 0.25);
      const dmg = Math.max(1, Math.round(rawDmg * (isHeadshot && !target.isPlayer ? 1.65 : 1.0)));
      if (target.isPlayer) {
        if (typeof onPlayerDamaged === 'function') {
          _tmpHitOrigin.copy(_tmpVecB);
          onPlayerDamaged(dmg, _tmpHitOrigin, {
            id: enemy.id,
            gamertag: enemy.gamertag,
            weaponLabel: enemy.weaponLabel,
            health: Math.max(0, Math.round(enemy.health)),
          });
        }
      } else if (target.bot) {
        this.damageEnemy(target.bot.id, dmg, isHeadshot ? 'head' : 'torso', _tmpVecC, enemy.weaponLabel, {
          team: enemy.team,
          key: enemy.id,
          name: enemy.gamertag,
          weaponLabel: enemy.weaponLabel,
          pos: enemy.pos,
        });
      }
    }
  }

  _maybeThrowBotGrenade(bot, targetPos, ddaP) {
    bot.fragCooldown = 7.0 + Math.random() * 4.0;
    if (Math.random() > (ddaP.grenadeChance || 0.3)) return;
    bot.fragsLeft = Math.max(0, bot.fragsLeft - 1);

    const isEnemy = bot.team === 'bravo';
    const grp = new THREE.Group();
    const core = new THREE.Mesh(this._grenadeGeom, isEnemy ? this._grenadeMatEnemy : this._grenadeMatAlly);
    const glow = new THREE.Mesh(this._grenadeGlowGeom, isEnemy ? this._grenadeGlowMatEnemy : this._grenadeGlowMatAlly);
    grp.add(core, glow);
    grp.position.set(bot.pos.x, bot.pos.y + 1.5, bot.pos.z);
    this.scene.add(grp);

    const flightTime = 0.85;
    const tx = targetPos.x + (Math.random() - 0.5) * 2.2;
    const tz = targetPos.z + (Math.random() - 0.5) * 2.2;
    const ty = (targetPos.y || 0) + 0.15;
    const vx = (tx - bot.pos.x) / flightTime;
    const vz = (tz - bot.pos.z) / flightTime;
    const g = 18.0;
    const vy = (ty - (bot.pos.y + 1.5) + 0.5 * g * flightTime * flightTime) / flightTime;

    this.botGrenades.push({
      mesh: grp,
      pos: grp.position,
      vel: new THREE.Vector3(vx, vy, vz),
      gravity: g,
      fuse: 1.65,
      team: bot.team,
      throwerId: bot.id,
      throwerName: bot.gamertag,
    });
  }

  _updateBotGrenades(dt, playerFeetPos, playerEyePos, onPlayerDamaged) {
    let closestEnemyFragDist = 999;
    const rayMeshes = this.mapData.raycastMeshes || [];

    for (let i = this.botGrenades.length - 1; i >= 0; i--) {
      const gr = this.botGrenades[i];
      gr.fuse -= dt;
      gr.vel.y -= gr.gravity * dt;
      gr.pos.addScaledVector(gr.vel, dt);

      const surf = getSurfaceHeightAt(gr.pos.x, gr.pos.z, gr.pos.y, this.mapData);
      const floorY = (surf?.y || 0) + 0.12;
      if (gr.pos.y < floorY) {
        gr.pos.y = floorY;
        gr.vel.y *= -0.35;
        gr.vel.x *= 0.62;
        gr.vel.z *= 0.62;
      }

      if (gr.team === 'bravo') {
        const dP = distXZ(gr.pos.x, gr.pos.z, playerFeetPos.x, playerFeetPos.z);
        if (dP < closestEnemyFragDist) closestEnemyFragDist = dP;
      }

      if (gr.fuse <= 0) {
        const blastPos = gr.pos.clone();
        this.scene.remove(gr.mesh);
        this.botGrenades.splice(i, 1);

        if (this.vfxManager && typeof this.vfxManager.spawnExplosion === 'function') {
          this.vfxManager.spawnExplosion(blastPos, 7.2);
        }
        if (this.soundEngine && typeof this.soundEngine.playExplosion === 'function') {
          const dp = blastPos.distanceTo(playerEyePos);
          this.soundEngine.playExplosion(dp);
        }
        this.notifySound(blastPos, 38, gr.team, 'explosion');

        // Damage opposing bots
        this.damageInRadius(blastPos, 8.2, 130, 'FRAG', gr.team, {
          team: gr.team,
          key: gr.throwerId,
          name: gr.throwerName,
          weaponLabel: 'FRAG',
          pos: blastPos,
        });

        // Damage player if enemy frag
        if (gr.team === 'bravo' && this.playerAlive && typeof onPlayerDamaged === 'function') {
          const dP = blastPos.distanceTo(playerFeetPos);
          if (dP < 8.2) {
            const clearLOS = rayMeshes.length === 0 || hasLineOfSight(blastPos, playerEyePos, rayMeshes);
            if (clearLOS || dP < 3.6) {
              const falloff = clamp(1 - dP / 8.2, 0, 1);
              const pDmg = Math.max(8, Math.round(78 * falloff * (clearLOS ? 1 : 0.35)));
              const thrower = this.enemiesById.get(gr.throwerId);
              onPlayerDamaged(pDmg, blastPos, {
                id: gr.throwerId,
                gamertag: gr.throwerName,
                weaponLabel: 'FRAG',
                health: thrower ? Math.max(0, Math.round(thrower.health)) : 100,
              });
            }
          }
        }
      }
    }

    if (typeof this.onBotFragWarn === 'function') {
      this.onBotFragWarn(closestEnemyFragDist < 8.8 ? closestEnemyFragDist : null);
    }
  }

  _updateMarksmanLaser(enemy, hasLos, distToPlayer, playerEyePos) {
    if (!enemy.model.laserMesh || !enemy.model.glintMesh) return;

    const charging =
      enemy.alive &&
      enemy.state !== AI_STATE.RELOAD &&
      hasLos &&
      distToPlayer <= enemy.typeDef.range &&
      enemy.burstCooldownTimer <= 0 &&
      enemy.sniperChargeTimer > 0.05;

    enemy.model.laserMesh.visible = charging;
    enemy.model.glintMesh.visible = charging;
    if (!charging) return;

    enemy.model.root.updateMatrixWorld(true);
    enemy.model.muzzleAnchor.getWorldPosition(_tmpVecB);

    // Aim laser strictly in world space toward player eye position and clamp against walls/cover.
    _tmpVecC.copy(playerEyePos);
    _tmpVecC.y -= 0.06;
    _tmpVecD.subVectors(_tmpVecC, _tmpVecB);
    let beamLen = _tmpVecD.length();
    if (beamLen < 0.5) {
      enemy.model.laserMesh.visible = false;
      return;
    }
    _tmpVecD.multiplyScalar(1 / beamLen);
    beamLen = Math.min(beamLen, 75);

    const rayMeshes = this.mapData.raycastMeshes || [];
    if (rayMeshes.length > 0) {
      _laserRaycaster.set(_tmpVecB, _tmpVecD);
      _laserRaycaster.near = 0.2;
      _laserRaycaster.far = beamLen;
      const hits = _laserRaycaster.intersectObjects(rayMeshes, false);
      if (hits.length > 0 && hits[0].distance < beamLen) {
        beamLen = Math.max(0.2, hits[0].distance);
      }
    }

    _tmpVecE.copy(_tmpVecB).addScaledVector(_tmpVecD, beamLen);
    enemy.model.laserMesh.position.copy(_tmpVecB);
    enemy.model.laserMesh.lookAt(_tmpVecE);
    enemy.model.laserMesh.scale.set(1, 1, beamLen);

    const pulse = 0.34 + 0.38 * Math.sin(this.elapsedSec * 28);
    enemy.model.laserMesh.material.opacity = clamp(pulse + enemy.sniperChargeTimer * 0.32, 0.25, 0.85);
    enemy.model.glintMesh.lookAt(playerEyePos);
    enemy.model.glintMesh.scale.setScalar(0.9 + enemy.sniperChargeTimer * 1.0);
  }

  _animateSoldier(enemy, dt, playerEyePos) {
    const m = enemy.model;
    m.root.position.set(enemy.pos.x, enemy.pos.y + (enemy.jumpOffsetY || 0), enemy.pos.z);
    m.root.rotation.y = enemy.yaw;

    const speed = Math.hypot(enemy.vel.x, enemy.vel.z);
    const moveRatio = clamp(speed / Math.max(1, enemy.typeDef.speed), 0, 1.3);
    if (moveRatio > 0.08) {
      enemy.stridePhase += dt * (4.8 + moveRatio * 6.8);
    } else {
      enemy.stridePhase += dt * 1.8;
    }

    const walkAmp = moveRatio * 0.62;
    const legSwing = Math.sin(enemy.stridePhase) * walkAmp;
    const kneeBendL = Math.max(0, -Math.sin(enemy.stridePhase + 0.5)) * walkAmp * 0.95;
    const kneeBendR = Math.max(0, Math.sin(enemy.stridePhase + 0.5)) * walkAmp * 0.95;
    const breathe = Math.sin(this.elapsedSec * 2.2 + enemy.id) * 0.014;

    // Crouch posture
    const crouch = enemy.crouchAmount;
    const bob = moveRatio > 0.1 ? Math.abs(Math.sin(enemy.stridePhase)) * 0.045 * moveRatio : 0;
    m.bodyPivot.position.y = -crouch * 0.30 + bob;
    m.bodyPivot.rotation.set(0, 0, 0);

    // Legs stride + crouch bend
    m.leftLeg.hipPivot.rotation.x = legSwing - crouch * 0.74;
    m.leftLeg.kneePivot.rotation.x = kneeBendL + crouch * 1.32;
    m.rightLeg.hipPivot.rotation.x = -legSwing - crouch * 0.74;
    m.rightLeg.kneePivot.rotation.x = kneeBendR + crouch * 1.32;

    // Torso lean + hit flinch
    const reloadDip = enemy.state === AI_STATE.RELOAD ? 0.24 : 0;
    const sprintLean = moveRatio > 0.65 && !enemy.hasLos ? 0.18 : moveRatio * 0.08;
    const torsoLeanX = sprintLean + crouch * 0.20 + reloadDip - enemy.flinchAmount * 0.24;
    m.torsoPivot.rotation.x = torsoLeanX;
    m.torsoPivot.rotation.z = enemy.flinchAmount * 0.12 * (enemy.id % 2 === 0 ? 1 : -1);
    m.torsoPivot.position.y = 0.88 + breathe;

    // Counter-pitch head, rifle, and arms so crouch lean never aims the barrel into the ground
    const aimComp = enemy.state === AI_STATE.RELOAD ? 0 : -(sprintLean + crouch * 0.20);
    m.headPivot.rotation.x = enemy.aimPitch * 0.65 + aimComp * 0.8 + enemy.flinchAmount * 0.18;

    // Gun pitch & recoil kickback
    m.gunPivot.rotation.x =
      enemy.aimPitch + aimComp + (enemy.state === AI_STATE.RELOAD ? 0.48 : 0) - enemy.gunKick * 0.08;
    m.gunPivot.position.z = 0.16 - enemy.gunKick * 0.07;

    // Arm micro-animation during stride / reload
    const reloadRightX = enemy.state === AI_STATE.RELOAD ? -0.58 : -0.95;
    const reloadLeftZ = enemy.state === AI_STATE.RELOAD ? -0.45 : 0.18;
    m.rightArm.armPivot.rotation.x = reloadRightX + enemy.aimPitch * 0.65 + aimComp * 0.7 - enemy.gunKick * 0.06;
    m.leftArm.armPivot.rotation.x = -1.12 + enemy.aimPitch * 0.65 + aimComp * 0.7 + (enemy.state === AI_STATE.RELOAD ? 0.35 : 0);
    m.leftArm.armPivot.rotation.z = reloadLeftZ;

    // Subtle floating health bar (ONLY visible for 2.5s after taking damage)
    if (enemy.hpBarTimer > 0) {
      enemy.hpBarTimer -= dt;
      m.hpGroup.visible = enemy.hpBarTimer > 0;
      if (m.hpGroup.visible) {
        const fade = enemy.hpBarTimer < 0.5 ? enemy.hpBarTimer / 0.5 : 1.0;
        m.hpBgMat.opacity = 0.78 * fade;
        m.hpFillMat.opacity = 0.94 * fade;
        m.hpGroup.position.y = 2.16 - crouch * 0.32;
        m.hpGroup.lookAt(playerEyePos);
      }
    } else if (m.hpGroup.visible) {
      m.hpGroup.visible = false;
    }
  }
}
