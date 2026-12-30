import * as THREE from 'three';
import { HUMANOID_SPEC } from './characterRig.js';

const _tmpFootWorld = new THREE.Vector3();

// Exact boot sole corners relative to anklePivot for flush heel-strike & toe-off ground contact
const SOLE_BOTTOM_Y = -HUMANOID_SPEC.footHeight; // -0.090
const SOLE_BACK_Z = 0.042 - 0.1225; // -0.0805
const SOLE_FRONT_Z = 0.042 + 0.1225; // +0.1645

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / Math.max(0.0001, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function damp(current, target, lambda, dt) {
  return lerp(current, target, 1 - Math.exp(-lambda * dt));
}

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Exact ankle height above y = 0 so the lowest point of the pitched boot sole
 * touches the ground plane flush (no clipping, no floating).
 */
function groundedAnkleY(footPitch) {
  const c = Math.cos(footPitch);
  const s = Math.sin(footPitch);
  const backY = SOLE_BOTTOM_Y * c - SOLE_BACK_Z * s;
  const frontY = SOLE_BOTTOM_Y * c - SOLE_FRONT_Z * s;
  return -Math.min(backY, frontY);
}

/**
 * Exact 2-bone analytical sagittal-plane IK solver for a human leg facing +Z.
 * Right-handed Three.js convention (+X rotation):
 *   - Negative hipAngle swings thigh forward (+Z)
 *   - Positive kneeAngle bends shin backward (anatomical human knee)
 *
 * Returns { hipAngle, kneeAngle } in radians.
 */
export function solveLegIK2Bone(
  hipY,
  footY,
  footZ,
  thighLen = HUMANOID_SPEC.thighLength,
  shinLen = HUMANOID_SPEC.shinLength
) {
  const L1 = thighLen;
  const L2 = shinLen;
  const dy = footY - hipY;
  const dz = footZ;
  const maxReach = L1 + L2 - 0.006;
  const minReach = Math.max(0.14, Math.abs(L1 - L2) + 0.02);
  const d = clamp(Math.hypot(dy, dz), minReach, maxReach);

  // Angle from straight down (0, -1, 0) toward target (0, dy, dz) under R_x(theta)
  const targetDir = Math.atan2(-dz, -dy);

  const cosAlpha = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
  const alpha = Math.acos(cosAlpha);

  const cosBeta = clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1);
  const kneeAngle = Math.PI - Math.acos(cosBeta);

  // Push knee forward (+Z) by subtracting alpha
  const hipAngle = targetDir - alpha;

  return { hipAngle, kneeAngle };
}

/**
 * Evaluates a single leg's biomechanical foot target in hips-local ground coordinates.
 * cycle in [0, 1): 0 = heel-strike, stanceFrac = toe-off, 1 = next heel-strike.
 */
function sampleFootCycle(cycle, halfStride, stanceFrac, gaitSign, liftHeight) {
  const c = ((cycle % 1) + 1) % 1;

  if (c < stanceFrac) {
    // Stance phase: foot planted on ground moving backward relative to pelvis
    const s = c / stanceFrac;
    const z = lerp(halfStride, -halfStride, s) * gaitSign;
    let pitch = 0;

    if (s < 0.16) {
      // Heel-strike roll to flat foot
      const u = s / 0.16;
      pitch = lerp(-0.22 * gaitSign, 0, smoothstep(0, 1, u));
    } else if (s > 0.74) {
      // Toe-off push: heel lifts while toe stays anchored
      const u = (s - 0.74) / 0.26;
      pitch = lerp(0, 0.44 * gaitSign, smoothstep(0, 1, u));
    }

    const y = groundedAnkleY(pitch);
    return { y, z, pitch, inStance: true };
  }

  // Swing phase: foot lifts forward smoothly to next heel-strike
  const w = (c - stanceFrac) / Math.max(0.001, 1 - stanceFrac);
  const easeW = 0.5 - 0.5 * Math.cos(w * Math.PI);
  const z = lerp(-halfStride, halfStride, easeW) * gaitSign;

  // Slightly asymmetric arc peaks early-mid swing for realistic knee drive
  const arc = Math.pow(Math.sin(w * Math.PI), 0.85);

  // Trailing toe-down eases through neutral to dorsiflexed pre-strike
  let pitch;
  if (w < 0.35) {
    pitch = lerp(0.44 * gaitSign, 0.14 * gaitSign, smoothstep(0, 1, w / 0.35));
  } else {
    pitch = lerp(0.14 * gaitSign, -0.22 * gaitSign, smoothstep(0, 1, (w - 0.35) / 0.65));
  }

  // Never let a pitched toe or heel dip below the ground plane during early swing / pre-strike
  const y = Math.max(groundedAnkleY(pitch), HUMANOID_SPEC.footHeight + arc * liftHeight);

  return { y, z, pitch, inStance: false };
}

export function createLocomotionState() {
  return {
    stridePhase: Math.random() * Math.PI * 2,
    prevCycleL: 0,
    prevCycleR: 0.5,
    moveBlend: 0,
    runBlend: 0,
    sprintCarry: 0,
    hipYaw: -0.18,
    strafeRoll: 0,
    slideBlend: 0,
    airBlend: 0,
    wasAirborne: false,
    landingCompression: 0,
    actualSpeed: 0,
    gaitSign: 1,
  };
}

export function resetLocomotionState(loco) {
  if (!loco) return;
  loco.stridePhase = Math.random() * Math.PI * 2;
  loco.prevCycleL = (loco.stridePhase / (Math.PI * 2)) % 1;
  loco.prevCycleR = (loco.prevCycleL + 0.5) % 1;
  loco.moveBlend = 0;
  loco.runBlend = 0;
  loco.sprintCarry = 0;
  loco.hipYaw = -0.18;
  loco.strafeRoll = 0;
  loco.slideBlend = 0;
  loco.airBlend = 0;
  loco.wasAirborne = false;
  loco.landingCompression = 0;
  loco.actualSpeed = 0;
  loco.gaitSign = 1;
}

/**
 * Full procedural humanoid locomotion & IK animator for soldiers.
 * Drives grounded foot-planting, distance-locked stride, directional strafe/backpedal,
 * tactical sprint carry, slide/jump/landing, upper-body counter-twist, recoil & reload.
 */
export function updateSoldierLocomotion(enemy, dt, elapsedSec, playerEyePos, callbacks = null) {
  const m = enemy.model;
  if (!m || !m.hips || !m.spine) return;

  const loco = enemy.loco || (enemy.loco = createLocomotionState());
  const safeDt = Math.min(Math.max(Number(dt) || 0, 0), 0.1);
  const scale = enemy.rigScale || (enemy.typeDef.scale || 1.0);
  const isHeavy = enemy.typeId === 'heavy' || enemy.typeId === 'boss';
  const crouch = clamp(enemy.crouchAmount || 0, 0, 1);

  // Position & aim facing on root
  const jumpOffsetY = enemy.jumpOffsetY || 0;
  m.root.position.set(enemy.pos.x, enemy.pos.y + jumpOffsetY, enemy.pos.z);
  m.root.rotation.y = enemy.yaw;

  // Use true post-collision velocity so bots pushed against walls never run in place
  const vx = enemy.actualVel ? enemy.actualVel.x : enemy.vel.x;
  const vz = enemy.actualVel ? enemy.actualVel.z : enemy.vel.z;
  const groundSpeed = Math.hypot(vx, vz);
  loco.actualSpeed = groundSpeed;

  const isAirborne = (enemy.jumpTimer || 0) > 0;
  const isSliding = (enemy.slideTimer || 0) > 0;

  // Detect landing impact
  if (loco.wasAirborne && !isAirborne) {
    loco.landingCompression = 1.0;
    if (callbacks?.onFootPlant) {
      _tmpFootWorld.set(enemy.pos.x, enemy.pos.y, enemy.pos.z);
      callbacks.onFootPlant(enemy, 'both', true, true, _tmpFootWorld);
    }
  }
  loco.wasAirborne = isAirborne;
  loco.landingCompression = Math.max(0, loco.landingCompression - safeDt * 4.6);

  loco.moveBlend = damp(loco.moveBlend, clamp(groundSpeed / 0.65, 0, 1), 14, safeDt);
  const targetRunBlend = smoothstep(2.6, 5.0, groundSpeed) * (1 - crouch * 0.72) * (isHeavy ? 0.55 : 1.0);
  loco.runBlend = damp(loco.runBlend, targetRunBlend, 10, safeDt);
  loco.slideBlend = damp(loco.slideBlend, isSliding ? 1 : 0, isSliding ? 16 : 10, safeDt);
  loco.airBlend = damp(loco.airBlend, isAirborne ? 1 : 0, 14, safeDt);

  // Directional gait decomposition relative to aim yaw
  let targetHipYaw = -0.18; // natural bladed idle rifle stance
  let targetStrafeRoll = 0;
  let gaitSign = loco.gaitSign;

  if (groundSpeed > 0.15) {
    const moveYaw = Math.atan2(vx, vz);
    const relAngle = wrapAngle(moveYaw - enemy.yaw);

    if (Math.abs(relAngle) <= 1.85) {
      // Forward, diagonal, or strafe gait
      gaitSign = 1;
      targetHipYaw = clamp(relAngle, -1.05, 1.05);
      const residual = relAngle - targetHipYaw;
      targetStrafeRoll = clamp(residual * 0.14, -0.12, 0.12);
    } else {
      // True backpedal gait
      gaitSign = -1;
      const backRel = wrapAngle(relAngle - Math.sign(relAngle) * Math.PI);
      targetHipYaw = clamp(backRel, -0.95, 0.95);
      targetStrafeRoll = clamp((backRel - targetHipYaw) * 0.1, -0.08, 0.08);
    }
    loco.gaitSign = gaitSign;
  }

  loco.hipYaw = damp(loco.hipYaw, targetHipYaw, 10, safeDt);
  loco.strafeRoll = damp(loco.strafeRoll, targetStrafeRoll, 10, safeDt);

  // Distance-locked stride phase (never advances when stationary or airborne)
  const stepLen = lerp(0.54, 1.14, clamp((groundSpeed - 0.8) / 5.4, 0, 1)) * scale * (1 - crouch * 0.34);
  const cycleDist = Math.max(0.75, stepLen * 2.0);
  if (groundSpeed > 0.10 && !isAirborne && !isSliding) {
    loco.stridePhase = (loco.stridePhase + ((groundSpeed * safeDt) / cycleDist) * Math.PI * 2) % (Math.PI * 2);
  }

  const cycleL = (loco.stridePhase / (Math.PI * 2)) % 1;
  const cycleR = (cycleL + 0.5) % 1;

  // Detect heel-strike foot plants for spatial audio & boot dust
  if (callbacks?.onFootPlant && groundSpeed > 1.1 && !isAirborne && !isSliding) {
    const running = loco.runBlend > 0.45;
    if (cycleL < loco.prevCycleL && loco.prevCycleL > 0.5) {
      m.root.updateMatrixWorld(true);
      m.leftLeg.footSoleAnchor.getWorldPosition(_tmpFootWorld);
      _tmpFootWorld.y = enemy.pos.y;
      callbacks.onFootPlant(enemy, 'left', running, false, _tmpFootWorld);
    }
    if (cycleR < loco.prevCycleR && loco.prevCycleR > 0.5) {
      m.root.updateMatrixWorld(true);
      m.rightLeg.footSoleAnchor.getWorldPosition(_tmpFootWorld);
      _tmpFootWorld.y = enemy.pos.y;
      callbacks.onFootPlant(enemy, 'right', running, false, _tmpFootWorld);
    }
  }
  loco.prevCycleL = cycleL;
  loco.prevCycleR = cycleR;

  // Compute rig-local foot targets (rig-local divides stepLen by scale because root is scaled by scale)
  const localHalfStride = clamp((stepLen * 0.5) / Math.max(0.5, scale), 0.18, 0.54) * (1 - crouch * 0.25);
  const stanceFrac = lerp(0.54, 0.42, loco.runBlend);
  const liftHeight = lerp(0.11, 0.29, loco.runBlend) * (1 - crouch * 0.45);

  const gaitL = sampleFootCycle(cycleL, localHalfStride, stanceFrac, gaitSign, liftHeight);
  const gaitR = sampleFootCycle(cycleR, localHalfStride, stanceFrac, gaitSign, liftHeight);

  // Grounded idle tactical stance
  const idleY = HUMANOID_SPEC.footHeight;
  let footLY = lerp(idleY, gaitL.y, loco.moveBlend);
  let footLZ = lerp(0.09, gaitL.z, loco.moveBlend);
  let footLPitch = lerp(0, gaitL.pitch, loco.moveBlend);

  let footRY = lerp(idleY, gaitR.y, loco.moveBlend);
  let footRZ = lerp(-0.09, gaitR.z, loco.moveBlend);
  let footRPitch = lerp(0, gaitR.pitch, loco.moveBlend);

  // Blend in tactical slide pose (ankle heights derived from pitched sole corners so boots skim flush)
  if (loco.slideBlend > 0.01) {
    const slidePitchL = -0.36;
    const slidePitchR = 0.42;
    footLPitch = lerp(footLPitch, slidePitchL, loco.slideBlend);
    footLY = lerp(footLY, groundedAnkleY(slidePitchL) + 0.004, loco.slideBlend);
    footLZ = lerp(footLZ, 0.56, loco.slideBlend);

    footRPitch = lerp(footRPitch, slidePitchR, loco.slideBlend);
    footRY = lerp(footRY, groundedAnkleY(slidePitchR) + 0.004, loco.slideBlend);
    footRZ = lerp(footRZ, -0.24, loco.slideBlend);
  }

  // Blend in airborne athletic jump pose
  if (loco.airBlend > 0.01) {
    footLY = lerp(footLY, 0.30, loco.airBlend);
    footLZ = lerp(footLZ, 0.26, loco.airBlend);
    footLPitch = lerp(footLPitch, 0.18, loco.airBlend);

    footRY = lerp(footRY, 0.18, loco.airBlend);
    footRZ = lerp(footRZ, -0.28, loco.airBlend);
    footRPitch = lerp(footRPitch, 0.32, loco.airBlend);
  }

  // Compute desired pelvis/hip height with subtle walking/running vertical bounce
  const bounceAmp = lerp(0.024, 0.068, loco.runBlend) * (1 - crouch * 0.55) * (isHeavy ? 0.65 : 1.0);
  const runBounce = Math.abs(Math.sin(loco.stridePhase)) * bounceAmp * loco.moveBlend;
  // Dip slightly on stance passing / heel impact, lift slightly mid-stride
  const doubleStepWave = -Math.cos(loco.stridePhase * 2) * bounceAmp * 0.55 * loco.moveBlend;
  const idleKneeRelax = 0.018 * (1 - loco.moveBlend);
  const crouchDrop = crouch * 0.34;
  const landDrop = loco.landingCompression * 0.14;
  const breathe = Math.sin(elapsedSec * 2.2 + enemy.id) * 0.012;

  let desiredHipY = HUMANOID_SPEC.hipY - idleKneeRelax - crouchDrop - landDrop + (runBounce * 0.45 + doubleStepWave);
  if (loco.slideBlend > 0.01) {
    desiredHipY = lerp(desiredHipY, 0.42, loco.slideBlend);
  }

  // HARD ANTI-FLOATING PELVIS CONSTRAINT:
  // Ensure pelvis is low enough that every planted stance foot reaches y = 0 with slight natural knee bend.
  const maxLegReach = HUMANOID_SPEC.thighLength + HUMANOID_SPEC.shinLength - 0.014;
  const maxLegReachSq = maxLegReach * maxLegReach;

  if (loco.airBlend < 0.25 && loco.slideBlend < 0.25) {
    const checkL = loco.moveBlend < 0.25 || gaitL.inStance;
    const checkR = loco.moveBlend < 0.25 || gaitR.inStance;
    let clampedMaxHipY = Infinity;

    if (checkL) {
      const horizSq = footLZ * footLZ;
      if (horizSq < maxLegReachSq - 0.04) {
        const reachY = footLY + Math.sqrt(maxLegReachSq - horizSq);
        if (reachY < clampedMaxHipY) clampedMaxHipY = reachY;
      }
    }
    if (checkR) {
      const horizSq = footRZ * footRZ;
      if (horizSq < maxLegReachSq - 0.04) {
        const reachY = footRY + Math.sqrt(maxLegReachSq - horizSq);
        if (reachY < clampedMaxHipY) clampedMaxHipY = reachY;
      }
    }
    if (Number.isFinite(clampedMaxHipY)) {
      desiredHipY = Math.min(desiredHipY, clampedMaxHipY);
    }
  }

  desiredHipY = clamp(desiredHipY, 0.34, HUMANOID_SPEC.hipY + 0.05);

  // Subtle lateral pelvic shift over stance leg & pelvic counter-roll
  const swayAmp = lerp(0.012, 0.026, loco.runBlend) * loco.moveBlend * (1 - loco.slideBlend);
  const hipSwayX = Math.sin(loco.stridePhase) * swayAmp;
  const hipRollZ = Math.cos(loco.stridePhase) * lerp(0.02, 0.045, loco.runBlend) * loco.moveBlend + loco.strafeRoll;

  // Apply pelvis transform
  m.bodyPivot.position.y = 0;
  m.bodyPivot.rotation.set(0, 0, 0);
  m.hips.position.set(hipSwayX, desiredHipY, 0);
  m.hips.rotation.set(0, loco.hipYaw, hipRollZ);

  // Solve exact 2-bone analytical IK for both legs
  const ikL = solveLegIK2Bone(desiredHipY, footLY, footLZ);
  const ikR = solveLegIK2Bone(desiredHipY, footRY, footRZ);

  m.leftLeg.hipPivot.rotation.set(ikL.hipAngle, 0, 0.015);
  m.leftLeg.kneePivot.rotation.set(ikL.kneeAngle, 0, 0);
  m.leftLeg.anklePivot.rotation.set(footLPitch - (ikL.hipAngle + ikL.kneeAngle), 0, 0);

  m.rightLeg.hipPivot.rotation.set(ikR.hipAngle, 0, -0.015);
  m.rightLeg.kneePivot.rotation.set(ikR.kneeAngle, 0, 0);
  m.rightLeg.anklePivot.rotation.set(footRPitch - (ikR.hipAngle + ikR.kneeAngle), 0, 0);

  // Tactical Sprint Carry (rifle angled across chest while sprinting out of combat)
  const isReloading = enemy.state === 'RELOAD';
  const wantsSprintCarry =
    groundSpeed > 3.6 &&
    !enemy.hasLos &&
    !isReloading &&
    (enemy.muzzleFlashTimer || 0) <= 0 &&
    crouch < 0.25 &&
    !isSliding;
  loco.sprintCarry = damp(loco.sprintCarry, wantsSprintCarry ? 1 : 0, wantsSprintCarry ? 7 : 14, safeDt);

  // Spine counter-rotation keeps upper torso, head & rifle aimed forward while legs turn to strafe
  const strideCounterTwist = Math.sin(loco.stridePhase) * lerp(0.03, 0.11, loco.runBlend) * loco.moveBlend * (1 - loco.slideBlend);
  const sprintLean = lerp(loco.moveBlend * 0.07, 0.24, loco.sprintCarry);
  const reloadDip = isReloading ? 0.22 : 0;
  const flinch = enemy.flinchAmount || 0;
  const gunKick = enemy.gunKick || 0;
  const aimPitch = enemy.aimPitch || 0;

  let spineLeanX = sprintLean + crouch * 0.20 + loco.landingCompression * 0.16 + reloadDip - flinch * 0.24;
  if (loco.slideBlend > 0.01) {
    spineLeanX = lerp(spineLeanX, -0.26, loco.slideBlend);
  }

  m.spine.position.set(0, HUMANOID_SPEC.spineOffsetY + breathe, 0);
  m.spine.rotation.set(
    spineLeanX,
    -loco.hipYaw * 0.92 + strideCounterTwist,
    -hipRollZ * 0.45 + flinch * 0.12 * (enemy.id % 2 === 0 ? 1 : -1)
  );

  // Counter-pitch head, rifle, and arms so lean/crouch never aims barrel into the ground
  const aimComp = isReloading ? 0 : -(spineLeanX - reloadDip) * (1 - loco.sprintCarry * 0.65);
  m.headPivot.rotation.set(
    aimPitch * 0.65 + aimComp * 0.85 + flinch * 0.18,
    -strideCounterTwist * 0.8 - loco.hipYaw * 0.08,
    0
  );

  // Weapon positioning & sprint-carry / combat aim blend
  const carryBobX = Math.sin(loco.stridePhase) * 0.018 * loco.sprintCarry;
  const carryBobY = Math.abs(Math.sin(loco.stridePhase)) * 0.024 * loco.sprintCarry;
  const combatGunX = aimPitch + aimComp + (isReloading ? 0.48 : 0) - gunKick * 0.08;
  m.gunPivot.rotation.set(
    lerp(combatGunX, 0.22 + carryBobX * 1.4, loco.sprintCarry),
    lerp(0, 0.52, loco.sprintCarry),
    lerp(0, -0.20, loco.sprintCarry)
  );
  m.gunPivot.position.set(
    lerp(-0.20, -0.15 + carryBobX, loco.sprintCarry),
    lerp(0.38, 0.34 - carryBobY, loco.sprintCarry),
    lerp(0.16 - gunKick * 0.07, 0.18, loco.sprintCarry)
  );

  // Arm pose with subtle running counter-swing
  const armRunSwing = Math.sin(loco.stridePhase) * 0.16 * loco.sprintCarry;
  const reloadRightX = isReloading ? -0.58 : -0.95;
  const reloadLeftZ = isReloading ? -0.45 : 0.18;

  m.rightArm.armPivot.rotation.x = lerp(
    reloadRightX + aimPitch * 0.65 + aimComp * 0.7 - gunKick * 0.06,
    -0.68 - armRunSwing,
    loco.sprintCarry
  );
  m.rightArm.armPivot.rotation.y = lerp(0.08, 0.42, loco.sprintCarry);
  m.rightArm.armPivot.rotation.z = lerp(-0.12, -0.24, loco.sprintCarry);

  m.leftArm.armPivot.rotation.x = lerp(
    -1.12 + aimPitch * 0.65 + aimComp * 0.7 + (isReloading ? 0.35 : 0),
    -0.88 + armRunSwing,
    loco.sprintCarry
  );
  m.leftArm.armPivot.rotation.y = lerp(-0.58, -0.78, loco.sprintCarry);
  m.leftArm.armPivot.rotation.z = lerp(reloadLeftZ, 0.12, loco.sprintCarry);

  // Floating health bar (only visible briefly after taking damage)
  if (enemy.hpBarTimer > 0) {
    enemy.hpBarTimer -= safeDt;
    m.hpGroup.visible = enemy.hpBarTimer > 0;
    if (m.hpGroup.visible) {
      const fade = enemy.hpBarTimer < 0.5 ? enemy.hpBarTimer / 0.5 : 1.0;
      m.hpBgMat.opacity = 0.78 * fade;
      m.hpFillMat.opacity = 0.94 * fade;
      m.hpGroup.position.y = HUMANOID_SPEC.hpBarY - crouch * 0.36 - loco.slideBlend * 0.44;
      if (playerEyePos) m.hpGroup.lookAt(playerEyePos);
    }
  } else if (m.hpGroup.visible) {
    m.hpGroup.visible = false;
  }
}
