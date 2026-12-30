export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.sfxGain = null;
    this.compressor = null;
    this.reverbNode = null;
    this.reverbSend = null;
    this.masterVolume = 0.8;
    this.paused = false;
    this.noiseBuffers = {};
    this.ambientStarted = false;
    this.ambientGain = null;
    this.ambientFilter = null;
    this.ambientTime = 0;
    this.heartbeatTimer = 0.25;
    this._activeTransients = new Set();
    this._lastVoiceBlipAt = -999;
    this.initialized = false;
    // Defer AudioContext creation until first user gesture (avoids autoplay warnings)
  }

  _ensureContext() {
    if (this.initialized) return true;
    const AudioCtx =
      typeof window !== 'undefined' ? window.AudioContext || window.webkitAudioContext : null;
    if (!AudioCtx) return false;

    try {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.masterVolume;

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 1.0;

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -12;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 8;
      this.compressor.attack.value = 0.003;
      this.compressor.release.value = 0.14;

      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.compressor);
      this.compressor.connect(this.ctx.destination);

      this._createBuffers();
      this._createReverb();
      this.initialized = true;
      return true;
    } catch {
      return false;
    }
  }

  _createBuffers() {
    const sr = this.ctx.sampleRate;

    // White noise (2s)
    const white = this.ctx.createBuffer(1, sr * 2, sr);
    const wd = white.getChannelData(0);
    for (let i = 0; i < wd.length; i++) {
      wd[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffers.white = white;

    // Pink-ish noise (2.5s) — fuller body for gunshots, explosions, wind
    const pink = this.ctx.createBuffer(1, Math.floor(sr * 2.5), sr);
    const pd = pink.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < pd.length; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856;
      b4 = 0.55 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.016898;
      pd[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
      b6 = w * 0.115926;
    }
    this.noiseBuffers.pink = pink;

    // Brown noise (2s) — deep rumble for wind & booms
    const brown = this.ctx.createBuffer(1, sr * 2, sr);
    const bd = brown.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bd.length; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.025 * w) / 1.025;
      bd[i] = last * 3.1;
    }
    this.noiseBuffers.brown = brown;

    // Debris crackle burst (1.4s)
    const crackle = this.ctx.createBuffer(1, Math.floor(sr * 1.4), sr);
    const cd = crackle.getChannelData(0);
    for (let i = 0; i < cd.length; i++) {
      const p = i / cd.length;
      const hit = Math.random() > 0.975 - (1 - p) * 0.03 ? (Math.random() * 2 - 1) : 0;
      cd[i] = hit * Math.pow(1 - p, 1.35);
    }
    this.noiseBuffers.crackle = crackle;
  }

  _createReverb() {
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * 1.35);
    const ir = this.ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        // Outdoor urban compound: crisp early slapback + decaying hazy tail
        let env = Math.exp(-t * 3.8);
        if (i === Math.floor(sr * 0.065) || i === Math.floor(sr * 0.135)) env += 0.55;
        d[i] = (Math.random() * 2 - 1) * env * 0.48;
      }
    }
    this.reverbNode = this.ctx.createConvolver();
    this.reverbNode.buffer = ir;
    this.reverbSend = this.ctx.createGain();
    this.reverbSend.gain.value = 0.24;
    this.reverbSend.connect(this.reverbNode);
    this.reverbNode.connect(this.sfxGain);
  }

  _isReady() {
    if (!this.initialized && !this._ensureContext()) return false;
    return this.ctx && this.ctx.state === 'running' && !this.paused;
  }

  resume() {
    if (!this._ensureContext()) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this._startAmbient();
  }

  setPaused(paused) {
    this.paused = !!paused;
    if (!this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.sfxGain) {
      this.sfxGain.gain.cancelScheduledValues(now);
      this.sfxGain.gain.setTargetAtTime(this.paused ? 0.0 : 1.0, now, 0.03);
    }
    if (this.ambientGain) {
      this.ambientGain.gain.cancelScheduledValues(now);
      this.ambientGain.gain.setTargetAtTime(this.paused ? 0.0 : 0.055, now, 0.06);
    }
  }

  setMuted(muted) {
    this.muted = !!muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.masterVolume, this.ctx.currentTime, 0.02);
    }
  }

  stopTransient() {
    for (const entry of this._activeTransients) {
      try {
        if (entry.nodes) {
          for (const n of entry.nodes) {
            try { n.stop(); } catch {}
            try { n.disconnect(); } catch {}
          }
        }
        if (entry.gains) {
          for (const g of entry.gains) {
            try { g.disconnect(); } catch {}
          }
        }
      } catch {}
    }
    this._activeTransients.clear();
  }

  setMasterVolume(vol) {
    this.masterVolume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.masterVolume, this.ctx.currentTime, 0.02);
    }
  }

  _createOutputChain(pan = 0, gainVal = 1, reverbAmt = 0) {
    const g = this.ctx.createGain();
    g.gain.value = gainVal;

    let tail = g;
    if (typeof this.ctx.createStereoPanner === 'function') {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      g.connect(panner);
      tail = panner;
    }

    tail.connect(this.sfxGain);
    if (reverbAmt > 0 && this.reverbSend) {
      const rv = this.ctx.createGain();
      rv.gain.value = reverbAmt;
      tail.connect(rv);
      rv.connect(this.reverbSend);
    }
    return g;
  }

  _playNoiseBurst({
    buffer = 'white',
    dest,
    startTime,
    duration,
    filterType = 'bandpass',
    freqStart = 1200,
    freqEnd = null,
    q = 1.0,
    gain = 0.5,
    attack = 0.002,
    offset = -1,
  }) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffers[buffer] || this.noiseBuffers.white;
    const maxOffset = Math.max(0, src.buffer.duration - duration - 0.05);
    const startOffset = offset >= 0 ? Math.min(offset, maxOffset) : Math.random() * maxOffset;

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(Math.max(40, freqStart), startTime);
    if (freqEnd !== null) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), startTime + duration);
    }

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(gain, startTime + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(env);
    env.connect(dest);

    src.start(startTime, startOffset, duration + 0.02);
    src.stop(startTime + duration + 0.03);
  }

  _playTone({
    type = 'sine',
    dest,
    startTime,
    duration,
    freqStart,
    freqEnd = null,
    gain = 0.4,
    attack = 0.002,
  }) {
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freqStart), startTime);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), startTime + duration);
    }
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(gain, startTime + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    osc.connect(env);
    env.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  playGunshot(weaponId = 'm4a1', distance = 0, pan = 0) {
    if (!this._isReady()) return;
    const now = this.ctx.currentTime;
    const isLocal = distance <= 0.1;

    // Realistic distance rolloff & atmospheric air absorption
    const atten = isLocal ? 1.0 : Math.max(0.05, 1 / (1 + distance * 0.068 + distance * distance * 0.0014));
    const lpCutoff = isLocal ? 18000 : Math.max(650, 9200 / (1 + distance * 0.085));
    const jitter = 0.94 + Math.random() * 0.12;

    const out = this._createOutputChain(
      isLocal ? 0 : pan,
      atten,
      isLocal ? (weaponId === 'm24' ? 0.55 : 0.28) : 0.42,
    );

    let airFilter = out;
    if (!isLocal) {
      airFilter = this.ctx.createBiquadFilter();
      airFilter.type = 'lowpass';
      airFilter.frequency.value = lpCutoff;
      airFilter.connect(out);
    }

    if (weaponId === 'm24') {
      // Thunderous bolt-action sniper: vicious crack, huge chest punch, canyon tail
      this._playNoiseBurst({
        buffer: 'white',
        dest: airFilter,
        startTime: now,
        duration: 0.055,
        filterType: 'highpass',
        freqStart: 1500 * jitter,
        freqEnd: 700,
        gain: 0.92,
      });
      this._playNoiseBurst({
        buffer: 'pink',
        dest: airFilter,
        startTime: now,
        duration: 0.34,
        filterType: 'bandpass',
        freqStart: 620 * jitter,
        freqEnd: 160,
        q: 0.7,
        gain: 1.0,
      });
      this._playNoiseBurst({
        buffer: 'brown',
        dest: airFilter,
        startTime: now,
        duration: 0.52,
        filterType: 'lowpass',
        freqStart: 280,
        freqEnd: 65,
        gain: 0.95,
      });
      this._playTone({
        type: 'sine',
        dest: airFilter,
        startTime: now,
        duration: 0.22,
        freqStart: 138 * jitter,
        freqEnd: 34,
        gain: 0.92,
      });
      if (isLocal) {
        // Delayed slapback canyon echo + bolt metallic ring
        this._playNoiseBurst({
          buffer: 'pink',
          dest: out,
          startTime: now + 0.17,
          duration: 0.65,
          filterType: 'bandpass',
          freqStart: 780,
          freqEnd: 240,
          q: 1.1,
          gain: 0.28,
          attack: 0.025,
        });
        this._playTone({
          type: 'triangle',
          dest: out,
          startTime: now + 0.015,
          duration: 0.05,
          freqStart: 2100 * jitter,
          freqEnd: 920,
          gain: 0.12,
        });
      }
    } else if (weaponId === 'mp7') {
      // Rapid, snappy high-velocity SMG pop
      this._playNoiseBurst({
        buffer: 'white',
        dest: airFilter,
        startTime: now,
        duration: 0.032,
        filterType: 'highpass',
        freqStart: 2100 * jitter,
        freqEnd: 1000,
        gain: 0.52,
      });
      this._playNoiseBurst({
        buffer: 'pink',
        dest: airFilter,
        startTime: now,
        duration: 0.095,
        filterType: 'bandpass',
        freqStart: 1380 * jitter,
        freqEnd: 460,
        q: 1.15,
        gain: 0.62,
      });
      this._playTone({
        type: 'triangle',
        dest: airFilter,
        startTime: now,
        duration: 0.065,
        freqStart: 190 * jitter,
        freqEnd: 58,
        gain: 0.44,
      });
      if (isLocal) {
        // Crisp high-speed bolt clack
        this._playNoiseBurst({
          buffer: 'white',
          dest: out,
          startTime: now + 0.028,
          duration: 0.018,
          filterType: 'bandpass',
          freqStart: 4200 * jitter,
          q: 3.0,
          gain: 0.2,
        });
      }
    } else if (weaponId === 'm4a1') {
      // Crisp 5.56 tactical rifle bark + tight low-end punch + carrier snap
      this._playNoiseBurst({
        buffer: 'white',
        dest: airFilter,
        startTime: now,
        duration: 0.042,
        filterType: 'highpass',
        freqStart: 1800 * jitter,
        freqEnd: 900,
        gain: 0.68,
      });
      this._playNoiseBurst({
        buffer: 'pink',
        dest: airFilter,
        startTime: now,
        duration: 0.16,
        filterType: 'bandpass',
        freqStart: 920 * jitter,
        freqEnd: 290,
        q: 0.85,
        gain: 0.82,
      });
      this._playTone({
        type: 'sine',
        dest: airFilter,
        startTime: now,
        duration: 0.11,
        freqStart: 168 * jitter,
        freqEnd: 44,
        gain: 0.68,
      });
      if (isLocal) {
        this._playNoiseBurst({
          buffer: 'white',
          dest: out,
          startTime: now + 0.036,
          duration: 0.022,
          filterType: 'bandpass',
          freqStart: 3600 * jitter,
          q: 3.2,
          gain: 0.22,
        });
      }
    } else {
      // Enemy rifle / archetype-scaled gunfire
      const isHeavy = weaponId === 'heavy';
      const isMarksman = weaponId === 'marksman';
      const dur = isMarksman ? 0.28 : isHeavy ? 0.19 : 0.14;
      const bodyFreq = isMarksman ? 660 : isHeavy ? 520 : weaponId === 'rusher' ? 1150 : 840;
      const vol = isMarksman ? 0.92 : isHeavy ? 0.85 : 0.64;

      this._playNoiseBurst({
        buffer: 'white',
        dest: airFilter,
        startTime: now,
        duration: 0.035,
        filterType: 'bandpass',
        freqStart: 2200 * jitter,
        q: 1.0,
        gain: vol * 0.72,
      });
      this._playNoiseBurst({
        buffer: 'pink',
        dest: airFilter,
        startTime: now,
        duration: dur,
        filterType: 'bandpass',
        freqStart: bodyFreq * jitter,
        freqEnd: bodyFreq * 0.3,
        q: 0.9,
        gain: vol * 0.9,
      });
      this._playTone({
        type: 'sine',
        dest: airFilter,
        startTime: now,
        duration: isMarksman ? 0.16 : 0.09,
        freqStart: (isHeavy ? 118 : isMarksman ? 132 : 155) * jitter,
        freqEnd: 42,
        gain: vol * 0.55,
      });
    }
  }

  playReload(stage = 'magout') {
    if (!this._isReady()) return;
    const now = this.ctx.currentTime;
    const out = this._createOutputChain(0, 0.72, 0.08);

    if (stage === 'magout') {
      // Latch release click + hollow mag slide
      this._playNoiseBurst({
        buffer: 'white',
        dest: out,
        startTime: now,
        duration: 0.025,
        filterType: 'bandpass',
        freqStart: 3100,
        q: 4.5,
        gain: 0.48,
      });
      this._playNoiseBurst({
        buffer: 'pink',
        dest: out,
        startTime: now + 0.04,
        duration: 0.12,
        filterType: 'bandpass',
        freqStart: 950,
        freqEnd: 480,
        q: 2.2,
        gain: 0.34,
      });
      this._playTone({
        type: 'triangle',
        dest: out,
        startTime: now + 0.04,
        duration: 0.06,
        freqStart: 540,
        freqEnd: 290,
        gain: 0.18,
      });
    } else if (stage === 'magin') {
      // Firm magwell slide + satisfying metallic seat + lock click
      this._playNoiseBurst({
        buffer: 'pink',
        dest: out,
        startTime: now,
        duration: 0.08,
        filterType: 'bandpass',
        freqStart: 620,
        freqEnd: 1180,
        q: 2.0,
        gain: 0.36,
      });
      this._playTone({
        type: 'sine',
        dest: out,
        startTime: now + 0.065,
        duration: 0.06,
        freqStart: 195,
        freqEnd: 78,
        gain: 0.56,
      });
      this._playNoiseBurst({
        buffer: 'white',
        dest: out,
        startTime: now + 0.065,
        duration: 0.032,
        filterType: 'bandpass',
        freqStart: 2400,
        q: 3.4,
        gain: 0.58,
      });
    } else if (stage === 'bolt') {
      // Crisp metallic charging handle rack back + spring snap forward
      this._playNoiseBurst({
        buffer: 'white',
        dest: out,
        startTime: now,
        duration: 0.065,
        filterType: 'bandpass',
        freqStart: 2800,
        freqEnd: 4200,
        q: 3.2,
        gain: 0.45,
      });
      this._playTone({
        type: 'sawtooth',
        dest: out,
        startTime: now,
        duration: 0.05,
        freqStart: 780,
        freqEnd: 1120,
        gain: 0.08,
      });
      // Release slam
      this._playNoiseBurst({
        buffer: 'white',
        dest: out,
        startTime: now + 0.11,
        duration: 0.045,
        filterType: 'bandpass',
        freqStart: 3600,
        freqEnd: 1900,
        q: 3.6,
        gain: 0.62,
      });
      this._playTone({
        type: 'triangle',
        dest: out,
        startTime: now + 0.11,
        duration: 0.045,
        freqStart: 420,
        freqEnd: 145,
        gain: 0.34,
      });
    }
  }

  playEmptyClick() {
    if (!this._isReady()) return;
    const now = this.ctx.currentTime;
    const out = this._createOutputChain(0, 0.65, 0.04);
    this._playNoiseBurst({
      buffer: 'white',
      dest: out,
      startTime: now,
      duration: 0.016,
      filterType: 'bandpass',
      freqStart: 3900,
      q: 6.0,
      gain: 0.55,
    });
    this._playTone({
      type: 'triangle',
      dest: out,
      startTime: now,
      duration: 0.018,
      freqStart: 1250,
      freqEnd: 520,
      gain: 0.2,
    });
  }

  playWeaponSwitch() {
    if (!this._isReady()) return;
    const now = this.ctx.currentTime;
    const out = this._createOutputChain(0, 0.45, 0.05);
    this._playNoiseBurst({
      buffer: 'pink',
      dest: out,
      startTime: now,
      duration: 0.11,
      filterType: 'bandpass',
      freqStart: 580,
      freqEnd: 920,
      q: 1.4,
      gain: 0.35,
      attack: 0.015,
    });
    this._playNoiseBurst({
      buffer: 'white',
      dest: out,
      startTime: now + 0.08,
      duration: 0.024,
      filterType: 'bandpass',
      freqStart: 2700,
      q: 4.0,
      gain: 0.32,
    });
  }

  playHitmarker(isKill = false, isHeadshot = false) {
    if (!this._isReady()) return;
    const now = this.ctx.currentTime;
    const out = this._createOutputChain(0, 0.9, 0.04);

    if (isHeadshot) {
      // Iconic bright metallic helmet *dink*!
      this._playTone({
        type: 'sine',
        dest: out,
        startTime: now,
        duration: 0.14,
        freqStart: 1960,
        freqEnd: 1780,
        gain: 0.42,
      });
      this._playTone({
        type: 'triangle',
        dest: out,
        startTime: now,
        duration: 0.09,
        freqStart: 3920,
        freqEnd: 3450,
        gain: 0.28,
      });
    }

    // Crisp Call of Duty short high-mid percussive *tick*
    this._playNoiseBurst({
      buffer: 'white',
      dest: out,
      startTime: now,
      duration: 0.022,
      filterType: 'bandpass',
      freqStart: isHeadshot ? 3200 : 2550,
      q: 3.2,
      gain: isKill ? 0.72 : 0.56,
    });
    this._playTone({
      type: 'triangle',
      dest: out,
      startTime: now,
      duration: 0.02,
      freqStart: isHeadshot ? 1400 : 980,
      freqEnd: 420,
      gain: 0.26,
    });

    if (isKill) {
      // Heavier crisp double-crunch kill confirmation
      this._playNoiseBurst({
        buffer: 'pink',
        dest: out,
        startTime: now + 0.032,
        duration: 0.055,
        filterType: 'bandpass',
        freqStart: 1180,
        freqEnd: 380,
        q: 1.5,
        gain: 0.54,
      });
      this._playTone({
        type: 'sine',
        dest: out,
        startTime: now + 0.012,
        duration: 0.075,
        freqStart: 165,
        freqEnd: 72,
        gain: 0.48,
      });
    }
  }

  playFootstep(surface = 'concrete', sprinting = false) {
    if (!this._isReady()) return;
    const now = this.ctx.currentTime;
    const jitter = 0.88 + Math.random() * 0.24;
    const vol = (sprinting ? 0.34 : 0.21) * (0.9 + Math.random() * 0.2);
    const out = this._createOutputChain((Math.random() - 0.5) * 0.24, vol, 0.06);

    switch (surface) {
      case 'metal':
        this._playNoiseBurst({
          buffer: 'white',
          dest: out,
          startTime: now,
          duration: 0.045,
          filterType: 'bandpass',
          freqStart: 1650 * jitter,
          q: 4.5,
          gain: 0.65,
        });
        this._playTone({
          type: 'triangle',
          dest: out,
          startTime: now,
          duration: 0.095,
          freqStart: 420 * jitter,
          freqEnd: 290 * jitter,
          gain: 0.34,
        });
        break;
      case 'dirt':
        this._playNoiseBurst({
          buffer: 'pink',
          dest: out,
          startTime: now,
          duration: 0.085,
          filterType: 'bandpass',
          freqStart: 640 * jitter,
          freqEnd: 340,
          q: 1.1,
          gain: 0.72,
          attack: 0.008,
        });
        this._playTone({
          type: 'sine',
          dest: out,
          startTime: now,
          duration: 0.04,
          freqStart: 98 * jitter,
          freqEnd: 52,
          gain: 0.28,
        });
        break;
      case 'wood':
        this._playNoiseBurst({
          buffer: 'pink',
          dest: out,
          startTime: now,
          duration: 0.055,
          filterType: 'bandpass',
          freqStart: 480 * jitter,
          q: 2.2,
          gain: 0.55,
        });
        this._playTone({
          type: 'sine',
          dest: out,
          startTime: now,
          duration: 0.065,
          freqStart: 185 * jitter,
          freqEnd: 92 * jitter,
          gain: 0.56,
        });
        break;
      case 'concrete':
      default:
        this._playNoiseBurst({
          buffer: 'white',
          dest: out,
          startTime: now,
          duration: 0.036,
          filterType: 'bandpass',
          freqStart: 1180 * jitter,
          q: 2.0,
          gain: 0.58,
        });
        this._playTone({
          type: 'sine',
          dest: out,
          startTime: now,
          duration: 0.042,
          freqStart: 128 * jitter,
          freqEnd: 58,
          gain: 0.4,
        });
        break;
    }
  }

  playBotFootstep(surface = 'concrete', sprinting = false, distance = 8, pan = 0, heavy = false) {
    if (!this._isReady()) return;
    if (!Number.isFinite(distance) || distance > 18) return;

    const now = this.ctx.currentTime;
    const jitter = 0.88 + Math.random() * 0.24;
    const atten = 1 / (1 + distance * 0.22 + distance * distance * 0.022);
    const baseVol = sprinting ? 0.26 : 0.16;
    const vol = Math.min(0.26, baseVol * atten * (heavy ? 1.18 : 1.0));
    if (vol < 0.015) return;

    const out = this._createOutputChain(Math.max(-1, Math.min(1, pan || 0)), vol, 0.04);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = Math.max(700, 6200 / (1 + distance * 0.14));
    lp.connect(out);

    const pitchMult = heavy ? 0.74 : 1.0;

    switch (surface) {
      case 'metal':
        this._playNoiseBurst({
          buffer: 'white',
          dest: lp,
          startTime: now,
          duration: 0.04,
          filterType: 'bandpass',
          freqStart: 1450 * jitter * pitchMult,
          q: 4.0,
          gain: 0.55,
        });
        this._playTone({
          type: 'triangle',
          dest: lp,
          startTime: now,
          duration: 0.075,
          freqStart: 380 * jitter * pitchMult,
          freqEnd: 240 * jitter * pitchMult,
          gain: 0.28,
        });
        break;
      case 'dirt':
        this._playNoiseBurst({
          buffer: 'pink',
          dest: lp,
          startTime: now,
          duration: 0.07,
          filterType: 'bandpass',
          freqStart: 580 * jitter * pitchMult,
          freqEnd: 310,
          q: 1.1,
          gain: 0.62,
          attack: 0.008,
        });
        this._playTone({
          type: 'sine',
          dest: lp,
          startTime: now,
          duration: 0.045,
          freqStart: 92 * jitter * pitchMult,
          freqEnd: 46,
          gain: heavy ? 0.42 : 0.24,
        });
        break;
      case 'wood':
        this._playNoiseBurst({
          buffer: 'pink',
          dest: lp,
          startTime: now,
          duration: 0.045,
          filterType: 'bandpass',
          freqStart: 440 * jitter * pitchMult,
          q: 2.0,
          gain: 0.48,
        });
        this._playTone({
          type: 'sine',
          dest: lp,
          startTime: now,
          duration: 0.055,
          freqStart: 165 * jitter * pitchMult,
          freqEnd: 82 * jitter * pitchMult,
          gain: heavy ? 0.52 : 0.36,
        });
        break;
      case 'concrete':
      default:
        this._playNoiseBurst({
          buffer: 'white',
          dest: lp,
          startTime: now,
          duration: 0.032,
          filterType: 'bandpass',
          freqStart: 1080 * jitter * pitchMult,
          q: 1.9,
          gain: 0.5,
        });
        this._playTone({
          type: 'sine',
          dest: lp,
          startTime: now,
          duration: 0.042,
          freqStart: 118 * jitter * pitchMult,
          freqEnd: 52,
          gain: heavy ? 0.48 : 0.32,
        });
        break;
    }
  }

  playJump() {
    if (!this._isReady()) return;
    const now = this.ctx.currentTime;
    const out = this._createOutputChain(0, 0.34, 0.04);
    this._playTone({
      type: 'sine',
      dest: out,
      startTime: now,
      duration: 0.09,
      freqStart: 95,
      freqEnd: 155,
      gain: 0.32,
      attack: 0.01,
    });
    this._playNoiseBurst({
      buffer: 'pink',
      dest: out,
      startTime: now,
      duration: 0.14,
      filterType: 'bandpass',
      freqStart: 460,
      freqEnd: 920,
      q: 1.2,
      gain: 0.36,
      attack: 0.018,
    });
  }

  playLand(intensity = 1) {
    if (!this._isReady()) return;
    const now = this.ctx.currentTime;
    const k = Math.max(0.3, Math.min(1.6, intensity));
    const out = this._createOutputChain(0, 0.42 * k, 0.08);
    this._playTone({
      type: 'sine',
      dest: out,
      startTime: now,
      duration: 0.11,
      freqStart: 112,
      freqEnd: 38,
      gain: 0.65,
    });
    this._playNoiseBurst({
      buffer: 'pink',
      dest: out,
      startTime: now,
      duration: 0.12,
      filterType: 'lowpass',
      freqStart: 880,
      freqEnd: 260,
      gain: 0.48,
    });
  }

  playSlide() {
    if (!this._isReady()) return;
    const now = this.ctx.currentTime;
    const out = this._createOutputChain(0, 0.48, 0.08);
    // Gritty gravel/tarmac friction scrape sweep
    this._playNoiseBurst({
      buffer: 'pink',
      dest: out,
      startTime: now,
      duration: 0.48,
      filterType: 'bandpass',
      freqStart: 1450,
      freqEnd: 480,
      q: 1.15,
      gain: 0.66,
      attack: 0.025,
    });
    this._playNoiseBurst({
      buffer: 'brown',
      dest: out,
      startTime: now,
      duration: 0.36,
      filterType: 'lowpass',
      freqStart: 320,
      freqEnd: 120,
      gain: 0.52,
      attack: 0.02,
    });
  }

  playDamage(intensity = 1) {
    if (!this._isReady()) return;
    const now = this.ctx.currentTime;
    const k = Math.max(0.35, Math.min(1.5, intensity));
    const out = this._createOutputChain(0, 0.72 * k, 0.06);

    // Visceral body thump
    this._playTone({
      type: 'sine',
      dest: out,
      startTime: now,
      duration: 0.16,
      freqStart: 125,
      freqEnd: 36,
      gain: 0.82,
    });
    // Crisp impact crunch
    this._playNoiseBurst({
      buffer: 'pink',
      dest: out,
      startTime: now,
      duration: 0.09,
      filterType: 'bandpass',
      freqStart: 780,
      freqEnd: 240,
      q: 1.0,
      gain: 0.62,
    });
    // Brief high-pitched ear-ring on stronger hits
    if (k >= 0.75) {
      this._playTone({
        type: 'sine',
        dest: out,
        startTime: now,
        duration: 0.42,
        freqStart: 2850,
        freqEnd: 2740,
        gain: 0.045 * Math.min(1.2, k),
        attack: 0.03,
      });
    }
  }

  playExplosion(distance = 0) {
    if (!this._isReady()) return;
    const now = this.ctx.currentTime;
    const atten = distance <= 0.1 ? 1.0 : Math.max(0.08, 1 / (1 + distance * 0.042 + distance * distance * 0.0005));
    const out = this._createOutputChain(0, atten, 0.62);

    // Massive sub-bass concussive wave
    this._playTone({
      type: 'sine',
      dest: out,
      startTime: now,
      duration: 0.72,
      freqStart: 118,
      freqEnd: 24,
      gain: 1.0,
    });
    // Initial blast crack
    this._playNoiseBurst({
      buffer: 'white',
      dest: out,
      startTime: now,
      duration: 0.12,
      filterType: 'lowpass',
      freqStart: 4200,
      freqEnd: 520,
      gain: 0.85,
    });
    // Roaring rumble tail
    this._playNoiseBurst({
      buffer: 'brown',
      dest: out,
      startTime: now,
      duration: 1.55,
      filterType: 'lowpass',
      freqStart: 480,
      freqEnd: 75,
      gain: 1.0,
      attack: 0.01,
    });
    // Crackling falling debris
    const deb = this.ctx.createBufferSource();
    deb.buffer = this.noiseBuffers.crackle;
    const debFilt = this.ctx.createBiquadFilter();
    debFilt.type = 'bandpass';
    debFilt.frequency.value = 1850;
    debFilt.Q.value = 0.8;
    const debGain = this.ctx.createGain();
    debGain.gain.value = 0.42;
    deb.connect(debFilt);
    debFilt.connect(debGain);
    debGain.connect(out);
    deb.start(now + 0.08);
    deb.stop(now + 1.45);
  }

  playGrenadeThrow() {
    if (!this._isReady()) return;
    const now = this.ctx.currentTime;
    const out = this._createOutputChain(0, 0.48, 0.04);
    // Pin metallic snap + arm whoosh
    this._playNoiseBurst({
      buffer: 'white',
      dest: out,
      startTime: now,
      duration: 0.025,
      filterType: 'bandpass',
      freqStart: 3800,
      q: 5.0,
      gain: 0.36,
    });
    this._playNoiseBurst({
      buffer: 'pink',
      dest: out,
      startTime: now + 0.04,
      duration: 0.18,
      filterType: 'bandpass',
      freqStart: 320,
      freqEnd: 1120,
      q: 1.4,
      gain: 0.52,
      attack: 0.05,
    });
  }

  playGrenadeBounce(distance = 0) {
    if (!this._isReady()) return;
    const now = this.ctx.currentTime;
    const atten = Math.max(0.08, 1 / (1 + distance * 0.12));
    const jitter = 0.9 + Math.random() * 0.2;
    const out = this._createOutputChain((Math.random() - 0.5) * 0.3, 0.44 * atten, 0.12);
    this._playTone({
      type: 'triangle',
      dest: out,
      startTime: now,
      duration: 0.075,
      freqStart: 2250 * jitter,
      freqEnd: 1480 * jitter,
      gain: 0.42,
    });
    this._playNoiseBurst({
      buffer: 'white',
      dest: out,
      startTime: now,
      duration: 0.022,
      filterType: 'bandpass',
      freqStart: 3200 * jitter,
      q: 4.0,
      gain: 0.35,
    });
  }

  playKillstreak(type = 'ready') {
    if (!this._isReady()) return;
    const now = this.ctx.currentTime;
    const out = this._createOutputChain(0, 0.65, 0.14);

    if (type === 'uav') {
      // Tactical sonar radar sweep ping + radio chirp
      this._playTone({ type: 'sine', dest: out, startTime: now, duration: 0.45, freqStart: 1320, freqEnd: 1290, gain: 0.36 });
      this._playTone({ type: 'sine', dest: out, startTime: now + 0.22, duration: 0.5, freqStart: 1760, freqEnd: 1730, gain: 0.22 });
      this._playNoiseBurst({ buffer: 'white', dest: out, startTime: now, duration: 0.035, filterType: 'bandpass', freqStart: 2800, q: 4, gain: 0.2 });
    } else if (type === 'overcharge') {
      // Adrenaline combat stim injector hiss + rising tactical pulse
      this._playNoiseBurst({ buffer: 'white', dest: out, startTime: now, duration: 0.22, filterType: 'highpass', freqStart: 2600, gain: 0.28, attack: 0.01 });
      this._playTone({ type: 'sawtooth', dest: out, startTime: now + 0.04, duration: 0.38, freqStart: 220, freqEnd: 660, gain: 0.14, attack: 0.03 });
      this._playTone({ type: 'sine', dest: out, startTime: now + 0.2, duration: 0.45, freqStart: 523.25, freqEnd: 783.99, gain: 0.32, attack: 0.02 });
    } else if (type === 'airstrike') {
      // Military radio double-squelch + authoritative target-locked tone
      this._playNoiseBurst({ buffer: 'white', dest: out, startTime: now, duration: 0.04, filterType: 'bandpass', freqStart: 2100, q: 3.5, gain: 0.38 });
      this._playTone({ type: 'square', dest: out, startTime: now + 0.06, duration: 0.12, freqStart: 880, gain: 0.14 });
      this._playTone({ type: 'square', dest: out, startTime: now + 0.2, duration: 0.18, freqStart: 1174.66, gain: 0.16 });
      this._playNoiseBurst({ buffer: 'white', dest: out, startTime: now + 0.4, duration: 0.045, filterType: 'bandpass', freqStart: 1900, q: 3.0, gain: 0.3 });
    } else {
      // 'ready': classic crisp two-tone scorestreak ready chime
      this._playTone({ type: 'triangle', dest: out, startTime: now, duration: 0.16, freqStart: 660, gain: 0.32 });
      this._playTone({ type: 'triangle', dest: out, startTime: now + 0.11, duration: 0.28, freqStart: 990, gain: 0.38 });
    }
  }

  playWaveStart() {
    if (!this._isReady()) return;
    const now = this.ctx.currentTime;
    const out = this._createOutputChain(0, 0.62, 0.28);
    // Low tactical brass/percussion hit + radio click
    this._playTone({ type: 'sine', dest: out, startTime: now, duration: 0.65, freqStart: 98, freqEnd: 62, gain: 0.62, attack: 0.015 });
    this._playTone({ type: 'sawtooth', dest: out, startTime: now + 0.02, duration: 0.55, freqStart: 146.83, freqEnd: 110, gain: 0.09, attack: 0.04 });
    this._playNoiseBurst({ buffer: 'white', dest: out, startTime: now + 0.02, duration: 0.04, filterType: 'bandpass', freqStart: 2200, q: 3.5, gain: 0.26 });
    this._playTone({ type: 'triangle', dest: out, startTime: now + 0.18, duration: 0.24, freqStart: 440, gain: 0.16 });
    this._playTone({ type: 'triangle', dest: out, startTime: now + 0.32, duration: 0.34, freqStart: 587.33, gain: 0.2 });
  }

  playJetFlyby() {
    if (!this._isReady()) return;
    const now = this.ctx.currentTime;
    const dur = 3.2;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.88, now + dur * 0.46);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    let dest = g;
    if (typeof this.ctx.createStereoPanner === 'function') {
      const panner = this.ctx.createStereoPanner();
      panner.pan.setValueAtTime(-0.95, now);
      panner.pan.linearRampToValueAtTime(0.95, now + dur);
      g.connect(panner);
      dest = panner;
    }
    dest.connect(this.sfxGain);

    // Turbine roar (Doppler pitch drop across pass)
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffers.pink;
    src.loop = true;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.Q.value = 0.85;
    filt.frequency.setValueAtTime(1650, now);
    filt.frequency.exponentialRampToValueAtTime(980, now + dur * 0.48);
    filt.frequency.exponentialRampToValueAtTime(260, now + dur);
    src.connect(filt);
    filt.connect(g);
    src.start(now);
    src.stop(now + dur + 0.05);

    // Afterburner low rumble
    const sub = this.ctx.createBufferSource();
    sub.buffer = this.noiseBuffers.brown;
    sub.loop = true;
    const subFilt = this.ctx.createBiquadFilter();
    subFilt.type = 'lowpass';
    subFilt.frequency.setValueAtTime(290, now);
    subFilt.frequency.exponentialRampToValueAtTime(110, now + dur);
    sub.connect(subFilt);
    subFilt.connect(g);
    sub.start(now);
    sub.stop(now + dur + 0.05);

    // Subtle Doppler turbine whine
    const whine = this.ctx.createOscillator();
    whine.type = 'sawtooth';
    whine.frequency.setValueAtTime(520, now);
    whine.frequency.exponentialRampToValueAtTime(340, now + dur * 0.5);
    whine.frequency.exponentialRampToValueAtTime(170, now + dur);
    const wg = this.ctx.createGain();
    wg.gain.setValueAtTime(0.0001, now);
    wg.gain.exponentialRampToValueAtTime(0.08, now + dur * 0.45);
    wg.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    whine.connect(wg);
    wg.connect(dest);
    whine.start(now);
    whine.stop(now + dur + 0.05);

    const transient = {
      nodes: [src, sub, whine],
      gains: [g, wg, dest === g ? null : dest].filter(Boolean),
    };
    this._activeTransients.add(transient);
    whine.onended = () => {
      this._activeTransients.delete(transient);
    };
  }

  _startAmbient() {
    if (this.ambientStarted || !this._isReady()) return;
    this.ambientStarted = true;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffers.pink;
    src.loop = true;

    this.ambientFilter = this.ctx.createBiquadFilter();
    this.ambientFilter.type = 'bandpass';
    this.ambientFilter.frequency.value = 310;
    this.ambientFilter.Q.value = 0.7;

    this.ambientGain = this.ctx.createGain();
    this.ambientGain.gain.value = this.paused ? 0.0 : 0.055;

    src.connect(this.ambientFilter);
    this.ambientFilter.connect(this.ambientGain);
    this.ambientGain.connect(this.masterGain);
    src.start();
  }

  updateAmbient(dt = 0.016, lowHealthRatio = 0) {
    if (!this._isReady()) return;
    if (!this.ambientStarted) {
      this._startAmbient();
    }

    this.ambientTime += dt;
    const now = this.ctx.currentTime;
    const lh = Math.max(0, Math.min(1, lowHealthRatio));

    if (this.ambientFilter && this.ambientGain) {
      // Gentle desert-urban wind gusts
      const gust = Math.sin(this.ambientTime * 0.37) * 0.5 + Math.sin(this.ambientTime * 0.13) * 0.5;
      const targetFreq = 260 + gust * 110 - lh * 100;
      const targetGain = 0.048 + (gust + 1) * 0.012 + lh * 0.03;
      this.ambientFilter.frequency.setTargetAtTime(Math.max(120, targetFreq), now, 0.2);
      this.ambientGain.gain.setTargetAtTime(targetGain, now, 0.2);
    }

    if (lh > 0.05) {
      this.heartbeatTimer -= dt;
      if (this.heartbeatTimer <= 0) {
        const beatInterval = 0.92 - lh * 0.34;
        this.heartbeatTimer = Math.max(0.48, beatInterval);
        const out = this._createOutputChain(0, 0.42 + lh * 0.46, 0.0);
        // Lub-dub realistic low heartbeat pulse
        this._playTone({ type: 'sine', dest: out, startTime: now, duration: 0.13, freqStart: 78, freqEnd: 42, gain: 0.8, attack: 0.015 });
        this._playTone({ type: 'sine', dest: out, startTime: now + 0.17, duration: 0.11, freqStart: 66, freqEnd: 36, gain: 0.56, attack: 0.015 });
      }
    } else {
      this.heartbeatTimer = 0.25;
    }
  }

  playPickup(type = 'ammo') {
    if (!this._isReady()) return;
    const now = this.ctx.currentTime;
    const out = this._createOutputChain(0, 0.52, 0.06);
    const base = type === 'medkit' ? 520 : type === 'insta_kill' ? 680 : type === 'double_pts' ? 620 : 460;
    this._playTone({ type: 'triangle', dest: out, startTime: now, duration: 0.08, freqStart: base, freqEnd: base * 1.32, gain: 0.55, attack: 0.005 });
    this._playTone({ type: 'sine', dest: out, startTime: now + 0.065, duration: 0.14, freqStart: base * 1.5, freqEnd: base * 1.75, gain: 0.45, attack: 0.005 });
  }

  playPerkSelect() {
    if (!this._isReady()) return;
    const now = this.ctx.currentTime;
    const out = this._createOutputChain(0, 0.58, 0.12);
    this._playTone({ type: 'triangle', dest: out, startTime: now, duration: 0.09, freqStart: 392, freqEnd: 523, gain: 0.5, attack: 0.004 });
    this._playTone({ type: 'sine', dest: out, startTime: now + 0.07, duration: 0.18, freqStart: 587, freqEnd: 784, gain: 0.52, attack: 0.006 });
  }

  /**
   * Authentic dual-tone DTMF keypad beep for the 7-9-1-9 console Easter egg.
   */
  playDTMF(digit = '1') {
    if (!this._isReady()) return;
    const table = {
      '1': [697, 1209],
      '7': [852, 1209],
      '9': [852, 1477],
      '0': [941, 1336],
    };
    const pair = table[String(digit)] || table['1'];
    const now = this.ctx.currentTime;
    const out = this._createOutputChain(0, 0.34, 0.04);
    this._playTone({ type: 'sine', dest: out, startTime: now, duration: 0.13, freqStart: pair[0], gain: 0.22, attack: 0.005 });
    this._playTone({ type: 'sine', dest: out, startTime: now, duration: 0.13, freqStart: pair[1], gain: 0.22, attack: 0.005 });
  }

  /**
   * 3-note retro voicemail chime after entering the full 7-9-1-9 DTMF code.
   */
  playDTMFSuccess() {
    if (!this._isReady()) return;
    const now = this.ctx.currentTime;
    const out = this._createOutputChain(0, 0.48, 0.16);
    this._playTone({ type: 'triangle', dest: out, startTime: now, duration: 0.14, freqStart: 523.25, gain: 0.34, attack: 0.006 });
    this._playTone({ type: 'triangle', dest: out, startTime: now + 0.14, duration: 0.14, freqStart: 659.25, gain: 0.34, attack: 0.006 });
    this._playTone({ type: 'sine', dest: out, startTime: now + 0.28, duration: 0.32, freqStart: 783.99, gain: 0.42, attack: 0.008 });
  }

  /**
   * Faint 2-note retro space telemetry ping (Desert Cosmonaut on Midnight Raid).
   */
  playTelemetryPing() {
    if (!this._isReady()) return;
    const now = this.ctx.currentTime;
    const out = this._createOutputChain(0, 0.36, 0.18);
    this._playTone({ type: 'sine', dest: out, startTime: now, duration: 0.09, freqStart: 1320, gain: 0.26, attack: 0.004 });
    this._playTone({ type: 'sine', dest: out, startTime: now + 0.12, duration: 0.14, freqStart: 1760, gain: 0.28, attack: 0.004 });
  }

  /**
   * Subtle 2.6s cassette click + bandpass tape whir + quiet radio beep (45s idle menu).
   */
  playTapeWhir() {
    if (!this._isReady()) return;
    const now = this.ctx.currentTime;
    const out = this._createOutputChain(0, 0.32, 0.12);
    // Cassette transport click
    this._playNoiseBurst({
      buffer: 'white',
      dest: out,
      startTime: now,
      duration: 0.03,
      filterType: 'bandpass',
      freqStart: 2200,
      q: 3.2,
      gain: 0.35,
    });
    // Soft tape hiss/whir
    this._playNoiseBurst({
      buffer: 'pink',
      dest: out,
      startTime: now + 0.05,
      duration: 2.35,
      filterType: 'bandpass',
      freqStart: 620,
      freqEnd: 460,
      q: 1.4,
      gain: 0.14,
    });
    // Quiet low-pass radio beep at tail
    this._playTone({
      type: 'sine',
      dest: out,
      startTime: now + 2.42,
      duration: 0.18,
      freqStart: 880,
      freqEnd: 820,
      gain: 0.16,
      attack: 0.008,
    });
  }

  /**
   * Short Animal Crossing / Celeste-lite radio voice blip per cast character.
   * Throttled (>=160ms) so rapid combat events never spam audio.
   */
  playVoiceBlip(profile = {}, stepIdx = 0) {
    if (!this._isReady()) return;
    const now = this.ctx.currentTime;
    if (now - this._lastVoiceBlipAt < 0.16) return;
    this._lastVoiceBlipAt = now;

    const wave = ['sine', 'triangle', 'square', 'sawtooth'].includes(profile.wave) ? profile.wave : 'triangle';
    const baseFreq = Math.max(120, Math.min(1800, Number(profile.freq) || 420));
    const stepShift = (stepIdx % 3) * 0.045;
    const freqStart = baseFreq * (1 + stepShift + (Math.random() - 0.5) * 0.06);
    const sweep = Number.isFinite(profile.sweep) ? profile.sweep : 1.12;
    const freqEnd = Math.max(80, Math.min(2200, freqStart * sweep));
    const dur = Math.max(0.042, Math.min(0.075, Number(profile.dur) || 0.055));
    const gain = Math.max(0.04, Math.min(0.2, Number(profile.gain) || 0.13));

    const out = this._createOutputChain(0, 0.9, 0.05);
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.value = Math.max(320, Math.min(2600, freqStart * 1.35));
    filt.Q.value = 1.6;
    filt.connect(out);

    this._playTone({
      type: wave,
      dest: filt,
      startTime: now,
      duration: dur,
      freqStart,
      freqEnd,
      gain,
      attack: 0.004,
    });
  }

  /**
   * Crisp 35ms mechanical cassette switch detent click for tape & button presses.
   */
  playTapeClick() {
    if (!this._isReady()) return;
    const now = this.ctx.currentTime;
    const out = this._createOutputChain(0, 0.5, 0.03);
    this._playNoiseBurst({
      buffer: 'white',
      dest: out,
      startTime: now,
      duration: 0.022,
      filterType: 'bandpass',
      freqStart: 2800,
      freqEnd: 1600,
      q: 3.4,
      gain: 0.42,
      attack: 0.001,
    });
    this._playTone({
      type: 'triangle',
      dest: out,
      startTime: now + 0.006,
      duration: 0.03,
      freqStart: 260,
      freqEnd: 110,
      gain: 0.32,
      attack: 0.002,
    });
  }

  /**
   * Heavy mechanical rubber-stamp thump for End-of-Tape Case File reveal.
   */
  playStampSlam() {
    if (!this._isReady()) return;
    const now = this.ctx.currentTime;
    const out = this._createOutputChain(0, 0.72, 0.1);
    this._playTone({
      type: 'sine',
      dest: out,
      startTime: now,
      duration: 0.14,
      freqStart: 145,
      freqEnd: 46,
      gain: 0.85,
      attack: 0.003,
    });
    this._playNoiseBurst({
      buffer: 'pink',
      dest: out,
      startTime: now,
      duration: 0.065,
      filterType: 'lowpass',
      freqStart: 1200,
      freqEnd: 320,
      gain: 0.55,
      attack: 0.002,
    });
    this._playNoiseBurst({
      buffer: 'white',
      dest: out,
      startTime: now + 0.008,
      duration: 0.03,
      filterType: 'bandpass',
      freqStart: 2100,
      q: 2.2,
      gain: 0.24,
      attack: 0.001,
    });
  }
}
