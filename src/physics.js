import * as THREE from 'three';
import { GAME_CONFIG, SURFACE_TYPES } from './config.js';

const _raycaster = new THREE.Raycaster();
const _dir = new THREE.Vector3();
const _tempVec = new THREE.Vector3();

const STEP_UP_HEIGHT = 0.65;
const RESOLVE_STEP_IGNORE = 0.55;
const BASE_SENSITIVITY = 0.0022;

/**
 * Computes the height of a ramp at world coordinate (x, z), or null if outside footprint.
 */
function sampleRampHeight(ramp, x, z, pad = 0.05) {
  if (
    x < ramp.minX - pad ||
    x > ramp.maxX + pad ||
    z < ramp.minZ - pad ||
    z > ramp.maxZ + pad
  ) {
    return null;
  }

  let t = 0;
  if (ramp.axis === 'x') {
    const span = Math.max(0.001, ramp.maxX - ramp.minX);
    t = (x - ramp.minX) / span;
  } else {
    const span = Math.max(0.001, ramp.maxZ - ramp.minZ);
    t = (z - ramp.minZ) / span;
  }

  if (ramp.dir === -1) {
    t = 1 - t;
  }
  t = Math.max(0, Math.min(1, t));
  return ramp.startY + (ramp.endY - ramp.startY) * t;
}

/**
 * Returns the ground/platform/ramp height directly under (x, z) reachable from currentFeetY.
 * Supports smooth stepping up onto curbs, ramps, and elevated decks while preventing
 * snapping upward through the underside of open steel ramps.
 */
export function getSurfaceHeightAt(x, z, currentFeetY, mapData) {
  let bestY = 0;
  let bestSurface = SURFACE_TYPES.CONCRETE;
  let onRamp = false;

  if (mapData && mapData.groundZones) {
    for (let i = 0; i < mapData.groundZones.length; i++) {
      const gz = mapData.groundZones[i];
      if (x >= gz.minX && x <= gz.maxX && z >= gz.minZ && z <= gz.maxZ) {
        bestSurface = gz.surface;
        break;
      }
    }
  } else if (Math.abs(x) > 33 || Math.abs(z) > 34) {
    bestSurface = SURFACE_TYPES.DIRT;
  }

  const maxReach = currentFeetY + STEP_UP_HEIGHT;

  if (mapData && mapData.colliders) {
    const cols = mapData.colliders;
    for (let i = 0; i < cols.length; i++) {
      const c = cols[i];
      if (c.noStand) continue;
      if (x >= c.minX && x <= c.maxX && z >= c.minZ && z <= c.maxZ) {
        if (c.maxY <= maxReach && c.maxY >= bestY) {
          bestY = c.maxY;
          bestSurface = c.surface || SURFACE_TYPES.CONCRETE;
          onRamp = false;
        }
      }
    }
  }

  if (mapData && mapData.ramps) {
    const ramps = mapData.ramps;
    for (let i = 0; i < ramps.length; i++) {
      const r = ramps[i];
      const ry = sampleRampHeight(r, x, z, 0.06);
      if (ry === null) continue;
      // Open-underside steel ramps use a stricter snap margin so jumping underneath never phases onto top
      const snapLimit = r.solidUnder === false ? currentFeetY + 0.56 : currentFeetY + 0.72;
      if (ry <= snapLimit && ry >= bestY - 0.04) {
        bestY = ry;
        bestSurface = r.surface || SURFACE_TYPES.CONCRETE;
        onRamp = true;
      }
    }
  }

  return { y: bestY, surface: bestSurface, onRamp };
}

/**
 * Resolves a vertical capsule (circle in XZ) against axis-aligned solid colliders
 * and world bounds, mutating pos.x and pos.z with smooth wall sliding.
 */
export function resolveCapsuleXZ(pos, radius, feetY, height, colliders, bounds) {
  const topY = feetY + height;
  const iterations = 3;

  for (let iter = 0; iter < iterations; iter++) {
    if (colliders) {
      for (let i = 0; i < colliders.length; i++) {
        const c = colliders[i];
        // Ignore step-up surfaces below knees and overhead structures above head
        if (c.maxY <= feetY + RESOLVE_STEP_IGNORE) continue;
        if (c.minY >= topY - 0.05) continue;

        const closestX = Math.max(c.minX, Math.min(pos.x, c.maxX));
        const closestZ = Math.max(c.minZ, Math.min(pos.z, c.maxZ));

        const dx = pos.x - closestX;
        const dz = pos.z - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq >= radius * radius) continue;

        if (distSq > 1e-8) {
          const dist = Math.sqrt(distSq);
          const overlap = radius - dist;
          pos.x += (dx / dist) * overlap;
          pos.z += (dz / dist) * overlap;
        } else {
          // Center is inside collider — push out along shallowest axis
          const penLeft = Math.abs(pos.x - c.minX);
          const penRight = Math.abs(c.maxX - pos.x);
          const penBack = Math.abs(pos.z - c.minZ);
          const penFront = Math.abs(c.maxZ - pos.z);
          const minPen = Math.min(penLeft, penRight, penBack, penFront);

          if (minPen === penLeft) {
            pos.x = c.minX - radius;
          } else if (minPen === penRight) {
            pos.x = c.maxX + radius;
          } else if (minPen === penBack) {
            pos.z = c.minZ - radius;
          } else {
            pos.z = c.maxZ + radius;
          }
        }
      }
    }

    if (bounds) {
      const minX = bounds.minX + radius;
      const maxX = bounds.maxX - radius;
      const minZ = bounds.minZ + radius;
      const maxZ = bounds.maxZ - radius;
      if (pos.x < minX) pos.x = minX;
      if (pos.x > maxX) pos.x = maxX;
      if (pos.z < minZ) pos.z = minZ;
      if (pos.z > maxZ) pos.z = maxZ;
    }
  }

  return pos;
}

/**
 * Checks whether a ceiling collider or open-ramp underside blocks upward motion or standing up.
 */
function getCeilingHeightAt(x, z, radius, feetY, maxCheckY, colliders, ramps = null) {
  let lowestCeiling = Infinity;
  const r = radius * 0.78;

  if (colliders) {
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (c.minY < feetY + 0.5 || c.minY > maxCheckY) continue;
      if (x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ) {
        if (c.minY < lowestCeiling) {
          lowestCeiling = c.minY;
        }
      }
    }
  }

  if (ramps) {
    for (let i = 0; i < ramps.length; i++) {
      const ramp = ramps[i];
      if (ramp.solidUnder !== false) continue;
      const ry = sampleRampHeight(ramp, x, z, r * 0.5);
      if (ry === null) continue;
      const undersideY = ry - (ramp.thickness ?? 0.24);
      // Only block if player's head is genuinely below the underside (never when walking on top)
      if (undersideY >= feetY + 0.5 && undersideY <= maxCheckY && undersideY < lowestCeiling) {
        lowestCeiling = undersideY;
      }
    }
  }

  return lowestCeiling;
}

/**
 * Tests clear line of sight between two world-space Vector3 points against raycastMeshes.
 */
export function hasLineOfSight(fromVec3, toVec3, raycastMeshes) {
  if (!raycastMeshes || raycastMeshes.length === 0) return true;

  _dir.subVectors(toVec3, fromVec3);
  const dist = _dir.length();
  if (dist < 0.2) return true;

  _dir.multiplyScalar(1 / dist);
  _raycaster.set(fromVec3, _dir);
  _raycaster.near = 0.05;
  _raycaster.far = dist - 0.14;

  const hits = _raycaster.intersectObjects(raycastMeshes, false);
  return hits.length === 0;
}

/**
 * Finds nearest nav node index, weighting elevation difference to avoid snapping across floors.
 */
function findNearestNavIndex(navNodes, pos) {
  let bestIdx = 0;
  let bestScore = Infinity;
  for (let i = 0; i < navNodes.length; i++) {
    const n = navNodes[i];
    const dx = n.x - pos.x;
    const dz = n.z - pos.z;
    const dy = n.y - pos.y;
    const score = dx * dx + dz * dz + dy * dy * 6.25;
    if (score < bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }
  return bestIdx;
}

/**
 * Fast A* pathfinding over mapData.navNodes. Returns an array of THREE.Vector3 waypoints.
 */
export function findNavPath(navNodes, startPos, targetPos) {
  if (!navNodes || navNodes.length === 0) {
    return [new THREE.Vector3(targetPos.x, targetPos.y || 0, targetPos.z)];
  }

  const idToIdx = new Map();
  for (let i = 0; i < navNodes.length; i++) {
    idToIdx.set(navNodes[i].id, i);
  }

  const startIdx = findNearestNavIndex(navNodes, startPos);
  const goalIdx = findNearestNavIndex(navNodes, targetPos);

  if (startIdx === goalIdx) {
    return [new THREE.Vector3(targetPos.x, targetPos.y ?? navNodes[goalIdx].y, targetPos.z)];
  }

  const count = navNodes.length;
  const gScore = new Float32Array(count);
  const fScore = new Float32Array(count);
  const cameFrom = new Int32Array(count);
  const closed = new Uint8Array(count);
  const inOpen = new Uint8Array(count);

  gScore.fill(Infinity);
  fScore.fill(Infinity);
  cameFrom.fill(-1);

  const goal = navNodes[goalIdx];
  const heuristic = (idx) => {
    const n = navNodes[idx];
    const dx = n.x - goal.x;
    const dy = n.y - goal.y;
    const dz = n.z - goal.z;
    return Math.sqrt(dx * dx + dy * dy * 1.4 + dz * dz);
  };

  gScore[startIdx] = 0;
  fScore[startIdx] = heuristic(startIdx);
  const openList = [startIdx];
  inOpen[startIdx] = 1;

  let closestVisitedIdx = startIdx;
  let closestVisitedH = heuristic(startIdx);

  while (openList.length > 0) {
    let bestPos = 0;
    let current = openList[0];
    let bestF = fScore[current];
    for (let i = 1; i < openList.length; i++) {
      const idx = openList[i];
      if (fScore[idx] < bestF) {
        bestF = fScore[idx];
        current = idx;
        bestPos = i;
      }
    }

    if (current === goalIdx) {
      closestVisitedIdx = goalIdx;
      break;
    }

    openList.splice(bestPos, 1);
    inOpen[current] = 0;
    closed[current] = 1;

    const h = heuristic(current);
    if (h < closestVisitedH) {
      closestVisitedH = h;
      closestVisitedIdx = current;
    }

    const currNode = navNodes[current];
    const neighbors = currNode.neighbors;
    if (!neighbors) continue;

    for (let i = 0; i < neighbors.length; i++) {
      const neighborRef = neighbors[i];
      const nIdx = idToIdx.has(neighborRef) ? idToIdx.get(neighborRef) : -1;
      if (nIdx < 0 || closed[nIdx]) continue;

      const nb = navNodes[nIdx];
      const dx = nb.x - currNode.x;
      const dy = nb.y - currNode.y;
      const dz = nb.z - currNode.z;
      const dist = Math.sqrt(dx * dx + dy * dy * 1.35 + dz * dz);
      const tentativeG = gScore[current] + dist;

      if (tentativeG < gScore[nIdx]) {
        cameFrom[nIdx] = current;
        gScore[nIdx] = tentativeG;
        fScore[nIdx] = tentativeG + heuristic(nIdx);
        if (!inOpen[nIdx]) {
          openList.push(nIdx);
          inOpen[nIdx] = 1;
        }
      }
    }
  }

  const path = [];
  let trace = closestVisitedIdx;
  while (trace !== -1 && trace !== startIdx) {
    const n = navNodes[trace];
    path.push(new THREE.Vector3(n.x, n.y, n.z));
    trace = cameFrom[trace];
  }
  path.reverse();

  if (closestVisitedIdx === goalIdx) {
    path.push(new THREE.Vector3(targetPos.x, targetPos.y ?? goal.y, targetPos.z));
  }

  return path.length > 0 ? path : [new THREE.Vector3(targetPos.x, targetPos.y || 0, targetPos.z)];
}

/**
 * First-person tactical Call of Duty-style player controller with smooth movement,
 * sprint, crouch, tactical slide, jumping, ramps/step-up, ceiling & ramp-underside checks,
 * footsteps, head bob, recoil recovery, camera shake, and directional damage punch.
 */
export class PlayerController {
  constructor(camera, mapData, soundEngine = null) {
    this.camera = camera;
    this.mapData = mapData;
    this.soundEngine = soundEngine;

    this.camera.rotation.order = 'YXZ';

    this.position = new THREE.Vector3(0, 0, 0);
    this.eyePosition = new THREE.Vector3(0, GAME_CONFIG.playerHeight - 0.12, 0);
    this.velocity = new THREE.Vector3(0, 0, 0);

    this.yaw = 0;
    this.pitch = 0;
    this.sensitivity = BASE_SENSITIVITY;

    this.isGrounded = true;
    this.isSprinting = false;
    this.isCrouching = false;
    this.isSliding = false;
    this.surface = SURFACE_TYPES.CONCRETE;

    this._currentHeight = GAME_CONFIG.playerHeight;
    this._currentEyeOffset = GAME_CONFIG.playerHeight - 0.12;
    this._keys = new Set();
    this._touchMove = { fwd: 0, right: 0, sprint: false, crouch: false };

    // Slide & jump timing
    this._slideTimer = 0;
    this._slideCooldown = 0;
    this._slideDir = new THREE.Vector3(0, 0, -1);
    this._coyoteTimer = 0;
    this._jumpBufferTimer = 0;
    this._wasGrounded = true;
    this._peakAirVelY = 0;

    // Head bob & footsteps
    this._bobPhase = 0;
    this._stepDistance = 0;
    this._nextStepDist = 1.9;
    this._cameraRoll = 0;

    // Recoil, shake & damage punch
    this._recoilPitchOffset = 0;
    this._recoilYawOffset = 0;
    this._recoilPitchVel = 0;
    this._recoilYawVel = 0;
    this._shakeAmount = 0;
    this._shakeTime = 0;
    this._punchPitch = 0;
    this._punchRoll = 0;

    this.reset(mapData?.playerSpawn || { x: 0, y: 0, z: 19.2, yaw: 0 });
  }

  /**
   * Clears all held keys and transient movement flags (safe on blur/pause/reset).
   */
  clearInputs() {
    this._keys.clear();
    this._touchMove.fwd = 0;
    this._touchMove.right = 0;
    this._touchMove.sprint = false;
    this._touchMove.crouch = false;
    this._jumpBufferTimer = 0;
    this._coyoteTimer = 0;
    this.isSprinting = false;
    this.isSliding = false;
    this._slideTimer = 0;
    this.velocity.x = 0;
    this.velocity.z = 0;
  }

  setTouchMove(fwd = 0, right = 0, sprint = false) {
    this._touchMove.fwd = Math.max(-1, Math.min(1, fwd));
    this._touchMove.right = Math.max(-1, Math.min(1, right));
    this._touchMove.sprint = Boolean(sprint);
  }

  setTouchCrouch(down = false) {
    this._touchMove.crouch = Boolean(down);
  }

  triggerTouchJump() {
    this._jumpBufferTimer = 0.12;
  }

  triggerTouchSlide() {
    if (this.isGrounded && !this.isSliding && this._slideCooldown <= 0) {
      this._startSlide();
    }
  }

  reset(spawnPoint = { x: 0, y: 0, z: 19.2, yaw: 0 }) {
    this.clearInputs();

    this.position.set(spawnPoint.x ?? 0, spawnPoint.y ?? 0, spawnPoint.z ?? 19.2);
    this.velocity.set(0, 0, 0);
    this.yaw = spawnPoint.yaw ?? 0;
    this.pitch = 0;

    this.isGrounded = true;
    this._wasGrounded = true;
    this.isSprinting = false;
    this.isCrouching = false;
    this.isSliding = false;
    this._slideTimer = 0;
    this._slideCooldown = 0;
    this._coyoteTimer = 0;
    this._jumpBufferTimer = 0;
    this._peakAirVelY = 0;

    this._currentHeight = GAME_CONFIG.playerHeight;
    this._currentEyeOffset = GAME_CONFIG.playerHeight - 0.12;
    this._bobPhase = 0;
    this._stepDistance = 0;
    this._nextStepDist = 1.85;
    this._cameraRoll = 0;

    this._recoilPitchOffset = 0;
    this._recoilYawOffset = 0;
    this._recoilPitchVel = 0;
    this._recoilYawVel = 0;
    this._shakeAmount = 0;
    this._shakeTime = 0;
    this._punchPitch = 0;
    this._punchRoll = 0;

    const ground = getSurfaceHeightAt(this.position.x, this.position.z, this.position.y, this.mapData);
    this.position.y = ground.y;
    this.surface = ground.surface;

    this._applyCameraTransform(false, false);
  }

  /**
   * Scales UI sensitivity multiplier (0.2..2.5) against BASE_SENSITIVITY (0.0022).
   */
  setSensitivity(val) {
    const mult = Number.isFinite(val) ? val : 1.0;
    const raw = mult < 0.05 ? mult : BASE_SENSITIVITY * mult;
    this.sensitivity = Math.max(0.0003, Math.min(0.01, raw));
  }

  onMouseMove(dx, dy, isAds = false) {
    const sens = isAds ? this.sensitivity * 0.56 : this.sensitivity;
    this.yaw -= dx * sens;
    this.pitch -= dy * sens;
    this.pitch = Math.max(-1.42, Math.min(1.42, this.pitch));
  }

  onKeyDown(code) {
    const alreadyDown = this._keys.has(code);
    this._keys.add(code);

    if (code === 'Space' && !alreadyDown) {
      this._jumpBufferTimer = 0.12;
    }

    if (
      !alreadyDown &&
      (code === 'KeyC' || code === 'ControlLeft' || code === 'ControlRight') &&
      this.isGrounded &&
      !this.isSliding &&
      this._slideCooldown <= 0
    ) {
      const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
      if (this.isSprinting || horizSpeed >= GAME_CONFIG.sprintSpeed * 0.72) {
        this._startSlide();
      }
    }
  }

  onKeyUp(code) {
    this._keys.delete(code);
  }

  _startSlide() {
    this.isSliding = true;
    this.isCrouching = true;
    this.isSprinting = false;
    this._slideTimer = GAME_CONFIG.slideDuration;
    this._slideCooldown = 0.85;

    const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    if (horizSpeed > 0.5) {
      this._slideDir.set(this.velocity.x / horizSpeed, 0, this.velocity.z / horizSpeed);
    } else {
      this._slideDir.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    }

    this.velocity.x = this._slideDir.x * GAME_CONFIG.slideSpeed;
    this.velocity.z = this._slideDir.z * GAME_CONFIG.slideSpeed;

    if (this.soundEngine && typeof this.soundEngine.playSlide === 'function') {
      this.soundEngine.playSlide();
    }
    if (typeof this.onSlide === 'function') {
      this.onSlide();
    }
  }

  addCameraShake(amount) {
    this._shakeAmount = Math.min(0.45, Math.max(this._shakeAmount, amount));
  }

  addRecoil(pitchImpulse, yawImpulse = 0) {
    this._recoilPitchOffset += pitchImpulse;
    this._recoilYawOffset += yawImpulse;
    this._recoilPitchOffset = Math.min(0.18, this._recoilPitchOffset);
    this._recoilYawOffset = Math.max(-0.1, Math.min(0.1, this._recoilYawOffset));
  }

  addDamagePunch(fromPos) {
    if (!fromPos) {
      this._punchPitch -= 0.045;
      this._punchRoll += (Math.random() > 0.5 ? 1 : -1) * 0.05;
      return;
    }

    const dx = fromPos.x - this.position.x;
    const dz = fromPos.z - this.position.z;
    const len = Math.hypot(dx, dz) || 1;
    const toX = dx / len;
    const toZ = dz / len;

    const fwdX = -Math.sin(this.yaw);
    const fwdZ = -Math.cos(this.yaw);
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);

    const forwardDot = toX * fwdX + toZ * fwdZ;
    const rightDot = toX * rightX + toZ * rightZ;

    this._punchPitch -= 0.032 + Math.max(0, forwardDot) * 0.025;
    this._punchRoll += -rightDot * 0.055;
    this.addCameraShake(0.12);
  }

  update(dt, moveSpeedMult = 1, isAds = false, speedBoostMult = 1) {
    const safeDt = Math.min(dt, 0.05);
    this._slideCooldown = Math.max(0, this._slideCooldown - safeDt);
    this._jumpBufferTimer = Math.max(0, this._jumpBufferTimer - safeDt);

    const keyFwd =
      (this._keys.has('KeyW') || this._keys.has('ArrowUp') ? 1 : 0) -
      (this._keys.has('KeyS') || this._keys.has('ArrowDown') ? 1 : 0);
    const keyRight =
      (this._keys.has('KeyD') || this._keys.has('ArrowRight') ? 1 : 0) -
      (this._keys.has('KeyA') || this._keys.has('ArrowLeft') ? 1 : 0);

    const moveFwd = Math.max(-1, Math.min(1, keyFwd + this._touchMove.fwd));
    const moveRight = Math.max(-1, Math.min(1, keyRight + this._touchMove.right));

    const wantsCrouch =
      this._keys.has('KeyC') ||
      this._keys.has('ControlLeft') ||
      this._keys.has('ControlRight') ||
      this._touchMove.crouch;

    const wantsSprint =
      (this._keys.has('ShiftLeft') || this._keys.has('ShiftRight') || this._touchMove.sprint) &&
      moveFwd > 0.1 &&
      !isAds &&
      !this.isSliding;

    if (this.isSliding) {
      this._slideTimer -= safeDt;
      const slideProgress = 1 - Math.max(0, this._slideTimer / GAME_CONFIG.slideDuration);
      const slideTargetSpeed =
        GAME_CONFIG.slideSpeed * (1 - slideProgress * 0.62) * speedBoostMult;

      const rightX = Math.cos(this.yaw);
      const rightZ = -Math.sin(this.yaw);
      const steerX = rightX * moveRight * 1.4;
      const steerZ = rightZ * moveRight * 1.4;

      this.velocity.x = this._slideDir.x * slideTargetSpeed + steerX;
      this.velocity.z = this._slideDir.z * slideTargetSpeed + steerZ;

      if (this._slideTimer <= 0 || (!this.isGrounded && this.velocity.y > 1.0)) {
        this.isSliding = false;
      }
    }

    const colliders = this.mapData?.colliders || [];
    const ramps = this.mapData?.ramps || [];
    let mustStayCrouched = false;
    if (this.isCrouching && !wantsCrouch && !this.isSliding) {
      const ceilY = getCeilingHeightAt(
        this.position.x,
        this.position.z,
        GAME_CONFIG.playerRadius,
        this.position.y,
        this.position.y + GAME_CONFIG.playerHeight + 0.08,
        colliders,
        ramps
      );
      if (ceilY < this.position.y + GAME_CONFIG.playerHeight + 0.04) {
        mustStayCrouched = true;
      }
    }

    this.isCrouching = this.isSliding || wantsCrouch || mustStayCrouched;
    this.isSprinting = wantsSprint && !this.isCrouching && !mustStayCrouched;

    const targetHeight = this.isCrouching ? GAME_CONFIG.crouchHeight : GAME_CONFIG.playerHeight;
    const targetEyeOffset = this.isSliding
      ? GAME_CONFIG.crouchHeight - 0.24
      : targetHeight - 0.12;
    const heightLerp = 1 - Math.exp(-14 * safeDt);
    this._currentHeight += (targetHeight - this._currentHeight) * heightLerp;
    this._currentEyeOffset += (targetEyeOffset - this._currentEyeOffset) * heightLerp;

    if (!this.isSliding) {
      let baseSpeed = GAME_CONFIG.walkSpeed;
      if (this.isSprinting) {
        baseSpeed = GAME_CONFIG.sprintSpeed;
      } else if (this.isCrouching) {
        baseSpeed = GAME_CONFIG.crouchSpeed;
      } else if (isAds) {
        baseSpeed = GAME_CONFIG.walkSpeed * 0.68;
      }

      const maxSpeed = baseSpeed * moveSpeedMult * speedBoostMult;

      const fwdX = -Math.sin(this.yaw);
      const fwdZ = -Math.cos(this.yaw);
      const rightX = Math.cos(this.yaw);
      const rightZ = -Math.sin(this.yaw);

      let wishX = fwdX * moveFwd + rightX * moveRight;
      let wishZ = fwdZ * moveFwd + rightZ * moveRight;
      const wishLen = Math.hypot(wishX, wishZ);
      if (wishLen > 0) {
        wishX /= wishLen;
        wishZ /= wishLen;
      }

      const targetVx = wishX * maxSpeed;
      const targetVz = wishZ * maxSpeed;
      const accel = this.isGrounded ? (wishLen > 0 ? 15.0 : 12.5) : 4.2;
      const blend = 1 - Math.exp(-accel * safeDt);

      this.velocity.x += (targetVx - this.velocity.x) * blend;
      this.velocity.z += (targetVz - this.velocity.z) * blend;

      if (wishLen === 0 && this.isGrounded && Math.hypot(this.velocity.x, this.velocity.z) < 0.08) {
        this.velocity.x = 0;
        this.velocity.z = 0;
      }
    }

    if (this.isGrounded) {
      this._coyoteTimer = 0.1;
    } else {
      this._coyoteTimer = Math.max(0, this._coyoteTimer - safeDt);
    }

    if (this._jumpBufferTimer > 0 && this._coyoteTimer > 0) {
      this._jumpBufferTimer = 0;
      this._coyoteTimer = 0;
      this.isGrounded = false;
      this.isSliding = false;
      this.velocity.y = GAME_CONFIG.jumpVelocity;
      if (this.soundEngine && typeof this.soundEngine.playJump === 'function') {
        this.soundEngine.playJump();
      }
    }

    if (!this.isGrounded) {
      this.velocity.y -= GAME_CONFIG.gravity * safeDt;
      if (this.velocity.y < this._peakAirVelY) {
        this._peakAirVelY = this.velocity.y;
      }
    }

    const prevX = this.position.x;
    const prevZ = this.position.z;
    this.position.x += this.velocity.x * safeDt;
    this.position.z += this.velocity.z * safeDt;

    resolveCapsuleXZ(
      this.position,
      GAME_CONFIG.playerRadius,
      this.position.y,
      this._currentHeight,
      colliders,
      this.mapData?.bounds
    );

    if (safeDt > 0.0001) {
      const actualVx = (this.position.x - prevX) / safeDt;
      const actualVz = (this.position.z - prevZ) / safeDt;
      if (Math.abs(actualVx - this.velocity.x) > 1.5) this.velocity.x = actualVx;
      if (Math.abs(actualVz - this.velocity.z) > 1.5) this.velocity.z = actualVz;
    }

    // Vertical integration & ceiling / open-ramp underside collision
    const nextY = this.position.y + this.velocity.y * safeDt;
    if (this.velocity.y > 0) {
      const ceilY = getCeilingHeightAt(
        this.position.x,
        this.position.z,
        GAME_CONFIG.playerRadius,
        this.position.y,
        nextY + this._currentHeight,
        colliders,
        ramps
      );
      if (nextY + this._currentHeight > ceilY) {
        this.position.y = Math.max(0, ceilY - this._currentHeight);
        this.velocity.y = 0;
      } else {
        this.position.y = nextY;
      }
    } else {
      this.position.y = nextY;
    }

    const groundInfo = getSurfaceHeightAt(
      this.position.x,
      this.position.z,
      this.position.y,
      this.mapData
    );
    const groundY = groundInfo.y;
    this.surface = groundInfo.surface;

    const snapDownTolerance = this._wasGrounded
      ? (groundInfo.onRamp ? 0.55 : 0.34)
      : 0.08;

    if (this.position.y <= groundY + 0.02 || (this.velocity.y <= 0 && this.position.y - groundY <= snapDownTolerance)) {
      if (!this._wasGrounded && this._peakAirVelY < -4.5) {
        const impactIntensity = Math.min(1.5, Math.abs(this._peakAirVelY) / 14);
        this.addCameraShake(impactIntensity * 0.06);
        this._punchPitch -= impactIntensity * 0.028;
        if (this.soundEngine && typeof this.soundEngine.playLand === 'function') {
          this.soundEngine.playLand(impactIntensity);
        }
      }
      this.position.y = groundY;
      this.velocity.y = 0;
      this.isGrounded = true;
      this._peakAirVelY = 0;
    } else {
      this.isGrounded = false;
    }

    this._wasGrounded = this.isGrounded;

    const movedDist = Math.hypot(this.position.x - prevX, this.position.z - prevZ);
    const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    const isMoving = movedDist > 0.002 && horizSpeed > 0.4;

    if (this.isGrounded && isMoving && !this.isSliding) {
      this._stepDistance += movedDist;
      if (this._stepDistance >= this._nextStepDist) {
        this._stepDistance = 0;
        this._nextStepDist = this.isSprinting ? 2.15 : this.isCrouching ? 1.45 : 1.78;
        if (this.soundEngine && typeof this.soundEngine.playFootstep === 'function') {
          this.soundEngine.playFootstep(this.surface, this.isSprinting);
        }
      }
      const bobRate = this.isSprinting ? 13.5 : this.isCrouching ? 7.2 : 9.8;
      this._bobPhase += safeDt * bobRate;
    } else {
      this._bobPhase *= Math.exp(-8 * safeDt);
    }

    const recoilDamp = Math.exp(-13.5 * safeDt);
    this._recoilPitchOffset *= recoilDamp;
    this._recoilYawOffset *= recoilDamp;

    this._shakeAmount *= Math.exp(-11 * safeDt);
    this._shakeTime += safeDt * 42;

    const punchDamp = Math.exp(-10 * safeDt);
    this._punchPitch *= punchDamp;
    this._punchRoll *= punchDamp;

    const targetRoll = this.isSliding
      ? 0.075
      : -moveRight * (this.isSprinting ? 0.022 : 0.011);
    this._cameraRoll += (targetRoll - this._cameraRoll) * (1 - Math.exp(-10 * safeDt));

    this._applyCameraTransform(isMoving, isAds);

    return {
      speed: horizSpeed,
      isMoving,
      isSprinting: this.isSprinting,
      isCrouching: this.isCrouching,
      isSliding: this.isSliding,
      isGrounded: this.isGrounded,
      surface: this.surface,
    };
  }

  _applyCameraTransform(isMoving = false, isAds = false) {
    const bobScale = !this.isGrounded || this.isSliding
      ? 0
      : isAds
        ? 0.008
        : this.isSprinting
          ? 0.052
          : isMoving
            ? 0.028
            : 0;

    const bobY = Math.sin(this._bobPhase * 2) * bobScale;
    const bobX = Math.cos(this._bobPhase) * bobScale * 0.55;

    const shakeMag = this._shakeAmount * 0.032;
    const shakePitch = Math.sin(this._shakeTime * 1.13) * shakeMag;
    const shakeYaw = Math.cos(this._shakeTime * 0.89) * shakeMag;
    const shakeRoll = Math.sin(this._shakeTime * 1.47) * shakeMag * 0.7;

    this.eyePosition.set(
      this.position.x,
      this.position.y + this._currentEyeOffset + bobY,
      this.position.z
    );

    _tempVec.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)).multiplyScalar(bobX);
    this.camera.position.copy(this.eyePosition).add(_tempVec);

    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw + this._recoilYawOffset + shakeYaw;
    this.camera.rotation.x = Math.max(
      -1.45,
      Math.min(1.45, this.pitch + this._recoilPitchOffset + this._punchPitch + shakePitch)
    );
    this.camera.rotation.z = this._cameraRoll + this._punchRoll + shakeRoll;
  }
}
