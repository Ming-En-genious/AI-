/* ========================================================================
   7. AI 控制、遊戲主迴圈、鍵盤／觸控與 HUD 事件綁定
   ======================================================================== */

function rectsOverlap(a, b) {
  if (!a || !b) return false;
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function emptyInput() {
  return {
    left: false, right: false, up: false, down: false, block: false,
    attack: false, ranged: false, teleport: false, gravity: false, ult: false,
    upPressed: false, attackPressed: false, rangedPressed: false, teleportPressed: false, gravityPressed: false, ultPressed: false
  };
}

class AIController {
  constructor() {
    this.diff = 'normal';
    this.thinkTimer = 0;
    this.holdMove = 0; // -1 | 0 | 1
    this.holdBlock = 0;
    this.holdCrouch = 0;
    this.pendingAttack = 0;
  }

  reset() {
    this.thinkTimer = 0.25;
    this.holdMove = 0;
    this.holdBlock = 0;
    this.holdCrouch = 0;
    this.pendingAttack = 0;
  }

  update(dt, me, foe, projs) {
    const inp = emptyInput();
    if (this.diff === 'dummy' || !me || !foe) return inp;

    const cfg = {
      easy:   { react: 0.44, aggr: 0.36, block: 0.28, combo: 0.32, proj: 0.22, ult: 0.25, tp: 0.18, grav: 0.08 },
      normal: { react: 0.24, aggr: 0.62, block: 0.54, combo: 0.68, proj: 0.42, ult: 0.60, tp: 0.42, grav: 0.22 },
      hard:   { react: 0.12, aggr: 0.84, block: 0.78, combo: 0.92, proj: 0.65, ult: 0.90, tp: 0.72, grav: 0.38 }
    }[this.diff] || { react: 0.24, aggr: 0.62, block: 0.54, combo: 0.68, proj: 0.42, ult: 0.60, tp: 0.42, grav: 0.22 };

    const dx = foe.x - me.x;
    const dist = Math.abs(dx);
    const dir = dx >= 0 ? 1 : -1;

    this.holdBlock = Math.max(0, this.holdBlock - dt);
    this.holdCrouch = Math.max(0, this.holdCrouch - dt);
    this.thinkTimer -= dt;

    // 偵測來襲投射物
    let dangerProj = false;
    for (const pr of projs) {
      if (pr.alive && pr.id !== me.id) {
        const pdx = me.x - pr.x;
        if (Math.sign(pdx) === pr.dir && Math.abs(pdx) < 260) {
          dangerProj = true;
          break;
        }
      }
    }

    // 偵測近距離對手出招
    const foeAttacking = foe.state === 'attack' && dist < 190;

    if (this.thinkTimer <= 0) {
      this.thinkTimer = cfg.react * rand(0.7, 1.3);

      // 優先：防禦、空中連跳或瞬移閃避來襲投射物／近戰攻擊
      if (dangerProj && me.teleportCd <= 0 && Math.random() < cfg.tp) {
        inp.teleportPressed = true;
        this.holdMove = dir;
      } else if (dangerProj && !me.grounded && me.jumpsLeft > 0 && me.y > 420 && Math.random() < cfg.block) {
        inp.upPressed = true;
        this.holdMove = dir;
      } else if ((dangerProj || foeAttacking) && me.grounded && !me.guardBroken && Math.random() < cfg.block) {
        if (dangerProj && Math.random() < 0.48) {
          inp.upPressed = true;
          this.holdMove = dir;
        } else {
          this.holdBlock = rand(0.22, 0.42);
          this.holdMove = 0;
        }
      } else if (me.energy >= CONFIG.MAX_ENERGY && me.grounded && foe.state !== 'ko' && foe.state !== 'knockdown' && Math.random() < cfg.ult) {
        // 滿能量伺機施放大招
        inp.ultPressed = true;
      } else if (dist > 175 && dist < 560 && me.gravityCd <= 0 && foe.gravityHold <= 0 && foe.state !== 'ko' && foe.state !== 'knockdown' && Math.random() < cfg.grav) {
        inp.gravityPressed = true;
        this.holdMove = 0;
      } else if (dist > 340) {
        // 遠距離：前進或發射遠程波
        if (me.teleportCd <= 0 && Math.random() < cfg.tp * 0.45) {
          inp.teleportPressed = true;
          this.holdMove = dir;
        } else if (me.rangedCd <= 0 && me.grounded && Math.random() < cfg.proj) {
          inp.rangedPressed = true;
          this.holdMove = 0;
        } else {
          this.holdMove = dir;
          if (Math.random() < 0.08 && me.grounded) inp.upPressed = true;
        }
      } else if (dist > 145) {
        // 中距離：拉扯走位、遠程牽制或跳踢
        const r = Math.random();
        if (r < 0.55 * cfg.aggr) {
          this.holdMove = dir;
        } else if (r < 0.72 && me.rangedCd <= 0 && Math.random() < cfg.proj) {
          inp.rangedPressed = true;
          this.holdMove = 0;
        } else if (r < 0.84 && me.grounded) {
          inp.upPressed = true;
          this.holdMove = dir;
          this.pendingAttack = 0.24;
        } else {
          this.holdMove = Math.random() < 0.5 ? -dir : 0;
        }
      } else {
        // 近距離：連擊／橫掃腿／格檔
        this.holdMove = 0;
        if (foe.state !== 'knockdown' && foe.state !== 'ko' && Math.random() < cfg.aggr) {
          if (Math.random() < 0.24 && me.grounded) {
            this.holdCrouch = 0.2;
            inp.down = true;
          }
          inp.attackPressed = true;
        } else if (Math.random() < 0.35 && !me.guardBroken) {
          this.holdBlock = 0.28;
        } else {
          this.holdMove = -dir;
        }
      }
    }

    // 連段追擊（k1 -> k2 -> k3）
    if (me.state === 'attack' && (me.moveKey === 'k1' || me.moveKey === 'k2') && !me.comboQueued && dist < 170) {
      if (me.moveHit && Math.random() < cfg.combo) {
        inp.attackPressed = true;
      }
    }

    // 空中跳踢延遲觸發
    if (this.pendingAttack > 0) {
      this.pendingAttack -= dt;
      if (this.pendingAttack <= 0 && !me.grounded && dist < 180) {
        inp.attackPressed = true;
      }
    }

    if (this.holdBlock > 0) inp.block = true;
    if (this.holdCrouch > 0) inp.down = true;
    if (this.holdMove < 0) inp.left = true;
    if (this.holdMove > 0) inp.right = true;
    return inp;
  }
}

/* ========================================================================
   主遊戲控制器（狀態機、鏡頭、渲染、輸入與 HUD 同步）
   ======================================================================== */
class Game {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.p1PortCanvas = document.getElementById('portrait-p1');
    this.p2PortCanvas = document.getElementById('portrait-p2');
    this.p1PortCtx = this.p1PortCanvas ? this.p1PortCanvas.getContext('2d') : null;
    this.p2PortCtx = this.p2PortCanvas ? this.p2PortCanvas.getContext('2d') : null;

    this.audio = new AudioEngine();
    this.stage = new Stage();
    this.vfx = new VFXEngine();
    this.ult = new UltimateController();
    this.ai = new AIController();
    this.banter = new BanterEngine();
    this._lastBanterRef = null;
    this._resetBanterStats();

    this.selP1 = 0;
    this.selP2 = CHARS.length > 1 ? 1 : 0;
    this.p1 = new Fighter(0, 380, 1, this.selP1);
    this.p2 = new Fighter(1, 900, -1, this.selP2);
    this.projectiles = [];

    this.mode = 'title'; // title | intro | fight | roundEnd | matchOver
    this.paused = false;
    this.round = 1;
    this.roundTimer = CONFIG.ROUND_TIME;
    this.phaseTimer = 0;
    this.hitstop = 0;
    this.worldTime = 0;
    this.portTimer = 0;
    this.toastTimer = null;
    this.userExplicitMute = false;
    this.bannerTimer = null;
    this.introFightShown = false;

    // 鏡頭平滑狀態
    this.camX = CONFIG.W / 2;
    this.camY = CONFIG.H / 2;
    this.camZoom = 1;
    this.dpr = 1;

    // 鍵盤與觸控輸入
    this.keys = {};
    this.touch = {};
    this.prevBtns = { up: false, attack: false, ranged: false, teleport: false, gravity: false, ult: false };
    this.touchVisible = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;

    // 快取 DOM
    this.dom = this._queryDom();
    this._bindEvents();
    this._resize();
    this._buildCharPickers();
    this._applySelection(false);
    this._syncAudioUi();
    this._syncDiffUi();
    this._syncTouchUi();
    this._syncBanterUi();
    this._drawPortraits();

    // 啟動主迴圈
    this.lastTs = performance.now();
    this.acc = 0;
    this._loop = this._loop.bind(this);
    requestAnimationFrame(this._loop);
  }

  _queryDom() {
    const $ = id => document.getElementById(id);
    return {
      hud: $('hud'),
      titleOverlay: $('title-overlay'),
      pauseOverlay: $('pause-overlay'),
      resultOverlay: $('result-overlay'),
      resultPanel: $('result-panel'),
      banner: $('banner'),
      bannerMain: $('banner-main'),
      bannerSub: $('banner-sub'),
      banterBubble: $('banter-bubble'),
      banterSpeaker: $('banter-speaker'),
      banterTag: $('banter-tag'),
      banterText: $('banter-text'),
      btnBanterToggle: $('btn-banter-toggle'),
      banterStatus: $('banter-status'),
      inpGeminiKey: $('inp-gemini-key'),
      btnGeminiSave: $('btn-gemini-save'),
      btnGeminiClear: $('btn-gemini-clear'),
      timerRound: $('timer-round'),
      timerNum: $('timer-num'),
      pips1: document.querySelectorAll('#pips-p1 .win-pip'),
      pips2: document.querySelectorAll('#pips-p2 .win-pip'),
      hpDelay1: $('hp-delay-p1'), hpFill1: $('hp-fill-p1'), guard1: $('guard-fill-p1'),
      exBadge1: $('ex-badge-p1'), exFill1: $('ex-fill-p1'),
      slotO1: $('slot-o-p1'), cdMaskO1: $('cd-mask-o-p1'), cdTxtO1: $('cd-txt-o-p1'),
      slotI1: $('slot-i-p1'), cdMaskI1: $('cd-mask-i-p1'), cdTxtI1: $('cd-txt-i-p1'),
      slotL1: $('slot-l-p1'), cdMaskL1: $('cd-mask-l-p1'), cdTxtL1: $('cd-txt-l-p1'),
      slotU1: $('slot-u-p1'), ultChg1: $('ult-chg-p1'), ultTxt1: $('ult-txt-p1'),
      hpDelay2: $('hp-delay-p2'), hpFill2: $('hp-fill-p2'), guard2: $('guard-fill-p2'),
      exBadge2: $('ex-badge-p2'), exFill2: $('ex-fill-p2'),
      slotO2: $('slot-o-p2'), cdMaskO2: $('cd-mask-o-p2'), cdTxtO2: $('cd-txt-o-p2'),
      slotI2: $('slot-i-p2'), cdMaskI2: $('cd-mask-i-p2'), cdTxtI2: $('cd-txt-i-p2'),
      slotL2: $('slot-l-p2'), cdMaskL2: $('cd-mask-l-p2'), cdTxtL2: $('cd-txt-l-p2'),
      slotU2: $('slot-u-p2'), ultChg2: $('ult-chg-p2'), ultTxt2: $('ult-txt-p2'),
      combo1: $('combo-p1'), comboNum1: document.querySelector('#combo-p1 .combo-num'),
      combo2: $('combo-p2'), comboNum2: document.querySelector('#combo-p2 .combo-num'),
      btnPause: $('btn-pause'),
      btnAudioStatus: $('btn-audio-status'),
      iconAudioOff: $('icon-audio-off'),
      iconAudioOn: $('icon-audio-on'),
      audioStatusLabel: $('audio-status-label'),
      audioMeter: $('audio-meter'),
      meterBars: document.querySelectorAll('#audio-meter i'),
      btnAudioTest: $('btn-audio-test'),
      btnTouchToggle: $('btn-touch-toggle'),
      btnStart: $('btn-start'),
      diffBtns: document.querySelectorAll('#title-diff-strip .diff-btn'),
      hudP1: document.querySelector('.fighter-hud.p1'),
      hudP2: document.querySelector('.fighter-hud.p2'),
      sideTagP2: document.querySelector('.fighter-hud.p2 .side-tag'),
      nameP1: $('name-p1'),
      nameP2: $('name-p2'),
      iconL1: $('icon-l-p1'), iconU1: $('icon-u-p1'),
      iconL2: $('icon-l-p2'), iconU2: $('icon-u-p2'),
      rosterNameP1: $('roster-name-p1'), rosterSkillP1: $('roster-skill-p1'), rosterUltP1: $('roster-ult-p1'),
      rosterNameP2: $('roster-name-p2'), rosterSkillP2: $('roster-skill-p2'), rosterUltP2: $('roster-ult-p2'),
      rosterAltP2: $('roster-alt-p2'),
      picksP1: $('picks-p1'), picksP2: $('picks-p2'),
      btnP1Prev: $('btn-p1-prev'), btnP1Next: $('btn-p1-next'),
      btnP2Prev: $('btn-p2-prev'), btnP2Next: $('btn-p2-next'),
      btnSwapChars: $('btn-swap-chars'),
      btnBgmToggle: $('btn-bgm-toggle'), rngBgm: $('rng-bgm'),
      btnSfxToggle: $('btn-sfx-toggle'), rngSfx: $('rng-sfx'),
      btnPauseDiff: $('btn-pause-diff'), btnVfxMode: $('btn-vfx-mode'),
      btnShakeToggle: $('btn-shake-toggle'), btnAudioEngine: $('btn-audio-engine'),
      audioDiag: $('audio-diag'), btnPauseTest: $('btn-pause-test'), btnCopyDiag: $('btn-copy-diag'),
      btnResume: $('btn-resume'), btnRestart: $('btn-restart'), btnToTitle: $('btn-to-title'),
      resWinner: $('res-winner'), resScore: $('res-score'),
      resStat1: $('res-stat-p1'), resStat2: $('res-stat-p2'),
      btnRematch: $('btn-rematch'), btnResTitle: $('btn-res-title'),
      touchControls: $('touch-controls'),
      touchBtns: document.querySelectorAll('#touch-controls .t-btn'),
      tUltBtn: $('t-ult-btn'), tUltChg: $('t-ult-chg'), tUltTxt: $('t-ult-txt'),
      tGravBtn: $('t-grav-btn'), tCdMaskO: $('t-cd-mask-o'), tGravTxt: $('t-grav-txt'),
      tTpBtn: $('t-tp-btn'), tCdMaskI: $('t-cd-mask-i'), tTpTxt: $('t-tp-txt'),
      tRngBtn: $('t-rng-btn'), tCdMask: $('t-cd-mask'), tRngTxt: $('t-rng-txt'),
      toast: $('audio-toast')
    };
  }

  _resize() {
    this.dpr = clamp(window.devicePixelRatio || 1, 1, 2);
    this.canvas.width = Math.round(CONFIG.W * this.dpr);
    this.canvas.height = Math.round(CONFIG.H * this.dpr);
  }

  _bindEvents() {
    window.addEventListener('resize', () => this._resize());
    window.addEventListener('blur', () => {
      this.keys = {};
      this.touch = {};
      this.dom.touchBtns.forEach(b => b.classList.remove('pressed'));
    });

    const keyMap = {
      KeyW: 'up', ArrowUp: 'up',
      KeyA: 'left', ArrowLeft: 'left',
      KeyS: 'down', ArrowDown: 'down',
      KeyD: 'right', ArrowRight: 'right',
      KeyJ: 'block',
      KeyK: 'attack',
      KeyO: 'gravity',
      KeyI: 'teleport',
      KeyL: 'ranged',
      KeyU: 'ult'
    };

    window.addEventListener('keydown', e => {
      if (e.code === 'Escape') {
        if (this.mode === 'intro' || this.mode === 'fight' || this.mode === 'roundEnd') {
          e.preventDefault();
          this.togglePause();
        }
        return;
      }
      if ((e.code === 'Enter' || e.code === 'Space') && this.mode === 'title') {
        e.preventDefault();
        this.startMatch();
        return;
      }
      const act = keyMap[e.code];
      if (act) {
        if (e.code.startsWith('Arrow')) e.preventDefault();
        this.keys[act] = true;
      }
    });

    window.addEventListener('keyup', e => {
      const act = keyMap[e.code];
      if (act) this.keys[act] = false;
    });

    // 標題畫面（開始與選角）
    this.dom.btnStart.addEventListener('click', () => this.startMatch());
    const cycle = (side, delta) => {
      const n = CHARS.length;
      if (side === 0) this.selP1 = (this.selP1 + delta + n) % n;
      else this.selP2 = (this.selP2 + delta + n) % n;
      this._applySelection(true, side);
    };
    if (this.dom.btnP1Prev) this.dom.btnP1Prev.addEventListener('click', () => cycle(0, -1));
    if (this.dom.btnP1Next) this.dom.btnP1Next.addEventListener('click', () => cycle(0, 1));
    if (this.dom.btnP2Prev) this.dom.btnP2Prev.addEventListener('click', () => cycle(1, -1));
    if (this.dom.btnP2Next) this.dom.btnP2Next.addEventListener('click', () => cycle(1, 1));
    if (this.dom.btnSwapChars) {
      this.dom.btnSwapChars.addEventListener('click', () => {
        const tmp = this.selP1;
        this.selP1 = this.selP2;
        this.selP2 = tmp;
        this._applySelection(true, 'both');
      });
    }
    this.dom.diffBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        this.ai.diff = btn.dataset.diff || 'normal';
        this._syncDiffUi();
      });
    });

    // 功能列
    this.dom.btnPause.addEventListener('click', () => this.togglePause());
    this.dom.btnAudioStatus.addEventListener('click', () => {
      const on = this.audio.toggleMute();
      this.userExplicitMute = !on;
      this._syncAudioUi();
      this.showToast(on ? '音效已開啟' : '音效已靜音', false);
    });
    const runAudioTest = () => {
      this.userExplicitMute = false;
      this.audio.playTestTone(res => {
        this._syncAudioUi();
        this.showToast(res.msg, res.warn);
      });
    };
    this.dom.btnAudioTest.addEventListener('click', runAudioTest);
    this.dom.btnPauseTest.addEventListener('click', runAudioTest);
    this.dom.btnTouchToggle.addEventListener('click', () => {
      this.touchVisible = !this.touchVisible;
      this._syncTouchUi();
    });

    // 暫停選單
    this.dom.btnResume.addEventListener('click', () => this.togglePause(false));
    this.dom.btnRestart.addEventListener('click', () => {
      this.togglePause(false);
      this.startMatch();
    });
    this.dom.btnToTitle.addEventListener('click', () => this.returnToTitle());
    this.dom.btnRematch.addEventListener('click', () => this.startMatch());
    this.dom.btnResTitle.addEventListener('click', () => this.returnToTitle());

    this.dom.btnBgmToggle.addEventListener('click', () => {
      this.audio.setBgmOn(!this.audio.bgmOn);
      this._syncAudioUi();
    });
    this.dom.rngBgm.addEventListener('input', e => {
      this.audio.bgmVol = clamp(Number(e.target.value) / 100, 0, 1);
      this.audio.applyGains();
    });
    this.dom.btnSfxToggle.addEventListener('click', () => {
      this.audio.setSfxOn(!this.audio.sfxOn);
      this._syncAudioUi();
    });
    this.dom.rngSfx.addEventListener('input', e => {
      this.audio.sfxVol = clamp(Number(e.target.value) / 100, 0, 1);
      this.audio.applyGains();
    });
    this.dom.btnPauseDiff.addEventListener('click', () => {
      const idx = (DIFF_ORDER.indexOf(this.ai.diff) + 1) % DIFF_ORDER.length;
      this.ai.diff = DIFF_ORDER[idx];
      this._syncDiffUi();
    });
    this.dom.btnVfxMode.addEventListener('click', () => {
      this.vfx.extreme = !this.vfx.extreme;
      this.dom.btnVfxMode.textContent = this.vfx.extreme ? '極限' : '精簡';
      this.dom.btnVfxMode.classList.toggle('off', !this.vfx.extreme);
    });
    this.dom.btnShakeToggle.addEventListener('click', () => {
      this.vfx.shakeEnabled = !this.vfx.shakeEnabled;
      this.dom.btnShakeToggle.textContent = this.vfx.shakeEnabled ? '開啟' : '關閉';
      this.dom.btnShakeToggle.classList.toggle('off', !this.vfx.shakeEnabled);
    });
    this.dom.btnAudioEngine.addEventListener('click', () => {
      const order = ['auto', 'webaudio', 'wav'];
      const labels = { auto: '自動', webaudio: 'WebAudio', wav: 'WAV備援' };
      const next = order[(order.indexOf(this.audio.mode) + 1) % order.length];
      this.audio.setMode(next);
      this.dom.btnAudioEngine.textContent = labels[next];
      this._syncAudioUi();
    });
    if (this.dom.btnBanterToggle) {
      this.dom.btnBanterToggle.addEventListener('click', () => {
        this.banter.enabled = !this.banter.enabled;
        if (!this.banter.enabled) this.banter.clear();
        this._syncBanterUi();
      });
    }
    if (this.dom.btnGeminiSave && this.dom.inpGeminiKey) {
      this.dom.btnGeminiSave.addEventListener('click', () => {
        const has = this.banter.setApiKey(this.dom.inpGeminiKey.value);
        this.dom.inpGeminiKey.value = '';
        this._syncBanterUi();
        this.showToast(has ? '已儲存 Gemini API Key（僅存於本機）' : '已切換回離線語法引擎', false);
      });
    }
    if (this.dom.btnGeminiClear) {
      this.dom.btnGeminiClear.addEventListener('click', () => {
        this.banter.setApiKey('');
        if (this.dom.inpGeminiKey) this.dom.inpGeminiKey.value = '';
        this._syncBanterUi();
        this.showToast('已清除 API Key，改用離線語法引擎', false);
      });
    }

    this.dom.btnCopyDiag.addEventListener('click', () => {
      const text = this.audio.getDiag();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(
          () => this.showToast('已複製音訊診斷資訊', false),
          () => this.showToast('複製失敗，請手動選取', true)
        );
      } else {
        this.showToast(text, false);
      }
    });

    // 虛擬觸控按鍵（Pointer Events 支援多指）
    this.dom.touchBtns.forEach(btn => {
      const key = btn.dataset.key;
      const down = e => {
        e.preventDefault();
        if (btn.setPointerCapture && e.pointerId != null) {
          try { btn.setPointerCapture(e.pointerId); } catch (_) {}
        }
        this.touch[key] = true;
        btn.classList.add('pressed');
      };
      const up = e => {
        e.preventDefault();
        this.touch[key] = false;
        btn.classList.remove('pressed');
      };
      btn.addEventListener('pointerdown', down);
      btn.addEventListener('pointerup', up);
      btn.addEventListener('pointercancel', up);
      btn.addEventListener('lostpointercapture', up);
    });
  }

  showToast(msg, warn = false) {
    const el = this.dom.toast;
    if (!el) return;
    el.textContent = msg;
    el.classList.toggle('warn', Boolean(warn));
    el.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => el.classList.remove('show'), 2800);
  }

  showBanner(main, sub = '', isKo = false, dur = 0) {
    this.dom.bannerMain.textContent = main;
    this.dom.bannerSub.textContent = sub;
    this.dom.banner.classList.toggle('ko', Boolean(isKo));
    this.dom.banner.classList.add('show');
    clearTimeout(this.bannerTimer);
    if (dur > 0) {
      this.bannerTimer = setTimeout(() => this.hideBanner(), dur * 1000);
    }
  }

  hideBanner() {
    clearTimeout(this.bannerTimer);
    this.dom.banner.classList.remove('show');
  }

  _buildCharPickers() {
    const makeList = (container, side) => {
      if (!container) return;
      container.innerHTML = '';
      CHARS.forEach((ch, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pick-chip';
        btn.dataset.charId = String(idx);

        const cv = document.createElement('canvas');
        cv.width = 48; cv.height = 48;
        const cctx = cv.getContext('2d');
        cctx.save();
        const cSc = (ch.id === 2 || ch.id === 3 || ch.id === 4) ? 0.78 : 0.82;
        cctx.translate(24, (ch.id === 2 || ch.id === 3 || ch.id === 4) ? 29 : 28);
        cctx.scale(side === 1 ? -cSc : cSc, cSc);
        drawHead(cctx, ch, 'idle', 0, 1, false);
        cctx.restore();

        const lbl = document.createElement('span');
        lbl.textContent = ch.name;
        btn.appendChild(cv);
        btn.appendChild(lbl);
        btn.addEventListener('click', () => {
          const changed = (side === 0 ? this.selP1 : this.selP2) !== idx;
          if (side === 0) this.selP1 = idx;
          else this.selP2 = idx;
          if (changed) this._applySelection(true, side);
        });
        container.appendChild(btn);
      });
    };
    makeList(this.dom.picksP1, 0);
    makeList(this.dom.picksP2, 1);
  }

  _setSkillIcons(charId, iconL, iconU) {
    if (iconL) {
      iconL.setAttribute('fill', 'currentColor');
      iconL.removeAttribute('stroke');
      iconL.innerHTML = charId === 0
        ? '<path d="M13.5 2C14 7 9.5 8.5 11 13c1-1.5 2.5-2 3-4 2.5 2 3.5 5 2 8.2C14.8 19.8 12.2 21.5 9.5 21c-3.5-.6-5.5-4-4.2-7.8C6.6 9.3 10.5 7 13.5 2z"/>'
        : charId === 2
          ? '<path d="M10 3a11 11 0 0 1 0 18 7.5 7.5 0 0 0 0-18z"/><path d="M4.5 7.5c2 2.2 2 6.8 0 9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'
        : charId === 3
          ? '<path d="M12 2a7 7 0 0 0-7 7v11l3.5-2.5L12 20l3.5-2.5L19 20V9a7 7 0 0 0-7-7zm-2.5 8a1.2 1.2 0 1 1 0-2.4 1.2 1.2 0 0 1 0 2.4zm5 0a1.2 1.2 0 1 1 0-2.4 1.2 1.2 0 0 1 0 2.4z"/>'
        : charId === 4
          ? '<path d="M12 3c2.2 2.8 3.2 5.4 3.2 7.8 0 2.2-1.4 4-3.2 4.8-1.8-.8-3.2-2.6-3.2-4.8C8.8 8.4 9.8 5.8 12 3zm-6.5 7.5c2.2.8 3.8 2.4 4.3 4.8-2.4.4-4.8-.6-6.3-2.5.4-.9 1.1-1.7 2-2.3zm13 0c.9.6 1.6 1.4 2 2.3-1.5 1.9-3.9 2.9-6.3 2.5.5-2.4 2.1-4 4.3-4.8zM5 18.5c2.2-1 4.6-1.3 7-1 2.4-.3 4.8 0 7 1-2.2 1.6-4.6 2.3-7 2.3s-4.8-.7-7-2.3z"/>'
          : '<path d="M21 2 10.6 10.6l2.6 1L3 22l10.4-8.6-2.6-1L21 2z"/><path d="M18.8 10.2 21.5 9M5.2 13.8 2.5 15M14.2 4.6 15.2 2.2M9.8 19.4 8.8 21.8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>';
    }
    if (iconU) {
      iconU.setAttribute('fill', 'none');
      iconU.setAttribute('stroke', 'currentColor');
      iconU.setAttribute('stroke-width', '2.8');
      iconU.setAttribute('stroke-linecap', 'square');
      iconU.innerHTML = charId === 0
        ? '<polyline points="8 7 3 12 8 17"/><polyline points="16 7 21 12 16 17"/><line x1="14" y1="5" x2="10" y2="19"/>'
        : charId === 2
          ? '<line x1="12" y1="3" x2="12" y2="19"/><line x1="9" y1="15" x2="15" y2="15"/><line x1="6" y1="6" x2="8" y2="19"/><line x1="18" y1="6" x2="16" y2="19"/>'
        : charId === 3
          ? '<path d="M5 6c1-2 2-3 2-3s1 2 2 3h6c1-1 2-3 2-3s1 1 2 3v6a7 7 0 0 1-14 0V6z"/><circle cx="9.5" cy="11" r="1"/><circle cx="14.5" cy="11" r="1"/>'
        : charId === 4
          ? '<path d="M7 12V6a1 1 0 0 1 2 0v4m0-5V4a1 1 0 0 1 2 0v6m0-5V4.5a1 1 0 0 1 2 0V10m0-3.5a1 1 0 0 1 2 0V13a5 5 0 0 1-5 5H9a4 4 0 0 1-4-4v-2a1 1 0 0 1 2 0z"/><circle cx="11" cy="14" r="1.2" fill="currentColor"/>'
          : '<polyline points="4 6 11 12 4 18"/><line x1="12" y1="18" x2="20" y2="18"/>';
    }
  }

  _applySelection(withFx = false, who = 'both') {
    const mirror = this.selP1 === this.selP2;
    this.p1.setCharacter(this.selP1, false);
    this.p2.setCharacter(this.selP2, mirror);

    const d = this.dom;
    const c1 = this.p1.ch;
    const c2 = this.p2.ch;

    // 標題畫面選角卡資訊
    if (d.rosterNameP1) d.rosterNameP1.textContent = c1.name;
    if (d.rosterSkillP1) d.rosterSkillP1.textContent = `遠程：${c1.rangedName}`;
    if (d.rosterUltP1) d.rosterUltP1.textContent = `奧義：${c1.ultName}`;
    if (d.rosterNameP2) d.rosterNameP2.textContent = c2.name;
    if (d.rosterSkillP2) d.rosterSkillP2.textContent = `遠程：${c2.rangedName}`;
    if (d.rosterUltP2) d.rosterUltP2.textContent = `奧義：${c2.ultName}`;
    if (d.rosterAltP2) d.rosterAltP2.classList.toggle('hidden', !mirror);

    // 選中狀態按鈕
    if (d.picksP1) {
      d.picksP1.querySelectorAll('.pick-chip').forEach(b => b.classList.toggle('active', Number(b.dataset.charId) === this.selP1));
    }
    if (d.picksP2) {
      d.picksP2.querySelectorAll('.pick-chip').forEach(b => b.classList.toggle('active', Number(b.dataset.charId) === this.selP2));
    }

    // 同步戰鬥 HUD 名稱、技能提示、圖示與頭像能量底色
    if (d.nameP1) d.nameP1.textContent = c1.name;
    if (d.nameP2) d.nameP2.textContent = c2.name;
    if (d.slotL1) d.slotL1.title = `L ${c1.rangedName}`;
    if (d.slotU1) d.slotU1.title = `U ${c1.ultName}`;
    if (d.slotL2) d.slotL2.title = `L ${c2.rangedName}`;
    if (d.slotU2) d.slotU2.title = `U ${c2.ultName}`;
    this._setSkillIcons(this.selP1, d.iconL1, d.iconU1);
    this._setSkillIcons(this.selP2, d.iconL2, d.iconU2);

    if (d.hudP1) {
      d.hudP1.classList.toggle('theme-red', this.p1.pal.name === 'red');
      d.hudP1.classList.toggle('theme-blue', this.p1.pal.name === 'blue');
      d.hudP1.classList.toggle('theme-green', this.p1.pal.name === 'green');
      d.hudP1.classList.toggle('theme-purple', this.p1.pal.name === 'purple');
      d.hudP1.classList.toggle('theme-gold', this.p1.pal.name === 'gold');
    }
    if (d.hudP2) {
      d.hudP2.classList.toggle('theme-red', this.p2.pal.name === 'red');
      d.hudP2.classList.toggle('theme-blue', this.p2.pal.name === 'blue');
      d.hudP2.classList.toggle('theme-green', this.p2.pal.name === 'green');
      d.hudP2.classList.toggle('theme-purple', this.p2.pal.name === 'purple');
      d.hudP2.classList.toggle('theme-gold', this.p2.pal.name === 'gold');
    }

    if (withFx) {
      const pop = f => {
        f.scaleX = 1.14;
        f.scaleY = 0.86;
        this.vfx.spawnRing(f.x, f.y - 105, 16, 130, f.pal.hot, 0.24, 9);
      };
      if (who === 0 || who === 'both') pop(this.p1);
      if (who === 1 || who === 'both') pop(this.p2);
      this.audio.playSfx('block');
    }
    this._drawPortraits();
  }

  _syncDiffUi() {
    const isDummy = this.ai.diff === 'dummy';
    this.dom.diffBtns.forEach(b => b.classList.toggle('active', b.dataset.diff === this.ai.diff));
    this.dom.btnPauseDiff.textContent = DIFF_LABELS[this.ai.diff] || this.ai.diff;
    if (this.dom.hud) this.dom.hud.classList.toggle('dummy-mode', isDummy);
    if (this.dom.sideTagP2) this.dom.sideTagP2.textContent = isDummy ? 'DUMMY' : 'CPU';
    if (this.p2) {
      this.p2.infiniteHp = isDummy;
      if (isDummy) {
        this.p2.hp = CONFIG.MAX_HP;
        if (this.p2.state === 'ko') {
          this.p2.state = 'idle';
          this.p2.stateTime = 0;
        }
      }
    }
    if (this.dom.timerRound) {
      this.dom.timerRound.textContent = isDummy ? 'TRAINING' : `ROUND ${this.round}`;
    }
    if (isDummy && this.mode === 'roundEnd') {
      this.startRound(false);
    }
  }

  _resetBanterStats() {
    this.bStats = {
      p1ProjTimes: [],
      p1JumpTimes: [],
      p1BlockTimer: 0,
      idleTimer: 0,
      p2AwakenSpoken: false,
      p2HadBigLead: false,
      p2LeadSpoken: false,
      comebackSpoken: false,
      p1ComboMark: 0,
      p2ComboMark: 0
    };
  }

  _say(event, extra = {}) {
    if (!this.banter) return false;
    return this.banter.trigger(event, this.worldTime, {
      isDummy: this.ai.diff === 'dummy',
      charId: this.p2.charId,
      meName: this.p2.ch.name,
      playerName: this.p1.ch.name,
      hpMe: this.p2.hp,
      hpFoe: this.p1.hp,
      spam: this.bStats ? this.bStats.p1ProjTimes.length : 0,
      ...extra
    });
  }

  _syncBanterUi() {
    const d = this.dom;
    if (d.btnBanterToggle) {
      d.btnBanterToggle.textContent = this.banter.enabled ? '開啟' : '關閉';
      d.btnBanterToggle.classList.toggle('off', !this.banter.enabled);
    }
    if (d.banterStatus) {
      d.banterStatus.textContent = this.banter.enabled ? this.banter.aiStatus : '已關閉';
    }
  }

  _syncTouchUi() {
    const show = this.touchVisible && (this.mode === 'intro' || this.mode === 'fight' || this.mode === 'roundEnd');
    this.dom.touchControls.classList.toggle('hidden', !show);
  }

  _syncAudioUi() {
    const muted = this.audio.muted || !this.audio.unlocked;
    this.dom.btnAudioStatus.classList.toggle('muted-alert', muted);
    this.dom.iconAudioOff.classList.toggle('hidden', !muted);
    this.dom.iconAudioOn.classList.toggle('hidden', muted);
    this.dom.audioStatusLabel.textContent = muted ? '開啟聲音' : '聲音中';
    this.dom.audioMeter.classList.toggle('hidden', muted);

    this.dom.btnBgmToggle.textContent = this.audio.bgmOn ? '開啟' : '關閉';
    this.dom.btnBgmToggle.classList.toggle('off', !this.audio.bgmOn);
    this.dom.btnSfxToggle.textContent = this.audio.sfxOn ? '開啟' : '關閉';
    this.dom.btnSfxToggle.classList.toggle('off', !this.audio.sfxOn);
    if (this.dom.audioDiag) this.dom.audioDiag.textContent = this.audio.getDiag();
  }

  startMatch() {
    if (!this.userExplicitMute) {
      this.audio.muted = false;
      this.audio.unlock();
      this.audio.startBgm();
    } else {
      this.audio.unlock();
    }
    this._syncAudioUi();

    this.p1.wins = 0;
    this.p2.wins = 0;
    this.p1.maxCombo = 0;
    this.p2.maxCombo = 0;
    this.round = 1;
    this.paused = false;

    this.dom.titleOverlay.classList.add('hidden');
    this.dom.resultOverlay.classList.add('hidden');
    this.dom.pauseOverlay.classList.add('hidden');
    this.dom.hud.classList.remove('title-mode');

    this.startRound(true);
  }

  startRound(resetEnergy = false) {
    this.mode = 'intro';
    this.phaseTimer = 1.55;
    this.introFightShown = false;
    this.roundTimer = CONFIG.ROUND_TIME;
    this.hitstop = 0;
    this.projectiles.length = 0;
    this.stage.resetRound();
    this.vfx.resetRound();
    this.ult.reset();
    this.ai.reset();
    this.banter.clear();
    this._resetBanterStats();
    this.audio.setDuck(false);
    this.audio.setFast(false);

    const isDummy = this.ai.diff === 'dummy';
    if (isDummy) {
      this.round = 1;
      this.p1.wins = 0;
      this.p2.wins = 0;
    }

    const mirror = this.selP1 === this.selP2;
    this.p1.setCharacter(this.selP1, false);
    this.p2.setCharacter(this.selP2, mirror);
    this.p2.infiniteHp = isDummy;
    this.p1.reset(380, 1, resetEnergy);
    this.p2.reset(900, -1, resetEnergy);

    this.camX = CONFIG.W / 2;
    this.camY = CONFIG.H / 2;
    this.camZoom = 1;

    this.dom.timerRound.textContent = isDummy ? 'TRAINING' : `ROUND ${this.round}`;
    this._syncDiffUi();
    this._syncTouchUi();
    this._syncHud();
    this._drawPortraits();
    if (isDummy) {
      this.showBanner('TRAINING', '練習模式・無限血量', false);
    } else {
      this.showBanner(`ROUND ${this.round}`, 'NCU CSIE ARENA', false);
      const isFinal = this.p1.wins === CONFIG.WINS_NEEDED - 1 && this.p2.wins === CONFIG.WINS_NEEDED - 1;
      const ev = isFinal ? 'intro_final' : (this.selP1 === this.selP2 ? 'intro_mirror' : 'intro');
      this._say(ev);
    }
    this.audio.playChime('round');
  }

  returnToTitle() {
    this.paused = false;
    this.mode = 'title';
    this.ult.reset();
    this.banter.clear();
    this.projectiles.length = 0;
    this.vfx.resetRound();
    this.stage.resetRound();
    this.audio.setDuck(false);
    this.audio.setFast(false);
    this.audio.stopBgm();
    this.hideBanner();

    this.p1.reset(360, 1, true);
    this.p2.reset(920, -1, true);
    this._applySelection(false);

    this.dom.pauseOverlay.classList.add('hidden');
    this.dom.resultOverlay.classList.add('hidden');
    this.dom.titleOverlay.classList.remove('hidden');
    this.dom.hud.classList.add('title-mode');
    this._syncTouchUi();
    this._syncAudioUi();
  }

  togglePause(force) {
    const next = typeof force === 'boolean' ? force : !this.paused;
    this.paused = next;
    this.dom.pauseOverlay.classList.toggle('hidden', !next);
    if (next) {
      this._syncAudioUi();
      this._syncBanterUi();
    }
  }

  _readP1Input() {
    const inp = emptyInput();
    inp.left = Boolean(this.keys.left || this.touch.left);
    inp.right = Boolean(this.keys.right || this.touch.right);
    inp.up = Boolean(this.keys.up || this.touch.up);
    inp.down = Boolean(this.keys.down || this.touch.down);
    inp.block = Boolean(this.keys.block || this.touch.block);
    inp.attack = Boolean(this.keys.attack || this.touch.attack);
    inp.ranged = Boolean(this.keys.ranged || this.touch.ranged);
    inp.teleport = Boolean(this.keys.teleport || this.touch.teleport);
    inp.gravity = Boolean(this.keys.gravity || this.touch.gravity);
    inp.ult = Boolean(this.keys.ult || this.touch.ult);

    inp.upPressed = inp.up && !this.prevBtns.up;
    inp.attackPressed = inp.attack && !this.prevBtns.attack;
    inp.rangedPressed = inp.ranged && !this.prevBtns.ranged;
    inp.teleportPressed = inp.teleport && !this.prevBtns.teleport;
    inp.gravityPressed = inp.gravity && !this.prevBtns.gravity;
    inp.ultPressed = inp.ult && !this.prevBtns.ult;

    this.prevBtns.up = inp.up;
    this.prevBtns.attack = inp.attack;
    this.prevBtns.ranged = inp.ranged;
    this.prevBtns.teleport = inp.teleport;
    this.prevBtns.gravity = inp.gravity;
    this.prevBtns.ult = inp.ult;
    return inp;
  }

  _endRound(reason) {
    if (this.mode !== 'fight' || this.ai.diff === 'dummy') return;
    this.mode = 'roundEnd';
    this.phaseTimer = 2.15;
    this.projectiles.length = 0;
    this.audio.setDuck(false);

    let main = 'K.O.!';
    let sub = '';
    if (this.p1.hp <= 0 && this.p2.hp <= 0) {
      main = 'DOUBLE K.O.';
      sub = '平手！';
      this.p1.wins = Math.min(CONFIG.WINS_NEEDED - 1, this.p1.wins + 1);
      this.p2.wins = Math.min(CONFIG.WINS_NEEDED - 1, this.p2.wins + 1);
    } else if (this.p2.hp <= 0 || (reason === 'time' && this.p1.hp > this.p2.hp)) {
      this.p1.wins += 1;
      this.p1.state = 'win';
      main = reason === 'time' ? 'TIME UP' : 'K.O.!';
      sub = `${this.p1.ch.name}${this.selP1 === this.selP2 ? ' (P1)' : ''} 獲勝！`;
      this._say('lose_round');
    } else if (this.p1.hp <= 0 || (reason === 'time' && this.p2.hp > this.p1.hp)) {
      this.p2.wins += 1;
      this.p2.state = 'win';
      main = reason === 'time' ? 'TIME UP' : 'K.O.!';
      sub = `${this.p2.ch.name}${this.selP1 === this.selP2 ? ' (CPU)' : ''} 獲勝！`;
      this._say('win_round');
    } else {
      main = 'DRAW';
      sub = '時間到・平手';
    }

    this.showBanner(main, sub, true);
    this.audio.playChime('ko');
    this.vfx.addShake(20, 0, 12);
    this.vfx.flash = 0.6;
    this.vfx.flashColor = '#ffffff';
    this._syncHud();
  }

  _showMatchOver() {
    this.mode = 'matchOver';
    this.hideBanner();
    this.banter.clear();
    this._syncTouchUi();
    const p1Won = this.p1.wins >= this.p2.wins;
    this.dom.resultPanel.classList.toggle('win-p1', p1Won);
    this.dom.resultPanel.classList.toggle('win-p2', !p1Won);
    const winTag = this.selP1 === this.selP2 ? (p1Won ? ' (P1)' : ' (CPU)') : '';
    this.dom.resWinner.textContent = `${p1Won ? this.p1.ch.name : this.p2.ch.name}${winTag} 獲勝！`;
    this.dom.resScore.textContent = `${this.p1.wins} - ${this.p2.wins}`;
    this.dom.resStat1.textContent = `P1 最高連段：${this.p1.maxCombo}`;
    this.dom.resStat2.textContent = `CPU 最高連段：${this.p2.maxCombo}`;
    this.dom.resultOverlay.classList.remove('hidden');
    this.audio.playChime('win');
  }

  _step(dt) {
    this.worldTime += dt;
    this.vfx.update(dt);

    // 標題畫面：僅更新角色待機呼吸
    if (this.mode === 'title') {
      this.p1.animTime += dt;
      this.p2.animTime += dt;
      this.p1.hairSway = Math.sin(this.worldTime * 3.5) * 0.35;
      this.p2.hairSway = Math.sin(this.worldTime * 3.5 + 1.4) * 0.35;
      this.p1.scaleX = lerp(this.p1.scaleX, 1, clamp(dt * 14, 0, 1));
      this.p1.scaleY = lerp(this.p1.scaleY, 1, clamp(dt * 14, 0, 1));
      this.p2.scaleX = lerp(this.p2.scaleX, 1, clamp(dt * 14, 0, 1));
      this.p2.scaleY = lerp(this.p2.scaleY, 1, clamp(dt * 14, 0, 1));
      this.p1.updateIdleCloth(dt);
      this.p2.updateIdleCloth(dt);
      return;
    }

    // 更新台詞顯示倒數（頓幀期間也照常計時）
    this.banter.update(dt);

    // 頓幀凍結（保留 VFX 與震動）
    if (this.hitstop > 0) {
      this.hitstop = Math.max(0, this.hitstop - dt);
      return;
    }

    // 大招演出獨佔更新
    if (this.ult.active) {
      this.ult.update(dt, this.canvas, this.audio, this.vfx, this.stage);
      this.p1.animTime += dt;
      this.p2.animTime += dt;
      this.p1.updateIdleCloth(dt);
      this.p2.updateIdleCloth(dt);
      if (this.p1.hitFlash > 0) this.p1.hitFlash = Math.max(0, this.p1.hitFlash - dt);
      if (this.p2.hitFlash > 0) this.p2.hitFlash = Math.max(0, this.p2.hitFlash - dt);
      this._updateCamera(dt);
      if (!this.ult.active && this.ai.diff !== 'dummy' && (this.p1.hp <= 0 || this.p2.hp <= 0)) {
        this._endRound('ko');
      }
      return;
    }

    // 回合階段推進
    if (this.mode === 'intro') {
      this.phaseTimer -= dt;
      if (!this.introFightShown && this.phaseTimer <= 0.65) {
        this.introFightShown = true;
        this.showBanner('FIGHT!', '', false, 0.58);
        this.audio.playChime('fight');
      }
      if (this.phaseTimer <= 0) {
        this.mode = 'fight';
        this.hideBanner();
      }
    } else if (this.mode === 'fight') {
      if (this.ai.diff !== 'dummy') {
        this.roundTimer = Math.max(0, this.roundTimer - dt);
        if (this.roundTimer <= 0) {
          this._endRound('time');
        }
      }
    } else if (this.mode === 'roundEnd') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        if (this.ai.diff === 'dummy') {
          this.startRound(false);
        } else if (this.p1.wins >= CONFIG.WINS_NEEDED || this.p2.wins >= CONFIG.WINS_NEEDED) {
          this._showMatchOver();
        } else {
          this.round += 1;
          this.startRound(false);
        }
        return;
      }
    }

    const canAct = this.mode === 'fight';
    const inp1 = canAct ? this._readP1Input() : emptyInput();
    const inp2 = canAct ? this.ai.update(dt, this.p2, this.p1, this.projectiles) : emptyInput();

    const callbacks = {
      audio: this.audio,
      vfx: this.vfx,
      stage: this.stage,
      onHitstop: sec => { this.hitstop = Math.max(this.hitstop, sec); },
      onSpawnProj: owner => {
        const kind = owner.ch.projKind || (owner.charId === 0 ? 'fireball' : owner.charId === 2 ? 'swordqi' : owner.charId === 3 ? 'spirit' : owner.charId === 4 ? 'lotus' : 'blade');
        const px = owner.x + owner.facing * 68;
        const py = owner.y - 122;
        this.projectiles.push(new Projectile(owner, px, py, owner.facing, kind));
        if (kind === 'blade') {
          this.vfx.spawnRift(px, py, Math.PI * 0.5 - owner.facing * 0.24, 145, owner.pal, '', 0.24);
          this.vfx.spawnRing(px, py, 10, 74, owner.pal.hot, 0.16, 6);
        } else if (kind === 'swordqi') {
          const f = owner.facing;
          this.vfx.spawnSlash(px - f * 18, py, 92, 46, f > 0 ? -1.15 : Math.PI - 0.85, f > 0 ? 0.85 : Math.PI + 1.15, 18, owner.pal, 0.16);
          this.vfx.spawnRing(px, py, 8, 66, owner.pal.mid, 0.15, 5);
        } else if (kind === 'spirit') {
          this.vfx.spawnRing(px, py, 10, 74, owner.pal.mid, 0.18, 6);
          this.vfx.spawnCloud(px - owner.facing * 12, py, owner.facing * 90, 0, 22, owner.pal, 0.24, false);
        } else if (kind === 'lotus') {
          this.vfx.spawnRing(px, py, 10, 82, owner.pal.hot, 0.2, 7);
          this.vfx.spawnCloud(px - owner.facing * 10, py, owner.facing * 80, 0, 20, owner.pal, 0.22, false);
        }
        if (owner.id === 0) {
          this.bStats.idleTimer = 0;
          const now = this.worldTime;
          this.bStats.p1ProjTimes.push(now);
          this.bStats.p1ProjTimes = this.bStats.p1ProjTimes.filter(t => now - t <= 4.2);
          if (this.bStats.p1ProjTimes.length >= 3) {
            this._say('taunt_spam_proj', { spam: this.bStats.p1ProjTimes.length, chance: 0.72 });
          }
        }
      },
      onSpawnGravity: owner => {
        const px = owner.x + owner.facing * 68;
        const py = owner.y - 122;
        this.projectiles.push(new Projectile(owner, px, py, owner.facing, 'gravity'));
        this.vfx.spawnRing(px, py, 12, 76, '#a78bfa', 0.2, 7);
        if (owner.id === 0) this.bStats.idleTimer = 0;
      },
      onTeleport: (who, oldX, newX) => {
        if (who.id !== 0) return;
        this.bStats.idleTimer = 0;
        const crossed = Math.sign(oldX - this.p2.x) !== Math.sign(newX - this.p2.x);
        const dodgedProj = this.projectiles.some(pr => pr.alive && pr.id === 1 && Math.abs(pr.x - oldX) < 230);
        if (crossed || dodgedProj) {
          this._say('surprise_dodge', { chance: crossed ? 0.85 : 0.7 });
        }
      },
      onDoubleJump: who => {
        if (who.id !== 0) return;
        this.bStats.idleTimer = 0;
        const now = this.worldTime;
        this.bStats.p1JumpTimes.push(now);
        this.bStats.p1JumpTimes = this.bStats.p1JumpTimes.filter(t => now - t <= 4.5);
        const dodgedProj = this.projectiles.some(pr => pr.alive && pr.id === 1 && Math.abs(pr.x - who.x) < 220);
        if (dodgedProj) {
          this._say('surprise_dodge', { chance: 0.65 });
        } else if (this.bStats.p1JumpTimes.length >= 4) {
          this._say('taunt_spam_jump', { chance: 0.65 });
        }
      },
      onHit: ev => {
        this.bStats.idleTimer = 0;
        const { defender, attacker, blocked, guardBreak, blackSpark, heavy } = ev;
        if (this.ai.diff === 'dummy') {
          if (defender.id === 1 && !blocked) this._say('dummy_hit', { chance: 0.48 });
          return;
        }
        if (defender.id === 1) {
          if (blocked) {
            if (guardBreak) this._say('surprise_guardbreak');
            else this._say('taunt_block', { chance: 0.42 });
          } else {
            if (blackSpark) this._say('surprise_blackspark', { chance: 0.9 });
            else if (attacker && attacker.comboCount >= 3 && attacker.comboCount > this.bStats.p1ComboMark) {
              this.bStats.p1ComboMark = attacker.comboCount;
              this._say('surprise_combo', { combo: attacker.comboCount, chance: 0.82 });
            } else if (heavy) {
              this._say('surprise_heavy', { chance: 0.55 });
            }
          }
        } else if (defender.id === 0) {
          if (blocked) {
            if (guardBreak) this._say('taunt_guardbreak');
          } else {
            if (blackSpark) this._say('taunt_blackspark', { chance: 0.9 });
            else if (attacker && attacker.comboCount >= 3 && attacker.comboCount > this.bStats.p2ComboMark) {
              this.bStats.p2ComboMark = attacker.comboCount;
              this._say('taunt_combo', { combo: attacker.comboCount, chance: 0.85 });
            } else if (heavy) {
              this._say('taunt_heavy', { chance: 0.6 });
            }
          }
        }
      },
      onStartUlt: caster => {
        const target = caster.id === 0 ? this.p2 : this.p1;
        this.projectiles.length = 0;
        const ok = this.ult.start(caster, target, this.audio, this.vfx);
        if (ok) {
          if (caster.id === 0) this._say('surprise_player_ult');
          else this._say('taunt_cpu_ult');
        }
        return ok;
      }
    };

    this.p1.update(dt, inp1, this.p2, canAct, callbacks);
    this.p2.update(dt, inp2, this.p1, canAct, callbacks);

    // 若剛剛觸發大招則本幀不處理碰撞
    if (this.ult.active) return;

    // 練習木樁維持無限血量
    if (this.ai.diff === 'dummy') {
      this.p2.hp = CONFIG.MAX_HP;
    }

    // 雙人身體推擠（防止重疊穿模）
    if (Math.abs(this.p1.y - this.p2.y) < 120) {
      const dx = this.p2.x - this.p1.x;
      const minDist = CONFIG.PUSH_RADIUS * 2;
      const absD = Math.abs(dx);
      if (absD < minDist) {
        const push = (minDist - absD) * 0.5;
        const sign = dx >= 0 ? 1 : -1;
        this.p1.x = clamp(this.p1.x - sign * push, CONFIG.STAGE_PAD, CONFIG.W - CONFIG.STAGE_PAD);
        this.p2.x = clamp(this.p2.x + sign * push, CONFIG.STAGE_PAD, CONFIG.W - CONFIG.STAGE_PAD);
      }
    }

    // 近戰命中判定
    if (this.mode === 'fight') {
      this._checkMelee(this.p1, this.p2, callbacks);
      this._checkMelee(this.p2, this.p1, callbacks);
    }

    // 投射物更新、對撞 CLASH 與命中
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.update(dt, this.vfx);
      if (!pr.alive) {
        this.projectiles.splice(i, 1);
        continue;
      }
      // 已吸住敵人的重力球不再參與互撞或重複命中
      if (pr.trapped) continue;

      // 投射物互撞（重力球可吞噬普通遠程波，僅在兩顆重力球相撞時抵銷）
      let clashed = false;
      for (let j = i - 1; j >= 0; j--) {
        const other = this.projectiles[j];
        if (other.alive && !other.trapped && other.id !== pr.id && Math.hypot(pr.x - other.x, pr.y - other.y) < pr.radius + other.radius) {
          const cx = (pr.x + other.x) * 0.5;
          const cy = (pr.y + other.y) * 0.5;
          if (pr.kind === 'gravity' && other.kind !== 'gravity') {
            other.alive = false;
            this.vfx.spawnRing(cx, cy, 12, 92, '#a78bfa', 0.2, 8);
            continue;
          }
          if (other.kind === 'gravity' && pr.kind !== 'gravity') {
            pr.alive = false;
            clashed = true;
            this.vfx.spawnRing(cx, cy, 12, 92, '#a78bfa', 0.2, 8);
            break;
          }
          pr.alive = false;
          other.alive = false;
          clashed = true;
          this.audio.playSfx('clash');
          this.vfx.burstHit(cx, cy, pr.pal, true, false, pr.dir);
          this.vfx.burstHit(cx, cy, other.pal, true, false, other.dir);
          this.vfx.spawnRing(cx, cy, 16, 210, '#fef08a', 0.3, 14);
          this.vfx.spawnCallout(cx, cy - 42, 'CLASH!', '#fef08a', 34);
          this.vfx.addShake(16, 0, 8);
          this._say('clash', { chance: 0.72 });
          this.hitstop = Math.max(this.hitstop, 0.085);
          break;
        }
      }
      if (clashed) {
        this.projectiles.splice(i, 1);
        continue;
      }

      // 命中對手
      if (this.mode === 'fight') {
        const target = pr.id === 0 ? this.p2 : this.p1;
        if (rectsOverlap(pr.getBounds(), target.getHurtbox())) {
          const isGrav = pr.kind === 'gravity';
          const mv = isGrav ? CONFIG.MOVES.gravity : CONFIG.MOVES.ranged;
          const hit = target.receiveHit({
            ...mv, dir: pr.dir, hitX: pr.x, hitY: pr.y, key: isGrav ? 'gravity' : 'ranged', blackSpark: false
          }, pr.owner, callbacks);
          if (hit) {
            if (isGrav && target.gravityHold > 0 && target.state !== 'ko') {
              // 命中未格擋：重力球原地展開並將敵人吸住硬控 1 秒
              pr.trapped = target;
              pr.trapTimer = CONFIG.GRAVITY_HOLD_TIME;
              pr.trapMax = CONFIG.GRAVITY_HOLD_TIME;
              pr.vx = 0;
              pr.x = clamp(target.x, CONFIG.STAGE_PAD + 20, CONFIG.W - CONFIG.STAGE_PAD - 20);
              pr.y = clamp(pr.y, 240, CONFIG.GROUND_Y - 120);
              target.gravityX = pr.x;
              target.gravityY = pr.y;
              this.audio.playSfx('gravityTrap');
              this.vfx.spawnRing(pr.x, pr.y, 16, 150, '#8b5cf6', 0.28, 12);
              this.vfx.spawnCallout(pr.x, pr.y - 72, 'GRAVITY!', '#c4b5fd', 28);
            } else {
              if (pr.kind === 'blade') {
                this.vfx.spawnRift(pr.x, pr.y, Math.PI * 0.5 - pr.dir * 0.36 + rand(-0.2, 0.2), 165, pr.pal, '', 0.34);
                this.vfx.spawnRift(pr.x, pr.y, pr.dir * 0.38 + rand(-0.2, 0.2), 105, pr.pal, '', 0.26);
              } else if (pr.kind === 'swordqi') {
                this.vfx.spawnSlash(pr.x, pr.y, 82, 34, -0.9, 1.0, 16, pr.pal, 0.18);
                this.vfx.spawnRift(pr.x, pr.y, Math.PI * 0.5 - pr.dir * 0.28, 120, pr.pal, '', 0.22);
              } else if (pr.kind === 'spirit') {
                this.vfx.spawnRing(pr.x, pr.y, 12, 96, pr.pal.mid, 0.22, 8);
                this.vfx.spawnSlash(pr.x, pr.y, 76, 30, -1.1, 0.9, 15, pr.pal, 0.18);
                this.vfx.spawnCloud(pr.x, pr.y, 0, -40, 26, pr.pal, 0.26, false);
              } else if (pr.kind === 'lotus') {
                this.vfx.spawnRing(pr.x, pr.y, 14, 112, pr.pal.hot, 0.24, 9);
                this.vfx.spawnRing(pr.x, pr.y, 8, 72, '#ffffff', 0.18, 5);
                this.vfx.spawnSlash(pr.x, pr.y, 82, 32, -1.0, 1.0, 16, pr.pal, 0.18);
                this.vfx.spawnCloud(pr.x, pr.y, 0, -35, 24, pr.pal, 0.24, false);
              } else if (isGrav) {
                this.vfx.spawnRing(pr.x, pr.y, 10, 88, '#a78bfa', 0.2, 7);
              }
              pr.alive = false;
              this.projectiles.splice(i, 1);
            }
          }
        }
      }
    }

    // 戰況週期偵測（殘血覺醒、血量領先、逆轉、龜防、發呆）
    if (this.mode === 'fight' && this.ai.diff !== 'dummy') {
      const bs = this.bStats;
      if (this.p1.comboCount === 0) bs.p1ComboMark = 0;
      if (this.p2.comboCount === 0) bs.p2ComboMark = 0;

      if (inp1.left || inp1.right || inp1.up || inp1.attack || inp1.ranged || inp1.teleport || inp1.gravity || inp1.ult) {
        bs.idleTimer = 0;
      } else {
        bs.idleTimer += dt;
        if (bs.idleTimer >= 4.2) {
          bs.idleTimer = 0;
          this._say('idle_taunt', { chance: 0.75 });
        }
      }

      if (this.p1.state === 'block') {
        bs.p1BlockTimer += dt;
        if (bs.p1BlockTimer >= 2.2) {
          bs.p1BlockTimer = 0;
          this._say('taunt_turtle', { chance: 0.72 });
        }
      } else {
        bs.p1BlockTimer = Math.max(0, bs.p1BlockTimer - dt * 1.5);
      }

      if (this.p2.awakened && !bs.p2AwakenSpoken) {
        bs.p2AwakenSpoken = true;
        this._say('awaken_low');
      }

      const diffHp = this.p2.hp - this.p1.hp;
      if (diffHp >= 260) {
        bs.p2HadBigLead = true;
        if (!bs.p2LeadSpoken && this.p1.hp > 0) {
          if (this._say('taunt_lead', { chance: 0.7 })) bs.p2LeadSpoken = true;
        }
      } else if (bs.p2HadBigLead && !bs.comebackSpoken && diffHp <= -120 && this.p2.hp > 0) {
        bs.comebackSpoken = true;
        this._say('surprise_comeback');
      }
    }

    // 殘血覺醒：加速 BGM
    this.audio.setFast(this.p1.awakened || this.p2.awakened);

    // K.O. 檢查（練習木樁模式不結束回合）
    if (this.mode === 'fight' && this.ai.diff !== 'dummy' && (this.p1.hp <= 0 || this.p2.hp <= 0)) {
      this._endRound('ko');
    }

    this._updateCamera(dt);
  }

  _checkMelee(attacker, defender, callbacks) {
    const hb = attacker.getHitbox();
    if (!hb) return;
    if (!rectsOverlap(hb, defender.getHurtbox())) return;
    attacker.moveHit = true;
    const mv = hb.move;
    const counter = defender.state === 'attack';
    const isBlackSpark = counter || (hb.key === 'k3' && Math.random() < 0.45) || ((hb.key === 'k2' || hb.key === 'airK') && Math.random() < 0.14);
    defender.receiveHit({
      ...mv,
      key: hb.key,
      dir: attacker.facing,
      hitX: hb.x + hb.w * (attacker.facing > 0 ? 0.72 : 0.28),
      hitY: hb.y + hb.h * 0.5,
      blackSpark: isBlackSpark
    }, attacker, callbacks);
  }

  _updateCamera(dt) {
    let tx = (this.p1.x + this.p2.x) * 0.5;
    let ty = Math.min(this.p1.y, this.p2.y) - 190;
    let tz = 1.0;

    if (this.ult.active && this.ult.caster) {
      const c = this.ult.caster;
      const tg = this.ult.target;
      if (c.charId === 2) {
        // 阿明・萬劍歸宗：展陣特寫 -> 廣角劍雨全景 -> 仰望天劍降臨
        if (this.ult.phase <= 1) {
          tx = c.x + c.facing * 50;
          ty = CONFIG.H * 0.48;
          tz = 1.16;
        } else if (this.ult.phase === 2) {
          tx = CONFIG.W * 0.5;
          ty = CONFIG.H * 0.48;
          tz = 1.0;
        } else {
          tx = tg ? tg.x : CONFIG.W * 0.5;
          ty = this.ult.finisherDone ? CONFIG.H * 0.48 : CONFIG.H * 0.40;
          tz = this.ult.finisherDone ? 1.02 : 1.15;
        }
      } else if (c.charId === 4) {
        // 光明・如來神掌：合十特寫 -> 萬佛朝宗全景 -> 仰望破雲巨掌 -> 貫地全景震退
        if (this.ult.phase <= 1) {
          tx = c.x + c.facing * 44;
          ty = CONFIG.H * 0.48;
          tz = 1.20;
        } else if (this.ult.phase === 2) {
          tx = lerp(CONFIG.W * 0.5, tg ? tg.x : CONFIG.W * 0.5, 0.16);
          ty = CONFIG.H * 0.47;
          tz = 1.0;
        } else if (this.ult.phase === 3) {
          const aimX = tg ? tg.x : CONFIG.W * 0.5;
          const descU = clamp((this.ult.t - 2.25) / 0.68, 0, 1);
          tx = lerp(CONFIG.W * 0.5, aimX, 0.72);
          ty = lerp(CONFIG.H * 0.35, CONFIG.H * 0.45, descU);
          tz = lerp(1.12, 1.18, descU);
        } else {
          tx = lerp(CONFIG.W * 0.5, tg ? tg.x : CONFIG.W * 0.5, 0.28);
          ty = CONFIG.H * 0.49;
          tz = 1.0;
        }
      } else if (c.charId === 3) {
        // 陳童・百鬼夜行：結印特寫 -> 廣角百鬼全景 -> 鬼王降臨緊推目標
        if (this.ult.phase <= 1) {
          tx = c.x + c.facing * 45;
          ty = CONFIG.H * 0.49;
          tz = 1.18;
        } else if (this.ult.phase === 2) {
          tx = CONFIG.W * 0.5;
          ty = CONFIG.H * 0.49;
          tz = 1.0;
        } else {
          tx = tg ? tg.x : CONFIG.W * 0.5;
          ty = CONFIG.H * 0.45;
          tz = this.ult.finisherDone ? 1.04 : 1.16;
        }
      } else if (c.charId === 0) {
        // 林陽・溢位領域：合掌蓄勢特寫 -> 加速環就位緊推 -> 巨砲貫穿全景 -> 溢位爆裂震退
        if (this.ult.phase === 1) {
          tx = c.x + c.facing * 46;
          ty = CONFIG.H * 0.49;
          tz = 1.18;
        } else if (this.ult.phase === 2) {
          const u = clamp((this.ult.t - 0.86) / 0.44, 0, 1);
          tx = c.x + c.facing * lerp(48, 86, u);
          ty = CONFIG.H * 0.49;
          tz = lerp(1.18, 1.24, u);
        } else if (this.ult.phase === 3) {
          tx = tg ? lerp(c.x, tg.x, 0.52) : CONFIG.W * 0.5;
          ty = CONFIG.H * 0.50;
          tz = 1.0;
        } else {
          tx = tg ? lerp(CONFIG.W * 0.5, tg.x, 0.42) : CONFIG.W * 0.5;
          ty = CONFIG.H * 0.49;
          tz = 1.02;
        }
      } else {
        // 陸鋒・核心領域：提權特寫 -> 空間零切廣角 -> 終焉斬擊極限凝視 -> 抹除全景
        if (this.ult.phase === 1) {
          tx = c.x + c.facing * 44;
          ty = CONFIG.H * 0.49;
          tz = 1.18;
        } else if (this.ult.phase === 2) {
          tx = tg ? lerp(CONFIG.W * 0.5, tg.x, 0.28) : CONFIG.W * 0.5;
          ty = CONFIG.H * 0.49;
          tz = 1.03;
        } else if (this.ult.phase === 3) {
          const aimX = tg ? tg.x : CONFIG.W * 0.5;
          tx = lerp(CONFIG.W * 0.5, aimX, 0.68);
          ty = CONFIG.H * 0.46;
          tz = 1.16;
        } else {
          tx = tg ? lerp(CONFIG.W * 0.5, tg.x, 0.24) : CONFIG.W * 0.5;
          ty = CONFIG.H * 0.49;
          tz = 1.0;
        }
      }
    } else {
      const dist = Math.abs(this.p1.x - this.p2.x);
      tz = clamp(lerp(1.14, 1.0, (dist - 220) / 560), 1.0, 1.14);
      ty = clamp(ty, CONFIG.H * 0.44, CONFIG.H * 0.52);
    }

    // 防止鏡頭縮放後露出黑邊
    const halfW = (CONFIG.W * 0.5) / tz;
    const halfH = (CONFIG.H * 0.5) / tz;
    tx = clamp(tx, halfW, CONFIG.W - halfW);
    ty = clamp(ty, halfH, CONFIG.H - halfH);

    this.camX = lerp(this.camX, tx, clamp(dt * 8, 0, 1));
    this.camY = lerp(this.camY, ty, clamp(dt * 8, 0, 1));
    this.camZoom = lerp(this.camZoom, tz, clamp(dt * 6, 0, 1));
  }

  _applyCamera(ctx, sx, sy) {
    const cx = CONFIG.W * 0.5 + sx + this.vfx.camKickX;
    const cy = CONFIG.H * 0.5 + sy + this.vfx.camKickY;
    ctx.translate(cx, cy);
    ctx.rotate(this.vfx.camTilt);
    ctx.scale(this.camZoom, this.camZoom);
    ctx.translate(-this.camX, -this.camY);

    // 同步邏輯座標轉換矩陣供 VFXEngine.toScreen 使用（不含 DPR）
    const cos = Math.cos(this.vfx.camTilt) * this.camZoom;
    const sin = Math.sin(this.vfx.camTilt) * this.camZoom;
    this.vfx.camMatrix = {
      a: cos, b: sin, c: -sin, d: cos,
      e: cx - cos * this.camX + sin * this.camY,
      f: cy - sin * this.camX - cos * this.camY
    };
  }

  _render() {
    const ctx = this.ctx;
    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, CONFIG.W, CONFIG.H);

    const sx = (Math.random() * 2 - 1) * this.vfx.shakeMag;
    const sy = (Math.random() * 2 - 1) * this.vfx.shakeMag;

    // 1. 世界空間
    ctx.save();
    this._applyCamera(ctx, sx, sy);

    const skyRed = this.mode !== 'title' && ((this.p1.awakened && this.p1.pal.name === 'red') || (this.p2.awakened && this.p2.pal.name === 'red'));
    const skyBlue = this.mode !== 'title' && ((this.p1.awakened && this.p1.pal.name === 'blue') || (this.p2.awakened && this.p2.pal.name === 'blue'));
    const skyGreen = this.mode !== 'title' && ((this.p1.awakened && this.p1.pal.name === 'green') || (this.p2.awakened && this.p2.pal.name === 'green'));
    const skyPurple = this.mode !== 'title' && ((this.p1.awakened && this.p1.pal.name === 'purple') || (this.p2.awakened && this.p2.pal.name === 'purple'));
    const skyGold = this.mode !== 'title' && ((this.p1.awakened && this.p1.pal.name === 'gold') || (this.p2.awakened && this.p2.pal.name === 'gold'));
    this.stage.draw(ctx, this.worldTime, skyRed, skyBlue, skyGreen, skyPurple, skyGold);

    // 大招領域展開背景
    if (this.ult.active) this.ult.drawDomain(ctx);

    this.vfx.drawBack(ctx);

    // 先畫未在攻擊的角色，讓攻擊方在前景更醒目
    if (this.p1.state === 'attack' || this.p1.state === 'ult') {
      this.p2.draw(ctx, this.vfx);
      this.p1.draw(ctx, this.vfx);
    } else {
      this.p1.draw(ctx, this.vfx);
      this.p2.draw(ctx, this.vfx);
    }

    // 投射物
    for (const pr of this.projectiles) pr.draw(ctx, this.vfx);

    // 大招前景光束
    if (this.ult.active) this.ult.drawWorldFront(ctx);

    this.vfx.drawFront(ctx);
    ctx.restore();

    // 2. 螢幕空間後製（大招 Cut-In、撕裂、碎屏、集中線、衝擊幀剪影）
    if (this.ult.active) this.ult.drawCutIn(ctx);

    this.vfx.drawScreenOverlay(ctx, (sCtx, fg) => {
      sCtx.save();
      this._applyCamera(sCtx, sx, sy);
      this.p1.draw(sCtx, null, fg);
      this.p2.draw(sCtx, null, fg);
      sCtx.restore();
    });

    ctx.restore();
    this._syncBanterBubble();
  }

  _syncBanterBubble() {
    const el = this.dom.banterBubble;
    if (!el) return;
    const cur = this.banter ? this.banter.current : null;
    const inCutIn = this.ult.active && this.ult.t < (this.ult.caster && this.ult.caster.charId === 4 ? 0.90 : 0.86);
    const hide = !cur || inCutIn || this.mode === 'title' || this.mode === 'matchOver';
    if (hide) {
      el.classList.add('hidden');
      return;
    }

    if (this._lastBanterRef !== cur) {
      this._lastBanterRef = cur;
      const tagMap = { taunt: 'TAUNT', surprise: 'SHOCK!', ult: 'ULTIMATE', awaken: 'AWAKEN', neutral: 'DUMMY' };
      this.dom.banterSpeaker.textContent = cur.isAi ? `${cur.speaker} · AI` : cur.speaker;
      this.dom.banterTag.textContent = tagMap[cur.tone] || 'TALK';
      this.dom.banterText.textContent = cur.text;
      el.className = `banter-bubble tone-${cur.tone}`;
      void el.offsetWidth; // 重新觸發進場動畫
      el.classList.add('pop');
    } else {
      el.classList.remove('hidden');
    }

    // 跟隨對手頭頂位置（換算至螢幕百分比並安全裁切，避免遮擋頂部 HUD 或超出左右邊界）
    const anchorY = (this.p2.state === 'knockdown' || this.p2.state === 'ko') ? this.p2.y - 78 : this.p2.y - 216;
    const sp = this.vfx.toScreen(this.p2.x, anchorY);
    const rawPctX = (sp.x / CONFIG.W) * 100;
    const rawPctY = (sp.y / CONFIG.H) * 100;
    const clampedX = clamp(rawPctX, 17, 83);
    const clampedY = clamp(rawPctY, 27, 68);
    el.style.left = clampedX.toFixed(2) + '%';
    el.style.top = clampedY.toFixed(2) + '%';
    el.classList.toggle('tail-left', rawPctX < clampedX - 4);
    el.classList.toggle('tail-right', rawPctX > clampedX + 4);
  }

  _drawPortraits() {
    const drawOne = (pCtx, f, flip) => {
      if (!pCtx) return;
      pCtx.clearRect(0, 0, 160, 160);
      pCtx.save();
      const pSc = (f.charId === 2 || f.charId === 3 || f.charId === 4) ? 2.6 : 2.75;
      pCtx.translate(80, (f.charId === 2 || f.charId === 3 || f.charId === 4) ? 95 : 92);
      pCtx.scale(flip ? -pSc : pSc, pSc);
      const eyeFlash = f.awakened || f.state === 'ult' || f.energy >= CONFIG.MAX_ENERGY;
      drawHead(pCtx, f.ch, f.getExpr(), f.hairSway, 1, eyeFlash);
      pCtx.restore();
    };
    drawOne(this.p1PortCtx, this.p1, false);
    drawOne(this.p2PortCtx, this.p2, true);
  }

  _syncFighterHud(f, refs) {
    const isInf = Boolean(f.infiniteHp);
    const hpPct = isInf ? 100 : clamp((f.hp / CONFIG.MAX_HP) * 100, 0, 100);
    refs.hpFill.style.width = hpPct.toFixed(2) + '%';
    refs.hpDelay.style.width = hpPct.toFixed(2) + '%';
    refs.hpFill.classList.toggle('infinite', isInf);
    refs.hpFill.classList.toggle('low', !isInf && hpPct <= 30);
    refs.hpFill.classList.toggle('mid', !isInf && hpPct > 30 && hpPct <= 55);

    const gPct = clamp((f.guard / CONFIG.MAX_GUARD) * 100, 0, 100);
    refs.guard.style.width = gPct.toFixed(1) + '%';
    refs.guard.classList.toggle('warn', f.guardBroken || gPct <= 30);

    const ePct = clamp(Math.floor(f.energy), 0, 100);
    const isMax = ePct >= 100;
    refs.exFill.style.width = ePct + '%';
    refs.exFill.classList.toggle('max', isMax);
    refs.exBadge.textContent = isMax ? 'MAX' : ePct + '%';
    refs.exBadge.classList.toggle('max', isMax);

    // O 重力球冷卻
    const grOnCd = f.gravityCd > 0.01 && CONFIG.GRAVITY_CD > 0;
    const grDeg = grOnCd ? (f.gravityCd / CONFIG.GRAVITY_CD) * 360 : 0;
    if (refs.slotO) {
      refs.slotO.classList.toggle('on-cd', grOnCd);
      refs.cdMaskO.style.setProperty('--cd-deg', grDeg.toFixed(1) + 'deg');
      refs.cdTxtO.textContent = grOnCd ? (f.gravityCd >= 10 ? '10' : f.gravityCd.toFixed(1)) : '';
    }

    // I 瞬移冷卻
    const tpOnCd = f.teleportCd > 0.01 && CONFIG.TELEPORT_CD > 0;
    const tpDeg = tpOnCd ? (f.teleportCd / CONFIG.TELEPORT_CD) * 360 : 0;
    if (refs.slotI) {
      refs.slotI.classList.toggle('on-cd', tpOnCd);
      refs.cdMaskI.style.setProperty('--cd-deg', tpDeg.toFixed(1) + 'deg');
      refs.cdTxtI.textContent = tpOnCd ? f.teleportCd.toFixed(1) : '';
    }

    // L 遠程冷卻
    const onCd = f.rangedCd > 0.01 && CONFIG.RANGED_CD > 0;
    const cdDeg = onCd ? (f.rangedCd / CONFIG.RANGED_CD) * 360 : 0;
    refs.slotL.classList.toggle('on-cd', onCd);
    refs.cdMaskL.style.setProperty('--cd-deg', cdDeg.toFixed(1) + 'deg');
    refs.cdTxtL.textContent = onCd ? f.rangedCd.toFixed(1) : '';

    // U 大招充能
    refs.slotU.classList.toggle('ready', isMax);
    refs.ultChg.style.height = ePct + '%';
    refs.ultTxt.textContent = isMax ? 'MAX' : ePct + '%';

    // 勝場菱形燈
    refs.pips.forEach((pip, i) => pip.classList.toggle('won', i < f.wins));

    // 連擊數
    const showCombo = f.comboCount >= 2;
    refs.combo.classList.toggle('show', showCombo);
    if (showCombo) refs.comboNum.textContent = f.comboCount;
  }

  _syncHud() {
    const d = this.dom;
    this._syncFighterHud(this.p1, {
      hpFill: d.hpFill1, hpDelay: d.hpDelay1, guard: d.guard1,
      exFill: d.exFill1, exBadge: d.exBadge1,
      slotO: d.slotO1, cdMaskO: d.cdMaskO1, cdTxtO: d.cdTxtO1,
      slotI: d.slotI1, cdMaskI: d.cdMaskI1, cdTxtI: d.cdTxtI1,
      slotL: d.slotL1, cdMaskL: d.cdMaskL1, cdTxtL: d.cdTxtL1,
      slotU: d.slotU1, ultChg: d.ultChg1, ultTxt: d.ultTxt1,
      pips: d.pips1, combo: d.combo1, comboNum: d.comboNum1
    });
    this._syncFighterHud(this.p2, {
      hpFill: d.hpFill2, hpDelay: d.hpDelay2, guard: d.guard2,
      exFill: d.exFill2, exBadge: d.exBadge2,
      slotO: d.slotO2, cdMaskO: d.cdMaskO2, cdTxtO: d.cdTxtO2,
      slotI: d.slotI2, cdMaskI: d.cdMaskI2, cdTxtI: d.cdTxtI2,
      slotL: d.slotL2, cdMaskL: d.cdMaskL2, cdTxtL: d.cdTxtL2,
      slotU: d.slotU2, ultChg: d.ultChg2, ultTxt: d.ultTxt2,
      pips: d.pips2, combo: d.combo2, comboNum: d.comboNum2
    });

    const sec = this.ai.diff === 'dummy' ? '∞' : String(Math.ceil(this.roundTimer)).padStart(2, '0');
    d.timerNum.textContent = sec;
    d.timerNum.classList.toggle('urgent', this.ai.diff !== 'dummy' && this.roundTimer <= 15);

    // 虛擬觸控按鍵冷卻與充能
    if (this.touchVisible) {
      const ePct = clamp(Math.floor(this.p1.energy), 0, 100);
      d.tUltChg.style.height = ePct + '%';
      d.tUltBtn.classList.toggle('ready', ePct >= 100);
      d.tUltTxt.textContent = ePct >= 100 ? '大招!' : ePct + '%';

      const grOnCd = this.p1.gravityCd > 0.01 && CONFIG.GRAVITY_CD > 0;
      if (d.tGravBtn) {
        d.tGravBtn.classList.toggle('on-cd', grOnCd);
        d.tCdMaskO.style.setProperty('--cd-deg', (grOnCd ? (this.p1.gravityCd / CONFIG.GRAVITY_CD) * 360 : 0).toFixed(1) + 'deg');
        d.tGravTxt.textContent = grOnCd ? (this.p1.gravityCd >= 10 ? '10' : this.p1.gravityCd.toFixed(1)) : '重力球';
      }

      const tpOnCd = this.p1.teleportCd > 0.01 && CONFIG.TELEPORT_CD > 0;
      if (d.tTpBtn) {
        d.tTpBtn.classList.toggle('on-cd', tpOnCd);
        d.tCdMaskI.style.setProperty('--cd-deg', (tpOnCd ? (this.p1.teleportCd / CONFIG.TELEPORT_CD) * 360 : 0).toFixed(1) + 'deg');
        d.tTpTxt.textContent = tpOnCd ? this.p1.teleportCd.toFixed(1) : '瞬移';
      }

      const onCd = this.p1.rangedCd > 0.01 && CONFIG.RANGED_CD > 0;
      d.tRngBtn.classList.toggle('on-cd', onCd);
      d.tCdMask.style.setProperty('--cd-deg', (onCd ? (this.p1.rangedCd / CONFIG.RANGED_CD) * 360 : 0).toFixed(1) + 'deg');
      d.tRngTxt.textContent = onCd ? this.p1.rangedCd.toFixed(1) : '遠程';
    }

    // 音訊 3 格電平條
    const lvl = this.audio.poll();
    d.meterBars.forEach((bar, i) => {
      const h = clamp((lvl * (0.7 + i * 0.35) + (lvl > 0.05 ? 0.15 : 0)) * 100, 16, 100);
      bar.style.height = h.toFixed(0) + '%';
    });
    if (this.paused && d.audioDiag) {
      d.audioDiag.textContent = this.audio.getDiag();
    }
  }

  _loop(ts) {
    const rawDt = clamp((ts - this.lastTs) / 1000, 0, 0.05);
    this.lastTs = ts;

    if (!this.paused) {
      this.acc += rawDt;
      while (this.acc >= CONFIG.FIXED_DT) {
        this._step(CONFIG.FIXED_DT);
        this.acc -= CONFIG.FIXED_DT;
      }
      this.portTimer += rawDt;
      if (this.portTimer >= 0.085 && this.mode !== 'title') {
        this.portTimer = 0;
        this._drawPortraits();
      }
    }

    this._render();
    this._syncHud();
    requestAnimationFrame(this._loop);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  try {
    window.ncuGame = new Game();
  } catch (e) {
    showFatal(e && e.message ? e.message : String(e));
  }
});
