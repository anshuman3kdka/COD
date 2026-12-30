import * as THREE from 'three';
import { ENEMY_TYPES } from './config.js';
import {
  HUMANOID_SPEC,
  createSharedRigAssets,
  buildSoldierRig,
  applySkin,
  disposeSoldierRig,
} from './characterRig.js';

/**
 * Lightweight lazy-initialized 3D rotating turntable for previewing operator skins
 * inside the Armory modal. Pauses its RAF loop automatically when hidden.
 */
export class SkinPreviewRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.initialized = false;
    this.running = false;
    this.rafId = 0;
    this.lastTs = 0;
    this.elapsed = 0;
    this.targetYaw = 0;
    this.autoSpin = true;
    this.dragging = false;
    this.lastPointerX = 0;
    this.pendingSkinDef = null;

    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.rigAssets = null;
    this.rig = null;
    this.turntable = null;
  }

  _init() {
    if (this.initialized || !this.canvas) return;
    this.initialized = true;

    const w = this.canvas.clientWidth || 320;
    const h = this.canvas.clientHeight || 340;

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'default',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(w, h, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xdcd3bc);

    this.camera = new THREE.PerspectiveCamera(34, w / Math.max(1, h), 0.1, 20);
    this.camera.position.set(0, 1.15, 3.45);
    this.camera.lookAt(0, 0.96, 0);

    // Warm 1979 tungsten studio lighting against cream inspection stage
    const hemi = new THREE.HemisphereLight(0xfff6e5, 0x8a7d66, 1.3);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff0d4, 2.15);
    key.position.set(2.4, 3.6, 3.2);
    this.scene.add(key);

    const fill = new THREE.DirectionalLight(0xf3ebda, 1.05);
    fill.position.set(-1.6, 1.6, 4.0);
    this.scene.add(fill);

    const rim = new THREE.DirectionalLight(0x9fb0aa, 1.15);
    rim.position.set(-2.6, 2.2, -2.5);
    this.scene.add(rim);

    // Warm anodized inspection turntable pedestal
    this.turntable = new THREE.Group();
    this.scene.add(this.turntable);

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.75, 0.065, 32),
      new THREE.MeshStandardMaterial({ color: 0x3a2d25, roughness: 0.72, metalness: 0.25 })
    );
    base.position.y = -0.0325;
    this.turntable.add(base);

    const plate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.61, 0.62, 0.014, 32),
      new THREE.MeshStandardMaterial({ color: 0xc7c1b2, roughness: 0.58, metalness: 0.35 })
    );
    plate.position.y = 0.005;
    this.turntable.add(plate);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.635, 0.013, 8, 44),
      new THREE.MeshStandardMaterial({ color: 0xd94426, roughness: 0.45, metalness: 0.2 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.008;
    this.turntable.add(ring);

    // Build a single preview soldier rig
    this.rigAssets = createSharedRigAssets(null);
    this.rig = buildSoldierRig({
      assets: this.rigAssets,
      scene: this.scene,
      typeDef: ENEMY_TYPES.rifleman,
      enemyId: 0,
      team: 'alpha',
      useTeamMats: false,
      skinDef: this.pendingSkinDef,
    });
    // Hide the weapon in turntable preview so chest rigs & backpacks read cleanly
    if (this.rig.gunPivot) this.rig.gunPivot.visible = false;
    // Relax arms into neutral A-pose so torso/shoulders read cleanly
    this.rig.rightArm.armPivot.rotation.set(0.0, 0.0, -0.26);
    this.rig.rightArm.elbowPivot.rotation.set(-0.14, 0, 0.0);
    this.rig.leftArm.armPivot.rotation.set(0.0, 0.0, 0.26);
    this.rig.leftArm.elbowPivot.rotation.set(-0.14, 0, 0.0);
    this.rig.hips.position.y = HUMANOID_SPEC.hipY - 0.012;
    this.turntable.add(this.rig.root);

    // Drag to spin
    this.canvas.addEventListener('pointerdown', (e) => {
      this.dragging = true;
      this.autoSpin = false;
      this.lastPointerX = e.clientX;
      try { this.canvas.setPointerCapture(e.pointerId); } catch {}
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      const dx = e.clientX - this.lastPointerX;
      this.lastPointerX = e.clientX;
      this.targetYaw += dx * 0.014;
    });
    const endDrag = () => { this.dragging = false; };
    this.canvas.addEventListener('pointerup', endDrag);
    this.canvas.addEventListener('pointercancel', endDrag);
  }

  setSkin(skinDef) {
    this.pendingSkinDef = skinDef || null;
    if (!this.initialized || !this.rig) return;
    applySkin(this.rig, skinDef);
    // Keep neutral A-pose & weapon hidden after skin swap
    if (this.rig.gunPivot) this.rig.gunPivot.visible = false;
    this.rig.rightArm.armPivot.rotation.set(0.0, 0.0, -0.26);
    this.rig.rightArm.elbowPivot.rotation.set(-0.14, 0, 0.0);
    this.rig.leftArm.armPivot.rotation.set(0.0, 0.0, 0.26);
    this.rig.leftArm.elbowPivot.rotation.set(-0.14, 0, 0.0);
    // Adjust camera distance smoothly for taller Warlord/Gold skins
    const s = this.rig.baseScale * (this.rig.heightScale || 1.0);
    this.camera.position.set(0, 1.12 * s, 3.45 * Math.max(0.95, s));
    this.camera.lookAt(0, 0.96 * s, 0);
  }

  setViewAngle(angle) {
    this.autoSpin = false;
    if (angle === 'front') this.targetYaw = 0;
    else if (angle === 'side') this.targetYaw = -Math.PI * 0.5;
    else if (angle === 'back') this.targetYaw = Math.PI;
    else this.autoSpin = true;
  }

  resize() {
    if (!this.initialized || !this.renderer || !this.canvas) return;
    const w = this.canvas.clientWidth || 320;
    const h = this.canvas.clientHeight || 340;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  resume() {
    this._init();
    this.resize();
    if (this.running) return;
    this.running = true;
    this.lastTs = performance.now();
    const tick = (ts) => {
      if (!this.running) return;
      const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
      this.lastTs = ts;
      this.elapsed += dt;

      if (this.autoSpin) {
        this.targetYaw += dt * 0.52;
      }
      if (this.turntable) {
        this.turntable.rotation.y += (this.targetYaw - this.turntable.rotation.y) * Math.min(1, dt * 8);
      }
      if (this.rig?.spine) {
        this.rig.spine.position.y = HUMANOID_SPEC.spineOffsetY + Math.sin(this.elapsed * 2.1) * 0.01;
      }
      this.renderer.render(this.scene, this.camera);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  pause() {
    this.running = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  dispose() {
    this.pause();
    if (this.rig) disposeSoldierRig(this.rig);
    this.renderer?.dispose?.();
    this.initialized = false;
  }
}
