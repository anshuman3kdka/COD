import * as THREE from 'three';
import { WEAPONS, WEAPON_ORDER, GAME_CONFIG, SURFACE_TYPES } from './config.js';
import { getSurfaceHeightAt } from './physics.js';

const _raycaster = new THREE.Raycaster();
const _ndcCenter = new THREE.Vector2(0, 0);
const _tmpVecA = new THREE.Vector3();
const _tmpVecB = new THREE.Vector3();
const _tmpVecC = new THREE.Vector3();
const _tmpForward = new THREE.Vector3();
const _tmpRight = new THREE.Vector3();
const _tmpUp = new THREE.Vector3();
const _tmpNormal = new THREE.Vector3();
const _tmpNormalMat = new THREE.Matrix3();
const _camQuat = new THREE.Quaternion();
const _tmpTracerStart = new THREE.Vector3();
const _tmpOffset = new THREE.Vector3();
const _tmpCamPos = new THREE.Vector3();

function createHoloReticleTexture(style = 'eotech') {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 256, 256);

    const cx = 128;
    const cy = 128;

    if (style === 'eotech') {
        // Outer glow halo
        const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 86);
        glow.addColorStop(0, 'rgba(255,40,30,0.45)');
        glow.addColorStop(0.55, 'rgba(255,30,20,0.12)');
        glow.addColorStop(1, 'rgba(255,0,0,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, 256, 256);

        // EOTech tactical ring + 4 ticks
        ctx.strokeStyle = 'rgba(255,48,36,0.95)';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.arc(cx, cy, 52, 0, Math.PI * 2);
        ctx.stroke();

        ctx.lineWidth = 4;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            ctx.beginPath();
            ctx.moveTo(cx + dx * 45, cy + dy * 45);
            ctx.lineTo(cx + dx * 68, cy + dy * 68);
            ctx.stroke();
        }

        // Hot center dot
        ctx.fillStyle = 'rgba(255,215,205,1)';
        ctx.beginPath();
        ctx.arc(cx, cy, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,40,30,1)';
        ctx.beginPath();
        ctx.arc(cx, cy, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,240,235,1)';
        ctx.beginPath();
        ctx.arc(cx, cy, 4.2, 0, Math.PI * 2);
        ctx.fill();
    } else {
        // MP7 micro reflex crisp amber-red dot
        const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 54);
        glow.addColorStop(0, 'rgba(255,95,40,0.75)');
        glow.addColorStop(0.4, 'rgba(255,50,20,0.25)');
        glow.addColorStop(1, 'rgba(255,0,0,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, 256, 256);

        ctx.fillStyle = 'rgba(255,70,40,1)';
        ctx.beginPath();
        ctx.arc(cx, cy, 14, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(255,235,210,1)';
        ctx.beginPath();
        ctx.arc(cx, cy, 6.5, 0, Math.PI * 2);
        ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
}

function createMuzzleFlashTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 128, 128);

    const cx = 64;
    const cy = 64;
    const rad = ctx.createRadialGradient(cx, cy, 2, cx, cy, 60);
    rad.addColorStop(0, 'rgba(255,255,240,1)');
    rad.addColorStop(0.22, 'rgba(255,230,145,0.95)');
    rad.addColorStop(0.55, 'rgba(255,145,45,0.45)');
    rad.addColorStop(1, 'rgba(255,80,10,0)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, 128, 128);

    // Sharp star petals
    ctx.save();
    ctx.translate(cx, cy);
    for (let i = 0; i < 6; i++) {
        ctx.rotate(Math.PI / 3);
        const pg = ctx.createLinearGradient(0, 0, 0, -58);
        pg.addColorStop(0, 'rgba(255,255,220,0.95)');
        pg.addColorStop(0.5, 'rgba(255,180,70,0.55)');
        pg.addColorStop(1, 'rgba(255,100,20,0)');
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.moveTo(-7, 0);
        ctx.lineTo(0, -58);
        ctx.lineTo(7, 0);
        ctx.closePath();
        ctx.fill();
    }
    ctx.restore();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
}

function addBox(parent, w, h, d, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    if (rx || ry || rz) mesh.rotation.set(rx, ry, rz);
    mesh.renderOrder = 10;
    parent.add(mesh);
    return mesh;
}

function addCyl(parent, rt, rb, len, segs, mat, x = 0, y = 0, z = 0, rx = Math.PI / 2, ry = 0, rz = 0) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, len, segs), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    mesh.renderOrder = 10;
    parent.add(mesh);
    return mesh;
}

function createPicatinnyRail(parent, length, width, y, zCenter, mat, step = 0.022) {
    const teeth = Math.max(2, Math.floor(length / step));
    const startZ = zCenter - length * 0.5 + step * 0.5;
    addBox(parent, width, 0.008, length, mat, 0, y - 0.003, zCenter);
    for (let i = 0; i < teeth; i++) {
        addBox(parent, width * 1.04, 0.006, step * 0.52, mat, 0, y + 0.003, startZ + i * step);
    }
}

export class WeaponSystem {
    constructor(camera, scene, textureLib, soundEngine, vfxManager, mapData) {
        this.camera = camera;
        this.scene = scene;
        this.textureLib = textureLib;
        this.soundEngine = soundEngine;
        this.vfxManager = vfxManager;
        this.mapData = mapData;

        // Ensure near plane is tight enough for scaled anti-clipping viewmodels
        if (this.camera.near > 0.04) {
            this.camera.near = 0.04;
            this.camera.updateProjectionMatrix();
        }

        // Shared weapon materials (with safe fallbacks)
        const m = textureLib?.materials || {};
        this.mats = {
            gunmetal: m.gunmetal || new THREE.MeshStandardMaterial({ color: 0x32373d, metalness: 0.78, roughness: 0.36 }),
            polymer: m.polymer || new THREE.MeshStandardMaterial({ color: 0x1e2226, metalness: 0.18, roughness: 0.68 }),
            weaponTan: m.weaponTan || new THREE.MeshStandardMaterial({ color: 0x9b8662, metalness: 0.22, roughness: 0.62 }),
            chrome: m.chrome || new THREE.MeshStandardMaterial({ color: 0xcfd6de, metalness: 0.94, roughness: 0.18 }),
            metalDark: m.metalDark || new THREE.MeshStandardMaterial({ color: 0x1b1f24, metalness: 0.72, roughness: 0.45 }),
            camoOlive: m.camoOlive || new THREE.MeshStandardMaterial({ color: 0x4b533b, metalness: 0.08, roughness: 0.85 }),
            camoDark: m.camoDark || new THREE.MeshStandardMaterial({ color: 0x26292d, metalness: 0.12, roughness: 0.78 }),
            emissiveRed: m.emissiveRed || new THREE.MeshBasicMaterial({ color: 0xff2a2a, toneMapped: false }),
            emissiveWarm: m.emissiveWarm || new THREE.MeshBasicMaterial({ color: 0xffb84a, toneMapped: false }),
            glove: new THREE.MeshStandardMaterial({ color: 0x242622, roughness: 0.82, metalness: 0.08 }),
            gloveLeather: new THREE.MeshStandardMaterial({ color: 0x3c3429, roughness: 0.72, metalness: 0.08 }),
            opticGlass: new THREE.MeshBasicMaterial({
                color: 0x8cc8dc,
                transparent: true,
                opacity: 0.18,
                depthWrite: false,
                side: THREE.DoubleSide,
            }),
            brass: new THREE.MeshStandardMaterial({ color: 0xd9ad45, metalness: 0.9, roughness: 0.24 }),
            laserGreen: new THREE.MeshBasicMaterial({ color: 0x34ff66, toneMapped: false }),
            scopeLens: new THREE.MeshStandardMaterial({
                color: 0x0f2533,
                metalness: 0.95,
                roughness: 0.08,
                emissive: 0x091822,
                emissiveIntensity: 0.5,
            }),
        };

        this.holoTex = createHoloReticleTexture('eotech');
        this.reflexTex = createHoloReticleTexture('reflex');
        this.flashTex = createMuzzleFlashTexture();

        this.viewmodelGroup = new THREE.Group();
        this.viewmodelGroup.name = 'viewmodel-group';
        this.camera.add(this.viewmodelGroup);
        if (!this.camera.parent) {
            this.scene.add(this.camera);
        }

        // Subtle local viewmodel fill & cool rim lights (tight range so they never wash out walls!)
        this.vmFillLight = new THREE.PointLight(0xffe8cc, 0.95, 0.9, 2);
        this.vmFillLight.position.set(0.16, 0.16, -0.05);
        this.viewmodelGroup.add(this.vmFillLight);

        this.vmRimLight = new THREE.PointLight(0xaecfff, 0.55, 0.85, 2);
        this.vmRimLight.position.set(-0.14, 0.08, -0.18);
        this.viewmodelGroup.add(this.vmRimLight);

        // Dynamic muzzle flash light positioned at active weapon muzzle
        this.muzzleLight = new THREE.PointLight(0xffb44c, 0, 12, 1.8);
        this.muzzleLight.visible = false;
        this.scene.add(this.muzzleLight);
        this.muzzleLightTimer = 0;

        // Shared reusable grenade geometries/materials (zero leaks per throw)
        this._grenadeAssets = {
            bodyGeom: new THREE.SphereGeometry(0.085, 10, 8),
            collarGeom: new THREE.CylinderGeometry(0.032, 0.036, 0.05, 8),
            leverGeom: new THREE.BoxGeometry(0.018, 0.11, 0.014),
            ledGeom: new THREE.SphereGeometry(0.022, 6, 6),
            ledRedMat: new THREE.MeshBasicMaterial({ color: 0xff2222, toneMapped: false }),
            ledAmberMat: new THREE.MeshBasicMaterial({ color: 0xffbb22, toneMapped: false }),
        };

        // Build all 3 detailed procedural weapon viewmodels
        this.models = {
            m4a1: this._buildM4A1(),
            mp7: this._buildMP7(),
            m24: this._buildM24(),
        };

        for (const id of WEAPON_ORDER) {
            this.models[id].root.visible = false;
            this.viewmodelGroup.add(this.models[id].root);
        }

        // Active thrown grenades in world space
        this.grenadesList = [];
        this.grenadeGroup = new THREE.Group();
        this.grenadeGroup.name = 'grenades-group';
        this.scene.add(this.grenadeGroup);

        // State
        this.ammo = {};
        this.maxGrenades = 3;
        this.grenades = 3;
        this.currentWeaponId = 'm4a1';
        this.prevWeaponId = 'mp7';
        this.pendingWeaponId = null;
        this.switchPhase = 'idle'; // 'idle' | 'lower' | 'raise'
        this.switchTimer = 0;

        this.isFiring = false;
        this.isAds = false;
        this.adsProgress = 0;
        this.fireCooldown = 0;
        this.semiTriggerLocked = false;

        this.isReloading = false;
        this.reloadElapsed = 0;
        this.reloadDuration = 2.0;
        this.reloadStage = 0;

        // M24 bolt cycle after each shot
        this.isBoltCycling = false;
        this.boltCycleElapsed = 0;
        this.boltCycleDuration = 0.88;
        this.boltEjected = false;
        this.boltSoundPlayed = false;

        // Procedural sway, bob, recoil
        this.swayTargetX = 0;
        this.swayTargetY = 0;
        this.swayX = 0;
        this.swayY = 0;
        this.bobTime = 0;
        this.bobAmount = 0;
        this.sprintBlend = 0;
        this.slideBlend = 0;

        this.recoilZ = 0;
        this.recoilRotX = 0;
        this.recoilRotZ = 0;
        this.muzzleFlashTimer = 0;
        this.spreadBloom = 0;
        this.currentSpreadPx = 14;
        this.elapsed = 0;

        // Shot events accumulated for main.js camera recoil / accuracy tracking
        this._pendingShots = { shotsFired: 0, recoilPitch: 0, recoilYaw: 0, shake: 0 };

        // Runtime perk / meta / buff modifiers
        this.mods = {
            reloadMult: 1.0,
            damageMult: 1.0,
            pierceCount: 0,
            adsSpeedMult: 1.0,
            fragRadiusMult: 1.0,
            fragDamageMult: 1.0,
            reserveMult: 1.0,
            extraMaxFrags: 0,
            instaKill: false,
        };

        this.reset('m4a1');
    }

    setModifiers(patch = {}) {
        this.mods = { ...this.mods, ...patch };
        this.maxGrenades = 3 + (this.mods.extraMaxFrags || 0);
        if (this.grenades > this.maxGrenades) this.grenades = this.maxGrenades;
    }

    applyCamo(camoDef) {
        if (!camoDef) return;
        const setColor = (mat, hex) => {
            if (mat && mat.color && typeof hex === 'number') {
                mat.color.setHex(hex);
            }
        };
        setColor(this.mats.gunmetal, camoDef.gunmetal);
        setColor(this.mats.polymer, camoDef.polymer);
        setColor(this.mats.weaponTan, camoDef.tan);
        // Also update M24 cloned materials if stored
        const m24 = this.models.m24;
        if (m24?.materials) {
            for (const mat of m24.materials) {
                if (mat.color && mat.metalness >= 0.7 && mat.roughness >= 0.3) {
                    mat.color.setHex(camoDef.gunmetal);
                } else if (mat.color && mat.metalness >= 0.15 && mat.metalness <= 0.26 && mat.roughness >= 0.55) {
                    mat.color.setHex(camoDef.tan);
                }
            }
        }
    }

    applyOperatorSkin(skinEntry) {
        const arms = skinEntry?.fpArms;
        if (!arms) return;
        const setColor = (mat, hex) => {
            if (mat && mat.color && typeof hex === 'number') {
                mat.color.setHex(hex);
            }
        };
        setColor(this.mats.camoOlive, arms.sleeve);
        setColor(this.mats.camoDark, arms.cuff);
        setColor(this.mats.glove, arms.glove);
        setColor(this.mats.gloveLeather, arms.knuckle);
    }

    restoreMagFraction(pct = 0.2) {
        if (pct <= 0) return;
        const w = WEAPONS[this.currentWeaponId];
        const a = this.ammo[this.currentWeaponId];
        if (!w || !a) return;
        const add = Math.max(1, Math.round(w.magSize * pct));
        a.mag = Math.min(w.magSize, a.mag + add);
    }

    _buildArmRig(side, shoulderPos, wristPos, customMats = null) {
        const mats = customMats || {
            camoOlive: this.mats.camoOlive,
            camoDark: this.mats.camoDark,
            glove: this.mats.glove,
            gloveLeather: this.mats.gloveLeather,
            metalDark: this.mats.metalDark,
        };
        const group = new THREE.Group();
        const dir = new THREE.Vector3().subVectors(wristPos, shoulderPos);
        const len = dir.length();

        // Full contoured combat sleeve (camo olive with subtle cuff folds)
        const armCore = new THREE.Group();
        const sleeve = new THREE.Mesh(
            new THREE.CylinderGeometry(0.042, 0.056, len * 0.88, 10),
            mats.camoOlive
        );
        sleeve.position.y = -len * 0.02;
        sleeve.renderOrder = 10;
        armCore.add(sleeve);

        // Rolled tactical cuff + Velcro wrist strap
        const cuff = new THREE.Mesh(
            new THREE.CylinderGeometry(0.044, 0.046, 0.042, 10),
            mats.camoDark
        );
        cuff.position.y = len * 0.36;
        cuff.renderOrder = 10;
        armCore.add(cuff);

        const strap = new THREE.Mesh(
            new THREE.CylinderGeometry(0.045, 0.045, 0.014, 10),
            mats.gloveLeather
        );
        strap.position.y = len * 0.39;
        strap.renderOrder = 10;
        armCore.add(strap);

        // Tactical field watch on left forearm
        if (side === -1) {
            const watchBody = new THREE.Mesh(
                new THREE.BoxGeometry(0.032, 0.032, 0.014),
                mats.metalDark
            );
            watchBody.position.set(0, len * 0.34, 0.044);
            watchBody.renderOrder = 10;
            armCore.add(watchBody);
        }

        const mid = new THREE.Vector3().addVectors(shoulderPos, wristPos).multiplyScalar(0.5);
        armCore.position.copy(mid);
        const quat = new THREE.Quaternion().setFromUnitVectors(
            new THREE.Vector3(0, 1, 0),
            dir.clone().normalize()
        );
        armCore.quaternion.copy(quat);
        group.add(armCore);

        // Tactical gloved hand: contoured palm, armored knuckle bridge, wrapped fingers & thumb
        const hand = new THREE.Group();
        hand.position.copy(wristPos);
        // Wrist bridge
        addBox(hand, 0.056, 0.05, 0.052, mats.glove, 0, -0.004, 0.026);
        // Palm body
        addBox(hand, 0.054, 0.058, 0.068, mats.glove, 0, 0.0, -0.008);
        // Reinforced carbon/leather knuckle armor across back of hand
        addBox(hand, 0.058, 0.016, 0.044, mats.gloveLeather, side * 0.01, 0.028, -0.012);
        addBox(hand, 0.016, 0.044, 0.036, mats.gloveLeather, side * 0.026, 0.006, -0.014);
        // 4 sculpted fingers curling around grip
        for (let i = 0; i < 4; i++) {
            const fz = -0.032 + i * 0.018;
            addBox(hand, 0.016, 0.038, 0.015, mats.glove, -side * 0.026, -0.008, fz, 0, 0, side * 0.22);
            addBox(hand, 0.022, 0.015, 0.014, mats.gloveLeather, -side * 0.018, -0.028, fz);
        }
        // Opposing thumb
        addBox(hand, 0.022, 0.018, 0.042, mats.glove, -side * 0.016, 0.024, 0.006, -0.2, side * 0.25, 0);
        group.add(hand);

        return group;
    }

    _buildMuzzleFlashGroup(x, y, z, scale = 1.0) {
        const group = new THREE.Group();
        group.position.set(x, y, z);
        group.visible = false;

        const mat = new THREE.MeshBasicMaterial({
            map: this.flashTex,
            color: 0xffe49c,
            transparent: true,
            opacity: 0.96,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
            toneMapped: false,
        });

        const frontDisc = new THREE.Mesh(new THREE.PlaneGeometry(0.19 * scale, 0.19 * scale), mat);
        frontDisc.renderOrder = 12;
        group.add(frontDisc);

        const sideA = new THREE.Mesh(new THREE.PlaneGeometry(0.24 * scale, 0.13 * scale), mat);
        sideA.rotation.y = Math.PI / 2;
        sideA.position.z = -0.065 * scale;
        sideA.renderOrder = 12;
        group.add(sideA);

        const sideB = new THREE.Mesh(new THREE.PlaneGeometry(0.24 * scale, 0.13 * scale), mat);
        sideB.rotation.y = Math.PI / 2;
        sideB.rotation.x = Math.PI / 2;
        sideB.position.z = -0.065 * scale;
        sideB.renderOrder = 12;
        group.add(sideB);

        return { group, mat };
    }

    _buildM4A1() {
        const root = new THREE.Group();
        const scale = 0.34;
        root.scale.setScalar(scale);

        const body = new THREE.Group();
        root.add(body);

        // Upper & lower receiver
        addBox(body, 0.056, 0.064, 0.25, this.mats.gunmetal, 0, 0.002, 0.0);
        addBox(body, 0.052, 0.052, 0.21, this.mats.polymer, 0, -0.044, 0.01);
        // Brass deflector + forward assist bump
        addBox(body, 0.018, 0.026, 0.032, this.mats.gunmetal, 0.034, 0.006, 0.042);
        addCyl(body, 0.008, 0.009, 0.026, 8, this.mats.metalDark, 0.033, 0.002, 0.088, 0, 0, Math.PI / 2);
        // Ejection port recess + chrome bolt carrier glimpsed inside
        addBox(body, 0.008, 0.022, 0.072, this.mats.chrome, 0.026, 0.008, -0.012);
        addBox(body, 0.006, 0.006, 0.074, this.mats.metalDark, 0.03, -0.007, -0.012);

        // Top receiver picatinny rail
        createPicatinnyRail(body, 0.22, 0.032, 0.038, 0.0, this.mats.metalDark, 0.022);

        // Charging handle (animated during reload bolt rack)
        const boltHandleGroup = new THREE.Group();
        boltHandleGroup.position.set(0, 0.028, 0.118);
        addBox(boltHandleGroup, 0.042, 0.012, 0.02, this.mats.metalDark, 0, 0, 0);
        addBox(boltHandleGroup, 0.016, 0.01, 0.055, this.mats.gunmetal, 0, 0, -0.025);
        body.add(boltHandleGroup);

        // Sleek Beveled EOTech-style Holographic Red-Dot Optic centered at (0, 0.095, 0.01)
        const opticY = 0.095;
        const opticZ = 0.01;
        // Stepped picatinny clamp base + side thumbscrew
        addBox(body, 0.044, 0.016, 0.092, this.mats.gunmetal, 0, 0.048, opticZ);
        addBox(body, 0.048, 0.01, 0.068, this.mats.weaponTan, 0, 0.058, opticZ);
        addCyl(body, 0.007, 0.007, 0.012, 8, this.mats.metalDark, -0.028, 0.049, opticZ - 0.015, 0, 0, Math.PI / 2);
        // Sculpted thin protective hood (chamfered top corners instead of chunky cube)
        addBox(body, 0.0055, 0.06, 0.054, this.mats.gunmetal, -0.032, opticY - 0.002, opticZ);
        addBox(body, 0.0055, 0.06, 0.054, this.mats.gunmetal, 0.032, opticY - 0.002, opticZ);
        addBox(body, 0.058, 0.0055, 0.054, this.mats.gunmetal, 0, opticY + 0.031, opticZ);
        // Beveled 45-degree corner fillets
        addBox(body, 0.011, 0.005, 0.054, this.mats.weaponTan, -0.028, opticY + 0.027, opticZ, 0, 0, 0.785);
        addBox(body, 0.011, 0.005, 0.054, this.mats.weaponTan, 0.028, opticY + 0.027, opticZ, 0, 0, -0.785);
        // Sleek rear dark window bezel + front protective rim
        addBox(body, 0.004, 0.056, 0.008, this.mats.metalDark, -0.027, opticY - 0.002, opticZ + 0.023);
        addBox(body, 0.004, 0.056, 0.008, this.mats.metalDark, 0.027, opticY - 0.002, opticZ + 0.023);
        addBox(body, 0.056, 0.004, 0.008, this.mats.metalDark, 0, opticY + 0.026, opticZ + 0.023);
        // Windage & elevation adjustment drums (right side)
        addCyl(body, 0.006, 0.006, 0.01, 8, this.mats.chrome, 0.038, opticY - 0.02, opticZ, 0, 0, Math.PI / 2);
        addCyl(body, 0.005, 0.005, 0.008, 8, this.mats.metalDark, 0.038, opticY - 0.006, opticZ + 0.014, 0, 0, Math.PI / 2);
        // Battery compartment forward housing (low profile, clear of sightline!)
        addBox(body, 0.042, 0.022, 0.046, this.mats.weaponTan, 0, 0.06, opticZ - 0.046);
        addCyl(body, 0.008, 0.008, 0.014, 10, this.mats.gunmetal, 0.012, 0.06, opticZ - 0.072);
        // Tinted optical glass lens
        const holoLens = new THREE.Mesh(new THREE.PlaneGeometry(0.054, 0.052), this.mats.opticGlass);
        holoLens.position.set(0, opticY - 0.001, opticZ - 0.004);
        holoLens.renderOrder = 11;
        body.add(holoLens);
        // Glowing red reticle centered dead on (0, opticY, opticZ)
        const reticleMat = new THREE.MeshBasicMaterial({
            map: this.holoTex,
            transparent: true,
            opacity: 0.96,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            toneMapped: false,
        });
        const reticle = new THREE.Mesh(new THREE.PlaneGeometry(0.042, 0.042), reticleMat);
        reticle.position.set(0, opticY, opticZ + 0.004);
        reticle.renderOrder = 12;
        body.add(reticle);

        // Backup folding rear & front iron sights
        addBox(body, 0.034, 0.024, 0.018, this.mats.metalDark, 0, 0.052, 0.095);
        addBox(body, 0.026, 0.032, 0.024, this.mats.metalDark, 0, 0.048, -0.37);
        addBox(body, 0.004, 0.022, 0.004, this.mats.metalDark, 0, 0.068, -0.37);

        // Free-float Quad-Rail Handguard
        addBox(body, 0.054, 0.058, 0.27, this.mats.gunmetal, 0, 0.002, -0.245);
        createPicatinnyRail(body, 0.26, 0.03, 0.036, -0.245, this.mats.metalDark, 0.022);
        // Tan rail cover panels on sides
        addBox(body, 0.01, 0.032, 0.16, this.mats.weaponTan, -0.031, 0.0, -0.235);
        addBox(body, 0.01, 0.032, 0.16, this.mats.weaponTan, 0.031, 0.0, -0.235);
        // Bottom rail + angled foregrip (tan)
        addBox(body, 0.028, 0.018, 0.22, this.mats.metalDark, 0, -0.032, -0.245);
        addBox(body, 0.032, 0.028, 0.115, this.mats.weaponTan, 0, -0.052, -0.24, 0.22, 0, 0);

        // PEQ-15 tactical laser module on top-front right rail
        addBox(body, 0.042, 0.026, 0.082, this.mats.weaponTan, 0.028, 0.038, -0.295);
        addCyl(body, 0.0045, 0.0045, 0.01, 8, this.mats.laserGreen, 0.038, 0.04, -0.338);

        // Heavy barrel + gas block + slotted birdcage flash hider
        addCyl(body, 0.012, 0.013, 0.21, 10, this.mats.metalDark, 0, 0.006, -0.46);
        addCyl(body, 0.018, 0.018, 0.032, 10, this.mats.gunmetal, 0, 0.008, -0.39);
        addCyl(body, 0.0155, 0.0145, 0.062, 10, this.mats.metalDark, 0, 0.006, -0.56);
        addCyl(body, 0.011, 0.011, 0.012, 8, this.mats.polymer, 0, 0.006, -0.59);

        // Pistol grip + trigger guard
        addBox(body, 0.036, 0.125, 0.048, this.mats.polymer, 0, -0.105, 0.082, -0.34, 0, 0);
        addBox(body, 0.012, 0.006, 0.06, this.mats.metalDark, 0, -0.084, 0.024);
        addBox(body, 0.006, 0.024, 0.008, this.mats.chrome, 0, -0.072, 0.036, 0.25, 0, 0);

        // Buffer tube + adjustable Crane tactical stock
        addCyl(body, 0.018, 0.018, 0.2, 10, this.mats.gunmetal, 0, 0.005, 0.215);
        addBox(body, 0.048, 0.095, 0.15, this.mats.weaponTan, 0, -0.014, 0.265);
        addBox(body, 0.056, 0.038, 0.125, this.mats.weaponTan, 0, 0.018, 0.255);
        addBox(body, 0.052, 0.118, 0.022, this.mats.polymer, 0, -0.018, 0.345);

        // Curved STANAG 30-rd Magazine (animated during reload)
        const magGroup = new THREE.Group();
        magGroup.position.set(0, -0.052, -0.056);
        addBox(magGroup, 0.03, 0.075, 0.068, this.mats.gunmetal, 0, -0.032, 0.0);
        addBox(magGroup, 0.029, 0.072, 0.066, this.mats.gunmetal, 0, -0.096, -0.012, -0.18, 0, 0);
        addBox(magGroup, 0.031, 0.012, 0.07, this.mats.polymer, 0, -0.132, -0.02, -0.22, 0, 0);
        // Subtle brass top cartridge peeking out
        addCyl(magGroup, 0.0048, 0.0048, 0.045, 6, this.mats.brass, 0, 0.006, 0.0);
        body.add(magGroup);

        // Tactical gloved forearms & hands
        const rightArm = this._buildArmRig(1, new THREE.Vector3(0.24, -0.28, 0.32), new THREE.Vector3(0.01, -0.1, 0.09));
        body.add(rightArm);

        const leftArm = this._buildArmRig(-1, new THREE.Vector3(-0.26, -0.26, 0.18), new THREE.Vector3(-0.02, -0.06, -0.23));
        body.add(leftArm);

        // Muzzle & ejection anchors
        const muzzleAnchor = new THREE.Object3D();
        muzzleAnchor.position.set(0, 0.006, -0.605);
        body.add(muzzleAnchor);

        const ejectionAnchor = new THREE.Object3D();
        ejectionAnchor.position.set(0.038, 0.012, -0.01);
        body.add(ejectionAnchor);

        const flash = this._buildMuzzleFlashGroup(0, 0.006, -0.615, 1.0);
        body.add(flash.group);

        return {
            id: 'm4a1',
            root,
            body,
            scale,
            magGroup,
            magRestPos: magGroup.position.clone(),
            boltHandleGroup,
            boltRestPos: boltHandleGroup.position.clone(),
            leftArm,
            leftArmRestPos: leftArm.position.clone(),
            leftArmRestRot: leftArm.rotation.clone(),
            muzzleAnchor,
            ejectionAnchor,
            muzzleFlashGroup: flash.group,
            muzzleFlashMat: flash.mat,
            hipPos: new THREE.Vector3(0.106, -0.102, -0.195),
            hipRot: new THREE.Euler(0.015, -0.025, 0.0),
            adsPos: new THREE.Vector3(0, -opticY * scale, -0.18),
            sprintPos: new THREE.Vector3(-0.018, -0.056, -0.168),
            sprintRot: new THREE.Euler(0.28, 0.48, -0.32),
            materials: null,
        };
    }

    _buildMP7() {
        const root = new THREE.Group();
        const scale = 0.34;
        root.scale.setScalar(scale);

        const body = new THREE.Group();
        root.add(body);

        // Monolithic angular PDW receiver
        addBox(body, 0.05, 0.072, 0.34, this.mats.polymer, 0, 0.006, -0.01);
        addBox(body, 0.054, 0.038, 0.3, this.mats.gunmetal, 0, 0.024, -0.02);
        // Side vent ribs
        for (let i = 0; i < 4; i++) {
            addBox(body, 0.058, 0.008, 0.022, this.mats.metalDark, 0, 0.008, -0.12 + i * 0.034);
        }
        // Ejection port recess + chrome bolt face
        addBox(body, 0.008, 0.02, 0.058, this.mats.chrome, 0.026, 0.012, 0.02);

        // Top picatinny rail
        createPicatinnyRail(body, 0.31, 0.028, 0.048, -0.01, this.mats.metalDark, 0.02);

        // Charging handle (rear top)
        const boltHandleGroup = new THREE.Group();
        boltHandleGroup.position.set(0, 0.036, 0.145);
        addBox(boltHandleGroup, 0.044, 0.014, 0.024, this.mats.metalDark, 0, 0, 0);
        body.add(boltHandleGroup);

        // Micro Reflex Dot Sight centered at (0, 0.095, 0.02)
        const opticY = 0.095;
        const opticZ = 0.02;
        addBox(body, 0.036, 0.022, 0.056, this.mats.metalDark, 0, 0.06, opticZ);
        addBox(body, 0.005, 0.05, 0.014, this.mats.metalDark, -0.022, opticY - 0.002, opticZ);
        addBox(body, 0.005, 0.05, 0.014, this.mats.metalDark, 0.022, opticY - 0.002, opticZ);
        addBox(body, 0.049, 0.006, 0.014, this.mats.metalDark, 0, opticY + 0.023, opticZ);
        const reflexLens = new THREE.Mesh(new THREE.PlaneGeometry(0.04, 0.042), this.mats.opticGlass);
        reflexLens.position.set(0, opticY - 0.002, opticZ - 0.002);
        reflexLens.renderOrder = 11;
        body.add(reflexLens);
        const reticleMat = new THREE.MeshBasicMaterial({
            map: this.reflexTex,
            transparent: true,
            opacity: 0.98,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            toneMapped: false,
        });
        const reticle = new THREE.Mesh(new THREE.PlaneGeometry(0.026, 0.026), reticleMat);
        reticle.position.set(0, opticY, opticZ + 0.003);
        reticle.renderOrder = 12;
        body.add(reticle);

        // Flip backup sights
        addBox(body, 0.028, 0.018, 0.016, this.mats.metalDark, 0, 0.06, 0.11);
        addBox(body, 0.024, 0.02, 0.016, this.mats.metalDark, 0, 0.062, -0.155);

        // Tactical Suppressor (long matte black cylinder with knurled collar)
        addCyl(body, 0.022, 0.022, 0.25, 14, this.mats.metalDark, 0, 0.006, -0.31);
        addCyl(body, 0.024, 0.024, 0.032, 14, this.mats.gunmetal, 0, 0.006, -0.195);
        addCyl(body, 0.016, 0.016, 0.014, 10, this.mats.polymer, 0, 0.006, -0.435);

        // Side tactical flashlight pod
        addCyl(body, 0.011, 0.011, 0.075, 10, this.mats.gunmetal, 0.034, 0.014, -0.125);
        addCyl(body, 0.0085, 0.0085, 0.008, 8, this.mats.emissiveWarm, 0.034, 0.014, -0.165);

        // Folding vertical foregrip
        addBox(body, 0.026, 0.018, 0.038, this.mats.metalDark, 0, -0.036, -0.13);
        addBox(body, 0.028, 0.115, 0.032, this.mats.polymer, 0, -0.095, -0.13, 0.1, 0, 0);

        // Pistol grip (houses extended mag)
        addBox(body, 0.038, 0.12, 0.056, this.mats.polymer, 0, -0.088, 0.055, -0.18, 0, 0);
        addBox(body, 0.012, 0.006, 0.055, this.mats.metalDark, 0, -0.068, -0.005);

        // Extended 40-rd straight magazine (animated during reload)
        const magGroup = new THREE.Group();
        magGroup.position.set(0, -0.11, 0.068);
        addBox(magGroup, 0.026, 0.175, 0.042, this.mats.gunmetal, 0, -0.065, 0.014, -0.18, 0, 0);
        addBox(magGroup, 0.03, 0.016, 0.048, this.mats.polymer, 0, -0.148, 0.03, -0.18, 0, 0);
        addCyl(magGroup, 0.004, 0.004, 0.034, 6, this.mats.brass, 0, 0.012, 0.0);
        body.add(magGroup);

        // Dual-rail collapsible wire stock
        addBox(body, 0.008, 0.01, 0.15, this.mats.gunmetal, -0.026, 0.012, 0.22);
        addBox(body, 0.008, 0.01, 0.15, this.mats.gunmetal, 0.026, 0.012, 0.22);
        addBox(body, 0.058, 0.115, 0.022, this.mats.polymer, 0, -0.012, 0.298);

        // Tactical gloved forearms & hands
        const rightArm = this._buildArmRig(1, new THREE.Vector3(0.24, -0.28, 0.30), new THREE.Vector3(0.01, -0.095, 0.065));
        body.add(rightArm);

        const leftArm = this._buildArmRig(-1, new THREE.Vector3(-0.24, -0.25, 0.14), new THREE.Vector3(-0.02, -0.105, -0.125));
        body.add(leftArm);

        const muzzleAnchor = new THREE.Object3D();
        muzzleAnchor.position.set(0, 0.006, -0.45);
        body.add(muzzleAnchor);

        const ejectionAnchor = new THREE.Object3D();
        ejectionAnchor.position.set(0.034, 0.014, 0.02);
        body.add(ejectionAnchor);

        // Suppressed flash is crisp & tight
        const flash = this._buildMuzzleFlashGroup(0, 0.006, -0.46, 0.65);
        body.add(flash.group);

        return {
            id: 'mp7',
            root,
            body,
            scale,
            magGroup,
            magRestPos: magGroup.position.clone(),
            boltHandleGroup,
            boltRestPos: boltHandleGroup.position.clone(),
            leftArm,
            leftArmRestPos: leftArm.position.clone(),
            leftArmRestRot: leftArm.rotation.clone(),
            muzzleAnchor,
            ejectionAnchor,
            muzzleFlashGroup: flash.group,
            muzzleFlashMat: flash.mat,
            hipPos: new THREE.Vector3(0.098, -0.092, -0.195),
            hipRot: new THREE.Euler(0.012, -0.02, 0.0),
            adsPos: new THREE.Vector3(0, -opticY * scale, -0.185),
            sprintPos: new THREE.Vector3(-0.02, -0.052, -0.165),
            sprintRot: new THREE.Euler(0.32, 0.5, -0.34),
            materials: null,
        };
    }

    _buildM24() {
        const root = new THREE.Group();
        const scale = 0.32;
        root.scale.setScalar(scale);

        const body = new THREE.Group();
        root.add(body);

        // Clone materials uniquely for M24 so smooth opacity fade on ADS never mutates world materials!
        const cloneMat = (mat) => {
            const c = mat.clone();
            c.transparent = false;
            c.opacity = 1.0;
            return c;
        };
        const m24Mats = {
            tan: cloneMat(this.mats.weaponTan),
            gunmetal: cloneMat(this.mats.gunmetal),
            metalDark: cloneMat(this.mats.metalDark),
            polymer: cloneMat(this.mats.polymer),
            chrome: cloneMat(this.mats.chrome),
            camoOlive: cloneMat(this.mats.camoOlive),
            camoDark: cloneMat(this.mats.camoDark),
            glove: cloneMat(this.mats.glove),
            gloveLeather: cloneMat(this.mats.gloveLeather),
            scopeLens: cloneMat(this.mats.scopeLens),
            brass: cloneMat(this.mats.brass),
        };

        // Contoured Olive-Tan Tactical Stock
        addBox(body, 0.048, 0.058, 0.44, m24Mats.tan, 0, -0.016, -0.09); // Main forend + action bedding
        addBox(body, 0.042, 0.088, 0.16, m24Mats.tan, 0, -0.036, 0.19); // Rear wrist/stock body
        addBox(body, 0.046, 0.034, 0.12, m24Mats.polymer, 0, 0.012, 0.21); // Adjustable cheek riser
        addBox(body, 0.046, 0.118, 0.025, m24Mats.polymer, 0, -0.038, 0.34); // Rubber recoil buttpad
        addBox(body, 0.044, 0.096, 0.09, m24Mats.tan, 0, -0.034, 0.29); // Rear stock extension
        addBox(body, 0.036, 0.095, 0.046, m24Mats.tan, 0, -0.068, 0.115, -0.36, 0, 0); // Pistol grip swell

        // Heavy cylindrical bolt-action receiver
        addCyl(body, 0.024, 0.024, 0.23, 12, m24Mats.gunmetal, 0, 0.018, -0.005);
        // Ejection port + chrome bolt body
        addCyl(body, 0.014, 0.014, 0.14, 10, m24Mats.chrome, 0.008, 0.02, 0.012);

        // Movable bolt handle (cycles up + back after every shot!)
        const boltHandleGroup = new THREE.Group();
        boltHandleGroup.position.set(0, 0.018, 0.048);
        addCyl(boltHandleGroup, 0.006, 0.006, 0.058, 8, m24Mats.chrome, 0.034, -0.004, 0, 0, 0, Math.PI / 2 - 0.32);
        addCyl(boltHandleGroup, 0.011, 0.007, 0.026, 8, m24Mats.metalDark, 0.062, -0.018, 0, 0, 0, Math.PI / 2);
        body.add(boltHandleGroup);

        // Heavy Fluted Precision Barrel + Slotted Muzzle Brake
        addCyl(body, 0.0135, 0.0175, 0.56, 12, m24Mats.metalDark, 0, 0.018, -0.38);
        // Subtle barrel flute highlights
        for (let a = 0; a < 4; a++) {
            const ang = (a * Math.PI) / 2 + Math.PI / 4;
            addBox(
                body,
                0.004,
                0.004,
                0.38,
                m24Mats.gunmetal,
                Math.cos(ang) * 0.0145,
                0.018 + Math.sin(ang) * 0.0145,
                -0.37
            );
        }
        // Tactical muzzle brake
        addBox(body, 0.032, 0.028, 0.072, m24Mats.metalDark, 0, 0.018, -0.68);
        addBox(body, 0.036, 0.008, 0.052, m24Mats.gunmetal, 0, 0.018, -0.68);

        // Folded twin bipod legs underneath forend
        addBox(body, 0.038, 0.024, 0.034, m24Mats.metalDark, 0, -0.048, -0.25);
        for (const s of [-1, 1]) {
            addCyl(body, 0.007, 0.006, 0.19, 8, m24Mats.gunmetal, s * 0.026, -0.058, -0.34, Math.PI / 2 - 0.08, 0, 0);
            addCyl(body, 0.011, 0.011, 0.016, 8, m24Mats.polymer, s * 0.026, -0.065, -0.435);
        }

        // Top receiver rail & Large Telescopic Sniper Scope (centered at y = 0.095)
        const opticY = 0.095;
        createPicatinnyRail(body, 0.18, 0.028, 0.044, -0.005, m24Mats.metalDark, 0.022);
        // Dual mounting rings
        for (const rz of [-0.065, 0.052]) {
            addBox(body, 0.042, 0.048, 0.022, m24Mats.gunmetal, 0, 0.07, rz);
            addCyl(body, 0.026, 0.026, 0.026, 12, m24Mats.metalDark, 0, opticY, rz);
        }
        // Main scope tube
        addCyl(body, 0.02, 0.02, 0.25, 14, m24Mats.metalDark, 0, opticY, -0.01);
        // Large objective bell (front)
        addCyl(body, 0.032, 0.02, 0.085, 16, m24Mats.metalDark, 0, opticY, -0.165);
        addCyl(body, 0.033, 0.033, 0.04, 16, m24Mats.gunmetal, 0, opticY, -0.22);
        // Eyepiece bell (rear) + dark reflective glass lens
        addCyl(body, 0.02, 0.026, 0.075, 16, m24Mats.metalDark, 0, opticY, 0.13);
        const eyeLens = new THREE.Mesh(new THREE.CircleGeometry(0.022, 16), m24Mats.scopeLens);
        eyeLens.position.set(0, opticY, 0.168);
        eyeLens.renderOrder = 11;
        body.add(eyeLens);
        // Elevation & Windage turret drums
        addCyl(body, 0.014, 0.014, 0.026, 10, m24Mats.gunmetal, 0, opticY + 0.028, -0.005, 0, 0, 0);
        addCyl(body, 0.014, 0.014, 0.026, 10, m24Mats.gunmetal, 0.028, opticY, -0.005, 0, 0, Math.PI / 2);

        // Detachable 5-round box magazine
        const magGroup = new THREE.Group();
        magGroup.position.set(0, -0.046, -0.02);
        addBox(magGroup, 0.032, 0.05, 0.088, m24Mats.gunmetal, 0, -0.018, 0);
        addCyl(magGroup, 0.006, 0.006, 0.06, 6, m24Mats.brass, 0, 0.008, 0);
        body.add(magGroup);

        // Tactical gloved forearms & hands using cloned M24 materials
        const rightArm = this._buildArmRig(1, new THREE.Vector3(0.24, -0.28, 0.32), new THREE.Vector3(0.012, -0.078, 0.115), m24Mats);
        body.add(rightArm);

        const leftArm = this._buildArmRig(-1, new THREE.Vector3(-0.26, -0.26, 0.16), new THREE.Vector3(-0.02, -0.036, -0.20), m24Mats);
        body.add(leftArm);

        const muzzleAnchor = new THREE.Object3D();
        muzzleAnchor.position.set(0, 0.018, -0.72);
        body.add(muzzleAnchor);

        const ejectionAnchor = new THREE.Object3D();
        ejectionAnchor.position.set(0.038, 0.024, 0.01);
        body.add(ejectionAnchor);

        const flash = this._buildMuzzleFlashGroup(0, 0.018, -0.73, 1.45);
        body.add(flash.group);

        return {
            id: 'm24',
            root,
            body,
            scale,
            magGroup,
            magRestPos: magGroup.position.clone(),
            boltHandleGroup,
            boltRestPos: boltHandleGroup.position.clone(),
            leftArm,
            leftArmRestPos: leftArm.position.clone(),
            leftArmRestRot: leftArm.rotation.clone(),
            muzzleAnchor,
            ejectionAnchor,
            muzzleFlashGroup: flash.group,
            muzzleFlashMat: flash.mat,
            hipPos: new THREE.Vector3(0.102, -0.095, -0.18),
            hipRot: new THREE.Euler(0.012, -0.02, 0.0),
            adsPos: new THREE.Vector3(0, -opticY * scale, -0.175),
            sprintPos: new THREE.Vector3(-0.016, -0.056, -0.165),
            sprintRot: new THREE.Euler(0.24, 0.44, -0.28),
            materials: Object.values(m24Mats),
        };
    }

    reset(loadoutWeaponId = 'm4a1') {
        const resMult = this.mods?.reserveMult || 1.0;
        this.maxGrenades = 3 + (this.mods?.extraMaxFrags || 0);
        for (const id of WEAPON_ORDER) {
            const w = WEAPONS[id];
            this.ammo[id] = { mag: w.magSize, reserve: Math.round(w.reserveAmmo * resMult) };
            this._resetModelParts(this.models[id]);
            this.models[id].root.visible = false;
        }
        this.grenades = this.maxGrenades;

        // Clear active thrown grenades
        for (const g of this.grenadesList) {
            this.grenadeGroup.remove(g.mesh);
        }
        this.grenadesList.length = 0;

        this.currentWeaponId = WEAPONS[loadoutWeaponId] ? loadoutWeaponId : 'm4a1';
        this.prevWeaponId = this.currentWeaponId === 'm4a1' ? 'mp7' : 'm4a1';
        this.pendingWeaponId = null;
        this.switchPhase = 'idle';
        this.switchTimer = 0;
        this.models[this.currentWeaponId].root.visible = true;

        this.isFiring = false;
        this.isAds = false;
        this.adsProgress = 0;
        this.fireCooldown = 0;
        this.semiTriggerLocked = false;
        this.isReloading = false;
        this.reloadElapsed = 0;
        this.reloadStage = 0;
        this.isBoltCycling = false;
        this.boltCycleElapsed = 0;
        this.swayTargetX = 0;
        this.swayTargetY = 0;
        this.swayX = 0;
        this.swayY = 0;
        this.bobTime = 0;
        this.bobAmount = 0;
        this.sprintBlend = 0;
        this.slideBlend = 0;
        this.recoilZ = 0;
        this.recoilRotX = 0;
        this.recoilRotZ = 0;
        this.spreadBloom = 0;
        this.currentSpreadPx = 14;
        this.muzzleFlashTimer = 0;
        this.muzzleLightTimer = 0;
        this.muzzleLight.visible = false;
        this._pendingShots = { shotsFired: 0, recoilPitch: 0, recoilYaw: 0, shake: 0 };

        if (Math.abs(this.camera.fov - GAME_CONFIG.baseFov) > 0.01) {
            this.camera.fov = GAME_CONFIG.baseFov;
            this.camera.updateProjectionMatrix();
        }
    }

    _resetModelParts(model) {
        model.magGroup.position.copy(model.magRestPos);
        model.magGroup.rotation.set(0, 0, 0);
        model.boltHandleGroup.position.copy(model.boltRestPos);
        model.boltHandleGroup.rotation.set(0, 0, 0);
        model.leftArm.position.copy(model.leftArmRestPos);
        model.leftArm.rotation.copy(model.leftArmRestRot);
        model.muzzleFlashGroup.visible = false;
        model.body.visible = true;
        if (model.materials) {
            for (const mat of model.materials) {
                mat.opacity = 1.0;
                if (mat.transparent) {
                    mat.transparent = false;
                    mat.needsUpdate = true;
                }
            }
        }
    }

    refillAllAmmo() {
        const resMult = this.mods?.reserveMult || 1.0;
        for (const id of WEAPON_ORDER) {
            const w = WEAPONS[id];
            this.ammo[id].mag = w.magSize;
            this.ammo[id].reserve = Math.round(w.reserveAmmo * resMult);
        }
        this.grenades = Math.min(this.maxGrenades, this.grenades + 1);
    }

    switchWeapon(weaponId) {
        if (!WEAPONS[weaponId]) return;
        if (weaponId === this.currentWeaponId && !this.pendingWeaponId) return;
        if (weaponId === this.pendingWeaponId) return;

        this.isReloading = false;
        this.isBoltCycling = false;
        this.isAds = false;
        this.pendingWeaponId = weaponId;
        this.switchPhase = 'lower';
        this.switchTimer = 0;
        if (this.soundEngine?.playWeaponSwitch) {
            this.soundEngine.playWeaponSwitch();
        }
    }

    switchSlot(slotIndex) {
        // Accepts 1-based slot (1,2,3)
        const found = WEAPON_ORDER.find((id) => WEAPONS[id].slot === slotIndex);
        if (found) this.switchWeapon(found);
    }

    cycleWeapon(delta) {
        const idx = WEAPON_ORDER.indexOf(this.currentWeaponId);
        const step = delta >= 0 ? 1 : -1;
        const nextIdx = (idx + step + WEAPON_ORDER.length) % WEAPON_ORDER.length;
        this.switchWeapon(WEAPON_ORDER[nextIdx]);
    }

    quickSwap() {
        if (this.prevWeaponId && this.prevWeaponId !== this.currentWeaponId) {
            this.switchWeapon(this.prevWeaponId);
        } else {
            this.cycleWeapon(1);
        }
    }

    setFiring(isDown) {
        this.isFiring = !!isDown;
        if (!isDown) {
            this.semiTriggerLocked = false;
        }
    }

    setAds(isDown) {
        this.isAds = !!isDown;
    }

    startReload() {
        if (this.isReloading || this.switchPhase !== 'idle') return;
        const w = WEAPONS[this.currentWeaponId];
        const a = this.ammo[this.currentWeaponId];
        if (a.mag >= w.magSize || a.reserve <= 0) return;

        if (this.isBoltCycling) {
            this.isBoltCycling = false;
            const model = this.models[this.currentWeaponId];
            model.boltHandleGroup.position.copy(model.boltRestPos);
            model.boltHandleGroup.rotation.set(0, 0, 0);
        }
        this.isReloading = true;
        this.reloadElapsed = 0;
        this.reloadDuration = Math.max(0.55, w.reloadTime * (this.mods?.reloadMult || 1.0));
        this.reloadStage = 1;
        if (this.soundEngine?.playReload) {
            this.soundEngine.playReload('magout');
        }
    }

    addMouseSway(dx, dy) {
        const clamp = 0.04;
        this.swayTargetX = THREE.MathUtils.clamp(this.swayTargetX - dx * 0.00018, -clamp, clamp);
        this.swayTargetY = THREE.MathUtils.clamp(this.swayTargetY + dy * 0.00018, -clamp, clamp);
    }

    consumeShotEvents() {
        const out = { ...this._pendingShots };
        this._pendingShots.shotsFired = 0;
        this._pendingShots.recoilPitch = 0;
        this._pendingShots.recoilYaw = 0;
        this._pendingShots.shake = 0;
        return out;
    }

    throwGrenade(originVec3, dirVec3) {
        if (this.grenades <= 0) return false;
        this.grenades--;

        if (this.soundEngine?.playGrenadeThrow) {
            this.soundEngine.playGrenadeThrow();
        }

        const ga = this._grenadeAssets;
        const gMesh = new THREE.Group();
        const body = new THREE.Mesh(ga.bodyGeom, this.mats.camoOlive);
        body.scale.set(0.88, 1.15, 0.88);
        gMesh.add(body);

        // Dark metal collar + fuse spoon lever
        const collar = new THREE.Mesh(ga.collarGeom, this.mats.gunmetal);
        collar.position.y = 0.095;
        gMesh.add(collar);

        const lever = new THREE.Mesh(ga.leverGeom, this.mats.metalDark);
        lever.position.set(0.048, 0.045, 0);
        lever.rotation.z = -0.25;
        gMesh.add(lever);

        // Blinking red/amber fuse indicator LED (shared materials)
        const led = new THREE.Mesh(ga.ledGeom, ga.ledRedMat);
        led.position.set(0, 0.125, 0);
        gMesh.add(led);

        const startPos = originVec3.clone().addScaledVector(dirVec3, 0.45);
        gMesh.position.copy(startPos);
        this.grenadeGroup.add(gMesh);

        const vel = dirVec3.clone().normalize().multiplyScalar(18.5);
        vel.y += 4.2;

        this.grenadesList.push({
            mesh: gMesh,
            led,
            pos: startPos,
            vel,
            angVel: new THREE.Vector3(
                (Math.random() - 0.5) * 16,
                (Math.random() - 0.5) * 12,
                (Math.random() - 0.5) * 16
            ),
            fuse: 2.2,
            age: 0,
            bounces: 0,
        });

        return true;
    }

    _updateGrenades(dt, onGrenadeExplodeCallback) {
        const radius = 0.095;
        const colliders = this.mapData?.colliders || [];
        const ga = this._grenadeAssets;

        for (let i = this.grenadesList.length - 1; i >= 0; i--) {
            const g = this.grenadesList[i];
            g.age += dt;
            const remaining = g.fuse - g.age;

            // Blink fuse LED faster as detonation approaches
            const blinkFreq = remaining < 0.7 ? 24 : 7;
            g.led.visible = Math.sin(g.age * blinkFreq) > 0;
            g.led.material = remaining < 0.5 ? ga.ledAmberMat : ga.ledRedMat;

            if (remaining <= 0) {
                const boomPos = g.pos.clone();
                this.grenadeGroup.remove(g.mesh);
                this.grenadesList.splice(i, 1);

                if (this.vfxManager?.spawnExplosion) {
                    this.vfxManager.spawnExplosion(boomPos, 8.5);
                }
                if (this.soundEngine?.playExplosion) {
                    const camPos = this.camera.getWorldPosition(_tmpCamPos);
                    this.soundEngine.playExplosion(camPos.distanceTo(boomPos));
                }
                if (typeof onGrenadeExplodeCallback === 'function') {
                    onGrenadeExplodeCallback(
                        boomPos,
                        8.5 * (this.mods?.fragRadiusMult || 1.0),
                        Math.round(160 * (this.mods?.fragDamageMult || 1.0))
                    );
                }
                continue;
            }

            // Gravity & movement
            g.vel.y -= GAME_CONFIG.gravity * dt;
            const prevX = g.pos.x;
            const prevY = g.pos.y;
            const prevZ = g.pos.z;
            g.pos.addScaledVector(g.vel, dt);

            // Bounce off ALL overlapping map colliders (including ceilings via penBottom!)
            let bounced = false;
            for (let pass = 0; pass < 2; pass++) {
                let hitAny = false;
                for (let c = 0; c < colliders.length; c++) {
                    const col = colliders[c];
                    if (
                        g.pos.x + radius > col.minX &&
                        g.pos.x - radius < col.maxX &&
                        g.pos.y + radius > col.minY &&
                        g.pos.y - radius < col.maxY &&
                        g.pos.z + radius > col.minZ &&
                        g.pos.z - radius < col.maxZ
                    ) {
                        const penLeft = Math.abs(g.pos.x + radius - col.minX);
                        const penRight = Math.abs(col.maxX - (g.pos.x - radius));
                        const penFront = Math.abs(g.pos.z + radius - col.minZ);
                        const penBack = Math.abs(col.maxZ - (g.pos.z - radius));
                        const penTop = Math.abs(col.maxY - (g.pos.y - radius));
                        const penBottom = Math.abs(g.pos.y + radius - col.minY);
                        const minPen = Math.min(penLeft, penRight, penFront, penBack, penTop, penBottom);

                        if (minPen === penTop && g.vel.y < 0) {
                            g.pos.y = col.maxY + radius;
                            g.vel.y = Math.abs(g.vel.y) * 0.45;
                            g.vel.x *= 0.72;
                            g.vel.z *= 0.72;
                        } else if (minPen === penBottom && g.vel.y >= 0) {
                            g.pos.y = Math.min(prevY, col.minY - radius);
                            g.vel.y = -Math.abs(g.vel.y) * 0.45;
                            g.vel.x *= 0.78;
                            g.vel.z *= 0.78;
                        } else if (minPen === penLeft || minPen === penRight) {
                            g.pos.x = minPen === penLeft ? col.minX - radius : col.maxX + radius;
                            if (Math.abs(g.pos.x - prevX) > 0.35) g.pos.x = prevX;
                            g.vel.x *= -0.52;
                            g.vel.z *= 0.8;
                        } else {
                            g.pos.z = minPen === penFront ? col.minZ - radius : col.maxZ + radius;
                            if (Math.abs(g.pos.z - prevZ) > 0.35) g.pos.z = prevZ;
                            g.vel.z *= -0.52;
                            g.vel.x *= 0.8;
                        }
                        g.angVel.multiplyScalar(0.65);
                        bounced = true;
                        hitAny = true;
                    }
                }
                if (!hitAny) break;
            }

            // Ground / ramp bounce
            const groundY = this.mapData ? getSurfaceHeightAt(g.pos.x, g.pos.z, g.pos.y + 0.5, this.mapData).y : 0;
            if (g.pos.y < groundY + radius) {
                g.pos.y = groundY + radius;
                if (Math.abs(g.vel.y) > 1.2) {
                    g.vel.y = Math.abs(g.vel.y) * 0.44;
                    g.vel.x *= 0.68;
                    g.vel.z *= 0.68;
                    g.angVel.multiplyScalar(0.65);
                    bounced = true;
                } else {
                    g.vel.y = 0;
                    g.vel.x *= 0.82;
                    g.vel.z *= 0.82;
                    g.angVel.multiplyScalar(0.8);
                }
            }

            if (bounced && g.bounces < 4 && this.soundEngine?.playGrenadeBounce) {
                const camPos = this.camera.getWorldPosition(_tmpCamPos);
                this.soundEngine.playGrenadeBounce(camPos.distanceTo(g.pos));
                g.bounces++;
            }

            g.mesh.position.copy(g.pos);
            g.mesh.rotation.x += g.angVel.x * dt;
            g.mesh.rotation.y += g.angVel.y * dt;
            g.mesh.rotation.z += g.angVel.z * dt;
        }
    }

    _ejectCasing(model, isLarge) {
        if (!this.vfxManager?.spawnShellCasing) return;
        this.camera.updateMatrixWorld(true);
        this.camera.getWorldQuaternion(_camQuat);
        _tmpRight.set(1, 0, 0).applyQuaternion(_camQuat);
        _tmpUp.set(0, 1, 0).applyQuaternion(_camQuat);
        _tmpForward.set(0, 0, -1).applyQuaternion(_camQuat);
        const ejectPos = model.ejectionAnchor.getWorldPosition(_tmpVecA);
        this.vfxManager.spawnShellCasing(ejectPos, _tmpRight, _tmpUp, _tmpForward, isLarge);
    }

    _fireShot(playerState, enemyHitMeshes, onHitCallback, onWorldHitCallback) {
        const w = WEAPONS[this.currentWeaponId];
        const a = this.ammo[this.currentWeaponId];
        const model = this.models[this.currentWeaponId];

        if (a.mag <= 0) {
            if (this.soundEngine?.playEmptyClick) this.soundEngine.playEmptyClick();
            this.fireCooldown = 0.25;
            if (a.reserve > 0) this.startReload();
            return;
        }

        a.mag--;
        this.fireCooldown = 60 / w.rpm;
        if (w.fireMode === 'bolt') {
            this.semiTriggerLocked = true;
        }

        // Gunshot audio
        if (this.soundEngine?.playGunshot) {
            this.soundEngine.playGunshot(w.id, 0, 0);
        }

        // Viewmodel recoil kick
        this.recoilZ = Math.min(0.085, this.recoilZ + w.recoilKick * 0.34);
        this.recoilRotX = Math.min(0.22, this.recoilRotX + w.recoilPitch * 2.2);
        this.recoilRotZ += (Math.random() - 0.5) * 0.045;
        this.spreadBloom = Math.min(0.045, this.spreadBloom + (w.isSniper ? 0.035 : 0.008));

        // Queue camera recoil & shot tracking for main.js
        const adsRecoilFactor = THREE.MathUtils.lerp(1.0, 0.58, this.adsProgress);
        const yawDir = (Math.random() - 0.5) * 2;
        this._pendingShots.shotsFired += 1;
        this._pendingShots.recoilPitch += w.recoilPitch * adsRecoilFactor;
        this._pendingShots.recoilYaw += yawDir * w.recoilYaw * adsRecoilFactor;
        this._pendingShots.shake += w.isSniper ? 0.045 : w.id === 'm4a1' ? 0.014 : 0.009;

        // Muzzle flash star + dynamic flash light + muzzle smoke
        const showViewmodel = !(w.isSniper && this.adsProgress > 0.85);
        if (showViewmodel) {
            model.muzzleFlashGroup.visible = true;
            model.muzzleFlashGroup.rotation.z = Math.random() * Math.PI * 2;
            const fs = 0.82 + Math.random() * 0.36;
            model.muzzleFlashGroup.scale.set(fs, fs, fs);
            this.muzzleFlashTimer = 0.038;
        }

        this.camera.updateMatrixWorld(true);
        const muzzleWorld = model.muzzleAnchor.getWorldPosition(_tmpVecB);
        this.muzzleLight.position.copy(muzzleWorld);
        this.muzzleLight.color.setHex(w.id === 'mp7' ? 0xffb35c : 0xffcc70);
        this.muzzleLight.intensity = w.isSniper ? 11.5 : w.id === 'mp7' ? 3.5 : 7.5;
        this.muzzleLight.visible = true;
        this.muzzleLightTimer = 0.038;

        this.camera.getWorldQuaternion(_camQuat);
        _tmpForward.set(0, 0, -1).applyQuaternion(_camQuat);

        if (this.vfxManager?.spawnMuzzleSmoke) {
            this.vfxManager.spawnMuzzleSmoke(muzzleWorld, _tmpForward);
        }

        // Eject brass shell casing immediately for autos; mid-bolt-cycle for M24
        if (w.fireMode !== 'bolt') {
            this._ejectCasing(model, false);
        } else if (a.mag > 0) {
            this.isBoltCycling = true;
            this.boltCycleElapsed = 0;
            this.boltEjected = false;
            this.boltSoundPlayed = false;
        }

        // Calculate spread cone
        const moveMult = playerState?.isMoving ? (playerState.isSprinting ? 1.55 : 1.2) : 1.0;
        const crouchMult = playerState?.isCrouching || playerState?.isSliding ? 0.72 : 1.0;
        const airMult = playerState?.isGrounded === false ? 1.85 : 1.0;
        const baseSpread = THREE.MathUtils.lerp(w.hipSpread * moveMult * crouchMult * airMult, w.adsSpread, this.adsProgress);
        const totalSpread = baseSpread + this.spreadBloom * THREE.MathUtils.lerp(1.0, 0.18, this.adsProgress);

        // Cast ray from exact camera center + spread offset
        const sx = (Math.random() - 0.5) * 2 * totalSpread;
        const sy = (Math.random() - 0.5) * 2 * totalSpread;
        _ndcCenter.set(0, 0);
        _raycaster.setFromCamera(_ndcCenter, this.camera);
        if (totalSpread > 0.0001) {
            _tmpRight.set(1, 0, 0).applyQuaternion(_camQuat);
            _tmpUp.set(0, 1, 0).applyQuaternion(_camQuat);
            _raycaster.ray.direction
                .addScaledVector(_tmpRight, sx)
                .addScaledVector(_tmpUp, sy)
                .normalize();
        }
        _raycaster.near = 0.05;
        _raycaster.far = w.range;

        // 1. Check solid world geometry FIRST (prevents shooting through walls!)
        const worldMeshes = this.mapData?.raycastMeshes || [];
        const worldHits = worldMeshes.length ? _raycaster.intersectObjects(worldMeshes, false) : [];
        const worldHit = worldHits.length > 0 ? worldHits[0] : null;
        const maxEnemyDist = worldHit ? worldHit.distance + 0.015 : w.range;

        // 2. Check enemy hitboxes within unoccluded range
        // Support FMJ piercing through multiple enemies
        const maxEnemyHits = 1 + (this.mods?.pierceCount || 0);
        const enemyHits = [];
        if (enemyHitMeshes && enemyHitMeshes.length > 0) {
            const eHits = _raycaster.intersectObjects(enemyHitMeshes, false);
            const seenEnemies = new Set();
            for (let i = 0; i < eHits.length; i++) {
                const candidate = eHits[i];
                const eid = candidate.object.userData?.enemyId;
                if (eid === undefined || seenEnemies.has(eid)) continue;
                if (candidate.distance <= maxEnemyDist) {
                    seenEnemies.add(eid);
                    enemyHits.push(candidate);
                    if (enemyHits.length >= maxEnemyHits) break;
                }
            }
        }
        const enemyHit = enemyHits.length > 0 ? enemyHits[0] : null;

        // Compute tracer end point
        const endPoint = _tmpVecC
            .copy(_raycaster.ray.origin)
            .addScaledVector(_raycaster.ray.direction, w.range);

        // Determine tracer start: from muzzle tip (or slightly below camera when in sniper scope)
        const tracerStart = showViewmodel
            ? _tmpTracerStart.copy(muzzleWorld)
            : _tmpTracerStart
                  .copy(_raycaster.ray.origin)
                  .add(_tmpOffset.set(0, -0.06, 0).applyQuaternion(_camQuat));

        if (enemyHits.length > 0) {
            endPoint.copy(enemyHits[enemyHits.length - 1].point);
            _tmpNormal.copy(_raycaster.ray.direction).negate();
            for (let h = 0; h < enemyHits.length; h++) {
                const eh = enemyHits[h];
                const hitbox = eh.object.userData.hitbox || 'torso';
                const enemyId = eh.object.userData.enemyId;
                const isHeadshot = hitbox === 'head';

                // Distance falloff
                const falloffStart = w.range * 0.45;
                let dmgMult = 1.0;
                if (eh.distance > falloffStart) {
                    const t = Math.min(1, (eh.distance - falloffStart) / (w.range - falloffStart));
                    dmgMult = THREE.MathUtils.lerp(1.0, 0.58, t);
                }
                const zoneMult = isHeadshot ? w.headshotMult : hitbox === 'limb' ? 0.82 : 1.0;
                const pierceFalloff = h === 0 ? 1.0 : Math.pow(0.82, h);
                const rawDmg = w.damage * dmgMult * zoneMult * (this.mods?.damageMult || 1.0) * pierceFalloff;
                const finalDamage = this.mods?.instaKill ? Math.max(250, Math.round(rawDmg * 3.5)) : Math.round(rawDmg);

                if (this.vfxManager?.spawnImpact) {
                    this.vfxManager.spawnImpact(eh.point, _tmpNormal, SURFACE_TYPES.FLESH);
                }
                if (typeof onHitCallback === 'function') {
                    onHitCallback({
                        enemyId,
                        damage: finalDamage,
                        hitbox,
                        point: eh.point.clone(),
                        normal: _tmpNormal.clone(),
                        weaponId: w.id,
                        distance: eh.distance,
                        isHeadshot,
                    });
                }
            }
        } else if (worldHit) {
            endPoint.copy(worldHit.point);
            const surface = worldHit.object.userData?.surface || SURFACE_TYPES.CONCRETE;
            if (worldHit.face) {
                _tmpNormalMat.getNormalMatrix(worldHit.object.matrixWorld);
                _tmpNormal.copy(worldHit.face.normal).applyMatrix3(_tmpNormalMat).normalize();
            } else {
                _tmpNormal.copy(_raycaster.ray.direction).negate();
            }
            if (this.vfxManager?.spawnImpact) {
                this.vfxManager.spawnImpact(worldHit.point, _tmpNormal, surface);
            }
            if (this.vfxManager?.spawnBulletHole) {
                this.vfxManager.spawnBulletHole(worldHit.point, _tmpNormal, surface);
            }
            if (worldHit.object?.userData?.easterEgg && typeof onWorldHitCallback === 'function') {
                onWorldHitCallback(worldHit);
            }
        }

        // Spawn ballistic tracer beam
        if (this.vfxManager?.spawnTracer) {
            this.vfxManager.spawnTracer(
                tracerStart,
                endPoint,
                w.tracerColor || 0xffdd88,
                w.isSniper ? 1.85 : w.id === 'mp7' ? 0.85 : 1.15
            );
        }

        // Auto-reload if empty on last round
        if (a.mag === 0 && a.reserve > 0 && w.fireMode === 'auto') {
            this.startReload();
        }
    }

    update(dt, playerState, enemyHitMeshes, onHitCallback, onGrenadeExplodeCallback, onWorldHitCallback) {
        const clampedDt = Math.min(dt, 0.05);
        this.elapsed += clampedDt;

        // Always update active thrown grenades even while switching/reloading
        this._updateGrenades(clampedDt, onGrenadeExplodeCallback);

        // Update muzzle flash & dynamic light timers
        const activeModel = this.models[this.currentWeaponId];
        if (this.muzzleFlashTimer > 0) {
            this.muzzleFlashTimer -= clampedDt;
            if (this.muzzleFlashTimer <= 0) {
                activeModel.muzzleFlashGroup.visible = false;
            }
        }
        if (this.muzzleLightTimer > 0) {
            this.muzzleLightTimer -= clampedDt;
            if (this.muzzleLightTimer <= 0) {
                this.muzzleLight.visible = false;
                this.muzzleLight.intensity = 0;
            } else {
                this.muzzleLight.intensity *= Math.exp(-38 * clampedDt);
            }
        }

        // Weapon Switch animation state machine
        let switchOffsetY = 0;
        let switchRotX = 0;
        if (this.switchPhase === 'lower') {
            this.switchTimer += clampedDt;
            const u = Math.min(1, this.switchTimer / 0.16);
            switchOffsetY = -0.18 * u * u;
            switchRotX = -0.65 * u;
            if (u >= 1) {
                this._resetModelParts(this.models[this.currentWeaponId]);
                this.models[this.currentWeaponId].root.visible = false;
                this.prevWeaponId = this.currentWeaponId;
                this.currentWeaponId = this.pendingWeaponId;
                this.pendingWeaponId = null;
                this.models[this.currentWeaponId].root.visible = true;
                this.switchPhase = 'raise';
                this.switchTimer = 0;
            }
        } else if (this.switchPhase === 'raise') {
            this.switchTimer += clampedDt;
            const u = Math.min(1, this.switchTimer / 0.22);
            const ease = 1 - Math.pow(1 - u, 3);
            switchOffsetY = -0.18 * (1 - ease);
            switchRotX = -0.65 * (1 - ease);
            if (u >= 1) {
                this.switchPhase = 'idle';
            }
        }

        const w = WEAPONS[this.currentWeaponId];
        const model = this.models[this.currentWeaponId];
        const a = this.ammo[this.currentWeaponId];

        // Decay spread bloom & recoil
        this.spreadBloom = Math.max(0, this.spreadBloom - clampedDt * (w.isSniper ? 0.065 : 0.095));
        this.recoilZ *= Math.exp(-16 * clampedDt);
        this.recoilRotX *= Math.exp(-14 * clampedDt);
        this.recoilRotZ *= Math.exp(-16 * clampedDt);

        // Reload animation stages
        let reloadPosX = 0;
        let reloadPosY = 0;
        let reloadRotX = 0;
        let reloadRotZ = 0;
        if (this.isReloading) {
            this.reloadElapsed += clampedDt;
            const p = Math.min(1, this.reloadElapsed / this.reloadDuration);

            // Audio stage triggers
            if (this.reloadStage === 1 && p >= 0.56) {
                this.reloadStage = 2;
                if (this.soundEngine?.playReload) this.soundEngine.playReload('magin');
            } else if (this.reloadStage === 2 && p >= 0.78) {
                this.reloadStage = 3;
                if (this.soundEngine?.playReload) this.soundEngine.playReload('bolt');
            }

            // Visual pose curves
            if (p < 0.28) {
                const t = p / 0.28;
                const e = t * t * (3 - 2 * t);
                reloadPosX = -0.028 * e;
                reloadPosY = -0.025 * e;
                reloadRotX = 0.22 * e;
                reloadRotZ = 0.42 * e;
                // Magazine drops out
                model.magGroup.position.set(
                    model.magRestPos.x,
                    model.magRestPos.y - 0.24 * e,
                    model.magRestPos.z + 0.02 * e
                );
                model.magGroup.rotation.x = 0.35 * e;
                model.leftArm.position.set(
                    model.leftArmRestPos.x + 0.01 * e,
                    model.leftArmRestPos.y - 0.16 * e,
                    model.leftArmRestPos.z + 0.09 * e
                );
            } else if (p < 0.62) {
                const t = (p - 0.28) / 0.34;
                const e = 1 - Math.pow(1 - t, 3);
                reloadPosX = -0.028;
                reloadPosY = -0.025 + Math.sin(t * Math.PI) * 0.012;
                reloadRotX = 0.22;
                reloadRotZ = 0.42;
                // Magazine slides up into well
                model.magGroup.position.set(
                    model.magRestPos.x,
                    model.magRestPos.y - 0.24 * (1 - e),
                    model.magRestPos.z + 0.02 * (1 - e)
                );
                model.magGroup.rotation.x = 0.35 * (1 - e);
                model.leftArm.position.set(
                    model.leftArmRestPos.x + 0.01 * (1 - e),
                    model.leftArmRestPos.y - 0.16 * (1 - e),
                    model.leftArmRestPos.z + 0.09 * (1 - e)
                );
            } else if (p < 0.88) {
                const t = (p - 0.62) / 0.26;
                const pulse = Math.sin(t * Math.PI);
                reloadPosX = -0.028 * (1 - t);
                reloadPosY = -0.025 * (1 - t) + pulse * 0.01;
                reloadRotX = 0.22 * (1 - t) - pulse * 0.1;
                reloadRotZ = 0.42 * (1 - t) - pulse * 0.2;
                model.magGroup.position.copy(model.magRestPos);
                model.magGroup.rotation.set(0, 0, 0);
                // Rack charging handle / bolt
                model.boltHandleGroup.position.set(
                    model.boltRestPos.x,
                    model.boltRestPos.y,
                    model.boltRestPos.z + 0.068 * pulse
                );
                if (w.isSniper) {
                    model.boltHandleGroup.rotation.z = pulse * 0.85;
                }
                model.leftArm.position.copy(model.leftArmRestPos);
            } else {
                const t = (p - 0.88) / 0.12;
                const e = 1 - t;
                reloadPosX = 0;
                reloadPosY = 0;
                reloadRotX = 0;
                reloadRotZ = 0.06 * e;
                model.boltHandleGroup.position.copy(model.boltRestPos);
                model.boltHandleGroup.rotation.set(0, 0, 0);
            }

            if (p >= 1.0) {
                const needed = w.magSize - a.mag;
                const take = Math.min(needed, a.reserve);
                a.mag += take;
                a.reserve -= take;
                this.isReloading = false;
                this.reloadElapsed = 0;
                this.reloadStage = 0;
                this._resetModelParts(model);
            }
        }

        // M24 Bolt-action cycle animation after shot
        let boltRotZ = 0;
        let boltRotX = 0;
        if (this.isBoltCycling && !this.isReloading) {
            this.boltCycleElapsed += clampedDt;
            const u = Math.min(1, this.boltCycleElapsed / this.boltCycleDuration);
            if (!this.boltSoundPlayed && u >= 0.16) {
                this.boltSoundPlayed = true;
                if (this.soundEngine?.playReload) this.soundEngine.playReload('bolt');
            }
            if (!this.boltEjected && u >= 0.44) {
                this.boltEjected = true;
                this._ejectCasing(model, true);
            }

            // Lift bolt handle -> pull back -> push forward -> lock down
            let pull = 0;
            let lift = 0;
            if (u < 0.22) {
                lift = u / 0.22;
            } else if (u < 0.5) {
                lift = 1;
                pull = (u - 0.22) / 0.28;
            } else if (u < 0.78) {
                lift = 1;
                pull = 1 - (u - 0.5) / 0.28;
            } else {
                lift = 1 - (u - 0.78) / 0.22;
            }
            model.boltHandleGroup.position.set(
                model.boltRestPos.x,
                model.boltRestPos.y,
                model.boltRestPos.z + pull * 0.068
            );
            model.boltHandleGroup.rotation.z = lift * 0.92;
            boltRotZ = Math.sin(u * Math.PI) * 0.12;
            boltRotX = Math.sin(u * Math.PI) * 0.08;

            if (u >= 1) {
                this.isBoltCycling = false;
                model.boltHandleGroup.position.copy(model.boltRestPos);
                model.boltHandleGroup.rotation.set(0, 0, 0);
            }
        }

        // ADS interpolation + FOV zoom
        const wantsAds = this.isAds && !this.isReloading && this.switchPhase === 'idle' && !playerState?.isSprinting;
        const targetAds = wantsAds ? 1 : 0;
        const adsRate = w.adsSpeed * (this.mods?.adsSpeedMult || 1.0) * (wantsAds ? 1.0 : 1.15);
        this.adsProgress = THREE.MathUtils.lerp(this.adsProgress, targetAds, 1 - Math.exp(-adsRate * clampedDt));
        if (Math.abs(this.adsProgress - targetAds) < 0.002) this.adsProgress = targetAds;
        const adsEase = this.adsProgress * this.adsProgress * (3 - 2 * this.adsProgress);

        // Smooth camera FOV zoom toward weapon.adsFov (slight sprint FOV boost when sprinting!)
        const sprintFovBoost = playerState?.isSprinting && !wantsAds ? 5.5 : 0;
        const targetFov = THREE.MathUtils.lerp(GAME_CONFIG.baseFov + sprintFovBoost, w.adsFov, adsEase);
        if (Math.abs(targetFov - this.camera.fov) > 0.02) {
            this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, 1 - Math.exp(-12 * clampedDt));
            this.camera.updateProjectionMatrix();
        }

        // M24 smooth opacity fade into HUD sniper scope overlay (keeps opaque pass when not fading!)
        if (w.isSniper && model.materials) {
            const fadeStart = 0.72;
            const fadeEnd = 0.86;
            const alpha = this.adsProgress <= fadeStart
                ? 1.0
                : Math.max(0, 1.0 - (this.adsProgress - fadeStart) / (fadeEnd - fadeStart));
            const shouldShow = alpha > 0.02;
            model.body.visible = shouldShow;
            if (shouldShow) {
                const needTransparent = alpha < 0.999;
                for (const mat of model.materials) {
                    mat.opacity = alpha;
                    if (mat.transparent !== needTransparent) {
                        mat.transparent = needTransparent;
                        mat.needsUpdate = true;
                    }
                }
            }
        } else if (model.body) {
            model.body.visible = true;
        }

        // Cooldown & Firing
        if (this.fireCooldown > 0) this.fireCooldown -= clampedDt;
        const canFire =
            this.isFiring &&
            this.fireCooldown <= 0 &&
            !this.isReloading &&
            !this.isBoltCycling &&
            this.switchPhase === 'idle' &&
            !(w.fireMode === 'bolt' && this.semiTriggerLocked);

        if (canFire) {
            this._fireShot(playerState, enemyHitMeshes, onHitCallback, onWorldHitCallback);
        }

        // Weapon mouse sway damping
        this.swayTargetX *= Math.exp(-10 * clampedDt);
        this.swayTargetY *= Math.exp(-10 * clampedDt);
        this.swayX = THREE.MathUtils.lerp(this.swayX, this.swayTargetX, 1 - Math.exp(-14 * clampedDt));
        this.swayY = THREE.MathUtils.lerp(this.swayY, this.swayTargetY, 1 - Math.exp(-14 * clampedDt));
        const swayFactor = THREE.MathUtils.lerp(1.0, 0.16, adsEase);

        // Sprint & Slide pose blending
        const targetSprint = playerState?.isSprinting && !wantsAds && !this.isReloading && !playerState?.isSliding ? 1 : 0;
        const targetSlide = playerState?.isSliding && !wantsAds ? 1 : 0;
        this.sprintBlend = THREE.MathUtils.lerp(this.sprintBlend, targetSprint, 1 - Math.exp(-10 * clampedDt));
        this.slideBlend = THREE.MathUtils.lerp(this.slideBlend, targetSlide, 1 - Math.exp(-12 * clampedDt));

        // Walk/Sprint Figure-8 Bob
        const isMoving = !!playerState?.isMoving && playerState?.isGrounded !== false;
        const bobTargetAmt = isMoving ? (playerState.isSprinting ? 1.55 : playerState.isCrouching ? 0.55 : 0.95) : 0.12;
        this.bobAmount = THREE.MathUtils.lerp(this.bobAmount, bobTargetAmt, 1 - Math.exp(-8 * clampedDt));
        const bobFreq = isMoving ? (playerState.isSprinting ? 11.5 : 8.2) : 1.5;
        this.bobTime += clampedDt * bobFreq;

        const bobScale = THREE.MathUtils.lerp(1.0, 0.14, adsEase);
        const bobX = Math.cos(this.bobTime) * 0.0085 * this.bobAmount * bobScale;
        const bobY = Math.abs(Math.sin(this.bobTime)) * 0.0095 * this.bobAmount * bobScale;

        // Combine Hip -> ADS -> Sprint -> Slide -> Reload -> Switch -> Sway -> Bob -> Recoil
        const px = THREE.MathUtils.lerp(model.hipPos.x, model.adsPos.x, adsEase);
        const py = THREE.MathUtils.lerp(model.hipPos.y, model.adsPos.y, adsEase);
        const pz = THREE.MathUtils.lerp(model.hipPos.z, model.adsPos.z, adsEase);

        const sPx = THREE.MathUtils.lerp(px, model.sprintPos.x, this.sprintBlend);
        const sPy = THREE.MathUtils.lerp(py, model.sprintPos.y, this.sprintBlend);
        const sPz = THREE.MathUtils.lerp(pz, model.sprintPos.z, this.sprintBlend);

        model.root.position.set(
            sPx + this.swayX * swayFactor + bobX + reloadPosX,
            sPy + this.swayY * swayFactor - bobY + reloadPosY + switchOffsetY - this.slideBlend * 0.025,
            sPz + this.recoilZ * THREE.MathUtils.lerp(1.0, 0.65, adsEase)
        );

        const rx = THREE.MathUtils.lerp(model.hipRot.x, 0, adsEase);
        const ry = THREE.MathUtils.lerp(model.hipRot.y, 0, adsEase);
        const rz = THREE.MathUtils.lerp(model.hipRot.z, 0, adsEase);

        model.root.rotation.set(
            THREE.MathUtils.lerp(rx, model.sprintRot.x, this.sprintBlend) +
                this.recoilRotX * THREE.MathUtils.lerp(1.0, 0.55, adsEase) +
                this.swayY * 1.4 * swayFactor +
                reloadRotX +
                switchRotX +
                boltRotX,
            THREE.MathUtils.lerp(ry, model.sprintRot.y, this.sprintBlend) +
                this.swayX * 1.6 * swayFactor,
            THREE.MathUtils.lerp(rz, model.sprintRot.z, this.sprintBlend) +
                this.recoilRotZ +
                reloadRotZ +
                boltRotZ -
                this.slideBlend * 0.34
        );

        // Compute dynamic crosshair spread in pixels for HUD
        const moveSpread = playerState?.isMoving ? (playerState.isSprinting ? 26 : 12) : 0;
        const crouchTight = playerState?.isCrouching || playerState?.isSliding ? -5 : 0;
        const targetSpreadPx = THREE.MathUtils.lerp(
            12 + w.hipSpread * 240 + moveSpread + crouchTight + this.spreadBloom * 420,
            2,
            adsEase
        );
        this.currentSpreadPx = THREE.MathUtils.lerp(this.currentSpreadPx, Math.max(4, targetSpreadPx), 1 - Math.exp(-15 * clampedDt));
    }

    getState() {
        const w = WEAPONS[this.currentWeaponId];
        const a = this.ammo[this.currentWeaponId];
        return {
            weaponId: w.id,
            weaponName: w.name,
            category: w.category,
            mag: a.mag,
            magSize: w.magSize,
            reserve: a.reserve,
            isReloading: this.isReloading,
            reloadProgress: this.isReloading ? Math.min(1, this.reloadElapsed / this.reloadDuration) : 0,
            isAds: this.isAds,
            adsProgress: this.adsProgress,
            isSniperScope: !!(w.isSniper && this.adsProgress > 0.85),
            spreadPx: this.currentSpreadPx,
            grenades: this.grenades,
            maxGrenades: this.maxGrenades,
            slot: w.slot,
            weaponsSummary: WEAPON_ORDER.map((id) => ({
                id,
                name: WEAPONS[id].name,
                slot: WEAPONS[id].slot,
                mag: this.ammo[id].mag,
                magSize: WEAPONS[id].magSize,
                reserve: this.ammo[id].reserve,
                active: id === this.currentWeaponId,
            })),
        };
    }
}
