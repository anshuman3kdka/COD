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
      alpha: true,
      powerPreference: 'default',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(w, h, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.24;

    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(34, w / Math.max(1, h), 0.1, 20);
    this.camera.position.set(0, 1.15, 3.45);
    this.camera.lookAt(0, 0.96, 0);

    // 3-point retro studio lighting + soft front fill so visors, pouches & dials read crisply
    const hemi = new THREE.HemisphereLight(0xfff4e2, 0x32404e, 1.35);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffe9c8, 2.25);
    key.position.set(2.4, 3.4, 3.2);
    this.scene.add(key);

    const fill = new THREE.DirectionalLight(0xf6f0e4, 1.25);
    fill.position.set(-1.2, 1.5, 4.2);
    this.scene.add(fill);

    const rim = new THREE.DirectionalLight(0x88d4f2, 1.45);
    rim.position.set(-2.5, 2.2, -2.5);
    this.scene.add(rim);

    // Turntable & subtle radar pedestal
    this.turntable = new THREE.Group();
    this.scene.add(this.turntable);

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.74, 0.06, 28),
      new THREE.MeshStandardMaterial({ color: 0x1e252e, roughness: 0.6, metalness: 0.45 })
    );
    base.position.y = -0.03;
    this.turntable.add(base);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.64, 0.012, 8, 40),
      new THREE.MeshBasicMaterial({ color: 0xf5a623, transparent: true, opacity: 0.7 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.005;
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
