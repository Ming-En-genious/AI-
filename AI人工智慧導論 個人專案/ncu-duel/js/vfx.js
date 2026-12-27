/* ========================================================================
   4. 高反差作畫特效引擎（VFXEngine）
   ======================================================================== */
class VFXEngine {
  constructor() {
    this.extreme = true;
    this.shakeEnabled = true;
    this.clouds = [];
    this.bolts = [];
    this.debris = [];
    this.slashes = [];
    this.rings = [];
    this.sparks = [];
    this.craters = [];
    this.callouts = [];
    this.rifts = [];

    this.dim = 0;
    this.flash = 0;
    this.flashColor = '#ffffff';
    this.chroma = 0;
    this.speedLines = 0;
    this.speedOrigin = { x: CONFIG.W / 2, y: CONFIG.H / 2 };
    this.impact = null;
    this.cleave = null;
    this.shards = [];

    this.shakeMag = 0;
    this.camKickX = 0; this.camKickY = 0; this.camTilt = 0;
    this.camMatrix = null;

    // 預烘焙發光貼圖（免去每幀 shadowBlur 降速）
    this.glows = {};
    for (const [k, c] of [['red', '249,115,22'], ['blue', '56,189,248'], ['green', '16,185,129'], ['gold', '250,204,21'], ['purple', '139,92,246'], ['white', '255,255,255']]) {
      const cv = document.createElement('canvas');
      cv.width = cv.height = 128;
      const g = cv.getContext('2d');
      const rg = g.createRadialGradient(64, 64, 4, 64, 64, 64);
      rg.addColorStop(0, `rgba(${c},0.95)`);
      rg.addColorStop(0.4, `rgba(${c},0.4)`);
      rg.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
      this.glows[k] = cv;
    }

    // 衝擊幀剪影與畫面撕裂用離屏畫布
    this.silCanvas = document.createElement('canvas');
    this.silCanvas.width = 640; this.silCanvas.height = 360;
    this.silCtx = this.silCanvas.getContext('2d');

    this.snapCanvas = document.createElement('canvas');
    this.snapCanvas.width = 640; this.snapCanvas.height = 360;
    this.snapCtx = this.snapCanvas.getContext('2d');
  }

  resetRound() {
    this.clouds.length = 0; this.bolts.length = 0; this.debris.length = 0;
    this.slashes.length = 0; this.rings.length = 0; this.sparks.length = 0;
    this.craters.length = 0; this.callouts.length = 0; this.rifts.length = 0;
    this.shards.length = 0; this.cleave = null; this.impact = null;
    this.dim = 0; this.flash = 0; this.speedLines = 0; this.shakeMag = 0;
    this.camKickX = this.camKickY = this.camTilt = 0;
  }

  toScreen(x, y) {
    if (!this.camMatrix) return { x, y };
    const m = this.camMatrix;
    const sx = m.a * x + m.c * y + m.e;
    const sy = m.b * x + m.d * y + m.f;
    return (Number.isFinite(sx) && Number.isFinite(sy)) ? { x: sx, y: sy } : { x, y };
  }

  addShake(mag, kx = 0, ky = 0, tilt = 0) {
    if (!this.shakeEnabled) return;
    const mul = this.extreme ? 1 : 0.55;
    this.shakeMag = Math.max(this.shakeMag, mag * mul);
    this.camKickX += kx * mul;
    this.camKickY += ky * mul;
    this.camTilt = clamp(this.camTilt + tilt * mul, -0.075, 0.075);
  }

  triggerImpact(cx, cy, theme = 'red', frames = 5) {
    if (!this.extreme) {
      this.flash = Math.max(this.flash, 0.35);
      this.flashColor = theme === 'red' ? '#fde68a' : theme === 'green' ? '#bbf7d0' : theme === 'purple' ? '#e9d5ff' : theme === 'gold' ? '#fef9c3' : '#bae6fd';
      return;
    }
    this.impact = { cx, cy, theme, frames, maxFrames: frames, seed: rand(0, 6.28) };
    this.chroma = Math.max(this.chroma, 0.25);
  }

  /* 融合粗黑墨線的賽璐珞爆炸雲／煙浪 */
  spawnCloud(x, y, vx, vy, r, color, life = 0.38, smoke = false) {
    if (this.clouds.length > 110) this.clouds.shift();
    const puffs = [];
    const cnt = smoke ? 4 : 5;
    for (let i = 0; i < cnt; i++) {
      const a = (i / cnt) * Math.PI * 2 + rand(-0.3, 0.3);
      puffs.push({ ox: Math.cos(a) * r * rand(0.15, 0.52), oy: Math.sin(a) * r * rand(0.12, 0.44), rr: r * rand(0.55, 0.95) });
    }
    this.clouds.push({ x, y, vx, vy, r, color, life, maxLife: life, smoke, puffs });
  }

  /* 分叉黑心暗雷 */
  spawnBolt(x0, y0, x1, y1, pal, width = 10, life = 0.22, blackCore = true, branch = true) {
    if (this.bolts.length > 65) this.bolts.shift();
    const build = (ax, ay, bx, by, segs, jit) => {
      const pts = [{ x: ax, y: ay }];
      for (let i = 1; i < segs; i++) {
        const u = i / segs;
        const ang = Math.atan2(by - ay, bx - ax) + Math.PI / 2;
        const off = rand(-jit, jit) * Math.sin(u * Math.PI);
        pts.push({ x: lerp(ax, bx, u) + Math.cos(ang) * off, y: lerp(ay, by, u) + Math.sin(ang) * off });
      }
      pts.push({ x: bx, y: by });
      return pts;
    };
    const dist = Math.hypot(x1 - x0, y1 - y0);
    const pts = build(x0, y0, x1, y1, clamp(Math.round(dist / 36), 4, 11), Math.min(48, dist * 0.16));
    this.bolts.push({ pts, pal, width, life, maxLife: life, blackCore });
    if (branch && this.extreme && dist > 90 && width > 5) {
      const mid = pts[Math.floor(pts.length * rand(0.35, 0.65))];
      const ang = Math.atan2(y1 - y0, x1 - x0) + rand(-0.9, 0.9);
      const bl = dist * rand(0.28, 0.5);
      this.spawnBolt(mid.x, mid.y, mid.x + Math.cos(ang) * bl, mid.y + Math.sin(ang) * bl, pal, width * 0.5, life * 0.78, blackCore, false);
    }
  }

  /* 3D 斷面碎裂混凝土地塊（附鋼筋） */
  spawnDebris(x, y, vx, vy, sz = 12) {
    if (this.debris.length > 90) this.debris.shift();
    this.debris.push({
      x, y, vx, vy, sz,
      a: rand(0, 6.28), va: rand(-14, 14),
      rebar: Math.random() < 0.38,
      life: rand(0.55, 1.05), maxLife: 1.05
    });
  }

  /* 絲帶斬擊弧（支援 2.5D 橫掃前後分層） */
  spawnSlash(x, y, rx, ry, a0, a1, thick, pal, life = 0.18, layer = 'front', blackCore = false) {
    this.slashes.push({ x, y, rx, ry, a0, a1, thick, pal, life, maxLife: life, layer, blackCore });
  }

  spawnRing(x, y, r0, r1, color, life = 0.24, thick = 10, scaleY = 1) {
    this.rings.push({ x, y, r0, r1, color, life, maxLife: life, thick, scaleY });
  }

  spawnSpark(x, y, vx, vy, color, len = 18, life = 0.22, ink = false) {
    if (this.sparks.length >= CONFIG.MAX_PARTICLES) this.sparks.shift();
    this.sparks.push({ x, y, vx, vy, color, len, life, maxLife: life, ink });
  }

  spawnCrater(x, pal) {
    if (this.craters.length > 5) this.craters.shift();
    const cracks = Array.from({ length: 7 }, (_, i) => ({
      a: (i / 7) * Math.PI * 2 + rand(-0.2, 0.2), len: rand(48, 128)
    }));
    this.craters.push({ x, pal, cracks, life: 5.0 });
  }

  spawnCallout(x, y, text, color = '#facc15', size = 28) {
    this.callouts.push({ x, y, text, color, size, life: 0.95, maxLife: 0.95 });
  }

  spawnRift(x, y, ang, len, pal, code = '', life = 0.55) {
    if (this.rifts.length > 70) this.rifts.shift();
    this.rifts.push({ x, y, ang, len, pal, code, life, maxLife: life });
  }

  /* 複合命中爆發 */
  burstHit(x, y, pal, heavy = false, blackSpark = false, dir = 1) {
    const m = this.extreme ? 1 : 0.6;
    const cnt = Math.round((heavy ? 24 : 11) * m);
    for (let i = 0; i < cnt; i++) {
      const a = rand(-Math.PI, Math.PI);
      const sp = rand(220, heavy ? 920 : 560);
      this.spawnSpark(x, y, Math.cos(a) * sp + dir * 160, Math.sin(a) * sp, i % 3 === 0 ? pal.core : pal.mid, rand(14, heavy ? 38 : 22), rand(0.14, 0.3));
    }
    if (heavy || blackSpark) {
      for (let i = 0; i < Math.round(10 * m); i++) {
        const a = rand(0, 6.28);
        this.spawnSpark(x, y, Math.cos(a) * rand(180, 620), Math.sin(a) * rand(180, 620), '#09090b', rand(10, 22), rand(0.18, 0.36), true);
      }
      this.spawnCloud(x, y, 0, -25, heavy ? 52 : 34, pal, 0.32, false);
      this.spawnRing(x, y, 16, heavy ? 175 : 110, pal.hot, 0.22, heavy ? 14 : 8);
    } else {
      this.spawnRing(x, y, 10, 76, pal.core, 0.14, 6);
    }
    if (blackSpark) {
      this.dim = Math.max(this.dim, 0.45);
      this.speedLines = Math.max(this.speedLines, 0.24);
      this.speedOrigin = { x, y };
      for (let i = 0; i < Math.round(12 * m); i++) {
        const a = (i / 12) * Math.PI * 2 + rand(-0.2, 0.2);
        const l = rand(150, 340);
        this.spawnBolt(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, pal, rand(10, 18), rand(0.2, 0.34), true, true);
      }
      this.triggerImpact(x, y, pal.name, 4);
    }
  }

  /* 三連擊重拳砸地大爆發 */
  burstSlam(x, y, pal, dir = 1) {
    const m = this.extreme ? 1 : 0.55;
    this.spawnCrater(x, pal);
    this.dim = Math.max(this.dim, 0.42);
    this.speedLines = Math.max(this.speedLines, 0.28);
    this.speedOrigin = { x, y: y - 40 };
    this.spawnRing(x, y, 18, 250, pal.mid, 0.28, 16, 0.32);
    this.spawnRing(x, y, 12, 165, pal.core, 0.2, 10, 0.28);
    // 衝天鋸齒暗雷柱
    const bCnt = Math.round(16 * m);
    for (let i = 0; i < bCnt; i++) {
      const bx = x + rand(-140, 140);
      this.spawnBolt(bx, y + 4, bx + rand(-90, 90), y - rand(190, 420), pal, rand(11, 20), rand(0.22, 0.36), true, true);
    }
    // 橫向奔馳賽璐珞煙浪與火球
    this.spawnCloud(x, y - 34, 0, -60, 68, pal, 0.38, false);
    for (let i = -2; i <= 2; i++) {
      if (i === 0) continue;
      this.spawnCloud(x + i * 28, y - 14, i * 190, rand(-70, -20), rand(28, 46), pal, 0.42, true);
    }
    // 3D 水泥塊
    for (let i = 0; i < Math.round(24 * m); i++) {
      this.spawnDebris(x + rand(-55, 55), y - 4, rand(-440, 440) + dir * 110, rand(-760, -240), rand(8, 18));
    }
  }

  burstDust(x, y, count = 4, spread = 120) {
    for (let i = 0; i < count; i++) {
      this.spawnCloud(x + rand(-16, 16), y - 6, rand(-spread, spread), rand(-55, -10), rand(14, 24), ENERGY[0], 0.28, true);
    }
  }

  /* 擷取當前畫面並啟動撕裂錯位 */
  captureCleave(srcCanvas, pal, angle = -0.18) {
    try {
      this.snapCtx.clearRect(0, 0, 640, 360);
      this.snapCtx.drawImage(srcCanvas, 0, 0, 640, 360);
      this.cleave = { angle, off: 0, life: 0.48, maxLife: 0.48, pal };
    } catch (_) { this.cleave = null; }
  }

  /* 將當前畫面炸碎為 3D 二進位蝕刻鏡面碎片 */
  shatterScreen(srcCanvas, pal, codes = null) {
    try {
      this.snapCtx.clearRect(0, 0, 640, 360);
      this.snapCtx.drawImage(srcCanvas, 0, 0, 640, 360);
    } catch (_) {}
    this.shards.length = 0;
    const cols = 10, rows = 6;
    const cw = CONFIG.W / cols, ch = CONFIG.H / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cx = (c + 0.5) * cw, cy = (r + 0.5) * ch;
        const dx = cx - CONFIG.W / 2, dy = cy - CONFIG.H / 2;
        const dist = Math.hypot(dx, dy) + 1;
        this.shards.push({
          sx: (c / cols) * 640, sy: (r / rows) * 360, sw: 640 / cols, sh: 360 / rows,
          x: cx, y: cy, w: cw, h: ch,
          vx: (dx / dist) * rand(420, 1150) + rand(-140, 140),
          vy: (dy / dist) * rand(360, 960) - rand(80, 260),
          a: 0, va: rand(-11, 11),
          flip: rand(0, 6.28), vflip: rand(8, 18),
          code: pick(codes && codes.length ? codes : ['01', '10', 'FF', '00', 'A7', '1F', 'E6', 'CS']),
          pal, life: rand(0.65, 1.05)
        });
      }
    }
    this.cleave = null;
  }

  update(dt) {
    this.dim = Math.max(0, this.dim - dt * 1.45);
    this.flash = Math.max(0, this.flash - dt * 3.8);
    this.chroma = Math.max(0, this.chroma - dt * 1.6);
    this.speedLines = Math.max(0, this.speedLines - dt * 1.4);
    this.shakeMag *= Math.pow(0.001, dt);
    if (this.shakeMag < 0.2) this.shakeMag = 0;
    this.camKickX *= Math.pow(0.0005, dt);
    this.camKickY *= Math.pow(0.0005, dt);
    this.camTilt *= Math.pow(0.001, dt);

    if (this.impact) {
      this.impact.frames -= 1;
      if (this.impact.frames <= 0) this.impact = null;
    }
    if (this.cleave) {
      this.cleave.life -= dt;
      const p = 1 - this.cleave.life / this.cleave.maxLife;
      this.cleave.off = easeOut(p) * 58;
      if (this.cleave.life <= 0) this.cleave = null;
    }
    for (let i = this.shards.length - 1; i >= 0; i--) {
      const s = this.shards[i];
      s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 1200 * dt;
      s.a += s.va * dt; s.flip += s.vflip * dt;
      if (s.life <= 0) this.shards.splice(i, 1);
    }
    for (let i = this.clouds.length - 1; i >= 0; i--) {
      const c = this.clouds[i];
      c.life -= dt; c.x += c.vx * dt; c.y += c.vy * dt; c.vx *= 0.92; c.vy *= 0.92;
      if (c.life <= 0) this.clouds.splice(i, 1);
    }
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      if ((this.bolts[i].life -= dt) <= 0) this.bolts.splice(i, 1);
    }
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.life -= dt; d.x += d.vx * dt; d.y += d.vy * dt; d.vy += 1950 * dt; d.a += d.va * dt;
      if (d.y > CONFIG.GROUND_Y + 6 && d.vy > 0) { d.y = CONFIG.GROUND_Y + 6; d.vy *= -0.35; d.vx *= 0.72; }
      if (d.life <= 0) this.debris.splice(i, 1);
    }
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      if ((this.slashes[i].life -= dt) <= 0) this.slashes.splice(i, 1);
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      if ((this.rings[i].life -= dt) <= 0) this.rings.splice(i, 1);
    }
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= 0.93; s.vy *= 0.93;
      if (s.ink) s.vy += 520 * dt;
      if (s.life <= 0) this.sparks.splice(i, 1);
    }
    for (let i = this.craters.length - 1; i >= 0; i--) {
      if ((this.craters[i].life -= dt) <= 0) this.craters.splice(i, 1);
    }
    for (let i = this.rifts.length - 1; i >= 0; i--) {
      if ((this.rifts[i].life -= dt) <= 0) this.rifts.splice(i, 1);
    }
    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.life -= dt; c.y -= 52 * dt;
      if (c.life <= 0) this.callouts.splice(i, 1);
    }
  }

  drawBack(ctx) {
    // 命中背景壓暗
    if (this.dim > 0.01) {
      ctx.fillStyle = `rgba(10,9,14,${this.dim})`;
      ctx.fillRect(-300, -300, CONFIG.W + 600, CONFIG.H + 600);
    }
    // 地面裂紋凹坑
    for (const cr of this.craters) {
      const a = clamp(cr.life, 0, 1);
      ctx.save(); ctx.globalAlpha = a * 0.85;
      ctx.translate(cr.x, CONFIG.GROUND_Y + 4); ctx.scale(1, 0.28);
      ctx.fillStyle = '#09090b'; ctx.beginPath(); ctx.arc(0, 0, 38, 0, Math.PI * 2); ctx.fill();
      for (const k of cr.cracks) {
        ctx.strokeStyle = '#09090b'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(k.a) * k.len, Math.sin(k.a) * k.len); ctx.stroke();
        if (cr.life > 3.2) {
          ctx.strokeStyle = cr.pal.mid; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(k.a) * k.len * 0.72, Math.sin(k.a) * k.len * 0.72); ctx.stroke();
        }
      }
      ctx.restore();
    }
    // 後層絲帶斬擊（2.5D 橫掃腿後半）
    this._drawSlashes(ctx, 'back');
  }

  drawFront(ctx) {
    // 1. 空間裂痕（附程式碼刃文）
    for (const r of this.rifts) {
      const p = r.life / r.maxLife;
      ctx.save(); ctx.translate(r.x, r.y); ctx.rotate(r.ang); ctx.globalAlpha = clamp(p * 1.6, 0, 1);
      const w = (1 - Math.abs(p - 0.5) * 1.4) * 18 + 3;
      ctx.fillStyle = r.pal.mid;
      ctx.beginPath(); ctx.moveTo(-r.len / 2, 0); ctx.quadraticCurveTo(0, -w, r.len / 2, 0); ctx.quadraticCurveTo(0, w, -r.len / 2, 0); ctx.fill();
      ctx.fillStyle = '#07060a';
      ctx.beginPath(); ctx.moveTo(-r.len * 0.44, 0); ctx.quadraticCurveTo(0, -w * 0.55, r.len * 0.44, 0); ctx.quadraticCurveTo(0, w * 0.55, -r.len * 0.44, 0); ctx.fill();
      ctx.strokeStyle = r.pal.core; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(-r.len * 0.42, 0); ctx.lineTo(r.len * 0.42, 0); ctx.stroke();
      if (r.code) {
        ctx.font = 'bold 12px monospace'; ctx.fillStyle = r.pal.hot; ctx.textAlign = 'center';
        ctx.fillText(r.code, 0, -w - 4);
      }
      ctx.restore();
    }

    // 2. 融合粗黑墨線賽璐珞雲
    for (const c of this.clouds) {
      const p = 1 - c.life / c.maxLife;
      const sc = 0.65 + easeOut(p) * 0.75;
      ctx.save(); ctx.translate(c.x, c.y); ctx.scale(sc, sc);
      ctx.globalAlpha = clamp((1 - p) * 1.5, 0, 1);
      // 統一粗黑外框
      ctx.fillStyle = '#141318';
      for (const u of c.puffs) { ctx.beginPath(); ctx.arc(u.ox, u.oy, u.rr + 4.5, 0, Math.PI * 2); ctx.fill(); }
      // 主體色塊
      ctx.fillStyle = c.smoke ? (p < 0.25 ? c.color.mid : '#d6d3d1') : (p < 0.3 ? c.color.hot : p < 0.68 ? c.color.mid : c.color.deep);
      for (const u of c.puffs) { ctx.beginPath(); ctx.arc(u.ox, u.oy, u.rr, 0, Math.PI * 2); ctx.fill(); }
      // 亮心
      if (!c.smoke && p < 0.55) {
        ctx.fillStyle = c.color.core;
        for (const u of c.puffs) { ctx.beginPath(); ctx.arc(u.ox * 0.6, u.oy * 0.6, u.rr * 0.5, 0, Math.PI * 2); ctx.fill(); }
      }
      ctx.restore();
    }

    // 3. 3D 斷面碎石塊
    for (const d of this.debris) {
      ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.a);
      ctx.globalAlpha = clamp(d.life * 2, 0, 1);
      const s = d.sz;
      if (d.rebar) {
        ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(-s * 1.35, -s * 0.2); ctx.lineTo(s * 1.25, s * 0.3); ctx.stroke();
      }
      ctx.fillStyle = '#9ca3af'; ctx.fillRect(-s / 2, -s / 2, s, s);
      ctx.fillStyle = '#4b5563'; ctx.beginPath(); ctx.moveTo(s / 2, -s / 2); ctx.lineTo(s * 0.85, -s * 0.15); ctx.lineTo(s * 0.85, s * 0.78); ctx.lineTo(s / 2, s / 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#6b7280'; ctx.beginPath(); ctx.moveTo(-s / 2, s / 2); ctx.lineTo(s / 2, s / 2); ctx.lineTo(s * 0.85, s * 0.78); ctx.lineTo(-s * 0.18, s * 0.78); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#141318'; ctx.lineWidth = 1.8; ctx.strokeRect(-s / 2, -s / 2, s, s);
      ctx.restore();
    }

    // 4. 衝擊環
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const r of this.rings) {
      const p = 1 - r.life / r.maxLife;
      const rad = lerp(r.r0, r.r1, easeOut(p));
      ctx.save(); ctx.translate(r.x, r.y); ctx.scale(1, r.scaleY);
      ctx.globalAlpha = clamp(1 - p, 0, 1);
      ctx.strokeStyle = r.color; ctx.lineWidth = Math.max(1.5, r.thick * (1 - p));
      ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    // 5. 前層絲帶斬擊
    this._drawSlashes(ctx, 'front');

    // 6. 分叉黑心暗雷
    for (const b of this.bolts) {
      const p = b.life / b.maxLife;
      ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.globalAlpha = clamp(p * 1.4, 0, 1);
      const trace = () => {
        ctx.beginPath();
        b.pts.forEach((pt, i) => i ? ctx.lineTo(pt.x, pt.y) : ctx.moveTo(pt.x, pt.y));
        ctx.stroke();
      };
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = b.pal.deep; ctx.lineWidth = b.width * 2.1 * p; trace();
      ctx.strokeStyle = b.pal.mid; ctx.lineWidth = b.width * 1.25 * p; trace();
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = b.blackCore ? '#07060a' : b.pal.core; ctx.lineWidth = Math.max(2, b.width * 0.56 * p); trace();
      ctx.restore();
    }

    // 7. 菱形火花與飛濺墨滴
    for (const s of this.sparks) {
      const p = s.life / s.maxLife;
      const ang = Math.atan2(s.vy, s.vx);
      ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(ang);
      ctx.globalAlpha = clamp(p * 1.3, 0, 1);
      ctx.fillStyle = s.color;
      const l = s.len * (0.4 + p * 0.8), w = s.ink ? 4.2 : 3.2;
      ctx.beginPath(); ctx.moveTo(-l, 0); ctx.lineTo(0, -w); ctx.lineTo(l * 0.5, 0); ctx.lineTo(0, w); ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    // 8. 浮空戰鬥字樣（BLACK SPARK! / SWEEP! / CLASH! 等）
    for (const c of this.callouts) {
      const p = 1 - c.life / c.maxLife;
      const sc = p < 0.14 ? lerp(1.75, 1.0, p / 0.14) : 1.0;
      ctx.save(); ctx.translate(c.x, c.y); ctx.scale(sc, sc); ctx.rotate(-0.08);
      ctx.globalAlpha = clamp((1 - p) * 2.2, 0, 1);
      ctx.font = `italic 900 ${c.size}px "Noto Sans TC",sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 6; ctx.strokeStyle = '#141318'; ctx.strokeText(c.text, 0, 0);
      ctx.fillStyle = c.color; ctx.fillText(c.text, 0, 0);
      ctx.restore();
    }
  }

  _drawSlashes(ctx, layer) {
    for (const s of this.slashes) {
      if (s.layer !== layer) continue;
      const p = 1 - s.life / s.maxLife;
      ctx.save(); ctx.translate(s.x, s.y);
      ctx.globalAlpha = clamp((1 - p) * 1.45, 0, 1);
      const steps = 16;
      const outer = [], inner = [];
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const a = lerp(s.a0, s.a1, u);
        const taper = Math.sin(u * Math.PI) * (1 - p * 0.45);
        const w = s.thick * taper;
        const cx = Math.cos(a), sy = Math.sin(a);
        outer.push({ x: cx * (s.rx + w * 0.55), y: sy * (s.ry + w * 0.35) });
        inner.push({ x: cx * (s.rx - w * 0.75), y: sy * (s.ry - w * 0.45) });
      }
      ctx.beginPath();
      outer.forEach((pt, i) => i ? ctx.lineTo(pt.x, pt.y) : ctx.moveTo(pt.x, pt.y));
      for (let i = inner.length - 1; i >= 0; i--) ctx.lineTo(inner[i].x, inner[i].y);
      ctx.closePath();
      ctx.fillStyle = s.pal.mid; ctx.fill();
      ctx.strokeStyle = s.blackCore ? '#09090b' : s.pal.core;
      ctx.lineWidth = s.blackCore ? 3.2 : 2.2; ctx.stroke();
      ctx.restore();
    }
  }

  /* 螢幕空間後製：撕裂、碎屏、集中線、閃光與剪影衝擊幀 */
  drawScreenOverlay(ctx, drawSilhouettesFn) {
    const W = CONFIG.W, H = CONFIG.H;

    // 畫面一分為二錯位撕裂
    if (this.cleave) {
      const cl = this.cleave;
      const cy = H * 0.5;
      const dx = Math.cos(cl.angle), dy = Math.sin(cl.angle);
      ctx.save();
      ctx.fillStyle = '#04060c'; ctx.fillRect(0, 0, W, H);
      // 上半
      ctx.save();
      ctx.beginPath(); ctx.moveTo(-200, -200); ctx.lineTo(W + 200, -200);
      ctx.lineTo(W + 200, cy + dy * W * 0.65); ctx.lineTo(-200, cy - dy * W * 0.65);
      ctx.closePath(); ctx.clip();
      ctx.translate(-dx * cl.off, -dy * cl.off - cl.off * 0.18);
      ctx.drawImage(this.snapCanvas, 0, 0, W, H);
      ctx.restore();
      // 下半
      ctx.save();
      ctx.beginPath(); ctx.moveTo(-200, H + 200); ctx.lineTo(W + 200, H + 200);
      ctx.lineTo(W + 200, cy + dy * W * 0.65); ctx.lineTo(-200, cy - dy * W * 0.65);
      ctx.closePath(); ctx.clip();
      ctx.translate(dx * cl.off, dy * cl.off + cl.off * 0.18);
      ctx.drawImage(this.snapCanvas, 0, 0, W, H);
      ctx.restore();
      // 發光刀縫
      ctx.strokeStyle = cl.pal.mid; ctx.lineWidth = 14;
      ctx.beginPath(); ctx.moveTo(-40, cy - dy * W * 0.56); ctx.lineTo(W + 40, cy + dy * W * 0.56); ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
      ctx.stroke();
      ctx.restore();
    }

    // 3D 二進位蝕刻鏡面碎片
    if (this.shards.length) {
      for (const s of this.shards) {
        ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.a);
        ctx.scale(Math.max(0.14, Math.abs(Math.cos(s.flip))), 1);
        ctx.globalAlpha = clamp(s.life * 1.4, 0, 1);
        ctx.drawImage(this.snapCanvas, s.sx, s.sy, s.sw, s.sh, -s.w / 2, -s.h / 2, s.w, s.h);
        ctx.strokeStyle = s.pal.hot; ctx.lineWidth = 2; ctx.strokeRect(-s.w / 2, -s.h / 2, s.w, s.h);
        ctx.font = /[^\x00-\x7F]/.test(s.code) ? '900 22px "Noto Sans TC","Microsoft JhengHei",serif' : '900 18px monospace';
        ctx.fillStyle = s.pal.core; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(s.code, 0, 0);
        ctx.restore();
      }
    }

    // 漫畫集中線
    if (this.speedLines > 0.01) {
      const so = this.toScreen(this.speedOrigin.x, this.speedOrigin.y);
      ctx.save();
      ctx.globalAlpha = clamp(this.speedLines * 2.8, 0, 0.72);
      ctx.strokeStyle = '#141318';
      for (let i = 0; i < 40; i++) {
        const a = (i / 40) * Math.PI * 2 + performance.now() * 0.002;
        ctx.lineWidth = 2 + (i % 3) * 2.4;
        ctx.beginPath();
        ctx.moveTo(so.x + Math.cos(a) * 320, so.y + Math.sin(a) * 220);
        ctx.lineTo(so.x + Math.cos(a) * 1600, so.y + Math.sin(a) * 1200);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 閃光與色散邊框
    if (this.flash > 0.01) {
      ctx.fillStyle = this.flashColor;
      ctx.globalAlpha = clamp(this.flash, 0, 0.85);
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    }

    // 正統作畫衝擊幀（含雙方真實剪影）
    if (this.impact && this.extreme) {
      const im = this.impact;
      const ip = this.toScreen(im.cx, im.cy);
      const odd = im.frames % 2 === 1;
      const accent = im.theme === 'red' ? '#dc2626' : im.theme === 'green' ? '#059669' : im.theme === 'purple' ? '#9333ea' : im.theme === 'gold' ? '#d97706' : '#0284c7';
      const bg = odd ? '#f8fafc' : '#07060a';
      const fg = odd ? '#07060a' : (im.frames === im.maxFrames - 1 ? '#f8fafc' : accent);
      ctx.save();
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = odd ? accent : '#f8fafc';
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2 + im.seed + im.frames * 0.37;
        const sp = 0.028 + (i % 3) * 0.032;
        const r0 = 70 + (i % 4) * 52;
        ctx.beginPath();
        ctx.moveTo(ip.x + Math.cos(a) * r0, ip.y + Math.sin(a) * r0);
        ctx.lineTo(ip.x + Math.cos(a - sp) * 1800, ip.y + Math.sin(a - sp) * 1800);
        ctx.lineTo(ip.x + Math.cos(a + sp) * 1800, ip.y + Math.sin(a + sp) * 1800);
        ctx.closePath(); ctx.fill();
      }
      if (drawSilhouettesFn) drawSilhouettesFn(ctx, fg);
      ctx.fillStyle = odd ? '#07060a' : '#ffffff';
      ctx.beginPath();
      ctx.moveTo(ip.x, ip.y - 210); ctx.lineTo(ip.x + 20, ip.y - 20);
      ctx.lineTo(ip.x + 250, ip.y); ctx.lineTo(ip.x + 20, ip.y + 20);
      ctx.lineTo(ip.x, ip.y + 210); ctx.lineTo(ip.x - 20, ip.y + 20);
      ctx.lineTo(ip.x - 250, ip.y); ctx.lineTo(ip.x - 20, ip.y - 20);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }
}
