/* ========================================================================
   2. 雙引擎音訊系統（Web Audio API + 純 JS PCM WAV 備援）
   ======================================================================== */
class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.bgmGain = null;
    this.sfxGain = null;
    this.analyser = null;
    this.freqData = null;
    this.distCurve = null;
    this.noiseBuf = null;

    this.mode = 'auto'; // auto | webaudio | wav
    this.activeEngine = 'none';
    this.unlocked = false;
    this.muted = true;
    this.bgmOn = true;
    this.sfxOn = true;
    this.bgmVol = 0.65;
    this.sfxVol = 0.92;
    this.ducked = false;
    this.fastTempo = false;
    this.playingBgm = false;

    this.schedId = null;
    this.nextStepTime = 0;
    this.stepIdx = 0;

    this.wavReady = false;
    this._wavQueued = false;
    this.wavBgm = null;
    this.wavPool = {};
    this.wavDemoUri = '';

    this.level = 0;
    this.lastCtxTime = -1;
    this.stallCount = 0;
    this.lastError = '';
    this.vault = document.getElementById('wav-vault');
  }

  ensureWebAudio() {
    if (this.ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { this.lastError = '不支援 AudioContext'; return false; }
    try {
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (_) {}
      const ctx = new AC({ latencyHint: 'interactive' });
      const master = ctx.createGain();
      const bgm = ctx.createGain();
      const sfx = ctx.createGain();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.5;

      bgm.connect(master);
      sfx.connect(master);
      master.connect(ctx.destination); // 直連主輸出避免壓縮器鎖死
      master.connect(analyser);        // 並聯監測真實電平

      this.ctx = ctx;
      this.master = master;
      this.bgmGain = bgm;
      this.sfxGain = sfx;
      this.analyser = analyser;
      this.freqData = new Uint8Array(analyser.frequencyBinCount);

      // 破音電吉他失真曲線
      const curve = new Float32Array(256);
      for (let i = 0; i < 256; i++) {
        const x = (i * 2) / 256 - 1;
        curve[i] = Math.tanh(x * 7.5);
      }
      this.distCurve = curve;

      // 1 秒白噪音緩衝（鼓組／爆炸／數位雜訊）
      const nb = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const ch = nb.getChannelData(0);
      for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
      this.noiseBuf = nb;

      ctx.onstatechange = () => {
        this.applyGains();
        if (ctx.state === 'running' && this.mode !== 'wav') {
          this.activeEngine = 'webaudio';
          if (this.wavBgm) { try { this.wavBgm.pause(); } catch (_) {} }
          if (this.playingBgm && !this.muted && this.bgmOn) this.startScheduler();
        }
      };
      this.applyGains();
      return true;
    } catch (e) {
      this.lastError = e.message || String(e);
      return false;
    }
  }

  applyGains() {
    const active = !this.muted && this.unlocked;
    const duck = this.ducked ? 0.22 : 1.0;
    const bVal = active && this.bgmOn ? this.bgmVol * 0.46 * duck : 0;
    const sVal = active && this.sfxOn ? this.sfxVol * 0.92 : 0;
    if (this.ctx && this.master) {
      try {
        const now = this.ctx.currentTime;
        this.master.gain.setTargetAtTime(active ? 0.95 : 0, now, 0.015);
        this.bgmGain.gain.setTargetAtTime(bVal, now, 0.025);
        this.sfxGain.gain.setTargetAtTime(sVal, now, 0.01);
      } catch (_) {}
    }
    if (this.wavBgm) {
      try { this.wavBgm.volume = clamp(active && this.bgmOn ? this.bgmVol * 0.65 * duck : 0, 0, 1); } catch (_) {}
    }
  }

  unlock() {
    this.unlocked = true;
    if (this.mode !== 'wav' && this.ensureWebAudio()) {
      try {
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().then(() => {
            this.applyGains();
            if (this.ctx && this.ctx.state === 'running' && this.mode !== 'wav') {
              this.activeEngine = 'webaudio';
              if (this.wavBgm) { try { this.wavBgm.pause(); } catch (_) {} }
              if (this.playingBgm && !this.muted && this.bgmOn) this.startScheduler();
            }
          }).catch(e => { this.lastError = e.message || String(e); });
        }
        const b = this.ctx.createBuffer(1, 1, this.ctx.sampleRate);
        const s = this.ctx.createBufferSource();
        s.buffer = b; s.connect(this.ctx.destination); s.start(0);
        if (this.ctx.state === 'running') this.activeEngine = 'webaudio';
      } catch (e) { this.lastError = e.message || String(e); }
    }
    if (this.mode === 'wav' || (this.mode === 'auto' && (!this.ctx || this.ctx.state !== 'running'))) {
      this.buildWavAssets();
      this.activeEngine = 'wav';
    } else if (!this.wavReady && !this._wavQueued) {
      this._wavQueued = true;
      const go = () => { this._wavQueued = false; this.buildWavAssets(); };
      if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(go, { timeout: 1400 });
      else setTimeout(go, 240);
    }
    this.applyGains();
    if (this.playingBgm && !this.muted && this.bgmOn) this.startBgm();
  }

  setMode(m) {
    this.mode = m;
    this.stopScheduler();
    if (this.wavBgm) { try { this.wavBgm.pause(); } catch (_) {} }
    if (m === 'wav') {
      this.buildWavAssets();
      this.activeEngine = 'wav';
    } else if (this.ensureWebAudio() && this.ctx.state === 'running') {
      this.activeEngine = 'webaudio';
    } else {
      this.unlock();
    }
    this.applyGains();
    if (this.playingBgm && !this.muted && this.bgmOn) this.startBgm();
  }

  toggleMute() {
    if (!this.unlocked || this.muted) {
      this.muted = false;
      this.unlock();
      if (this.playingBgm && this.bgmOn) this.startBgm();
      this.playChime('ready');
      return true;
    }
    this.muted = true;
    this.applyGains();
    this.stopScheduler();
    if (this.wavBgm) { try { this.wavBgm.pause(); } catch (_) {} }
    return false;
  }

  setBgmOn(on) {
    this.bgmOn = on;
    this.applyGains();
    if (on && this.playingBgm && !this.muted && this.unlocked) this.startBgm();
    else {
      this.stopScheduler();
      if (this.wavBgm) { try { this.wavBgm.pause(); } catch (_) {} }
    }
  }

  setSfxOn(on) { this.sfxOn = on; this.applyGains(); }
  setDuck(on) { this.ducked = on; this.applyGains(); }
  setFast(on) { this.fastTempo = on; }

  startBgm() {
    this.playingBgm = true;
    if (!this.unlocked || this.muted || !this.bgmOn) return;
    if (this.mode !== 'wav' && this.ctx && this.ctx.state === 'running') {
      this.activeEngine = 'webaudio';
      if (this.wavBgm) { try { this.wavBgm.pause(); } catch (_) {} }
      this.startScheduler();
    } else {
      this.buildWavAssets();
      if (this.wavBgm) {
        this.activeEngine = 'wav';
        this.applyGains();
        this.wavBgm.play().catch(e => { this.lastError = e.message || String(e); });
      }
    }
  }

  stopBgm() {
    this.playingBgm = false;
    this.stopScheduler();
    if (this.wavBgm) { try { this.wavBgm.pause(); this.wavBgm.currentTime = 0; } catch (_) {} }
  }

  startScheduler() {
    if (!this.ctx || this.schedId !== null) return;
    this.nextStepTime = this.ctx.currentTime + 0.03;
    const tick = () => {
      if (!this.ctx || this.ctx.state !== 'running' || this.muted || !this.bgmOn || !this.playingBgm) return;
      const stepDur = 60 / (this.fastTempo ? 182 : 168) / 4; // 16 分音符
      if (this.nextStepTime < this.ctx.currentTime - 0.25) this.nextStepTime = this.ctx.currentTime + 0.02;
      while (this.nextStepTime < this.ctx.currentTime + 0.14) {
        this.scheduleStep(this.stepIdx, this.nextStepTime, stepDur);
        this.nextStepTime += stepDur;
        this.stepIdx = (this.stepIdx + 1) % 256;
      }
    };
    tick();
    this.schedId = setInterval(tick, 32);
  }

  stopScheduler() {
    if (this.schedId !== null) { clearInterval(this.schedId); this.schedId = null; }
  }

  scheduleStep(step, t, sd) {
    const bar = Math.floor(step / 16);
    const s = step % 16;
    const chorus = bar >= 8;
    const root = SONG.roots[bar];
    const chord = SONG.chords[bar];
    const dest = this.bgmGain;
    if (!dest) return;

    // 1. 雙大鼓疾走
    const kickPat = chorus
      ? (s === 0 || s === 2 || s === 6 || s === 8 || s === 10 || s === 14)
      : (s === 0 || s === 3 || s === 6 || s === 8 || s === 11);
    if (kickPat) this._kick(t, chorus ? 0.58 : 0.48, dest);

    // 2. 小鼓與過門
    if (s === 4 || s === 12 || (bar % 4 === 3 && s >= 14)) {
      this._snare(t, s === 4 || s === 12 ? 0.34 : 0.24, dest);
    }

    // 3. Hi-Hat / Crash
    if (s % 2 === 0 || chorus) this._hat(t, s % 4 === 0 ? 0.11 : 0.055, dest, s === 0 && bar % 4 === 0);

    // 4. 八度電貝斯
    if (s % 2 === 0) {
      const oct = s % 4 === 2 ? 12 : 0;
      this._tone('sawtooth', midiHz(root - 12 + oct), t, sd * 1.8, 0.24, dest, 540);
    }

    // 5. 破音強力五度電吉他
    const gHit = chorus ? (s % 2 === 0) : (s === 0 || s === 2 || s === 3 || s === 6 || s === 8 || s === 10 || s === 12 || s === 14);
    if (gHit) {
      const open = chorus && (s === 0 || s === 8);
      this._guitar(midiHz(root), t, open ? sd * 3.6 : sd * 1.35, open ? 0.16 : 0.11, dest);
    }

    // 6. 16 分音符高速電音琶音
    const arpNote = chord[s % 3] + (s >= 8 ? 12 : 0);
    this._tone('triangle', midiHz(arpNote), t, sd * 0.85, chorus ? 0.11 : 0.075, dest, 2800);

    // 7. 雙重失諧高亢主旋律
    if (s % 2 === 0) {
      const m = SONG.melody[bar][s / 2];
      if (m) {
        this._tone('sawtooth', midiHz(m), t, sd * 3.4, chorus ? 0.15 : 0.12, dest, 3400);
        this._tone('square', midiHz(m) * 1.005, t, sd * 3.1, chorus ? 0.075 : 0.05, dest, 2800);
        if (chorus) this._tone('triangle', midiHz(m + 12), t, sd * 2.8, 0.06, dest, 4800);
      }
    }

    // 8. 副歌弦樂鋪底
    if (chorus && s === 0) {
      for (const n of chord) this._tone('sawtooth', midiHz(n), t, sd * 15.2, 0.045, dest, 1300, 0.12);
    }
  }

  _tone(type, freq, t, dur, vol, dest, cut = 0, atk = 0.006) {
    try {
      const ctx = this.ctx;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(clamp(freq, 24, 16000), t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(Math.max(0.0002, vol), t + Math.min(atk, dur * 0.4));
      g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.02, dur));
      if (cut > 0) {
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.setValueAtTime(clamp(cut, 80, 18000), t);
        o.connect(f); f.connect(g);
      } else {
        o.connect(g);
      }
      g.connect(dest);
      o.start(t); o.stop(t + dur + 0.03);
    } catch (_) {}
  }

  _guitar(freq, t, dur, vol, dest) {
    try {
      const ctx = this.ctx;
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      const ws = ctx.createWaveShaper();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      o1.type = 'sawtooth'; o1.frequency.setValueAtTime(clamp(freq, 40, 2000), t);
      o2.type = 'sawtooth'; o2.frequency.setValueAtTime(clamp(freq * 1.498, 40, 3000), t); // 五度強力音
      ws.curve = this.distCurve;
      lp.type = 'lowpass'; lp.frequency.setValueAtTime(1900, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o1.connect(ws); o2.connect(ws); ws.connect(lp); lp.connect(g); g.connect(dest);
      o1.start(t); o2.start(t); o1.stop(t + dur + 0.02); o2.stop(t + dur + 0.02);
    } catch (_) {}
  }

  _kick(t, vol, dest) {
    try {
      const ctx = this.ctx;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(155, t);
      o.frequency.exponentialRampToValueAtTime(38, t + 0.11);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
      o.connect(g); g.connect(dest);
      o.start(t); o.stop(t + 0.19);
    } catch (_) {}
  }

  _snare(t, vol, dest) {
    try {
      const ctx = this.ctx;
      const s = ctx.createBufferSource(); s.buffer = this.noiseBuf;
      const hp = ctx.createBiquadFilter(); hp.type = 'bandpass'; hp.frequency.setValueAtTime(1750, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
      s.connect(hp); hp.connect(g); g.connect(dest);
      s.start(t); s.stop(t + 0.15);
      this._tone('triangle', 190, t, 0.08, vol * 0.45, dest);
    } catch (_) {}
  }

  _hat(t, vol, dest, crash = false) {
    try {
      const ctx = this.ctx;
      const s = ctx.createBufferSource(); s.buffer = this.noiseBuf;
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.setValueAtTime(crash ? 4200 : 7600, t);
      const g = ctx.createGain();
      const dur = crash ? 0.55 : 0.045;
      g.gain.setValueAtTime(crash ? vol * 1.9 : vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(hp); hp.connect(g); g.connect(dest);
      s.start(t); s.stop(t + dur + 0.02);
    } catch (_) {}
  }

  _noise(t, dur, vol, freq, type = 'lowpass') {
    if (!this.ctx || !this.sfxGain) return;
    try {
      const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf;
      const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(clamp(freq, 80, 14000), t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + Math.min(0.012, dur * 0.25));
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(f); f.connect(g); g.connect(this.sfxGain);
      s.start(t); s.stop(t + dur + 0.02);
    } catch (_) {}
  }

  _useWeb() { return this.unlocked && !this.muted && this.sfxOn && this.mode !== 'wav' && this.ctx && this.ctx.state === 'running'; }

  playSfx(kind) {
    if (!this.unlocked || this.muted || !this.sfxOn) return;
    if (!this._useWeb()) { this.playWav(kind); return; }
    const t = this.ctx.currentTime + 0.002;
    const d = this.sfxGain;
    switch (kind) {
      case 'swing':
        this._noise(t, 0.11, 0.18, 950, 'bandpass');
        break;
      case 'jump':
        this._sweep(190, 460, t, 0.12, 0.16, 'triangle');
        break;
      case 'jump2':
        this._sweep(310, 740, t, 0.13, 0.17, 'triangle');
        break;
      case 'teleport':
        this._sweep(1180, 260, t, 0.08, 0.22, 'sine');
        this._sweep(320, 1480, t + 0.045, 0.1, 0.2, 'triangle');
        this._noise(t, 0.14, 0.22, 2600, 'bandpass');
        break;
      case 'hit1':
        this._kick(t, 0.42, d);
        this._noise(t, 0.09, 0.28, 1600, 'bandpass');
        break;
      case 'hit2':
        this._kick(t, 0.56, d);
        this._noise(t, 0.13, 0.36, 1200, 'bandpass');
        this._sweep(320, 90, t, 0.12, 0.2, 'sawtooth');
        break;
      case 'heavy':
        this._kick(t, 0.82, d);
        this._noise(t, 0.28, 0.52, 820, 'lowpass');
        this._sweep(220, 36, t, 0.26, 0.34, 'sawtooth');
        break;
      case 'blackspark':
        this._kick(t, 0.95, d);
        this._sweep(880, 42, t, 0.38, 0.42, 'sawtooth');
        this._noise(t, 0.36, 0.58, 2200, 'bandpass');
        this._tone('square', 1320, t + 0.02, 0.14, 0.18, d, 3200);
        break;
      case 'block':
        this._tone('triangle', 680, t, 0.08, 0.26, d);
        this._tone('square', 1020, t, 0.06, 0.14, d, 2400);
        break;
      case 'guardbreak':
        this._noise(t, 0.38, 0.52, 2600, 'highpass');
        this._sweep(940, 120, t, 0.34, 0.34, 'sawtooth');
        break;
      case 'proj':
        this._sweep(260, 780, t, 0.18, 0.24, 'sawtooth');
        this._noise(t, 0.22, 0.28, 1800, 'bandpass');
        break;
      case 'gravity':
        this._sweep(190, 95, t, 0.28, 0.3, 'sine');
        this._sweep(520, 210, t + 0.03, 0.24, 0.18, 'triangle');
        this._noise(t, 0.24, 0.2, 900, 'bandpass');
        break;
      case 'gravityTrap':
        this._sweep(460, 68, t, 0.36, 0.38, 'sawtooth');
        this._sweep(140, 52, t + 0.04, 0.42, 0.36, 'sine');
        this._noise(t, 0.26, 0.26, 620, 'lowpass');
        break;
      case 'clash':
        this._kick(t, 0.85, d);
        this._noise(t, 0.42, 0.58, 1500, 'lowpass');
        this._sweep(620, 80, t, 0.35, 0.32, 'square');
        break;
      case 'ultStart':
        this._sweep(110, 880, t, 0.52, 0.38, 'sawtooth');
        this._tone('triangle', 293.6, t, 0.65, 0.32, d);
        this._noise(t, 0.5, 0.28, 1200, 'bandpass');
        break;
      case 'ultBeam':
        this._kick(t, 0.9, d);
        this._noise(t, 0.95, 0.48, 920, 'lowpass');
        this._sweep(420, 68, t, 0.9, 0.36, 'sawtooth');
        break;
      case 'ultSlash':
        this._sweep(1680, 180, t, 0.14, 0.26, 'sawtooth');
        this._noise(t, 0.11, 0.28, 3400, 'highpass');
        break;
      case 'ultBoom':
        this._kick(t, 1.0, d);
        this._noise(t, 0.72, 0.68, 720, 'lowpass');
        this._sweep(300, 30, t, 0.65, 0.46, 'sawtooth');
        break;
      case 'shatter':
        this._noise(t, 0.55, 0.52, 4200, 'highpass');
        [1480, 1960, 2349, 2793].forEach((f, i) => this._tone('triangle', f, t + i * 0.025, 0.22, 0.14, d));
        break;
      case 'ghostBell':
        // 古剎銅鐘＋清脆招魂鈴泛音
        [220, 437, 659, 1046, 1568].forEach((f, i) => this._tone(i < 2 ? 'sine' : 'triangle', f, t + i * 0.014, 0.95 - i * 0.12, 0.18 / (i * 0.55 + 1), d));
        this._sweep(1980, 1820, t + 0.04, 0.42, 0.09, 'sine');
        this._noise(t, 0.32, 0.14, 2400, 'bandpass');
        break;
      case 'ghostRoar':
        // 鬼王降臨低頻轟鳴與陰風
        this._kick(t, 0.88, d);
        this._sweep(145, 38, t, 0.62, 0.44, 'sawtooth');
        this._sweep(92, 32, t + 0.03, 0.68, 0.40, 'triangle');
        this._noise(t, 0.58, 0.46, 540, 'lowpass');
        break;
      case 'swordRing':
        // 萬劍齊鳴：清越龍吟劍嘯與金屬泛音
        [587.3, 880, 1174.7, 1760, 2349.3].forEach((f, i) => this._tone(i < 2 ? 'sine' : 'triangle', f, t + i * 0.018, 0.82 - i * 0.1, 0.16 / (i * 0.45 + 1), d));
        this._sweep(2200, 1320, t + 0.02, 0.36, 0.08, 'sine');
        this._noise(t, 0.24, 0.16, 4200, 'highpass');
        break;
      case 'swordPing':
        // 飛劍穿刺清脆劍鳴
        this._sweep(2600, 1180, t, 0.09, 0.16, 'triangle');
        this._tone('sine', 1975.5, t, 0.12, 0.11, d);
        this._noise(t, 0.07, 0.16, 5200, 'highpass');
        break;
      case 'swordSummon':
        // 天劍開門：宏亮長吟＋低頻氣浪
        this._kick(t, 0.72, d);
        this._sweep(146.8, 587.3, t, 0.42, 0.24, 'triangle');
        [293.7, 440, 880, 1480].forEach((f, i) => this._tone('sine', f, t + i * 0.022, 0.78, 0.15 / (i * 0.4 + 1), d));
        this._noise(t, 0.48, 0.34, 1600, 'bandpass');
        break;
      case 'templeGong':
        // 古寺大鐘：莊嚴渾厚低沉共鳴與金色泛音
        this._kick(t, 0.74, d);
        [98, 146.8, 196, 293.7, 493.9, 784, 1174.7].forEach((f, i) => this._tone(i < 3 ? 'sine' : 'triangle', f, t + i * 0.012, 1.65 - i * 0.14, 0.20 / (i * 0.48 + 1), d));
        this._noise(t, 0.52, 0.16, 1100, 'bandpass');
        break;
      case 'buddhaChant':
        // 梵音佛光：宏大五度八度合唱和聲湧升與清越銅磬
        [110, 164.8, 220, 329.6, 440, 659.3].forEach((f, i) => this._tone(i < 2 ? 'sawtooth' : 'sine', f, t + i * 0.018, 1.18, 0.12 / (i * 0.36 + 1), d, 1150, 0.12));
        [1318.5, 1975.5].forEach((f, i) => this._tone('sine', f, t + 0.03 + i * 0.03, 0.85, 0.08 / (i + 1), d));
        break;
      case 'buddhaPillar':
        // 聖光降世：天降金柱轟鳴＋清亮法磬
        this._kick(t, 0.58, d);
        this._sweep(520, 130, t, 0.22, 0.20, 'triangle');
        this._tone('sine', 1046.5, t, 0.28, 0.10, d);
        this._tone('sine', 1568, t + 0.015, 0.24, 0.06, d);
        this._noise(t, 0.22, 0.26, 1900, 'bandpass');
        break;
      case 'buddhaSwell':
        // 破雲威壓：巨掌降臨前低頻壓迫與聖音蓄勢
        this._kick(t, 0.65, d);
        this._sweep(68, 196, t, 0.68, 0.24, 'triangle');
        this._sweep(110, 293.7, t + 0.05, 0.65, 0.18, 'sine');
        this._noise(t, 0.68, 0.28, 620, 'lowpass');
        break;
      case 'palmBoom':
        // 如來神掌貫地：撼天動地超低頻掌壓＋古寺大鐘餘韻
        this._kick(t, 1.0, d);
        this._sweep(260, 24, t, 0.98, 0.48, 'sawtooth');
        this._sweep(110, 26, t + 0.02, 1.05, 0.46, 'sine');
        [98, 196, 293.7, 587.3].forEach((f, i) => this._tone('sine', f, t + 0.04, 1.45 - i * 0.18, 0.18 / (i * 0.7 + 1), d));
        this._noise(t, 0.95, 0.68, 580, 'lowpass');
        this._noise(t, 0.36, 0.34, 2400, 'highpass');
        break;
      case 'stackCharge':
        // 林陽・溢位蓄能：遞迴深度加速攀升的電磁電容共振
        this._sweep(120, 1420, t, 0.46, 0.24, 'sawtooth');
        this._sweep(80, 710, t + 0.02, 0.48, 0.22, 'triangle');
        [220, 330, 440, 659, 880, 1318, 1760].forEach((f, i) => {
          this._tone('square', f, t + i * 0.052, 0.06, 0.09, d, 3200, 0.002);
        });
        this._noise(t, 0.46, 0.22, 1800, 'bandpass');
        break;
      case 'stackAlarm':
        // 林陽・溢位警告：清脆雙音系統過載警報
        this._tone('square', 980, t, 0.09, 0.12, d, 2600, 0.002);
        this._tone('square', 740, t + 0.10, 0.11, 0.12, d, 2600, 0.002);
        this._tone('square', 980, t + 0.22, 0.09, 0.11, d, 2600, 0.002);
        break;
      case 'kernelLock':
        // 陸鋒・核心鎖定：冷冽雙聲精準鎖定＋極低頻空間靜止威壓
        this._tone('sine', 1568, t, 0.06, 0.18, d, 0, 0.002);
        this._tone('sine', 2349, t + 0.075, 0.14, 0.20, d, 0, 0.002);
        this._sweep(95, 42, t, 0.56, 0.32, 'sine');
        this._noise(t, 0.42, 0.16, 480, 'lowpass');
        break;
      case 'kernelErase':
        // 陸鋒・強制抹除：高頻位元撕裂＋超低頻深淵引爆＋玻璃碎響
        this._kick(t, 1.0, d);
        this._sweep(2200, 28, t, 0.68, 0.42, 'sawtooth');
        this._sweep(140, 24, t + 0.02, 0.82, 0.46, 'sine');
        [1864, 1244, 932, 622, 311].forEach((f, i) => {
          this._tone('square', f, t + i * 0.028, 0.08, 0.11, d, 3800, 0.002);
        });
        this._noise(t, 0.78, 0.64, 820, 'lowpass');
        this._noise(t, 0.42, 0.36, 3600, 'highpass');
        break;
    }
  }

  _sweep(f0, f1, t, dur, vol, type = 'sawtooth') {
    try {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(clamp(f0, 24, 16000), t);
      o.frequency.exponentialRampToValueAtTime(clamp(f1, 24, 16000), t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(this.sfxGain);
      o.start(t); o.stop(t + dur + 0.02);
    } catch (_) {}
  }

  /* 資工大招數位資料流／當機雜訊 */
  playDataGlitch(count = 4, high = false) {
    if (!this._useWeb()) return;
    const t0 = this.ctx.currentTime + 0.002;
    for (let i = 0; i < count; i++) {
      const f = high ? rand(900, 2800) : rand(260, 1280);
      this._tone('square', f, t0 + i * 0.032, 0.028, 0.11, this.sfxGain, 3600, 0.002);
    }
  }

  playChime(kind) {
    if (!this.unlocked || this.muted) return;
    if (!this._useWeb()) { this.playWav('chime'); return; }
    const t = this.ctx.currentTime + 0.01;
    const seq = {
      ready: [523, 659, 784],
      max:   [587, 880, 1174],
      round: [440, 587],
      fight: [587, 740, 880, 1174],
      ko:    [440, 392, 349, 220],
      win:   [587, 740, 880, 1174, 1480]
    }[kind] || [523, 659];
    seq.forEach((f, i) => this._tone('triangle', f, t + i * 0.065, 0.26, 0.24, this.sfxGain));
  }

  /* 純 JS 編碼 22050Hz 16-bit PCM WAV（優先 data URI，避免沙盒 blob:null） */
  encodeWav(durSec, sampleFn, sr = 22050) {
    try {
      const n = Math.floor(durSec * sr);
      const buf = new ArrayBuffer(44 + n * 2);
      const v = new DataView(buf);
      const ws = (o, str) => { for (let i = 0; i < str.length; i++) v.setUint8(o + i, str.charCodeAt(i)); };
      ws(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); ws(8, 'WAVE'); ws(12, 'fmt ');
      v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
      v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true);
      v.setUint16(32, 2, true); v.setUint16(34, 16, true);
      ws(36, 'data'); v.setUint32(40, n * 2, true);
      for (let i = 0; i < n; i++) {
        const s = clamp(sampleFn(i / sr, i / n), -1, 1);
        v.setInt16(44 + i * 2, s < 0 ? s * 32768 : s * 32767, true);
      }
      const bytes = new Uint8Array(buf);
      let bin = '';
      for (let i = 0; i < bytes.length; i += 8192) {
        bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
      }
      return 'data:audio/wav;base64,' + btoa(bin);
    } catch (e) {
      this.lastError = e.message || String(e);
      return '';
    }
  }

  buildWavAssets() {
    if (this.wavReady) return;
    this.wavReady = true;
    const makePool = (uri, count = 2) => {
      const list = [];
      if (!uri) return { list, idx: 0 };
      for (let i = 0; i < count; i++) {
        const a = document.createElement('audio');
        a.preload = 'auto'; a.setAttribute('playsinline', '');
        a.src = uri;
        if (this.vault) this.vault.appendChild(a);
        list.push(a);
      }
      return { list, idx: 0 };
    };
    // 4 小節 168 BPM 循環備援配樂
    const loopDur = (60 / 168) * 8;
    const bgmUri = this.encodeWav(loopDur, t => {
      const step = Math.floor(t / (loopDur / 16)) % 16;
      const st = (t % (loopDur / 16)) / (loopDur / 16);
      const kick = (step % 4 === 0 || step === 14) ? Math.sin(2 * Math.PI * (140 - st * 100) * t) * Math.exp(-st * 11) * 0.55 : 0;
      const snare = (step === 4 || step === 12) ? (Math.random() * 2 - 1) * Math.exp(-st * 13) * 0.35 : 0;
      const rf = step < 8 ? 73.4 : step < 12 ? 58.3 : 65.4;
      const bass = Math.tanh(Math.sin(2 * Math.PI * rf * t) * 2.8) * 0.3;
      const mel = [587, 0, 698, 659, 587, 0, 440, 523, 587, 0, 698, 784, 880, 0, 784, 659][step];
      const lead = mel ? (Math.sin(2 * Math.PI * mel * t) > 0 ? 0.2 : -0.2) * (1 - st * 0.45) : 0;
      return kick + snare + bass + lead;
    });
    if (bgmUri) {
      const a = document.createElement('audio');
      a.loop = true; a.preload = 'auto'; a.setAttribute('playsinline', '');
      a.src = bgmUri;
      if (this.vault) this.vault.appendChild(a);
      this.wavBgm = a;
      this.wavDemoUri = bgmUri;
      const np = document.getElementById('native-wav-player');
      if (np && !np.src) np.src = bgmUri;
    }
    const hitU = this.encodeWav(0.14, (t, p) => (Math.sin(2 * Math.PI * (180 - p * 140) * t) + (Math.random() - 0.5)) * (1 - p) * 0.7);
    const blkU = this.encodeWav(0.09, (t, p) => Math.sin(2 * Math.PI * 820 * t) * (1 - p) * 0.6);
    const chmU = this.encodeWav(0.32, (t, p) => Math.sin(2 * Math.PI * (p < 0.33 ? 523 : p < 0.66 ? 659 : 784) * t) * (1 - p) * 0.55);
    this.wavPool.hit1 = this.wavPool.hit2 = this.wavPool.swing = makePool(hitU, 2);
    this.wavPool.heavy = this.wavPool.blackspark = this.wavPool.clash = this.wavPool.ultBoom = this.wavPool.ultBeam = makePool(hitU, 2);
    this.wavPool.block = this.wavPool.proj = this.wavPool.ultSlash = makePool(blkU, 2);
    this.wavPool.chime = this.wavPool.jump = this.wavPool.jump2 = makePool(chmU, 2);
    this.wavPool.teleport = this.wavPool.block;
    this.wavPool.gravity = this.wavPool.proj;
    this.wavPool.gravityTrap = this.wavPool.heavy;
    this.wavPool.ghostBell = this.wavPool.swordRing = this.wavPool.swordSummon = this.wavPool.chime;
    this.wavPool.swordPing = this.wavPool.ultSlash;
    this.wavPool.ghostRoar = this.wavPool.palmBoom = this.wavPool.heavy;
    this.wavPool.templeGong = this.wavPool.buddhaChant = this.wavPool.buddhaSwell = this.wavPool.chime;
    this.wavPool.buddhaPillar = this.wavPool.hit2;
    this.wavPool.stackCharge = this.wavPool.kernelLock = this.wavPool.chime;
    this.wavPool.stackAlarm = this.wavPool.block;
    this.wavPool.kernelErase = this.wavPool.ultBoom;
  }

  playWav(name) {
    if (!this.wavReady) this.buildWavAssets();
    const p = this.wavPool[name] || this.wavPool.hit1;
    if (!p || !p.list.length) return;
    const a = p.list[p.idx++ % p.list.length];
    try {
      a.volume = clamp(this.sfxVol * 0.85, 0, 1);
      if (a.readyState > 0) a.currentTime = 0;
      a.play().catch(e => { this.lastError = e.message || String(e); });
    } catch (_) {}
  }

  poll() {
    if (this.ctx && this.ctx.state === 'running' && this.analyser && !this.muted) {
      if (this.ctx.currentTime === this.lastCtxTime) {
        if (++this.stallCount > 24 && this.mode === 'auto') {
          this.buildWavAssets();
          if (this.wavBgm && this.playingBgm && this.bgmOn) {
            this.activeEngine = 'wav';
            this.wavBgm.play().catch(() => {});
          }
        }
      } else {
        this.stallCount = 0;
        this.lastCtxTime = this.ctx.currentTime;
      }
      this.analyser.getByteFrequencyData(this.freqData);
      let sum = 0;
      for (let i = 0; i < this.freqData.length; i++) sum += this.freqData[i];
      this.level = clamp(sum / (this.freqData.length * 145), 0, 1);
    } else {
      this.level = (this.activeEngine === 'wav' && this.wavBgm && !this.wavBgm.paused && !this.muted) ? 0.35 + Math.random() * 0.25 : 0;
    }
    return this.level;
  }

  playTestTone(cb) {
    this.muted = false;
    this.unlock();
    let directOk = false;
    if (this.mode !== 'wav' && this.ctx) {
      try {
        const t = this.ctx.currentTime + 0.01;
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(523, t);
        o.frequency.setValueAtTime(659, t + 0.08);
        o.frequency.setValueAtTime(784, t + 0.16);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.28, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
        o.connect(g); g.connect(this.ctx.destination);
        o.connect(this.analyser);
        o.start(t); o.stop(t + 0.36);
        directOk = this.ctx.state === 'running';
      } catch (e) { this.lastError = e.message || String(e); }
    }
    setTimeout(() => {
      this.poll();
      if (directOk || (this.ctx && this.ctx.state === 'running' && this.mode !== 'wav')) {
        const pct = Math.max(22, Math.round(this.level * 100));
        cb && cb({ ok: true, warn: false, msg: `程式已有輸出聲音 (WebAudio ${pct}%)；若仍無聲請檢查系統音量或耳機輸出` });
      } else {
        this.buildWavAssets();
        const a = this.wavPool.chime && this.wavPool.chime.list[0];
        if (a) {
          a.volume = clamp(this.sfxVol, 0.25, 1);
          try { if (a.readyState > 0) a.currentTime = 0; } catch (_) {}
          a.play().then(() => {
            cb && cb({ ok: true, warn: false, msg: '程式已有輸出聲音 (HTML5 WAV 備援播放成功)' });
          }).catch(err => {
            this.lastError = err.message || String(err);
            cb && cb({ ok: false, warn: true, msg: `瀏覽器阻擋播放：${this.lastError}` });
          });
        } else {
          cb && cb({ ok: false, warn: true, msg: `音訊尚未就緒 (${this.lastError || '無可用引擎'})` });
        }
      }
    }, 130);
  }

  getDiag() {
    const st = this.ctx ? this.ctx.state : 'none';
    const sr = this.ctx ? this.ctx.sampleRate : 0;
    return `模式:${this.mode} | 引擎:${this.activeEngine} | Ctx:${st}(${sr}Hz) | 靜音:${this.muted} | 錯誤:${this.lastError || '無'}`;
  }
}
