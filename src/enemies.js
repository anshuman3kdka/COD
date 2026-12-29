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
  RELOAD: 'RELOAD',
  DEAD: 'DEAD',
};

const MAX_ACTIVE_ENEMIES = 8;
const BODY_PERSIST_SEC = 5.0;
const BODY_SINK_SEC = 1.25;
const HP_BAR_SHOW_SEC = 2.5;
const RADAR_FIRE_WINDOW_SEC = 3.0;
const ENEMY_BASE_HEIGHT = 1.72;
const ENEMY_BASE_RADIUS = 0.40;
const ENEMY_EYE_OFFSET = 1.52;
const ENEMY_SHOULDER_OFFSET = 1.38;

const _tmpVecA = new THREE.Vector3();
const _tmpVecB = new THREE.Vector3();
const _tmpVecC = new THREE.Vector3();
const _tmpVecD = new THREE.Vector3();
const _tmpVecE = new THREE.Vector3();
const _tmpHitOrigin = new THREE.Vector3();
const _laserRaycaster = new THREE.Raycaster();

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
  switch (typeDef.id) {
    case 'rusher':
      return { min: 4.5, max: 13.5 };
    case 'heavy':
      return { min: 10.0, max: 25.0 };
    case 'marksman':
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
      boot: new THREE.MeshStandardMaterial({ color: 0x22201d, roughness: 0.84, metalness: 0.08 }),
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

  _buildSoldierModel(typeDef, enemyId) {
    const g = this.sharedGeoms;
    const m = this.sharedMats;
    const cm = this.classMats[typeDef.id] || this.classMats.rifleman;
    const isHeavy = typeDef.id === 'heavy';
    const isRusher = typeDef.id === 'rusher';
    const isMarksman = typeDef.id === 'marksman';

    const hitMeshes = [];
    const registerHitMesh = (mesh, hitbox) => {
      mesh.userData = {
        enemyId,
        hitbox,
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

    if (isRusher || isMarksman || isHeavy) {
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
    this.enemies = [];
    this.enemiesById.clear();
    this.waveNumber = 0;
    this.totalWaveEnemies = 0;
    this.spawnQueue = [];
    this.spawnTimer = 0;
    this.spawnCursor = 0;
    this.prevPlayerFeet = null;
    this.playerMoveSpeed = 0;
    this.playerAirborne = false;
  }

  startWave(waveNumber) {
    this.waveNumber = Math.max(1, Math.floor(waveNumber || 1));
    const composition = buildWaveComposition(this.waveNumber);
    this.spawnQueue = composition;
    this.totalWaveEnemies = composition.length;
    this.spawnTimer = 0.15;

    // Immediately bring in the initial squad (staggered slightly so they populate cleanly).
    const initialCount = Math.min(4, this.spawnQueue.length, MAX_ACTIVE_ENEMIES - this.getAliveCount());
    for (let i = 0; i < initialCount; i++) {
      this._spawnNextFromQueue(this.lastPlayerPos, this.lastPlayerEyePos);
    }
    this.spawnTimer = 0.9;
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

  _spawnNextFromQueue(playerFeetPos, playerEyePos) {
    if (this.spawnQueue.length === 0) return null;
    const typeId = this.spawnQueue.shift();
    const typeDef = ENEMY_TYPES[typeId] || ENEMY_TYPES.rifleman;
    const spawn = this._pickSpawnPoint(playerFeetPos, playerEyePos);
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

    const enemy = {
      id: enemyId,
      typeId: typeDef.id,
      typeDef,
      alive: true,
      health: typeDef.maxHealth,
      maxHealth: typeDef.maxHealth,
      pos: new THREE.Vector3(startX, startY, startZ),
      vel: new THREE.Vector3(),
      yaw: yawToPlayer,
      aimPitch: 0,
      radius: ENEMY_BASE_RADIUS * (typeDef.scale || 1.0),
      height: ENEMY_BASE_HEIGHT * (typeDef.scale || 1.0),

      state: initialState,
      stateTimer: 0,
      laneSide,
      lanePreference: spawn.lane || 'center',
      hasLos: false,
      muzzleHasLos: false,
      losCheckTimer: Math.random() * 0.1,
      losLostTimer: 0,
      reactionTimer: 0.38 + Math.random() * 0.25,
      spottedPlayer: false,
      lastSeenPos: playerFeetPos ? playerFeetPos.clone() : new THREE.Vector3(0, 0, 0),

      // Navigation
      path: [],
      pathIndex: 0,
      repathTimer: 0.2 + Math.random() * 0.4,
      targetCoverNode: null,
      coverWaitTimer: 0,
      stuckCheckPos: new THREE.Vector3(startX, startY, startZ),
      stuckTimer: 0,
      strafeDir: Math.random() < 0.5 ? -1 : 1,
      strafeTimer: 1.2 + Math.random() * 1.4,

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
      deathFallDir: Math.random() < 0.5 ? 1 : -1,
      deathPitchDir: -1,

      model,
    };

    this.enemies.push(enemy);
    this.enemiesById.set(enemyId, enemy);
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
    const meshes = [];
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.alive) continue;
      const list = e.model.hitMeshes;
      for (let j = 0; j < list.length; j++) {
        meshes.push(list[j]);
      }
    }
    return meshes;
  }

  getAliveCount() {
    let count = 0;
    for (let i = 0; i < this.enemies.length; i++) {
      if (this.enemies[i].alive) count++;
    }
    return count;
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
      const firing = nowSec - e.lastFiredSec <= RADAR_FIRE_WINDOW_SEC;
      if (uavActive || firing) {
        blips.push({
          x: e.pos.x,
          z: e.pos.z,
          firing,
          type: e.typeId,
        });
      }
    }
    return blips;
  }

  getClusterCenter() {
    const alive = this.enemies.filter((e) => e.alive);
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

  damageEnemy(enemyId, damage, hitbox = 'torso', hitPoint = null, _weaponId = null) {
    const enemy = this.enemiesById.get(enemyId);
    if (!enemy || !enemy.alive) return null;

    const dmg = Math.max(0, Number(damage) || 0);
    if (dmg <= 0) return null;

    const isHeadshot = hitbox === 'head';
    enemy.health -= dmg;
    enemy.hpBarTimer = HP_BAR_SHOW_SEC;
    enemy.lastHitBySec = this.elapsedSec;
    enemy.flinchAmount = Math.min(1.0, enemy.flinchAmount + (isHeadshot ? 0.95 : 0.65));

    // Alert enemy immediately toward shooter when hit.
    enemy.spottedPlayer = true;
    enemy.losCheckTimer = 0;
    enemy.reactionTimer = Math.min(enemy.reactionTimer, 0.12);
    if (isFiniteVec3(this.lastPlayerPos)) {
      enemy.lastSeenPos.copy(this.lastPlayerPos);
    }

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
      this._killEnemy(enemy, isHeadshot);
    } else {
      // Tactical suppression: when hurt below 65% HP, seek cover (unless rusher charging close).
      const canSeekCover =
        enemy.typeId !== 'rusher' || distXZ(enemy.pos.x, enemy.pos.z, this.lastPlayerPos.x, this.lastPlayerPos.z) > 10;
      if (
        canSeekCover &&
        hpRatio < 0.65 &&
        enemy.state !== AI_STATE.TAKE_COVER &&
        enemy.state !== AI_STATE.RELOAD
      ) {
        const cover = this._findBestCoverNode(enemy, this.lastPlayerPos);
        if (cover) {
          enemy.targetCoverNode = cover;
          enemy.state = AI_STATE.TAKE_COVER;
          enemy.coverWaitTimer = 1.4 + Math.random() * 0.9;
          this._planPathTo(enemy, cover.x, cover.y || 0, cover.z);
        }
      }
    }

    return {
      killed,
      isHeadshot,
      enemyType: enemy.typeId,
      enemyName: enemy.typeDef.name,
      scoreValue: enemy.typeDef.scoreValue,
      position: resultPos,
    };
  }

  damageInRadius(centerVec3, radius, maxDamage, _sourceLabel = 'explosion') {
    if (!isFiniteVec3(centerVec3) || !Number.isFinite(radius) || radius <= 0) return [];
    const results = [];
    const rayMeshes = this.mapData.raycastMeshes || [];
    _tmpVecE.set(centerVec3.x, centerVec3.y + 0.35, centerVec3.z);

    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.alive) continue;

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

      const res = this.damageEnemy(e.id, dmg, 'torso', _tmpVecA, _sourceLabel);
      if (res) {
        results.push({
          enemyId: e.id,
          killed: res.killed,
          isHeadshot: false,
          enemyName: res.enemyName,
          scoreValue: res.scoreValue,
          position: res.position,
        });
      }
    }
    return results;
  }

  _killEnemy(enemy, isHeadshot) {
    enemy.alive = false;
    enemy.health = 0;
    enemy.state = AI_STATE.DEAD;
    enemy.deathTimer = 0;
    enemy.deathFallDir = Math.random() < 0.5 ? -1 : 1;
    enemy.deathPitchDir = isHeadshot ? -1 : (Math.random() < 0.7 ? -1 : 1);
    enemy.model.muzzleFlashGroup.visible = false;
    enemy.model.hpGroup.visible = false;
    if (enemy.model.laserMesh) enemy.model.laserMesh.visible = false;
    if (enemy.model.glintMesh) enemy.model.glintMesh.visible = false;

    // Disable hitboxes immediately so dead bodies never absorb shots.
    for (const mesh of enemy.model.hitMeshes) {
      mesh.userData = { enemyId: enemy.id, hitbox: null, surface: SURFACE_TYPES.FLESH };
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

  update(dt, elapsedSec, playerFeetPos, playerEyePos, onPlayerDamaged, playerYaw = null) {
    const safeDt = Math.min(Math.max(Number(dt) || 0, 0), 0.1);
    if (safeDt <= 0) return;

    this.elapsedSec = Number.isFinite(elapsedSec) ? elapsedSec : this.elapsedSec + safeDt;
    if (!isFiniteVec3(playerFeetPos) || !isFiniteVec3(playerEyePos)) return;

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

    // Trickle reinforcements smoothly so active count stays capped at MAX_ACTIVE_ENEMIES
    if (this.spawnQueue.length > 0 && this.getAliveCount() < MAX_ACTIVE_ENEMIES) {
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
        if (enemy.deathTimer >= BODY_PERSIST_SEC + BODY_SINK_SEC) {
          toRemove.push(enemy);
        }
        continue;
      }

      this._updateAliveEnemy(enemy, safeDt, playerFeetPos, playerEyePos, onPlayerDamaged, playerYaw);
    }

    // Clean up fully expired corpses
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
    // Ease-out collapse with slight bounce settle
    const eased = 1 - Math.pow(1 - t, 3);
    const bounce = t > 0.72 ? Math.sin(((t - 0.72) / 0.28) * Math.PI) * 0.08 : 0;

    enemy.model.bodyPivot.rotation.x = enemy.deathPitchDir * (eased * (Math.PI * 0.48) - bounce);
    enemy.model.bodyPivot.rotation.z = enemy.deathFallDir * eased * 0.26;
    enemy.model.bodyPivot.position.y = lerp(0, 0.14, eased);
    enemy.model.torsoPivot.rotation.x = lerp(enemy.model.torsoPivot.rotation.x, 0, dt * 8);
    enemy.model.leftLeg.hipPivot.rotation.x = lerp(enemy.model.leftLeg.hipPivot.rotation.x, 0.18, dt * 8);
    enemy.model.rightLeg.hipPivot.rotation.x = lerp(enemy.model.rightLeg.hipPivot.rotation.x, -0.1, dt * 8);

    // Sink smoothly into ground after persist duration
    if (enemy.deathTimer > BODY_PERSIST_SEC) {
      const sinkT = clamp((enemy.deathTimer - BODY_PERSIST_SEC) / BODY_SINK_SEC, 0, 1);
      enemy.model.root.position.y = enemy.pos.y - sinkT * 1.15;
    }
  }

  _updateAliveEnemy(enemy, dt, playerFeetPos, playerEyePos, onPlayerDamaged, playerYaw) {
    enemy.stateTimer += dt;
    enemy.repathTimer -= dt;
    enemy.strafeTimer -= dt;
    if (enemy.strafeTimer <= 0) {
      enemy.strafeDir = -enemy.strafeDir;
      enemy.strafeTimer = 1.1 + Math.random() * 1.6;
    }

    const scale = enemy.typeDef.scale || 1.0;
    const eyeY = enemy.pos.y + ENEMY_EYE_OFFSET * scale - enemy.crouchAmount * 0.32;
    const shoulderY = enemy.pos.y + ENEMY_SHOULDER_OFFSET * scale - enemy.crouchAmount * 0.28;
    _tmpVecA.set(enemy.pos.x, eyeY, enemy.pos.z);

    const dToPlayer = distXZ(enemy.pos.x, enemy.pos.z, playerFeetPos.x, playerFeetPos.z);
    const inSightRange = dToPlayer <= Math.max(enemy.typeDef.range * 1.25, 60);
    const rayMeshes = this.mapData.raycastMeshes || [];

    // Stagger routine LOS raycasts to ~10 Hz per enemy; fresh checks run on alerts & shots.
    enemy.losCheckTimer -= dt;
    if (!inSightRange) {
      enemy.hasLos = false;
      enemy.muzzleHasLos = false;
    } else if (enemy.losCheckTimer <= 0) {
      enemy.losCheckTimer = 0.095 + Math.random() * 0.025;
      enemy.hasLos = hasLineOfSight(_tmpVecA, playerEyePos, rayMeshes);
      if (enemy.hasLos) {
        _tmpVecE.set(enemy.pos.x, Math.max(shoulderY, enemy.pos.y + ENEMY_SHOULDER_OFFSET * scale * 0.92), enemy.pos.z);
        enemy.muzzleHasLos = hasLineOfSight(_tmpVecE, playerEyePos, rayMeshes);
      } else {
        enemy.muzzleHasLos = false;
      }
    }
    const losNow = enemy.hasLos;

    if (losNow) {
      enemy.losLostTimer = 0;
      enemy.lastSeenPos.copy(playerFeetPos);
      if (!enemy.spottedPlayer) {
        enemy.spottedPlayer = true;
        enemy.reactionTimer = 0.35 + Math.random() * 0.3;
      } else {
        enemy.reactionTimer = Math.max(0, enemy.reactionTimer - dt);
      }
    } else {
      enemy.losLostTimer += dt;
      if (enemy.losLostTimer > 3.5) {
        enemy.spottedPlayer = false;
      }
    }

    // State transitions & desired movement velocity
    let moveX = 0;
    let moveZ = 0;
    let targetCrouch = 0;
    let wantsToAimAtPlayer = losNow;
    const ideal = getIdealRange(enemy.typeDef);

    if (enemy.state === AI_STATE.RELOAD) {
      enemy.reloadTimer -= dt;
      targetCrouch = 0.65;
      wantsToAimAtPlayer = false;

      if (enemy.targetCoverNode) {
        const move = this._followPathStep(enemy, enemy.typeDef.speed * 0.85, dt);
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
          const move = this._followPathStep(enemy, enemy.typeDef.speed * 1.05, dt);
          moveX = move.x;
          moveZ = move.z;
        } else {
          // Arrived at cover: crouch, recover, then peek high enough to clear waist-high cover!
          targetCrouch = cover.crouchCover === false ? 0.22 : 0.72;
          enemy.coverWaitTimer -= dt;
          wantsToAimAtPlayer = true;
          if (losNow && enemy.coverWaitTimer < 0.85 && dToPlayer <= enemy.typeDef.range) {
            targetCrouch = 0.12;
            if (enemy.crouchAmount <= 0.24) {
              this._handleCombatFire(enemy, dt, _tmpVecA, playerEyePos, dToPlayer, onPlayerDamaged, playerYaw);
            }
          }
          if (enemy.coverWaitTimer <= 0 || dToPlayer < 6.0) {
            enemy.targetCoverNode = null;
            enemy.losCheckTimer = 0;
            enemy.state = losNow ? AI_STATE.ENGAGE : AI_STATE.ADVANCE;
            enemy.stateTimer = 0;
          }
        }
      }
    } else if (enemy.state === AI_STATE.FLANK) {
      if (enemy.repathTimer <= 0 || enemy.path.length === 0) {
        const flankTarget = this._findFlankTarget(enemy, playerFeetPos);
        this._planPathTo(enemy, flankTarget.x, flankTarget.y, flankTarget.z);
        enemy.repathTimer = 2.4 + Math.random() * 0.9;
      }

      const move = this._followPathStep(enemy, enemy.typeDef.speed * 1.08, dt);
      moveX = move.x;
      moveZ = move.z;

      // Switch to engage once close with clear LOS or flank completes
      if (
        (losNow && dToPlayer <= enemy.typeDef.range * 0.82 && enemy.reactionTimer <= 0) ||
        enemy.pathIndex >= enemy.path.length ||
        enemy.stateTimer > 5.0
      ) {
        enemy.state = losNow ? AI_STATE.ENGAGE : AI_STATE.ADVANCE;
        enemy.stateTimer = 0;
      } else if (losNow && enemy.typeId === 'rusher' && dToPlayer <= enemy.typeDef.range) {
        // Rushers can fire on the move while closing!
        this._handleCombatFire(enemy, dt, _tmpVecA, playerEyePos, dToPlayer, onPlayerDamaged, playerYaw);
      }
    } else if (enemy.state === AI_STATE.ADVANCE) {
      if (enemy.typeId === 'marksman' && enemy.repathTimer <= 0) {
        const vantage = this._findMarksmanVantageNode(enemy, playerFeetPos);
        if (vantage) {
          this._planPathTo(enemy, vantage.x, vantage.y || 0, vantage.z);
        } else {
          this._planPathTo(enemy, enemy.lastSeenPos.x, enemy.lastSeenPos.y, enemy.lastSeenPos.z);
        }
        enemy.repathTimer = 3.0 + Math.random() * 1.0;
      } else if (enemy.repathTimer <= 0 || enemy.path.length === 0) {
        this._planPathTo(enemy, enemy.lastSeenPos.x, enemy.lastSeenPos.y, enemy.lastSeenPos.z);
        enemy.repathTimer = 1.4 + Math.random() * 0.6;
      }

      const move = this._followPathStep(enemy, enemy.typeDef.speed, dt);
      moveX = move.x;
      moveZ = move.z;

      if (losNow && dToPlayer <= enemy.typeDef.range * 0.96) {
        enemy.state = AI_STATE.ENGAGE;
        enemy.stateTimer = 0;
      }
    } else {
      // ENGAGE state
      if (!losNow && enemy.losLostTimer > 1.7) {
        enemy.state =
          enemy.typeId === 'rusher' && Math.random() < 0.6
            ? AI_STATE.FLANK
            : AI_STATE.ADVANCE;
        enemy.repathTimer = 0;
        enemy.stateTimer = 0;
      } else {
        const dirX = (playerFeetPos.x - enemy.pos.x) / (dToPlayer || 1);
        const dirZ = (playerFeetPos.z - enemy.pos.z) / (dToPlayer || 1);
        const strafeX = -dirZ * enemy.strafeDir;
        const strafeZ = dirX * enemy.strafeDir;

        // Rise to peek height whenever eye LOS sees the player over waist-high cover
        const needPeek = losNow && !enemy.muzzleHasLos;

        if (enemy.typeId === 'rusher') {
          if (dToPlayer > ideal.min) {
            moveX = (dirX * 0.8 + strafeX * 0.55) * enemy.typeDef.speed;
            moveZ = (dirZ * 0.8 + strafeZ * 0.55) * enemy.typeDef.speed;
          } else {
            moveX = strafeX * enemy.typeDef.speed * 0.85;
            moveZ = strafeZ * enemy.typeDef.speed * 0.85;
          }
        } else if (enemy.typeId === 'marksman') {
          targetCrouch = needPeek ? 0.12 : 0.24;
          if (dToPlayer < ideal.min * 0.72) {
            // Back up slightly to keep sniper distance
            moveX = (-dirX * 0.7 + strafeX * 0.35) * enemy.typeDef.speed;
            moveZ = (-dirZ * 0.7 + strafeZ * 0.35) * enemy.typeDef.speed;
          } else {
            moveX = strafeX * enemy.typeDef.speed * 0.28;
            moveZ = strafeZ * enemy.typeDef.speed * 0.28;
          }
        } else {
          if (needPeek) targetCrouch = 0.12;
          // Rifleman & Heavy tactical spacing + combat strafe
          if (dToPlayer > ideal.max) {
            moveX = (dirX * 0.72 + strafeX * 0.42) * enemy.typeDef.speed;
            moveZ = (dirZ * 0.72 + strafeZ * 0.42) * enemy.typeDef.speed;
          } else if (dToPlayer < ideal.min) {
            moveX = (-dirX * 0.5 + strafeX * 0.6) * enemy.typeDef.speed * 0.8;
            moveZ = (-dirZ * 0.5 + strafeZ * 0.6) * enemy.typeDef.speed * 0.8;
          } else {
            moveX = strafeX * enemy.typeDef.speed * (enemy.typeId === 'heavy' ? 0.36 : 0.6);
            moveZ = strafeZ * enemy.typeDef.speed * (enemy.typeId === 'heavy' ? 0.36 : 0.6);
          }
        }

        if (losNow && dToPlayer <= enemy.typeDef.range) {
          this._handleCombatFire(enemy, dt, _tmpVecA, playerEyePos, dToPlayer, onPlayerDamaged, playerYaw);
        }
      }
    }

    // Soft separation from nearby squadmates so enemies never clump onto a single point
    let sepX = 0;
    let sepZ = 0;
    for (let j = 0; j < this.enemies.length; j++) {
      const other = this.enemies[j];
      if (!other.alive || other.id === enemy.id) continue;
      const sx = enemy.pos.x - other.pos.x;
      const sz = enemy.pos.z - other.pos.z;
      const sd = Math.hypot(sx, sz);
      const minSep = enemy.radius + other.radius + 0.55;
      if (sd > 0.001 && sd < minSep) {
        const push = ((minSep - sd) / minSep) * 2.4;
        sepX += (sx / sd) * push;
        sepZ += (sz / sd) * push;
      }
    }
    moveX += sepX;
    moveZ += sepZ;

    // Anti-stuck check when navigating OR strafing in ENGAGE
    const wantsToMove = Math.hypot(moveX, moveZ) > 0.65;
    if (
      wantsToMove &&
      (enemy.state === AI_STATE.ADVANCE ||
        enemy.state === AI_STATE.FLANK ||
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
            if (enemy.pathIndex < enemy.path.length - 1) {
              enemy.pathIndex++;
            } else {
              enemy.path = [];
            }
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
    const maxSpd = enemy.typeDef.speed * 1.25;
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

    // Smooth facing rotation
    let desiredYaw = enemy.yaw;
    if (wantsToAimAtPlayer) {
      desiredYaw = Math.atan2(playerFeetPos.x - enemy.pos.x, playerFeetPos.z - enemy.pos.z);
    } else if (Math.hypot(enemy.vel.x, enemy.vel.z) > 0.35) {
      desiredYaw = Math.atan2(enemy.vel.x, enemy.vel.z);
    }
    enemy.yaw = dampAngle(enemy.yaw, desiredYaw, wantsToAimAtPlayer ? 9.5 : 7.0, dt);

    // Pitch aim smoothly toward player eye height when engaging
    const targetPitch = wantsToAimAtPlayer
      ? clamp(-Math.atan2(playerEyePos.y - eyeY, Math.max(0.5, dToPlayer)), -0.58, 0.58)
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

    // Update marksman laser sight telegraph when actively aiming a shot
    this._updateMarksmanLaser(enemy, losNow, dToPlayer, playerEyePos);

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

  _handleCombatFire(enemy, dt, enemyEyePos, playerEyePos, distToPlayer, onPlayerDamaged, playerYaw) {
    if (enemy.reactionTimer > 0) return;

    // Start reload when magazine runs empty
    if (enemy.ammo <= 0) {
      enemy.state = AI_STATE.RELOAD;
      enemy.reloadTimer = enemy.reloadTime;
      enemy.burstRemaining = 0;
      enemy.sniperChargeTimer = 0;
      const cover = this._findBestCoverNode(enemy, this.lastPlayerPos);
      enemy.targetCoverNode = cover;
      if (cover) {
        this._planPathTo(enemy, cover.x, cover.y || 0, cover.z);
      }
      return;
    }

    // Marksman telegraphs laser before taking a high-damage precision shot
    if (enemy.typeId === 'marksman') {
      enemy.burstCooldownTimer -= dt;
      if (enemy.burstCooldownTimer > 0) {
        enemy.sniperChargeTimer = 0;
        return;
      }
      enemy.sniperChargeTimer += dt;
      const telegraphDuration = 0.72 + Math.max(0, 0.25 - this.waveNumber * 0.02);
      if (enemy.sniperChargeTimer < telegraphDuration) {
        return;
      }
      enemy.sniperChargeTimer = 0;
      enemy.burstCooldownTimer = enemy.typeDef.burstCooldown * (0.9 + Math.random() * 0.25);
      this._fireShot(enemy, enemyEyePos, playerEyePos, distToPlayer, onPlayerDamaged, playerYaw);
      return;
    }

    // Standard controlled burst logic for rifleman, rusher, heavy
    if (enemy.burstRemaining <= 0) {
      enemy.burstCooldownTimer -= dt;
      if (enemy.burstCooldownTimer <= 0) {
        enemy.burstRemaining = Math.min(enemy.ammo, enemy.typeDef.burstCount || 3);
        enemy.fireTimer = 0;
      }
      return;
    }

    enemy.fireTimer -= dt;
    if (enemy.fireTimer <= 0) {
      this._fireShot(enemy, enemyEyePos, playerEyePos, distToPlayer, onPlayerDamaged, playerYaw);
      enemy.burstRemaining--;
      enemy.fireTimer = 1 / Math.max(0.5, enemy.typeDef.fireRate || 4);
      if (enemy.burstRemaining <= 0) {
        enemy.burstCooldownTimer =
          (enemy.typeDef.burstCooldown || 1.3) * (0.85 + Math.random() * 0.35);
      }
    }
  }

  _fireShot(enemy, _enemyEyePos, playerEyePos, distToPlayer, onPlayerDamaged, playerYaw) {
    // Get world-space muzzle position first so we verify true muzzle clearance over cover.
    enemy.model.root.updateMatrixWorld(true);
    enemy.model.muzzleAnchor.getWorldPosition(_tmpVecB);

    const rayMeshes = this.mapData.raycastMeshes || [];
    if (rayMeshes.length > 0 && !hasLineOfSight(_tmpVecB, playerEyePos, rayMeshes)) {
      enemy.muzzleHasLos = false;
      enemy.losCheckTimer = 0;
      return;
    }

    enemy.muzzleHasLos = true;
    enemy.ammo = Math.max(0, enemy.ammo - 1);
    enemy.lastFiredSec = this.elapsedSec;
    enemy.gunKick = 1.0;

    // Pop muzzle flash with fresh random rotation/scale
    enemy.muzzleFlashTimer = 0.06;
    enemy.model.muzzleFlashGroup.visible = true;
    enemy.model.muzzleFlashGroup.rotation.z = Math.random() * Math.PI * 2;
    const fScale =
      (enemy.typeId === 'marksman' ? 1.5 : enemy.typeId === 'heavy' ? 1.35 : 1.05) *
      (0.85 + Math.random() * 0.38);
    enemy.model.muzzleFlashGroup.scale.setScalar(fScale);

    // Calculate fair hit probability based on weapon accuracy, distance, and player dodge state
    const distFactor = clamp(1 - Math.max(0, distToPlayer - 8) / (enemy.typeDef.range * 1.15), 0.32, 1.0);
    let dodgeFactor = 1.0;
    if (this.playerMoveSpeed > 7.4) {
      dodgeFactor = 0.56; // sprinting or sliding
    } else if (this.playerMoveSpeed > 4.0) {
      dodgeFactor = 0.78; // strafing/walking
    } else if (this.playerMoveSpeed > 1.2) {
      dodgeFactor = 0.9;
    }
    if (this.playerAirborne) {
      dodgeFactor *= 0.72;
    }
    // Slight ramp in difficulty across waves without feeling unfair
    const waveAccMult = 1 + Math.min(0.18, Math.max(0, this.waveNumber - 1) * 0.025);
    const hitChance = clamp(enemy.typeDef.accuracy * distFactor * dodgeFactor * waveAccMult, 0.12, 0.88);
    const didHit = Math.random() < hitChance;

    // Compute tracer endpoint (near miss offset when missing so gunfights feel intense!)
    _tmpVecC.copy(playerEyePos);
    if (!didHit) {
      const spread = 0.45 + Math.min(1.6, distToPlayer * 0.035);
      _tmpVecC.x += (Math.random() < 0.5 ? -1 : 1) * (0.28 + Math.random() * spread);
      _tmpVecC.y += (Math.random() - 0.5) * spread * 0.9;
      _tmpVecC.z += (Math.random() < 0.5 ? -1 : 1) * (0.28 + Math.random() * spread);
    } else {
      _tmpVecC.y -= 0.14;
    }

    if (this.vfxManager) {
      const tracerColor =
        enemy.typeId === 'marksman' ? 0xff9f43 : enemy.typeId === 'heavy' ? 0xffb347 : 0xffd27a;
      const thickness = enemy.typeId === 'marksman' ? 1.5 : enemy.typeId === 'heavy' ? 1.3 : 1.0;
      this.vfxManager.spawnTracer(_tmpVecB, _tmpVecC, tracerColor, thickness);
      if (typeof this.vfxManager.spawnMuzzleSmoke === 'function') {
        _tmpVecD.subVectors(_tmpVecC, _tmpVecB).normalize();
        this.vfxManager.spawnMuzzleSmoke(_tmpVecB, _tmpVecD);
      }
    }

    if (this.soundEngine && typeof this.soundEngine.playGunshot === 'function') {
      let pan = 0;
      if (Number.isFinite(playerYaw)) {
        const dx = _tmpVecB.x - playerEyePos.x;
        const dz = _tmpVecB.z - playerEyePos.z;
        const rightX = Math.cos(playerYaw);
        const rightZ = -Math.sin(playerYaw);
        const invD = 1 / Math.max(0.5, Math.hypot(dx, dz));
        pan = clamp((dx * rightX + dz * rightZ) * invD, -0.95, 0.95);
      }
      this.soundEngine.playGunshot(getWeaponSoundId(enemy.typeId), distToPlayer, pan);
    }

    if (didHit && typeof onPlayerDamaged === 'function') {
      const dmg = Math.max(1, Math.round(enemy.typeDef.damage * (0.85 + Math.random() * 0.25)));
      _tmpHitOrigin.copy(_tmpVecB);
      onPlayerDamaged(dmg, _tmpHitOrigin);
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
    m.root.position.copy(enemy.pos);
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
