import * as THREE from 'three';
import { WEAPONS, WEAPON_ORDER, GAME_CONFIG, SURFACE_TYPES } from './config.js';
import { getSurfaceHeightAt } from './physics.js';

const _tmpVecA = new THREE.Vector3();
const _tmpVecB = new THREE.Vector3();
const _tmpVecC = new THREE.Vector3();
const _tmpNormal = new THREE.Vector3();
const _upAxis = new THREE.Vector3(0, 1, 0);
const _zAxis = new THREE.Vector3(0, 0, 1);
const _tmpQuat = new THREE.Quaternion();
const _tmpColorOrange = new THREE.Color(0xff7718);
const _tmpColorRed = new THREE.Color(0x9e1b06);
const _downRaycaster = new THREE.Raycaster();
const _downOrigin = new THREE.Vector3();
const _downDir = new THREE.Vector3(0, -1, 0);

function makeCanvas(size = 128) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    return { canvas, ctx: canvas.getContext('2d') };
}

function createSmokeTexture() {
    const { canvas, ctx } = makeCanvas(128);
    ctx.clearRect(0, 0, 128, 128);

    const lobes = [
        [64, 64, 48, 0.55],
        [46, 52, 34, 0.42],
        [82, 54, 34, 0.38],
        [52, 78, 36, 0.36],
        [80, 78, 32, 0.34],
        [64, 44, 28, 0.30],
    ];
    for (const [x, y, r, alpha] of lobes) {
        const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
        grad.addColorStop(0, `rgba(255,255,255,${alpha})`);
        grad.addColorStop(0.5, `rgba(240,238,232,${alpha * 0.55})`);
        grad.addColorStop(1, 'rgba(220,218,212,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
}

function createGlowTexture() {
    const { canvas, ctx } = makeCanvas(128);
    const grad = ctx.createRadialGradient(64, 64, 1, 64, 64, 62);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.18, 'rgba(255,245,215,0.95)');
    grad.addColorStop(0.45, 'rgba(255,190,100,0.45)');
    grad.addColorStop(0.75, 'rgba(255,120,40,0.12)');
    grad.addColorStop(1, 'rgba(255,80,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
}

function createShockwaveTexture() {
    const { canvas, ctx } = makeCanvas(256);
    ctx.clearRect(0, 0, 256, 256);
    const grad = ctx.createRadialGradient(128, 128, 70, 128, 128, 124);
    grad.addColorStop(0, 'rgba(255,230,190,0)');
    grad.addColorStop(0.45, 'rgba(255,220,175,0.22)');
    grad.addColorStop(0.72, 'rgba(255,245,220,0.88)');
    grad.addColorStop(0.88, 'rgba(255,180,100,0.35)');
    grad.addColorStop(1, 'rgba(255,140,60,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(128, 128, 124, 0, Math.PI * 2);
    ctx.fill();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
}

function createBloodTexture() {
    const { canvas, ctx } = makeCanvas(128);
    ctx.clearRect(0, 0, 128, 128);
    const droplets = [
        [64, 64, 34, 0.85],
        [44, 58, 22, 0.65],
        [86, 60, 20, 0.62],
        [62, 42, 20, 0.60],
        [66, 86, 18, 0.52],
        [34, 80, 10, 0.45],
        [94, 44, 9, 0.45],
        [92, 82, 8, 0.40],
    ];
    for (const [x, y, r, alpha] of droplets) {
        const grad = ctx.createRadialGradient(x, y, 1, x, y, r);
        grad.addColorStop(0, `rgba(180,16,20,${alpha})`);
        grad.addColorStop(0.55, `rgba(120,8,12,${alpha * 0.65})`);
        grad.addColorStop(1, 'rgba(60,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
}

function createBulletHoleTexture(isMetal = false) {
    const { canvas, ctx } = makeCanvas(128);
    ctx.clearRect(0, 0, 128, 128);

    // Outer scorch / dust halo
    const halo = ctx.createRadialGradient(64, 64, 8, 64, 64, isMetal ? 46 : 58);
    if (isMetal) {
        halo.addColorStop(0, 'rgba(18,18,22,0.95)');
        halo.addColorStop(0.32, 'rgba(42,38,35,0.72)');
        halo.addColorStop(0.65, 'rgba(30,28,28,0.22)');
        halo.addColorStop(1, 'rgba(0,0,0,0)');
    } else {
        halo.addColorStop(0, 'rgba(20,18,16,0.96)');
        halo.addColorStop(0.35, 'rgba(55,50,45,0.75)');
        halo.addColorStop(0.7, 'rgba(95,88,78,0.28)');
        halo.addColorStop(1, 'rgba(0,0,0,0)');
    }
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(64, 64, 60, 0, Math.PI * 2);
    ctx.fill();

    // Radial fracture lines
    ctx.strokeStyle = isMetal ? 'rgba(205,212,220,0.65)' : 'rgba(26,23,20,0.72)';
    const cracks = isMetal ? 7 : 10;
    for (let i = 0; i < cracks; i++) {
        const angle = (Math.PI * 2 * i) / cracks + (Math.random() - 0.5) * 0.4;
        const len = isMetal ? 18 + Math.random() * 14 : 22 + Math.random() * 26;
        ctx.lineWidth = isMetal ? 1.5 : 1.8;
        ctx.beginPath();
        ctx.moveTo(64 + Math.cos(angle) * 8, 64 + Math.sin(angle) * 8);
        ctx.lineTo(
            64 + Math.cos(angle + 0.08) * (len * 0.55),
            64 + Math.sin(angle + 0.08) * (len * 0.55)
        );
        ctx.lineTo(64 + Math.cos(angle) * len, 64 + Math.sin(angle) * len);
        ctx.stroke();
    }

    // Chipped bright metallic rim or concrete inner ring
    ctx.strokeStyle = isMetal ? 'rgba(220,226,235,0.75)' : 'rgba(155,148,136,0.45)';
    ctx.lineWidth = isMetal ? 3.0 : 2.5;
    ctx.beginPath();
    ctx.arc(64, 64, isMetal ? 13 : 16, 0, Math.PI * 2);
    ctx.stroke();

    // Dark deep core
    ctx.fillStyle = 'rgba(8,8,10,0.98)';
    ctx.beginPath();
    ctx.arc(64, 64, isMetal ? 11 : 13, 0, Math.PI * 2);
    ctx.fill();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
}

function createDustMoteTexture() {
    const { canvas, ctx } = makeCanvas(64);
    const grad = ctx.createRadialGradient(32, 32, 1, 32, 32, 28);
    grad.addColorStop(0, 'rgba(255,244,214,0.95)');
    grad.addColorStop(0.4, 'rgba(255,226,170,0.45)');
    grad.addColorStop(1, 'rgba(255,215,145,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
}

export class VFXManager {
    constructor(scene, mapData = null) {
        this.scene = scene;
        this.mapData = mapData;
        this.elapsed = 0;

        this.root = new THREE.Group();
        this.root.name = 'vfx-root';
        this.scene.add(this.root);

        // Shared procedural textures
        this.smokeTex = createSmokeTexture();
        this.glowTex = createGlowTexture();
        this.shockwaveTex = createShockwaveTexture();
        this.bloodTex = createBloodTexture();
        this.holeConcreteTex = createBulletHoleTexture(false);
        this.holeMetalTex = createBulletHoleTexture(true);
        this.dustTex = createDustMoteTexture();

        this._initTracerPool(48);
        this._initParticlePool(240);
        this._initDebrisPool(72);
        this._initDecalPool(96);
        this._initShellPool(52);
        this._initLightPool(6);
        this._initExplosionPool(6);
        this._initDustMotes();

        this.airstrikes = [];
        this.bombs = [];
        this._holeOffsetStep = 0;
    }

    setMapData(mapData) {
        this.mapData = mapData;
    }

    _getGroundY(x, z, refY) {
        if (!this.mapData) return 0;
        const surf = getSurfaceHeightAt(x, z, refY, this.mapData);
        return surf ? surf.y : 0;
    }

    _initTracerPool(count) {
        this.tracers = [];
        const geom = new THREE.CylinderGeometry(0.012, 0.022, 1, 5, 1, true);
        geom.rotateX(Math.PI / 2); // Align cylinder along +Z

        for (let i = 0; i < count; i++) {
            const mat = new THREE.MeshBasicMaterial({
                color: 0xffdd88,
                transparent: true,
                opacity: 0,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
                side: THREE.DoubleSide,
                toneMapped: false,
            });
            const mesh = new THREE.Mesh(geom, mat);
            mesh.visible = false;
            mesh.frustumCulled = false;
            this.root.add(mesh);

            this.tracers.push({
                active: false,
                mesh,
                mat,
                start: new THREE.Vector3(),
                end: new THREE.Vector3(),
                dir: new THREE.Vector3(),
                totalDist: 1,
                streakLen: 8,
                thickness: 1,
                age: 0,
                life: 0.075,
            });
        }
        this._tracerCursor = 0;
    }

    _initParticlePool(count) {
        const makePool = (n, additive) => {
            const arr = [];
            for (let i = 0; i < n; i++) {
                const mat = new THREE.SpriteMaterial({
                    map: additive ? this.glowTex : this.smokeTex,
                    color: 0xffffff,
                    transparent: true,
                    opacity: 0,
                    depthWrite: false,
                    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
                    toneMapped: !additive,
                });
                const sprite = new THREE.Sprite(mat);
                sprite.visible = false;
                this.root.add(sprite);

                arr.push({
                    active: false,
                    sprite,
                    mat,
                    vel: new THREE.Vector3(),
                    gravity: 0,
                    drag: 1,
                    startScale: 0.2,
                    endScale: 0.8,
                    startOpacity: 0.8,
                    rotSpeed: 0,
                    age: 0,
                    life: 0.5,
                    startColor: new THREE.Color(1, 1, 1),
                    endColor: new THREE.Color(1, 1, 1),
                });
            }
            return arr;
        };

        const alphaCount = Math.round(count * 0.58);
        const addCount = count - alphaCount;
        this.alphaParticles = makePool(alphaCount, false);
        this.additiveParticles = makePool(addCount, true);
        this.particles = [...this.alphaParticles, ...this.additiveParticles];
        this._alphaCursor = 0;
        this._additiveCursor = 0;
    }

    _initDebrisPool(count) {
        this.debris = [];
        const boxGeom = new THREE.BoxGeometry(1, 1, 1);
        for (let i = 0; i < count; i++) {
            const mat = new THREE.MeshStandardMaterial({
                color: 0x807a70,
                roughness: 0.88,
                metalness: 0.1,
            });
            const mesh = new THREE.Mesh(boxGeom, mat);
            mesh.visible = false;
            this.root.add(mesh);

            this.debris.push({
                active: false,
                mesh,
                mat,
                vel: new THREE.Vector3(),
                angVel: new THREE.Vector3(),
                gravity: 22,
                bounce: 0.35,
                age: 0,
                life: 1.0,
                scaleBase: new THREE.Vector3(0.05, 0.05, 0.05),
            });
        }
        this._debrisCursor = 0;
    }

    _initDecalPool(count) {
        this.decals = [];
        const planeGeom = new THREE.PlaneGeometry(1, 1);
        for (let i = 0; i < count; i++) {
            const mat = new THREE.MeshBasicMaterial({
                map: this.holeConcreteTex,
                transparent: true,
                opacity: 0.92,
                depthWrite: false,
                polygonOffset: true,
                polygonOffsetFactor: -2,
                polygonOffsetUnits: -2,
            });
            const mesh = new THREE.Mesh(planeGeom, mat);
            mesh.visible = false;
            this.root.add(mesh);

            this.decals.push({
                active: false,
                mesh,
                mat,
                age: 0,
                maxLife: 36,
                baseOpacity: 0.92,
            });
        }
        this._decalCursor = 0;
    }

    _initShellPool(count) {
        this.shells = [];
        const geom = new THREE.CylinderGeometry(0.0055, 0.0055, 0.026, 6);
        geom.rotateZ(Math.PI / 2);
        const brassMat = new THREE.MeshStandardMaterial({
            color: 0xd9ad45,
            metalness: 0.92,
            roughness: 0.24,
        });
        for (let i = 0; i < count; i++) {
            const mesh = new THREE.Mesh(geom, brassMat);
            mesh.visible = false;
            this.root.add(mesh);

            this.shells.push({
                active: false,
                mesh,
                vel: new THREE.Vector3(),
                angVel: new THREE.Vector3(),
                bounces: 0,
                age: 0,
                life: 5.0,
                scaleMult: 1,
                resting: false,
            });
        }
        this._shellCursor = 0;
    }

    _initLightPool(count) {
        this.lights = [];
        this.dynamicLightsEnabled = true;
        for (let i = 0; i < count; i++) {
            const light = new THREE.PointLight(0xffb454, 0, 20, 1.8);
            light.visible = false;
            this.root.add(light);
            this.lights.push({
                active: false,
                light,
                age: 0,
                life: 0.12,
                peakIntensity: 10,
            });
        }
        this._lightCursor = 0;
    }

    setDynamicLightsEnabled(enabled) {
        this.dynamicLightsEnabled = Boolean(enabled);
        if (!this.dynamicLightsEnabled) {
            for (const slot of this.lights) {
                slot.active = false;
                slot.light.visible = false;
                slot.light.intensity = 0;
            }
        }
    }

    _initExplosionPool(count) {
        this.explosions = [];
        const sphereGeom = new THREE.SphereGeometry(1, 18, 14);
        const ringGeom = new THREE.PlaneGeometry(2, 2);
        ringGeom.rotateX(-Math.PI / 2);

        for (let i = 0; i < count; i++) {
            const fireMat = new THREE.MeshBasicMaterial({
                color: 0xffb347,
                transparent: true,
                opacity: 0,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
                toneMapped: false,
            });
            const fireMesh = new THREE.Mesh(sphereGeom, fireMat);
            fireMesh.visible = false;
            this.root.add(fireMesh);

            const ringMat = new THREE.MeshBasicMaterial({
                map: this.shockwaveTex,
                color: 0xffe2b3,
                transparent: true,
                opacity: 0,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
                side: THREE.DoubleSide,
                toneMapped: false,
            });
            const ringMesh = new THREE.Mesh(ringGeom, ringMat);
            ringMesh.visible = false;
            this.root.add(ringMesh);

            this.explosions.push({
                active: false,
                fireMesh,
                fireMat,
                ringMesh,
                ringMat,
                radius: 7,
                age: 0,
                life: 0.85,
            });
        }
        this._explosionCursor = 0;
    }

    _initDustMotes() {
        const count = 190;
        const positions = new Float32Array(count * 3);
        this._dustSeeds = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
            positions[i * 3] = (Math.random() - 0.5) * 68;
            positions[i * 3 + 1] = 0.8 + Math.random() * 12.5;
            positions[i * 3 + 2] = (Math.random() - 0.5) * 68;
            this._dustSeeds[i * 3] = Math.random() * Math.PI * 2;
            this._dustSeeds[i * 3 + 1] = 0.15 + Math.random() * 0.35;
            this._dustSeeds[i * 3 + 2] = 0.12 + Math.random() * 0.28;
        }
        const geom = new THREE.BufferGeometry();
        geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        const mat = new THREE.PointsMaterial({
            map: this.dustTex,
            color: 0xffe8be,
            size: 0.22,
            transparent: true,
            opacity: 0.32,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
        });
        this.dustMotes = new THREE.Points(geom, mat);
        this.dustMotes.name = 'dust-motes';
        this.root.add(this.dustMotes);
    }

    _allocParticle(additive = false) {
        if (additive) {
            const p = this.additiveParticles[this._additiveCursor];
            this._additiveCursor = (this._additiveCursor + 1) % this.additiveParticles.length;
            return p;
        }
        const p = this.alphaParticles[this._alphaCursor];
        this._alphaCursor = (this._alphaCursor + 1) % this.alphaParticles.length;
        return p;
    }

    _allocDebris() {
        const d = this.debris[this._debrisCursor];
        this._debrisCursor = (this._debrisCursor + 1) % this.debris.length;
        return d;
    }

    _spawnParticle(opts) {
        const isAdditive = !!opts.additive;
        const p = this._allocParticle(isAdditive);
        p.active = true;
        p.sprite.visible = true;
        p.sprite.position.copy(opts.pos);
        p.vel.copy(opts.vel);
        p.gravity = opts.gravity ?? 0;
        p.drag = opts.drag ?? 1.5;
        p.startScale = opts.startScale ?? 0.2;
        p.endScale = opts.endScale ?? 0.8;
        p.startOpacity = opts.startOpacity ?? 0.8;
        p.rotSpeed = opts.rotSpeed ?? (Math.random() - 0.5) * 2.5;
        p.age = 0;
        p.life = opts.life ?? 0.45;
        p.startColor.setHex(opts.startColor ?? 0xffffff);
        p.endColor.setHex(opts.endColor ?? opts.startColor ?? 0xffffff);

        const targetMap = opts.map ?? (isAdditive ? this.glowTex : this.smokeTex);
        if (p.mat.map !== targetMap) {
            p.mat.map = targetMap;
        }
        p.mat.color.copy(p.startColor);
        p.mat.opacity = p.startOpacity;
        p.mat.rotation = Math.random() * Math.PI * 2;
        p.sprite.scale.set(p.startScale, p.startScale, 1);
    }

    _spawnDebris(pos, vel, colorHex, sx, sy, sz, life = 0.9, gravity = 22) {
        const d = this._allocDebris();
        d.active = true;
        d.mesh.visible = true;
        d.mesh.position.copy(pos);
        d.vel.copy(vel);
        d.angVel.set(
            (Math.random() - 0.5) * 18,
            (Math.random() - 0.5) * 18,
            (Math.random() - 0.5) * 18
        );
        d.gravity = gravity;
        d.bounce = 0.28 + Math.random() * 0.22;
        d.age = 0;
        d.life = life;
        d.scaleBase.set(sx, sy, sz);
        d.mesh.scale.copy(d.scaleBase);
        d.mesh.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
        d.mat.color.setHex(colorHex);
    }

    _spawnFlashLight(pos, colorHex, intensity, distance, life) {
        if (!this.dynamicLightsEnabled) return;
        const slot = this.lights[this._lightCursor];
        this._lightCursor = (this._lightCursor + 1) % this.lights.length;
        slot.active = true;
        slot.light.visible = true;
        slot.light.position.copy(pos);
        slot.light.color.setHex(colorHex);
        slot.light.intensity = intensity;
        slot.light.distance = distance;
        slot.peakIntensity = intensity;
        slot.age = 0;
        slot.life = life;
    }

    spawnTracer(startVec3, endVec3, color = 0xffdd88, thickness = 1) {
        const t = this.tracers[this._tracerCursor];
        this._tracerCursor = (this._tracerCursor + 1) % this.tracers.length;

        t.start.copy(startVec3);
        t.end.copy(endVec3);
        t.dir.subVectors(t.end, t.start);
        t.totalDist = Math.max(0.2, t.dir.length());
        t.dir.divideScalar(t.totalDist);

        t.streakLen = Math.min(t.totalDist * 0.65, 11.5 * (0.8 + thickness * 0.35));
        t.thickness = thickness;
        t.age = 0;
        t.life = Math.min(0.11, Math.max(0.055, 0.045 + t.totalDist * 0.00055));
        t.active = true;

        t.mat.color.setHex(color);
        t.mat.opacity = 0.95;
        t.mesh.visible = true;

        _tmpQuat.setFromUnitVectors(_zAxis, t.dir);
        t.mesh.quaternion.copy(_tmpQuat);
        t.mesh.position.copy(t.start).addScaledVector(t.dir, t.streakLen * 0.5);
        t.mesh.scale.set(thickness, thickness, Math.max(0.3, t.streakLen));
    }

    spawnImpact(pointVec3, normalVec3, surface = 'concrete') {
        _tmpNormal.copy(normalVec3);
        if (_tmpNormal.lengthSq() < 0.0001) {
            _tmpNormal.set(0, 1, 0);
        } else {
            _tmpNormal.normalize();
        }

        const origin = _tmpVecA.copy(pointVec3).addScaledVector(_tmpNormal, 0.04);

        if (surface === SURFACE_TYPES.METAL || surface === 'metal') {
            this._spawnFlashLight(origin, 0xffaa44, 5.5, 4.5, 0.065);
            // Bright hot core spark flash
            this._spawnParticle({
                pos: origin,
                vel: _tmpVecB.copy(_tmpNormal).multiplyScalar(0.5),
                startScale: 0.38,
                endScale: 0.08,
                startOpacity: 1.0,
                life: 0.09,
                startColor: 0xfff3c8,
                endColor: 0xff7b22,
                map: this.glowTex,
                additive: true,
                drag: 4,
            });
            // Shower of orange-white sparks
            for (let i = 0; i < 12; i++) {
                _tmpVecB
                    .copy(_tmpNormal)
                    .multiplyScalar(3.5 + Math.random() * 6.5)
                    .add(
                        _tmpVecC.set(
                            (Math.random() - 0.5) * 6.5,
                            Math.random() * 4.2,
                            (Math.random() - 0.5) * 6.5
                        )
                    );
                this._spawnParticle({
                    pos: origin,
                    vel: _tmpVecB,
                    gravity: 16,
                    drag: 1.2,
                    startScale: 0.14 + Math.random() * 0.08,
                    endScale: 0.03,
                    startOpacity: 1.0,
                    life: 0.16 + Math.random() * 0.22,
                    startColor: i % 3 === 0 ? 0xffffff : 0xffb33a,
                    endColor: 0xff4400,
                    map: this.glowTex,
                    additive: true,
                });
            }
            // Faint metallic dust wisp
            this._spawnParticle({
                pos: origin,
                vel: _tmpVecB.copy(_tmpNormal).multiplyScalar(1.2).add(_tmpVecC.set(0, 0.5, 0)),
                drag: 3.0,
                startScale: 0.18,
                endScale: 0.72,
                startOpacity: 0.35,
                life: 0.38,
                startColor: 0x9aa0a8,
                endColor: 0x555b62,
                map: this.smokeTex,
            });
        } else if (surface === SURFACE_TYPES.FLESH || surface === 'flesh') {
            // Vivid crimson hit mist
            for (let i = 0; i < 9; i++) {
                _tmpVecB
                    .copy(_tmpNormal)
                    .multiplyScalar(1.2 + Math.random() * 3.2)
                    .add(
                        _tmpVecC.set(
                            (Math.random() - 0.5) * 2.6,
                            (Math.random() - 0.2) * 2.4,
                            (Math.random() - 0.5) * 2.6
                        )
                    );
                this._spawnParticle({
                    pos: origin,
                    vel: _tmpVecB,
                    gravity: i < 5 ? 6.5 : 1.8,
                    drag: 2.8,
                    startScale: 0.18 + Math.random() * 0.14,
                    endScale: 0.52 + Math.random() * 0.32,
                    startOpacity: 0.88,
                    life: 0.22 + Math.random() * 0.24,
                    startColor: i % 2 === 0 ? 0xd91c24 : 0x941016,
                    endColor: 0x450508,
                    map: this.bloodTex,
                });
            }
        } else if (surface === SURFACE_TYPES.WOOD || surface === 'wood') {
            for (let i = 0; i < 7; i++) {
                _tmpVecB
                    .copy(_tmpNormal)
                    .multiplyScalar(1.0 + Math.random() * 2.5)
                    .add(
                        _tmpVecC.set(
                            (Math.random() - 0.5) * 2.2,
                            0.3 + Math.random() * 1.4,
                            (Math.random() - 0.5) * 2.2
                        )
                    );
                this._spawnParticle({
                    pos: origin,
                    vel: _tmpVecB,
                    gravity: 1.0,
                    drag: 2.8,
                    startScale: 0.18 + Math.random() * 0.12,
                    endScale: 0.68 + Math.random() * 0.3,
                    startOpacity: 0.62,
                    life: 0.36 + Math.random() * 0.26,
                    startColor: 0xb99465,
                    endColor: 0x8a6d48,
                    map: this.smokeTex,
                });
            }
            for (let i = 0; i < 6; i++) {
                _tmpVecB
                    .copy(_tmpNormal)
                    .multiplyScalar(2.4 + Math.random() * 4.0)
                    .add(
                        _tmpVecC.set(
                            (Math.random() - 0.5) * 3.8,
                            1.0 + Math.random() * 2.8,
                            (Math.random() - 0.5) * 3.8
                        )
                    );
                this._spawnDebris(origin, _tmpVecB, 0x8b6236, 0.018, 0.015, 0.11 + Math.random() * 0.07, 0.75 + Math.random() * 0.45);
            }
        } else if (surface === SURFACE_TYPES.DIRT || surface === 'dirt') {
            for (let i = 0; i < 9; i++) {
                _tmpVecB
                    .copy(_tmpNormal)
                    .multiplyScalar(1.6 + Math.random() * 3.2)
                    .add(
                        _tmpVecC.set(
                            (Math.random() - 0.5) * 2.4,
                            0.8 + Math.random() * 1.8,
                            (Math.random() - 0.5) * 2.4
                        )
                    );
                this._spawnParticle({
                    pos: origin,
                    vel: _tmpVecB,
                    gravity: 1.8,
                    drag: 2.4,
                    startScale: 0.22 + Math.random() * 0.16,
                    endScale: 0.92 + Math.random() * 0.45,
                    startOpacity: 0.68,
                    life: 0.45 + Math.random() * 0.35,
                    startColor: 0x9b7e54,
                    endColor: 0x6f5a3d,
                    map: this.smokeTex,
                });
            }
            for (let i = 0; i < 6; i++) {
                _tmpVecB
                    .copy(_tmpNormal)
                    .multiplyScalar(2.6 + Math.random() * 3.6)
                    .add(
                        _tmpVecC.set(
                            (Math.random() - 0.5) * 3.2,
                            1.8 + Math.random() * 2.8,
                            (Math.random() - 0.5) * 3.2
                        )
                    );
                this._spawnDebris(origin, _tmpVecB, 0x6d5738, 0.045, 0.038, 0.05, 0.8 + Math.random() * 0.4);
            }
        } else {
            // Concrete / default stone puff + debris chips
            for (let i = 0; i < 8; i++) {
                _tmpVecB
                    .copy(_tmpNormal)
                    .multiplyScalar(1.3 + Math.random() * 2.9)
                    .add(
                        _tmpVecC.set(
                            (Math.random() - 0.5) * 2.3,
                            0.4 + Math.random() * 1.4,
                            (Math.random() - 0.5) * 2.3
                        )
                    );
                this._spawnParticle({
                    pos: origin,
                    vel: _tmpVecB,
                    gravity: 0.8,
                    drag: 2.8,
                    startScale: 0.18 + Math.random() * 0.14,
                    endScale: 0.78 + Math.random() * 0.36,
                    startOpacity: 0.58,
                    life: 0.38 + Math.random() * 0.28,
                    startColor: 0xc9c1b2,
                    endColor: 0x878074,
                    map: this.smokeTex,
                });
            }
            // Tiny concrete sparks/chip glow
            this._spawnParticle({
                pos: origin,
                vel: _tmpVecB.copy(_tmpNormal).multiplyScalar(0.3),
                startScale: 0.22,
                endScale: 0.05,
                startOpacity: 0.75,
                life: 0.07,
                startColor: 0xffe4ad,
                endColor: 0xffa644,
                map: this.glowTex,
                additive: true,
            });
            for (let i = 0; i < 6; i++) {
                _tmpVecB
                    .copy(_tmpNormal)
                    .multiplyScalar(2.4 + Math.random() * 3.8)
                    .add(
                        _tmpVecC.set(
                            (Math.random() - 0.5) * 3.6,
                            1.2 + Math.random() * 2.5,
                            (Math.random() - 0.5) * 3.6
                        )
                    );
                this._spawnDebris(origin, _tmpVecB, 0x8f8a80, 0.036, 0.032, 0.044, 0.75 + Math.random() * 0.4);
            }
        }
    }

    spawnBulletHole(pointVec3, normalVec3, surface = 'concrete') {
        if (surface === SURFACE_TYPES.FLESH || surface === 'flesh') return;

        _tmpNormal.copy(normalVec3);
        if (_tmpNormal.lengthSq() < 0.0001) _tmpNormal.set(0, 1, 0);
        else _tmpNormal.normalize();

        const d = this.decals[this._decalCursor];
        this._decalCursor = (this._decalCursor + 1) % this.decals.length;

        const isMetal = surface === SURFACE_TYPES.METAL || surface === 'metal';
        const isDirt = surface === SURFACE_TYPES.DIRT || surface === 'dirt';
        const size = isMetal
            ? 0.085 + Math.random() * 0.025
            : isDirt
            ? 0.16 + Math.random() * 0.05
            : 0.11 + Math.random() * 0.035;

        this._holeOffsetStep = (this._holeOffsetStep + 1) % 8;
        const offset = 0.008 + this._holeOffsetStep * 0.0012;

        d.mesh.position.copy(pointVec3).addScaledVector(_tmpNormal, offset);
        _tmpQuat.setFromUnitVectors(_zAxis, _tmpNormal);
        d.mesh.quaternion.copy(_tmpQuat);
        d.mesh.rotateZ(Math.random() * Math.PI * 2);
        d.mesh.scale.set(size, size, 1);

        d.mat.map = isMetal ? this.holeMetalTex : this.holeConcreteTex;
        d.mat.color.setHex(isDirt ? 0x5c4730 : isMetal ? 0xcfd6de : 0xffffff);
        d.baseOpacity = isDirt ? 0.75 : 0.92;
        d.mat.opacity = d.baseOpacity;
        d.age = 0;
        d.maxLife = 34;
        d.active = true;
        d.mesh.visible = true;
    }

    spawnShellCasing(originVec3, rightVec3, upVec3, forwardVec3, isLarge = false) {
        const s = this.shells[this._shellCursor];
        this._shellCursor = (this._shellCursor + 1) % this.shells.length;

        s.active = true;
        s.resting = false;
        s.bounces = 0;
        s.age = 0;
        s.life = 4.6;
        s.scaleMult = isLarge ? 1.55 : 1.0;

        s.mesh.visible = true;
        s.mesh.position.copy(originVec3);
        s.mesh.scale.setScalar(s.scaleMult);
        s.mesh.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);

        s.vel
            .set(0, 0, 0)
            .addScaledVector(rightVec3, 2.2 + Math.random() * 1.1)
            .addScaledVector(upVec3, 1.85 + Math.random() * 0.8)
            .addScaledVector(forwardVec3, -0.35 + Math.random() * 0.9);

        s.angVel.set(
            (Math.random() - 0.5) * 28,
            18 + Math.random() * 16,
            (Math.random() - 0.5) * 26
        );
    }

    spawnMuzzleSmoke(originVec3, forwardVec3) {
        for (let i = 0; i < 2; i++) {
            _tmpVecB
                .copy(forwardVec3)
                .multiplyScalar(0.8 + Math.random() * 0.9)
                .add(
                    _tmpVecC.set(
                        (Math.random() - 0.5) * 0.35,
                        0.5 + Math.random() * 0.45,
                        (Math.random() - 0.5) * 0.35
                    )
                );
            this._spawnParticle({
                pos: originVec3,
                vel: _tmpVecB,
                gravity: -0.35,
                drag: 2.6,
                startScale: 0.1 + i * 0.05,
                endScale: 0.48 + Math.random() * 0.25,
                startOpacity: 0.24,
                life: 0.38 + Math.random() * 0.24,
                startColor: 0xe6e0d4,
                endColor: 0x9e9a92,
                map: this.smokeTex,
            });
        }
    }

    spawnExplosion(posVec3, radius = 7) {
        const scaleFactor = Math.max(0.6, radius / 7);
        const slot = this.explosions[this._explosionCursor];
        this._explosionCursor = (this._explosionCursor + 1) % this.explosions.length;

        slot.active = true;
        slot.radius = radius;
        slot.age = 0;
        slot.life = 0.72 + scaleFactor * 0.22;

        slot.fireMesh.visible = true;
        slot.fireMesh.position.copy(posVec3).add(_tmpVecC.set(0, 0.55 * scaleFactor, 0));
        slot.fireMesh.scale.setScalar(0.5 * scaleFactor);
        slot.fireMat.color.setHex(0xfff1b0);
        slot.fireMat.opacity = 1.0;

        slot.ringMesh.visible = true;
        slot.ringMesh.position.set(posVec3.x, posVec3.y + 0.16, posVec3.z);
        slot.ringMesh.scale.setScalar(0.5 * scaleFactor);
        slot.ringMat.opacity = 0.92;

        // Intense dynamic flash light
        this._spawnFlashLight(
            _tmpVecA.copy(posVec3).add(_tmpVecC.set(0, 1.5, 0)),
            0xff9d3a,
            24 * scaleFactor,
            26 * scaleFactor,
            0.48
        );

        // Inner incandescent fire puffs
        const fireCount = 12;
        for (let i = 0; i < fireCount; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = (1.5 + Math.random() * 5.2) * scaleFactor;
            _tmpVecB.set(
                Math.cos(ang) * spd,
                (2.2 + Math.random() * 6.5) * scaleFactor,
                Math.sin(ang) * spd
            );
            this._spawnParticle({
                pos: _tmpVecA.copy(posVec3).add(
                    _tmpVecC.set((Math.random() - 0.5) * 1.1, 0.4 + Math.random() * 0.8, (Math.random() - 0.5) * 1.1)
                ),
                vel: _tmpVecB,
                gravity: -2.0,
                drag: 2.2,
                startScale: (1.1 + Math.random() * 0.8) * scaleFactor,
                endScale: (3.2 + Math.random() * 1.8) * scaleFactor,
                startOpacity: 0.95,
                life: 0.36 + Math.random() * 0.3,
                startColor: i % 2 === 0 ? 0xffefad : 0xff8c24,
                endColor: 0xc22b08,
                map: this.glowTex,
                additive: true,
            });
        }

        // Billowing dark smoke cloud
        const smokeCount = 16;
        for (let i = 0; i < smokeCount; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = (1.0 + Math.random() * 4.8) * scaleFactor;
            _tmpVecB.set(
                Math.cos(ang) * spd,
                (2.5 + Math.random() * 6.2) * scaleFactor,
                Math.sin(ang) * spd
            );
            this._spawnParticle({
                pos: _tmpVecA.copy(posVec3).add(
                    _tmpVecC.set((Math.random() - 0.5) * 1.6, 0.3 + Math.random() * 1.0, (Math.random() - 0.5) * 1.6)
                ),
                vel: _tmpVecB,
                gravity: -1.4,
                drag: 1.5,
                startScale: (1.2 + Math.random() * 0.8) * scaleFactor,
                endScale: (4.4 + Math.random() * 2.4) * scaleFactor,
                startOpacity: 0.78,
                life: 1.15 + Math.random() * 0.95,
                startColor: i % 3 === 0 ? 0x5d4430 : 0x2c2a28,
                endColor: 0x3b3835,
                map: this.smokeTex,
            });
        }

        // Fiery embers
        for (let i = 0; i < 20; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = (4.5 + Math.random() * 10.5) * scaleFactor;
            _tmpVecB.set(
                Math.cos(ang) * spd,
                (4.0 + Math.random() * 9.5) * scaleFactor,
                Math.sin(ang) * spd
            );
            this._spawnParticle({
                pos: _tmpVecA.copy(posVec3).add(_tmpVecC.set(0, 0.5, 0)),
                vel: _tmpVecB,
                gravity: 15,
                drag: 0.85,
                startScale: (0.24 + Math.random() * 0.18) * scaleFactor,
                endScale: 0.05,
                startOpacity: 1.0,
                life: 0.55 + Math.random() * 0.65,
                startColor: 0xffd066,
                endColor: 0xff3b00,
                map: this.glowTex,
                additive: true,
            });
        }

        // Flying charred debris chunks
        for (let i = 0; i < 12; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = (4.0 + Math.random() * 8.5) * scaleFactor;
            _tmpVecB.set(Math.cos(ang) * spd, 6.0 + Math.random() * 7.5, Math.sin(ang) * spd);
            this._spawnDebris(
                _tmpVecA.copy(posVec3).add(_tmpVecC.set(0, 0.4, 0)),
                _tmpVecB,
                i % 2 === 0 ? 0x3b3630 : 0x5f5547,
                0.09 + Math.random() * 0.12,
                0.07 + Math.random() * 0.1,
                0.1 + Math.random() * 0.14,
                1.1 + Math.random() * 0.7,
                22
            );
        }
    }

    _getJetAssets() {
        if (this._jetAssets) return this._jetAssets;
        this._jetAssets = {
            bodyMat: new THREE.MeshStandardMaterial({ color: 0x454e58, roughness: 0.42, metalness: 0.7 }),
            darkMat: new THREE.MeshStandardMaterial({ color: 0x20262d, roughness: 0.52, metalness: 0.75 }),
            canopyMat: new THREE.MeshStandardMaterial({ color: 0x233b4a, roughness: 0.14, metalness: 0.92 }),
            burnerMat: new THREE.MeshBasicMaterial({
                color: 0xffaa33,
                transparent: true,
                opacity: 0.9,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
                toneMapped: false,
            }),
            strobeRedMat: new THREE.MeshBasicMaterial({ color: 0xff2222, toneMapped: false }),
            strobeGreenMat: new THREE.MeshBasicMaterial({ color: 0x22ff66, toneMapped: false }),
            fuselageGeom: new THREE.BoxGeometry(1.15, 0.72, 7.6),
            noseGeom: new THREE.ConeGeometry(0.62, 3.2, 6),
            canopyGeom: new THREE.BoxGeometry(0.66, 0.45, 2.3),
            wingGeom: new THREE.BoxGeometry(8.8, 0.14, 2.2),
            podGeom: new THREE.CylinderGeometry(0.12, 0.12, 2.2, 6),
            intakeGeom: new THREE.BoxGeometry(0.55, 0.52, 2.8),
            finGeom: new THREE.BoxGeometry(0.12, 1.55, 1.5),
            hStabGeom: new THREE.BoxGeometry(2.1, 0.1, 1.2),
            flameGeom: new THREE.ConeGeometry(0.32, 3.8, 8),
            strobeGeom: new THREE.SphereGeometry(0.18, 6, 6),
            bombGeom: new THREE.CylinderGeometry(0.18, 0.22, 1.3, 8),
            bombMat: new THREE.MeshStandardMaterial({ color: 0x2a2e2b, metalness: 0.65, roughness: 0.45 }),
        };
        return this._jetAssets;
    }

    _getImpactSurfaceY(x, z, fallbackY) {
        const meshes = this.mapData?.raycastMeshes;
        if (meshes && meshes.length > 0) {
            _downOrigin.set(x, 36, z);
            _downRaycaster.set(_downOrigin, _downDir);
            _downRaycaster.near = 0.1;
            _downRaycaster.far = 42;
            const hits = _downRaycaster.intersectObjects(meshes, false);
            if (hits.length > 0) {
                return hits[0].point.y;
            }
        }
        return this._getGroundY(x, z, fallbackY);
    }

    _buildFighterJetMesh() {
        const a = this._getJetAssets();
        const jet = new THREE.Group();

        // Fuselage pointing along -Z
        const fuselage = new THREE.Mesh(a.fuselageGeom, a.bodyMat);
        jet.add(fuselage);

        const nose = new THREE.Mesh(a.noseGeom, a.bodyMat);
        nose.rotation.x = -Math.PI / 2;
        nose.position.z = -5.3;
        jet.add(nose);

        const canopy = new THREE.Mesh(a.canopyGeom, a.canopyMat);
        canopy.position.set(0, 0.44, -2.1);
        jet.add(canopy);

        // Swept main wings
        const wings = new THREE.Mesh(a.wingGeom, a.bodyMat);
        wings.position.set(0, 0.05, 0.5);
        jet.add(wings);

        // Angled wingtip missile rails, intakes, twin canted tail fins, afterburners
        for (const side of [-1, 1]) {
            const pod = new THREE.Mesh(a.podGeom, a.darkMat);
            pod.rotation.x = Math.PI / 2;
            pod.position.set(side * 4.45, 0.02, 0.4);
            jet.add(pod);

            const intake = new THREE.Mesh(a.intakeGeom, a.darkMat);
            intake.position.set(side * 0.78, -0.05, -0.5);
            jet.add(intake);

            const fin = new THREE.Mesh(a.finGeom, a.bodyMat);
            fin.position.set(side * 0.65, 0.78, 2.9);
            fin.rotation.z = side * -0.28;
            jet.add(fin);

            const hStab = new THREE.Mesh(a.hStabGeom, a.bodyMat);
            hStab.position.set(side * 1.4, 0.08, 3.1);
            jet.add(hStab);

            const flame = new THREE.Mesh(a.flameGeom, a.burnerMat);
            flame.rotation.x = Math.PI / 2;
            flame.position.set(side * 0.34, 0, 5.5);
            jet.add(flame);
        }

        // Red/green nav strobes
        const leftStrobe = new THREE.Mesh(a.strobeGeom, a.strobeRedMat);
        leftStrobe.position.set(-4.5, 0.1, 0.5);
        jet.add(leftStrobe);

        const rightStrobe = new THREE.Mesh(a.strobeGeom, a.strobeGreenMat);
        rightStrobe.position.set(4.5, 0.1, 0.5);
        jet.add(rightStrobe);

        jet.userData = { leftWing: new THREE.Vector3(-4.4, 0, 1.4), rightWing: new THREE.Vector3(4.4, 0, 1.4), burnerMat: a.burnerMat };
        return jet;
    }

    spawnAirstrike(targetPosVec3, soundEngine, onStrikeImpact) {
        const target = targetPosVec3.clone();
        const angle = Math.random() * Math.PI * 2;
        const dir = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle)).normalize();
        const altitude = 26;
        const startPos = target.clone().addScaledVector(dir, -88);
        startPos.y = altitude;

        const mesh = this._buildFighterJetMesh();
        mesh.position.copy(startPos);
        const lookAtTarget = startPos.clone().add(dir);
        mesh.lookAt(lookAtTarget);
        // Since mesh nose is -Z and THREE.Object3D.lookAt aligns +Z, flip Y by 180°
        mesh.rotateY(Math.PI);
        mesh.rotateZ((Math.random() > 0.5 ? 1 : -1) * 0.12);
        this.root.add(mesh);

        if (soundEngine && typeof soundEngine.playJetFlyby === 'function') {
            soundEngine.playJetFlyby();
        }

        // 3 staggered carpet bombs along the strike line (raycast downward so bombs hit roofs/decks!)
        const offsets = [-10, 0, 10];
        const bombDrops = offsets.map((off, idx) => {
            const dropGroundPos = target.clone().addScaledVector(dir, off);
            dropGroundPos.y = this._getImpactSurfaceY(dropGroundPos.x, dropGroundPos.z, target.y + 1);
            return {
                releaseTime: 0.72 + idx * 0.18,
                released: false,
                targetGroundPos: dropGroundPos,
            };
        });

        this.airstrikes.push({
            mesh,
            startPos,
            dir,
            speed: 82,
            age: 0,
            duration: 2.35,
            trailTimer: 0,
            bombDrops,
            onStrikeImpact,
        });
    }

    _spawnFallingBomb(startPos, targetGroundPos, onStrikeImpact) {
        const a = this._getJetAssets();
        const mesh = new THREE.Mesh(a.bombGeom, a.bombMat);
        mesh.position.copy(startPos);
        mesh.rotation.x = Math.PI * 0.35;
        this.root.add(mesh);

        this.bombs.push({
            mesh,
            startPos: startPos.clone(),
            targetGroundPos: targetGroundPos.clone(),
            age: 0,
            flightTime: 0.36,
            onStrikeImpact,
        });
    }

    update(dt) {
        const clampedDt = Math.min(dt, 0.05);
        this.elapsed += clampedDt;

        // 1. Update Tracers
        for (let i = 0; i < this.tracers.length; i++) {
            const t = this.tracers[i];
            if (!t.active) continue;
            t.age += clampedDt;
            const p = t.age / t.life;
            if (p >= 1) {
                t.active = false;
                t.mesh.visible = false;
                continue;
            }
            const headDist = Math.min(t.totalDist, t.totalDist * Math.min(1, p * 1.45));
            const tailDist = Math.max(0, headDist - t.streakLen * (1 - p * 0.35));
            const curLen = Math.max(0.25, headDist - tailDist);
            const midDist = tailDist + curLen * 0.5;

            t.mesh.position.copy(t.start).addScaledVector(t.dir, midDist);
            t.mesh.scale.set(t.thickness * (1 - p * 0.45), t.thickness * (1 - p * 0.45), curLen);
            t.mat.opacity = Math.pow(1 - p, 1.35);
        }

        // 2. Update Sprite Particles
        for (let i = 0; i < this.particles.length; i++) {
            const p = this.particles[i];
            if (!p.active) continue;
            p.age += clampedDt;
            const u = p.age / p.life;
            if (u >= 1) {
                p.active = false;
                p.sprite.visible = false;
                continue;
            }

            p.vel.y -= p.gravity * clampedDt;
            const damp = Math.exp(-p.drag * clampedDt);
            p.vel.multiplyScalar(damp);
            p.sprite.position.addScaledVector(p.vel, clampedDt);

            const scale = p.startScale + (p.endScale - p.startScale) * (1 - Math.pow(1 - u, 2));
            p.sprite.scale.set(scale, scale, 1);
            p.mat.rotation += p.rotSpeed * clampedDt;
            p.mat.opacity = p.startOpacity * Math.pow(1 - u, 1.45);
            p.mat.color.copy(p.startColor).lerp(p.endColor, u);
        }

        // 3. Update Debris Chips
        for (let i = 0; i < this.debris.length; i++) {
            const d = this.debris[i];
            if (!d.active) continue;
            d.age += clampedDt;
            const u = d.age / d.life;
            if (u >= 1) {
                d.active = false;
                d.mesh.visible = false;
                continue;
            }

            d.vel.y -= d.gravity * clampedDt;
            d.mesh.position.addScaledVector(d.vel, clampedDt);
            d.mesh.rotation.x += d.angVel.x * clampedDt;
            d.mesh.rotation.y += d.angVel.y * clampedDt;
            d.mesh.rotation.z += d.angVel.z * clampedDt;

            const groundY = this._getGroundY(d.mesh.position.x, d.mesh.position.z, d.mesh.position.y + 0.5);
            if (d.mesh.position.y < groundY + 0.03) {
                d.mesh.position.y = groundY + 0.03;
                d.vel.y = Math.abs(d.vel.y) * d.bounce;
                d.vel.x *= 0.62;
                d.vel.z *= 0.62;
                d.angVel.multiplyScalar(0.6);
            }

            if (u > 0.72) {
                const shrink = 1 - (u - 0.72) / 0.28;
                d.mesh.scale.copy(d.scaleBase).multiplyScalar(Math.max(0.01, shrink));
            }
        }

        // 4. Update Bullet Hole Decals (fade gently near end of lifetime)
        for (let i = 0; i < this.decals.length; i++) {
            const dec = this.decals[i];
            if (!dec.active) continue;
            dec.age += clampedDt;
            if (dec.age >= dec.maxLife) {
                dec.active = false;
                dec.mesh.visible = false;
                continue;
            }
            if (dec.age > dec.maxLife - 4) {
                dec.mat.opacity = dec.baseOpacity * ((dec.maxLife - dec.age) / 4);
            }
        }

        // 5. Update Shell Casings
        for (let i = 0; i < this.shells.length; i++) {
            const s = this.shells[i];
            if (!s.active) continue;
            s.age += clampedDt;
            if (s.age >= s.life) {
                s.active = false;
                s.mesh.visible = false;
                continue;
            }
            if (!s.resting) {
                s.vel.y -= 23 * clampedDt;
                s.mesh.position.addScaledVector(s.vel, clampedDt);
                s.mesh.rotation.x += s.angVel.x * clampedDt;
                s.mesh.rotation.y += s.angVel.y * clampedDt;
                s.mesh.rotation.z += s.angVel.z * clampedDt;

                const groundY = this._getGroundY(s.mesh.position.x, s.mesh.position.z, s.mesh.position.y + 0.4);
                const radius = 0.008 * s.scaleMult;
                if (s.mesh.position.y < groundY + radius) {
                    s.mesh.position.y = groundY + radius;
                    if (Math.abs(s.vel.y) > 0.7 && s.bounces < 4) {
                        s.vel.y = Math.abs(s.vel.y) * 0.42;
                        s.vel.x *= 0.58;
                        s.vel.z *= 0.58;
                        s.angVel.multiplyScalar(0.55);
                        s.bounces++;
                    } else {
                        s.vel.set(0, 0, 0);
                        s.angVel.set(0, 0, 0);
                        s.mesh.rotation.z = 0;
                        s.resting = true;
                    }
                }
            }
            if (s.age > s.life - 0.6) {
                const shrink = Math.max(0.01, (s.life - s.age) / 0.6);
                s.mesh.scale.setScalar(s.scaleMult * shrink);
            }
        }

        // 6. Update Flash Lights
        for (let i = 0; i < this.lights.length; i++) {
            const l = this.lights[i];
            if (!l.active) continue;
            l.age += clampedDt;
            const u = l.age / l.life;
            if (u >= 1) {
                l.active = false;
                l.light.visible = false;
                l.light.intensity = 0;
                continue;
            }
            l.light.intensity = l.peakIntensity * Math.pow(1 - u, 2.1);
        }

        // 7. Update Explosions (fireball core + shockwave ring)
        for (let i = 0; i < this.explosions.length; i++) {
            const e = this.explosions[i];
            if (!e.active) continue;
            e.age += clampedDt;
            const u = e.age / e.life;
            if (u >= 1) {
                e.active = false;
                e.fireMesh.visible = false;
                e.ringMesh.visible = false;
                continue;
            }

            const sf = e.radius / 7;
            // Fireball expands sharply then shrinks/fades
            const fireScale = sf * (0.6 + Math.pow(u, 0.45) * 4.0);
            e.fireMesh.scale.setScalar(fireScale);
            if (u < 0.25) {
                e.fireMat.color.setHex(0xfff5c0).lerp(_tmpColorOrange, u / 0.25);
                e.fireMat.opacity = 0.95;
            } else {
                const fu = (u - 0.25) / 0.75;
                e.fireMat.color.copy(_tmpColorOrange).lerp(_tmpColorRed, fu);
                e.fireMat.opacity = Math.max(0, 0.95 * Math.pow(1 - fu, 1.8));
            }

            // Ground shockwave ring races outward fast
            const ru = Math.min(1, u * 1.45);
            e.ringMesh.scale.setScalar(sf * (0.5 + ru * 9.5));
            e.ringMat.opacity = Math.max(0, 0.85 * Math.pow(1 - ru, 1.6));
        }

        // 8. Update Airstrikes
        for (let i = this.airstrikes.length - 1; i >= 0; i--) {
            const a = this.airstrikes[i];
            a.age += clampedDt;
            if (a.age >= a.duration) {
                this.root.remove(a.mesh);
                this.airstrikes.splice(i, 1);
                continue;
            }

            a.mesh.position.copy(a.startPos).addScaledVector(a.dir, a.age * a.speed);
            // Subtle afterburner pulse
            if (a.mesh.userData.burnerMat) {
                a.mesh.userData.burnerMat.opacity = 0.75 + Math.sin(this.elapsed * 45) * 0.2;
            }

            // Contrails from wingtips + engine exhaust
            a.trailTimer -= clampedDt;
            if (a.trailTimer <= 0) {
                a.trailTimer = 0.025;
                a.mesh.updateMatrixWorld(true);
                const leftWorld = _tmpVecA.copy(a.mesh.userData.leftWing).applyMatrix4(a.mesh.matrixWorld);
                this._spawnParticle({
                    pos: leftWorld,
                    vel: _tmpVecC.set(0, 0.2, 0),
                    drag: 1.5,
                    startScale: 0.45,
                    endScale: 2.2,
                    startOpacity: 0.36,
                    life: 1.35,
                    startColor: 0xf4f0e8,
                    endColor: 0xded9cf,
                    map: this.smokeTex,
                });
                const rightWorld = _tmpVecA.copy(a.mesh.userData.rightWing).applyMatrix4(a.mesh.matrixWorld);
                this._spawnParticle({
                    pos: rightWorld,
                    vel: _tmpVecC.set(0, 0.2, 0),
                    drag: 1.5,
                    startScale: 0.45,
                    endScale: 2.2,
                    startOpacity: 0.36,
                    life: 1.35,
                    startColor: 0xf4f0e8,
                    endColor: 0xded9cf,
                    map: this.smokeTex,
                });
            }

            // Check bomb releases
            for (let b = 0; b < a.bombDrops.length; b++) {
                const bd = a.bombDrops[b];
                if (!bd.released && a.age >= bd.releaseTime) {
                    bd.released = true;
                    const dropOrigin = a.mesh.position.clone();
                    dropOrigin.y -= 0.7;
                    this._spawnFallingBomb(dropOrigin, bd.targetGroundPos, a.onStrikeImpact);
                }
            }
        }

        // 9. Update Falling Airstrike Bombs
        for (let i = this.bombs.length - 1; i >= 0; i--) {
            const b = this.bombs[i];
            b.age += clampedDt;
            const u = Math.min(1, b.age / b.flightTime);
            // Smooth ballistic drop easing toward target ground point
            b.mesh.position.lerpVectors(b.startPos, b.targetGroundPos, u);
            b.mesh.position.y = b.startPos.y + (b.targetGroundPos.y - b.startPos.y) * (u * u);

            if (u >= 1) {
                this.root.remove(b.mesh);
                this.bombs.splice(i, 1);
                this.spawnExplosion(b.targetGroundPos, 10.5);
                if (typeof b.onStrikeImpact === 'function') {
                    b.onStrikeImpact(b.targetGroundPos.clone(), 11);
                }
            }
        }

        // 10. Update Floating Dust Motes
        if (this.dustMotes) {
            const attr = this.dustMotes.geometry.attributes.position;
            const arr = attr.array;
            const seeds = this._dustSeeds;
            for (let i = 0; i < arr.length; i += 3) {
                const phase = seeds[i];
                const spdX = seeds[i + 1];
                const spdY = seeds[i + 2];
                arr[i] += Math.sin(this.elapsed * 0.4 + phase) * spdX * clampedDt;
                arr[i + 1] += Math.cos(this.elapsed * 0.35 + phase * 1.3) * spdY * 0.5 * clampedDt;
                arr[i + 2] += Math.cos(this.elapsed * 0.3 + phase * 0.7) * spdX * clampedDt;
                if (arr[i] > 34) arr[i] = -34;
                if (arr[i] < -34) arr[i] = 34;
                if (arr[i + 1] > 14) arr[i + 1] = 1.0;
                if (arr[i + 1] < 0.7) arr[i + 1] = 13.0;
            }
            attr.needsUpdate = true;
        }
    }

    spawnFootstepDust(posVec3, surface = 'concrete', running = false) {
        if (!posVec3 || surface === 'metal') return;
        const count = running ? 2 : 1;
        const colorHex =
            surface === 'dirt' ? 0xc8a477 : surface === 'wood' ? 0xa89272 : 0xb5a894;
        for (let i = 0; i < count; i++) {
            const p = new THREE.Vector3(
                posVec3.x + (Math.random() - 0.5) * 0.14,
                posVec3.y + 0.05 + Math.random() * 0.03,
                posVec3.z + (Math.random() - 0.5) * 0.14
            );
            const v = new THREE.Vector3(
                (Math.random() - 0.5) * (running ? 0.85 : 0.4),
                (running ? 0.42 : 0.22) + Math.random() * 0.25,
                (Math.random() - 0.5) * (running ? 0.85 : 0.4)
            );
            this._spawnParticle({
                pos: p,
                vel: v,
                additive: false,
                gravity: -0.2,
                drag: 2.8,
                startScale: 0.14,
                endScale: running ? 0.48 : 0.36,
                startOpacity: running ? 0.26 : 0.16,
                life: 0.36 + Math.random() * 0.1,
                startColor: colorHex,
                endColor: colorHex,
            });
        }
    }

    clear() {
        for (const t of this.tracers) {
            t.active = false;
            t.mesh.visible = false;
        }
        for (const p of this.particles) {
            p.active = false;
            p.sprite.visible = false;
        }
        for (const d of this.debris) {
            d.active = false;
            d.mesh.visible = false;
        }
        for (const dec of this.decals) {
            dec.active = false;
            dec.mesh.visible = false;
        }
        for (const s of this.shells) {
            s.active = false;
            s.mesh.visible = false;
        }
        for (const l of this.lights) {
            l.active = false;
            l.light.visible = false;
            l.light.intensity = 0;
        }
        for (const e of this.explosions) {
            e.active = false;
            e.fireMesh.visible = false;
            e.ringMesh.visible = false;
        }
        for (const a of this.airstrikes) {
            this.root.remove(a.mesh);
        }
        this.airstrikes.length = 0;
        for (const b of this.bombs) {
            this.root.remove(b.mesh);
        }
        this.bombs.length = 0;
    }
}
