import * as THREE from 'three';

const DROP_DEFS = {
  ammo: { id: 'ammo', label: 'AMMO + FRAG', color: 0x38bdf8, hex: '#38bdf8' },
  medkit: { id: 'medkit', label: 'MEDKIT +45 HP', color: 0x34d399, hex: '#34d399' },
  double_pts: { id: 'double_pts', label: '2× SCORE (15s)', color: 0xf5a623, hex: '#f5a623' },
  insta_kill: { id: 'insta_kill', label: 'OVERCHARGE (10s)', color: 0xef4444, hex: '#ef4444' },
};

const MAX_ACTIVE_DROPS = 8;
const DROP_LIFETIME_SEC = 18;
const PICKUP_RADIUS = 2.3;

export class FieldDropManager {
  constructor(scene) {
    this.scene = scene;
    this.drops = [];
    this.geoBox = new THREE.BoxGeometry(0.42, 0.3, 0.42);
    this.geoStripe = new THREE.BoxGeometry(0.44, 0.08, 0.44);
    this.geoRing = new THREE.RingGeometry(0.36, 0.5, 20);
    this.geoRing.rotateX(-Math.PI / 2);
    this.stripeMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  }

  maybeSpawn(worldPos, isBoss = false, chanceBonus = 0, weights = null) {
    if (!worldPos) return null;
    if (!isBoss && Math.random() > 0.22 + chanceBonus) return null;

    // Boss drops always grant high-value buff; regulars roll weighted table (optionally customized per Tape)
    let type = 'ammo';
    const r = Math.random();
    if (isBoss) {
      type = r < 0.5 ? 'insta_kill' : 'double_pts';
    } else if (weights && typeof weights === 'object') {
      const wAmmo = Math.max(0, Number(weights.ammo) || 0);
      const wMed = Math.max(0, Number(weights.medkit) || 0);
      const wDbl = Math.max(0, Number(weights.double_pts) || 0);
      const wInsta = Math.max(0, Number(weights.insta_kill) || 0);
      const total = wAmmo + wMed + wDbl + wInsta;
      if (total > 0) {
        const pick = r * total;
        if (pick < wAmmo) type = 'ammo';
        else if (pick < wAmmo + wMed) type = 'medkit';
        else if (pick < wAmmo + wMed + wDbl) type = 'double_pts';
        else type = 'insta_kill';
      } else if (r < 0.36) {
        type = 'ammo';
      } else if (r < 0.68) {
        type = 'medkit';
      } else if (r < 0.87) {
        type = 'double_pts';
      } else {
        type = 'insta_kill';
      }
    } else if (r < 0.36) {
      type = 'ammo';
    } else if (r < 0.68) {
      type = 'medkit';
    } else if (r < 0.87) {
      type = 'double_pts';
    } else {
      type = 'insta_kill';
    }
    return this.spawn(worldPos, type);
  }

  maybeSpawnDrop(worldPos, { isBoss = false, chanceBonus = 0, weights = null } = {}) {
    return this.maybeSpawn(worldPos, isBoss, chanceBonus, weights);
  }

  spawn(worldPos, type = 'ammo') {
    const def = DROP_DEFS[type] || DROP_DEFS.ammo;
    while (this.drops.length >= MAX_ACTIVE_DROPS) {
      this._removeAt(0);
    }

    const group = new THREE.Group();
    const baseY = Math.max(0.05, worldPos.y || 0);
    group.position.set(worldPos.x, baseY, worldPos.z);

    const crateMat = new THREE.MeshStandardMaterial({
      color: def.color,
      emissive: def.color,
      emissiveIntensity: 0.7,
      roughness: 0.35,
      metalness: 0.25,
    });
    const crate = new THREE.Mesh(this.geoBox, crateMat);
    crate.position.y = 0.52;
    group.add(crate);

    const stripe = new THREE.Mesh(this.geoStripe, this.stripeMat);
    stripe.position.y = 0.52;
    group.add(stripe);

    const ringMat = new THREE.MeshBasicMaterial({
      color: def.color,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
    const ring = new THREE.Mesh(this.geoRing, ringMat);
    ring.position.y = 0.04;
    group.add(ring);

    this.scene.add(group);
    const entry = {
      type: def.id,
      def,
      group,
      crate,
      stripe,
      ring,
      crateMat,
      ringMat,
      x: worldPos.x,
      y: baseY,
      z: worldPos.z,
      age: 0,
      phase: Math.random() * Math.PI * 2,
    };
    this.drops.push(entry);
    return entry;
  }

  update(dt, playerPos, onPickup) {
    if (!playerPos || this.drops.length === 0) return;

    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.age += dt;
      if (d.age >= DROP_LIFETIME_SEC) {
        this._removeAt(i);
        continue;
      }

      const bob = Math.sin(d.age * 3.4 + d.phase) * 0.1;
      d.crate.position.y = 0.52 + bob;
      d.stripe.position.y = 0.52 + bob;
      d.crate.rotation.y += dt * 1.9;
      d.stripe.rotation.y = d.crate.rotation.y;

      const pulse = 0.92 + Math.sin(d.age * 4.5 + d.phase) * 0.14;
      d.ring.scale.set(pulse, pulse, 1);

      // Blink cleanly in the final 4 seconds before expiring
      const expiring = d.age > DROP_LIFETIME_SEC - 4;
      d.group.visible = !expiring || Math.floor(d.age * 8) % 2 === 0;

      const distXZ = Math.hypot(playerPos.x - d.x, playerPos.z - d.z);
      const distY = Math.abs((playerPos.y || 0) - d.y);
      if (distXZ <= PICKUP_RADIUS && distY <= 2.2) {
        const pickedDef = d.def;
        this._removeAt(i);
        if (typeof onPickup === 'function') onPickup(pickedDef);
      }
    }
  }

  _removeAt(idx) {
    const d = this.drops[idx];
    if (!d) return;
    if (d.group.parent) d.group.parent.remove(d.group);
    d.crateMat.dispose();
    d.ringMat.dispose();
    this.drops.splice(idx, 1);
  }

  clear() {
    for (let i = this.drops.length - 1; i >= 0; i--) {
      this._removeAt(i);
    }
  }
}
