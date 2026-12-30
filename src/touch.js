import * as THREE from 'three';

const _raycaster = new THREE.Raycaster();
const _centerNDC = new THREE.Vector2(0, 0);

/**
 * Mobile / Touch Twin-Stick & Auto-Fire Controller
 * - Uses Pointer Events so it works cleanly on touchscreens AND desktop testing ('on' mode).
 * - Never interferes with desktop mouse when hidden ('pointer-events: none' on root).
 */
export class TouchController {
  constructor(callbacks = {}) {
    this.callbacks = callbacks;
    this.root = document.getElementById('touch-controls');
    this.stickZone = document.getElementById('touch-move-zone');
    this.stickBase = document.getElementById('touch-stick-base');
    this.stickKnob = document.getElementById('touch-stick-knob');
    this.lookZone = document.getElementById('touch-look-zone');

    this.btnFire = document.getElementById('touch-btn-fire');
    this.btnAds = document.getElementById('touch-btn-ads');
    this.btnReload = document.getElementById('touch-btn-reload');
    this.btnJump = document.getElementById('touch-btn-jump');
    this.btnSlide = document.getElementById('touch-btn-slide');
    this.btnSwap = document.getElementById('touch-btn-swap');
    this.btnFrag = document.getElementById('touch-btn-frag');
    this.btnAuto = document.getElementById('touch-btn-auto');
    this.btnPause = document.getElementById('touch-btn-pause');

    this.mode = 'auto'; // 'auto' | 'on' | 'off'
    this.active = false;
    this.autoFire = true;
    this.manualFiring = false;
    this._autoFiringNow = false;
    this._autoFireTimer = 0;

    this._movePointerId = null;
    this._moveOriginX = 0;
    this._moveOriginY = 0;
    this._lookPointerId = null;
    this._lastLookX = 0;
    this._lastLookY = 0;
    this._stickMaxRadius = 48;

    this._bindEvents();
    this.setMode('auto');
  }

  _detectTouchDevice() {
    if (typeof window === 'undefined') return false;
    // Prefer CrazyGames SDK v3 device type so touchscreen laptops stay on desktop controls
    const cgDevice =
      window.CrazyGames?.SDK?.game?.systemInfo?.device?.type ||
      window.CrazyGames?.SDK?.systemInfo?.device?.type;
    if (typeof cgDevice === 'string') {
      const dt = cgDevice.toLowerCase();
      if (dt === 'desktop') return false;
      if (dt === 'mobile' || dt === 'tablet') return true;
    }
    // Fallback: avoid raw navigator.maxTouchPoints alone (false-positives on touchscreen laptops)
    const touchOnly = window.matchMedia?.('(pointer: coarse) and (hover: none)')?.matches;
    const mobileUA = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator?.userAgent || '');
    return Boolean(touchOnly || mobileUA);
  }

  setMode(mode = 'auto') {
    this.mode = ['auto', 'on', 'off'].includes(mode) ? mode : 'auto';
    if (this.mode === 'on') this.active = true;
    else if (this.mode === 'off') this.active = false;
    else this.active = this._detectTouchDevice();

    if (!this.active) {
      this.resetInputs();
      this.setVisible(false);
    }
    this._syncAutoBtn();
    return this.active;
  }

  setVisible(visible) {
    if (!this.root) return;
    const shouldShow = Boolean(visible && this.active);
    this.root.classList.toggle('hidden', !shouldShow);
    if (!shouldShow) {
      this.resetInputs();
    }
  }

  setAdsActive(isAds) {
    this.btnAds?.classList.toggle('active', Boolean(isAds));
  }

  _syncAutoBtn() {
    if (!this.btnAuto) return;
    this.btnAuto.classList.toggle('active', this.autoFire);
    this.btnAuto.textContent = this.autoFire ? 'AUTO: ON' : 'AUTO: OFF';
  }

  resetInputs() {
    this._movePointerId = null;
    this._lookPointerId = null;
    this.manualFiring = false;
    this._autoFiringNow = false;
    this.btnFire?.classList.remove('active');
    if (this.stickKnob) {
      this.stickKnob.style.transform = 'translate(-50%, -50%)';
    }
    if (this.stickBase) {
      this.stickBase.classList.remove('engaged');
    }
    this.callbacks.onMove?.(0, 0, false);
    this.callbacks.onFire?.(false);
  }

  _bindEvents() {
    if (!this.root) return;

    // --- Left Virtual Thumbstick ---
    this.stickZone?.addEventListener('pointerdown', (e) => {
      if (!this.active || this._movePointerId !== null) return;
      e.preventDefault();
      e.stopPropagation();
      this._movePointerId = e.pointerId;
      this.stickZone.setPointerCapture?.(e.pointerId);
      const rect = this.stickBase.getBoundingClientRect();
      this._moveOriginX = rect.left + rect.width * 0.5;
      this._moveOriginY = rect.top + rect.height * 0.5;
      this.stickBase.classList.add('engaged');
      this._updateStick(e.clientX, e.clientY);
    });

    this.stickZone?.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this._movePointerId) return;
      e.preventDefault();
      this._updateStick(e.clientX, e.clientY);
    });

    const releaseStick = (e) => {
      if (e.pointerId !== this._movePointerId) return;
      this._movePointerId = null;
      if (this.stickKnob) this.stickKnob.style.transform = 'translate(-50%, -50%)';
      this.stickBase?.classList.remove('engaged');
      this.callbacks.onMove?.(0, 0, false);
    };
    this.stickZone?.addEventListener('pointerup', releaseStick);
    this.stickZone?.addEventListener('pointercancel', releaseStick);

    // --- Right Look Pad ---
    this.lookZone?.addEventListener('pointerdown', (e) => {
      if (!this.active || this._lookPointerId !== null) return;
      e.preventDefault();
      e.stopPropagation();
      this._lookPointerId = e.pointerId;
      this._lastLookX = e.clientX;
      this._lastLookY = e.clientY;
      this.lookZone.setPointerCapture?.(e.pointerId);
    });

    this.lookZone?.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this._lookPointerId) return;
      e.preventDefault();
      const dx = e.clientX - this._lastLookX;
      const dy = e.clientY - this._lastLookY;
      this._lastLookX = e.clientX;
      this._lastLookY = e.clientY;
      this.callbacks.onLook?.(dx * 1.45, dy * 1.45);
    });

    const releaseLook = (e) => {
      if (e.pointerId !== this._lookPointerId) return;
      this._lookPointerId = null;
    };
    this.lookZone?.addEventListener('pointerup', releaseLook);
    this.lookZone?.addEventListener('pointercancel', releaseLook);

    // --- Action Buttons ---
    this.btnFire?.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.manualFiring = true;
      this.btnFire.classList.add('active');
      this.btnFire.setPointerCapture?.(e.pointerId);
      this.callbacks.onFire?.(true);
    });
    const releaseFire = (e) => {
      e?.preventDefault?.();
      this.manualFiring = false;
      this.btnFire?.classList.remove('active');
      if (!this._autoFiringNow) {
        this.callbacks.onFire?.(false);
      }
    };
    this.btnFire?.addEventListener('pointerup', releaseFire);
    this.btnFire?.addEventListener('pointercancel', releaseFire);

    const bindTap = (el, fn) => {
      el?.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        fn?.();
      });
    };

    bindTap(this.btnAds, () => this.callbacks.onAdsToggle?.());
    bindTap(this.btnReload, () => this.callbacks.onReload?.());
    bindTap(this.btnJump, () => this.callbacks.onJump?.());
    bindTap(this.btnSlide, () => this.callbacks.onSlide?.());
    bindTap(this.btnSwap, () => this.callbacks.onSwap?.());
    bindTap(this.btnFrag, () => this.callbacks.onFrag?.());
    bindTap(this.btnPause, () => this.callbacks.onPause?.());
    bindTap(this.btnAuto, () => {
      this.autoFire = !this.autoFire;
      this._syncAutoBtn();
      if (!this.autoFire && this._autoFiringNow) {
        this._autoFiringNow = false;
        if (!this.manualFiring) this.callbacks.onFire?.(false);
      }
    });
  }

  _updateStick(clientX, clientY) {
    let dx = clientX - this._moveOriginX;
    let dy = clientY - this._moveOriginY;
    const dist = Math.hypot(dx, dy);
    const maxR = this._stickMaxRadius;
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    if (this.stickKnob) {
      this.stickKnob.style.transform = `translate(calc(-50% + ${dx.toFixed(1)}px), calc(-50% + ${dy.toFixed(1)}px))`;
    }
    const right = dx / maxR;
    const fwd = -dy / maxR;
    const sprint = fwd > 0.82 && Math.hypot(dx, dy) / maxR > 0.82;
    this.callbacks.onMove?.(fwd, right, sprint);
  }

  /**
   * Periodic center-screen raycast for mobile auto-fire (~60ms cadence).
   */
  updateAutoFire(dt, camera, enemyHitMeshes, worldMeshes, maxRange = 130) {
    if (!this.active || !this.autoFire) {
      if (this._autoFiringNow) {
        this._autoFiringNow = false;
        if (!this.manualFiring) this.callbacks.onFire?.(false);
      }
      return;
    }

    this._autoFireTimer -= dt;
    if (this._autoFireTimer > 0) return;
    this._autoFireTimer = 0.06;

    if (!enemyHitMeshes || enemyHitMeshes.length === 0) {
      if (this._autoFiringNow) {
        this._autoFiringNow = false;
        if (!this.manualFiring) this.callbacks.onFire?.(false);
      }
      return;
    }

    _raycaster.setFromCamera(_centerNDC, camera);
    _raycaster.near = 0.2;
    _raycaster.far = maxRange;

    const eHits = _raycaster.intersectObjects(enemyHitMeshes, false);
    let targetVisible = false;
    if (eHits.length > 0 && eHits[0].object.userData?.enemyId !== undefined) {
      const eDist = eHits[0].distance;
      if (worldMeshes && worldMeshes.length > 0) {
        const wHits = _raycaster.intersectObjects(worldMeshes, false);
        targetVisible = wHits.length === 0 || wHits[0].distance > eDist - 0.1;
      } else {
        targetVisible = true;
      }
    }

    if (targetVisible !== this._autoFiringNow) {
      this._autoFiringNow = targetVisible;
      if (targetVisible) {
        this.callbacks.onFire?.(true);
      } else if (!this.manualFiring) {
        this.callbacks.onFire?.(false);
      }
    }
  }
}
