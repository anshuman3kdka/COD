import * as THREE from 'three';
import { ENEMY_TYPES, SURFACE_TYPES } from './config.js';

/**
 * Single source of truth for standardized humanoid bot dimensions (in meters).
 * All future skins, outfits, attachments, and GLTF/GLB swaps target these proportions.
 * Local coordinate convention: +Y up, +Z forward, +X character's left, -X character's right.
 * Ground contact plane is exact y = 0.000 at boot sole bottom.
 */
export const HUMANOID_SPEC = Object.freeze({
  totalHeight: 1.82,
  eyeHeight: 1.64,
  shoulderHeight: 1.48,
  capsuleRadius: 0.38,
  footHeight: 0.09,
  shinLength: 0.43,
  thighLength: 0.44,
  hipY: 0.96, // footHeight + shinLength + thighLength = 0.09 + 0.43 + 0.44
  hipHalfWidth: 0.115,
  heavyHipHalfWidth: 0.138,
  spineOffsetY: 0.04, // relative to hips
  spineLength: 0.50,
  shoulderHalfWidth: 0.235,
  heavyShoulderHalfWidth: 0.285,
  upperArmLength: 0.29,
  forearmLength: 0.27,
  headCenterOffsetY: 0.70, // relative to spine origin (world y = 0.96 + 0.04 + 0.70 = 1.70, crown ~1.82)
  hpBarY: 2.24,
  nameTagOffsetY: 0.34,
  heelBackOffset: 0.065,
  toeFrontOffset: 0.135,
});

const SOCKET_HITBOX_MAP = Object.freeze({
  head: 'head',
  chest: 'torso',
  back: 'torso',
  pelvis: 'torso',
  leftShoulder: 'torso',
  rightShoulder: 'torso',
  leftThigh: 'limb',
  rightThigh: 'limb',
  leftShin: 'limb',
  rightShin: 'limb',
  leftForearm: 'limb',
  rightForearm: 'limb',
  leftHand: 'limb',
  rightHand: 'limb',
  weapon: null,
});

const MATERIAL_SLOTS = [
  'uniform',
  'armor',
  'helmet',
  'gear',
  'knee',
  'glove',
  'skin',
  'boot',
  'visor',
  'visorGlow',
  'accent',
];

/**
 * Builds shared geometries, base materials, class/team palettes, and VFX materials
 * reused across all soldier rigs.
 */
export function createSharedRigAssets(textureLib) {
  const lib = textureLib?.materials || {};

  const geoms = {
    // Pelvis, abdomen & tapered athletic torso
    pelvis: new THREE.BoxGeometry(0.31, 0.15, 0.21),
    beltBuckle: new THREE.BoxGeometry(0.085, 0.058, 0.04),
    abdomen: new THREE.BoxGeometry(0.30, 0.17, 0.19),
    chest: new THREE.BoxGeometry(0.38, 0.38, 0.22),
    plateFront: new THREE.BoxGeometry(0.29, 0.32, 0.06),
    plateBack: new THREE.BoxGeometry(0.27, 0.32, 0.06),
    pack: new THREE.BoxGeometry(0.24, 0.29, 0.115),
    pouch: new THREE.BoxGeometry(0.072, 0.105, 0.052),
    heavyCollar: new THREE.CylinderGeometry(0.18, 0.21, 0.10, 8),
    shoulderPad: new THREE.BoxGeometry(0.145, 0.105, 0.185),
    heavyShoulderPad: new THREE.BoxGeometry(0.20, 0.165, 0.24),
    shoulderAccent: new THREE.BoxGeometry(0.025, 0.055, 0.13),
    neck: new THREE.CylinderGeometry(0.068, 0.078, 0.11, 8),

    // Head & tactical helmet
    head: new THREE.SphereGeometry(0.135, 12, 10),
    jawMask: new THREE.BoxGeometry(0.18, 0.095, 0.115),
    earCup: new THREE.BoxGeometry(0.052, 0.095, 0.085),
    helmetShell: new THREE.SphereGeometry(0.166, 12, 9, 0, Math.PI * 2, 0, Math.PI * 0.58),
    helmetRim: new THREE.CylinderGeometry(0.169, 0.175, 0.032, 12, 1, true),
    nvgMount: new THREE.BoxGeometry(0.062, 0.056, 0.038),
    chinstrap: new THREE.BoxGeometry(0.235, 0.022, 0.022),
    visor: new THREE.BoxGeometry(0.21, 0.064, 0.076),
    visorGlowStrip: new THREE.BoxGeometry(0.18, 0.026, 0.02),

    // Arms matching HUMANOID_SPEC.upperArmLength (0.29) & forearmLength (0.27)
    upperArm: new THREE.CylinderGeometry(0.062, 0.052, 0.29, 8),
    forearm: new THREE.CylinderGeometry(0.052, 0.043, 0.27, 8),
    elbowPad: new THREE.BoxGeometry(0.08, 0.08, 0.08),
    glove: new THREE.BoxGeometry(0.068, 0.078, 0.088),

    // Legs matching HUMANOID_SPEC.thighLength (0.44), shinLength (0.43), footHeight (0.09)
    thigh: new THREE.CylinderGeometry(0.088, 0.070, 0.44, 8),
    thighPouch: new THREE.BoxGeometry(0.052, 0.135, 0.105),
    kneePad: new THREE.BoxGeometry(0.092, 0.095, 0.072),
    shin: new THREE.CylinderGeometry(0.070, 0.052, 0.43, 8),
    bootAnkle: new THREE.CylinderGeometry(0.056, 0.058, 0.065, 8),
    bootUpper: new THREE.BoxGeometry(0.112, 0.062, 0.175),
    bootToe: new THREE.BoxGeometry(0.104, 0.046, 0.078),
    bootSole: new THREE.BoxGeometry(0.120, 0.028, 0.245),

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

    // World-space floating health bar
    hpBg: new THREE.PlaneGeometry(0.68, 0.095),
    hpFill: new THREE.PlaneGeometry(0.62, 0.058),
  };

  const sharedMats = {
    skinDark: new THREE.MeshStandardMaterial({ color: 0x4a3d34, roughness: 0.86, metalness: 0.04 }),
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
    accentNeutral: new THREE.MeshStandardMaterial({
      color: 0x8a8272,
      roughness: 0.52,
      metalness: 0.28,
    }),
    boot: new THREE.MeshStandardMaterial({ color: 0x22201d, roughness: 0.84, metalness: 0.08 }),
  };

  const teamMats = {
    alpha: {
      uniform: new THREE.MeshStandardMaterial({ color: 0x334e68, roughness: 0.78, metalness: 0.14 }),
      armor: new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.56, metalness: 0.32 }),
      helmet: new THREE.MeshStandardMaterial({ color: 0x244c75, roughness: 0.44, metalness: 0.36 }),
      accent: new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0c4a6e, emissiveIntensity: 0.5, roughness: 0.4, metalness: 0.3 }),
    },
    bravo: {
      uniform: new THREE.MeshStandardMaterial({ color: 0x5c473e, roughness: 0.82, metalness: 0.10 }),
      armor: new THREE.MeshStandardMaterial({ color: 0x452222, roughness: 0.60, metalness: 0.28 }),
      helmet: new THREE.MeshStandardMaterial({ color: 0x6b2c26, roughness: 0.48, metalness: 0.30 }),
      accent: new THREE.MeshStandardMaterial({ color: 0xe05246, emissive: 0x5c1814, emissiveIntensity: 0.4, roughness: 0.42, metalness: 0.28 }),
    },
  };

  const classMats = {};
  for (const [id, def] of Object.entries(ENEMY_TYPES)) {
    const uniformColor = new THREE.Color(def.primaryColor).offsetHSL(0, 0.02, 0.05);
    const armorColor = new THREE.Color(def.accentColor).offsetHSL(0, 0.02, 0.03);
    classMats[id] = {
      uniform: new THREE.MeshStandardMaterial({
        color: uniformColor,
        roughness: 0.82,
        metalness: 0.08,
      }),
      armor: new THREE.MeshStandardMaterial({
        color: armorColor,
        roughness: 0.64,
        metalness: id === 'heavy' || id === 'boss' ? 0.42 : 0.22,
      }),
      helmet: new THREE.MeshStandardMaterial({
        color: armorColor.clone().multiplyScalar(0.95),
        roughness: 0.5,
        metalness: 0.3,
      }),
      accent: new THREE.MeshStandardMaterial({
        color: armorColor.clone().offsetHSL(0, 0.08, 0.14),
        roughness: 0.48,
        metalness: 0.28,
      }),
    };
  }

  const muzzleFlashMat = new THREE.MeshBasicMaterial({
    color: 0xffe4a0,
    transparent: true,
    opacity: 1.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });

  const laserMat = new THREE.MeshBasicMaterial({
    color: 0xff2b20,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });

  const glintMat = new THREE.MeshBasicMaterial({
    color: 0xff7052,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });

  return {
    geoms,
    sharedMats,
    classMats,
    teamMats,
    muzzleFlashMat,
    laserMat,
    glintMat,
  };
}

function registerSlotMesh(slotMeshes, slot, mesh) {
  if (!slotMeshes[slot]) slotMeshes[slot] = [];
  slotMeshes[slot].push(mesh);
  return mesh;
}

function registerPart(partGroups, name, obj) {
  if (!partGroups[name]) partGroups[name] = [];
  partGroups[name].push(obj);
  return obj;
}

function applyBuildScaleToRig(rig, buildScale) {
  const b = Number.isFinite(buildScale) ? Math.max(0.75, Math.min(1.45, buildScale)) : 1.0;
  rig.buildScale = b;
  // Scale radial torso, armor, limb thickness without altering vertical IK bone lengths
  const heavyFactor = rig.isHeavy ? 1.14 : 1.0;
  if (rig.torsoWidthTargets) {
    for (let i = 0; i < rig.torsoWidthTargets.length; i++) {
      const entry = rig.torsoWidthTargets[i];
      entry.mesh.scale.set(
        entry.baseX * b * (entry.heavyX ? heavyFactor : 1.0),
        entry.baseY,
        entry.baseZ * b * (entry.heavyZ ? heavyFactor : 1.0)
      );
    }
  }
  if (rig.limbRadialTargets) {
    const rb = Math.max(0.82, Math.min(1.32, 1 + (b - 1) * 0.72));
    for (let i = 0; i < rig.limbRadialTargets.length; i++) {
      const entry = rig.limbRadialTargets[i];
      entry.mesh.scale.set(entry.baseX * rb, entry.baseY, entry.baseZ * rb);
    }
  }
}

/**
 * Builds the standardized hierarchical soldier skeleton facing +Z.
 */
export function buildSoldierRig({
  assets,
  scene,
  typeDef,
  enemyId,
  team = 'bravo',
  useTeamMats = false,
  skinDef = null,
}) {
  const g = assets.geoms;
  const m = assets.sharedMats;
  const cm = useTeamMats
    ? (assets.teamMats[team] || assets.teamMats.bravo)
    : (assets.classMats[typeDef.id] || assets.classMats.rifleman);

  const isHeavy = typeDef.id === 'heavy' || typeDef.id === 'boss';
  const isRusher = typeDef.id === 'rusher' || typeDef.id === 'flanker';
  const isMarksman = typeDef.id === 'marksman' || typeDef.id === 'sniper';

  const baseScale = typeDef.scale || 1.0;
  const baseBuildScale = typeDef.buildScale || 1.0;

  const hitMeshes = [];
  const baseHitMeshes = [];
  const slotMeshes = {};
  for (const s of MATERIAL_SLOTS) slotMeshes[s] = [];
  const partGroups = {};
  const torsoWidthTargets = [];
  const limbRadialTargets = [];

  const registerHitMesh = (mesh, hitbox, slot = null) => {
    mesh.userData = {
      enemyId,
      hitbox,
      origHitbox: hitbox,
      surface: SURFACE_TYPES.FLESH,
    };
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    hitMeshes.push(mesh);
    baseHitMeshes.push(mesh);
    if (slot) registerSlotMesh(slotMeshes, slot, mesh);
    return mesh;
  };

  const trackTorsoWidth = (mesh, heavyX = false, heavyZ = false) => {
    torsoWidthTargets.push({
      mesh,
      baseX: mesh.scale.x,
      baseY: mesh.scale.y,
      baseZ: mesh.scale.z,
      heavyX,
      heavyZ,
    });
    return mesh;
  };

  const trackLimbRadial = (mesh) => {
    limbRadialTargets.push({
      mesh,
      baseX: mesh.scale.x,
      baseY: mesh.scale.y,
      baseZ: mesh.scale.z,
    });
    return mesh;
  };

  const root = new THREE.Group();
  root.name = `enemy_${typeDef.id}_${enemyId}`;
  root.scale.setScalar(baseScale);

  // Death fall pivot at floor center
  const bodyPivot = new THREE.Group();
  bodyPivot.name = 'bodyPivot';
  root.add(bodyPivot);

  // True pelvis/COM pivot at exact IK hip height (0.96m)
  const hips = new THREE.Group();
  hips.name = 'hips';
  hips.position.set(0, HUMANOID_SPEC.hipY, 0);
  bodyPivot.add(hips);

  // Pelvis visual group (moves with hips)
  const pelvisGroup = new THREE.Group();
  pelvisGroup.name = 'pelvisGroup';
  hips.add(pelvisGroup);

  const pelvis = registerHitMesh(new THREE.Mesh(g.pelvis, cm.armor), 'torso', 'armor');
  pelvis.position.set(0, 0.02, 0);
  trackTorsoWidth(pelvis, true, true);
  pelvisGroup.add(pelvis);

  const buckle = registerSlotMesh(slotMeshes, 'gear', new THREE.Mesh(g.beltBuckle, m.gunmetal));
  buckle.position.set(0, 0.02, 0.112);
  pelvisGroup.add(buckle);

  const pelvisSocket = new THREE.Object3D();
  pelvisSocket.name = 'socket_pelvis';
  pelvisSocket.position.set(0, 0.02, 0);
  pelvisGroup.add(pelvisSocket);

  // Legs: children of hips so crouch drop, hip yaw & pelvic sway carry both hips naturally
  const hipHalfX = isHeavy ? HUMANOID_SPEC.heavyHipHalfWidth : HUMANOID_SPEC.hipHalfWidth;

  const buildLeg = (sideSign, sideName) => {
    const hipPivot = new THREE.Group();
    hipPivot.name = `${sideName}Hip`;
    hipPivot.position.set(sideSign * hipHalfX, 0, 0);

    const thigh = trackLimbRadial(registerHitMesh(new THREE.Mesh(g.thigh, cm.uniform), 'limb', 'uniform'));
    thigh.position.set(0, -HUMANOID_SPEC.thighLength * 0.5, 0);
    hipPivot.add(thigh);

    const thighPouch = registerSlotMesh(slotMeshes, 'gear', new THREE.Mesh(g.thighPouch, m.gearDark));
    thighPouch.position.set(sideSign * 0.086, -0.22, 0.01);
    thighPouch.castShadow = true;
    hipPivot.add(thighPouch);

    const thighSocket = new THREE.Object3D();
    thighSocket.name = `socket_${sideName}Thigh`;
    thighSocket.position.set(sideSign * 0.08, -0.22, 0);
    hipPivot.add(thighSocket);

    const kneePivot = new THREE.Group();
    kneePivot.name = `${sideName}Knee`;
    kneePivot.position.set(0, -HUMANOID_SPEC.thighLength, 0);
    hipPivot.add(kneePivot);

    const kneePad = registerSlotMesh(slotMeshes, 'knee', new THREE.Mesh(g.kneePad, m.gearDark));
    kneePad.position.set(0, 0.0, 0.06);
    kneePad.castShadow = true;
    kneePivot.add(kneePad);

    const shin = trackLimbRadial(registerHitMesh(new THREE.Mesh(g.shin, cm.uniform), 'limb', 'uniform'));
    shin.position.set(0, -HUMANOID_SPEC.shinLength * 0.5, 0);
    kneePivot.add(shin);

    const shinSocket = new THREE.Object3D();
    shinSocket.name = `socket_${sideName}Shin`;
    shinSocket.position.set(0, -0.22, 0.03);
    kneePivot.add(shinSocket);

    // Dedicated ankle pivot at exact (0, -shinLength, 0) -> y = 0.090m when standing straight
    const anklePivot = new THREE.Group();
    anklePivot.name = `${sideName}Ankle`;
    anklePivot.position.set(0, -HUMANOID_SPEC.shinLength, 0);
    kneePivot.add(anklePivot);

    // Combat boot geometry calibrated so bootSole bottom rests at EXACT local y = -0.090
    const bootAnkle = registerSlotMesh(slotMeshes, 'boot', new THREE.Mesh(g.bootAnkle, m.boot));
    bootAnkle.position.set(0, -0.012, -0.005);
    bootAnkle.castShadow = true;
    anklePivot.add(bootAnkle);

    const bootUpper = registerHitMesh(new THREE.Mesh(g.bootUpper, m.boot), 'limb', 'boot');
    bootUpper.position.set(0, -0.044, 0.032);
    anklePivot.add(bootUpper);

    const bootToe = registerSlotMesh(slotMeshes, 'boot', new THREE.Mesh(g.bootToe, m.boot));
    bootToe.position.set(0, -0.052, 0.118);
    bootToe.castShadow = true;
    anklePivot.add(bootToe);

    // bootSole height = 0.028, center y = -0.076 => bottom = -0.076 - 0.014 = -0.090 (exact ground plane!)
    const bootSole = registerSlotMesh(slotMeshes, 'boot', new THREE.Mesh(g.bootSole, m.boot));
    bootSole.position.set(0, -0.076, 0.042);
    bootSole.castShadow = true;
    bootSole.receiveShadow = true;
    anklePivot.add(bootSole);

    // Exact world-query marker at sole center bottom
    const footSoleAnchor = new THREE.Object3D();
    footSoleAnchor.name = `${sideName}SoleAnchor`;
    footSoleAnchor.position.set(0, -HUMANOID_SPEC.footHeight, 0.04);
    anklePivot.add(footSoleAnchor);

    hips.add(hipPivot);
    return { hipPivot, kneePivot, anklePivot, footSoleAnchor, thighSocket, shinSocket };
  };

  const leftLeg = buildLeg(1, 'left');
  const rightLeg = buildLeg(-1, 'right');

  // Spine (upper torso) child of hips for independent counter-rotation, lean, and flinch
  const spine = new THREE.Group();
  spine.name = 'spine';
  spine.position.set(0, HUMANOID_SPEC.spineOffsetY, 0);
  hips.add(spine);

  const abdomen = registerHitMesh(new THREE.Mesh(g.abdomen, cm.uniform), 'torso', 'uniform');
  abdomen.position.set(0, 0.10, 0);
  trackTorsoWidth(abdomen, true, true);
  spine.add(abdomen);

  const chest = registerHitMesh(new THREE.Mesh(g.chest, cm.uniform), 'torso', 'uniform');
  chest.position.set(0, 0.34, 0);
  chest.scale.set(isHeavy ? 1.14 : 1.0, isHeavy ? 1.04 : 1.0, isHeavy ? 1.16 : 1.0);
  trackTorsoWidth(chest, false, false);
  spine.add(chest);

  const plateFront = registerHitMesh(new THREE.Mesh(g.plateFront, cm.armor), 'torso', 'armor');
  plateFront.position.set(0, 0.33, isHeavy ? 0.132 : 0.108);
  plateFront.scale.set(isHeavy ? 1.16 : 1.0, isHeavy ? 1.05 : 1.0, 1.0);
  trackTorsoWidth(plateFront, false, false);
  registerPart(partGroups, 'plateFront', plateFront);
  spine.add(plateFront);

  const plateBack = registerHitMesh(new THREE.Mesh(g.plateBack, cm.armor), 'torso', 'armor');
  plateBack.position.set(0, 0.33, isHeavy ? -0.132 : -0.108);
  plateBack.scale.set(isHeavy ? 1.16 : 1.0, isHeavy ? 1.05 : 1.0, 1.0);
  trackTorsoWidth(plateBack, false, false);
  registerPart(partGroups, 'plateBack', plateBack);
  spine.add(plateBack);

  const pack = registerSlotMesh(slotMeshes, 'gear', new THREE.Mesh(g.pack, m.gearDark));
  pack.position.set(0, 0.33, isHeavy ? -0.195 : -0.16);
  pack.scale.set(isHeavy ? 1.22 : 0.92, isHeavy ? 1.12 : 0.95, isHeavy ? 1.24 : 0.9);
  pack.castShadow = true;
  registerPart(partGroups, 'pack', pack);
  spine.add(pack);

  // Front tactical mag pouches on plate carrier
  for (let i = -1; i <= 1; i++) {
    const pouch = registerSlotMesh(slotMeshes, 'gear', new THREE.Mesh(g.pouch, m.gearDark));
    pouch.position.set(i * 0.084, 0.22, isHeavy ? 0.174 : 0.144);
    pouch.castShadow = true;
    registerPart(partGroups, 'plateFront', pouch);
    spine.add(pouch);
  }

  if (isHeavy) {
    const collar = registerHitMesh(new THREE.Mesh(g.heavyCollar, cm.armor), 'torso', 'armor');
    collar.position.set(0, 0.56, 0.0);
    spine.add(collar);
  }

  // Shoulder pads & subtle accent strips
  const padGeom = isHeavy ? g.heavyShoulderPad : g.shoulderPad;
  const padOffsetX = isHeavy ? 0.285 : 0.235;
  const accentMat = cm.accent || m.accentNeutral;

  const leftPad = registerHitMesh(new THREE.Mesh(padGeom, cm.armor), 'torso', 'armor');
  leftPad.position.set(padOffsetX, 0.48, 0);
  registerPart(partGroups, 'shoulderPads', leftPad);
  spine.add(leftPad);

  const leftAccent = registerSlotMesh(slotMeshes, 'accent', new THREE.Mesh(g.shoulderAccent, accentMat));
  leftAccent.position.set(padOffsetX + (isHeavy ? 0.098 : 0.072), 0.485, 0);
  registerPart(partGroups, 'shoulderPads', leftAccent);
  spine.add(leftAccent);

  const rightPad = registerHitMesh(new THREE.Mesh(padGeom, cm.armor), 'torso', 'armor');
  rightPad.position.set(-padOffsetX, 0.48, 0);
  registerPart(partGroups, 'shoulderPads', rightPad);
  spine.add(rightPad);

  const rightAccent = registerSlotMesh(slotMeshes, 'accent', new THREE.Mesh(g.shoulderAccent, accentMat));
  rightAccent.position.set(-(padOffsetX + (isHeavy ? 0.098 : 0.072)), 0.485, 0);
  registerPart(partGroups, 'shoulderPads', rightAccent);
  spine.add(rightAccent);

  // Torso attachment sockets for skins
  const chestSocket = new THREE.Object3D();
  chestSocket.name = 'socket_chest';
  chestSocket.position.set(0, 0.34, isHeavy ? 0.165 : 0.14);
  spine.add(chestSocket);

  const backSocket = new THREE.Object3D();
  backSocket.name = 'socket_back';
  backSocket.position.set(0, 0.34, isHeavy ? -0.185 : -0.15);
  spine.add(backSocket);

  const leftShoulderSocket = new THREE.Object3D();
  leftShoulderSocket.name = 'socket_leftShoulder';
  leftShoulderSocket.position.set(padOffsetX, 0.52, 0);
  spine.add(leftShoulderSocket);

  const rightShoulderSocket = new THREE.Object3D();
  rightShoulderSocket.name = 'socket_rightShoulder';
  rightShoulderSocket.position.set(-padOffsetX, 0.52, 0);
  spine.add(rightShoulderSocket);

  const neck = registerSlotMesh(slotMeshes, 'skin', new THREE.Mesh(g.neck, m.skinDark));
  neck.position.set(0, 0.56, 0.01);
  spine.add(neck);

  // Head & tactical combat helmet (center y = 0.96 + 0.04 + 0.70 = 1.70, head crown = 1.83m)
  const headPivot = new THREE.Group();
  headPivot.name = 'headPivot';
  headPivot.position.set(0, HUMANOID_SPEC.headCenterOffsetY, 0.015);
  spine.add(headPivot);

  const headMesh = registerHitMesh(new THREE.Mesh(g.head, m.skinDark), 'head', 'skin');
  headMesh.scale.set(0.96, 1.04, 1.0);
  headPivot.add(headMesh);

  const jawMask = registerHitMesh(new THREE.Mesh(g.jawMask, m.gearDark), 'head', 'gear');
  jawMask.position.set(0, -0.064, 0.072);
  registerPart(partGroups, 'jawMask', jawMask);
  headPivot.add(jawMask);

  // Tactical comms ear cups
  const earL = registerHitMesh(new THREE.Mesh(g.earCup, m.gearDark), 'head', 'gear');
  earL.position.set(0.138, -0.01, -0.01);
  registerPart(partGroups, 'helmet', earL);
  headPivot.add(earL);

  const earR = registerHitMesh(new THREE.Mesh(g.earCup, m.gearDark), 'head', 'gear');
  earR.position.set(-0.138, -0.01, -0.01);
  registerPart(partGroups, 'helmet', earR);
  headPivot.add(earR);

  // Helmet shell + rim + NVG mount + chinstrap
  const helmet = registerHitMesh(new THREE.Mesh(g.helmetShell, cm.helmet), 'head', 'helmet');
  helmet.position.set(0, 0.032, -0.008);
  helmet.scale.set(1.04, 1.02, 1.08);
  registerPart(partGroups, 'helmet', helmet);
  headPivot.add(helmet);

  const helmetRim = registerSlotMesh(slotMeshes, 'gear', new THREE.Mesh(g.helmetRim, m.gearDark));
  helmetRim.position.set(0, 0.042, -0.008);
  helmetRim.scale.set(1.04, 1.0, 1.08);
  registerPart(partGroups, 'helmet', helmetRim);
  headPivot.add(helmetRim);

  const nvgMount = registerSlotMesh(slotMeshes, 'gear', new THREE.Mesh(g.nvgMount, m.gunmetal));
  nvgMount.position.set(0, 0.105, 0.165);
  registerPart(partGroups, 'nvgMount', nvgMount);
  registerPart(partGroups, 'helmet', nvgMount);
  headPivot.add(nvgMount);

  const chinstrap = registerSlotMesh(slotMeshes, 'gear', new THREE.Mesh(g.chinstrap, m.gearDark));
  chinstrap.position.set(0, -0.098, 0.02);
  registerPart(partGroups, 'helmet', chinstrap);
  headPivot.add(chinstrap);

  // Visor / goggles with class/team emissive strip
  const visorFrame = registerHitMesh(new THREE.Mesh(g.visor, m.visorDark), 'head', 'visor');
  visorFrame.position.set(0, 0.026, 0.118);
  registerPart(partGroups, 'visorFrame', visorFrame);
  headPivot.add(visorFrame);

  if (useTeamMats) {
    const stripMat = team === 'alpha' ? m.visorBlue : (isMarksman ? m.visorAmber : m.visorRed);
    const strip = registerSlotMesh(slotMeshes, 'visorGlow', new THREE.Mesh(g.visorGlowStrip, stripMat));
    strip.position.set(0, 0.026, 0.152);
    registerPart(partGroups, 'visorGlow', strip);
    headPivot.add(strip);
  } else if (isRusher || isMarksman || isHeavy) {
    const stripMat = isRusher ? m.visorRed : isMarksman ? m.visorAmber : m.visorHeavy;
    const strip = registerSlotMesh(slotMeshes, 'visorGlow', new THREE.Mesh(g.visorGlowStrip, stripMat));
    strip.position.set(0, 0.026, 0.152);
    strip.scale.set(isHeavy ? 0.85 : 1.0, isHeavy ? 0.65 : 1.0, 1.0);
    registerPart(partGroups, 'visorGlow', strip);
    headPivot.add(strip);
  }

  const headSocket = new THREE.Object3D();
  headSocket.name = 'socket_head';
  headSocket.position.set(0, 0.04, 0);
  headPivot.add(headSocket);

  // Weapon rig mounted on spine right shoulder pocket
  const gunPivot = new THREE.Group();
  gunPivot.name = 'gunPivot';
  gunPivot.position.set(-0.20, 0.38, 0.16);
  spine.add(gunPivot);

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

  const weaponSocket = new THREE.Object3D();
  weaponSocket.name = 'socket_weapon';
  weaponSocket.position.set(0, 0.01, 0.12);
  gunPivot.add(weaponSocket);

  const muzzleTipZ = isRusher ? 0.56 : isMarksman ? 0.96 : 0.72;
  const muzzleAnchor = new THREE.Object3D();
  muzzleAnchor.position.set(0, 0.02, muzzleTipZ);
  gunPivot.add(muzzleAnchor);

  const muzzleFlashGroup = new THREE.Group();
  muzzleFlashGroup.position.set(0, 0, 0.08);
  muzzleFlashGroup.visible = false;
  const flashMat = assets.muzzleFlashMat.clone();
  const fp1 = new THREE.Mesh(g.muzzleFlashPlane, flashMat);
  const fp2 = new THREE.Mesh(g.muzzleFlashCore, flashMat);
  fp2.rotation.y = Math.PI / 2;
  fp2.rotation.z = Math.PI / 2;
  fp2.position.z = 0.09;
  const fp3 = new THREE.Mesh(g.muzzleFlashPlane, flashMat);
  fp3.rotation.y = Math.PI / 4;
  muzzleFlashGroup.add(fp1, fp2, fp3);
  muzzleAnchor.add(muzzleFlashGroup);

  let laserMesh = null;
  let glintMesh = null;
  if (isMarksman) {
    laserMesh = new THREE.Mesh(g.laserBeam, assets.laserMat.clone());
    laserMesh.visible = false;
    laserMesh.frustumCulled = false;
    if (scene) scene.add(laserMesh);

    glintMesh = new THREE.Mesh(g.glintPlane, assets.glintMat.clone());
    glintMesh.position.set(0, 0.088, 0.34);
    glintMesh.visible = false;
    gunPivot.add(glintMesh);
  }

  // Articulated Arms
  const buildArm = (sideSign, sideName) => {
    const armPivot = new THREE.Group();
    armPivot.name = `${sideName}Shoulder`;
    armPivot.position.set(
      sideSign * (isHeavy ? HUMANOID_SPEC.heavyShoulderHalfWidth : HUMANOID_SPEC.shoulderHalfWidth),
      0.44,
      0.02
    );

    const upper = trackLimbRadial(registerHitMesh(new THREE.Mesh(g.upperArm, cm.uniform), 'limb', 'uniform'));
    upper.position.set(0, -HUMANOID_SPEC.upperArmLength * 0.5, 0);
    armPivot.add(upper);

    const elbowPivot = new THREE.Group();
    elbowPivot.name = `${sideName}Elbow`;
    elbowPivot.position.set(0, -HUMANOID_SPEC.upperArmLength, 0);
    armPivot.add(elbowPivot);

    const elbowPad = registerSlotMesh(slotMeshes, 'gear', new THREE.Mesh(g.elbowPad, m.gearDark));
    elbowPad.position.set(0, 0, -0.02);
    elbowPivot.add(elbowPad);

    const forearm = trackLimbRadial(registerHitMesh(new THREE.Mesh(g.forearm, cm.uniform), 'limb', 'uniform'));
    forearm.position.set(0, -HUMANOID_SPEC.forearmLength * 0.5, 0.015);
    elbowPivot.add(forearm);

    const forearmSocket = new THREE.Object3D();
    forearmSocket.name = `socket_${sideName}Forearm`;
    forearmSocket.position.set(0, -0.14, 0.015);
    elbowPivot.add(forearmSocket);

    const glove = registerHitMesh(new THREE.Mesh(g.glove, m.gearDark), 'limb', 'glove');
    glove.position.set(0, -HUMANOID_SPEC.forearmLength, 0.032);
    elbowPivot.add(glove);

    const handSocket = new THREE.Object3D();
    handSocket.name = `socket_${sideName}Hand`;
    handSocket.position.set(0, -HUMANOID_SPEC.forearmLength, 0.04);
    elbowPivot.add(handSocket);

    spine.add(armPivot);
    return { armPivot, elbowPivot, forearmSocket, handSocket };
  };

  const rightArm = buildArm(-1, 'right');
  const leftArm = buildArm(1, 'left');

  // Base weapon-holding arm pose
  rightArm.armPivot.rotation.set(-0.95, 0.08, -0.12);
  rightArm.elbowPivot.rotation.set(-0.62, 0, 0.14);
  leftArm.armPivot.rotation.set(-1.12, -0.58, 0.18);
  leftArm.elbowPivot.rotation.set(-0.48, 0, -0.18);

  // Floating world-space health bar (hidden until damaged)
  const hpGroup = new THREE.Group();
  hpGroup.position.set(0, HUMANOID_SPEC.hpBarY, 0);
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

  const sockets = {
    head: headSocket,
    chest: chestSocket,
    back: backSocket,
    pelvis: pelvisSocket,
    leftShoulder: leftShoulderSocket,
    rightShoulder: rightShoulderSocket,
    leftThigh: leftLeg.thighSocket,
    rightThigh: rightLeg.thighSocket,
    leftShin: leftLeg.shinSocket,
    rightShin: rightLeg.shinSocket,
    leftForearm: leftArm.forearmSocket,
    rightForearm: rightArm.forearmSocket,
    leftHand: leftArm.handSocket,
    rightHand: rightArm.handSocket,
    weapon: weaponSocket,
  };

  const bones = {
    hips,
    spine,
    head: headPivot,
    leftHip: leftLeg.hipPivot,
    leftKnee: leftLeg.kneePivot,
    leftAnkle: leftLeg.anklePivot,
    rightHip: rightLeg.hipPivot,
    rightKnee: rightLeg.kneePivot,
    rightAnkle: rightLeg.anklePivot,
    leftShoulder: leftArm.armPivot,
    leftElbow: leftArm.elbowPivot,
    rightShoulder: rightArm.armPivot,
    rightElbow: rightArm.elbowPivot,
    weapon: gunPivot,
  };

  // Capture base materials per mesh so removing/swapping a skin cleanly restores defaults
  const baseMaterialMap = new Map();
  for (const slot of MATERIAL_SLOTS) {
    const meshes = slotMeshes[slot];
    for (let i = 0; i < meshes.length; i++) {
      baseMaterialMap.set(meshes[i], meshes[i].material);
    }
  }

  const rig = {
    enemyId,
    isHeavy,
    baseScale,
    baseBuildScale,
    heightScale: 1.0,
    buildScale: baseBuildScale,
    root,
    bodyPivot,
    hips,
    spine,
    torsoPivot: spine, // compatibility alias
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
    baseHitMeshes,
    slotMeshes,
    partGroups,
    sockets,
    bones,
    baseMaterialMap,
    torsoWidthTargets,
    limbRadialTargets,
    ownedMaterials: [],
    skinAttachments: [],
    activeSkin: null,
  };

  if (baseBuildScale !== 1.0) {
    applyBuildScaleToRig(rig, baseBuildScale);
  }

  if (skinDef) {
    applySkin(rig, skinDef);
  }

  return rig;
}

function clearSkinAttachments(rig) {
  for (let i = 0; i < rig.skinAttachments.length; i++) {
    const att = rig.skinAttachments[i];
    if (att.parent) att.parent.remove(att);
    att.traverse((child) => {
      if (child.isMesh) {
        if (child.geometry && !child.userData?.sharedGeometry) {
          child.geometry.dispose();
        }
        if (child.material && !child.userData?.sharedMaterial) {
          if (Array.isArray(child.material)) {
            child.material.forEach((mm) => mm?.dispose?.());
          } else {
            child.material.dispose?.();
          }
        }
      }
    });
  }
  rig.skinAttachments = [];
}

function clearOwnedMaterials(rig) {
  for (let i = 0; i < rig.ownedMaterials.length; i++) {
    rig.ownedMaterials[i]?.dispose?.();
  }
  rig.ownedMaterials = [];
}

/**
 * Applies a modular skin definition to a soldier rig without mutating shared assets.
 * Passing null/undefined resets the rig to its default class/team appearance.
 *
 * skinDef shape (all fields optional):
 * {
 *   id: string,
 *   heightScale: number,         // multiplies baseScale uniformly (exact IK preserved)
 *   buildScale: number,          // multiplies torso/limb radial thickness
 *   hideParts: string[],         // e.g. ['helmet', 'pack', 'nvgMount', 'jawMask']
 *   colors: { [slot]: hex },     // e.g. { uniform: 0x223344, armor: 0x111111, visorGlow: 0x00ffaa }
 *   textures: { [slot]: Texture },
 *   materials: { [slot]: Material }, // prebuilt shared or custom material
 *   materialProps: { [slot]: { roughness, metalness, emissive, emissiveIntensity } },
 *   attachments: { [socketName]: (spec, rig) => THREE.Object3D },
 * }
 */
export function applySkin(rig, skinDef = null) {
  if (!rig) return rig;

  // 1. Clean up prior skin overrides & attachments
  clearSkinAttachments(rig);
  clearOwnedMaterials(rig);

  // Restore base visibility on all toggleable parts
  for (const list of Object.values(rig.partGroups)) {
    for (let i = 0; i < list.length; i++) list[i].visible = true;
  }

  // Restore default materials
  for (const [mesh, mat] of rig.baseMaterialMap.entries()) {
    mesh.material = mat;
  }

  // Reset hitMeshes to base rig meshes
  rig.hitMeshes = [...rig.baseHitMeshes];
  rig.activeSkin = skinDef || null;

  if (!skinDef) {
    rig.heightScale = 1.0;
    rig.root.scale.setScalar(rig.baseScale);
    applyBuildScaleToRig(rig, rig.baseBuildScale);
    return rig;
  }

  // 2. Hide requested part groups (e.g. swap helmet for hood/mask/cap)
  if (Array.isArray(skinDef.hideParts)) {
    for (let i = 0; i < skinDef.hideParts.length; i++) {
      const partName = skinDef.hideParts[i];
      const list = rig.partGroups[partName];
      if (!list) continue;
      for (let j = 0; j < list.length; j++) list[j].visible = false;
    }
  }

  // 3. Apply per-slot material overrides (cloning so shared palettes are never mutated)
  for (const slot of MATERIAL_SLOTS) {
    const meshes = rig.slotMeshes[slot];
    if (!meshes || meshes.length === 0) continue;

    const directMat = skinDef.materials?.[slot];
    const colorHex = skinDef.colors?.[slot];
    const tex = skinDef.textures?.[slot];
    const extraProps = skinDef.materialProps?.[slot];

    if (directMat) {
      for (let i = 0; i < meshes.length; i++) meshes[i].material = directMat;
      continue;
    }

    if (colorHex === undefined && tex === undefined && !extraProps) continue;

    const baseMat = rig.baseMaterialMap.get(meshes[0]);
    if (!baseMat || typeof baseMat.clone !== 'function') continue;

    const cloned = baseMat.clone();
    if (colorHex !== undefined && cloned.color) {
      cloned.color.setHex(colorHex);
    }
    if (tex !== undefined && 'map' in cloned) {
      cloned.map = tex;
      cloned.needsUpdate = true;
    }
    if (extraProps) {
      if (extraProps.roughness !== undefined && 'roughness' in cloned) {
        cloned.roughness = extraProps.roughness;
      }
      if (extraProps.metalness !== undefined && 'metalness' in cloned) {
        cloned.metalness = extraProps.metalness;
      }
      if (extraProps.emissive !== undefined && cloned.emissive) {
        cloned.emissive.setHex(extraProps.emissive);
      }
      if (extraProps.emissiveIntensity !== undefined && 'emissiveIntensity' in cloned) {
        cloned.emissiveIntensity = extraProps.emissiveIntensity;
      }
    }
    rig.ownedMaterials.push(cloned);
    for (let i = 0; i < meshes.length; i++) meshes[i].material = cloned;
  }

  // 4. Mount custom socket attachments and tag them for hit detection
  if (skinDef.attachments && typeof skinDef.attachments === 'object') {
    for (const [socketName, builder] of Object.entries(skinDef.attachments)) {
      const socket = rig.sockets[socketName];
      if (!socket || typeof builder !== 'function') continue;
      const obj = builder(HUMANOID_SPEC, rig);
      if (!obj) continue;

      const hitbox = SOCKET_HITBOX_MAP[socketName] ?? 'torso';
      obj.traverse((child) => {
        if (!child.isMesh) return;
        child.castShadow = true;
        child.receiveShadow = true;
        if (hitbox) {
          child.userData = {
            ...child.userData,
            enemyId: rig.enemyId,
            hitbox,
            origHitbox: hitbox,
            surface: SURFACE_TYPES.FLESH,
          };
          rig.hitMeshes.push(child);
        }
      });

      socket.add(obj);
      rig.skinAttachments.push(obj);
    }
  }

  // 5. Height & build proportions
  rig.heightScale = Number.isFinite(skinDef.heightScale) ? Math.max(0.75, Math.min(1.4, skinDef.heightScale)) : 1.0;
  rig.root.scale.setScalar(rig.baseScale * rig.heightScale);
  const nextBuild = Number.isFinite(skinDef.buildScale)
    ? rig.baseBuildScale * skinDef.buildScale
    : rig.baseBuildScale;
  applyBuildScaleToRig(rig, nextBuild);

  return rig;
}

/**
 * Normalizes any imported external 3D character mesh/GLTF scene so its total height
 * matches targetHeight (default 1.82m) and its lowest bounding vertex rests flush at y = 0.000.
 */
export function normalizeExternalSkin(object3D, targetHeight = HUMANOID_SPEC.totalHeight) {
  if (!object3D) return object3D;
  object3D.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(object3D);
  if (box.isEmpty()) return object3D;

  const size = new THREE.Vector3();
  box.getSize(size);
  if (size.y > 0.0001) {
    const scale = targetHeight / size.y;
    object3D.scale.multiplyScalar(scale);
    object3D.updateMatrixWorld(true);
  }

  const scaledBox = new THREE.Box3().setFromObject(object3D);
  object3D.position.y -= scaledBox.min.y;
  object3D.updateMatrixWorld(true);
  return object3D;
}

/**
 * Removes rig objects from the scene and disposes all per-instance materials/attachments.
 */
export function disposeSoldierRig(rig) {
  if (!rig) return;
  clearSkinAttachments(rig);
  clearOwnedMaterials(rig);
  if (rig.root?.parent) rig.root.parent.remove(rig.root);
  if (rig.laserMesh?.parent) rig.laserMesh.parent.remove(rig.laserMesh);
  rig.flashMat?.dispose?.();
  rig.hpBgMat?.dispose?.();
  rig.hpFillMat?.dispose?.();
  rig.laserMesh?.material?.dispose?.();
  rig.glintMesh?.material?.dispose?.();
}
