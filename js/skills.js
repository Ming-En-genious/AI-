/* ========================================================================
   6. 遠程投射物（Projectile）與資工主題全屏大招（UltimateController）
   ======================================================================== */

class Projectile {
  constructor(owner, x, y, dir, kind) {
    this.owner = owner;
    this.id = owner.id;
    this.charId = owner.charId;
    this.pal = owner.pal;
    this.x = x;
    this.y = y;
    this.dir = dir;
    this.kind = kind; // 'fireball' | 'blade' | 'swordqi' | 'spirit' | 'lotus' | 'gravity'
    this.speed = kind === 'blade' ? 810 : kind === 'swordqi' ? 740 : kind === 'lotus' ? 710 : kind === 'spirit' ? 690 : kind === 'gravity' ? 540 : 640;
    this.vx = dir * this.speed;
    this.radius = kind === 'gravity' ? 30 : kind === 'fireball' ? 32 : 34;
    this.life = kind === 'gravity' ? 2.2 : kind === 'spirit' ? 2.1 : kind === 'lotus' ? 2.05 : 2.0;
    this.trapped = null;
    this.trapTimer = 0;
    this.trapMax = CONFIG.GRAVITY_HOLD_TIME || 1.0;
    this.age = 0;
    this.alive = true;
    this.trailTimer = 0;
    this.riftTimer = 0;
    this.rot = 0;
    this.shards = kind === 'blade'
      ? Array.from({ length: 5 }, (_, i) => ({
          ox: -12 - i * 9 + rand(-4, 4),
          oy: rand(-42, 42),
          sz: rand(4.5, 9),
          ang: rand(0, Math.PI * 2),
          spin: rand(-10, 10)
        }))
      : null;
    this.leaves = kind === 'swordqi'
      ? Array.from({ length: 5 }, (_, i) => ({
          ox: -14 - i * 10 + rand(-4, 4),
          oy: rand(-44, 44),
          sz: rand(5.5, 9.5),
          ang: rand(0, Math.PI * 2),
          spin: rand(-11, 11)
        }))
      : null;
  }

  getBounds() {
    return {
      x: this.x - this.radius,
      y: this.y - this.radius,
      w: this.radius * 2,
      h: this.radius * 2
    };
  }

  update(dt, vfx) {
    this.age += dt;
    this.rot += dt * (this.kind === 'blade' ? 18 : this.kind === 'gravity' ? 8.5 : 11) * this.dir;

    // 重力球：已吸住敵人時的硬控維持狀態
    if (this.kind === 'gravity' && this.trapped) {
      this.trapTimer -= dt;
      this.vx = 0;
      if (this.trapped.state === 'ko' || this.trapped.state === 'ult' || this.trapped.gravityHold <= 0 || this.trapTimer <= 0) {
        if (vfx) {
          vfx.spawnRing(this.x, this.y, 18, 128, '#a78bfa', 0.24, 8);
        }
        this.trapped = null;
        this.alive = false;
        return;
      }
      if (vfx) {
        this.trailTimer -= dt;
        if (this.trailTimer <= 0) {
          this.trailTimer = 0.04;
          const a = rand(0, Math.PI * 2);
          const dist = rand(68, 112);
          vfx.spawnSpark(
            this.x + Math.cos(a) * dist,
            this.y + Math.sin(a) * dist,
            -Math.cos(a) * 520,
            -Math.sin(a) * 520,
            Math.random() < 0.45 ? '#e0e7ff' : '#8b5cf6',
            rand(12, 22),
            0.16
          );
        }
      }
      return;
    }

    this.life -= dt;
    this.x += this.vx * dt;

    if (this.life <= 0 || this.x < -120 || this.x > CONFIG.W + 120) {
      this.alive = false;
      return;
    }

    if (vfx) {
      this.trailTimer -= dt;
      if (this.trailTimer <= 0) {
        this.trailTimer = this.kind === 'blade' ? 0.025 : 0.03;
        if (this.kind === 'fireball') {
          vfx.spawnCloud(
            this.x - this.dir * 20,
            this.y + rand(-10, 10),
            -this.dir * rand(60, 160),
            rand(-40, 40),
            rand(14, 24),
            this.pal,
            0.22,
            false
          );
          vfx.spawnSpark(
            this.x - this.dir * 12,
            this.y + rand(-16, 16),
            -this.dir * rand(180, 380),
            rand(-120, 120),
            this.pal.hot,
            rand(12, 22),
            0.16
          );
        } else if (this.kind === 'gravity') {
          // 重力球尾跡：向中心微微坍縮的暗紫引力微粒
          const a = rand(0, Math.PI * 2);
          const dist = rand(36, 58);
          vfx.spawnSpark(
            this.x + Math.cos(a) * dist,
            this.y + Math.sin(a) * dist,
            -Math.cos(a) * 280 - this.dir * 80,
            -Math.sin(a) * 280,
            Math.random() < 0.4 ? '#c4b5fd' : '#6d28d9',
            rand(10, 18),
            0.16
          );
        } else if (this.kind === 'lotus') {
          // 光明：金剛掌波尾跡（聖潔金芒與蓮瓣光點）
          vfx.spawnCloud(
            this.x - this.dir * 20, this.y + rand(-14, 14),
            -this.dir * rand(65, 160), rand(-40, 40),
            rand(13, 22), this.pal, 0.24, false
          );
          vfx.spawnSpark(
            this.x - this.dir * 12, this.y + rand(-26, 26),
            -this.dir * rand(180, 400), rand(-95, 95),
            Math.random() < 0.5 ? '#ffffff' : this.pal.hot,
            rand(12, 24), 0.18
          );
        } else if (this.kind === 'spirit') {
          // 陳童：怨靈彈尾跡（幽紫鬼火與漆黑陰氣）
          vfx.spawnCloud(
            this.x - this.dir * 20, this.y + rand(-14, 14),
            -this.dir * rand(70, 170), rand(-45, 45),
            rand(13, 22), this.pal, 0.24, false
          );
          vfx.spawnSpark(
            this.x - this.dir * 12, this.y + rand(-24, 24),
            -this.dir * rand(180, 400), rand(-95, 95),
            Math.random() < 0.45 ? this.pal.hot : '#090612',
            rand(12, 22), 0.18
          );
        } else if (this.kind === 'swordqi') {
          // 阿明：劍氣尾跡（翠綠劍芒火花與水墨細線）
          vfx.spawnSpark(
            this.x - this.dir * 12,
            this.y + rand(-34, 34),
            -this.dir * rand(220, 460),
            rand(-75, 75),
            Math.random() < 0.45 ? this.pal.hot : this.pal.mid,
            rand(14, 26),
            0.16
          );
          if (Math.random() < 0.55) {
            vfx.spawnSpark(
              this.x - this.dir * 18,
              this.y + rand(-28, 28),
              -this.dir * rand(140, 320),
              rand(-55, 55),
              '#141318',
              rand(10, 18),
              0.15
            );
          }
        } else {
          // 空間斬尾跡：漆黑虛空微粒 + 高亮裂隙火花
          vfx.spawnSpark(
            this.x - this.dir * 14,
            this.y + rand(-36, 36),
            -this.dir * rand(180, 420),
            rand(-75, 75),
            '#07050d',
            rand(14, 24),
            0.18
          );
          vfx.spawnSpark(
            this.x - this.dir * 10,
            this.y + rand(-32, 32),
            -this.dir * rand(240, 520),
            rand(-95, 95),
            Math.random() < 0.45 ? '#ffffff' : this.pal.mid,
            rand(16, 30),
            0.14
          );
          if (vfx.extreme && Math.random() < 0.34) {
            vfx.spawnBolt(
              this.x + this.dir * rand(-10, 14), this.y - rand(28, 48),
              this.x - this.dir * rand(14, 34), this.y + rand(28, 48),
              this.pal, 4.5, 0.11, true, false
            );
          }
        }
      }
      // 沿路徑留下短暫殘留空間裂痕
      if (this.kind === 'blade') {
        this.riftTimer -= dt;
        if (this.riftTimer <= 0) {
          this.riftTimer = vfx.extreme ? 0.068 : 0.11;
          vfx.spawnRift(
            this.x - this.dir * rand(10, 26),
            this.y + rand(-22, 22),
            Math.PI * 0.5 - this.dir * 0.26 + rand(-0.22, 0.22),
            rand(36, 66),
            this.pal,
            '',
            0.19
          );
        }
      }
    }
  }

  draw(ctx, vfx) {
    ctx.save();
    ctx.translate(this.x, this.y);

    if (this.kind === 'fireball') {
      // 外層發光貼圖
      if (vfx && vfx.glows[this.pal.name]) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.72;
        ctx.drawImage(vfx.glows[this.pal.name], -76, -76, 152, 152);
        ctx.restore();
      }
      // 林陽：火球（粗黑墨線 + 多層賽璐珞烈焰 + 亮心）
      ctx.scale(this.dir, 1);
      // 尾焰
      ctx.fillStyle = '#141318';
      ctx.beginPath();
      ctx.moveTo(34, 0);
      ctx.quadraticCurveTo(18, -36, -18, -26);
      ctx.lineTo(-56, -8);
      ctx.lineTo(-42, 0);
      ctx.lineTo(-58, 12);
      ctx.lineTo(-16, 28);
      ctx.quadraticCurveTo(18, 36, 34, 0);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = this.pal.deep;
      ctx.beginPath();
      ctx.moveTo(30, 0);
      ctx.quadraticCurveTo(14, -30, -14, -22);
      ctx.lineTo(-46, -6);
      ctx.lineTo(-34, 0);
      ctx.lineTo(-48, 10);
      ctx.lineTo(-14, 22);
      ctx.quadraticCurveTo(14, 30, 30, 0);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = this.pal.mid;
      ctx.beginPath();
      ctx.arc(4, 0, 22, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = this.pal.hot;
      ctx.beginPath();
      ctx.arc(8, 0, 15, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = this.pal.core;
      ctx.beginPath();
      ctx.arc(11, -2, 8, 0, Math.PI * 2);
      ctx.fill();

      // 內嵌二進位微粒
      ctx.font = '900 11px monospace';
      ctx.fillStyle = '#141318';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(Math.floor(this.age * 18) % 2 === 0 ? '01' : '10', -10, 1);
    } else if (this.kind === 'gravity') {
      // 通用技能 O：重力球（暗紫引力場＋旋轉吸積環＋漆黑奇點）
      const holding = Boolean(this.trapped);
      const ratio = holding ? clamp(this.trapTimer / this.trapMax, 0, 1) : 1;
      const pulse = 1 + Math.sin(this.age * 28) * (holding ? 0.08 : 0.06);
      const baseR = (holding ? 58 : 26) * pulse;

      if (vfx && vfx.glows.purple) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = holding ? 0.85 : 0.72;
        const gs = holding ? 230 : 128;
        ctx.drawImage(vfx.glows.purple, -gs / 2, -gs / 2, gs, gs);
        ctx.restore();
      }
      ctx.fillStyle = holding ? 'rgba(49, 46, 129, 0.28)' : 'rgba(49, 46, 129, 0.24)';
      ctx.beginPath(); ctx.arc(0, 0, baseR * 1.18, 0, Math.PI * 2); ctx.fill();

      for (const [tilt, rx, ry, col, lw] of [
        [this.rot * 0.65, baseR * 1.48, baseR * 0.44, '#a78bfa', holding ? 3.4 : 2.6],
        [-this.rot * 0.9 + 1.1, baseR * 1.28, baseR * 0.36, '#e0e7ff', holding ? 2.4 : 1.9]
      ]) {
        ctx.save(); ctx.rotate(tilt);
        ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.globalAlpha = 0.88;
        ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
      ctx.save(); ctx.rotate(-this.rot * 0.5);
      ctx.strokeStyle = '#c4b5fd'; ctx.lineWidth = 2.0; ctx.setLineDash([10, 8]);
      ctx.beginPath(); ctx.arc(0, 0, baseR * 1.05, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]); ctx.restore();

      const coreR = holding ? 24 * pulse : 18 * pulse;
      ctx.fillStyle = holding ? 'rgba(7, 5, 16, 0.72)' : '#070510';
      ctx.beginPath(); ctx.arc(0, 0, coreR, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#8b5cf6'; ctx.lineWidth = 3.2; ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(0, 0, coreR * 0.82, this.rot, this.rot + Math.PI * 1.1); ctx.stroke();

      if (holding) {
        ctx.strokeStyle = '#fde047'; ctx.lineWidth = 4.2; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, baseR * 1.26, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * ratio);
        ctx.stroke();
      }
    } else if (this.kind === 'lotus') {
      // 光明：金剛掌波（旋轉八瓣金蓮光輪＋熾熱金色掌印＋卍字佛紋）
      const pulse = 1 + Math.sin(this.age * 36) * 0.06;
      if (vfx && vfx.glows[this.pal.name]) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.8;
        ctx.drawImage(vfx.glows[this.pal.name], -88, -88, 176, 176);
        ctx.restore();
      }
      ctx.save();
      ctx.rotate(this.age * 4.8 * this.dir);
      ctx.scale(pulse, pulse);
      for (let i = 0; i < 8; i++) {
        ctx.save();
        ctx.rotate((i / 8) * Math.PI * 2);
        ctx.fillStyle = i % 2 === 0 ? this.pal.mid : this.pal.hot;
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        ctx.moveTo(0, -14);
        ctx.quadraticCurveTo(9, -28, 0, -40);
        ctx.quadraticCurveTo(-9, -28, 0, -14);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.0; ctx.stroke();
        ctx.restore();
      }
      ctx.restore();

      ctx.save();
      ctx.scale(this.dir, 1);
      ctx.strokeStyle = this.pal.hot; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
      ctx.globalAlpha = 0.72;
      ctx.beginPath(); ctx.arc(-6, 0, 38 * pulse, -1.0, 1.0); ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.0;
      ctx.beginPath(); ctx.arc(4, 0, 32 * pulse, -0.85, 0.85); ctx.stroke();
      ctx.scale(pulse * 0.86, pulse * 0.86);
      drawBuddhaPalmPrint(ctx, 28, this.pal, '#fef08a', true);
      ctx.restore();
    } else if (this.kind === 'spirit') {
      // 陳童：怨靈彈（咧嘴幽冥鬼首＋紫黑鬼火拖尾＋環繞鎮魂符咒）
      const bob = Math.sin(this.age * 18) * 6;
      ctx.translate(0, bob);
      if (vfx && vfx.glows[this.pal.name]) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.76;
        ctx.drawImage(vfx.glows[this.pal.name], -84, -84, 168, 168);
        ctx.restore();
      }
      ctx.scale(this.dir, 1);
      const pulse = 1 + Math.sin(this.age * 34) * 0.06;

      ctx.fillStyle = '#090612';
      ctx.beginPath();
      ctx.moveTo(30 * pulse, -2);
      ctx.quadraticCurveTo(18, -34 * pulse, -14, -28);
      ctx.lineTo(-64, -14 + Math.sin(this.age * 26) * 5);
      ctx.lineTo(-42, -2);
      ctx.lineTo(-70, 6 + Math.cos(this.age * 24) * 5);
      ctx.lineTo(-40, 14);
      ctx.lineTo(-56, 26 + Math.sin(this.age * 22) * 4);
      ctx.lineTo(-10, 26);
      ctx.quadraticCurveTo(20, 32 * pulse, 30 * pulse, -2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = this.pal.deep;
      ctx.beginPath();
      ctx.moveTo(26 * pulse, -1);
      ctx.quadraticCurveTo(14, -28 * pulse, -10, -22);
      ctx.lineTo(-50, -10 + Math.sin(this.age * 26) * 4);
      ctx.lineTo(-32, 0);
      ctx.lineTo(-54, 10 + Math.cos(this.age * 24) * 4);
      ctx.lineTo(-8, 20);
      ctx.quadraticCurveTo(16, 26 * pulse, 26 * pulse, -1);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = this.pal.mid;
      ctx.beginPath(); ctx.ellipse(4, -2, 22 * pulse, 20 * pulse, -0.08, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#120a21';
      ctx.beginPath(); ctx.ellipse(6, -1, 17 * pulse, 15.5 * pulse, -0.08, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = this.pal.hot; ctx.lineWidth = 2.0; ctx.stroke();

      ctx.fillStyle = this.pal.hot;
      ctx.beginPath();
      ctx.moveTo(-2, -16); ctx.lineTo(-9, -29); ctx.lineTo(5, -18);
      ctx.moveTo(10, -15); ctx.lineTo(14, -27); ctx.lineTo(17, -14);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = this.pal.name === 'red' ? '#fef08a' : '#f0abfc';
      ctx.beginPath();
      ctx.moveTo(0, -6); ctx.lineTo(8, -3); ctx.lineTo(2, 0); ctx.closePath();
      ctx.moveTo(19, -5); ctx.lineTo(12, -3); ctx.lineTo(17, 0); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(1, 5); ctx.lineTo(4, 10); ctx.lineTo(7, 6); ctx.lineTo(10, 11);
      ctx.lineTo(13, 6); ctx.lineTo(16, 10); ctx.lineTo(19, 5);
      ctx.closePath();
      ctx.fill();

      for (let i = 0; i < 2; i++) {
        const a = this.age * 9 + i * Math.PI;
        const tx = Math.cos(a) * 34;
        const ty = Math.sin(a) * 18;
        ctx.save(); ctx.translate(tx, ty); ctx.rotate(a + 0.8);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(-3, -6.5, 6, 13);
        ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(0, -4.5); ctx.lineTo(0, 4.5); ctx.stroke();
        ctx.strokeStyle = '#141318'; ctx.lineWidth = 1.1;
        ctx.strokeRect(-3, -6.5, 6, 13);
        ctx.restore();
      }
    } else if (this.kind === 'swordqi') {
      // 阿明：青鋒劍氣（水墨月牙斬波＋翠金刃鋒＋飛散劍氣光片）
      ctx.scale(this.dir, 1);
      const pulse = 1 + Math.sin(this.age * 40) * 0.05;
      if (vfx && vfx.glows[this.pal.name]) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.62;
        ctx.drawImage(vfx.glows[this.pal.name], -48, -82, 112, 164);
        ctx.restore();
      }
      const traceArc = (r, a0, a1, innerX, ox = 0) => {
        ctx.beginPath();
        ctx.arc(ox, 0, r * pulse, a0, a1, false);
        ctx.quadraticCurveTo(ox + innerX, 0, ox + Math.cos(a0) * r * pulse, Math.sin(a0) * r * pulse);
        ctx.closePath();
      };
      ctx.save();
      ctx.rotate(0.14 + Math.sin(this.age * 20) * 0.03);
      traceArc(58, -1.18, 1.18, 28, -4);
      ctx.fillStyle = '#141318';
      ctx.fill();
      traceArc(54, -1.14, 1.14, 30, -1);
      ctx.fillStyle = this.pal.deep;
      ctx.fill();
      traceArc(50, -1.08, 1.08, 34, 2);
      ctx.fillStyle = this.pal.mid;
      ctx.fill();
      traceArc(45, -1.0, 1.0, 36, 5);
      ctx.fillStyle = this.pal.hot;
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(6, 0, 44 * pulse, -0.96, 0.96, false);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(20, 19, 24, 0.72)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(-18, 0, 42 * pulse, -0.78, 0.78, false);
      ctx.stroke();
      ctx.strokeStyle = this.pal.mid;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(-28, 0, 34 * pulse, -0.62, 0.62, false);
      ctx.stroke();
      ctx.restore();

      if (this.leaves) {
        for (const lf of this.leaves) {
          const fl = Math.sin(this.age * 15 + lf.ang) * 5;
          ctx.save();
          ctx.translate(lf.ox + fl * 0.5, lf.oy + fl);
          ctx.rotate(lf.ang + this.age * lf.spin);
          ctx.fillStyle = this.pal.hot;
          ctx.strokeStyle = '#141318';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(lf.sz * 1.15, 0);
          ctx.lineTo(0, -lf.sz * 0.28);
          ctx.lineTo(-lf.sz * 0.9, 0);
          ctx.lineTo(0, lf.sz * 0.28);
          ctx.closePath();
          ctx.fill(); ctx.stroke();
          ctx.restore();
        }
      }
    } else {
      // 陸鋒：空間斬（撕裂虛空裂隙＋色散殘影＋碎裂鏡片＋白熾刃線）
      ctx.scale(this.dir, 1);
      const pulse = 1 + Math.sin(this.age * 46) * 0.06;
      const tilt = 0.24 + Math.sin(this.age * 26) * 0.025;
      const isWarm = this.pal.name === 'red';
      const splitGhost = isWarm ? 'rgba(56, 189, 248, 0.58)' : 'rgba(168, 85, 247, 0.62)';

      // 輔助：繪製前弧微彎、兩端針尖且帶細微鋸齒的空間裂口路徑
      const traceRift = (halfH, halfW, curve, ox = 0, jag = 0) => {
        const steps = 10;
        const front = [];
        const back = [];
        for (let i = 0; i <= steps; i++) {
          const u = i / steps;
          const t = u * 2 - 1; // -1..1
          const y = t * halfH;
          const arc = (1 - t * t);
          const taper = Math.pow(Math.max(0, arc), 1.35);
          const jitter = (jag && i > 0 && i < steps)
            ? Math.sin(this.age * 62 + i * 2.9) * jag * taper
            : 0;
          const cx = ox + arc * curve;
          front.push({ x: cx + taper * halfW * 0.42, y });
          back.push({ x: cx - taper * halfW * 0.92 + jitter, y });
        }
        ctx.beginPath();
        ctx.moveTo(front[0].x, front[0].y);
        for (let i = 1; i < front.length; i++) ctx.lineTo(front[i].x, front[i].y);
        for (let i = back.length - 1; i >= 0; i--) ctx.lineTo(back[i].x, back[i].y);
        ctx.closePath();
      };

      ctx.save();
      ctx.rotate(tilt);

      // 0. 縱向拉長的發光外暈與暗色扭曲底影
      if (vfx && vfx.glows[this.pal.name]) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.56;
        ctx.drawImage(vfx.glows[this.pal.name], -42, -88, 102, 176);
        ctx.restore();
      }
      ctx.fillStyle = 'rgba(5, 3, 12, 0.36)';
      ctx.beginPath();
      ctx.ellipse(-2, 0, 26, 62 * pulse, 0, 0, Math.PI * 2);
      ctx.fill();

      // 1. 空間錯位色散殘影（紫／藍雙側分離）
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = splitGhost;
      traceRift(62 * pulse, 18, 22, -6, 2.5);
      ctx.fill();
      ctx.fillStyle = this.pal.mid;
      ctx.globalAlpha = 0.55;
      traceRift(60 * pulse, 16, 23, 5, 1.8);
      ctx.fill();
      ctx.restore();

      // 2. 後方伴隨的細小平行次裂縫
      ctx.save();
      ctx.globalAlpha = 0.85;
      traceRift(30 * pulse, 7, 11, -22, 1.5);
      ctx.fillStyle = this.pal.mid;
      ctx.fill();
      traceRift(24 * pulse, 3.5, 10, -22, 0.8);
      ctx.fillStyle = '#05030a';
      ctx.fill();
      ctx.restore();

      // 3. 主空間裂口：深色能量外緣 + 銳利高反差亮邊
      traceRift(63 * pulse, 21, 24, 0, 3.6);
      ctx.fillStyle = this.pal.deep;
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = this.pal.hot;
      ctx.stroke();

      // 4. 漆黑虛空核心（撕開空間露出的深淵）
      traceRift(55 * pulse, 14, 22.5, 1, 2.4);
      ctx.fillStyle = '#04020a';
      ctx.fill();

      // 虛空內部的微光星點與細碎空間裂紋
      ctx.save();
      ctx.clip();
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 7; i++) {
        const sy = ((i * 19 + this.age * 160) % 92) - 46;
        const sx = 6 + Math.sin(i * 4.3 + this.age * 14) * 11;
        const r = (i % 3 === 0) ? 1.8 : 1.1;
        ctx.fillRect(sx, sy, r, r);
      }
      ctx.strokeStyle = this.pal.mid;
      ctx.lineWidth = 1.2;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.moveTo(8, -32); ctx.lineTo(14, -14); ctx.lineTo(9, 2); ctx.lineTo(17, 18); ctx.lineTo(10, 34);
      ctx.stroke();
      ctx.restore();

      // 5. 前緣極細白熾斬擊刃線（延伸出針尖）
      ctx.save();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-2, -68 * pulse);
      ctx.quadraticCurveTo(30, 0, -2, 68 * pulse);
      ctx.stroke();
      ctx.restore();

      // 6. 前緣切割點的十字星芒閃光
      ctx.save();
      ctx.translate(22, 0);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(0, -18); ctx.lineTo(2.2, -2.2); ctx.lineTo(20, 0); ctx.lineTo(2.2, 2.2);
      ctx.lineTo(0, 18); ctx.lineTo(-2.2, 2.2); ctx.lineTo(-14, 0); ctx.lineTo(-2.2, -2.2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 7. 飄散的碎裂空間鏡片（暗底＋發光邊）
      if (this.shards) {
        for (const sh of this.shards) {
          const flutter = Math.sin(this.age * 16 + sh.ang) * 4;
          ctx.save();
          ctx.translate(sh.ox + flutter * 0.6, sh.oy + flutter);
          ctx.rotate(sh.ang + this.age * sh.spin);
          const s = sh.sz;
          ctx.beginPath();
          ctx.moveTo(0, -s);
          ctx.lineTo(s * 0.85, s * 0.4);
          ctx.lineTo(-s * 0.7, s * 0.75);
          ctx.closePath();
          ctx.fillStyle = '#090614';
          ctx.fill();
          ctx.lineWidth = 1.4;
          ctx.strokeStyle = this.pal.hot;
          ctx.stroke();
          ctx.restore();
        }
      }

      ctx.restore();
    }

    ctx.restore();
  }
}

const BUDDHA_RUNES = ['佛', '卍', '禪', '空', '明', '破', '渡', '悟'];
const BUDDHA_SUTRA_RING = '南無阿彌陀佛般若波羅蜜多心經金剛不壞萬法歸一';
const BUDDHA_MANTRA = ['唵', '嘛', '呢', '叭', '咪', '吽', '佛', '卍'];
const BUDDHA_FONT = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",serif';

/* 輔助：取得如來神掌主題配色（預設梵天金蓮；2P 鏡像赤金怒目金剛） */
function getBuddhaTheme(pal) {
  if (pal.name === 'red') {
    return {
      skyTop: '#160302', skyMid: '#5c0e06', skyLow: '#b91c1c', skyBot: '#f59e0b', skyP3: '#0d0201',
      sunCore: '#fffef5', ray: 'rgba(254,240,138,0.26)', ray2: 'rgba(251,146,60,0.16)',
      halo: 'rgba(251,146,60,0.62)', halo2: 'rgba(253,224,71,0.28)',
      gold: '#fde047', goldBright: '#fffef0', goldMid: '#f97316', goldDeep: '#991b1b', goldDark: '#3b0706',
      cloudHi: '#ffedd5', cloudMid: '#fb923c', cloudLo: '#6e1608',
      mtnFar: '#3d0a04', mtnNear: '#210502', pillar: '#2d0804',
      petalA: '#fffbeb', petalB: '#fb923c', lotusIn: '#fef08a', lotusOut: '#dc2626',
      rune: 'rgba(255,251,235,0.92)', jewel: '#fef08a',
      seal: '#fef08a', sealStroke: '#ef4444', cutBg0: '#3b0706', cutBg1: '#991b1b', cutBg2: '#d97706',
      stamp: '#facc15', stampTxt: '#450a0a'
    };
  }
  return {
    skyTop: '#140a01', skyMid: '#592b04', skyLow: '#b45309', skyBot: '#fbbf24', skyP3: '#0c0601',
    sunCore: '#ffffff', ray: 'rgba(255,252,225,0.28)', ray2: 'rgba(250,204,21,0.18)',
    halo: 'rgba(254,243,199,0.64)', halo2: 'rgba(245,158,11,0.30)',
    gold: '#fef08a', goldBright: '#fffef5', goldMid: '#f59e0b', goldDeep: '#b45309', goldDark: '#3b1502',
    cloudHi: '#fffbeb', cloudMid: '#fcd34d', cloudLo: '#713208',
    mtnFar: '#421d04', mtnNear: '#240e02', pillar: '#2e1403',
    petalA: '#ffffff', petalB: '#fde047', lotusIn: '#fffbeb', lotusOut: '#f59e0b',
    rune: 'rgba(255,254,245,0.94)', jewel: '#ef4444',
    seal: '#fffef5', sealStroke: '#f59e0b', cutBg0: '#3b1502', cutBg1: '#92400e', cutBg2: '#f59e0b',
    stamp: '#b91c1c', stampTxt: '#fef3c7'
  };
}

/* 輔助：繪製標準萬字（卍）佛紋（原點居中） */
function drawManji(ctx, r, col, lw) {
  ctx.save();
  ctx.strokeStyle = col;
  ctx.lineWidth = lw;
  ctx.lineCap = 'square';
  ctx.beginPath();
  ctx.moveTo(-r, 0); ctx.lineTo(r, 0);
  ctx.moveTo(0, -r); ctx.lineTo(0, r);
  ctx.moveTo(0, -r); ctx.lineTo(-r, -r);
  ctx.moveTo(r, 0); ctx.lineTo(r, -r);
  ctx.moveTo(0, r); ctx.lineTo(r, r);
  ctx.moveTo(-r, 0); ctx.lineTo(-r, r);
  ctx.stroke();
  ctx.restore();
}

/* 輔助：繪製單枚發光金色掌印（用於遠程波與地面巨型掌印深坑，原點為掌心，指尖朝上 -Y） */
function drawBuddhaPalmPrint(ctx, sc, pal, goldCol, showManji = true) {
  ctx.save();
  const s = sc / 28;
  ctx.scale(s, s);

  const pg = ctx.createRadialGradient(0, 2, 2, 0, 2, 26);
  pg.addColorStop(0, '#ffffff');
  pg.addColorStop(0.42, goldCol);
  pg.addColorStop(0.82, pal.mid);
  pg.addColorStop(1, pal.deep);
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.moveTo(-14.5, 16);
  ctx.quadraticCurveTo(-21, 3, -17.5, -9.5);
  ctx.quadraticCurveTo(0, -16, 17.5, -9.5);
  ctx.quadraticCurveTo(21, 3, 14.5, 16);
  ctx.quadraticCurveTo(0, 24, -14.5, 16);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6; ctx.stroke();

  const fingers = [
    { x: -18.5, y:   5, ang: -0.96, len: 19, w: 4.5 },
    { x: -12.5, y:  -9, ang: -0.22, len: 25, w: 4.2 },
    { x:  -4.0, y: -12, ang: -0.04, len: 28, w: 4.3 },
    { x:   5.0, y: -12, ang:  0.08, len: 26, w: 4.2 },
    { x:  13.5, y:  -9, ang:  0.26, len: 21, w: 3.8 }
  ];
  for (const fg of fingers) {
    ctx.save();
    ctx.translate(fg.x, fg.y);
    ctx.rotate(fg.ang);
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.moveTo(-fg.w, 2);
    ctx.lineTo(-fg.w * 0.84, -fg.len + fg.w);
    ctx.arc(0, -fg.len + fg.w, fg.w * 0.84, Math.PI, 0);
    ctx.lineTo(fg.w, 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.3; ctx.stroke();
    ctx.restore();
  }

  if (showManji) {
    drawManji(ctx, 6.4, pal.dark || '#451a03', 2.5);
    drawManji(ctx, 6.4, '#ffffff', 1.1);
  }
  ctx.restore();
}

/* 輔助：繪製旋轉大日如來法輪曼荼羅（三層反向旋轉：蓮瓣外冠＋16輻金輪＋佛門真言） */
function drawDharmaMandala(ctx, r, t, th, withRunes = true, lw = 3.0) {
  ctx.save();

  // 最外層：16 瓣雕花金蓮冠（順時針緩轉）
  ctx.save();
  ctx.rotate(t * 0.20);
  ctx.strokeStyle = th.gold; ctx.lineWidth = lw;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = th.goldBright; ctx.lineWidth = Math.max(1.2, lw * 0.55);
  ctx.setLineDash([r * 0.075, r * 0.035, r * 0.018, r * 0.035]);
  ctx.beginPath(); ctx.arc(0, 0, r * 1.15, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  for (let i = 0; i < 16; i++) {
    ctx.save();
    ctx.rotate((i / 16) * Math.PI * 2);
    ctx.strokeStyle = i % 2 === 0 ? th.goldBright : th.gold;
    ctx.lineWidth = Math.max(1.4, lw * 0.78);
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.74);
    ctx.quadraticCurveTo(r * 0.11, -r * 0.89, 0, -r * 1.03);
    ctx.quadraticCurveTo(-r * 0.11, -r * 0.89, 0, -r * 0.74);
    ctx.stroke();
    // 外緣小金珠
    ctx.fillStyle = th.goldBright;
    ctx.beginPath(); ctx.arc(0, -r * 1.06, Math.max(2.0, r * 0.014), 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // 中層：16 輻法輪＋交錯八角曼荼羅星紋＋咒文（逆時針旋轉）
  ctx.save();
  ctx.rotate(-t * 0.38);
  ctx.strokeStyle = th.goldMid; ctx.lineWidth = Math.max(1.8, lw * 0.9);
  ctx.beginPath(); ctx.arc(0, 0, r * 0.74, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = th.gold; ctx.lineWidth = Math.max(1.2, lw * 0.6);
  ctx.beginPath(); ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2); ctx.stroke();
  // 八角金剛交錯星
  for (let i = 0; i < 8; i++) {
    const a1 = (i / 8) * Math.PI * 2;
    const a2 = ((i + 3) / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a1) * r * 0.74, Math.sin(a1) * r * 0.74);
    ctx.lineTo(Math.cos(a2) * r * 0.74, Math.sin(a2) * r * 0.74);
    ctx.stroke();
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.28, Math.sin(a) * r * 0.28);
    ctx.lineTo(Math.cos(a) * r * 0.74, Math.sin(a) * r * 0.74);
    ctx.stroke();
    if (i % 2 === 0) {
      ctx.fillStyle = th.goldBright;
      ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78, Math.max(2.6, r * 0.019), 0, Math.PI * 2); ctx.fill();
    }
  }
  if (withRunes) {
    ctx.font = `900 ${Math.max(12, Math.round(r * 0.088))}px ` + BUDDHA_FONT;
    ctx.fillStyle = th.rune; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let i = 0; i < 8; i++) {
      ctx.save();
      ctx.rotate((i / 8) * Math.PI * 2 + Math.PI / 8);
      ctx.fillText(BUDDHA_RUNES[i], 0, -r * 1.11);
      ctx.restore();
    }
  }
  ctx.restore();

  // 核心旋轉萬字金輪
  ctx.save();
  ctx.rotate(t * 0.58);
  drawManji(ctx, r * 0.145, th.goldDark, Math.max(3.6, lw * 1.55));
  drawManji(ctx, r * 0.145, th.goldBright, Math.max(2.0, lw * 0.95));
  ctx.restore();
  ctx.restore();
}

/* 輔助：繪製 3D 盛開「九品金蓮臺」（原點為蓮臺底座中心，open=0..1 綻放程度） */
function drawBloomingLotusThrone(ctx, cx, cy, rx, open, t, th, fade) {
  if (open <= 0.01 || fade <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.translate(cx, cy);

  // 底座金光倒影
  ctx.save();
  ctx.scale(1, 0.24);
  const bg = ctx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx * 1.35 * open);
  bg.addColorStop(0, th.halo);
  bg.addColorStop(0.6, th.halo2);
  bg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.arc(0, 0, rx * 1.35 * open, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // 三層盛開蓮瓣（外層寬大平展、中層微翹、內層挺立）
  const tiers = [
    { cnt: 12, spreadX: 1.08, h: 66, w: 34, lift: 4, colA: th.lotusOut, colB: th.gold },
    { cnt: 10, spreadX: 0.78, h: 82, w: 28, lift: -4, colA: th.goldMid, colB: th.lotusIn },
    { cnt: 8,  spreadX: 0.48, h: 72, w: 22, lift: -8, colA: th.gold, colB: '#ffffff' }
  ];
  for (let ti = 0; ti < tiers.length; ti++) {
    const tr = tiers[ti];
    const tOpen = easeOut(clamp((open - ti * 0.12) / 0.88, 0, 1));
    if (tOpen <= 0.01) continue;
    for (let i = 0; i < tr.cnt; i++) {
      const a = (i / tr.cnt) * Math.PI * 2 + t * (ti % 2 === 0 ? 0.25 : -0.32) + ti * 0.31;
      const px = Math.cos(a) * rx * tr.spreadX * tOpen;
      const depth = Math.sin(a); // -1 後, +1 前
      const py = depth * rx * 0.20 + tr.lift;
      const tilt = Math.cos(a) * (0.68 - ti * 0.16) * tOpen;
      const sc = (0.76 + (depth + 1) * 0.18) * tOpen;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(tilt);
      ctx.scale(sc, sc);
      const pg = ctx.createLinearGradient(0, 0, 0, -tr.h);
      pg.addColorStop(0, tr.colA);
      pg.addColorStop(1, tr.colB);
      ctx.fillStyle = pg;
      ctx.globalAlpha = fade * (depth < 0 ? 0.68 : 0.94);
      ctx.beginPath();
      ctx.moveTo(0, 4);
      ctx.quadraticCurveTo(tr.w, -tr.h * 0.42, 0, -tr.h);
      ctx.quadraticCurveTo(-tr.w, -tr.h * 0.42, 0, 4);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();
}

/* 輔助：繪製環繞目標的 3D 傾斜旋轉金色經文光環（只畫前半或後半，營造立體包圍感） */
function drawSutraHaloRing(ctx, cx, cy, rx, ry, tilt, t, speed, th, fade, frontOnly) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);

  // 細發光金帶
  ctx.strokeStyle = th.gold;
  ctx.lineWidth = frontOnly ? 2.8 : 1.8;
  ctx.globalAlpha = fade * (frontOnly ? 0.72 : 0.34);
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, frontOnly ? 0 : Math.PI, frontOnly ? Math.PI : Math.PI * 2);
  ctx.stroke();

  // 經文文字沿橢圓繞行
  const count = 16;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + t * speed;
    const s = Math.sin(a);
    if ((frontOnly && s < 0) || (!frontOnly && s >= 0)) continue;
    const x = Math.cos(a) * rx;
    const y = s * ry;
    const sc = 0.72 + (s + 1) * 0.22;
    const ch = BUDDHA_SUTRA_RING[i % BUDDHA_SUTRA_RING.length];
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sc, sc);
    ctx.globalAlpha = fade * (frontOnly ? 0.96 : 0.42);
    ctx.font = '900 22px ' + BUDDHA_FONT;
    ctx.lineWidth = 4; ctx.strokeStyle = th.goldDark;
    ctx.strokeText(ch, 0, 0);
    ctx.fillStyle = frontOnly ? th.goldBright : th.gold;
    ctx.fillText(ch, 0, 0);
    ctx.restore();
  }
  ctx.restore();
}

/* 輔助：繪製萬丈大日如來金身法相（含千手觀音金光扇輪、火焰背光、福田衣袈裟、開眼佛光） */
function drawBuddhaColossus(ctx, cx, oy, t, fade, fanOpen, eyesOpen, th) {
  if (fade <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.translate(cx, oy);

  // 1. 千手觀音金光扇輪（雙層共 22 隻對稱莊嚴金臂，隨 fanOpen 如孔雀開屏展開）
  if (fanOpen > 0.02) {
    ctx.save();
    ctx.translate(0, -40);
    const armTiers = [
      { cnt: 12, rad: 395, w: 18, col: th.goldMid, alpha: 0.62, speed: 0.04 },
      { cnt: 10, rad: 320, w: 16, col: th.gold,    alpha: 0.84, speed: -0.03 }
    ];
    for (let ti = 0; ti < armTiers.length; ti++) {
      const at = armTiers[ti];
      const half = at.cnt / 2;
      for (let side of [-1, 1]) {
        for (let i = 0; i < half; i++) {
          const u = (i + 0.5) / half; // 0..1
          const spread = (0.18 + u * 1.18) * fanOpen + Math.sin(t * 2.2 + i * 0.5 + ti) * 0.02;
          const ang = -Math.PI * 0.5 + side * spread;
          const len = at.rad * (0.86 + Math.sin(u * Math.PI) * 0.16) * fanOpen;
          ctx.save();
          ctx.rotate(ang);
          ctx.globalAlpha = fade * at.alpha;
          // 纖長金色手臂與臂釧
          const ag = ctx.createLinearGradient(80, 0, len, 0);
          ag.addColorStop(0, th.goldDeep);
          ag.addColorStop(0.65, at.col);
          ag.addColorStop(1, th.goldBright);
          ctx.fillStyle = ag;
          ctx.beginPath();
          ctx.moveTo(85, -at.w * 0.55);
          ctx.quadraticCurveTo(len * 0.55, -at.w * 0.42, len - 24, -at.w * 0.34);
          ctx.lineTo(len - 24, at.w * 0.34);
          ctx.quadraticCurveTo(len * 0.55, at.w * 0.42, 85, at.w * 0.55);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = th.goldDark; ctx.lineWidth = 2.0; ctx.stroke();
          // 臂釧金環
          ctx.fillStyle = th.goldBright;
          ctx.fillRect(len * 0.62, -at.w * 0.52, 7, at.w * 1.04);
          // 末端蓮花印手掌＋掌心發光慧眼
          ctx.translate(len - 18, 0);
          ctx.fillStyle = th.goldBright;
          ctx.beginPath();
          ctx.ellipse(12, 0, 22, 13, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = th.goldDeep; ctx.lineWidth = 1.8; ctx.stroke();
          ctx.fillStyle = th.jewel;
          ctx.beginPath(); ctx.arc(10, 0, 3.6, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
      }
    }
    ctx.restore();
  }

  // 2. 杏仁形火焰身光（Mandorla）＋旋轉大日如來頭光曼荼羅
  ctx.save();
  ctx.translate(0, -155);
  const hg = ctx.createRadialGradient(0, 0, 35, 0, 0, 340);
  hg.addColorStop(0, th.halo);
  hg.addColorStop(0.5, th.halo2);
  hg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = hg;
  ctx.beginPath(); ctx.arc(0, 0, 340, 0, Math.PI * 2); ctx.fill();

  // 外圈尖頂火焰光背輪廓
  ctx.strokeStyle = th.goldBright; ctx.lineWidth = 3.5;
  ctx.globalAlpha = fade * 0.65;
  ctx.beginPath();
  ctx.moveTo(0, -255);
  ctx.quadraticCurveTo(220, -160, 240, 80);
  ctx.quadraticCurveTo(240, 290, 0, 380);
  ctx.quadraticCurveTo(-240, 290, -240, 80);
  ctx.quadraticCurveTo(-220, -160, 0, -255);
  ctx.closePath();
  ctx.stroke();
  drawDharmaMandala(ctx, 215, t * 0.72, th, false, 3.2);
  ctx.restore();

  // 3. 魁梧莊嚴金身雙肩與福田衣袈裟（金格雕紋）
  const bg = ctx.createLinearGradient(0, -260, 0, 420);
  bg.addColorStop(0, th.goldBright);
  bg.addColorStop(0.28, th.gold);
  bg.addColorStop(0.68, th.goldMid);
  bg.addColorStop(1, 'rgba(120,53,15,0.0)');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(-400, 440);
  ctx.quadraticCurveTo(-350, 75, -152, 8);
  ctx.lineTo(-56, -28);
  ctx.lineTo(56, -28);
  ctx.lineTo(152, 8);
  ctx.quadraticCurveTo(350, 75, 400, 440);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = th.goldBright; ctx.lineWidth = 3.2; ctx.stroke();

  // 袈裟垂褶與金色福田格線
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = th.goldDeep; ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(-165, 10); ctx.quadraticCurveTo(-20, 148, 150, 28);
  ctx.moveTo(-215, 58); ctx.quadraticCurveTo(-12, 220, 195, 98);
  ctx.moveTo(-250, 128); ctx.quadraticCurveTo(0, 285, 240, 178);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,254,245,0.42)'; ctx.lineWidth = 2.0;
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath(); ctx.moveTo(i * 68, 45); ctx.lineTo(i * 92, 340); ctx.stroke();
  }
  // 頸部三道祥瑞紋
  ctx.strokeStyle = th.goldDeep; ctx.lineWidth = 2.4;
  for (const ny of [-18, -8, 2]) {
    ctx.beginPath(); ctx.moveTo(-42, ny); ctx.quadraticCurveTo(0, ny + 10, 42, ny); ctx.stroke();
  }
  ctx.restore();

  // 胸口發光卍字寶印
  ctx.save();
  ctx.translate(0, 56);
  const cg = ctx.createRadialGradient(0, 0, 6, 0, 0, 62);
  cg.addColorStop(0, 'rgba(255,255,255,0.85)');
  cg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(0, 0, 62, 0, Math.PI * 2); ctx.fill();
  drawManji(ctx, 28, th.goldDark, 8.5);
  drawManji(ctx, 28, '#ffffff', 4.5);
  ctx.restore();

  // 4. 莊嚴垂肩長耳垂（附金環寶珠）
  for (const side of [-1, 1]) {
    ctx.fillStyle = th.gold;
    ctx.beginPath();
    ctx.ellipse(side * 102, -112, 19, 58, side * 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = th.goldDeep; ctx.lineWidth = 2.8; ctx.stroke();
    ctx.fillStyle = th.goldBright;
    ctx.beginPath(); ctx.arc(side * 106, -66, 6.5, 0, Math.PI * 2); ctx.fill();
  }

  // 5. 佛陀頭顱、高肉髻、層疊螺髮與髻珠
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.ellipse(0, -142, 98, 114, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = th.goldBright; ctx.lineWidth = 3.2; ctx.stroke();

  // 肉髻底座與螺髮（三層金色圓珠排布）
  ctx.fillStyle = th.goldDeep;
  ctx.beginPath();
  ctx.arc(0, -252, 50, Math.PI * 0.88, Math.PI * 2.12);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = th.gold; ctx.lineWidth = 2.6; ctx.stroke();

  const curlRows = [
    { y: -214, rx: 86, cnt: 9, r: 10 },
    { y: -234, rx: 72, cnt: 7, r: 10 },
    { y: -258, rx: 40, cnt: 5, r: 9 },
    { y: -278, rx: 22, cnt: 3, r: 8 }
  ];
  for (const row of curlRows) {
    for (let i = 0; i < row.cnt; i++) {
      const u = row.cnt === 1 ? 0 : (i / (row.cnt - 1)) * 2 - 1;
      const kx = u * row.rx;
      const ky = row.y + (u * u) * 14;
      ctx.fillStyle = th.goldMid;
      ctx.beginPath(); ctx.arc(kx, ky, row.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = th.goldDark; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.fillStyle = th.goldBright;
      ctx.beginPath(); ctx.arc(kx - 2.5, ky - 2.5, row.r * 0.28, 0, Math.PI * 2); ctx.fill();
    }
  }
  // 頂部寶珠（肉髻珠）
  ctx.fillStyle = th.jewel;
  ctx.beginPath(); ctx.arc(0, -228, 11, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = th.goldBright; ctx.lineWidth = 2.4; ctx.stroke();

  // 6. 慈悲彎眉、雙目（Phase 2 垂簾冥想 -> Phase 3 驟然睜開綻放熾白金光！）
  ctx.strokeStyle = th.goldDark; ctx.lineWidth = 4.6; ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 18, -160);
    ctx.quadraticCurveTo(side * 48, -178, side * 78, -158);
    ctx.stroke();
    if (eyesOpen > 0.1) {
      // 開眼綻放神聖金光
      const eo = clamp(eyesOpen, 0, 1);
      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(side * 22, -138);
      ctx.quadraticCurveTo(side * 48, -138 - 14 * eo, side * 72, -138);
      ctx.quadraticCurveTo(side * 48, -138 + 10 * eo, side * 22, -138);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = th.gold; ctx.lineWidth = 2.4; ctx.stroke();
      // 十字神光
      const ex = side * 47, ey = -138;
      ctx.globalAlpha = fade * eo * 0.9;
      ctx.beginPath();
      ctx.moveTo(ex, ey - 32 * eo); ctx.lineTo(ex + 3, ey - 3); ctx.lineTo(ex + 62 * eo, ey);
      ctx.lineTo(ex + 3, ey + 3); ctx.lineTo(ex, ey + 32 * eo); ctx.lineTo(ex - 3, ey + 3);
      ctx.lineTo(ex - 62 * eo, ey); ctx.lineTo(ex - 3, ey - 3);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.moveTo(side * 22, -138);
      ctx.quadraticCurveTo(side * 48, -124, side * 70, -138);
      ctx.stroke();
    }
  }

  // 耀眼眉心白毫（八芒星光）
  const ur = 1 + Math.sin(t * 10) * 0.12 + eyesOpen * 0.45;
  ctx.save();
  ctx.translate(0, -178);
  ctx.scale(ur, ur);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, -34); ctx.lineTo(4, -5); ctx.lineTo(38, 0); ctx.lineTo(4, 5);
  ctx.lineTo(0, 34); ctx.lineTo(-4, 5); ctx.lineTo(-38, 0); ctx.lineTo(-4, -5);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = th.jewel;
  ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // 端莊鼻唇
  ctx.strokeStyle = th.goldDeep; ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(0, -148); ctx.lineTo(0, -110); ctx.moveTo(-11, -110); ctx.lineTo(11, -110);
  ctx.moveTo(-26, -86); ctx.quadraticCurveTo(0, -72, 26, -86);
  ctx.stroke();

  ctx.restore();
}

/* 輔助：繪製單道天降金色聖光柱（Phase 2 十方接引聖光，含白熾核心、螺旋金帶與懸浮印記） */
function drawJudgmentPillar(ctx, pl, t, th, fade) {
  const p = 1 - pl.life / pl.maxLife;
  const a = p < 0.14 ? easeOut(p / 0.14) : easeOut(1 - (p - 0.14) / 0.86);
  if (a <= 0.01) return;
  const w = pl.w * (0.72 + Math.sin(p * Math.PI) * 0.42);

  ctx.save();
  ctx.globalAlpha = fade * a;

  // 外層輝煌金光幕
  const cg = ctx.createLinearGradient(pl.x - w, 0, pl.x + w, 0);
  cg.addColorStop(0, 'rgba(0,0,0,0)');
  cg.addColorStop(0.24, th.goldMid);
  cg.addColorStop(0.45, th.gold);
  cg.addColorStop(0.5, '#ffffff');
  cg.addColorStop(0.55, th.gold);
  cg.addColorStop(0.76, th.goldMid);
  cg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = cg;
  ctx.fillRect(pl.x - w, 0, w * 2, CONFIG.GROUND_Y + 18);

  // 內部螺旋纏繞金白流光帶
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.2;
  ctx.globalAlpha = fade * a * 0.82;
  ctx.beginPath();
  for (let i = 0; i <= 14; i++) {
    const u = i / 14;
    const py = lerp(0, CONFIG.GROUND_Y, u);
    const px = pl.x + Math.sin(u * Math.PI * 5 + t * 22 + pl.phase) * w * 0.52;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // 頂部天空小法陣與地面 3D 爆發蓮環
  ctx.strokeStyle = th.goldBright; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(pl.x, CONFIG.GROUND_Y + 4, w * (1.2 + p * 0.9), w * 0.28, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

/* 輔助：繪製超巨型、雕塑性強烈的「如來神掌」（指尖朝下，原點為掌底中心 (cx, botY)） */
function drawColossalBuddhaPalm(ctx, cx, botY, t, fade, pal, th, slammed, slamAge) {
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.translate(cx, botY);
  if (slammed) {
    const vib = Math.sin(t * 76) * Math.max(0, 1 - slamAge * 2.2) * 0.016;
    ctx.rotate(vib);
  }

  // 裁切於地平線上方，貫地時指尖穩穩貼合巨型掌印深坑
  ctx.save();
  ctx.beginPath();
  ctx.rect(-480, -620, 960, (CONFIG.GROUND_Y + 18 - botY) + 620);
  ctx.clip();

  // 1. 下降時的雙層音爆破雲氣錐（超強烈空間壓迫感）
  if (!slammed) {
    ctx.save();
    ctx.globalAlpha = fade * 0.68;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(-340, -290); ctx.quadraticCurveTo(0, 165, 340, -290);
    ctx.stroke();
    ctx.strokeStyle = th.gold; ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(-390, -340); ctx.quadraticCurveTo(0, 195, 390, -340);
    ctx.stroke();
    ctx.strokeStyle = th.goldMid; ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(-430, -400); ctx.quadraticCurveTo(0, 80, 430, -400);
    ctx.stroke();
    ctx.restore();
  }

  // 2. 向上飛舞的兩條華麗金色「天衣飄帶」
  for (const side of [-1, 1]) {
    const sw1 = Math.sin(t * 10 + side * 1.3) * 48;
    const sw2 = Math.cos(t * 7.5 + side * 2.1) * 76;
    ctx.save();
    ctx.globalAlpha = fade * 0.78;
    ctx.fillStyle = side === -1 ? th.gold : th.goldMid;
    ctx.beginPath();
    ctx.moveTo(side * 125, -400);
    ctx.quadraticCurveTo(side * 220 + sw1, -490, side * 310 + sw2, -620);
    ctx.lineTo(side * 270 + sw2, -620);
    ctx.quadraticCurveTo(side * 185 + sw1, -485, side * 95, -405);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 3. 巨掌外層神聖金光外暈（整體放大 1.24 倍，鋪滿半個螢幕！）
  ctx.save();
  ctx.scale(1.24, 1.18);

  const hg = ctx.createRadialGradient(0, -140, 40, 0, -140, 290);
  hg.addColorStop(0, th.halo);
  hg.addColorStop(0.55, th.halo2);
  hg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = hg;
  ctx.beginPath(); ctx.arc(0, -140, 290, 0, Math.PI * 2); ctx.fill();

  // 手腕後方巨型鑲玉金佛珠手串（9 顆）
  ctx.save();
  ctx.translate(0, -345);
  for (let i = -4; i <= 4; i++) {
    const u = i / 4;
    const bx = u * 136;
    const by = Math.cos(u * 1.15) * 16;
    const isMid = i === 0;
    const br = isMid ? 28 : 23;
    ctx.fillStyle = isMid ? th.jewel : th.goldDeep;
    ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = th.goldBright; ctx.lineWidth = 3.2; ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(bx - 6, by - 7, 6.8, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  // 4. 雕塑性巨型五指（向下張開，含亮暗切面、指節金紋、蓮瓣指尖與咒文微光）
  const pg = ctx.createLinearGradient(-170, -380, 170, 120);
  pg.addColorStop(0, th.goldBright);
  pg.addColorStop(0.30, th.gold);
  pg.addColorStop(0.72, th.goldMid);
  pg.addColorStop(1, th.goldDeep);

  const fingers = [
    { x: -138, y: -178, ang:  0.88, len: 144, w: 32 },
    { x:  -94, y:  -92, ang:  0.22, len: 168, w: 29 },
    { x:  -28, y:  -66, ang:  0.04, len: 184, w: 30 },
    { x:   38, y:  -70, ang: -0.09, len: 170, w: 29 },
    { x:  102, y:  -96, ang: -0.26, len: 142, w: 26 }
  ];
  for (const fg of fingers) {
    ctx.save();
    ctx.translate(fg.x, fg.y);
    ctx.rotate(fg.ang);
    // 主指身
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.moveTo(-fg.w, -20);
    ctx.lineTo(-fg.w * 0.86, fg.len - fg.w);
    ctx.arc(0, fg.len - fg.w, fg.w * 0.86, Math.PI, 0, true);
    ctx.lineTo(fg.w, -20);
    ctx.closePath();
    ctx.fill();
    // 左側熾白受光面
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.moveTo(-fg.w, -18);
    ctx.lineTo(-fg.w * 0.86, fg.len - fg.w);
    ctx.lineTo(-fg.w * 0.15, fg.len - fg.w * 0.5);
    ctx.lineTo(-fg.w * 0.2, -18);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = th.goldDark; ctx.lineWidth = 4.4;
    ctx.beginPath();
    ctx.moveTo(-fg.w, -20);
    ctx.lineTo(-fg.w * 0.86, fg.len - fg.w);
    ctx.arc(0, fg.len - fg.w, fg.w * 0.86, Math.PI, 0, true);
    ctx.lineTo(fg.w, -20);
    ctx.closePath();
    ctx.stroke();
    // 指節雙紋與金光線
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.0; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-fg.w * 0.56, fg.len * 0.30); ctx.lineTo(fg.w * 0.56, fg.len * 0.30);
    ctx.moveTo(-fg.w * 0.48, fg.len * 0.58); ctx.lineTo(fg.w * 0.48, fg.len * 0.58);
    ctx.stroke();
    // 指腹螺紋亮點
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.ellipse(0, fg.len - fg.w * 0.85, fg.w * 0.36, fg.w * 0.46, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // 5. 厚實寬廣巨掌心（帶立體掌丘亮面與雕刻掌紋）
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.moveTo(-122, -342);
  ctx.lineTo(122, -342);
  ctx.quadraticCurveTo(164, -220, 140, -90);
  ctx.quadraticCurveTo(0, -38, -140, -90);
  ctx.quadraticCurveTo(-166, -220, -122, -342);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = th.goldDark; ctx.lineWidth = 5.0; ctx.stroke();

  // 掌緣白熾高光
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(-116, -334);
  ctx.quadraticCurveTo(-156, -220, -132, -96);
  ctx.stroke();

  // 三大深雕掌紋
  ctx.strokeStyle = 'rgba(92, 34, 6, 0.65)'; ctx.lineWidth = 4.2; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-112, -148); ctx.quadraticCurveTo(-12, -116, 102, -140);
  ctx.moveTo(-102, -200); ctx.quadraticCurveTo(6, -168, 112, -206);
  ctx.moveTo(-106, -146); ctx.quadraticCurveTo(-36, -220, -32, -312);
  ctx.stroke();

  // 6. 掌心中央旋轉發光「千輻輪相」＋「卍」字寶印
  ctx.save();
  ctx.translate(0, -210);
  const cg = ctx.createRadialGradient(0, 0, 10, 0, 0, 96);
  cg.addColorStop(0, 'rgba(255,255,255,0.92)');
  cg.addColorStop(0.55, th.halo);
  cg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(0, 0, 96, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(t * 2.4);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4.6;
  ctx.beginPath(); ctx.arc(0, 0, 62, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = th.goldDeep; ctx.lineWidth = 2.8;
  ctx.setLineDash([12, 8]);
  ctx.beginPath(); ctx.arc(0, 0, 76, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 38, Math.sin(a) * 38);
    ctx.lineTo(Math.cos(a) * 62, Math.sin(a) * 62);
    ctx.stroke();
  }
  drawManji(ctx, 30, th.goldDark, 9.5);
  drawManji(ctx, 30, '#ffffff', 4.6);
  ctx.restore();

  ctx.restore(); // end scale
  ctx.restore(); // end ground clip
  ctx.restore();
}

/* 輔助：繪製貫地後向左右翻滾的輝煌金色雲浪 */
function drawShockwaveCloud(ctx, tx, age, th, fade) {
  if (age <= 0 || age > 1.15) return;
  const p = easeOut(clamp(age / 0.85, 0, 1));
  const a = clamp(1 - age / 1.12, 0, 1) * fade;
  if (a <= 0.01) return;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const dist = (85 + i * 78) + p * (360 + i * 85);
      const r = (48 - i * 6) + p * 42;
      const px = tx + side * dist;
      const py = CONFIG.GROUND_Y - r * 0.42 + i * 4;
      ctx.save();
      ctx.globalAlpha = a * (0.85 - i * 0.14);
      const g = ctx.createRadialGradient(px, py - r * 0.25, r * 0.1, px, py, r);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.45, th.gold);
      g.addColorStop(1, 'rgba(217,119,6,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(px, py, r * 1.45, r * 0.92, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }
}

const SWORD_RUNES = ['劍', '斬', '破', '歸', '宗', '鋒', '決', '凌'];
const SWORD_FONT = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",serif';
// 八卦三爻編碼（由內向外，1=陽爻實線、0=陰爻斷線）
const BAGUA_TRIGRAMS = [
  [1, 1, 1], [1, 1, 0], [1, 0, 1], [1, 0, 0],
  [0, 1, 1], [0, 1, 0], [0, 0, 1], [0, 0, 0]
];

/* 輔助：取得萬劍歸宗主題配色（預設青翠墨金；2P 鏡像紫微星金；暖色赤金） */
function getSwordTheme(pal) {
  if (pal.name === 'purple') {
    return {
      skyTop: '#0d051a', skyMid: '#240f40', skyBot: '#110620', skyP3: '#070210',
      moonHi: '#faf5ff', moonMid: '#e9d5ff', moonLo: '#9333ea', moonEdge: '#3b0764',
      halo: 'rgba(192,132,252,0.44)', halo2: 'rgba(250,204,21,0.18)',
      mtn1: '#150826', mtn2: '#0e051c', mtn3: '#07020e',
      mist: 'rgba(168,85,247,0.22)', cloud: 'rgba(233,213,255,0.16)',
      rune: 'rgba(254,240,138,0.72)', ring: 'rgba(192,132,252,0.62)', ring2: 'rgba(250,204,21,0.52)',
      gold: '#fde047', goldDeep: '#b45309', gem: '#c084fc', tassel: '#f43f5e',
      seal: '#e9d5ff', sealStroke: '#fde047', cutBg0: '#1e0b36', cutBg1: '#4c1d95',
      stamp: '#9f1239'
    };
  }
  if (pal.name === 'red') {
    return {
      skyTop: '#160605', skyMid: '#3b110b', skyBot: '#170604', skyP3: '#0b0202',
      moonHi: '#fffbeb', moonMid: '#fde047', moonLo: '#f97316', moonEdge: '#7c2d12',
      halo: 'rgba(251,146,60,0.46)', halo2: 'rgba(253,224,71,0.2)',
      mtn1: '#260b07', mtn2: '#1a0705', mtn3: '#0d0302',
      mist: 'rgba(239,68,68,0.22)', cloud: 'rgba(254,240,138,0.15)',
      rune: 'rgba(254,243,199,0.75)', ring: 'rgba(251,146,60,0.62)', ring2: 'rgba(253,224,71,0.55)',
      gold: '#fde047', goldDeep: '#b45309', gem: '#ef4444', tassel: '#facc15',
      seal: '#fef08a', sealStroke: '#f97316', cutBg0: '#330c07', cutBg1: '#7f1d1d',
      stamp: '#b91c1c'
    };
  }
  return {
    skyTop: '#02120d', skyMid: '#072e23', skyBot: '#041a14', skyP3: '#010a07',
    moonHi: '#fffef5', moonMid: '#fef3c7', moonLo: '#d4af37', moonEdge: '#713f12',
    halo: 'rgba(254,243,199,0.42)', halo2: 'rgba(16,185,129,0.24)',
    mtn1: '#052119', mtn2: '#031711', mtn3: '#020c09',
    mist: 'rgba(16,185,129,0.2)', cloud: 'rgba(209,250,229,0.15)',
    rune: 'rgba(254,243,199,0.74)', ring: 'rgba(52,211,153,0.62)', ring2: 'rgba(253,230,138,0.54)',
    gold: '#fde68a', goldDeep: '#b45309', gem: '#34d399', tassel: '#dc2626',
    seal: '#d1fae5', sealStroke: '#fde68a', cutBg0: '#04231a', cutBg1: '#065f46',
    stamp: '#b91c1c'
  };
}

/* 輔助：繪製旋轉太極八卦劍陣（可選擇是否帶中央太極與文字） */
function drawTaijiBagua(ctx, r, t, th, withTaiji = true, withRunes = true, lw = 2.6) {
  ctx.save();
  // 外層順時針八卦環
  ctx.save();
  ctx.rotate(t * 0.36);
  ctx.strokeStyle = th.ring;
  ctx.lineWidth = lw;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([r * 0.09, r * 0.045, r * 0.025, r * 0.045]);
  ctx.beginPath(); ctx.arc(0, 0, r * 1.12, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);

  // 繪製八卦三爻
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const bars = BAGUA_TRIGRAMS[i];
    ctx.save();
    ctx.rotate(a);
    ctx.strokeStyle = th.gold;
    ctx.lineWidth = Math.max(1.6, lw * 0.9);
    ctx.lineCap = 'butt';
    const bw = r * 0.14;
    for (let b = 0; b < 3; b++) {
      const by = -r * (0.86 + b * 0.048);
      ctx.beginPath();
      if (bars[b]) {
        ctx.moveTo(-bw, by); ctx.lineTo(bw, by);
      } else {
        ctx.moveTo(-bw, by); ctx.lineTo(-bw * 0.22, by);
        ctx.moveTo(bw * 0.22, by); ctx.lineTo(bw, by);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();

  // 中層逆時針星陣與劍訣字樣
  ctx.save();
  ctx.rotate(-t * 0.52);
  ctx.strokeStyle = th.ring2;
  ctx.lineWidth = Math.max(1.4, lw * 0.78);
  ctx.beginPath(); ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a1 = (i / 8) * Math.PI * 2;
    const a2 = ((i + 3) / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a1) * r * 0.78, Math.sin(a1) * r * 0.78);
    ctx.lineTo(Math.cos(a2) * r * 0.78, Math.sin(a2) * r * 0.78);
    ctx.stroke();
  }
  if (withRunes) {
    ctx.font = `900 ${Math.max(11, Math.round(r * 0.082))}px ` + SWORD_FONT;
    ctx.fillStyle = th.rune;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let i = 0; i < 8; i++) {
      ctx.save();
      ctx.rotate((i / 8) * Math.PI * 2 + Math.PI / 8);
      ctx.fillText(SWORD_RUNES[i], 0, -r * 1.06);
      ctx.restore();
    }
  }
  ctx.restore();

  // 中央旋轉太極陰陽圖（半透明水墨金）
  if (withTaiji) {
    const tr = r * 0.36;
    ctx.save();
    ctx.rotate(t * 0.85);
    const prevA = ctx.globalAlpha;
    ctx.globalAlpha = prevA * 0.34;
    ctx.fillStyle = th.moonHi;
    ctx.beginPath(); ctx.arc(0, 0, tr, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#040a08';
    ctx.beginPath();
    ctx.arc(0, 0, tr, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.arc(0, tr * 0.5, tr * 0.5, Math.PI * 0.5, -Math.PI * 0.5, true);
    ctx.arc(0, -tr * 0.5, tr * 0.5, Math.PI * 0.5, -Math.PI * 0.5, false);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = th.moonHi;
    ctx.beginPath(); ctx.arc(0, tr * 0.5, tr * 0.14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#040a08';
    ctx.beginPath(); ctx.arc(0, -tr * 0.5, tr * 0.14, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = prevA * 0.7;
    ctx.strokeStyle = th.gold; ctx.lineWidth = lw * 0.9;
    ctx.beginPath(); ctx.arc(0, 0, tr, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/* 輔助：繪製單把精細靈劍（3 種古典仙劍廓形：青鋒漢劍、闊刃龍泉、流光飛針） */
function drawRefinedSpiritSword(ctx, x, y, ang, len, halfW, kind, pal, th, alpha = 1, t = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.globalAlpha *= alpha;

  const gx = -len * 0.24;
  const bx = len * 0.78;
  const hx = -len * 0.43;
  const wMul = kind === 1 ? 1.24 : kind === 2 ? 0.64 : 0.88;
  const bw = halfW * wMul;
  const midX = kind === 1 ? len * 0.54 : len * 0.62;

  const prevA = ctx.globalAlpha;
  ctx.globalAlpha = prevA * 0.78;
  ctx.fillStyle = pal.deep;
  ctx.beginPath();
  ctx.moveTo(gx, -bw * 1.42);
  ctx.lineTo(midX, -bw * 0.92);
  ctx.lineTo(bx + bw * 1.15, 0);
  ctx.lineTo(midX, bw * 0.92);
  ctx.lineTo(gx, bw * 1.42);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = prevA;

  // 雙切面劍刃
  ctx.fillStyle = pal.mid;
  ctx.beginPath();
  ctx.moveTo(gx + 1, -bw);
  ctx.lineTo(midX, -bw * 0.62);
  ctx.lineTo(bx, 0);
  ctx.lineTo(gx + 1, 0);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = pal.hot;
  ctx.beginPath();
  ctx.moveTo(gx + 1, 0);
  ctx.lineTo(bx, 0);
  ctx.lineTo(midX, bw * 0.62);
  ctx.lineTo(gx + 1, bw);
  ctx.closePath();
  ctx.fill();

  // 白熾中央劍脊
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(1.2, bw * 0.34);
  ctx.beginPath();
  ctx.moveTo(gx + 2, 0);
  ctx.lineTo(bx - 1, 0);
  ctx.stroke();

  if (kind === 1 && len >= 92) {
    ctx.fillStyle = '#ffffff';
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.arc(gx + len * (0.14 + k * 0.14), 0, Math.max(1.1, bw * 0.2), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 細長纏柄與鎏金劍首
  ctx.fillStyle = '#111827';
  ctx.fillRect(hx, -bw * 0.44, gx - hx, bw * 0.88);
  ctx.strokeStyle = th.goldDeep; ctx.lineWidth = 1.0;
  ctx.strokeRect(hx, -bw * 0.44, gx - hx, bw * 0.88);
  ctx.fillStyle = th.gold;
  ctx.beginPath(); ctx.arc(hx, 0, Math.max(2.0, bw * 0.62), 0, Math.PI * 2); ctx.fill();

  // 微翹流雲劍格
  const gw = kind === 1 ? bw * 2.55 : kind === 2 ? bw * 1.9 : bw * 2.25;
  ctx.fillStyle = th.gold;
  ctx.beginPath();
  ctx.moveTo(gx - bw * 0.5, -gw);
  ctx.quadraticCurveTo(gx + bw * 0.95, -gw * 0.56, gx + bw * 0.72, 0);
  ctx.quadraticCurveTo(gx + bw * 0.95, gw * 0.56, gx - bw * 0.5, gw);
  ctx.quadraticCurveTo(gx - bw * 0.08, 0, gx - bw * 0.5, -gw);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#141318'; ctx.lineWidth = 1.0; ctx.stroke();

  ctx.fillStyle = th.gem;
  ctx.beginPath(); ctx.arc(gx + bw * 0.2, 0, Math.max(1.4, bw * 0.34), 0, Math.PI * 2); ctx.fill();

  if (halfW >= 5.8) {
    const sw = Math.sin(t * 18 + x * 0.05) * 4.5;
    ctx.strokeStyle = th.tassel;
    ctx.lineWidth = Math.max(1.2, bw * 0.3);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hx - 1, 0);
    ctx.quadraticCurveTo(hx - 10, sw * 0.5, hx - 18, sw);
    ctx.stroke();
  }

  ctx.restore();
}

/* 輔助：繪製終結技「巨型天劍」（垂直向下，原點為劍尖 (tipX, tipY)） */
function drawCelestialGiantSword(ctx, tipX, tipY, t, fade, pal, th, planted) {
  const bladeLen = 435;
  const hiltLen = 115;
  const bw = 46;
  const tipStart = -90;

  ctx.save();
  ctx.globalAlpha *= fade;
  ctx.translate(tipX, tipY);
  if (planted) {
    const vib = Math.sin(t * 68) * Math.max(0, 1 - (t - 2.68) * 2.2) * 0.012;
    ctx.rotate(vib);
  }

  ctx.save();
  ctx.beginPath();
  ctx.rect(-320, -bladeLen - hiltLen - 220, 640, (CONFIG.GROUND_Y + 26 - tipY) + bladeLen + hiltLen + 220);
  ctx.clip();

  const prevA = ctx.globalAlpha;
  ctx.globalAlpha = prevA * 0.52;
  ctx.fillStyle = pal.mid;
  ctx.beginPath();
  ctx.moveTo(-bw * 1.42, -bladeLen);
  ctx.lineTo(-bw * 1.05, tipStart);
  ctx.lineTo(0, 26);
  ctx.lineTo(bw * 1.05, tipStart);
  ctx.lineTo(bw * 1.42, -bladeLen);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = prevA;

  // 雙切面巨劍刃身
  const lg = ctx.createLinearGradient(-bw, -bladeLen, 0, 0);
  lg.addColorStop(0, pal.hot); lg.addColorStop(0.55, '#ffffff'); lg.addColorStop(1, pal.core);
  ctx.fillStyle = lg;
  ctx.beginPath();
  ctx.moveTo(-bw, -bladeLen); ctx.lineTo(-bw * 0.72, tipStart); ctx.lineTo(0, 0); ctx.lineTo(0, -bladeLen);
  ctx.closePath(); ctx.fill();

  const rg = ctx.createLinearGradient(0, -bladeLen, bw, 0);
  rg.addColorStop(0, pal.deep); rg.addColorStop(0.55, pal.mid); rg.addColorStop(1, pal.hot);
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.moveTo(0, -bladeLen); ctx.lineTo(0, 0); ctx.lineTo(bw * 0.72, tipStart); ctx.lineTo(bw, -bladeLen);
  ctx.closePath(); ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-bw, -bladeLen); ctx.lineTo(-bw * 0.72, tipStart); ctx.lineTo(0, 0);
  ctx.lineTo(bw * 0.72, tipStart); ctx.lineTo(bw, -bladeLen);
  ctx.closePath();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.2; ctx.stroke();

  // 中央寬闊銘文血槽與「萬劍歸宗」發光直書
  ctx.fillStyle = pal.dark;
  ctx.globalAlpha = prevA * 0.78;
  ctx.beginPath();
  ctx.moveTo(-16, -bladeLen + 14);
  ctx.lineTo(-10, tipStart - 26);
  ctx.lineTo(0, tipStart + 8);
  ctx.lineTo(10, tipStart - 26);
  ctx.lineTo(16, -bladeLen + 14);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = prevA;
  ctx.strokeStyle = th.gold; ctx.lineWidth = 2.0; ctx.stroke();

  ctx.font = '900 26px ' + SWORD_FONT;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ['萬', '劍', '歸', '宗'].forEach((ch, idx) => {
    const ry = -bladeLen + 78 + idx * 68;
    ctx.fillStyle = th.gold;
    ctx.fillText(ch, 0, ry);
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = prevA * (0.45 + Math.sin(t * 14 - idx) * 0.3);
    ctx.fillText(ch, 0, ry);
    ctx.globalAlpha = prevA;
  });

  // 劍鍔浮雕
  ctx.fillStyle = th.goldDeep;
  ctx.beginPath();
  ctx.moveTo(-bw * 0.9, -bladeLen + 6);
  ctx.lineTo(bw * 0.9, -bladeLen + 6);
  ctx.lineTo(bw * 0.42, -bladeLen + 52);
  ctx.lineTo(0, -bladeLen + 36);
  ctx.lineTo(-bw * 0.42, -bladeLen + 52);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = th.gold; ctx.lineWidth = 2.4; ctx.stroke();

  // 兩條向上飛揚的流光劍穗
  const pomY = -bladeLen - hiltLen;
  for (const side of [-1, 1]) {
    const sw1 = Math.sin(t * 12 + side) * 28;
    const sw2 = Math.cos(t * 9 + side * 1.7) * 44;
    ctx.fillStyle = side === -1 ? th.tassel : th.gold;
    ctx.globalAlpha = prevA * 0.9;
    ctx.beginPath();
    ctx.moveTo(side * 6, pomY);
    ctx.quadraticCurveTo(side * 44 + sw1, pomY - 62, side * 68 + sw2, pomY - 140);
    ctx.lineTo(side * 52 + sw2, pomY - 134);
    ctx.quadraticCurveTo(side * 28 + sw1, pomY - 56, 0, pomY - 4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = prevA;

  // 華麗劍柄與蓮華寶珠劍首
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(-15, pomY, 30, hiltLen);
  ctx.strokeStyle = th.gold; ctx.lineWidth = 2.6;
  ctx.strokeRect(-15, pomY, 30, hiltLen);
  ctx.lineWidth = 2.0;
  for (let hy = pomY + 18; hy < -bladeLen - 12; hy += 22) {
    ctx.beginPath();
    ctx.moveTo(-13, hy - 10); ctx.lineTo(13, hy + 10);
    ctx.moveTo(13, hy - 10); ctx.lineTo(-13, hy + 10);
    ctx.stroke();
  }
  ctx.fillStyle = th.gold;
  ctx.beginPath();
  ctx.moveTo(0, pomY - 36);
  ctx.quadraticCurveTo(26, pomY - 14, 20, pomY + 6);
  ctx.lineTo(-20, pomY + 6);
  ctx.quadraticCurveTo(-26, pomY - 14, 0, pomY - 36);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#141318'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = th.gem;
  ctx.beginPath(); ctx.arc(0, pomY - 9, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(-3, pomY - 12, 3, 0, Math.PI * 2); ctx.fill();

  // 龍翼流雲雙層巨型劍格
  const gy = -bladeLen;
  ctx.fillStyle = th.goldDeep;
  ctx.beginPath();
  ctx.moveTo(0, gy - 42);
  ctx.quadraticCurveTo(68, gy - 30, 136, gy - 68);
  ctx.quadraticCurveTo(106, gy - 8, 90, gy + 16);
  ctx.quadraticCurveTo(52, gy + 36, 0, gy + 26);
  ctx.quadraticCurveTo(-52, gy + 36, -90, gy + 16);
  ctx.quadraticCurveTo(-106, gy - 8, -136, gy - 68);
  ctx.quadraticCurveTo(-68, gy - 30, 0, gy - 42);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#141318'; ctx.lineWidth = 3.5; ctx.stroke();

  ctx.fillStyle = th.gold;
  ctx.beginPath();
  ctx.moveTo(0, gy - 32);
  ctx.quadraticCurveTo(56, gy - 20, 116, gy - 50);
  ctx.quadraticCurveTo(90, gy - 6, 74, gy + 10);
  ctx.quadraticCurveTo(42, gy + 24, 0, gy + 16);
  ctx.quadraticCurveTo(-42, gy + 24, -74, gy + 10);
  ctx.quadraticCurveTo(-90, gy - 6, -116, gy - 50);
  ctx.quadraticCurveTo(-56, gy - 20, 0, gy - 32);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#09090d';
  ctx.beginPath(); ctx.moveTo(0, gy - 22); ctx.lineTo(20, gy - 4); ctx.lineTo(0, gy + 16); ctx.lineTo(-20, gy - 4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = th.gem;
  ctx.beginPath(); ctx.moveTo(0, gy - 16); ctx.lineTo(14, gy - 4); ctx.lineTo(0, gy + 10); ctx.lineTo(-14, gy - 4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(-4, gy - 8, 3.8, 0, Math.PI * 2); ctx.fill();

  // 螺旋纏繞劍身的白色流風氣帶
  ctx.strokeStyle = '#ffffff';
  ctx.globalAlpha = prevA * (planted ? 0.42 : 0.78);
  ctx.lineWidth = planted ? 4 : 7;
  ctx.lineCap = 'round';
  for (let s = 0; s < 2; s++) {
    ctx.beginPath();
    for (let i = 0; i <= 18; i++) {
      const u = i / 18;
      const sy = lerp(-bladeLen + 10, -18, u);
      const ang = u * Math.PI * 4.5 + t * 18 + s * Math.PI;
      const sx = Math.cos(ang) * lerp(bw * 1.45, bw * 0.9, u);
      if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
    }
    ctx.stroke();
  }

  ctx.restore();
  ctx.restore();
}

const HYAKKI_RUNES = ['鬼', '夜', '封', '滅', '魂', '冥', '妖', '敕'];
const HYAKKI_BANNER_CHARS = ['百', '鬼', '夜', '行', '冥', '妖', '封', '魂'];
const HYAKKI_FONT = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",serif';

/* 輔助：繪製一張帶硃砂符文與細微捲曲感的鎮魂符咒 */
function drawHyakkiTalisman(ctx, rune, glowCol = null) {
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.moveTo(-5.5, -13);
  ctx.quadraticCurveTo(0, -14.2, 5.5, -13);
  ctx.quadraticCurveTo(6.6, 0, 5.2, 13);
  ctx.quadraticCurveTo(0, 14.0, -5.2, 13);
  ctx.quadraticCurveTo(-6.4, 0, -5.5, -13);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 1.1;
  ctx.strokeRect(-3.6, -10.5, 7.2, 21);
  // 頂部敕令三勾
  ctx.beginPath();
  ctx.moveTo(-2.4, -7.8); ctx.lineTo(0, -9.2); ctx.lineTo(2.4, -7.8);
  ctx.moveTo(0, -8.8); ctx.lineTo(0, 9.2);
  ctx.stroke();
  ctx.font = '900 7.5px ' + HYAKKI_FONT;
  ctx.fillStyle = '#b91c1c';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(rune || '封', 0, 0.5);
  ctx.strokeStyle = glowCol || '#141318';
  ctx.lineWidth = glowCol ? 1.5 : 1.1;
  ctx.beginPath();
  ctx.moveTo(-5.5, -13); ctx.lineTo(5.5, -13); ctx.lineTo(5.2, 13); ctx.lineTo(-5.2, 13);
  ctx.closePath();
  ctx.stroke();
}

/* 輔助：繪製單隻精細百鬼妖怪（6 種造型） */
function drawHyakkiYokai(ctx, g, t, f, pal, isWarm) {
  const palette = g.tint === 'crimson'
    ? { rim: '#f87171', aura: '#7f1d1d', eye: '#fef08a', core: '#ef4444' }
    : g.tint === 'gold'
      ? { rim: '#fde047', aura: '#78350f', eye: '#ffffff', core: '#f59e0b' }
      : g.tint === 'cyan'
        ? { rim: '#67e8f9', aura: '#164e63', eye: '#ffffff', core: '#06b6d4' }
        : isWarm
          ? { rim: '#fdba74', aura: '#7c2d12', eye: '#fef08a', core: '#f97316' }
          : { rim: '#e9d5ff', aura: '#3b0764', eye: '#f0abfc', core: '#a855f7' };

  const w1 = Math.sin(t * 16 + g.phase);
  const w2 = Math.cos(t * 13 + g.phase * 1.4);

  ctx.save();
  ctx.translate(g.x, g.y);
  ctx.scale(f * g.sz, g.sz);

  // 外層流動陰氣／鬼火拖尾（雙層火焰帶）
  ctx.save();
  ctx.globalAlpha *= 0.55;
  ctx.fillStyle = palette.aura;
  ctx.beginPath();
  ctx.moveTo(32, -2);
  ctx.quadraticCurveTo(10, -34, -26, -24 + w1 * 5);
  ctx.lineTo(-118 - w2 * 16, -8 + w1 * 7);
  ctx.lineTo(-76, 0);
  ctx.lineTo(-132 + w1 * 18, 6 - w2 * 6);
  ctx.lineTo(-74, 14);
  ctx.lineTo(-108 - w2 * 12, 24 + w1 * 5);
  ctx.lineTo(-24, 24);
  ctx.quadraticCurveTo(10, 34, 32, -2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = palette.core;
  ctx.globalAlpha *= 0.65;
  ctx.beginPath();
  ctx.moveTo(24, 0);
  ctx.quadraticCurveTo(4, -22, -22, -14);
  ctx.lineTo(-82, -2 + w1 * 4);
  ctx.lineTo(-56, 6);
  ctx.lineTo(-88, 12 + w2 * 4);
  ctx.lineTo(-20, 16);
  ctx.quadraticCurveTo(6, 22, 24, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  if (g.kind === 0) {
    // 1. 般若惡鬼（雕塑感雙角、披散黑髮、金瞳獠牙）
    ctx.fillStyle = '#07040d';
    for (let i = -2; i <= 2; i++) {
      const hy = i * 9;
      ctx.beginPath();
      ctx.moveTo(-4, hy - 5);
      ctx.quadraticCurveTo(-34, hy + Math.sin(t * 15 + i + g.phase) * 8, -58 - Math.abs(i) * 6, hy + 2);
      ctx.lineTo(-32, hy + 6);
      ctx.closePath();
      ctx.fill();
    }
    // 臉部面具輪廓
    ctx.fillStyle = '#190b2a';
    ctx.beginPath();
    ctx.moveTo(30, -2);
    ctx.quadraticCurveTo(28, -22, 10, -25);
    ctx.lineTo(-10, -21);
    ctx.lineTo(-18, -6);
    ctx.lineTo(-14, 10);
    ctx.lineTo(-2, 23);
    ctx.quadraticCurveTo(16, 28, 28, 14);
    ctx.quadraticCurveTo(33, 6, 30, -2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = palette.rim;
    ctx.lineWidth = 2.0;
    ctx.stroke();
    // 面部顴骨與額頭暗紅／紫高光
    ctx.fillStyle = palette.aura;
    ctx.beginPath();
    ctx.moveTo(24, -14); ctx.lineTo(6, -10); ctx.lineTo(14, -2); ctx.closePath();
    ctx.moveTo(-8, -12); ctx.lineTo(2, -8); ctx.lineTo(-6, 0); ctx.closePath();
    ctx.fill();
    // 雙彎角（象牙金紋）
    const drawHorn = (bx, by, tx, ty, cx, cy) => {
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.moveTo(bx - 4, by);
      ctx.quadraticCurveTo(cx, cy, tx, ty);
      ctx.quadraticCurveTo(cx + 6, cy + 5, bx + 4, by + 2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#141318'; ctx.lineWidth = 1.6; ctx.stroke();
    };
    drawHorn(-2, -22, -16, -44, -14, -30);
    drawHorn(14, -21, 16, -42, 20, -29);
    // 眉弓與發光金瞳
    ctx.fillStyle = '#07040d';
    ctx.beginPath();
    ctx.moveTo(-6, -11); ctx.lineTo(10, -4); ctx.lineTo(-2, 1); ctx.closePath();
    ctx.moveTo(26, -10); ctx.lineTo(14, -4); ctx.lineTo(24, 1); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = palette.eye;
    ctx.beginPath();
    ctx.arc(1, -5, 2.8, 0, Math.PI * 2);
    ctx.arc(19, -5, 2.6, 0, Math.PI * 2);
    ctx.fill();
    // 裂口與銳利尖牙
    ctx.fillStyle = '#050208';
    ctx.beginPath();
    ctx.moveTo(-5, 9);
    ctx.quadraticCurveTo(12, 4, 26, 9);
    ctx.quadraticCurveTo(22, 21, 10, 21);
    ctx.quadraticCurveTo(-1, 20, -5, 9);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    for (let tx = -1; tx <= 21; tx += 5.5) {
      const h = (tx < 2 || tx > 18) ? 7 : 4.2;
      ctx.moveTo(tx, 8); ctx.lineTo(tx + 2.2, 8 + h); ctx.lineTo(tx + 4.4, 8);
      ctx.moveTo(tx + 0.6, 19); ctx.lineTo(tx + 2.4, 19 - h * 0.75); ctx.lineTo(tx + 4.2, 19);
    }
    ctx.closePath();
    ctx.fill();
  } else if (g.kind === 1) {
    // 2. 妖狐面（三條擺動靈火尾＋雪白狐面＋硃砂隈取花紋）
    for (let i = -1; i <= 1; i++) {
      const tw = Math.sin(t * 14 + g.phase + i * 1.1) * 14;
      ctx.fillStyle = i === 0 ? palette.rim : palette.core;
      ctx.beginPath();
      ctx.moveTo(-6, i * 6);
      ctx.quadraticCurveTo(-34, i * 24 + tw * 0.6, -68, i * 20 + tw);
      ctx.quadraticCurveTo(-36, i * 12 + tw * 0.4, -6, i * 6 + 6);
      ctx.closePath();
      ctx.fill();
    }
    // 尖銳狐耳
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(-6, -14); ctx.lineTo(-16, -38); ctx.lineTo(6, -18);
    ctx.moveTo(10, -17); ctx.lineTo(14, -39); ctx.lineTo(22, -13);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#141318'; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(-4, -17); ctx.lineTo(-11, -31); ctx.lineTo(3, -19);
    ctx.moveTo(12, -19); ctx.lineTo(14.5, -32); ctx.lineTo(19, -16);
    ctx.closePath();
    ctx.fill();
    // 狐狸面具
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(34, 4);
    ctx.quadraticCurveTo(26, -18, 6, -20);
    ctx.quadraticCurveTo(-12, -16, -14, 2);
    ctx.quadraticCurveTo(-6, 18, 12, 19);
    ctx.quadraticCurveTo(26, 16, 34, 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#141318'; ctx.lineWidth = 2.1; ctx.stroke();
    // 硃砂妖紋與細長狐眼
    ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 2.0; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, -8); ctx.lineTo(9, -3);
    ctx.moveTo(26, -7); ctx.lineTo(16, -3);
    ctx.moveTo(10, -14); ctx.lineTo(12, -10);
    ctx.moveTo(18, 9); ctx.quadraticCurveTo(26, 10, 30, 5);
    ctx.stroke();
    ctx.fillStyle = palette.core;
    ctx.beginPath();
    ctx.moveTo(-1, -6); ctx.lineTo(8, -2.5); ctx.lineTo(0, 0); ctx.closePath();
    ctx.moveTo(24, -5); ctx.lineTo(16, -2.5); ctx.lineTo(23, 0); ctx.closePath();
    ctx.fill();
  } else if (g.kind === 2) {
    // 3. 提燈小僧（竹骨紋理紙燈籠、漆黑上下蓋、巨大充血妖眼、長捲紅舌）
    ctx.save();
    ctx.rotate(Math.sin(t * 10 + g.phase) * 0.16);
    ctx.fillStyle = isWarm ? '#450a0a' : '#2e1065';
    ctx.beginPath();
    ctx.ellipse(6, 0, 21, 27, 0, 0, Math.PI * 2);
    ctx.fill();
    // 燈籠內暖光
    const prevA = ctx.globalAlpha;
    ctx.fillStyle = palette.core;
    ctx.globalAlpha = prevA * 0.45;
    ctx.beginPath(); ctx.ellipse(8, 0, 15, 20, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = prevA;
    // 竹骨橫紋
    ctx.strokeStyle = 'rgba(20,10,30,0.65)'; ctx.lineWidth = 1.6;
    for (const ry of [-14, -5, 5, 14]) {
      const rw = Math.sqrt(Math.max(0.1, 1 - (ry / 27) ** 2)) * 21;
      ctx.beginPath(); ctx.moveTo(6 - rw, ry); ctx.lineTo(6 + rw, ry); ctx.stroke();
    }
    ctx.strokeStyle = palette.rim; ctx.lineWidth = 2.0;
    ctx.beginPath(); ctx.ellipse(6, 0, 21, 27, 0, 0, Math.PI * 2); ctx.stroke();
    // 上下黑漆木蓋與提環
    ctx.fillStyle = '#090512';
    ctx.fillRect(-5, -30, 22, 6);
    ctx.fillRect(-5, 24, 22, 6);
    ctx.strokeStyle = palette.rim; ctx.lineWidth = 1.4;
    ctx.strokeRect(-5, -30, 22, 6);
    ctx.strokeRect(-5, 24, 22, 6);
    // 巨眼
    ctx.fillStyle = '#fffbeb';
    ctx.beginPath(); ctx.ellipse(12, -8, 10, 7.5, -0.08, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#141318'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath(); ctx.arc(15, -8, 4.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#090512';
    ctx.beginPath(); ctx.arc(16, -8, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(13, -10, 1.3, 0, Math.PI * 2); ctx.fill();
    // 裂開大嘴與捲曲長舌
    ctx.fillStyle = '#050208';
    ctx.beginPath();
    ctx.moveTo(-2, 6); ctx.quadraticCurveTo(14, 1, 26, 7);
    ctx.quadraticCurveTo(18, 18, 4, 17); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(10, 11);
    ctx.quadraticCurveTo(28, 18 + w1 * 6, 20, 34 + w2 * 5);
    ctx.quadraticCurveTo(10, 28, 8, 14);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 1.3; ctx.stroke();
    ctx.restore();
  } else if (g.kind === 3) {
    // 4. 烏鴉天狗（拍動黑羽雙翼、猩紅面具、尖長天狗鼻／喙）
    const flap = Math.sin(t * 20 + g.phase) * 0.45;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(-8, side * 4);
      ctx.rotate(side * (0.45 + flap));
      ctx.fillStyle = '#090512';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-22, side * 36, -54, side * 26);
      ctx.lineTo(-34, side * 14);
      ctx.lineTo(-46, side * 6);
      ctx.lineTo(-18, side * 4);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = palette.rim; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = '#991b1b';
    ctx.beginPath();
    ctx.ellipse(6, 0, 18, 21, -0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#141318'; ctx.lineWidth = 2.0; ctx.stroke();
    // 頭頂小兜巾（黑色圓帽）
    ctx.fillStyle = '#090512';
    ctx.fillRect(0, -25, 12, 7);
    // 長尖喙／鼻
    ctx.fillStyle = '#b91c1c';
    ctx.beginPath();
    ctx.moveTo(18, -5); ctx.lineTo(42, 0); ctx.lineTo(18, 6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#141318'; ctx.lineWidth = 1.7; ctx.stroke();
    // 銳利金眼
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.moveTo(2, -8); ctx.lineTo(16, -4); ctx.lineTo(6, -1); ctx.closePath();
    ctx.fill();
  } else if (g.kind === 4) {
    // 5. 骷髏怨靈（裂紋頭骨、開合下顎、燃燒眼窩、破爛幽冥裹布）
    ctx.fillStyle = '#0a0514';
    ctx.beginPath();
    ctx.moveTo(-2, -16);
    ctx.quadraticCurveTo(-30, -24 + w1 * 6, -64, -10);
    ctx.lineTo(-42, 2);
    ctx.lineTo(-68, 12 + w2 * 6);
    ctx.lineTo(-4, 18);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = palette.core; ctx.lineWidth = 1.5; ctx.stroke();
    // 顱骨
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(8, -6, 19, Math.PI * 0.85, Math.PI * 2.15);
    ctx.lineTo(24, 9); ctx.lineTo(18, 13); ctx.lineTo(-2, 11); ctx.lineTo(-8, 6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#141318'; ctx.lineWidth = 2.0; ctx.stroke();
    // 額頭裂紋
    ctx.strokeStyle = '#334155'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(10, -24); ctx.lineTo(7, -16); ctx.lineTo(11, -12); ctx.stroke();
    // 下顎微張
    const jaw = 2 + Math.abs(w1) * 5;
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.moveTo(2, 13 + jaw); ctx.lineTo(22, 13 + jaw); ctx.lineTo(17, 22 + jaw); ctx.lineTo(6, 21 + jaw);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#141318'; ctx.lineWidth = 1.7; ctx.stroke();
    // 燃燒深淵眼窩
    ctx.fillStyle = '#07040d';
    ctx.beginPath();
    ctx.ellipse(4, -5, 5.2, 6.2, 0.15, 0, Math.PI * 2);
    ctx.ellipse(18, -5, 4.6, 5.8, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = palette.eye;
    ctx.beginPath();
    ctx.arc(5, -5, 2.3, 0, Math.PI * 2);
    ctx.arc(19, -5, 2.1, 0, Math.PI * 2);
    ctx.fill();
    // 鼻腔
    ctx.fillStyle = '#07040d';
    ctx.beginPath(); ctx.moveTo(12, 1); ctx.lineTo(10, 6); ctx.lineTo(14, 6); ctx.closePath(); ctx.fill();
  } else {
    // 6. 輪入道（高速旋轉的燃燒牛車輪＋中央憤怒惡鬼面）
    ctx.save();
    ctx.rotate(t * 9.5 + g.phase);
    // 外圈烈焰
    ctx.strokeStyle = palette.core;
    ctx.lineWidth = 10;
    ctx.beginPath(); ctx.arc(0, 0, 27, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = palette.rim;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a - 0.18) * 28, Math.sin(a - 0.18) * 28);
      ctx.lineTo(Math.cos(a + 0.12) * 41, Math.sin(a + 0.12) * 41);
      ctx.lineTo(Math.cos(a + 0.24) * 28, Math.sin(a + 0.24) * 28);
      ctx.closePath();
      ctx.fill();
    }
    // 木輪框與輻條
    ctx.strokeStyle = '#141318'; ctx.lineWidth = 6.5;
    ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#78350f'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 12, Math.sin(a) * 12);
      ctx.lineTo(Math.cos(a) * 24, Math.sin(a) * 24);
      ctx.stroke();
    }
    ctx.restore();
    // 中央靜止的怒目鬼面
    ctx.fillStyle = '#1b0b2e';
    ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = palette.rim; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = palette.eye;
    ctx.beginPath(); ctx.arc(-5, -3, 2.5, 0, Math.PI * 2); ctx.arc(5, -3, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-6, 4, 12, 3.2);
  }

  ctx.restore();
}

/* 輔助：繪製鬼王降臨（巨型雕塑感惡鬼王半身＋雷鼓巴紋光輪＋烈焰狂髮＋大念珠） */
function drawOniKing(ctx, tx, oy, t, fade, jawOpen, pal, isWarm) {
  const accent = isWarm ? '#f97316' : '#a855f7';
  const accentHi = isWarm ? '#fde047' : '#e9d5ff';
  const accentDeep = isWarm ? '#7c2d12' : '#4c1d95';

  ctx.save();
  ctx.globalAlpha = fade;
  ctx.translate(tx, oy);

  // 1. 背後巨大旋轉雷鼓光輪（6 枚巴紋鬼鼓）
  ctx.save();
  ctx.translate(0, -35);
  ctx.rotate(t * 0.72);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.globalAlpha = fade * 0.78;
  ctx.beginPath(); ctx.arc(0, 0, 248, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = accentHi;
  ctx.lineWidth = 2;
  ctx.setLineDash([16, 12]);
  ctx.beginPath(); ctx.arc(0, 0, 266, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const dx = Math.cos(a) * 248, dy = Math.sin(a) * 248;
    ctx.save();
    ctx.translate(dx, dy);
    ctx.rotate(a);
    ctx.fillStyle = '#12081e';
    ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#d4af37'; ctx.lineWidth = 3.5; ctx.stroke();
    ctx.fillStyle = isWarm ? '#ef4444' : '#c084fc';
    for (let k = 0; k < 3; k++) {
      const ka = (k / 3) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(Math.cos(ka) * 8, Math.sin(ka) * 8, 5.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();

  // 2. 狂舞的紫紅烈焰長髮（多股動態髮焰）
  ctx.save();
  for (let i = -5; i <= 5; i++) {
    const u = i / 5;
    const ang = u * 1.15 - Math.PI * 0.5;
    const sway = Math.sin(t * 11 + i * 1.3) * 18;
    const len = 215 + (1 - Math.abs(u)) * 75;
    ctx.fillStyle = i % 2 === 0 ? '#0b0416' : accentDeep;
    ctx.beginPath();
    ctx.moveTo(u * 105 - 24, -40);
    ctx.quadraticCurveTo(u * 165 + sway * 0.5, -155, Math.cos(ang) * len + sway, Math.sin(ang) * len - 35);
    ctx.quadraticCurveTo(u * 130 + sway * 0.4, -140, u * 105 + 24, -40);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = accent; ctx.lineWidth = 2; ctx.stroke();
  }
  ctx.restore();

  // 3. 魁梧玄黑甲冑雙肩與尖刺肩甲
  ctx.fillStyle = '#07030e';
  ctx.beginPath();
  ctx.moveTo(-290, 420);
  ctx.quadraticCurveTo(-275, 155, -165, 92);
  ctx.lineTo(165, 92);
  ctx.quadraticCurveTo(275, 155, 290, 420);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = accent; ctx.lineWidth = 4; ctx.stroke();

  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.fillStyle = '#140822';
    ctx.beginPath();
    ctx.moveTo(118, 92);
    ctx.quadraticCurveTo(215, 76, 268, 178);
    ctx.lineTo(192, 212);
    ctx.quadraticCurveTo(155, 148, 108, 148);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#d4af37'; ctx.lineWidth = 3; ctx.stroke();
    // 肩甲雙尖刺
    ctx.fillStyle = '#e5e7eb';
    ctx.beginPath();
    ctx.moveTo(182, 92); ctx.lineTo(222, 34); ctx.lineTo(214, 108);
    ctx.moveTo(226, 124); ctx.lineTo(278, 88); ctx.lineTo(248, 148);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 4. 掛於頸項的巨型大念珠
  for (let i = -4; i <= 4; i++) {
    const u = i / 4;
    const bx = u * 138;
    const by = 112 + (1 - u * u) * 58;
    ctx.fillStyle = i % 2 === 0 ? '#1f1033' : '#7f1d1d';
    ctx.beginPath(); ctx.arc(bx, by, 24, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#d4af37'; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath(); ctx.arc(bx - 7, by - 7, 6.5, 0, Math.PI * 2); ctx.fill();
  }

  // 5. 巨大彎曲象牙金紋雙角（附橫向骨節紋）
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    const hg = ctx.createLinearGradient(70, -110, 150, -325);
    hg.addColorStop(0, '#3b1566');
    hg.addColorStop(0.35, '#9f1239');
    hg.addColorStop(0.75, '#fde68a');
    hg.addColorStop(1, '#ffffff');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.moveTo(56, -122);
    ctx.quadraticCurveTo(188, -195, 134, -335);
    ctx.quadraticCurveTo(228, -210, 118, -96);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#141318'; ctx.lineWidth = 4; ctx.stroke();
    // 骨節環紋
    ctx.strokeStyle = 'rgba(20,10,30,0.55)'; ctx.lineWidth = 2.4;
    for (let k = 1; k <= 5; k++) {
      const f = k / 6;
      const hx = lerp(88, 156, f), hy = lerp(-114, -276, f);
      ctx.beginPath(); ctx.moveTo(hx - 14 * (1 - f * 0.5), hy + 6); ctx.lineTo(hx + 16 * (1 - f * 0.5), hy - 8); ctx.stroke();
    }
    ctx.restore();
  }

  // 6. 鬼王頭顱（稜角分明的惡鬼面相）
  ctx.fillStyle = '#0c0516';
  ctx.beginPath();
  ctx.moveTo(0, -158);
  ctx.quadraticCurveTo(118, -152, 136, -64);
  ctx.lineTo(126, 26);
  ctx.lineTo(86, 86);
  ctx.lineTo(0, 108);
  ctx.lineTo(-86, 86);
  ctx.lineTo(-126, 26);
  ctx.lineTo(-136, -64);
  ctx.quadraticCurveTo(-118, -152, 0, -158);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = accent; ctx.lineWidth = 4; ctx.stroke();

  // 眉骨與顴骨暗紫赤紅陰影紋
  ctx.fillStyle = accentDeep;
  ctx.beginPath();
  ctx.moveTo(-112, -52); ctx.lineTo(-24, -18); ctx.lineTo(-42, -58); ctx.closePath();
  ctx.moveTo(112, -52); ctx.lineTo(24, -18); ctx.lineTo(42, -58); ctx.closePath();
  ctx.moveTo(-116, 12); ctx.lineTo(-68, 42); ctx.lineTo(-96, 64); ctx.closePath();
  ctx.moveTo(116, 12); ctx.lineTo(68, 42); ctx.lineTo(96, 64); ctx.closePath();
  ctx.fill();

  // 燃燒三眼（雙猩紅怒眼＋眉心縱向金瞳）
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.fillStyle = '#040208';
    ctx.beginPath();
    ctx.moveTo(98, -44); ctx.lineTo(24, -14); ctx.lineTo(42, 8); ctx.lineTo(92, -10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(90, -36); ctx.lineTo(32, -14); ctx.lineTo(46, 0); ctx.lineTo(82, -14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath(); ctx.ellipse(58, -16, 4.5, 9, -0.25, 0, Math.PI * 2); ctx.fill();
    // 眼神十字閃芒
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = fade * 0.85;
    ctx.beginPath();
    ctx.moveTo(58, -32); ctx.lineTo(60, -18); ctx.lineTo(86, -16); ctx.lineTo(60, -14);
    ctx.lineTo(58, 0); ctx.lineTo(56, -14); ctx.lineTo(34, -16); ctx.lineTo(56, -18);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // 眉心第三眼
  ctx.fillStyle = '#040208';
  ctx.beginPath(); ctx.ellipse(0, -82, 16, 30, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#d4af37'; ctx.lineWidth = 2.6; ctx.stroke();
  ctx.fillStyle = '#fde047';
  ctx.beginPath(); ctx.ellipse(0, -82, 10, 22, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#dc2626';
  ctx.beginPath(); ctx.ellipse(0, -82, 3.5, 16, 0, 0, Math.PI * 2); ctx.fill();

  // 巨口與四根上彎獠牙（隨 jawOpen 張開）
  const jOff = jawOpen * 34;
  ctx.fillStyle = '#1f0410';
  ctx.beginPath();
  ctx.moveTo(-82, 34);
  ctx.quadraticCurveTo(0, 18, 82, 34);
  ctx.lineTo(68, 72 + jOff);
  ctx.quadraticCurveTo(0, 96 + jOff, -68, 72 + jOff);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 3; ctx.stroke();
  // 喉嚨深處幽光
  ctx.fillStyle = accent;
  ctx.globalAlpha = fade * 0.55;
  ctx.beginPath(); ctx.ellipse(0, 56 + jOff * 0.5, 42, 18 + jOff * 0.35, 0, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = fade;
  // 上下利齒與巨型獠牙
  ctx.fillStyle = '#fef3c7';
  ctx.strokeStyle = '#141318'; ctx.lineWidth = 2;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 56, 32); ctx.lineTo(side * 46, 62); ctx.lineTo(side * 36, 30);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // 下顎巨型外彎獠牙
    ctx.beginPath();
    ctx.moveTo(side * 52, 74 + jOff);
    ctx.quadraticCurveTo(side * 76, 42 + jOff * 0.6, side * 66, 12 + jOff * 0.25);
    ctx.quadraticCurveTo(side * 56, 44 + jOff * 0.6, side * 34, 72 + jOff);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  }

  ctx.restore();
}

/* 輔助：繪製鬼王單側巨爪（帶玄黑甲冑護腕、斷裂鎖鏈、五根彎曲銳利鬼爪） */
function drawOniClaw(ctx, x, y, side, t, fade, pal, isWarm) {
  const accent = isWarm ? '#f97316' : '#a855f7';
  const accentHi = isWarm ? '#fde047' : '#e9d5ff';
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.translate(x, y);
  ctx.scale(-side, 1);

  // 背後斷裂金鏈飄動
  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = 5;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const cx = -62 - i * 28;
    const cy = 22 + Math.sin(t * 14 + i * 1.1) * 14 + i * 6;
    if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
  }
  ctx.stroke();

  // 玄黑甲冑護腕與前臂
  ctx.fillStyle = '#07030e';
  ctx.beginPath();
  ctx.moveTo(-260, -72);
  ctx.lineTo(-42, -58);
  ctx.lineTo(-42, 58);
  ctx.lineTo(-260, 78);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = accent; ctx.lineWidth = 4; ctx.stroke();
  // 護腕金邊與棘刺
  ctx.fillStyle = '#1b0b2e';
  ctx.fillRect(-74, -64, 34, 128);
  ctx.strokeStyle = '#d4af37'; ctx.lineWidth = 3.5;
  ctx.strokeRect(-74, -64, 34, 128);

  // 巨型手掌（附發光咒文脈絡）
  ctx.fillStyle = '#0c0516';
  ctx.beginPath();
  ctx.moveTo(-42, -56);
  ctx.quadraticCurveTo(18, -74, 48, -46);
  ctx.lineTo(54, 46);
  ctx.quadraticCurveTo(18, 74, -42, 56);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = accent; ctx.lineWidth = 4.5; ctx.stroke();
  // 掌背發光符紋
  ctx.strokeStyle = accentHi; ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-24, 0); ctx.lineTo(28, 0);
  ctx.moveTo(2, -26); ctx.lineTo(2, 26);
  ctx.arc(2, 0, 16, 0, Math.PI * 2);
  ctx.stroke();

  // 五根關節分明的彎曲鬼爪
  const fingers = [
    { by: -50, ang: -0.42, len: 112 },
    { by: -24, ang: -0.18, len: 132 },
    { by:   0, ang:  0.00, len: 142 },
    { by:  24, ang:  0.18, len: 130 },
    { by:  48, ang:  0.44, len: 108 }
  ];
  for (const fg of fingers) {
    ctx.save();
    ctx.translate(42, fg.by);
    ctx.rotate(fg.ang);
    // 指節
    ctx.fillStyle = '#120720';
    ctx.beginPath();
    ctx.moveTo(-4, -12);
    ctx.lineTo(fg.len * 0.56, -9);
    ctx.lineTo(fg.len * 0.56, 9);
    ctx.lineTo(-4, 12);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = accent; ctx.lineWidth = 2.6; ctx.stroke();
    // 銳利彎曲利爪
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.moveTo(fg.len * 0.54, -9);
    ctx.quadraticCurveTo(fg.len * 0.88, -12, fg.len + 18, 6);
    ctx.quadraticCurveTo(fg.len * 0.84, 10, fg.len * 0.54, 9);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#141318'; ctx.lineWidth = 2.2; ctx.stroke();
    // 指節亮點
    ctx.fillStyle = accentHi;
    ctx.beginPath(); ctx.arc(fg.len * 0.52, 0, 3.8, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

/* ========================================================================
   全屏奧義演出控制器
   - P1 林陽：溢位領域・無限遞迴（STACK OVERFLOW）
   - P2 陸鋒：核心領域・強制抹除（SIGSEGV // RM -RF）
   ======================================================================== */
/* ========================================================================
   林陽（溢位領域・無限遞迴）與 陸鋒（核心領域・強制抹除）專屬輔助繪製
   （全程以純漸層與向量高光繪製，維持 60 FPS 高對比賽博動漫質感）
   ======================================================================== */
const OVERFLOW_RUNES = ['0xFD', '∞', 'ERR', 'NaN', 'O(2^n)', '0101', 'STACK', 'OVER'];
const OVERFLOW_ERRORS = [
  { title: 'FATAL 0xC00000FD', body: 'STATUS_STACK_OVERFLOW' },
  { title: 'CALL STACK FULL', body: 'recurse() depth > 65536' },
  { title: 'MEMORY EXCEEDED', body: 'RSP 0x00000000 UNDERFLOW' },
  { title: 'RUNTIME PANIC', body: 'O(2^n) EXPLOSION DETECTED' },
  { title: 'HEAP COLLISION', body: '0xDEADBEEF OVERWRITTEN' }
];
const KERNEL_RUNES = ['SIGSEGV', 'NULL', 'rm -rf', '0x0000', 'KILL -9', 'EOF', 'PANIC', 'DEL'];
const KERNEL_DEL_LOGS = [
  'rm: /bin/guard', 'rm: /sys/hp.dat', 'rm: /lib/soul.so', 'rm: /dev/motion',
  'rm: /etc/stance', 'kill -9 PID:01', '0x00000000', 'SEGFAULT [0x0B]',
  'UNLINK /core', 'FREE(target)', 'rm: /proc/self', 'NULL PTR DEREF'
];
const CYBER_FONT = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';

/* 林陽主題色票（預設烈焰溢位赤金；2P 鏡像極寒超頻冰藍） */
function getOverflowTheme(pal) {
  if (pal.name === 'blue') {
    return {
      skyTop: '#020814', skyMid: '#08203e', skyLow: '#0e4a7a', skyBot: '#020b18',
      grid: 'rgba(56,189,248,0.28)', gridHot: 'rgba(186,230,253,0.52)',
      tower: '#041224', towerEdge: 'rgba(56,189,248,0.34)', ledA: '#38bdf8', ledB: '#e0f2fe',
      halo: 'rgba(56,189,248,0.56)', halo2: 'rgba(14,165,233,0.22)',
      primary: '#38bdf8', hot: '#e0f2fe', deep: '#0369a1', dark: '#041326',
      warn: '#facc15', warnBg: '#0c1f33', crit: '#f43f5e',
      cutBg0: '#041529', cutBg1: '#0c4a6e', cutBg2: '#0284c7',
      stripeA: '#38bdf8', stripeB: '#020b16', stamp: '#0284c7', stampTxt: '#e0f2fe'
    };
  }
  return {
    skyTop: '#120302', skyMid: '#3a0b05', skyLow: '#7c1d0a', skyBot: '#160402',
    grid: 'rgba(249,115,22,0.30)', gridHot: 'rgba(253,224,71,0.55)',
    tower: '#1d0603', towerEdge: 'rgba(249,115,22,0.38)', ledA: '#f97316', ledB: '#fde047',
    halo: 'rgba(249,115,22,0.58)', halo2: 'rgba(234,88,12,0.24)',
    primary: '#f97316', hot: '#fde047', deep: '#dc2626', dark: '#2a0603',
    warn: '#facc15', warnBg: '#2e0904', crit: '#ef4444',
    cutBg0: '#240502', cutBg1: '#7c1d0a', cutBg2: '#ea580c',
    stripeA: '#facc15', stripeB: '#140402', stamp: '#b91c1c', stampTxt: '#fef3c7'
  };
}

/* 陸鋒主題色票（預設深淵青藍 Ring-0；2P 鏡像矩陣駭客翠綠；備用赤紅） */
function getKernelTheme(pal) {
  if (pal.name === 'green') {
    return {
      skyTop: '#010a06', skyMid: '#032014', skyBot: '#010804',
      hex: 'rgba(16,185,129,0.14)', trace: 'rgba(52,211,153,0.28)', pulse: '#d1fae5',
      primary: '#10b981', hot: '#a7f3d0', deep: '#047857', dark: '#02120b',
      chromaA: '#38bdf8', chromaB: '#f43f5e', alert: '#facc15', alertBg: 'rgba(202,138,4,0.24)',
      termBg: 'rgba(2,14,9,0.84)', termBar: '#065f46',
      cutBg0: '#02140c', cutBg1: '#064e3b', cutBg2: '#059669',
      bsod: 'rgba(4,47,30,0.84)', stamp: '#059669', stampTxt: '#ecfdf5'
    };
  }
  if (pal.name === 'red') {
    return {
      skyTop: '#0c0204', skyMid: '#26060b', skyBot: '#080102',
      hex: 'rgba(248,113,113,0.14)', trace: 'rgba(251,146,60,0.28)', pulse: '#fef08a',
      primary: '#f43f5e', hot: '#fecdd3', deep: '#9f1239', dark: '#1a0308',
      chromaA: '#38bdf8', chromaB: '#facc15', alert: '#fde047', alertBg: 'rgba(234,179,8,0.24)',
      termBg: 'rgba(18,3,6,0.84)', termBar: '#881337',
      cutBg0: '#1c0307', cutBg1: '#7f1d1d', cutBg2: '#e11d48',
      bsod: 'rgba(69,10,18,0.84)', stamp: '#be123c', stampTxt: '#fff1f2'
    };
  }
  return {
    skyTop: '#01050d', skyMid: '#061830', skyBot: '#02060f',
    hex: 'rgba(56,189,248,0.13)', trace: 'rgba(56,189,248,0.28)', pulse: '#e0f2fe',
    primary: '#38bdf8', hot: '#bae6fd', deep: '#0284c7', dark: '#030d1c',
    chromaA: '#c084fc', chromaB: '#f43f5e', alert: '#f43f5e', alertBg: 'rgba(225,29,72,0.24)',
    termBg: 'rgba(2,10,22,0.84)', termBar: '#075985',
    cutBg0: '#020c1a', cutBg1: '#0c2d52', cutBg2: '#0284c7',
    bsod: 'rgba(7,38,88,0.86)', stamp: '#e11d48', stampTxt: '#fff1f2'
  };
}

/* 繪製斜向黑黃警示條紋帶（林陽溢位領域專用） */
function drawHazardRibbon(ctx, x, y, w, h, scroll, text, th, alpha = 1) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = th.stripeB;
  ctx.fillRect(x, y, w, h);
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.fillStyle = th.stripeA;
  const step = 36;
  const off = ((scroll % step) + step) % step;
  for (let sx = x - h - step + off; sx < x + w + step; sx += step) {
    ctx.beginPath();
    ctx.moveTo(sx, y + h);
    ctx.lineTo(sx + h * 0.75, y);
    ctx.lineTo(sx + h * 0.75 + 16, y);
    ctx.lineTo(sx + 16, y + h);
    ctx.closePath();
    ctx.fill();
  }
  if (text) {
    ctx.fillStyle = 'rgba(10,2,1,0.82)';
    ctx.fillRect(x, y + h * 0.22, w, h * 0.56);
    ctx.font = `900 ${Math.max(11, Math.round(h * 0.44))}px monospace`;
    ctx.fillStyle = th.hot;
    ctx.textBaseline = 'middle';
    const rep = text + '   ///   ';
    const tw = Math.max(180, rep.length * h * 0.28);
    const toff = ((scroll * 1.4) % tw + tw) % tw;
    for (let tx = x - tw + toff; tx < x + w + tw; tx += tw) {
      ctx.fillText(rep, tx, y + h * 0.52);
    }
  }
  ctx.restore();
  ctx.strokeStyle = th.primary; ctx.lineWidth = 1.6;
  ctx.strokeRect(x, y, w, h);
  ctx.restore();
}

/* 繪製林陽「德羅斯特效應・無限遞迴魔法陣」（多層反向旋轉多邊形＋二進位刻度＋∞核心） */
function drawRecursivePortal(ctx, r, t, th, fade = 1, showInf = true) {
  ctx.save();
  ctx.globalAlpha *= fade;
  const layers = [
    { mul: 1.0,  sides: 8, spd:  0.42, col: th.primary, lw: 3.0 },
    { mul: 0.78, sides: 4, spd: -0.68, col: th.hot,     lw: 2.6 },
    { mul: 0.58, sides: 6, spd:  1.05, col: '#ffffff',  lw: 2.2 },
    { mul: 0.38, sides: 4, spd: -1.55, col: th.primary, lw: 2.0 }
  ];
  for (let li = 0; li < layers.length; li++) {
    const ly = layers[li];
    const lr = r * ly.mul;
    ctx.save();
    ctx.rotate(t * ly.spd + li * 0.4);
    ctx.strokeStyle = ly.col;
    ctx.lineWidth = ly.lw;
    ctx.beginPath();
    for (let i = 0; i <= ly.sides; i++) {
      const a = (i / ly.sides) * Math.PI * 2;
      const px = Math.cos(a) * lr, py = Math.sin(a) * lr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < ly.sides; i++) {
      const a = (i / ly.sides) * Math.PI * 2;
      ctx.fillRect(Math.cos(a) * lr - 3, Math.sin(a) * lr - 3, 6, 6);
    }
    ctx.restore();
  }
  ctx.save();
  ctx.rotate(-t * 0.28);
  ctx.strokeStyle = th.hot; ctx.lineWidth = 2.0;
  ctx.setLineDash([12, 8, 3, 8]);
  ctx.beginPath(); ctx.arc(0, 0, r * 1.12, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = `900 ${Math.max(10, Math.round(r * 0.08))}px monospace`;
  ctx.fillStyle = th.hot; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let i = 0; i < 8; i++) {
    ctx.save();
    ctx.rotate((i / 8) * Math.PI * 2);
    ctx.fillText(OVERFLOW_RUNES[i], 0, -r * 1.06);
    ctx.restore();
  }
  ctx.restore();

  if (showInf) {
    ctx.font = `900 ${Math.round(r * 0.56)}px monospace`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = th.dark;
    ctx.fillText('∞', 2, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('∞', 0, 2);
  }
  ctx.restore();
}

/* 繪製林陽「3D 堆疊記憶體石碑（Call Stack Frame）」 */
function drawStackFrameCard(ctx, x, y, w, h, sf, isTop, isOverflow, t, th, alpha) {
  const jx = isOverflow ? Math.sin(t * 72 + sf.depth) * 4 : 0;
  const jy = isOverflow ? Math.cos(t * 64 + sf.depth) * 2 : 0;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x + jx, y + jy);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.moveTo(8, -5); ctx.lineTo(w + 8, -5); ctx.lineTo(w + 8, h - 5); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.lineTo(0, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = isOverflow ? 'rgba(185,28,28,0.82)' : isTop ? 'rgba(124,29,10,0.78)' : 'rgba(24,6,3,0.72)';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = isOverflow ? '#fef08a' : isTop ? th.hot : th.primary;
  ctx.fillRect(0, 0, 6, h);
  ctx.strokeStyle = isOverflow ? '#ffffff' : isTop ? th.hot : th.primary;
  ctx.lineWidth = isTop || isOverflow ? 2.2 : 1.3;
  ctx.strokeRect(0, 0, w, h);
  ctx.font = 'bold 12px monospace';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isOverflow ? '#fef08a' : th.hot;
  ctx.fillText(sf.addr, 12, h * 0.5);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(sf.label, 86, h * 0.5);
  const bx = w - 64;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(bx, h * 0.28, 54, h * 0.44);
  ctx.fillStyle = isOverflow ? '#ffffff' : th.primary;
  ctx.fillRect(bx, h * 0.28, 54 * clamp(sf.depth / 12, 0.12, 1), h * 0.44);
  if (isTop) {
    ctx.font = '900 12px monospace';
    ctx.fillStyle = th.hot;
    ctx.textAlign = 'right';
    ctx.fillText('RSP▶', -6, h * 0.5);
  }
  ctx.restore();
}

/* 繪製林陽「系統溢位彈出視窗」 */
function drawOverflowErrorWin(ctx, ew, t, th, fade) {
  const p = 1 - ew.life / ew.maxLife;
  const sc = p < 0.15 ? lerp(0.3, 1.08, easeOut(p / 0.15)) : p < 0.26 ? lerp(1.08, 1.0, (p - 0.15) / 0.11) : 1.0;
  const a = p > 0.72 ? clamp(1 - (p - 0.72) / 0.28, 0, 1) : 1;
  ctx.save();
  ctx.globalAlpha = fade * a * 0.94;
  ctx.translate(ew.x + (Math.random() - 0.5) * ew.jitter, ew.y + (Math.random() - 0.5) * ew.jitter);
  ctx.scale(sc, sc);
  const w = 228, h = 62;
  ctx.fillStyle = '#090202';
  ctx.fillRect(-w / 2 + 5, -h / 2 + 5, w, h);
  ctx.fillStyle = th.warnBg;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.fillStyle = th.deep;
  ctx.fillRect(-w / 2, -h / 2, w, 20);
  ctx.strokeStyle = th.hot; ctx.lineWidth = 2;
  ctx.strokeRect(-w / 2, -h / 2, w, h);
  ctx.font = '900 11px monospace';
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('[!] ' + ew.title, -w / 2 + 8, -h / 2 + 10);
  ctx.fillStyle = th.hot; ctx.textAlign = 'right';
  ctx.fillText('[X]', w / 2 - 6, -h / 2 + 10);
  ctx.font = 'bold 12px monospace';
  ctx.fillStyle = th.hot; ctx.textAlign = 'center';
  ctx.fillText(ew.body, 0, 10);
  ctx.restore();
}

/* 繪製林陽「無限遞迴・電磁溢位巨砲」（多層光束＋雙螺旋流光＋4道加速門環＋衝擊錐） */
function drawOverflowBeam(ctx, sx, sy, tx, facing, t, beamAge, pal, th, fade) {
  const len = 1520;
  const grow = easeOut(clamp(beamAge / 0.12, 0, 1));
  const pulse = 1 + Math.sin(t * 62) * 0.12 + Math.cos(t * 97) * 0.05;
  const halfH = 104 * pulse * grow;
  if (halfH <= 1) return;

  ctx.save();
  ctx.globalAlpha = fade;
  ctx.translate(sx, sy);
  ctx.scale(facing, 1);

  const og = ctx.createLinearGradient(0, -halfH * 1.75, 0, halfH * 1.75);
  og.addColorStop(0, 'rgba(0,0,0,0)');
  og.addColorStop(0.28, th.halo2);
  og.addColorStop(0.5, th.halo);
  og.addColorStop(0.72, th.halo2);
  og.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = og;
  ctx.fillRect(-30, -halfH * 1.75, len + 60, halfH * 3.5);

  ctx.fillStyle = '#100403';
  ctx.fillRect(0, -halfH - 10, len, (halfH + 10) * 2);
  ctx.fillStyle = pal.deep;
  ctx.fillRect(0, -halfH, len, halfH * 2);
  ctx.fillStyle = pal.mid;
  ctx.fillRect(0, -halfH * 0.74, len, halfH * 1.48);
  ctx.fillStyle = pal.hot;
  ctx.fillRect(0, -halfH * 0.46, len, halfH * 0.92);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, -halfH * 0.24, len, halfH * 0.48);

  ctx.save();
  ctx.beginPath(); ctx.rect(0, -halfH * 0.85, len, halfH * 1.7); ctx.clip();
  ctx.font = 'italic 900 26px monospace';
  ctx.fillStyle = 'rgba(20,6,4,0.82)';
  ctx.textBaseline = 'middle';
  const off1 = (t * 1750) % 340;
  const off2 = (t * 1320) % 340;
  for (let x = -340; x < len + 340; x += 340) {
    ctx.fillText('0101 recurse(∞) 1010', x + off1, -halfH * 0.46);
    ctx.fillText('STACK_OVERFLOW 0xFD', x + off2 - 120, halfH * 0.46);
  }
  ctx.restore();

  for (let s = 0; s < 2; s++) {
    ctx.strokeStyle = s === 0 ? '#ffffff' : th.hot;
    ctx.lineWidth = s === 0 ? 7 : 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i <= 28; i++) {
      const u = i / 28;
      const bx = u * 1180;
      const by = Math.sin(u * Math.PI * 7 - t * 28 + s * Math.PI) * halfH * 1.18;
      if (i === 0) ctx.moveTo(bx, by); else ctx.lineTo(bx, by);
    }
    ctx.stroke();
  }

  for (let i = 0; i < 4; i++) {
    const gx = 95 + i * 210 + Math.sin(t * 20 + i) * 6;
    const gr = halfH * (1.28 + i * 0.08 + Math.sin(t * 32 - i * 1.2) * 0.06);
    ctx.save();
    ctx.translate(gx, 0);
    ctx.scale(0.28, 1);
    ctx.strokeStyle = th.hot; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.arc(0, 0, gr, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
    ctx.setLineDash([28, 18]);
    ctx.rotate(t * (i % 2 === 0 ? 5 : -5));
    ctx.beginPath(); ctx.arc(0, 0, gr * 1.16, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  const mg = ctx.createRadialGradient(0, 0, 12, 0, 0, halfH * 1.55);
  mg.addColorStop(0, '#ffffff');
  mg.addColorStop(0.45, th.hot);
  mg.addColorStop(0.78, th.primary);
  mg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = mg;
  ctx.beginPath(); ctx.arc(0, 0, halfH * 1.55, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(0, 0, halfH * 0.72, 0, Math.PI * 2); ctx.fill();

  const dist = Math.max(80, (tx - sx) * facing);
  if (dist < len) {
    ctx.save();
    ctx.translate(dist, 0);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-125, -halfH * 1.55); ctx.quadraticCurveTo(35, 0, -125, halfH * 1.55);
    ctx.stroke();
    ctx.strokeStyle = th.hot; ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(-175, -halfH * 1.85); ctx.quadraticCurveTo(55, 0, -175, halfH * 1.85);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

/* 繪製陸鋒「精準核心位址鎖定準星（Kernel Reticle）」 */
function drawKernelReticle(ctx, cx, cy, r, lockU, t, th, fade, lockedText) {
  ctx.save();
  ctx.globalAlpha *= fade;
  ctx.translate(cx, cy);

  ctx.save();
  ctx.rotate(t * 0.9);
  ctx.strokeStyle = th.primary; ctx.lineWidth = 2.6;
  ctx.setLineDash([18, 10, 4, 10]);
  ctx.beginPath(); ctx.arc(0, 0, r * lerp(1.65, 1.0, lockU), 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  ctx.save();
  ctx.rotate(-t * 1.6);
  const mr = r * lerp(1.3, 0.76, lockU);
  ctx.strokeStyle = th.hot; ctx.lineWidth = 3.0;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    ctx.beginPath(); ctx.arc(0, 0, mr, a - 0.35, a + 0.35); ctx.stroke();
  }
  ctx.restore();

  const br = r * lerp(1.85, 0.96, easeOut(lockU));
  const bl = 22;
  ctx.strokeStyle = lockU > 0.85 ? th.alert : '#ffffff';
  ctx.lineWidth = 3.4;
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(sx * br, sy * (br - bl));
      ctx.lineTo(sx * br, sy * br);
      ctx.lineTo(sx * (br - bl), sy * br);
      ctx.stroke();
    }
  }

  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-r * 1.25, 0); ctx.lineTo(-14, 0);
  ctx.moveTo(14, 0); ctx.lineTo(r * 1.25, 0);
  ctx.moveTo(0, -r * 1.25); ctx.lineTo(0, -14);
  ctx.moveTo(0, 14); ctx.lineTo(0, r * 1.25);
  ctx.stroke();
  ctx.fillStyle = th.alert;
  ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(6, 0); ctx.lineTo(0, 6); ctx.lineTo(-6, 0); ctx.closePath(); ctx.fill();

  ctx.font = 'bold 12px monospace';
  ctx.fillStyle = lockU > 0.85 ? th.alert : th.hot;
  ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
  ctx.fillText(lockedText || 'ADDR: 0x00000000', br + 10, -br + 14);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('RING-0 // LOCK', br + 10, -br + 30);

  ctx.restore();
}

/* 繪製陸鋒「Root 核心終端機視窗」 */
function drawKernelTerminal(ctx, x, y, w, h, lines, progress, th, fade, panic) {
  ctx.save();
  ctx.globalAlpha *= fade;
  ctx.translate(x, y);
  ctx.fillStyle = panic ? 'rgba(42,6,14,0.88)' : th.termBg;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = panic ? th.alert : th.termBar;
  ctx.fillRect(0, 0, w, 24);
  ctx.strokeStyle = panic ? th.alert : th.primary;
  ctx.lineWidth = 2.0;
  ctx.strokeRect(0, 0, w, h);

  ctx.font = 'bold 12px monospace';
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('root@ncu-kernel:~# [RING-0]', 10, 12);
  ctx.fillStyle = th.alert; ctx.fillRect(w - 18, 7, 10, 10);
  ctx.fillStyle = th.hot; ctx.fillRect(w - 32, 7, 10, 10);

  ctx.font = '12px monospace';
  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];
    ctx.fillStyle = ln.startsWith('!') ? th.alert : ln.startsWith('$') ? th.hot : '#e2e8f0';
    ctx.fillText(ln.startsWith('!') ? ln.slice(1) : ln, 12, 42 + i * 19);
  }

  const by = h - 24;
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillRect(12, by, w - 24, 13);
  ctx.fillStyle = panic ? th.alert : th.primary;
  ctx.fillRect(12, by, (w - 24) * clamp(progress, 0, 1), 13);
  ctx.strokeStyle = th.hot; ctx.lineWidth = 1.2;
  ctx.strokeRect(12, by, w - 24, 13);
  ctx.font = 'bold 10px monospace';
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
  ctx.fillText(`ERASING: ${Math.round(clamp(progress, 0, 1) * 100)}%`, w * 0.5, by + 6.5);
  ctx.restore();
}

/* 繪製陸鋒「空間滯留斬裂線」（Phase 2 懸浮震顫 -> Phase 4 同步爆裂拓寬） */
function drawSpatialCut(ctx, sc, t, th, fade, burst) {
  const vib = Math.sin(t * 78 + sc.phase) * (burst > 0 ? 4.5 : 1.0);
  const w = sc.w * (burst > 0 ? lerp(1, 5.2, easeOut(burst)) : 1);
  const a = fade * (burst > 0 ? clamp(1 - burst * 0.9, 0, 1) : 1);
  if (a <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = a;
  ctx.translate(sc.x, sc.y + vib);
  ctx.rotate(sc.ang);

  const hl = sc.len * 0.5;
  ctx.strokeStyle = th.chromaA; ctx.lineWidth = w * 1.9;
  ctx.beginPath(); ctx.moveTo(-hl, -3); ctx.lineTo(hl, -3); ctx.stroke();
  ctx.strokeStyle = th.chromaB; ctx.lineWidth = w * 1.9;
  ctx.beginPath(); ctx.moveTo(-hl, 3); ctx.lineTo(hl, 3); ctx.stroke();
  ctx.fillStyle = '#02040a';
  ctx.beginPath();
  ctx.moveTo(-hl, 0); ctx.quadraticCurveTo(0, -w * 1.35, hl, 0); ctx.quadraticCurveTo(0, w * 1.35, -hl, 0);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(1.5, w * 0.6);
  ctx.beginPath(); ctx.moveTo(-hl * 1.06, 0); ctx.lineTo(hl * 1.06, 0); ctx.stroke();
  if (burst <= 0.25) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -w * 3.8); ctx.lineTo(w * 0.8, 0); ctx.lineTo(0, w * 3.8); ctx.lineTo(-w * 0.8, 0);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

class UltimateController {
  constructor() {
    this.active = false;
    this.caster = null;
    this.target = null;
    this.t = 0;
    this.duration = 2.8;
    this.tickTimer = 0;
    this.hitsDone = 0;
    this.phase = 0;
    this.blocked = false;
    this.finisherDone = false;
    this.cleaveDone = false;
    this.rainCols = [];
    this.stackFrames = [];
    this.swords = [];
    this.farSwords = [];
    this.stuckSwords = [];
    this.ultLeaves = [];
    this.swordClouds = [];
    this.swordPeaks = [];
    this.swordArrayX = 0;
    this.swordArrayY = 0;
    this.giantY = -420;
    this.swordPortal = 0;
    this.swordSummonDone = false;
    this.swordSealBurst = 0;
    this.ghosts = [];
    this.farGhosts = [];
    this.ultTalismans = [];
    this.lanterns = [];
    this.petals = [];
    this.banners = [];
    this.mistPuffs = [];
    this.moonCraters = [];
    this.farClouds = [];
    this.hitRunes = [];
    this.oniClap = 0;
    this.oniRise = 0;
    this.portalOpen = 0;
    this.roarDone = false;
    this.sealBurst = 0;
    this.pillars = [];
    this.mantraSeals = [];
    this.floatRocks = [];
    this.lotusPetals = [];
    this.buddhaClouds = [];
    this.buddhaMotes = [];
    this.buddhaRise = 0;
    this.buddhaFan = 0;
    this.buddhaEyes = 0;
    this.lotusOpen = 0;
    this.buddhaPortal = 0;
    this.giantPalmY = -580;
    this.buddhaSwellDone = false;
    this.buddhaSlamAge = 0;
    this.buddhaSealBurst = 0;
    // 林陽：溢位領域狀態
    this.errorWins = [];
    this.dataEmbers = [];
    this.overflowSeal = 0;
    this.overflowChargeDone = false;
    // 陸鋒：核心領域狀態
    this.spatialCuts = [];
    this.dashTrail = [];
    this.delLogs = [];
    this.pcbTraces = [];
    this.kernelLockDone = false;
    this.kernelBurst = 0;
    this.bsodAlpha = 0;
    this.reticleLock = 0;
  }

  reset() {
    this.active = false;
    this.caster = null;
    this.target = null;
    this.t = 0;
    this.phase = 0;
  }

  start(caster, target, audio, vfx) {
    if (this.active || !caster || !target) return false;
    if (caster.energy < CONFIG.MAX_ENERGY) return false;

    caster.energy = 0;
    caster.state = 'ult';
    caster.stateTime = 0;
    caster.ultPose = 'charge';
    caster.vx = 0;
    caster.vy = 0;
    caster.invulnTime = 4.25;
    caster.gravityHold = 0;
    target.gravityHold = 0;
    caster.facing = target.x >= caster.x ? 1 : -1;

    this.active = true;
    this.caster = caster;
    this.target = target;
    this.t = 0;
    this.phase = 1;
    this.tickTimer = 0;
    this.hitsDone = 0;
    this.finisherDone = false;
    this.cleaveDone = false;
    this.duration = caster.charId === 0 ? 3.55 : caster.charId === 1 ? 3.60 : caster.charId === 2 ? 3.35 : caster.charId === 3 ? 3.35 : 4.05;
    // 若啟動瞬間對手正在面朝防禦，大招傷害減半並強制破防
    this.blocked = target.state === 'block' && !target.guardBroken && target.facing !== caster.facing;

    // 預先生成程式碼雨行（林陽／陸鋒雙層密度）
    this.rainCols = Array.from({ length: 40 }, (_, i) => ({
      x: (i / 40) * CONFIG.W + rand(-10, 10),
      y: rand(-CONFIG.H, CONFIG.H),
      spd: rand(360, 860),
      text: pick(CODE_TOKENS),
      bright: i % 3 === 0
    }));

    // 遞迴堆疊框與粒子（林陽專用）
    this.stackFrames = Array.from({ length: 12 }, (_, i) => ({
      depth: i + 1,
      addr: '0x' + (0x7FFF00 + i * 0x1A4).toString(16).toUpperCase(),
      label: i === 11 ? 'ERR: STACK_OVERFLOW!' : `recurse(${Math.pow(2, i + 1)})`
    }));
    this.errorWins = [];
    this.overflowSeal = 0;
    this.overflowChargeDone = false;
    this.dataEmbers = caster.charId === 0
      ? Array.from({ length: 42 }, () => ({
          x: rand(0, CONFIG.W), y: rand(0, CONFIG.H),
          vy: rand(-260, -80), vx: rand(-35, 35),
          sz: rand(2.5, 7), phase: rand(0, Math.PI * 2),
          ch: Math.random() < 0.45 ? (Math.random() < 0.5 ? '0' : '1') : null
        }))
      : [];

    // 核心領域狀態（陸鋒專用）
    this.spatialCuts = [];
    this.dashTrail = [];
    this.delLogs = [];
    this.kernelLockDone = false;
    this.kernelBurst = 0;
    this.bsodAlpha = 0;
    this.reticleLock = 0;
    this.pcbTraces = caster.charId === 1
      ? Array.from({ length: 16 }, (_, i) => {
          const ang = (i / 16) * Math.PI * 2;
          const midR = rand(180, 320);
          const endR = rand(480, 760);
          return {
            ang, midR, endR,
            turn: ang + (i % 2 === 0 ? 0.35 : -0.35),
            spd: rand(0.45, 1.15),
            phase: rand(0, 1)
          };
        })
      : [];
    this.hitRunes = [];

    // 萬劍歸宗劍陣與水墨雲海（阿明專用）
    if (caster.charId === 2) {
      const f = caster.facing;
      const cx = clamp(caster.x - f * 24, 150, CONFIG.W - 150);
      const cy = caster.y - 172;
      this.swordArrayX = cx;
      this.swordArrayY = cy;
      // 三層同心仙劍陣（共 48 把：內 12、中 16、外 20）
      const ringCfg = [
        { cnt: 12, rad: 132, spread: Math.PI * 1.18, layer: 0, lenLo: 76, lenHi: 98,  w: 5.4 },
        { cnt: 16, rad: 212, spread: Math.PI * 1.28, layer: 0, lenLo: 90, lenHi: 118, w: 6.4 },
        { cnt: 20, rad: 298, spread: Math.PI * 1.38, layer: 1, lenLo: 98, lenHi: 132, w: 7.2 }
      ];
      this.swords = [];
      let gIdx = 0;
      for (let r = 0; r < ringCfg.length; r++) {
        const rc = ringCfg[r];
        for (let i = 0; i < rc.cnt; i++) {
          const u = (i / (rc.cnt - 1)) - 0.5;
          const baseAng = -Math.PI * 0.5 + u * rc.spread + (r % 2 === 1 ? 0.05 : -0.02);
          const sx = cx + Math.cos(baseAng) * rc.rad;
          const sy = Math.max(68, cy + Math.sin(baseAng) * rc.rad * 0.86);
          this.swords.push({
            x: sx, y: sy, sx, sy,
            ang: baseAng,
            baseAng,
            ring: r,
            layer: rc.layer,
            kind: (gIdx + r) % 3,
            len: rand(rc.lenLo, rc.lenHi),
            halfW: rc.w,
            appearAt: 0.06 + r * 0.14 + Math.abs(u) * 0.42,
            launchAt: 0.88 + r * 0.24 + (i % 8) * 0.095 + Math.floor(i / 8) * 0.04,
            launched: false,
            hit: false,
            willStick: gIdx % 3 === 0,
            speed: rand(2150, 2750),
            vx: 0, vy: 0,
            phase: rand(0, Math.PI * 2),
            tx: 0, ty: 0
          });
          gIdx++;
        }
      }
      this.stuckSwords = [];
      this.farSwords = Array.from({ length: 16 }, (_, i) => ({
        x: rand(-200, CONFIG.W + 200),
        y: rand(-180, CONFIG.H - 120),
        spd: rand(680, 1280),
        len: rand(120, 230),
        ang: (f > 0 ? 0.34 : Math.PI - 0.34) + rand(-0.14, 0.14),
        alpha: rand(0.14, 0.32),
        delay: 0.86 + (i % 8) * 0.08
      }));
      this.ultLeaves = Array.from({ length: 42 }, () => ({
        x: rand(0, CONFIG.W), y: rand(-40, CONFIG.H),
        vx: f * rand(260, 680), vy: rand(-70, 120),
        a: rand(0, Math.PI * 2), va: rand(-9, 9),
        sz: rand(5, 11.5),
        gold: Math.random() < 0.45
      }));
      this.swordClouds = Array.from({ length: 12 }, (_, i) => ({
        x: (i / 12) * (CONFIG.W + 500) - 250,
        y: 350 + (i % 4) * 62 + rand(-14, 14),
        w: rand(280, 480), h: rand(28, 58),
        spd: f * rand(38, 95) * (0.6 + (i % 3) * 0.35),
        layer: i % 2
      }));
      this.swordPeaks = Array.from({ length: 14 }, (_, i) => ({
        x: 60 + i * 88 + rand(-22, 22),
        y: 482 + Math.sin(i * 1.15) * 34 + rand(-8, 8),
        h: rand(34, 72),
        tilt: rand(-0.34, 0.34)
      }));
      this.giantY = -580;
      this.swordPortal = 0;
      this.swordSummonDone = false;
      this.swordSealBurst = 0;
    } else {
      this.swords = [];
      this.farSwords = [];
      this.stuckSwords = [];
      this.ultLeaves = [];
      this.swordClouds = [];
      this.swordPeaks = [];
    }
    if (caster.charId === 3) {
      const f = caster.facing;
      const spawnBaseX = f > 0 ? -110 : CONFIG.W + 110;
      const tints = ['violet', 'crimson', 'gold', 'cyan'];
      this.ghosts = Array.from({ length: 30 }, (_, i) => {
        const isFront = i % 5 === 0;
        const gy = isFront ? rand(170, CONFIG.GROUND_Y - 55) : rand(110, CONFIG.GROUND_Y - 30);
        return {
          kind: i % 6,
          layer: isFront ? 1 : 0,
          x: spawnBaseX - f * rand(0, 780),
          y: gy, baseY: gy,
          spd: isFront ? rand(1280, 1780) : rand(820, 1380),
          sz: isFront ? rand(1.18, 1.56) : rand(0.68, 1.14),
          phase: rand(0, Math.PI * 2),
          waveAmp: rand(18, 42),
          waveFreq: rand(6.5, 11.5),
          delay: 0.78 + (i % 15) * 0.052,
          tint: tints[i % tints.length]
        };
      });
      this.farGhosts = Array.from({ length: 10 }, (_, i) => ({
        kind: i % 3,
        x: rand(-80, CONFIG.W + 80),
        y: rand(420, 560),
        spd: rand(160, 290),
        sz: rand(1.3, 2.2),
        phase: rand(0, Math.PI * 2)
      }));
      this.banners = Array.from({ length: 8 }, (_, i) => ({
        x: 70 + i * 162 + rand(-18, 18),
        h: rand(165, 225),
        char: HYAKKI_BANNER_CHARS[i % HYAKKI_BANNER_CHARS.length],
        phase: rand(0, Math.PI * 2)
      }));
      this.ultTalismans = Array.from({ length: 30 }, (_, i) => ({
        x: rand(0, CONFIG.W), y: rand(0, CONFIG.H),
        vx: f * rand(240, 580), vy: rand(-75, 120),
        a: rand(0, Math.PI * 2), va: rand(-8, 8),
        sz: rand(0.75, 1.35),
        rune: HYAKKI_RUNES[i % HYAKKI_RUNES.length]
      }));
      this.petals = Array.from({ length: 44 }, () => ({
        x: rand(0, CONFIG.W), y: rand(0, CONFIG.H),
        vx: f * rand(320, 760), vy: rand(-55, 130),
        a: rand(0, Math.PI * 2), va: rand(-9, 9),
        sz: rand(4, 10.5),
        bright: Math.random() < 0.35
      }));
      this.lanterns = Array.from({ length: 14 }, (_, i) => {
        const u = i / 13;
        const lx = lerp(55, CONFIG.W - 55, u);
        const sag = Math.sin(u * Math.PI) * 115;
        return { x: lx, y: 120 + sag + (i % 2) * 16, phase: rand(0, Math.PI * 2), sz: rand(0.85, 1.18), isWarmCol: i % 3 === 0 };
      });
      this.mistPuffs = Array.from({ length: 16 }, (_, i) => ({
        x: (i / 16) * (CONFIG.W + 300) - 150,
        y: CONFIG.GROUND_Y - rand(-30, 52),
        rx: rand(120, 230), ry: rand(26, 56),
        spd: rand(85, 210), phase: rand(0, Math.PI * 2)
      }));
      this.moonCraters = Array.from({ length: 12 }, () => {
        const a = rand(0, Math.PI * 2), r = rand(18, 145);
        return { x: Math.cos(a) * r, y: Math.sin(a) * r, rx: rand(18, 52), ry: rand(12, 34), rot: rand(0, Math.PI) };
      });
      this.farClouds = Array.from({ length: 8 }, (_, i) => ({
        x: (i / 8) * (CONFIG.W + 400) - 200,
        y: 120 + (i % 4) * 58 + rand(-12, 12),
        w: rand(220, 390), h: rand(18, 36),
        spd: rand(28, 72) * (i % 2 === 0 ? 1 : -1)
      }));
      this.hitRunes = [];
      this.oniClap = 0;
      this.oniRise = 0;
      this.portalOpen = 0;
      this.roarDone = false;
      this.sealBurst = 0;
    } else {
      this.ghosts = [];
      this.farGhosts = [];
      this.ultTalismans = [];
      this.lanterns = [];
      this.petals = [];
      this.banners = [];
      this.mistPuffs = [];
      this.hitRunes = [];
    }

    if (caster.charId === 4) {
      const f = caster.facing;
      this.pillars = [];
      this.mantraSeals = [];
      // Phase 3 浮空碎石（如來神掌威壓引動）
      this.floatRocks = Array.from({ length: 22 }, () => ({
        x: rand(60, CONFIG.W - 60),
        y: CONFIG.GROUND_Y + rand(-6, 10),
        baseY: CONFIG.GROUND_Y + rand(-6, 10),
        sz: rand(4.5, 13),
        spd: rand(55, 165),
        rot: rand(0, Math.PI * 2),
        vr: rand(-3, 3)
      }));
      // 56 片天花亂墜金蓮花瓣
      this.lotusPetals = Array.from({ length: 56 }, () => ({
        x: rand(0, CONFIG.W), y: rand(-60, CONFIG.H),
        vx: f * rand(110, 360), vy: rand(55, 175),
        a: rand(0, Math.PI * 2), va: rand(-5.5, 5.5),
        sz: rand(6, 14.5), bright: Math.random() < 0.48
      }));
      // 18 朵多層翻湧金色祥雲海
      this.buddhaClouds = Array.from({ length: 18 }, (_, i) => ({
        x: (i / 18) * (CONFIG.W + 580) - 290,
        y: i < 7 ? rand(72, 210) : rand(370, 565),
        w: rand(260, 480), h: rand(38, 76),
        spd: (i % 2 === 0 ? 1 : -1) * rand(26, 74),
        top: i < 7
      }));
      // 46 顆上升舍利金色光點
      this.buddhaMotes = Array.from({ length: 46 }, () => ({
        x: rand(0, CONFIG.W), y: rand(0, CONFIG.H),
        vy: rand(-165, -52), r: rand(2, 5.6), phase: rand(0, Math.PI * 2)
      }));
      this.hitRunes = [];
      this.buddhaRise = 0;
      this.buddhaFan = 0;
      this.buddhaEyes = 0;
      this.lotusOpen = 0;
      this.buddhaPortal = 0;
      this.giantPalmY = -580;
      this.buddhaSwellDone = false;
      this.buddhaSlamAge = 0;
      this.buddhaSealBurst = 0;
    } else {
      this.pillars = [];
      this.mantraSeals = [];
      this.floatRocks = [];
      this.lotusPetals = [];
      this.buddhaClouds = [];
      this.buddhaMotes = [];
    }

    if (audio) {
      audio.setDuck(true);
      audio.playSfx('ultStart');
      if (caster.charId === 2) audio.playSfx('swordRing');
      else if (caster.charId === 3) audio.playSfx('ghostBell');
      else if (caster.charId === 4) { audio.playSfx('templeGong'); audio.playSfx('buddhaChant'); }
      else if (caster.charId === 0) { audio.playSfx('stackAlarm'); audio.playDataGlitch(6, false); }
      else { audio.playSfx('kernelLock'); audio.playDataGlitch(7, true); }
    }
    if (vfx) {
      vfx.dim = 0.88;
      vfx.flash = 0.55;
      vfx.flashColor = caster.pal.hot;
      vfx.speedLines = 0.7;
      vfx.speedOrigin = { x: caster.x, y: caster.y - 120 };
      vfx.addShake(16, 0, 8, caster.facing * 0.03);
      vfx.spawnRing(caster.x, caster.y - 110, 20, 320, caster.pal.mid, 0.4, 18);
    }
    return true;
  }

  _applyUltTick(dmg, audio, vfx, stage, isFinal = false) {
    const c = this.caster;
    const tg = this.target;
    if (!c || !tg) return;

    const dir = c.facing;
    const actual = Math.max(1, Math.round(dmg * (this.blocked ? 0.45 : 1)));
    tg.hp = tg.infiniteHp ? CONFIG.MAX_HP : Math.max(0, tg.hp - actual);
    tg.hitFlash = isFinal ? 0.25 : 0.1;
    tg.facing = -dir;

    if (this.blocked && !isFinal) {
      tg.guard = Math.max(0, tg.guard - 18);
    }

    if (isFinal) {
      if (this.blocked) {
        tg.guard = 0;
        tg.guardBroken = true;
      }
      tg.vx = dir * 680;
      tg.vy = -560;
      tg.grounded = false;
      tg.stunTime = 0.9;
      tg.state = tg.hp <= 0 ? 'ko' : 'hit';
      tg.stateTime = 0;
    } else {
      tg.state = tg.hp <= 0 ? 'ko' : 'hit';
      tg.stunTime = 0.55;
      tg.vx = dir * 45;
      tg.vy = Math.min(tg.vy, -40);
      tg.x = clamp(tg.x + dir * 4, CONFIG.STAGE_PAD + 30, CONFIG.W - CONFIG.STAGE_PAD - 30);
    }

    c.comboCount += 1;
    c.comboTimer = 1.8;
    if (c.comboCount > c.maxCombo) c.maxCombo = c.comboCount;

    const hx = tg.x + rand(-24, 24);
    const hy = tg.y - rand(65, 155);
    if (vfx) {
      vfx.burstHit(hx, hy, c.pal, isFinal, isFinal, dir);
      vfx.addShake(isFinal ? 26 : 11, dir * (isFinal ? 18 : 6), isFinal ? 14 : 5);
    }
    if (stage && (isFinal || Math.random() < 0.5)) {
      stage.addScar(hx, hy - 50, rand(-1.2, 1.2), rand(110, 240), c.pal.mid);
    }
  }

  update(dt, canvas, audio, vfx, stage) {
    if (!this.active) return;
    this.t += dt;
    const c = this.caster;
    const tg = this.target;
    const pal = c.pal;

    // 持續更新程式碼雨
    for (const col of this.rainCols) {
      col.y += col.spd * dt;
      if (col.y > CONFIG.H + 80) {
        col.y = rand(-220, -40);
        col.text = pick(CODE_TOKENS);
      }
    }

    if (c.charId === 0) {
      // ===== 林陽：溢位領域・無限遞迴（四段式演出：編譯展開 -> 過載蓄勢 -> 溢位巨砲 -> 記憶體崩潰） =====
      const f = c.facing;
      for (const em of this.dataEmbers) {
        em.x += (em.vx + (this.phase === 3 ? f * 480 : 0)) * dt;
        em.y += em.vy * (this.phase === 2 ? 1.8 : 1.0) * dt;
        if (em.y < -20) { em.y = CONFIG.H + 20; em.x = rand(0, CONFIG.W); }
        if (em.x > CONFIG.W + 20) em.x = -20;
        if (em.x < -20) em.x = CONFIG.W + 20;
      }
      for (let i = this.errorWins.length - 1; i >= 0; i--) {
        const ew = this.errorWins[i];
        ew.life -= dt;
        if (this.phase === 4) {
          ew.x += ew.vx * dt;
          ew.y += ew.vy * dt;
        }
        if (ew.life <= 0) this.errorWins.splice(i, 1);
      }
      for (let i = this.hitRunes.length - 1; i >= 0; i--) {
        const hr = this.hitRunes[i];
        hr.life -= dt; hr.y -= 48 * dt;
        if (hr.life <= 0) this.hitRunes.splice(i, 1);
      }

      if (this.t < 0.86) {
        this.phase = 1;
        c.ultPose = 'charge';
        if (Math.random() < 0.25 && audio) audio.playDataGlitch(2, false);
        if (vfx && Math.random() < 0.62) {
          vfx.spawnBolt(
            c.x + rand(-210, 210), c.y - rand(10, 280),
            c.x + f * 24, c.y - 125, pal, 8, 0.14, true, false
          );
        }
      } else if (this.t < 1.30) {
        if (this.phase !== 2) {
          this.phase = 2;
          c.ultPose = 'charge';
          if (!this.overflowChargeDone) {
            this.overflowChargeDone = true;
            if (audio) audio.playSfx('stackCharge');
            if (vfx) {
              vfx.flash = 0.42;
              vfx.flashColor = pal.hot;
              vfx.addShake(12, -f * 8, 0);
              vfx.spawnRing(c.x + f * 68, c.y - 122, 260, 24, pal.hot, 0.36, 12);
            }
          }
        }
        if (vfx && Math.random() < 0.72) {
          const a = rand(0, Math.PI * 2);
          vfx.spawnSpark(
            c.x + f * 68 + Math.cos(a) * 190, c.y - 122 + Math.sin(a) * 190,
            -Math.cos(a) * 760, -Math.sin(a) * 760,
            Math.random() < 0.5 ? '#ffffff' : pal.hot, rand(16, 30), 0.18
          );
        }
        if (vfx) vfx.addShake(4.2, 0, 0);
      } else if (this.t < 2.68) {
        if (this.phase !== 3) {
          this.phase = 3;
          c.ultPose = 'beam';
          if (audio) { audio.playSfx('ultBeam'); audio.playSfx('stackAlarm'); }
          if (vfx) {
            vfx.flash = 0.78;
            vfx.flashColor = '#ffffff';
            vfx.speedLines = 1.45;
            vfx.speedOrigin = { x: c.x + f * 72, y: c.y - 122 };
            vfx.addShake(18, -f * 16, 6);
            vfx.spawnRing(c.x + f * 72, c.y - 122, 24, 340, pal.hot, 0.36, 16);
          }
        }
        this.tickTimer -= dt;
        if (this.tickTimer <= 0 && this.hitsDone < 12) {
          this.tickTimer = 0.11;
          this.hitsDone += 1;
          this._applyUltTick(16, audio, vfx, stage, false);
          if (audio) audio.playDataGlitch(3, this.hitsDone % 2 === 0);
          this.hitRunes.push({
            x: tg.x + rand(-88, 88), y: tg.y - rand(45, 210),
            char: pick(OVERFLOW_RUNES),
            life: 0.44, maxLife: 0.44, sz: rand(22, 34), rot: rand(-0.22, 0.22)
          });
          if (this.hitsDone % 2 === 1 && this.errorWins.length < 6) {
            const tpl = OVERFLOW_ERRORS[(this.hitsDone >> 1) % OVERFLOW_ERRORS.length];
            const ang = rand(-Math.PI * 0.85, Math.PI * 0.35);
            this.errorWins.push({
              x: clamp(tg.x + rand(-185, 185), 140, CONFIG.W - 140),
              y: clamp(tg.y - rand(60, 290), 110, CONFIG.GROUND_Y - 60),
              vx: Math.cos(ang) * rand(380, 720),
              vy: Math.sin(ang) * rand(320, 620) - 180,
              title: tpl.title, body: tpl.body,
              life: 1.45, maxLife: 1.45, jitter: 3.5
            });
          }
          if (vfx) {
            vfx.spawnBolt(c.x + f * 88, c.y - 122 + rand(-55, 55), tg.x, tg.y - 115 + rand(-55, 55), pal, 14, 0.16, true, true);
            vfx.spawnRing(tg.x, tg.y - 115, 16, 190, pal.hot, 0.22, 10);
          }
        }
      } else {
        if (this.phase !== 4) {
          this.phase = 4;
          c.ultPose = 'finish';
        }
        this.overflowSeal = clamp((this.t - 2.68) / 0.65, 0, 1);
        if (!this.finisherDone) {
          this.finisherDone = true;
          this._applyUltTick(120, audio, vfx, stage, true);
          if (audio) {
            audio.playSfx('ultBoom');
            audio.playSfx('shatter');
            audio.playSfx('stackAlarm');
          }
          if (vfx) {
            vfx.triggerImpact(tg.x, tg.y - 115, pal.name, 5);
            vfx.flash = 0.94;
            vfx.flashColor = pal.hot;
            vfx.addShake(30, f * 22, 14, f * 0.035);
            vfx.spawnCrater(tg.x, pal);
            vfx.spawnRing(tg.x, CONFIG.GROUND_Y - 8, 32, 620, pal.hot, 0.56, 24, 0.26);
            vfx.spawnRing(tg.x, tg.y - 115, 24, 480, '#ffffff', 0.42, 16);
            vfx.spawnRing(tg.x, tg.y - 115, 18, 360, pal.mid, 0.36, 12);
            if (vfx.extreme && canvas) vfx.shatterScreen(canvas, pal, OVERFLOW_RUNES);
            vfx.spawnCallout(tg.x, tg.y - 220, 'STACK OVERFLOW!', pal.hot, 44);
          }
        }
      }
    } else if (c.charId === 2) {
      // ===== 阿明：萬劍歸宗（精細三段演出） =====
      const f = c.facing;
      const windMul = this.phase === 2 ? 1.0 : this.phase === 3 ? 0.52 : 0.42;
      for (const cl of this.swordClouds) {
        cl.x += cl.spd * (0.5 + windMul * 0.5) * dt;
        if (cl.x > CONFIG.W + 320) cl.x = -320;
        if (cl.x < -320) cl.x = CONFIG.W + 320;
      }
      for (const lf of this.ultLeaves) {
        lf.x += lf.vx * windMul * dt; lf.y += lf.vy * dt; lf.a += lf.va * dt;
        if (lf.x > CONFIG.W + 40) lf.x = -30;
        if (lf.x < -40) lf.x = CONFIG.W + 30;
        if (lf.y > CONFIG.H + 40) lf.y = -30;
        if (lf.y < -40) lf.y = CONFIG.H + 30;
      }
      for (const fs of this.farSwords) {
        if (this.t < fs.delay) continue;
        fs.x += Math.cos(fs.ang) * fs.spd * windMul * dt;
        fs.y += Math.sin(fs.ang) * fs.spd * windMul * dt;
        if (fs.y > CONFIG.H + 140 || fs.x > CONFIG.W + 260 || fs.x < -260) {
          fs.x = f > 0 ? rand(-260, CONFIG.W * 0.65) : rand(CONFIG.W * 0.35, CONFIG.W + 260);
          fs.y = rand(-220, -40);
        }
      }
      for (let i = this.hitRunes.length - 1; i >= 0; i--) {
        const hr = this.hitRunes[i];
        hr.life -= dt;
        hr.y -= 38 * dt;
        if (hr.life <= 0) this.hitRunes.splice(i, 1);
      }
      for (const ss of this.stuckSwords) {
        if (ss.vib > 0) ss.vib = Math.max(0, ss.vib - dt * 2.4);
      }

      if (this.t < 0.86) {
        this.phase = 1;
        c.ultPose = 'charge';
        const aimU = easeInOut(clamp((this.t - 0.42) / 0.4, 0, 1));
        for (const sw of this.swords) {
          if (!sw.launched) {
            const targetAng = Math.atan2((tg.y - 115) - sw.y, tg.x - sw.x);
            let diff = targetAng - sw.baseAng;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            sw.ang = sw.baseAng + diff * aimU;
          }
        }
        if (vfx && Math.random() < 0.58) {
          vfx.spawnSpark(
            this.swordArrayX + rand(-180, 180), c.y - rand(10, 260),
            rand(-40, 40), rand(-300, -120),
            Math.random() < 0.5 ? pal.hot : '#ffffff', rand(12, 26), 0.24
          );
        }
      } else if (this.t < 2.38) {
        if (this.phase !== 2) {
          this.phase = 2;
          c.ultPose = 'beam';
          if (audio) audio.playSfx('swordRing');
          if (vfx) {
            vfx.flash = 0.58;
            vfx.flashColor = pal.hot;
            vfx.speedLines = 1.35;
            vfx.speedOrigin = { x: this.swordArrayX, y: this.swordArrayY };
            vfx.spawnRing(this.swordArrayX, this.swordArrayY, 32, 420, pal.mid, 0.44, 16);
            vfx.spawnRing(this.swordArrayX, this.swordArrayY, 18, 280, pal.hot, 0.34, 10);
          }
        }
        if (this.t > 1.18) c.ultPose = 'slash';
        for (const sw of this.swords) {
          if (!sw.launched && this.t >= sw.launchAt) {
            sw.launched = true;
            sw.tx = tg.x + rand(-58, 58);
            sw.ty = tg.y - rand(48, 178);
            sw.ang = Math.atan2(sw.ty - sw.y, sw.tx - sw.x);
            sw.vx = Math.cos(sw.ang) * sw.speed;
            sw.vy = Math.sin(sw.ang) * sw.speed;
            if (vfx && Math.random() < 0.35) {
              vfx.spawnRing(sw.sx, sw.sy, 6, 36, pal.hot, 0.16, 4);
            }
          } else if (sw.launched && !sw.hit) {
            sw.x += sw.vx * dt;
            sw.y += sw.vy * dt;
            if (Math.hypot(sw.x - tg.x, sw.y - (tg.y - 110)) < 76) {
              sw.hit = true;
              if (sw.willStick && this.stuckSwords.length < 18) {
                const gx = clamp(tg.x + rand(-185, 185), CONFIG.STAGE_PAD + 20, CONFIG.W - CONFIG.STAGE_PAD - 20);
                this.stuckSwords.push({
                  x: gx,
                  y: CONFIG.GROUND_Y + rand(-4, 10),
                  ang: Math.PI * 0.5 + rand(-0.42, 0.42),
                  len: rand(78, 118),
                  halfW: rand(5.2, 6.8),
                  kind: sw.kind,
                  vib: 1.0
                });
              }
              if (vfx) {
                vfx.spawnSlash(tg.x + rand(-44, 44), tg.y - rand(50, 175), rand(64, 102), 20, sw.ang - 0.85, sw.ang + 0.85, 11, pal, 0.14);
              }
            }
          } else if (!sw.launched) {
            sw.ang = Math.atan2((tg.y - 115) - sw.y, tg.x - sw.x);
          }
        }
        this.tickTimer -= dt;
        if (this.tickTimer <= 0 && this.hitsDone < 14) {
          this.tickTimer = 0.102;
          this.hitsDone += 1;
          this._applyUltTick(14, audio, vfx, stage, false);
          if (audio) audio.playSfx(this.hitsDone % 3 === 0 ? 'swordPing' : 'ultSlash');
          this.hitRunes.push({
            x: tg.x + rand(-84, 84),
            y: tg.y - rand(45, 195),
            char: pick(SWORD_RUNES),
            life: 0.42, maxLife: 0.42,
            sz: rand(28, 44),
            rot: rand(-0.24, 0.24)
          });
          if (vfx) {
            vfx.spawnRift(
              tg.x + rand(-76, 76),
              tg.y - rand(50, 175),
              rand(-1.35, 1.35),
              rand(150, 280),
              pal,
              '',
              0.24
            );
            vfx.spawnSpark(
              tg.x + rand(-36, 36), tg.y - rand(60, 160),
              rand(-320, 320), rand(-280, 120),
              pal.hot, rand(18, 34), 0.18
            );
          }
        }
      } else {
        if (this.phase !== 3) {
          this.phase = 3;
          c.ultPose = 'finish';
          if (!this.swordSummonDone) {
            this.swordSummonDone = true;
            if (audio) audio.playSfx('swordSummon');
            if (vfx) {
              vfx.addShake(12, 0, -8);
              vfx.spawnRing(tg.x, 96, 24, 320, pal.hot, 0.36, 12, 0.28);
            }
          }
          for (const sw of this.swords) {
            if (!sw.hit) {
              sw.launched = true;
              sw.ang = Math.atan2(96 - sw.y, tg.x - sw.x);
              sw.vx = Math.cos(sw.ang) * 2900;
              sw.vy = Math.sin(sw.ang) * 2900;
            }
          }
        }
        this.swordPortal = easeOut(clamp((this.t - 2.38) / 0.18, 0, 1));
        for (const sw of this.swords) {
          if (sw.launched && !sw.hit) {
            sw.x += sw.vx * dt; sw.y += sw.vy * dt;
            if (Math.hypot(sw.x - tg.x, sw.y - 96) < 90) sw.hit = true;
          }
        }
        // 巨劍兩段式下墜：2.38–2.52 緩慢探出劍尖威壓 -> 2.52–2.68 雷霆貫地
        if (this.t < 2.52) {
          const u = easeOut((this.t - 2.38) / 0.14);
          this.giantY = lerp(80, 255, u);
        } else {
          const u = easeIn(clamp((this.t - 2.52) / 0.16, 0, 1));
          this.giantY = lerp(255, CONFIG.GROUND_Y + 42, u);
        }
        if (this.finisherDone) {
          this.swordSealBurst = clamp((this.t - 2.68) / 0.56, 0, 1);
        }
        if (!this.finisherDone && this.t >= 2.68) {
          this.finisherDone = true;
          this._applyUltTick(122, audio, vfx, stage, true);
          for (const ss of this.stuckSwords) ss.vib = 1.0;
          if (audio) {
            audio.playSfx('ultBoom');
            audio.playSfx('shatter');
            audio.playSfx('swordRing');
          }
          if (vfx) {
            vfx.triggerImpact(tg.x, tg.y - 115, pal.name, 5);
            vfx.flash = 0.94;
            vfx.flashColor = pal.hot;
            vfx.spawnCrater(tg.x, pal);
            vfx.spawnRing(tg.x, CONFIG.GROUND_Y - 12, 28, 480, pal.hot, 0.48, 20, 0.30);
            vfx.spawnRing(tg.x, CONFIG.GROUND_Y - 12, 18, 340, '#ffffff', 0.36, 12, 0.28);
            vfx.spawnRing(tg.x, CONFIG.GROUND_Y - 135, 22, 390, pal.mid, 0.42, 16);
            vfx.spawnRift(tg.x, CONFIG.GROUND_Y - 130, -0.52, 380, pal, '', 0.44);
            vfx.spawnRift(tg.x, CONFIG.GROUND_Y - 130, 0.52, 380, pal, '', 0.44);
            if (vfx.extreme && canvas) vfx.shatterScreen(canvas, pal, SWORD_RUNES);
            vfx.spawnCallout(tg.x, tg.y - 215, '萬劍歸宗!', pal.hot, 46);
          }
        }
      }
    } else if (c.charId === 3) {
      // ===== 陳童：百鬼夜行（精細三段演出） =====
      const f = c.facing;
      const windMul = this.phase === 2 ? 1.0 : this.phase === 3 ? 0.55 : 0.45;
      for (const cl of this.farClouds) {
        cl.x += cl.spd * dt;
        if (cl.x > CONFIG.W + 260) cl.x = -260;
        if (cl.x < -260) cl.x = CONFIG.W + 260;
      }
      for (const mp of this.mistPuffs) {
        mp.x += f * mp.spd * windMul * dt;
        if (mp.x > CONFIG.W + 240) mp.x = -240;
        if (mp.x < -240) mp.x = CONFIG.W + 240;
      }
      for (const fg of this.farGhosts) {
        fg.x += f * fg.spd * windMul * dt;
        if (fg.x > CONFIG.W + 180) fg.x = -180;
        if (fg.x < -180) fg.x = CONFIG.W + 180;
      }
      for (const tl of this.ultTalismans) {
        tl.x += tl.vx * windMul * dt; tl.y += tl.vy * dt; tl.a += tl.va * dt;
        if (tl.x > CONFIG.W + 50) tl.x = -40;
        if (tl.x < -50) tl.x = CONFIG.W + 40;
        if (tl.y > CONFIG.H + 50) tl.y = -30;
        if (tl.y < -50) tl.y = CONFIG.H + 30;
      }
      for (const pt of this.petals) {
        pt.x += pt.vx * windMul * dt; pt.y += pt.vy * dt; pt.a += pt.va * dt;
        if (pt.x > CONFIG.W + 40) pt.x = -30;
        if (pt.x < -40) pt.x = CONFIG.W + 30;
        if (pt.y > CONFIG.H + 40) pt.y = -25;
        if (pt.y < -40) pt.y = CONFIG.H + 25;
      }
      for (let i = this.hitRunes.length - 1; i >= 0; i--) {
        const hr = this.hitRunes[i];
        hr.life -= dt;
        hr.y -= 36 * dt;
        if (hr.life <= 0) this.hitRunes.splice(i, 1);
      }
      this.portalOpen = easeOut(clamp((this.t - 0.35) / 0.52, 0, 1));

      if (this.t < 0.86) {
        this.phase = 1;
        c.ultPose = 'charge';
        if (vfx && Math.random() < 0.55) {
          vfx.spawnSpark(
            c.x + rand(-160, 160), c.y - rand(10, 240),
            rand(-45, 45), rand(-280, -110),
            Math.random() < 0.45 ? pal.hot : '#dc2626', rand(12, 26), 0.26
          );
        }
      } else if (this.t < 2.38) {
        if (this.phase !== 2) {
          this.phase = 2;
          c.ultPose = 'beam';
          if (audio) {
            audio.playSfx('ghostBell');
            audio.playSfx('gravity');
          }
          if (vfx) {
            vfx.flash = 0.62;
            vfx.flashColor = pal.hot;
            vfx.speedLines = 1.4;
            vfx.speedOrigin = { x: CONFIG.W * 0.5, y: CONFIG.H * 0.45 };
            vfx.spawnRing(CONFIG.W * 0.5, CONFIG.H * 0.56, 36, 480, pal.mid, 0.48, 18);
            vfx.spawnRing(c.x, c.y - 120, 24, 340, '#ef4444', 0.38, 12);
          }
        }
        if (this.t > 1.22) c.ultPose = 'slash';
        for (const g of this.ghosts) {
          if (this.t < g.delay) continue;
          g.x += f * g.spd * dt;
          g.y = g.baseY + Math.sin(this.t * g.waveFreq + g.phase) * g.waveAmp;
          if ((f > 0 && g.x > CONFIG.W + 190) || (f < 0 && g.x < -190)) {
            g.x = f > 0 ? -150 - rand(0, 220) : CONFIG.W + 150 + rand(0, 220);
            g.baseY = g.layer === 1 ? rand(170, CONFIG.GROUND_Y - 55) : rand(110, CONFIG.GROUND_Y - 30);
          }
        }
        this.tickTimer -= dt;
        if (this.tickTimer <= 0 && this.hitsDone < 14) {
          this.tickTimer = 0.102;
          this.hitsDone += 1;
          this._applyUltTick(14, audio, vfx, stage, false);
          if (audio) audio.playSfx(this.hitsDone % 4 === 0 ? 'hit2' : 'ultSlash');
          this.hitRunes.push({
            x: tg.x + rand(-78, 78),
            y: tg.y - rand(45, 190),
            char: pick(HYAKKI_RUNES),
            life: 0.42, maxLife: 0.42,
            sz: rand(28, 46),
            rot: rand(-0.28, 0.28)
          });
          if (vfx) {
            vfx.spawnSlash(
              tg.x + rand(-58, 58), tg.y - rand(45, 175),
              rand(78, 132), rand(24, 46),
              rand(-1.5, 0.4), rand(0.5, 1.9), 18, pal, 0.16, 'front', this.hitsDone % 3 === 0
            );
            vfx.spawnCloud(tg.x + rand(-40, 40), tg.y - rand(50, 155), rand(-110, 110), rand(-100, 40), rand(22, 36), pal, 0.26, false);
            if (this.hitsDone % 3 === 0) {
              vfx.spawnRift(tg.x + rand(-60, 60), tg.y - rand(60, 160), rand(-1.2, 1.2), rand(150, 240), pal, '', 0.22);
            }
          }
        }
      } else {
        if (this.phase !== 3) {
          this.phase = 3;
          c.ultPose = 'finish';
          if (!this.roarDone) {
            this.roarDone = true;
            if (audio) audio.playSfx('ghostRoar');
            if (vfx) {
              vfx.addShake(14, 0, 10);
              vfx.spawnRing(tg.x, tg.y - 100, 30, 380, '#ef4444', 0.35, 14);
            }
          }
        }
        this.oniRise = easeOut(clamp((this.t - 2.38) / 0.24, 0, 1));
        this.oniClap = clamp((this.t - 2.50) / 0.18, 0, 1);
        for (const g of this.ghosts) {
          g.x += f * g.spd * 0.55 * dt;
          g.y = g.baseY + Math.sin(this.t * g.waveFreq + g.phase) * g.waveAmp * 0.7;
        }
        if (this.finisherDone) {
          this.sealBurst = clamp((this.t - 2.68) / 0.52, 0, 1);
        }
        if (!this.finisherDone && this.t >= 2.68) {
          this.finisherDone = true;
          this._applyUltTick(122, audio, vfx, stage, true);
          if (audio) {
            audio.playSfx('ultBoom');
            audio.playSfx('shatter');
            audio.playSfx('ghostBell');
          }
          if (vfx) {
            vfx.triggerImpact(tg.x, tg.y - 115, pal.name, 5);
            vfx.flash = 0.94;
            vfx.flashColor = pal.hot;
            vfx.spawnRing(tg.x, tg.y - 110, 28, 480, pal.mid, 0.48, 22);
            vfx.spawnRing(tg.x, tg.y - 110, 18, 340, '#ef4444', 0.38, 16);
            vfx.spawnRing(tg.x, CONFIG.GROUND_Y - 10, 24, 420, pal.hot, 0.42, 16, 0.32);
            vfx.spawnRift(tg.x, tg.y - 115, -0.58, 390, pal, '', 0.44);
            vfx.spawnRift(tg.x, tg.y - 115, 0.58, 390, pal, '', 0.44);
            if (vfx.extreme && canvas) vfx.shatterScreen(canvas, pal, HYAKKI_RUNES);
            vfx.spawnCallout(tg.x, tg.y - 215, '百鬼夜行!', pal.hot, 46);
          }
        }
      }
    } else if (c.charId === 4) {
      // ===== 光明：如來神掌（四段式輝煌演出：佛光初現 -> 萬佛朝宗 -> 蒼穹破雲 -> 天崩地裂） =====
      const f = c.facing;
      const windMul = this.phase === 2 ? 0.95 : this.phase === 3 ? 1.15 : this.phase === 4 ? 1.4 : 0.45;
      for (const cl of this.buddhaClouds) {
        cl.x += cl.spd * (this.phase >= 3 ? 1.45 : 1.0) * dt;
        if (cl.x > CONFIG.W + 340) cl.x = -340;
        if (cl.x < -340) cl.x = CONFIG.W + 340;
      }
      for (const pt of this.lotusPetals) {
        pt.x += pt.vx * windMul * dt; pt.y += pt.vy * dt; pt.a += pt.va * dt;
        if (pt.x > CONFIG.W + 40) pt.x = -30;
        if (pt.x < -40) pt.x = CONFIG.W + 30;
        if (pt.y > CONFIG.H + 40) { pt.y = -30; pt.x = rand(0, CONFIG.W); }
      }
      for (const mt of this.buddhaMotes) {
        mt.y += mt.vy * (this.phase === 4 ? 1.8 : 1.0) * dt;
        if (mt.y < -20) { mt.y = CONFIG.H + 20; mt.x = rand(0, CONFIG.W); }
      }
      for (let i = this.pillars.length - 1; i >= 0; i--) {
        this.pillars[i].life -= dt;
        if (this.pillars[i].life <= 0) this.pillars.splice(i, 1);
      }
      for (let i = this.mantraSeals.length - 1; i >= 0; i--) {
        const ms = this.mantraSeals[i];
        ms.life -= dt;
        if (ms.life <= 0) this.mantraSeals.splice(i, 1);
      }
      for (let i = this.hitRunes.length - 1; i >= 0; i--) {
        const hr = this.hitRunes[i];
        hr.life -= dt; hr.y -= 42 * dt;
        if (hr.life <= 0) this.hitRunes.splice(i, 1);
      }

      if (this.t < 0.90) {
        // Phase 1：佛光初現（專屬 Cut-In＋雙手合十蓄勢）
        this.phase = 1;
        c.ultPose = 'charge';
        this.lotusOpen = easeOut(clamp(this.t / 0.90, 0, 1)) * 0.45;
        if (vfx && Math.random() < 0.65) {
          vfx.spawnSpark(
            c.x + rand(-180, 180), c.y - rand(10, 260),
            rand(-35, 35), rand(-310, -120),
            Math.random() < 0.5 ? '#ffffff' : pal.hot, rand(14, 28), 0.26
          );
        }
      } else if (this.t < 2.25) {
        // Phase 2：萬佛朝宗（萬丈金身法相升起＋千手扇輪展開＋九品金蓮臺鎮魔＋10道天降聖光柱）
        if (this.phase !== 2) {
          this.phase = 2;
          c.ultPose = 'beam';
          if (audio) { audio.playSfx('templeGong'); audio.playSfx('buddhaChant'); }
          if (vfx) {
            vfx.flash = 0.72;
            vfx.flashColor = '#fffef0';
            vfx.speedLines = 1.3;
            vfx.speedOrigin = { x: CONFIG.W * 0.5, y: CONFIG.H * 0.40 };
            vfx.spawnRing(CONFIG.W * 0.5, CONFIG.H * 0.48, 40, 560, pal.hot, 0.52, 20);
            vfx.spawnRing(tg.x, CONFIG.GROUND_Y - 10, 24, 340, '#ffffff', 0.42, 14, 0.28);
            vfx.addShake(14, 0, 8);
          }
        }
        if (this.t > 1.55) c.ultPose = 'slash';
        this.buddhaRise = easeOut(clamp((this.t - 0.90) / 0.52, 0, 1));
        this.buddhaFan = easeOut(clamp((this.t - 1.12) / 0.58, 0, 1));
        this.lotusOpen = easeOut(clamp((this.t - 0.80) / 0.48, 0, 1));

        // 10 道天降聖光柱交響連擊（每段 16 傷，伴隨旋轉咒文印記）
        this.tickTimer -= dt;
        if (this.tickTimer <= 0 && this.hitsDone < 10) {
          this.tickTimer = 0.125;
          this.hitsDone += 1;
          this._applyUltTick(16, audio, vfx, stage, false);
          if (audio) audio.playSfx(this.hitsDone % 3 === 1 ? 'buddhaPillar' : 'hit2');

          // 主光柱直擊對手，偶數段額外於兩側對稱落柱增強氣勢
          const px = clamp(tg.x + rand(-48, 48), 90, CONFIG.W - 90);
          this.pillars.push({ x: px, w: rand(68, 108), life: 0.42, maxLife: 0.42, phase: rand(0, Math.PI * 2) });
          if (this.hitsDone % 2 === 0) {
            const spread = 140 + (this.hitsDone / 2) * 32;
            this.pillars.push({ x: clamp(tg.x - spread, 70, CONFIG.W - 70), w: 54, life: 0.34, maxLife: 0.34, phase: rand(0, 6.28) });
            this.pillars.push({ x: clamp(tg.x + spread, 70, CONFIG.W - 70), w: 54, life: 0.34, maxLife: 0.34, phase: rand(0, 6.28) });
          }

          // 空中蓋下發光旋轉真言圓印
          this.mantraSeals.push({
            x: tg.x + rand(-115, 115),
            y: tg.y - rand(55, 225),
            r: rand(44, 68),
            char: BUDDHA_MANTRA[(this.hitsDone - 1) % BUDDHA_MANTRA.length],
            life: 0.52, maxLife: 0.52,
            rot: rand(-0.35, 0.35),
            vr: rand(-1.8, 1.8)
          });
          if (vfx) {
            vfx.spawnRing(px, CONFIG.GROUND_Y - 8, 18, 220, pal.hot, 0.3, 12, 0.28);
            vfx.spawnRing(tg.x, tg.y - 115, 14, 150, '#ffffff', 0.22, 8);
          }
        }
      } else if (this.t < 2.94) {
        // Phase 3：蒼穹破雲・佛掌壓頂（佛陀睜眼綻放金光＋浮空碎石＋巨掌兩段破雲下壓）
        if (this.phase !== 3) {
          this.phase = 3;
          c.ultPose = 'finish';
          if (!this.buddhaSwellDone) {
            this.buddhaSwellDone = true;
            if (audio) { audio.playSfx('buddhaSwell'); audio.playSfx('buddhaChant'); }
            if (vfx) {
              vfx.flash = 0.52;
              vfx.flashColor = '#fef9c3';
              vfx.addShake(14, 0, -6);
              vfx.spawnRing(tg.x, 88, 30, 440, pal.hot, 0.46, 16, 0.24);
            }
          }
        }
        this.buddhaRise = 1;
        this.buddhaFan = 1 + Math.sin((this.t - 2.25) * 14) * 0.04;
        this.buddhaEyes = easeOut(clamp((this.t - 2.25) / 0.22, 0, 1));
        this.buddhaPortal = easeOut(clamp((this.t - 2.25) / 0.24, 0, 1));

        // 地面碎石受神聖威壓緩緩懸浮
        for (const rk of this.floatRocks) {
          rk.y = Math.max(240, rk.y - rk.spd * dt);
          rk.rot += rk.vr * dt;
        }

        // 如來巨掌兩段式下壓：2.25–2.72 緩慢破雲威壓 -> 2.72–2.94 雷霆掌壓貫地
        if (this.t < 2.72) {
          const u = easeOut((this.t - 2.25) / 0.47);
          this.giantPalmY = lerp(-40, 215, u);
          if (vfx && Math.random() < 0.45) {
            vfx.addShake(4.5, 0, 2);
            vfx.spawnRing(tg.x, CONFIG.GROUND_Y - 6, 300, 140, pal.hot, 0.24, 5, 0.22);
          }
        } else {
          const u = easeIn(clamp((this.t - 2.72) / 0.22, 0, 1));
          this.giantPalmY = lerp(215, CONFIG.GROUND_Y - 102, u);
          if (vfx) vfx.speedLines = 1.6;
        }
      } else {
        // Phase 4：天崩地裂・萬丈金掌印（貫地衝擊幀＋翻滾金色雲浪＋巨型掌印深坑＋「佛」字聖印）
        if (this.phase !== 4) {
          this.phase = 4;
          c.ultPose = 'finish';
        }
        this.giantPalmY = CONFIG.GROUND_Y - 102;
        this.buddhaSlamAge = this.t - 2.94;
        this.buddhaSealBurst = clamp(this.buddhaSlamAge / 0.72, 0, 1);

        // 浮空碎石全數向外炸飛
        for (const rk of this.floatRocks) {
          rk.x += (rk.x >= tg.x ? 1 : -1) * 520 * dt;
          rk.y -= 180 * dt;
          rk.rot += rk.vr * 5 * dt;
        }

        if (!this.finisherDone) {
          this.finisherDone = true;
          this._applyUltTick(160, audio, vfx, stage, true);
          // 貫地瞬間留下超寬通天聖光柱
          this.pillars.push({ x: tg.x, w: 260, life: 0.78, maxLife: 0.78, phase: 0 });
          if (audio) {
            audio.playSfx('palmBoom');
            audio.playSfx('shatter');
          }
          if (vfx) {
            vfx.triggerImpact(tg.x, tg.y - 115, pal.name, 6);
            vfx.flash = 0.98;
            vfx.flashColor = '#ffffff';
            vfx.addShake(34, c.facing * 20, 22, c.facing * 0.04);
            vfx.spawnCrater(tg.x, pal);
            vfx.spawnRing(tg.x, CONFIG.GROUND_Y - 6, 40, 720, pal.hot, 0.62, 28, 0.26);
            vfx.spawnRing(tg.x, CONFIG.GROUND_Y - 6, 24, 540, '#ffffff', 0.48, 18, 0.24);
            vfx.spawnRing(tg.x, CONFIG.GROUND_Y - 130, 30, 560, pal.mid, 0.52, 22);
            vfx.spawnRing(tg.x, CONFIG.GROUND_Y - 130, 18, 380, '#ffffff', 0.36, 12);
            if (vfx.extreme && canvas) vfx.shatterScreen(canvas, pal, BUDDHA_RUNES);
            vfx.spawnCallout(tg.x, tg.y - 235, '如來神掌!', pal.hot, 52);
          }
        }
      }
    } else {
      // ===== 陸鋒：核心領域・強制抹除（四段式演出：權限提權 -> 空間零切 -> 終焉之斬 -> 核心崩潰） =====
      for (let i = this.dashTrail.length - 1; i >= 0; i--) {
        this.dashTrail[i].life -= dt;
        if (this.dashTrail[i].life <= 0) this.dashTrail.splice(i, 1);
      }
      for (let i = this.delLogs.length - 1; i >= 0; i--) {
        const dl = this.delLogs[i];
        dl.life -= dt; dl.y -= 36 * dt;
        if (dl.life <= 0) this.delLogs.splice(i, 1);
      }
      if (this.bsodAlpha > 0) this.bsodAlpha = Math.max(0, this.bsodAlpha - dt * 2.8);

      if (this.t < 0.86) {
        this.phase = 1;
        c.ultPose = 'charge';
        this.reticleLock = clamp((this.t - 0.32) / 0.54, 0, 0.72);
        if (Math.random() < 0.24 && audio) audio.playDataGlitch(2, true);
      } else if (this.t < 2.20) {
        if (this.phase !== 2) {
          this.phase = 2;
          c.ultPose = 'slash';
          if (audio) audio.playSfx('kernelLock');
          if (vfx) {
            vfx.flash = 0.5;
            vfx.flashColor = pal.hot;
            vfx.speedLines = 1.3;
            vfx.spawnRing(tg.x, tg.y - 115, 220, 28, pal.hot, 0.28, 10);
          }
        }
        this.reticleLock = 1.0;
        this.tickTimer -= dt;
        if (this.tickTimer <= 0 && this.hitsDone < 12) {
          this.tickTimer = 0.105;
          const prevX = c.x;
          const prevY = c.y - 115;
          this.hitsDone += 1;
          const side = this.hitsDone % 2 === 0 ? 1 : -1;
          const dist = rand(82, 165);
          c.x = clamp(tg.x + side * dist, CONFIG.STAGE_PAD + 20, CONFIG.W - CONFIG.STAGE_PAD - 20);
          c.facing = -side;
          this.dashTrail.push({ x0: prevX, y0: prevY, x1: c.x, y1: tg.y - rand(65, 165), life: 0.42, maxLife: 0.42 });

          this._applyUltTick(15, audio, vfx, stage, false);
          if (audio) {
            audio.playSfx('ultSlash');
            if (this.hitsDone % 3 === 0) audio.playSfx('teleport');
          }
          this.spatialCuts.push({
            x: tg.x + rand(-140, 140),
            y: tg.y - rand(35, 225),
            ang: rand(-1.32, 1.32),
            len: rand(340, 620),
            w: rand(3.2, 6.2),
            phase: rand(0, Math.PI * 2)
          });
          this.delLogs.push({
            x: tg.x + rand(-130, 130),
            y: tg.y - rand(50, 230),
            text: KERNEL_DEL_LOGS[(this.hitsDone - 1) % KERNEL_DEL_LOGS.length],
            life: 0.62, maxLife: 0.62
          });
          if (vfx) {
            vfx.spawnRift(
              tg.x + rand(-95, 95), tg.y - rand(55, 175),
              rand(-1.25, 1.25), rand(220, 420),
              pal, pick(KERNEL_RUNES), 0.42
            );
          }
        }
      } else if (this.t < 2.86) {
        if (this.phase !== 3) {
          this.phase = 3;
          c.ultPose = 'finish';
          const side = tg.x > CONFIG.W * 0.5 ? -1 : 1;
          c.x = clamp(tg.x + side * 145, CONFIG.STAGE_PAD + 20, CONFIG.W - CONFIG.STAGE_PAD - 20);
          c.facing = -side;
          if (!this.kernelLockDone) {
            this.kernelLockDone = true;
            if (audio) audio.playSfx('kernelLock');
            if (vfx) {
              vfx.dim = 0.94;
              vfx.addShake(6, 0, 0);
            }
          }
        }
        if (!this.cleaveDone && this.t >= 2.46) {
          this.cleaveDone = true;
          if (audio) { audio.playSfx('ultSlash'); audio.playSfx('swordPing'); }
          if (vfx && vfx.extreme && canvas) vfx.captureCleave(canvas, pal, -0.18);
          if (vfx) {
            vfx.flash = 0.68;
            vfx.flashColor = '#ffffff';
            vfx.addShake(22, c.facing * 14, 10);
          }
        }
      } else {
        if (this.phase !== 4) {
          this.phase = 4;
          c.ultPose = 'finish';
        }
        this.kernelBurst = clamp((this.t - 2.86) / 0.58, 0, 1);
        if (!this.finisherDone) {
          this.finisherDone = true;
          this.bsodAlpha = 0.72;
          this._applyUltTick(135, audio, vfx, stage, true);
          if (audio) {
            audio.playSfx('kernelErase');
            audio.playSfx('shatter');
          }
          if (vfx) {
            vfx.triggerImpact(tg.x, tg.y - 115, pal.name, 6);
            vfx.flash = 0.96;
            vfx.flashColor = '#ffffff';
            vfx.addShake(32, c.facing * 22, 16, c.facing * 0.04);
            vfx.spawnCrater(tg.x, pal);
            vfx.spawnRing(tg.x, tg.y - 115, 28, 640, pal.hot, 0.56, 22);
            vfx.spawnRing(tg.x, tg.y - 115, 16, 460, '#ffffff', 0.42, 14);
            vfx.spawnRing(tg.x, CONFIG.GROUND_Y - 8, 24, 520, pal.mid, 0.48, 18, 0.26);
            if (vfx.extreme && canvas) vfx.shatterScreen(canvas, pal, KERNEL_RUNES);
            vfx.spawnCallout(tg.x, tg.y - 225, 'SIGSEGV // 抹除!', pal.hot, 44);
          }
        }
      }
    }

    if (this.t >= this.duration) {
      c.state = 'idle';
      c.stateTime = 0;
      c.invulnTime = 0.35;
      this.active = false;
      this.caster = null;
      this.target = null;
      if (audio) audio.setDuck(false);
    }
  }

  /* 世界背景層（領域展開暗幕 + 程式碼雨 + 陣列網格） */
  drawDomain(ctx) {
    if (!this.active || !this.caster) return;
    const c = this.caster;
    const pal = c.pal;
    const W = CONFIG.W, H = CONFIG.H;
    const fadeIn = clamp(this.t / 0.25, 0, 1);
    const fadeOut = clamp((this.duration - this.t) / 0.3, 0, 1);
    const alpha = Math.min(fadeIn, fadeOut);

    ctx.save();
    ctx.globalAlpha = alpha * 0.88;
    const isWarm = pal.name === 'red';
    if (c.charId === 2) {
      // 阿明：水墨雲海・仙峰太極劍域（萬劍歸宗精細版）
      const th = getSwordTheme(pal);
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      if (this.phase === 3) {
        bg.addColorStop(0, th.skyP3);
        bg.addColorStop(0.55, th.skyMid);
        bg.addColorStop(1, '#020605');
      } else {
        bg.addColorStop(0, th.skyTop);
        bg.addColorStop(0.46, th.skyMid);
        bg.addColorStop(0.84, th.skyBot);
        bg.addColorStop(1, '#020605');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // 1. 巨大金月與雙層太極八卦天陣
      const mx = W * 0.5, my = H * 0.34;
      const moonR = 188;
      ctx.save();
      const halo = ctx.createRadialGradient(mx, my, moonR * 0.65, mx, my, moonR * 1.95);
      halo.addColorStop(0, th.halo);
      halo.addColorStop(0.5, th.halo2);
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(mx, my, moonR * 1.95, 0, Math.PI * 2); ctx.fill();

      const mg = ctx.createRadialGradient(mx - 42, my - 40, 18, mx, my, moonR);
      mg.addColorStop(0, th.moonHi);
      mg.addColorStop(0.52, th.moonMid);
      mg.addColorStop(0.88, th.moonLo);
      mg.addColorStop(1, th.moonEdge);
      ctx.fillStyle = mg;
      ctx.beginPath(); ctx.arc(mx, my, moonR, 0, Math.PI * 2); ctx.fill();

      ctx.save();
      ctx.beginPath(); ctx.arc(mx, my, moonR, 0, Math.PI * 2); ctx.clip();
      ctx.fillStyle = 'rgba(15, 23, 20, 0.14)';
      ctx.beginPath(); ctx.ellipse(mx + 46, my - 28, 72, 42, 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(mx - 58, my + 48, 86, 36, -0.3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(mx + 18, my + 62, 54, 28, 0.2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      ctx.translate(mx, my);
      drawTaijiBagua(ctx, 242, this.t, th, true, true, 3.0);
      ctx.restore();

      // 2. 三層水墨群峰與流動雲海
      const drawRidge = (col, pts) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(-40, H);
        for (const [px, py] of pts) ctx.lineTo(px, py);
        ctx.lineTo(W + 40, H);
        ctx.closePath();
        ctx.fill();
      };
      drawRidge(th.mtn1, [[-40, 440], [110, 295], [225, 385], [355, 255], [470, 390], [610, 320], [745, 395], [910, 248], [1035, 375], [1180, 285], [W + 40, 420]]);

      ctx.fillStyle = th.cloud;
      for (const cl of this.swordClouds) {
        if (cl.layer !== 0) continue;
        ctx.beginPath();
        ctx.ellipse(cl.x, cl.y, cl.w * 0.52, cl.h * 0.5, 0, 0, Math.PI * 2);
        ctx.ellipse(cl.x - cl.w * 0.25, cl.y + 8, cl.w * 0.3, cl.h * 0.38, 0, 0, Math.PI * 2);
        ctx.ellipse(cl.x + cl.w * 0.26, cl.y + 6, cl.w * 0.32, cl.h * 0.38, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      drawRidge(th.mtn2, [[-40, 500], [150, 392], [295, 468], [440, 405], [590, 488], [760, 412], [930, 478], [1095, 382], [W + 40, 490]]);

      // 3. 遠景對角線飛掠巨劍剪影
      if (this.phase >= 2) {
        const fsFade = this.phase === 3 ? 0.35 : 1.0;
        for (const fs of this.farSwords) {
          if (this.t < fs.delay) continue;
          ctx.save();
          ctx.globalAlpha = alpha * fs.alpha * fsFade;
          ctx.translate(fs.x, fs.y);
          ctx.rotate(fs.ang);
          ctx.fillStyle = pal.mid;
          ctx.beginPath();
          ctx.moveTo(-fs.len * 0.5, -5);
          ctx.lineTo(fs.len * 0.5, 0);
          ctx.lineTo(-fs.len * 0.5, 5);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = th.gold;
          ctx.fillRect(-fs.len * 0.38, -14, 5, 28);
          ctx.restore();
        }
      }

      // 4. 山脊古劍冢剪影
      ctx.save();
      ctx.fillStyle = th.mtn3;
      for (const pk of this.swordPeaks) {
        ctx.save();
        ctx.translate(pk.x, pk.y);
        ctx.rotate(pk.tilt);
        ctx.beginPath();
        ctx.moveTo(-4, 18); ctx.lineTo(-2.5, -pk.h); ctx.lineTo(0, -pk.h - 10); ctx.lineTo(2.5, -pk.h); ctx.lineTo(4, 18);
        ctx.closePath();
        ctx.fill();
        ctx.fillRect(-10, -pk.h * 0.78, 20, 3.6);
        ctx.restore();
      }
      ctx.restore();

      drawRidge(th.mtn3, [[-40, 560], [190, 495], [410, 548], [640, 512], [880, 552], [1120, 498], [W + 40, 555]]);

      ctx.fillStyle = th.mist;
      for (const cl of this.swordClouds) {
        if (cl.layer !== 1) continue;
        ctx.beginPath();
        ctx.ellipse(cl.x, cl.y + 115, cl.w * 0.56, cl.h * 0.52, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // 5. 阿明身後旋轉的劍陣光輪
      const arrayFade = this.phase === 3 ? clamp(1 - (this.t - 2.38) / 0.25, 0, 1) : easeOut(clamp(this.t / 0.35, 0, 1));
      if (arrayFade > 0.01) {
        ctx.save();
        ctx.globalAlpha = alpha * arrayFade * 0.9;
        ctx.translate(this.swordArrayX, this.swordArrayY);
        drawTaijiBagua(ctx, 225, this.t * 1.4, th, false, false, 2.8);
        ctx.restore();
      }

      // 6. 3D 透視地面太極八卦結界陣
      ctx.save();
      ctx.translate(this.phase === 3 && this.target ? this.target.x : mx, CONFIG.GROUND_Y + 6);
      ctx.scale(1, 0.22);
      drawTaijiBagua(ctx, this.phase === 3 ? 420 : 540, this.t * 0.8, th, true, false, 9);
      ctx.restore();

      // 7. 飛散翠金劍氣光片（中遠層）
      for (let i = 0; i < this.ultLeaves.length; i += 2) {
        const lf = this.ultLeaves[i];
        ctx.save();
        ctx.translate(lf.x, lf.y);
        ctx.rotate(lf.a);
        ctx.fillStyle = lf.gold ? th.gold : pal.mid;
        ctx.beginPath();
        ctx.moveTo(lf.sz * 1.25, 0);
        ctx.lineTo(0, -lf.sz * 0.26);
        ctx.lineTo(-lf.sz, 0);
        ctx.lineTo(0, lf.sz * 0.26);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // 8. Phase 3：天空開啟「天劍法陣」與貫穿天地的金色光柱
      if (this.phase === 3 && this.target) {
        const tx = this.target.x;
        const pFade = clamp((this.duration - this.t) / 0.32, 0, 1) * this.swordPortal;
        ctx.save();
        ctx.globalAlpha = alpha * pFade * (this.finisherDone ? 0.65 : 0.38);
        const cg = ctx.createLinearGradient(tx - 110, 0, tx + 110, 0);
        cg.addColorStop(0, 'rgba(0,0,0,0)');
        cg.addColorStop(0.28, pal.mid);
        cg.addColorStop(0.5, th.gold);
        cg.addColorStop(0.72, pal.mid);
        cg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = cg;
        ctx.fillRect(tx - 115, 0, 230, CONFIG.GROUND_Y + 24);
        ctx.restore();

        ctx.save();
        ctx.globalAlpha = alpha * pFade;
        ctx.translate(tx, 96);
        ctx.scale(1, 0.26);
        ctx.fillStyle = 'rgba(254,243,199,0.22)';
        ctx.beginPath(); ctx.arc(0, 0, 260, 0, Math.PI * 2); ctx.fill();
        drawTaijiBagua(ctx, 245, -this.t * 1.6, th, true, true, 9);
        ctx.restore();
      }

      ctx.restore();
      return;
    }

    if (c.charId === 3) {
      // 陳童：血月冥夜・千本鳥居與百鬼之門（百鬼夜行精細版）
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      if (this.phase === 3) {
        bg.addColorStop(0, '#040108');
        bg.addColorStop(0.5, isWarm ? '#24050a' : '#160426');
        bg.addColorStop(1, '#020105');
      } else {
        bg.addColorStop(0, '#06020d');
        bg.addColorStop(0.48, isWarm ? '#320a14' : '#20083c');
        bg.addColorStop(0.84, isWarm ? '#1b060b' : '#120521');
        bg.addColorStop(1, '#040108');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // 1. 巨大紋理猩紅血月＋雙層反向旋轉陰陽八卦封印陣
      const mx = W * 0.5, my = H * 0.36;
      const moonR = 196;
      ctx.save();
      const halo = ctx.createRadialGradient(mx, my, moonR * 0.7, mx, my, moonR * 1.95);
      halo.addColorStop(0, isWarm ? 'rgba(251,146,60,0.46)' : 'rgba(220,38,38,0.48)');
      halo.addColorStop(0.45, isWarm ? 'rgba(185,28,28,0.22)' : 'rgba(147,51,234,0.22)');
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(mx, my, moonR * 1.95, 0, Math.PI * 2); ctx.fill();

      const mg = ctx.createRadialGradient(mx - 48, my - 46, 22, mx, my, moonR);
      if (isWarm) {
        mg.addColorStop(0, '#fef08a'); mg.addColorStop(0.45, '#f97316'); mg.addColorStop(0.85, '#b91c1c'); mg.addColorStop(1, '#450a0a');
      } else {
        mg.addColorStop(0, '#fecaca'); mg.addColorStop(0.38, '#ef4444'); mg.addColorStop(0.82, '#991b1b'); mg.addColorStop(1, '#450a0a');
      }
      ctx.fillStyle = mg;
      ctx.beginPath(); ctx.arc(mx, my, moonR, 0, Math.PI * 2); ctx.fill();

      // 月面暗紋（裁切於圓內）
      ctx.save();
      ctx.beginPath(); ctx.arc(mx, my, moonR, 0, Math.PI * 2); ctx.clip();
      ctx.fillStyle = 'rgba(45, 5, 16, 0.24)';
      for (const cr of this.moonCraters) {
        ctx.save();
        ctx.translate(mx + cr.x, my + cr.y);
        ctx.rotate(cr.rot);
        ctx.beginPath(); ctx.ellipse(0, 0, cr.rx, cr.ry, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      ctx.restore();

      // 反向旋轉陰陽八卦封印環
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(-this.t * 0.34);
      ctx.strokeStyle = isWarm ? 'rgba(253,224,71,0.58)' : 'rgba(216,180,254,0.62)';
      ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.arc(0, 0, 228, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([22, 10, 5, 10]);
      ctx.beginPath(); ctx.arc(0, 0, 258, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = '900 18px ' + HYAKKI_FONT;
      ctx.fillStyle = isWarm ? 'rgba(254,240,138,0.72)' : 'rgba(233,213,255,0.72)';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.save();
        ctx.rotate(a);
        ctx.fillText(HYAKKI_RUNES[i], 0, -243);
        ctx.restore();
      }
      ctx.rotate(this.t * 0.68);
      ctx.strokeStyle = 'rgba(239,68,68,0.48)';
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(0, 0, 282, 0, Math.PI * 2); ctx.stroke();
      // 內部八角星陣線
      for (let i = 0; i < 8; i++) {
        const a1 = (i / 8) * Math.PI * 2;
        const a2 = ((i + 3) / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a1) * 228, Math.sin(a1) * 228);
        ctx.lineTo(Math.cos(a2) * 228, Math.sin(a2) * 228);
        ctx.stroke();
      }
      ctx.restore();
      ctx.restore();

      // 2. 掠過血月的流動墨雲帶
      ctx.fillStyle = 'rgba(8, 2, 16, 0.56)';
      for (const cl of this.farClouds) {
        ctx.beginPath();
        ctx.ellipse(cl.x, cl.y, cl.w * 0.5, cl.h * 0.5, 0, 0, Math.PI * 2);
        ctx.ellipse(cl.x - cl.w * 0.24, cl.y + 4, cl.w * 0.28, cl.h * 0.36, 0, 0, Math.PI * 2);
        ctx.ellipse(cl.x + cl.w * 0.26, cl.y + 5, cl.w * 0.3, cl.h * 0.34, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. 遠景山巒剪影與兩側透視千本鳥居
      ctx.fillStyle = '#080311';
      ctx.beginPath();
      ctx.moveTo(0, H); ctx.lineTo(0, 490);
      ctx.quadraticCurveTo(180, 415, 360, 485);
      ctx.quadraticCurveTo(640, 430, 920, 480);
      ctx.quadraticCurveTo(1110, 405, W, 495);
      ctx.lineTo(W, H); ctx.closePath(); ctx.fill();

      const drawSmallTorii = (tx, ty, sc) => {
        ctx.save(); ctx.translate(tx, ty); ctx.scale(sc, sc);
        ctx.fillStyle = '#0c0416';
        ctx.fillRect(-52, 0, 12, 220); ctx.fillRect(40, 0, 12, 220);
        ctx.beginPath(); ctx.moveTo(-78, -12); ctx.quadraticCurveTo(0, 2, 78, -12);
        ctx.lineTo(72, 6); ctx.quadraticCurveTo(0, 16, -72, 6); ctx.closePath(); ctx.fill();
        ctx.fillRect(-62, 24, 124, 10);
        ctx.restore();
      };
      for (const [tx, ty, sc] of [[150, 395, 0.72], [290, 425, 0.56], [390, 446, 0.42], [890, 446, 0.42], [990, 425, 0.56], [1130, 395, 0.72]]) {
        drawSmallTorii(tx, ty, sc);
      }

      // 4. 遠景飄揚破舊鬼幟（のぼり）
      for (const bn of this.banners) {
        const sw = Math.sin(this.t * 4.5 + bn.phase) * 14;
        const by = CONFIG.GROUND_Y - 12;
        ctx.save();
        ctx.strokeStyle = '#1f102e'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(bn.x, by); ctx.lineTo(bn.x, by - bn.h);
        ctx.moveTo(bn.x, by - bn.h + 10); ctx.lineTo(bn.x + 38, by - bn.h + 10);
        ctx.stroke();
        ctx.fillStyle = 'rgba(24, 6, 36, 0.82)';
        ctx.beginPath();
        ctx.moveTo(bn.x + 3, by - bn.h + 12);
        ctx.lineTo(bn.x + 36, by - bn.h + 12);
        ctx.quadraticCurveTo(bn.x + 40 + sw, by - bn.h * 0.5, bn.x + 34 + sw * 0.8, by - 28);
        ctx.lineTo(bn.x + 22 + sw * 0.5, by - 42);
        ctx.lineTo(bn.x + 8 + sw * 0.3, by - 24);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = isWarm ? 'rgba(239,68,68,0.45)' : 'rgba(168,85,247,0.45)'; ctx.lineWidth = 1.6; ctx.stroke();
        ctx.font = '900 22px ' + HYAKKI_FONT;
        ctx.fillStyle = isWarm ? 'rgba(253,224,71,0.58)' : 'rgba(233,213,255,0.58)';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(bn.char, bn.x + 19 + sw * 0.35, by - bn.h * 0.58);
        ctx.restore();
      }

      // 5. 中央巨型百鬼之門（鳥居）內部冥界漩渦傳送門
      if (this.portalOpen > 0.01) {
        const pw = 166 * this.portalOpen;
        const py = 470;
        ctx.save();
        ctx.beginPath(); ctx.rect(mx - 154, 340, 308, CONFIG.GROUND_Y - 335); ctx.clip();
        const pg = ctx.createRadialGradient(mx, py, 10, mx, py, 240);
        pg.addColorStop(0, '#020005');
        pg.addColorStop(0.35, isWarm ? 'rgba(185,28,28,0.88)' : 'rgba(88,28,135,0.92)');
        pg.addColorStop(0.7, isWarm ? 'rgba(249,115,22,0.55)' : 'rgba(192,132,252,0.52)');
        pg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = pg;
        ctx.beginPath(); ctx.ellipse(mx, py, pw * 1.15, 195, 0, 0, Math.PI * 2); ctx.fill();
        // 旋轉漩渦弧線
        ctx.translate(mx, py);
        ctx.rotate(this.t * 4.2);
        ctx.strokeStyle = isWarm ? 'rgba(254,240,138,0.68)' : 'rgba(240,171,252,0.68)';
        ctx.lineWidth = 3;
        for (let i = 0; i < 6; i++) {
          ctx.rotate(Math.PI / 3);
          ctx.beginPath(); ctx.arc(0, 0, 52 + i * 18, 0, 1.35); ctx.stroke();
        }
        ctx.restore();
      }

      // 6. 中央巨型百鬼之門（精細朱黑鳥居＋匾額「百鬼」＋注連繩＋5 枚紙垂）
      ctx.save();
      const pillarL = mx - 178, pillarR = mx + 144;
      // 雙柱＋暗紅漸層立體感＋石墩（龜腹）
      for (const px of [pillarL, pillarR]) {
        const plg = ctx.createLinearGradient(px, 0, px + 34, 0);
        plg.addColorStop(0, '#090310'); plg.addColorStop(0.45, '#3b0712'); plg.addColorStop(1, '#12041a');
        ctx.fillStyle = plg;
        ctx.fillRect(px, 272, 34, CONFIG.GROUND_Y - 270);
        ctx.strokeStyle = isWarm ? '#f97316' : '#9333ea'; ctx.lineWidth = 2;
        ctx.strokeRect(px, 272, 34, CONFIG.GROUND_Y - 270);
        // 底座石墩
        ctx.fillStyle = '#07030c';
        ctx.fillRect(px - 8, CONFIG.GROUND_Y - 26, 50, 28);
        ctx.strokeStyle = '#d4af37'; ctx.lineWidth = 1.6;
        ctx.strokeRect(px - 8, CONFIG.GROUND_Y - 26, 50, 28);
      }
      // 貫木（下橫樑）與楔子
      ctx.fillStyle = '#24050e';
      ctx.fillRect(mx - 232, 330, 464, 24);
      ctx.strokeStyle = isWarm ? '#f97316' : '#a855f7'; ctx.lineWidth = 2;
      ctx.strokeRect(mx - 232, 330, 464, 24);
      ctx.fillStyle = '#d4af37';
      ctx.fillRect(pillarL - 6, 334, 46, 6);
      ctx.fillRect(pillarR - 6, 334, 46, 6);
      // 島木與笠木（微翹雙層大頂樑）
      ctx.fillStyle = '#3b0712';
      ctx.beginPath();
      ctx.moveTo(mx - 282, 232);
      ctx.quadraticCurveTo(mx, 270, mx + 282, 232);
      ctx.lineTo(mx + 262, 286);
      ctx.quadraticCurveTo(mx, 314, mx - 262, 286);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = isWarm ? '#fb923c' : '#c084fc'; ctx.lineWidth = 2.8; ctx.stroke();
      // 笠木頂部漆黑金邊脊瓦
      ctx.fillStyle = '#07030c';
      ctx.beginPath();
      ctx.moveTo(mx - 294, 224);
      ctx.quadraticCurveTo(mx, 260, mx + 294, 224);
      ctx.lineTo(mx + 286, 244);
      ctx.quadraticCurveTo(mx, 276, mx - 286, 244);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#d4af37'; ctx.lineWidth = 2; ctx.stroke();
      // 額束（匾額「百鬼」）
      ctx.fillStyle = '#09030f';
      ctx.fillRect(mx - 28, 282, 56, 66);
      ctx.strokeStyle = '#d4af37'; ctx.lineWidth = 2.6;
      ctx.strokeRect(mx - 28, 282, 56, 66);
      ctx.font = '900 24px ' + HYAKKI_FONT;
      ctx.fillStyle = '#fef08a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('百', mx, 302);
      ctx.fillText('鬼', mx, 329);
      // 粗編注連繩與 5 枚飄動紙垂
      ctx.strokeStyle = '#d6b97b'; ctx.lineWidth = 9; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(mx - 150, 354);
      ctx.quadraticCurveTo(mx, 386, mx + 150, 354);
      ctx.stroke();
      ctx.strokeStyle = '#5c4318'; ctx.lineWidth = 2;
      for (let i = 1; i < 12; i++) {
        const u = i / 12;
        const rx = lerp(mx - 146, mx + 146, u);
        const ry = 354 + Math.sin(u * Math.PI) * 16;
        ctx.beginPath(); ctx.moveTo(rx - 4, ry - 4); ctx.lineTo(rx + 4, ry + 4); ctx.stroke();
      }
      ctx.fillStyle = '#f8fafc';
      for (const sx of [-112, -56, 0, 56, 112]) {
        const u = (sx + 150) / 300;
        const sy = 358 + Math.sin(u * Math.PI) * 16;
        const sw = Math.sin(this.t * 7 + sx * 0.08) * 9;
        ctx.beginPath();
        ctx.moveTo(mx + sx - 5, sy);
        ctx.lineTo(mx + sx + 5, sy);
        ctx.lineTo(mx + sx + 9 + sw * 0.45, sy + 20);
        ctx.lineTo(mx + sx + 1 + sw * 0.75, sy + 24);
        ctx.lineTo(mx + sx + 7 + sw, sy + 44);
        ctx.lineTo(mx + sx - 6 + sw * 0.85, sy + 42);
        ctx.lineTo(mx + sx - 10 + sw * 0.4, sy + 22);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#141318'; ctx.lineWidth = 1.2; ctx.stroke();
      }
      ctx.restore();

      // 7. 3D 透視地面陰陽結界陣
      ctx.save();
      ctx.translate(mx, CONFIG.GROUND_Y + 6);
      ctx.scale(1, 0.22);
      ctx.rotate(this.t * 0.55);
      ctx.strokeStyle = isWarm ? 'rgba(249,115,22,0.58)' : 'rgba(168,85,247,0.62)';
      ctx.lineWidth = 10;
      ctx.beginPath(); ctx.arc(0, 0, 520, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = isWarm ? 'rgba(253,224,71,0.52)' : 'rgba(233,213,255,0.55)';
      ctx.lineWidth = 6;
      ctx.setLineDash([42, 26]);
      ctx.beginPath(); ctx.arc(0, 0, 440, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * 180, Math.sin(a) * 180); ctx.lineTo(Math.cos(a) * 520, Math.sin(a) * 520); ctx.stroke();
      }
      ctx.restore();

      // 8. 遠景百鬼行進剪影（營造千軍萬馬縱深）
      ctx.save();
      ctx.fillStyle = 'rgba(12, 3, 24, 0.72)';
      for (const fg of this.farGhosts) {
        const bob = Math.sin(this.t * 4.5 + fg.phase) * 10;
        ctx.save();
        ctx.translate(fg.x, fg.y + bob);
        ctx.scale(c.facing * fg.sz, fg.sz);
        ctx.beginPath();
        ctx.arc(0, -18, 22, 0, Math.PI * 2);
        ctx.moveTo(-26, -4); ctx.lineTo(24, -4); ctx.lineTo(14, 48); ctx.lineTo(-42, 48);
        ctx.closePath();
        ctx.fill();
        if (fg.kind === 1) {
          ctx.beginPath();
          ctx.moveTo(-8, -36); ctx.lineTo(-18, -62); ctx.lineTo(2, -38);
          ctx.moveTo(8, -36); ctx.lineTo(14, -60); ctx.lineTo(18, -34);
          ctx.closePath(); ctx.fill();
        }
        ctx.fillStyle = isWarm ? 'rgba(253,224,71,0.55)' : 'rgba(240,171,252,0.55)';
        ctx.beginPath(); ctx.arc(8, -20, 2.4, 0, Math.PI * 2); ctx.arc(-1, -20, 2.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(12, 3, 24, 0.72)';
        ctx.restore();
      }
      ctx.restore();

      // 9. 懸掛式冥界提燈串（含細繩與竹骨紋）
      ctx.save();
      ctx.strokeStyle = 'rgba(216,180,254,0.32)'; ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < this.lanterns.length; i++) {
        const lt = this.lanterns[i];
        const ly = lt.y + Math.sin(this.t * 2.8 + lt.phase) * 9;
        if (i === 0) ctx.moveTo(lt.x, ly - 18); else ctx.lineTo(lt.x, ly - 18);
      }
      ctx.stroke();
      for (const lt of this.lanterns) {
        const ly = lt.y + Math.sin(this.t * 2.8 + lt.phase) * 9;
        const sw = Math.sin(this.t * 3.4 + lt.phase) * 0.14;
        ctx.save(); ctx.translate(lt.x, ly); ctx.rotate(sw); ctx.scale(lt.sz, lt.sz);
        ctx.fillStyle = lt.isWarmCol || isWarm ? 'rgba(249,115,22,0.28)' : 'rgba(168,85,247,0.32)';
        ctx.beginPath(); ctx.arc(0, 0, 28, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = lt.isWarmCol || isWarm ? '#b91c1c' : '#6b21a8';
        ctx.beginPath(); ctx.ellipse(0, 0, 12, 17, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#090512'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(-11, -5); ctx.lineTo(11, -5); ctx.moveTo(-11, 5); ctx.lineTo(11, 5); ctx.stroke();
        ctx.fillStyle = '#090512';
        ctx.fillRect(-7, -20, 14, 4); ctx.fillRect(-7, 16, 14, 4);
        ctx.fillStyle = '#fef08a';
        ctx.beginPath(); ctx.arc(0, 0, 4.2, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      ctx.restore();

      // 10. 遠層地面滾動水墨妖霧
      ctx.save();
      ctx.fillStyle = isWarm ? 'rgba(69, 10, 10, 0.42)' : 'rgba(46, 16, 101, 0.42)';
      for (const mp of this.mistPuffs) {
        ctx.beginPath(); ctx.ellipse(mp.x, mp.y, mp.rx, mp.ry, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();

      // 11. 飛散硃砂符咒（中遠層）
      for (let i = 0; i < this.ultTalismans.length; i += 2) {
        const tl = this.ultTalismans[i];
        ctx.save(); ctx.translate(tl.x, tl.y); ctx.rotate(tl.a); ctx.scale(tl.sz, tl.sz);
        drawHyakkiTalisman(ctx, tl.rune);
        ctx.restore();
      }

      // 12. Phase 3：巨大精細鬼王降臨於對手後方
      if (this.phase === 3 && this.target) {
        const fade = clamp((this.duration - this.t) / 0.32, 0, 1);
        const oy = lerp(CONFIG.H + 260, 315, this.oniRise);
        const jawOpen = this.finisherDone ? 1.0 : clamp((this.t - 2.46) / 0.22, 0, 1);
        drawOniKing(ctx, this.target.x, oy, this.t, fade * 0.96, jawOpen, pal, isWarm);
      }

      ctx.restore();
      return;
    }

    if (c.charId === 4) {
      // 光明：須彌淨土・梵天金殿（如來神掌輝煌領域）
      const th = getBuddhaTheme(pal);
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      if (this.phase === 3) {
        bg.addColorStop(0, th.skyP3);
        bg.addColorStop(0.45, th.skyMid);
        bg.addColorStop(0.85, th.skyLow);
        bg.addColorStop(1, '#1a0a02');
      } else {
        bg.addColorStop(0, th.skyTop);
        bg.addColorStop(0.38, th.skyMid);
        bg.addColorStop(0.76, th.skyLow);
        bg.addColorStop(1, th.skyBot);
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      const mx = W * 0.5, my = H * 0.33;
      // 1. 雙層 24 道佛光萬丈放射聖光束（反向緩轉，輝煌奪目）
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(this.t * 0.06);
      ctx.fillStyle = th.ray;
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const sp = i % 2 === 0 ? 0.072 : 0.030;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a - sp) * 1300, Math.sin(a - sp) * 1300);
        ctx.lineTo(Math.cos(a + sp) * 1300, Math.sin(a + sp) * 1300);
        ctx.closePath(); ctx.fill();
      }
      ctx.rotate(-this.t * 0.10);
      ctx.fillStyle = th.ray2;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + 0.12;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a - 0.05) * 1300, Math.sin(a - 0.05) * 1300);
        ctx.lineTo(Math.cos(a + 0.05) * 1300, Math.sin(a + 0.05) * 1300);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();

      // 2. 耀眼大日金輪與外圍大曼荼羅
      ctx.save();
      const hg = ctx.createRadialGradient(mx, my, 24, mx, my, 430);
      hg.addColorStop(0, th.sunCore);
      hg.addColorStop(0.26, th.halo);
      hg.addColorStop(0.62, th.halo2);
      hg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = hg;
      ctx.beginPath(); ctx.arc(mx, my, 430, 0, Math.PI * 2); ctx.fill();
      ctx.translate(mx, my);
      drawDharmaMandala(ctx, 295, this.t, th, true, 3.2);
      ctx.restore();

      // 3. 遠景雙層須彌仙山與四座古寺金頂寶塔
      ctx.fillStyle = th.mtnFar;
      ctx.beginPath();
      ctx.moveTo(0, H); ctx.lineTo(0, 448);
      ctx.quadraticCurveTo(160, 340, 330, 442);
      ctx.quadraticCurveTo(500, 375, 640, 418);
      ctx.quadraticCurveTo(800, 365, 960, 440);
      ctx.quadraticCurveTo(1120, 332, W, 446);
      ctx.lineTo(W, H); ctx.closePath(); ctx.fill();

      const drawPagoda = (px, py, sc, floors) => {
        ctx.save(); ctx.translate(px, py); ctx.scale(sc, sc);
        ctx.fillStyle = th.mtnNear;
        ctx.strokeStyle = th.gold; ctx.lineWidth = 1.4;
        for (let fl = 0; fl < floors; fl++) {
          const w = 48 - fl * 7.5;
          const y = -fl * 26;
          ctx.fillRect(-w * 0.56, y - 22, w * 1.12, 22);
          ctx.beginPath();
          ctx.moveTo(-w - 12, y - 16); ctx.quadraticCurveTo(0, y - 36, w + 12, y - 16);
          ctx.lineTo(w, y - 10); ctx.lineTo(-w, y - 10); ctx.closePath(); ctx.fill();
          ctx.beginPath();
          ctx.moveTo(-w - 12, y - 16); ctx.quadraticCurveTo(0, y - 36, w + 12, y - 16); ctx.stroke();
        }
        const topY = -floors * 26;
        ctx.fillStyle = th.gold;
        ctx.fillRect(-2.5, topY - 26, 5, 24);
        ctx.beginPath(); ctx.arc(0, topY - 28, 4.5, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      };
      drawPagoda(165, 422, 0.96, 5);
      drawPagoda(325, 456, 0.66, 4);
      drawPagoda(955, 456, 0.66, 4);
      drawPagoda(1115, 418, 0.98, 5);

      // 4. 上層金色翻湧祥雲海
      for (const cl of this.buddhaClouds) {
        if (!cl.top) continue;
        const cg = ctx.createLinearGradient(0, cl.y - cl.h, 0, cl.y + cl.h);
        cg.addColorStop(0, th.cloudHi); cg.addColorStop(0.55, th.cloudMid); cg.addColorStop(1, th.cloudLo);
        ctx.save();
        ctx.globalAlpha = alpha * 0.58;
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.ellipse(cl.x, cl.y, cl.w * 0.46, cl.h * 0.52, 0, 0, Math.PI * 2);
        ctx.ellipse(cl.x - cl.w * 0.25, cl.y + 8, cl.w * 0.28, cl.h * 0.40, 0, 0, Math.PI * 2);
        ctx.ellipse(cl.x + cl.w * 0.26, cl.y + 6, cl.w * 0.30, cl.h * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 5. Phase 2–4：萬丈大日如來金身法相＋千手觀音金光扇輪（貫穿全場核心氣派！）
      if (this.buddhaRise > 0.01) {
        const bFade = clamp((this.duration - this.t) / 0.36, 0, 1);
        const oy = lerp(CONFIG.H + 260, 415, this.buddhaRise);
        drawBuddhaColossus(ctx, mx, oy, this.t, alpha * bFade * (this.phase === 3 ? 0.92 : 0.84), this.buddhaFan, this.buddhaEyes, th);
      }

      // 6. 近景低層祥雲與近山
      ctx.fillStyle = th.mtnNear;
      ctx.beginPath();
      ctx.moveTo(0, H); ctx.lineTo(0, 520);
      ctx.quadraticCurveTo(220, 465, 440, 530);
      ctx.quadraticCurveTo(640, 495, 840, 530);
      ctx.quadraticCurveTo(1060, 460, W, 520);
      ctx.lineTo(W, H); ctx.closePath(); ctx.fill();

      for (const cl of this.buddhaClouds) {
        if (cl.top) continue;
        const cg = ctx.createLinearGradient(0, cl.y - cl.h, 0, cl.y + cl.h);
        cg.addColorStop(0, th.cloudHi); cg.addColorStop(0.55, th.cloudMid); cg.addColorStop(1, th.cloudLo);
        ctx.save();
        ctx.globalAlpha = alpha * 0.50;
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.ellipse(cl.x, cl.y, cl.w * 0.48, cl.h * 0.5, 0, 0, Math.PI * 2);
        ctx.ellipse(cl.x - cl.w * 0.26, cl.y + 10, cl.w * 0.30, cl.h * 0.38, 0, 0, Math.PI * 2);
        ctx.ellipse(cl.x + cl.w * 0.28, cl.y + 8, cl.w * 0.30, cl.h * 0.38, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 7. 兩側邊框雕花金柱（營造走入天界佛殿的宏偉景框）
      ctx.save();
      ctx.globalAlpha = alpha * 0.72;
      for (const px of [18, W - 56]) {
        const plg = ctx.createLinearGradient(px, 0, px + 38, 0);
        plg.addColorStop(0, th.goldDark); plg.addColorStop(0.45, th.goldDeep); plg.addColorStop(1, '#120601');
        ctx.fillStyle = plg; ctx.fillRect(px, 0, 38, H);
        ctx.strokeStyle = th.gold; ctx.lineWidth = 2.2; ctx.strokeRect(px, 0, 38, H);
        for (let ry = 90; ry < H; ry += 110) {
          ctx.fillStyle = th.gold; ctx.fillRect(px - 3, ry, 44, 6);
          ctx.fillStyle = th.goldMid; ctx.fillRect(px - 2, ry + 10, 42, 3);
        }
      }
      ctx.restore();

      // 8. 上升的舍利金色光點
      for (const mt of this.buddhaMotes) {
        ctx.fillStyle = th.goldBright;
        ctx.globalAlpha = alpha * (0.45 + Math.sin(this.t * 8 + mt.phase) * 0.38);
        ctx.beginPath(); ctx.arc(mt.x, mt.y, mt.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = alpha * 0.88;

      // 9. 3D 透視地面大曼荼羅＋對手腳下「九品金蓮臺」＋光明腳下小金蓮
      ctx.save();
      ctx.translate(this.phase >= 3 && this.target ? this.target.x : mx, CONFIG.GROUND_Y + 6);
      ctx.scale(1, 0.22);
      drawDharmaMandala(ctx, this.phase >= 3 ? 490 : 590, this.t * 0.68, th, false, 9);
      ctx.restore();

      if (this.target && this.lotusOpen > 0.01) {
        drawBloomingLotusThrone(ctx, this.target.x, CONFIG.GROUND_Y + 4, 148, this.lotusOpen, this.t, th, alpha * 0.94);
        // 3D 經文光環後半（包圍於對手身後）
        if (this.phase <= 3) {
          const rFade = alpha * easeOut(clamp(this.lotusOpen, 0, 1));
          drawSutraHaloRing(ctx, this.target.x, this.target.y - 110, 155, 36, -0.22, this.t, 1.4, th, rFade, false);
          drawSutraHaloRing(ctx, this.target.x, this.target.y - 125, 192, 42, 0.28, this.t, -1.1, th, rFade, false);
        }
      }
      if (this.lotusOpen > 0.01) {
        drawBloomingLotusThrone(ctx, c.x, CONFIG.GROUND_Y + 4, 82, this.lotusOpen, this.t * 1.1, th, alpha * 0.88);
      }

      // 10. 天花亂墜（中遠層金色蓮瓣）
      for (let i = 0; i < this.lotusPetals.length; i += 2) {
        const pt = this.lotusPetals[i];
        ctx.save(); ctx.translate(pt.x, pt.y); ctx.rotate(pt.a);
        ctx.fillStyle = pt.bright ? th.petalA : th.petalB;
        ctx.beginPath();
        ctx.moveTo(pt.sz, 0); ctx.quadraticCurveTo(0, -pt.sz * 0.48, -pt.sz * 0.85, 0);
        ctx.quadraticCurveTo(0, pt.sz * 0.48, pt.sz, 0); ctx.closePath(); ctx.fill();
        ctx.restore();
      }

      // 11. Phase 3–4：天空破雲天界法陣與貫穿天地的聖光巨幕
      if (this.phase >= 3 && this.target) {
        const tx = this.target.x;
        const pFade = clamp((this.duration - this.t) / 0.36, 0, 1) * this.buddhaPortal;
        ctx.save();
        ctx.globalAlpha = alpha * pFade * (this.phase === 4 ? 0.72 : 0.48);
        const cg = ctx.createLinearGradient(tx - 240, 0, tx + 240, 0);
        cg.addColorStop(0, 'rgba(0,0,0,0)');
        cg.addColorStop(0.22, th.goldMid);
        cg.addColorStop(0.5, '#ffffff');
        cg.addColorStop(0.78, th.goldMid);
        cg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = cg;
        ctx.fillRect(tx - 245, 0, 490, CONFIG.GROUND_Y + 24);
        ctx.restore();

        // 巨大 3D 透視天界曼荼羅門戶
        ctx.save();
        ctx.globalAlpha = alpha * pFade;
        ctx.translate(tx, 88);
        ctx.scale(1, 0.24);
        ctx.fillStyle = 'rgba(255,254,240,0.34)';
        ctx.beginPath(); ctx.arc(0, 0, 380, 0, Math.PI * 2); ctx.fill();
        drawDharmaMandala(ctx, 350, -this.t * 1.45, th, true, 10);
        ctx.restore();
      }

      ctx.restore();
      return;
    }

    if (c.charId === 0) {
      // 林陽：溢位領域・無限遞迴超空間（雙層 3D 透視網格＋伺服器巨塔＋德羅斯遞迴隧道＋Call Stack 石碑）
      const th = getOverflowTheme(pal);
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, th.skyTop);
      bg.addColorStop(0.45, th.skyMid);
      bg.addColorStop(0.78, th.skyLow);
      bg.addColorStop(1, th.skyBot);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      const vpX = W * 0.5, vpY = H * 0.46;
      const tunnelSpd = this.phase === 3 ? 2.6 : this.phase === 2 ? 1.8 : 0.95;
      for (let i = 0; i < 8; i++) {
        const u = ((i / 8) + this.t * tunnelSpd * 0.22) % 1;
        const sc = Math.pow(u, 1.75) * 1.45;
        const rw = W * sc, rh = H * sc;
        ctx.save();
        ctx.globalAlpha = alpha * (1 - Math.abs(u - 0.5) * 1.7) * 0.55;
        ctx.translate(vpX, vpY);
        ctx.rotate(Math.sin(this.t * 1.4 + i) * 0.04 + u * 0.14);
        ctx.strokeStyle = i % 2 === 0 ? th.primary : th.hot;
        ctx.lineWidth = 1.5 + u * 3.5;
        ctx.strokeRect(-rw * 0.5, -rh * 0.5, rw, rh);
        ctx.restore();
      }

      ctx.save();
      ctx.strokeStyle = this.phase >= 2 ? th.gridHot : th.grid;
      ctx.lineWidth = 1.6;
      for (let i = -9; i <= 9; i++) {
        const bx = vpX + i * 195;
        ctx.beginPath(); ctx.moveTo(vpX, vpY); ctx.lineTo(bx, H + 20); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(vpX, vpY); ctx.lineTo(bx, -20); ctx.stroke();
      }
      const gOff = (this.t * (this.phase === 3 ? 4.2 : 1.8)) % 1;
      for (let i = 1; i <= 8; i++) {
        const u = Math.pow((i - gOff) / 8, 2.0);
        const fy = lerp(vpY, H, u);
        const cy = lerp(vpY, 0, u);
        ctx.beginPath(); ctx.moveTo(0, fy); ctx.lineTo(W, fy); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, cy); ctx.lineTo(W, cy); ctx.stroke();
      }
      ctx.restore();

      for (const side of [-1, 1]) {
        for (let k = 0; k < 3; k++) {
          const tw = 64 - k * 12;
          const thh = 460 - k * 70;
          const tx = side === -1 ? (24 + k * 78) : (W - 24 - k * 78 - tw);
          const ty = H - thh;
          ctx.fillStyle = th.tower;
          ctx.fillRect(tx, ty, tw, thh);
          ctx.strokeStyle = th.towerEdge; ctx.lineWidth = 1.6;
          ctx.strokeRect(tx, ty, tw, thh);
          for (let ly = ty + 20; ly < H - 40; ly += 22) {
            const on = Math.sin(this.t * 14 + ly * 0.13 + k * 3 + side) > -0.2;
            if (!on) continue;
            ctx.fillStyle = (Math.floor(ly / 22) + k) % 3 === 0 ? th.ledB : th.ledA;
            ctx.fillRect(tx + 8, ly, tw - 16, 4);
          }
        }
      }

      ctx.save();
      const hg = ctx.createRadialGradient(vpX, vpY, 20, vpX, vpY, 340);
      hg.addColorStop(0, th.halo); hg.addColorStop(0.55, th.halo2); hg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(vpX, vpY, 340, 0, Math.PI * 2); ctx.fill();
      ctx.translate(vpX, vpY);
      drawRecursivePortal(ctx, 218, this.t * (this.phase >= 2 ? 1.8 : 1.0), th, alpha * 0.85, true);
      ctx.restore();

      ctx.font = '900 15px monospace';
      for (const col of this.rainCols) {
        ctx.fillStyle = col.bright ? th.hot : th.primary;
        ctx.globalAlpha = alpha * (col.bright ? 0.62 : 0.30);
        ctx.fillText(col.text, col.x, col.y);
      }
      ctx.globalAlpha = alpha * 0.88;

      for (const em of this.dataEmbers) {
        ctx.fillStyle = Math.sin(this.t * 12 + em.phase) > 0 ? '#ffffff' : th.hot;
        ctx.globalAlpha = alpha * 0.78;
        if (em.ch) {
          ctx.font = 'bold 13px monospace';
          ctx.fillText(em.ch, em.x, em.y);
        } else {
          ctx.fillRect(em.x, em.y, em.sz, em.sz);
        }
      }
      ctx.globalAlpha = alpha * 0.88;

      const isCrit = this.phase >= 2;
      const visible = this.phase === 1
        ? Math.min(8, Math.floor(this.t * 10) + 2)
        : this.phase === 2
          ? Math.min(11, 8 + Math.floor((this.t - 0.86) * 8))
          : 12;
      const stackX = c.facing > 0 ? 74 : W - 364;
      for (let i = 0; i < visible; i++) {
        const sf = this.stackFrames[i];
        const by = 520 - i * 31;
        drawStackFrameCard(ctx, stackX + i * 3, by, 286, 26, sf, i === visible - 1, isCrit && i >= 9, this.t, th, alpha * 0.92);
      }

      ctx.save();
      ctx.translate(c.x, CONFIG.GROUND_Y + 6);
      ctx.scale(1, 0.24);
      drawRecursivePortal(ctx, this.phase >= 2 ? 260 : 185, this.t * 1.6, th, alpha * 0.9, false);
      ctx.restore();

      if (this.phase >= 2) {
        const ribA = easeOut(clamp((this.t - 0.86) / 0.22, 0, 1)) * alpha * 0.86;
        drawHazardRibbon(ctx, 0, 12, W, 30, this.t * 180, 'WARNING // RECURSION DEPTH EXCEEDED // STACK OVERFLOW', th, ribA);
        drawHazardRibbon(ctx, 0, H - 42, W, 30, -this.t * 180, 'FATAL 0xC00000FD // MEMORY LIMIT CRITICAL // O(2^n)', th, ribA);
      }

      ctx.restore();
      return;
    }

    // 陸鋒：核心領域・強制抹除（深淵 Ring-0 六角記憶體晶格＋PCB 電路脈衝＋核心陀螺儀＋Root 終端）
    const th = getKernelTheme(pal);
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    if (this.phase === 3) {
      bg.addColorStop(0, '#000206'); bg.addColorStop(0.5, th.dark); bg.addColorStop(1, '#000103');
    } else {
      bg.addColorStop(0, th.skyTop); bg.addColorStop(0.5, th.skyMid); bg.addColorStop(1, th.skyBot);
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const mx = W * 0.5, my = H * 0.44;
    ctx.save();
    ctx.strokeStyle = th.hex;
    ctx.lineWidth = 1.2;
    const hr = 48, dx = hr * 1.5, dy = hr * Math.sqrt(3);
    for (let gx = -hr; gx < W + hr; gx += dx) {
      const colIdx = Math.round(gx / dx);
      for (let gy = -hr; gy < H + hr; gy += dy) {
        const cy = gy + (colIdx % 2 === 0 ? 0 : dy * 0.5);
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          const px = gx + Math.cos(a) * hr * 0.88, py = cy + Math.sin(a) * hr * 0.88;
          if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
    }
    ctx.restore();

    ctx.save();
    ctx.translate(mx, my);
    for (const tr of this.pcbTraces) {
      const x1 = Math.cos(tr.ang) * tr.midR, y1 = Math.sin(tr.ang) * tr.midR;
      const x2 = x1 + Math.cos(tr.turn) * (tr.endR - tr.midR);
      const y2 = y1 + Math.sin(tr.turn) * (tr.endR - tr.midR);
      ctx.strokeStyle = th.trace; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.fillStyle = th.primary;
      ctx.beginPath(); ctx.arc(x1, y1, 3.2, 0, Math.PI * 2); ctx.fill();
      const pu = (tr.phase + this.t * tr.spd) % 1;
      const px = pu < 0.45 ? lerp(0, x1, pu / 0.45) : lerp(x1, x2, (pu - 0.45) / 0.55);
      const py = pu < 0.45 ? lerp(0, y1, pu / 0.45) : lerp(y1, y2, (pu - 0.45) / 0.55);
      ctx.fillStyle = th.pulse;
      ctx.beginPath(); ctx.arc(px, py, 3.8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    ctx.save();
    ctx.translate(mx, my);
    const kg = ctx.createRadialGradient(0, 0, 12, 0, 0, 310);
    kg.addColorStop(0, this.phase === 3 ? 'rgba(255,255,255,0.22)' : 'rgba(56,189,248,0.34)');
    kg.addColorStop(0.55, 'rgba(2,132,199,0.10)');
    kg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = kg; ctx.beginPath(); ctx.arc(0, 0, 310, 0, Math.PI * 2); ctx.fill();
    const gSpd = this.phase === 3 ? 0.12 : 1.0;
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.rotate(this.t * (0.45 + i * 0.25) * (i % 2 === 0 ? 1 : -1) * gSpd + i * 0.7);
      ctx.scale(1, 0.34 + i * 0.14);
      ctx.strokeStyle = i === 0 ? '#ffffff' : i % 2 === 0 ? th.hot : th.primary;
      ctx.lineWidth = i === 0 ? 3.2 : 2.2;
      if (i % 2 === 1) ctx.setLineDash([20, 12]);
      ctx.beginPath(); ctx.arc(0, 0, 210 + i * 32, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
    ctx.restore();

    ctx.font = 'bold 14px monospace';
    for (const col of this.rainCols) {
      ctx.fillStyle = col.bright ? th.hot : th.primary;
      ctx.globalAlpha = alpha * (this.phase === 3 ? 0.16 : col.bright ? 0.48 : 0.22);
      ctx.fillText(col.text, col.x, col.y);
    }
    ctx.globalAlpha = alpha * 0.88;

    ctx.save();
    ctx.translate(this.target ? this.target.x : mx, CONFIG.GROUND_Y + 6);
    ctx.scale(1, 0.22);
    ctx.rotate(-this.t * (this.phase === 3 ? 0.08 : 0.75));
    ctx.strokeStyle = th.primary; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.arc(0, 0, 440, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = th.hot; ctx.lineWidth = 6;
    ctx.setLineDash([36, 22]);
    ctx.beginPath(); ctx.arc(0, 0, 360, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    const termX = this.target && this.target.x < W * 0.5 ? W - 386 : 46;
    const prog = this.phase === 1 ? 0.04 : this.phase === 2 ? lerp(0.08, 0.99, this.hitsDone / 12) : this.phase === 3 ? 0.99 : 1.0;
    const tLines = ['$ sudo -i  # escalate ring-0'];
    if (this.t > 0.35) tLines.push('$ kill -9 $(pidof target)');
    if (this.t > 0.75) tLines.push('$ rm -rf --no-preserve-root /');
    if (this.phase >= 2) tLines.push(`unlinking segments... [${this.hitsDone}/12]`);
    if (this.phase === 3) tLines.push('!AWAITING EXECUTE [ENTER]_');
    if (this.phase === 4) tLines.push('!KERNEL PANIC: SIGSEGV (139)');
    drawKernelTerminal(ctx, termX, 118, 340, 178, tLines, prog, th, alpha * 0.94, this.phase === 4);

    ctx.restore();
  }

  /* 世界前景層（林陽巨型遞迴光束） */
  drawWorldFront(ctx) {
    if (!this.active || !this.caster) return;
    const c = this.caster;
    if (c.charId === 2) {
      const pal = c.pal;
      const th = getSwordTheme(pal);
      const fade = clamp((this.duration - this.t) / 0.30, 0, 1);

      // 1. 已插入地面的殘留飛劍（劍塚陣列，落地或天劍命中時劇烈震顫）
      for (const ss of this.stuckSwords) {
        const shake = ss.vib > 0 ? Math.sin(this.t * 64 + ss.x) * ss.vib * 0.08 : 0;
        const ox = ss.x - Math.cos(ss.ang + shake) * (ss.len * 0.62);
        const oy = ss.y - Math.sin(ss.ang + shake) * (ss.len * 0.62);
        ctx.save();
        ctx.globalAlpha = fade * (0.72 + ss.vib * 0.28);
        ctx.strokeStyle = th.gold;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(ss.x, CONFIG.GROUND_Y + 4, 16 + ss.vib * 8, 5, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath();
        ctx.rect(ss.x - 120, CONFIG.GROUND_Y - 260, 240, 266);
        ctx.clip();
        drawRefinedSpiritSword(ctx, ox, oy, ss.ang + shake, ss.len, ss.halfW, ss.kind, pal, th, 1, this.t);
        ctx.restore();
      }

      // 2. 三層 48 把靈劍（內中層 -> 外層近景，附漸細流光拖尾）
      const drawSwordLayer = layer => {
        for (const sw of this.swords) {
          if (sw.layer !== layer || this.t < sw.appearAt || sw.hit) continue;
          const aIn = clamp((this.t - sw.appearAt) / 0.14, 0, 1);
          const hum = sw.launched ? 0 : Math.sin(this.t * 46 + sw.phase) * 0.032;
          const bob = sw.launched ? 0 : Math.sin(this.t * 6.5 + sw.phase) * 3.5;
          if (!sw.launched && this.t - sw.appearAt < 0.28) {
            const rp = (this.t - sw.appearAt) / 0.28;
            ctx.save();
            ctx.globalAlpha = (1 - rp) * 0.85 * fade;
            ctx.strokeStyle = th.gold;
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(sw.sx, sw.sy, 8 + rp * 26, 0, Math.PI * 2); ctx.stroke();
            ctx.restore();
          }
          if (sw.launched) {
            const tLen = sw.layer === 1 ? 210 : 165;
            const bx = sw.x - Math.cos(sw.ang) * tLen;
            const by = sw.y - Math.sin(sw.ang) * tLen;
            const nx = -Math.sin(sw.ang), ny = Math.cos(sw.ang);
            ctx.save();
            ctx.globalAlpha = 0.68 * fade;
            ctx.fillStyle = pal.mid;
            ctx.beginPath();
            ctx.moveTo(sw.x + nx * sw.halfW * 0.9, sw.y + ny * sw.halfW * 0.9);
            ctx.lineTo(bx, by);
            ctx.lineTo(sw.x - nx * sw.halfW * 0.9, sw.y - ny * sw.halfW * 0.9);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2.0;
            ctx.beginPath(); ctx.moveTo(sw.x, sw.y); ctx.lineTo(bx, by); ctx.stroke();
            ctx.restore();
          }
          ctx.save();
          ctx.globalAlpha = fade;
          drawRefinedSpiritSword(ctx, sw.x, sw.y + bob, sw.ang + hum, sw.len, sw.halfW, sw.kind, pal, th, aIn, this.t);
          ctx.restore();
        }
      };
      drawSwordLayer(0);

      // 3. 近景飛散翠金劍氣光片
      ctx.save();
      ctx.globalAlpha = fade * 0.92;
      for (let i = 1; i < this.ultLeaves.length; i += 2) {
        const lf = this.ultLeaves[i];
        ctx.save();
        ctx.translate(lf.x, lf.y);
        ctx.rotate(lf.a);
        ctx.fillStyle = lf.gold ? '#ffffff' : th.gold;
        ctx.beginPath();
        ctx.moveTo(lf.sz * 1.45, 0);
        ctx.lineTo(0, -lf.sz * 0.3);
        ctx.lineTo(-lf.sz * 1.1, 0);
        ctx.lineTo(0, lf.sz * 0.3);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();

      drawSwordLayer(1);

      // 4. 命中迸發的發光毛筆劍訣
      for (const hr of this.hitRunes) {
        const ha = clamp(hr.life / hr.maxLife, 0, 1);
        const sc = 0.72 + (1 - ha) * 0.56;
        ctx.save();
        ctx.globalAlpha = ha;
        ctx.translate(hr.x, hr.y);
        ctx.rotate(hr.rot);
        ctx.scale(sc, sc);
        ctx.font = `900 ${hr.sz}px ` + SWORD_FONT;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 6; ctx.strokeStyle = '#040a08';
        ctx.strokeText(hr.char, 0, 0);
        ctx.fillStyle = ha > 0.6 ? '#ffffff' : th.gold;
        ctx.fillText(hr.char, 0, 0);
        ctx.restore();
      }

      // 5. Phase 3：巨型天劍自天劍法陣貫下＋「劍」字書法圓印爆發
      if (this.phase === 3 && this.target) {
        const tx = this.target.x;
        ctx.save();
        ctx.beginPath();
        ctx.rect(tx - 320, 96, 640, CONFIG.H);
        ctx.clip();
        drawCelestialGiantSword(ctx, tx, this.giantY, this.t, fade, pal, th, this.finisherDone);
        ctx.restore();

        // 天劍法陣前緣亮弧（遮蓋劍身穿出接縫，增強空間貫穿感）
        ctx.save();
        ctx.globalAlpha = fade * this.swordPortal * 0.9;
        ctx.strokeStyle = th.gold;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(tx, 96, 245 * this.swordPortal, 245 * 0.26 * this.swordPortal, 0, 0.08, Math.PI - 0.08);
        ctx.stroke();
        ctx.restore();

        if (this.finisherDone && this.swordSealBurst < 1) {
          const sb = this.swordSealBurst;
          const sa = (1 - sb) * 0.96;
          const sr = lerp(52, 300, easeOut(sb));
          ctx.save();
          ctx.globalAlpha = sa;
          ctx.translate(tx, CONFIG.GROUND_Y - 120);
          ctx.rotate(0.08 - sb * 0.12);
          ctx.strokeStyle = th.sealStroke;
          ctx.lineWidth = lerp(18, 4, sb);
          ctx.beginPath(); ctx.arc(0, 0, sr, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = lerp(6, 1.5, sb);
          ctx.beginPath(); ctx.arc(0, 0, sr * 0.84, 0, Math.PI * 2); ctx.stroke();
          ctx.font = `900 ${Math.round(sr * 1.05)}px ` + SWORD_FONT;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.lineWidth = 10; ctx.strokeStyle = '#040a08';
          ctx.strokeText('劍', 0, 8);
          ctx.fillStyle = th.seal;
          ctx.fillText('劍', 0, 8);
          ctx.restore();
        }
      }
      return;
    }
    if (c.charId === 3) {
      const pal = c.pal;
      const f = c.facing;
      const isWarm = pal.name === 'red';
      const fade = clamp((this.duration - this.t) / 0.30, 0, 1);
      const hordeAlpha = fade * (this.phase === 3 ? 0.36 : 0.96);

      // 1. 中層百鬼群（6 種精細妖怪）
      ctx.save();
      ctx.globalAlpha = hordeAlpha;
      for (const g of this.ghosts) {
        if (g.layer !== 0 || this.t < g.delay) continue;
        drawHyakkiYokai(ctx, g, this.t, f, pal, isWarm);
      }
      ctx.restore();

      // 2. 漫天飛舞的彼岸花瓣與火星
      ctx.save();
      ctx.globalAlpha = fade * 0.9;
      for (const pt of this.petals) {
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.a);
        ctx.fillStyle = pt.bright ? '#fde047' : (isWarm ? '#fb923c' : '#ef4444');
        ctx.beginPath();
        ctx.moveTo(pt.sz, 0);
        ctx.quadraticCurveTo(0, -pt.sz * 0.42, -pt.sz * 0.9, 0);
        ctx.quadraticCurveTo(0, pt.sz * 0.42, pt.sz, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();

      // 3. 近景高速大體型百鬼（視差衝擊感）
      ctx.save();
      ctx.globalAlpha = fade * (this.phase === 3 ? 0.25 : 0.98);
      for (const g of this.ghosts) {
        if (g.layer !== 1 || this.t < g.delay) continue;
        drawHyakkiYokai(ctx, g, this.t, f, pal, isWarm);
      }
      ctx.restore();

      // 4. 近景飛散符咒
      ctx.save();
      ctx.globalAlpha = fade;
      for (let i = 1; i < this.ultTalismans.length; i += 2) {
        const tl = this.ultTalismans[i];
        ctx.save(); ctx.translate(tl.x, tl.y); ctx.rotate(tl.a); ctx.scale(tl.sz * 1.12, tl.sz * 1.12);
        drawHyakkiTalisman(ctx, tl.rune);
        ctx.restore();
      }
      ctx.restore();

      // 5. 命中迸發的發光毛筆咒文（封／滅／怨／魂）
      for (const hr of this.hitRunes) {
        const ha = clamp(hr.life / hr.maxLife, 0, 1);
        const sc = 0.75 + (1 - ha) * 0.55;
        ctx.save();
        ctx.globalAlpha = ha;
        ctx.translate(hr.x, hr.y);
        ctx.rotate(hr.rot);
        ctx.scale(sc, sc);
        ctx.font = `900 ${hr.sz}px ` + HYAKKI_FONT;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 6; ctx.strokeStyle = '#090310';
        ctx.strokeText(hr.char, 0, 0);
        ctx.fillStyle = ha > 0.65 ? '#fef08a' : (isWarm ? '#fb923c' : '#e9d5ff');
        ctx.fillText(hr.char, 0, 0);
        ctx.restore();
      }

      // 6. Phase 3：鬼王雙巨爪合掌碾壓＋巨大「滅」字封印印章爆發
      if (this.phase === 3 && this.target) {
        const tx = this.target.x;
        const ty = this.target.y - 122;
        const u = easeIn(this.oniClap);
        const spread = lerp(340, 26, u);
        drawOniClaw(ctx, tx - spread, ty, -1, this.t, fade, pal, isWarm);
        drawOniClaw(ctx, tx + spread, ty, 1, this.t, fade, pal, isWarm);

        if (this.finisherDone && this.sealBurst < 1) {
          const sb = this.sealBurst;
          const sa = (1 - sb) * 0.95;
          const sr = lerp(55, 290, easeOut(sb));
          ctx.save();
          ctx.globalAlpha = sa;
          ctx.translate(tx, ty);
          ctx.rotate(-0.12 + sb * 0.14);
          // 巨大發光朱紅封印印框
          ctx.strokeStyle = isWarm ? '#fde047' : '#ef4444';
          ctx.lineWidth = lerp(18, 4, sb);
          ctx.beginPath(); ctx.arc(0, 0, sr, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = lerp(6, 1.5, sb);
          ctx.beginPath(); ctx.arc(0, 0, sr * 0.84, 0, Math.PI * 2); ctx.stroke();
          ctx.font = `900 ${Math.round(sr * 1.05)}px ` + HYAKKI_FONT;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.lineWidth = 10; ctx.strokeStyle = '#090310';
          ctx.strokeText('滅', 0, 8);
          ctx.fillStyle = isWarm ? '#fef08a' : '#fecaca';
          ctx.fillText('滅', 0, 8);
          ctx.restore();
        }
      }

      // 7. 底部微暗前景水墨煙氣邊緣
      ctx.save();
      ctx.globalAlpha = fade * 0.32;
      ctx.fillStyle = '#05010a';
      ctx.fillRect(0, CONFIG.GROUND_Y + 34, CONFIG.W, CONFIG.H - CONFIG.GROUND_Y);
      ctx.restore();
      return;
    }
    if (c.charId === 4) {
      const pal = c.pal;
      const th = getBuddhaTheme(pal);
      const fade = clamp((this.duration - this.t) / 0.36, 0, 1);

      // 1. 3D 經文光環前半（橫跨對手身前）
      if (this.target && this.phase >= 2 && this.phase <= 3) {
        const rFade = fade * easeOut(clamp(this.lotusOpen, 0, 1));
        drawSutraHaloRing(ctx, this.target.x, this.target.y - 110, 155, 36, -0.22, this.t, 1.4, th, rFade, true);
        drawSutraHaloRing(ctx, this.target.x, this.target.y - 125, 192, 42, 0.28, this.t, -1.1, th, rFade, true);
      }

      // 2. 天降金色聖光柱（Phase 2 十方接引聖光與 Phase 4 通天光柱）
      for (const pl of this.pillars) {
        drawJudgmentPillar(ctx, pl, this.t, th, fade);
      }

      // 3. 空中蓋下的旋轉發光真言圓印（唵／嘛／呢／叭／咪／吽）
      for (const ms of this.mantraSeals) {
        const p = 1 - ms.life / ms.maxLife;
        const a = p < 0.16 ? easeOut(p / 0.16) : clamp(1 - (p - 0.16) / 0.84, 0, 1);
        const sc = p < 0.16 ? lerp(1.65, 1.0, p / 0.16) : 1.0 + p * 0.25;
        ctx.save();
        ctx.globalAlpha = fade * a;
        ctx.translate(ms.x, ms.y);
        ctx.rotate(ms.rot + this.t * ms.vr);
        ctx.scale(sc, sc);
        ctx.strokeStyle = th.gold; ctx.lineWidth = 4.5;
        ctx.beginPath(); ctx.arc(0, 0, ms.r, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.8;
        ctx.setLineDash([8, 6]);
        ctx.beginPath(); ctx.arc(0, 0, ms.r * 0.82, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = `900 ${Math.round(ms.r * 1.1)}px ` + BUDDHA_FONT;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 7; ctx.strokeStyle = th.goldDark;
        ctx.strokeText(ms.char, 0, 4);
        ctx.fillStyle = p < 0.35 ? '#ffffff' : th.goldBright;
        ctx.fillText(ms.char, 0, 4);
        ctx.restore();
      }

      // 4. Phase 3–4：懸浮與炸飛的碎石
      if (this.phase >= 3) {
        ctx.save();
        ctx.globalAlpha = fade * 0.9;
        for (const rk of this.floatRocks) {
          ctx.save(); ctx.translate(rk.x, rk.y); ctx.rotate(rk.rot);
          ctx.fillStyle = '#3f3b35';
          ctx.fillRect(-rk.sz * 0.5, -rk.sz * 0.4, rk.sz, rk.sz * 0.8);
          ctx.strokeStyle = th.gold; ctx.lineWidth = 1.4;
          ctx.strokeRect(-rk.sz * 0.5, -rk.sz * 0.4, rk.sz, rk.sz * 0.8);
          ctx.restore();
        }
        ctx.restore();
      }

      // 5. Phase 3–4：地面預警陰影 -> 巨型掌印深坑 -> 超巨型如來神掌 -> 翻滾金色雲浪 -> 「佛」字聖印
      if (this.phase >= 3 && this.target) {
        const tx = this.target.x;
        if (!this.finisherDone) {
          // 隨巨掌降臨逐漸擴大的 3D 地面威壓掌影
          const u = clamp((this.t - 2.25) / 0.69, 0, 1);
          ctx.save();
          ctx.globalAlpha = fade * (0.28 + u * 0.52);
          ctx.translate(tx, CONFIG.GROUND_Y + 8);
          ctx.scale(lerp(0.65, 1.52, u), lerp(0.16, 0.32, u));
          drawBuddhaPalmPrint(ctx, 210, { mid: '#1c0a01', deep: '#090301', dark: '#000000' }, th.goldMid, true);
          ctx.restore();
        } else {
          // 貫地後：超大 3D 發光巨型掌印深坑＋熔金裂縫
          ctx.save();
          ctx.globalAlpha = fade * 0.96;
          ctx.translate(tx, CONFIG.GROUND_Y + 10);
          ctx.scale(1.56, 0.34);
          drawBuddhaPalmPrint(ctx, 230, { mid: '#2c0f02', deep: '#0d0401', dark: '#000000' }, th.gold, true);
          ctx.restore();
        }

        // 超巨型如來神掌（貫地 0.45s 後漸漸羽化消散為金光）
        const palmFade = this.finisherDone
          ? fade * clamp(1 - (this.buddhaSlamAge - 0.42) / 0.65, 0, 1)
          : fade;
        if (palmFade > 0.01) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(tx - 480, 88, 960, CONFIG.H);
          ctx.clip();
          drawColossalBuddhaPalm(ctx, tx, this.giantPalmY, this.t, palmFade, pal, th, this.finisherDone, this.buddhaSlamAge);
          ctx.restore();
        }

        // 天空天界曼荼羅前緣亮弧（遮蓋巨掌穿出接縫，增強 3D 破雲空間感）
        ctx.save();
        ctx.globalAlpha = fade * this.buddhaPortal * 0.95;
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.ellipse(tx, 88, 350 * this.buddhaPortal, 350 * 0.24 * this.buddhaPortal, 0, 0.06, Math.PI - 0.06);
        ctx.stroke();
        ctx.restore();

        // 貫地後向左右翻滾的輝煌金色雲浪與巨大「佛」字書法圓印
        if (this.finisherDone) {
          drawShockwaveCloud(ctx, tx, this.buddhaSlamAge, th, fade);
          if (this.buddhaSealBurst < 1) {
            const sb = this.buddhaSealBurst;
            const sa = (1 - sb) * 0.98;
            const sr = lerp(68, 380, easeOut(sb));
            ctx.save();
            ctx.globalAlpha = sa;
            ctx.translate(tx, CONFIG.GROUND_Y - 135);
            ctx.rotate(-0.08 + sb * 0.14);
            ctx.strokeStyle = th.sealStroke; ctx.lineWidth = lerp(24, 4, sb);
            ctx.beginPath(); ctx.arc(0, 0, sr, 0, Math.PI * 2); ctx.stroke();
            ctx.strokeStyle = '#ffffff'; ctx.lineWidth = lerp(8, 1.8, sb);
            ctx.beginPath(); ctx.arc(0, 0, sr * 0.84, 0, Math.PI * 2); ctx.stroke();
            ctx.font = `900 ${Math.round(sr * 1.05)}px ` + BUDDHA_FONT;
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.lineWidth = 12; ctx.strokeStyle = th.goldDark;
            ctx.strokeText('佛', 0, 10);
            ctx.fillStyle = th.seal;
            ctx.fillText('佛', 0, 10);
            ctx.restore();
          }
        }
      }

      // 6. 近景飛舞金色蓮瓣
      ctx.save();
      ctx.globalAlpha = fade * 0.95;
      for (let i = 1; i < this.lotusPetals.length; i += 2) {
        const pt = this.lotusPetals[i];
        ctx.save(); ctx.translate(pt.x, pt.y); ctx.rotate(pt.a);
        ctx.fillStyle = pt.bright ? '#ffffff' : th.petalB;
        ctx.beginPath();
        ctx.moveTo(pt.sz * 1.25, 0); ctx.quadraticCurveTo(0, -pt.sz * 0.54, -pt.sz * 1.0, 0);
        ctx.quadraticCurveTo(0, pt.sz * 0.54, pt.sz * 1.25, 0); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      ctx.restore();
      return;
    }
    if (c.charId === 0) {
      const pal = c.pal;
      const th = getOverflowTheme(pal);
      const fade = clamp((this.duration - this.t) / 0.34, 0, 1);
      const sx = c.x + c.facing * 74;
      const sy = c.y - 122;
      const tx = this.target ? this.target.x : sx + c.facing * 600;

      if (this.phase === 2) {
        const u = easeOut(clamp((this.t - 0.86) / 0.38, 0, 1));
        for (let i = 0; i < 4; i++) {
          const rx = sx + c.facing * (42 + i * 68 * u);
          const rr = (120 - i * 16) * lerp(1.9, 1.0, u);
          ctx.save();
          ctx.globalAlpha = fade * u * (0.92 - i * 0.14);
          ctx.translate(rx, sy);
          ctx.scale(0.30, 1);
          ctx.rotate(this.t * (i % 2 === 0 ? 4.5 : -4.5));
          ctx.strokeStyle = i % 2 === 0 ? th.hot : th.primary;
          ctx.lineWidth = 9;
          ctx.beginPath(); ctx.arc(0, 0, rr, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.5;
          ctx.setLineDash([22, 14]);
          ctx.beginPath(); ctx.arc(0, 0, rr * 0.78, 0, Math.PI * 2); ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }
        const cr = lerp(18, 86, u) * (1 + Math.sin(this.t * 48) * 0.08);
        const cg = ctx.createRadialGradient(sx, sy, 6, sx, sy, cr * 1.45);
        cg.addColorStop(0, '#ffffff'); cg.addColorStop(0.5, th.hot); cg.addColorStop(0.85, th.primary); cg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(sx, sy, cr * 1.45, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(sx, sy, cr * 0.55, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      if (this.phase === 3) {
        drawOverflowBeam(ctx, sx, sy, tx, c.facing, this.t, this.t - 1.30, pal, th, fade);
      }

      for (const ew of this.errorWins) {
        drawOverflowErrorWin(ctx, ew, this.t, th, fade);
      }

      for (const hr of this.hitRunes) {
        const ha = clamp(hr.life / hr.maxLife, 0, 1);
        ctx.save();
        ctx.globalAlpha = ha;
        ctx.translate(hr.x, hr.y);
        ctx.rotate(hr.rot);
        ctx.font = `italic 900 ${hr.sz}px monospace`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 6; ctx.strokeStyle = th.dark;
        ctx.strokeText(hr.char, 0, 0);
        ctx.fillStyle = ha > 0.6 ? '#ffffff' : th.hot;
        ctx.fillText(hr.char, 0, 0);
        ctx.restore();
      }

      if (this.phase === 4 && this.target && this.overflowSeal < 1) {
        const sb = this.overflowSeal;
        const sa = (1 - sb) * 0.96;
        const sr = lerp(64, 340, easeOut(sb));
        ctx.save();
        ctx.globalAlpha = sa;
        ctx.translate(this.target.x, this.target.y - 115);
        ctx.rotate(sb * 0.45);
        ctx.strokeStyle = th.primary; ctx.lineWidth = lerp(22, 4, sb);
        ctx.beginPath(); ctx.arc(0, 0, sr, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = lerp(8, 1.5, sb);
        ctx.beginPath(); ctx.arc(0, 0, sr * 0.82, 0, Math.PI * 2); ctx.stroke();
        ctx.font = `900 ${Math.round(sr * 1.15)}px monospace`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 10; ctx.strokeStyle = th.dark;
        ctx.strokeText('∞', 0, 8);
        ctx.fillStyle = th.hot;
        ctx.fillText('∞', 0, 8);
        ctx.restore();
      }
      return;
    }

    if (c.charId === 1) {
      const pal = c.pal;
      const th = getKernelTheme(pal);
      const fade = clamp((this.duration - this.t) / 0.34, 0, 1);

      for (const dtSeg of this.dashTrail) {
        const a = clamp(dtSeg.life / dtSeg.maxLife, 0, 1);
        ctx.save();
        ctx.globalAlpha = fade * a * 0.78;
        ctx.strokeStyle = th.primary; ctx.lineWidth = 6 * a;
        ctx.beginPath(); ctx.moveTo(dtSeg.x0, dtSeg.y0); ctx.lineTo(dtSeg.x1, dtSeg.y1); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.2 * a;
        ctx.beginPath(); ctx.moveTo(dtSeg.x0, dtSeg.y0); ctx.lineTo(dtSeg.x1, dtSeg.y1); ctx.stroke();
        ctx.restore();
      }

      for (const sc of this.spatialCuts) {
        drawSpatialCut(ctx, sc, this.t, th, fade, this.phase === 4 ? this.kernelBurst : 0);
      }

      if (this.target && this.phase <= 3) {
        const rFade = this.phase === 3 ? clamp(1 - (this.t - 2.46) / 0.25, 0, 1) : 1;
        if (rFade > 0.01) {
          drawKernelReticle(
            ctx, this.target.x, this.target.y - 115, 118,
            this.reticleLock, this.t, th, fade * rFade,
            this.phase === 3 ? 'EXEC: rm -rf /' : 'ADDR: 0x00000000'
          );
        }
      }

      if (this.phase === 3 && this.target) {
        const u = clamp((this.t - 2.20) / 0.26, 0, 1);
        const lineW = this.cleaveDone ? lerp(28, 3, clamp((this.t - 2.46) / 0.36, 0, 1)) : lerp(1.5, 4.5, u);
        ctx.save();
        ctx.translate(this.target.x, this.target.y - 115);
        ctx.rotate(-0.18);
        ctx.strokeStyle = th.chromaA; ctx.lineWidth = lineW * 2.2;
        ctx.beginPath(); ctx.moveTo(-1600, -4); ctx.lineTo(1600, -4); ctx.stroke();
        ctx.strokeStyle = th.chromaB; ctx.lineWidth = lineW * 2.2;
        ctx.beginPath(); ctx.moveTo(-1600, 4); ctx.lineTo(1600, 4); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = lineW;
        ctx.beginPath(); ctx.moveTo(-1600 * easeOut(u), 0); ctx.lineTo(1600 * easeOut(u), 0); ctx.stroke();
        if (this.cleaveDone) {
          ctx.font = 'italic 900 26px monospace';
          ctx.fillStyle = th.alert; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
          ctx.fillText('>> rm -rf --no-preserve-root /   [EXECUTED]', 0, -lineW - 8);
        }
        ctx.restore();
      }

      for (const dl of this.delLogs) {
        const a = clamp(dl.life / dl.maxLife, 0, 1);
        ctx.save();
        ctx.globalAlpha = fade * a;
        ctx.font = 'bold 14px monospace';
        ctx.fillStyle = th.dark;
        const tw = dl.text.length * 8.6 + 12;
        ctx.fillRect(dl.x - tw * 0.5, dl.y - 10, tw, 20);
        ctx.strokeStyle = th.alert; ctx.lineWidth = 1.4;
        ctx.strokeRect(dl.x - tw * 0.5, dl.y - 10, tw, 20);
        ctx.fillStyle = th.hot; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(dl.text, dl.x, dl.y);
        ctx.restore();
      }

      if (this.phase === 4 && this.target && this.kernelBurst < 1) {
        const sb = this.kernelBurst;
        const sa = (1 - sb) * 0.96;
        const sr = lerp(60, 350, easeOut(sb));
        ctx.save();
        ctx.globalAlpha = sa;
        ctx.translate(this.target.x, this.target.y - 115);
        ctx.strokeStyle = th.alert; ctx.lineWidth = lerp(20, 4, sb);
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + sb * 0.4;
          const px = Math.cos(a) * sr, py = Math.sin(a) * sr;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath(); ctx.stroke();
        ctx.font = `900 ${Math.round(sr * 0.72)}px ` + CYBER_FONT;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 10; ctx.strokeStyle = th.dark;
        ctx.strokeText('抹除', 0, 6);
        ctx.fillStyle = '#ffffff';
        ctx.fillText('抹除', 0, 6);
        ctx.restore();
      }

      if (this.bsodAlpha > 0.02) {
        ctx.save();
        ctx.globalAlpha = this.bsodAlpha * 0.65;
        ctx.fillStyle = th.bsod;
        ctx.fillRect(-300, -300, CONFIG.W + 600, CONFIG.H + 600);
        ctx.globalAlpha = this.bsodAlpha;
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 78px monospace';
        ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        ctx.fillText(':(', 120, 170);
        ctx.font = 'bold 26px monospace';
        ctx.fillText('KERNEL PANIC - NOT SYNCING: SIGSEGV', 120, 275);
        ctx.font = '18px monospace';
        ctx.fillStyle = th.hot;
        ctx.fillText('STOP CODE: 0x00000000_NULL_POINTER_DEREF', 120, 320);
        ctx.fillText('PROCESS TERMINATED WITH EXIT CODE 139.', 120, 350);
        ctx.restore();
      }
      return;
    }
  }

  /* 螢幕空間漫畫 Cut-In 特寫橫幅（Phase 1） */
  drawCutIn(ctx) {
    if (!this.active || !this.caster) return;
    const c = this.caster;
    const cutDur = c.charId === 4 ? 0.90 : 0.86;
    if (this.t > cutDur) return;
    const pal = c.pal;
    const W = CONFIG.W, H = CONFIG.H;
    const p = this.t / cutDur;
    if (c.charId === 2) {
      // 阿明專屬：水墨金月・萬劍歸宗特寫拉帶
      const th = getSwordTheme(pal);
      const slide = p < 0.15 ? easeOut(p / 0.15) : p > 0.84 ? 1 - easeIn((p - 0.84) / 0.16) : 1;
      const bandH = 220 * slide;
      const cy = H * 0.44;
      ctx.save();
      ctx.translate(0, cy);
      ctx.rotate(c.id === 0 ? -0.055 : 0.055);

      ctx.fillStyle = '#030807';
      ctx.beginPath();
      ctx.moveTo(-120, -bandH / 2);
      for (let x = -80; x <= W + 120; x += 52) {
        ctx.lineTo(x, -bandH / 2 + ((x * 11) % 9 - 4) * slide);
      }
      ctx.lineTo(W + 120, bandH / 2);
      for (let x = W + 80; x >= -120; x -= 52) {
        ctx.lineTo(x, bandH / 2 + ((x * 17) % 9 - 4) * slide);
      }
      ctx.closePath();
      ctx.fill();

      const bg = ctx.createLinearGradient(0, -bandH / 2, W, bandH / 2);
      bg.addColorStop(0, th.cutBg0);
      bg.addColorStop(0.5, th.cutBg1);
      bg.addColorStop(1, '#040a08');
      ctx.fillStyle = bg;
      ctx.fillRect(-100, -bandH / 2 + 12, W + 200, Math.max(0, bandH - 24));

      ctx.fillStyle = th.gold;
      ctx.fillRect(-100, -bandH / 2 + 2, W + 200, 6 * slide);
      ctx.fillRect(-100, bandH / 2 - 8 * slide, W + 200, 6 * slide);
      ctx.fillStyle = pal.mid;
      ctx.fillRect(-100, -bandH / 2 + 10 * slide, W + 200, 2.5 * slide);
      ctx.fillRect(-100, bandH / 2 - 12.5 * slide, W + 200, 2.5 * slide);

      ctx.save();
      ctx.beginPath();
      ctx.rect(-100, -bandH / 2 + 12, W + 200, Math.max(0, bandH - 24));
      ctx.clip();

      const hx = c.id === 0 ? 300 : W - 300;
      const mg = ctx.createRadialGradient(hx - 20, -20, 12, hx, 0, 132);
      mg.addColorStop(0, th.moonHi); mg.addColorStop(0.65, th.moonMid); mg.addColorStop(1, th.moonLo);
      ctx.fillStyle = mg;
      ctx.beginPath(); ctx.arc(hx, 0, 124, 0, Math.PI * 2); ctx.fill();

      ctx.save();
      ctx.translate(hx, 0);
      drawTaijiBagua(ctx, 142, this.t * 1.5, th, false, false, 2.4);
      const fanDir = c.id === 0 ? 1 : -1;
      for (let i = -3; i <= 3; i++) {
        ctx.save();
        ctx.rotate(i * 0.28 * fanDir);
        ctx.fillStyle = i % 2 === 0 ? '#ffffff' : th.gold;
        ctx.globalAlpha = 0.72;
        ctx.beginPath();
        ctx.moveTo(0, -4); ctx.lineTo(220 * fanDir, 0); ctx.lineTo(0, 4);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();

      ctx.strokeStyle = 'rgba(255,255,255,0.34)'; ctx.lineWidth = 2.4;
      for (let i = -4; i <= 4; i++) {
        const ly = i * 22;
        ctx.beginPath(); ctx.moveTo(-100, ly); ctx.lineTo(W + 100, ly); ctx.stroke();
      }
      for (let i = 0; i < 12; i++) {
        const lx = ((i * 138 + this.t * 1180 * (c.id === 0 ? 1 : -1)) % (W + 240) + (W + 240)) % (W + 240) - 120;
        const ly = Math.sin(i * 1.9 + this.t * 7) * 74;
        ctx.save(); ctx.translate(lx, ly); ctx.fillStyle = i % 2 === 0 ? '#ffffff' : th.gold;
        ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(0, -3.5); ctx.lineTo(-26, 0); ctx.lineTo(0, 3.5); ctx.closePath(); ctx.fill();
        ctx.restore();
      }

      ctx.save();
      ctx.translate(hx, 30);
      const hSc = 4.6;
      ctx.scale(c.id === 0 ? hSc : -hSc, hSc);
      drawHead(ctx, c.ch, 'ult', 1.0, 1, true);
      ctx.restore();
      ctx.restore();

      const tx = c.id === 0 ? 485 : W - 485;
      ctx.textAlign = c.id === 0 ? 'left' : 'right';
      ctx.textBaseline = 'middle';
      ctx.font = 'italic 900 22px monospace';
      ctx.fillStyle = '#030807'; ctx.fillText(c.ch.ultEn, tx + 3, -50 + 3);
      ctx.fillStyle = th.gold; ctx.fillText(c.ch.ultEn, tx, -50);

      ctx.font = 'italic 900 72px ' + SWORD_FONT;
      ctx.lineWidth = 12; ctx.strokeStyle = '#030807';
      ctx.strokeText(c.ch.ultName, tx, 16);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(c.ch.ultName, tx, 16);

      const sx = c.id === 0 ? tx + 320 : tx - 320;
      ctx.save();
      ctx.translate(sx, 14);
      ctx.rotate(-0.08);
      ctx.fillStyle = th.stamp;
      ctx.fillRect(-18, -42, 36, 84);
      ctx.strokeStyle = th.gold; ctx.lineWidth = 2.4;
      ctx.strokeRect(-18, -42, 36, 84);
      ctx.font = '900 17px ' + SWORD_FONT;
      ctx.fillStyle = '#fef3c7'; ctx.textAlign = 'center';
      ['劍', '心', '通', '明'].forEach((ch, idx) => ctx.fillText(ch, 0, -27 + idx * 18));
      ctx.restore();

      ctx.restore();
      return;
    }
    if (c.charId === 3) {
      // 陳童專屬：水墨血月・百鬼夜行特寫拉帶
      const isWarm = pal.name === 'red';
      const slide = p < 0.15 ? easeOut(p / 0.15) : p > 0.84 ? 1 - easeIn((p - 0.84) / 0.16) : 1;
      const bandH = 220 * slide;
      const cy = H * 0.44;
      ctx.save();
      ctx.translate(0, cy);
      ctx.rotate(c.id === 0 ? -0.055 : 0.055);

      // 墨黑鋸齒筆刷底帶
      ctx.fillStyle = '#05020a';
      ctx.beginPath();
      ctx.moveTo(-120, -bandH / 2);
      for (let x = -80; x <= W + 120; x += 48) {
        ctx.lineTo(x, -bandH / 2 + ((x * 7) % 11 - 5) * slide);
      }
      ctx.lineTo(W + 120, bandH / 2);
      for (let x = W + 80; x >= -120; x -= 48) {
        ctx.lineTo(x, bandH / 2 + ((x * 13) % 11 - 5) * slide);
      }
      ctx.closePath();
      ctx.fill();

      const bg = ctx.createLinearGradient(0, -bandH / 2, W, bandH / 2);
      bg.addColorStop(0, isWarm ? '#450a0a' : '#2e1065');
      bg.addColorStop(0.5, isWarm ? '#991b1b' : '#581c87');
      bg.addColorStop(1, '#090310');
      ctx.fillStyle = bg;
      ctx.fillRect(-100, -bandH / 2 + 12, W + 200, Math.max(0, bandH - 24));

      // 上下朱紅金邊
      ctx.fillStyle = isWarm ? '#fde047' : '#ef4444';
      ctx.fillRect(-100, -bandH / 2 + 2, W + 200, 6 * slide);
      ctx.fillRect(-100, bandH / 2 - 8 * slide, W + 200, 6 * slide);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-100, -bandH / 2 + 10 * slide, W + 200, 2 * slide);
      ctx.fillRect(-100, bandH / 2 - 12 * slide, W + 200, 2 * slide);

      // 裁切區：血月光輪＋陳童大頭＋高速符咒與墨線
      ctx.save();
      ctx.beginPath();
      ctx.rect(-100, -bandH / 2 + 12, W + 200, Math.max(0, bandH - 24));
      ctx.clip();

      const hx = c.id === 0 ? 300 : W - 300;
      ctx.fillStyle = isWarm ? '#f97316' : '#dc2626';
      ctx.beginPath(); ctx.arc(hx, 0, 128, 0, Math.PI * 2); ctx.fill();
      ctx.save();
      ctx.translate(hx, 0);
      ctx.rotate(-this.t * 1.4);
      ctx.strokeStyle = 'rgba(254,240,138,0.65)'; ctx.lineWidth = 2.5;
      ctx.setLineDash([14, 8]);
      ctx.beginPath(); ctx.arc(0, 0, 146, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // 高速流動符咒與速度線
      ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 2.5;
      for (let i = -4; i <= 4; i++) {
        const ly = i * 22;
        ctx.beginPath(); ctx.moveTo(-100, ly); ctx.lineTo(W + 100, ly); ctx.stroke();
      }
      for (let i = 0; i < 10; i++) {
        const tx = ((i * 155 + this.t * 980 * (c.id === 0 ? 1 : -1)) % (W + 240) + (W + 240)) % (W + 240) - 120;
        const ty = Math.sin(i * 2.3 + this.t * 8) * 72;
        ctx.save(); ctx.translate(tx, ty); ctx.rotate(this.t * 5 + i); ctx.scale(1.15, 1.15);
        drawHyakkiTalisman(ctx, HYAKKI_RUNES[i % HYAKKI_RUNES.length]);
        ctx.restore();
      }

      // 陳童大頭特寫
      ctx.save();
      ctx.translate(hx, 30);
      const hSc = 4.6;
      ctx.scale(c.id === 0 ? hSc : -hSc, hSc);
      drawHead(ctx, c.ch, 'ult', 1.0, 1, true);
      ctx.restore();
      ctx.restore();

      // 書法奧義字樣＋「陰陽敕令」朱紅落款印章
      const tx = c.id === 0 ? 485 : W - 485;
      ctx.textAlign = c.id === 0 ? 'left' : 'right';
      ctx.textBaseline = 'middle';
      ctx.font = 'italic 900 22px monospace';
      ctx.fillStyle = '#090310'; ctx.fillText(c.ch.ultEn, tx + 3, -50 + 3);
      ctx.fillStyle = '#fef08a'; ctx.fillText(c.ch.ultEn, tx, -50);

      ctx.font = 'italic 900 72px ' + HYAKKI_FONT;
      ctx.lineWidth = 12; ctx.strokeStyle = '#090310';
      ctx.strokeText(c.ch.ultName, tx, 16);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(c.ch.ultName, tx, 16);

      // 朱紅落款印章
      const sx = c.id === 0 ? tx + 320 : tx - 320;
      ctx.save();
      ctx.translate(sx, 14);
      ctx.rotate(-0.08);
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(-18, -42, 36, 84);
      ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 2.4;
      ctx.strokeRect(-18, -42, 36, 84);
      ctx.font = '900 17px ' + HYAKKI_FONT;
      ctx.fillStyle = '#fef3c7'; ctx.textAlign = 'center';
      ['陰', '陽', '敕', '令'].forEach((ch, idx) => ctx.fillText(ch, 0, -27 + idx * 18));
      ctx.restore();

      ctx.restore();
      return;
    }
    if (c.charId === 4) {
      // 光明專屬：梵天金蓮・如來神掌輝煌特寫拉帶
      const th = getBuddhaTheme(pal);
      const slide = p < 0.14 ? easeOut(p / 0.14) : p > 0.84 ? 1 - easeIn((p - 0.84) / 0.16) : 1;
      const bandH = 236 * slide;
      const cy = H * 0.44;
      ctx.save();
      ctx.translate(0, cy);
      ctx.rotate(c.id === 0 ? -0.055 : 0.055);

      ctx.fillStyle = th.goldDark;
      ctx.beginPath();
      ctx.moveTo(-120, -bandH / 2);
      for (let x = -80; x <= W + 120; x += 48) {
        ctx.lineTo(x, -bandH / 2 + ((x * 9) % 9 - 4) * slide);
      }
      ctx.lineTo(W + 120, bandH / 2);
      for (let x = W + 80; x >= -120; x -= 48) {
        ctx.lineTo(x, bandH / 2 + ((x * 13) % 9 - 4) * slide);
      }
      ctx.closePath();
      ctx.fill();

      const bg = ctx.createLinearGradient(0, -bandH / 2, W, bandH / 2);
      bg.addColorStop(0, th.cutBg0);
      bg.addColorStop(0.45, th.cutBg1);
      bg.addColorStop(0.8, th.cutBg2);
      bg.addColorStop(1, th.goldDark);
      ctx.fillStyle = bg;
      ctx.fillRect(-100, -bandH / 2 + 12, W + 200, Math.max(0, bandH - 24));

      // 三層金白莊嚴邊線
      ctx.fillStyle = th.gold;
      ctx.fillRect(-100, -bandH / 2 + 2, W + 200, 6 * slide);
      ctx.fillRect(-100, bandH / 2 - 8 * slide, W + 200, 6 * slide);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-100, -bandH / 2 + 10 * slide, W + 200, 2.8 * slide);
      ctx.fillRect(-100, bandH / 2 - 12.8 * slide, W + 200, 2.8 * slide);

      ctx.save();
      ctx.beginPath();
      ctx.rect(-100, -bandH / 2 + 12, W + 200, Math.max(0, bandH - 24));
      ctx.clip();

      const hx = c.id === 0 ? 300 : W - 300;
      const mg = ctx.createRadialGradient(hx, 0, 14, hx, 0, 175);
      mg.addColorStop(0, '#ffffff'); mg.addColorStop(0.5, th.gold); mg.addColorStop(1, 'rgba(245,158,11,0)');
      ctx.fillStyle = mg;
      ctx.beginPath(); ctx.arc(hx, 0, 175, 0, Math.PI * 2); ctx.fill();

      // 頭像背後放射聖光束與大日如來曼荼羅
      ctx.save();
      ctx.translate(hx, 0);
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + this.t * 0.5;
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a - 0.08) * 320, Math.sin(a - 0.08) * 320);
        ctx.lineTo(Math.cos(a + 0.08) * 320, Math.sin(a + 0.08) * 320); ctx.closePath(); ctx.fill();
      }
      drawDharmaMandala(ctx, 152, this.t * 1.4, th, false, 2.6);
      ctx.restore();

      // 背後捲動經文光帶
      ctx.font = '900 26px ' + BUDDHA_FONT;
      ctx.fillStyle = 'rgba(255,254,240,0.22)';
      ctx.textBaseline = 'middle';
      const sOff = (this.t * 420 * (c.id === 0 ? -1 : 1)) % 360;
      for (let x = -480; x < W + 480; x += 360) {
        ctx.fillText('南無阿彌陀佛・般若波羅蜜多', x + sOff, -72);
        ctx.fillText('佛光普照・萬法歸一・如來神掌', x - sOff, 76);
      }

      // 高速流動金蓮瓣
      for (let i = 0; i < 16; i++) {
        const lx = ((i * 112 + this.t * 1120 * (c.id === 0 ? 1 : -1)) % (W + 240) + (W + 240)) % (W + 240) - 120;
        const ly = Math.sin(i * 2.1 + this.t * 7) * 82;
        ctx.save(); ctx.translate(lx, ly); ctx.rotate(this.t * 4.5 + i);
        ctx.fillStyle = i % 2 === 0 ? '#ffffff' : th.gold;
        ctx.beginPath(); ctx.moveTo(15, 0); ctx.quadraticCurveTo(0, -6.5, -13, 0); ctx.quadraticCurveTo(0, 6.5, 15, 0); ctx.closePath(); ctx.fill();
        ctx.restore();
      }

      // 光明大頭特寫
      ctx.save();
      ctx.translate(hx, 30);
      const hSc = 4.75;
      ctx.scale(c.id === 0 ? hSc : -hSc, hSc);
      drawHead(ctx, c.ch, 'ult', 0, 1, true);
      ctx.restore();

      // 橫掃過頭像的斜向白金閃光帶
      const glareX = lerp(-200, W + 200, easeOut(p));
      ctx.fillStyle = 'rgba(255,255,255,0.32)';
      ctx.beginPath();
      ctx.moveTo(glareX - 55, -bandH); ctx.lineTo(glareX + 25, -bandH);
      ctx.lineTo(glareX - 35, bandH); ctx.lineTo(glareX - 115, bandH);
      ctx.closePath(); ctx.fill();
      ctx.restore();

      // 燙金漸層書法奧義字樣＋「佛法無邊」落款印章
      const tx = c.id === 0 ? 490 : W - 490;
      ctx.textAlign = c.id === 0 ? 'left' : 'right';
      ctx.textBaseline = 'middle';
      ctx.font = 'italic 900 22px monospace';
      ctx.fillStyle = th.goldDark; ctx.fillText(c.ch.ultEn, tx + 3, -52 + 3);
      ctx.fillStyle = th.goldBright; ctx.fillText(c.ch.ultEn, tx, -52);

      ctx.font = 'italic 900 76px ' + BUDDHA_FONT;
      ctx.lineWidth = 14; ctx.strokeStyle = th.goldDark;
      ctx.strokeText(c.ch.ultName, tx, 16);
      const tgGrad = ctx.createLinearGradient(0, -24, 0, 56);
      tgGrad.addColorStop(0, '#ffffff'); tgGrad.addColorStop(0.55, th.gold); tgGrad.addColorStop(1, th.goldMid);
      ctx.fillStyle = tgGrad;
      ctx.fillText(c.ch.ultName, tx, 16);

      const sx = c.id === 0 ? tx + 335 : tx - 335;
      ctx.save();
      ctx.translate(sx, 14);
      ctx.rotate(-0.08);
      ctx.fillStyle = th.stamp;
      ctx.fillRect(-19, -44, 38, 88);
      ctx.strokeStyle = th.goldBright; ctx.lineWidth = 2.6;
      ctx.strokeRect(-19, -44, 38, 88);
      ctx.font = '900 18px ' + BUDDHA_FONT;
      ctx.fillStyle = th.stampTxt; ctx.textAlign = 'center';
      ['佛', '法', '無', '邊'].forEach((ch, idx) => ctx.fillText(ch, 0, -28 + idx * 18.5));
      ctx.restore();

      ctx.restore();
      return;
    }
    if (c.charId === 0) {
      // 林陽專屬：溢位領域・無限遞迴 賽博烈焰特寫拉帶
      const th = getOverflowTheme(pal);
      const slide = p < 0.14 ? easeOut(p / 0.14) : p > 0.84 ? 1 - easeIn((p - 0.84) / 0.16) : 1;
      const bandH = 228 * slide;
      const cy = H * 0.44;
      ctx.save();
      ctx.translate(0, cy);
      ctx.rotate(c.id === 0 ? -0.055 : 0.055);

      ctx.fillStyle = '#090201';
      ctx.fillRect(-120, -bandH / 2 - 4, W + 240, bandH + 8);
      const bg = ctx.createLinearGradient(0, -bandH / 2, W, bandH / 2);
      bg.addColorStop(0, th.cutBg0);
      bg.addColorStop(0.5, th.cutBg1);
      bg.addColorStop(0.85, th.cutBg2);
      bg.addColorStop(1, th.dark);
      ctx.fillStyle = bg;
      ctx.fillRect(-100, -bandH / 2 + 18, W + 200, Math.max(0, bandH - 36));

      drawHazardRibbon(ctx, -120, -bandH / 2, W + 240, 18 * slide, this.t * 320, '', th, 1);
      drawHazardRibbon(ctx, -120, bandH / 2 - 18 * slide, W + 240, 18 * slide, -this.t * 320, '', th, 1);

      ctx.save();
      ctx.beginPath();
      ctx.rect(-100, -bandH / 2 + 18, W + 200, Math.max(0, bandH - 36));
      ctx.clip();

      const hx = c.id === 0 ? 300 : W - 300;
      const mg = ctx.createRadialGradient(hx, 0, 12, hx, 0, 165);
      mg.addColorStop(0, '#ffffff'); mg.addColorStop(0.45, th.hot); mg.addColorStop(1, 'rgba(249,115,22,0)');
      ctx.fillStyle = mg;
      ctx.beginPath(); ctx.arc(hx, 0, 165, 0, Math.PI * 2); ctx.fill();

      ctx.save();
      ctx.translate(hx, 0);
      drawRecursivePortal(ctx, 138, this.t * 2.2, th, 0.9, false);
      ctx.restore();

      ctx.font = 'italic 900 24px monospace';
      ctx.fillStyle = 'rgba(255,255,255,0.20)';
      ctx.textBaseline = 'middle';
      const sOff = (this.t * 580 * (c.id === 0 ? -1 : 1)) % 420;
      for (let x = -480; x < W + 480; x += 420) {
        ctx.fillText('recurse(recurse(recurse(n)))  0xFD', x + sOff, -58);
        ctx.fillText('01011001 STACK_OVERFLOW O(2^n)', x - sOff, 62);
      }

      ctx.strokeStyle = 'rgba(254,240,138,0.48)'; ctx.lineWidth = 2.6;
      const spOff = (this.t * 1650) % 220;
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath(); ctx.moveTo(-120 + spOff, i * 26); ctx.lineTo(W + 120, i * 26); ctx.stroke();
      }

      ctx.save();
      ctx.translate(hx, 28);
      const hSc = 4.65;
      ctx.scale(c.id === 0 ? hSc : -hSc, hSc);
      drawHead(ctx, c.ch, 'ult', 0.95, 1, true);
      ctx.restore();

      const gx = lerp(-200, W + 200, easeOut(p));
      ctx.fillStyle = 'rgba(255,255,255,0.34)';
      ctx.beginPath();
      ctx.moveTo(gx - 50, -bandH); ctx.lineTo(gx + 28, -bandH);
      ctx.lineTo(gx - 32, bandH); ctx.lineTo(gx - 110, bandH);
      ctx.closePath(); ctx.fill();
      ctx.restore();

      const tx = c.id === 0 ? 480 : W - 480;
      ctx.textAlign = c.id === 0 ? 'left' : 'right';
      ctx.textBaseline = 'middle';
      ctx.font = 'italic 900 22px monospace';
      ctx.fillStyle = th.dark; ctx.fillText(c.ch.ultEn + '  //  O(2^n)', tx + 3, -50 + 3);
      ctx.fillStyle = th.hot; ctx.fillText(c.ch.ultEn + '  //  O(2^n)', tx, -50);

      ctx.font = 'italic 900 52px ' + CYBER_FONT;
      ctx.lineWidth = 12; ctx.strokeStyle = th.dark;
      ctx.strokeText(c.ch.ultName, tx, 14);
      const tgGrad = ctx.createLinearGradient(0, -20, 0, 48);
      tgGrad.addColorStop(0, '#ffffff'); tgGrad.addColorStop(0.55, th.hot); tgGrad.addColorStop(1, th.primary);
      ctx.fillStyle = tgGrad;
      ctx.fillText(c.ch.ultName, tx, 14);

      const sx = c.id === 0 ? tx + 515 : tx - 515;
      if (sx > 60 && sx < W - 60) {
        ctx.save();
        ctx.translate(sx, 14);
        ctx.rotate(-0.08);
        ctx.fillStyle = th.stamp;
        ctx.fillRect(-20, -40, 40, 80);
        ctx.strokeStyle = th.hot; ctx.lineWidth = 2.6;
        ctx.strokeRect(-20, -40, 40, 80);
        ctx.font = '900 16px monospace';
        ctx.fillStyle = th.stampTxt; ctx.textAlign = 'center';
        ['E', 'R', 'R', 'FD'].forEach((ch, idx) => ctx.fillText(ch, 0, -24 + idx * 17));
        ctx.restore();
      }
      ctx.restore();
      return;
    }

    // 陸鋒專屬：核心領域・強制抹除 空間撕裂終端特寫拉帶
    const th = getKernelTheme(pal);
    const slide = p < 0.14 ? easeOut(p / 0.14) : p > 0.84 ? 1 - easeIn((p - 0.84) / 0.16) : 1;
    const bandH = 228 * slide;
    const cy = H * 0.44;
    ctx.save();
    ctx.translate(0, cy);
    ctx.rotate(c.id === 0 ? -0.055 : 0.055);

    ctx.fillStyle = '#010308';
    ctx.beginPath();
    ctx.moveTo(-120, -bandH / 2);
    for (let x = -80; x <= W + 120; x += 56) {
      ctx.lineTo(x, -bandH / 2 + ((x * 11) % 10 - 5) * slide);
    }
    ctx.lineTo(W + 120, bandH / 2);
    for (let x = W + 80; x >= -120; x -= 56) {
      ctx.lineTo(x, bandH / 2 + ((x * 7) % 10 - 5) * slide);
    }
    ctx.closePath();
    ctx.fill();

    const bg = ctx.createLinearGradient(0, -bandH / 2, W, bandH / 2);
    bg.addColorStop(0, th.cutBg0);
    bg.addColorStop(0.5, th.cutBg1);
    bg.addColorStop(0.85, th.cutBg2);
    bg.addColorStop(1, '#02060f');
    ctx.fillStyle = bg;
    ctx.fillRect(-100, -bandH / 2 + 12, W + 200, Math.max(0, bandH - 24));

    ctx.fillStyle = th.primary;
    ctx.fillRect(-100, -bandH / 2 + 2, W + 200, 6 * slide);
    ctx.fillRect(-100, bandH / 2 - 8 * slide, W + 200, 6 * slide);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-100, -bandH / 2 + 10 * slide, W + 200, 2.5 * slide);
    ctx.fillRect(-100, bandH / 2 - 12.5 * slide, W + 200, 2.5 * slide);

    ctx.save();
    ctx.beginPath();
    ctx.rect(-100, -bandH / 2 + 12, W + 200, Math.max(0, bandH - 24));
    ctx.clip();

    const hx = c.id === 0 ? 300 : W - 300;
    const mg = ctx.createRadialGradient(hx, 0, 14, hx, 0, 168);
    mg.addColorStop(0, '#ffffff'); mg.addColorStop(0.45, th.hot); mg.addColorStop(1, 'rgba(56,189,248,0)');
    ctx.fillStyle = mg;
    ctx.beginPath(); ctx.arc(hx, 0, 168, 0, Math.PI * 2); ctx.fill();

    drawKernelReticle(ctx, hx, 0, 118, easeOut(clamp(p * 1.6, 0, 1)), this.t * 1.4, th, 0.92, 'PID: 0000');

    for (let i = 0; i < 10; i++) {
      const gy = ((i * 37 + Math.floor(this.t * 36) * 29) % 180) - 90;
      const gx = ((i * 193 + this.t * 1450 * (c.id === 0 ? 1 : -1)) % (W + 300) + (W + 300)) % (W + 300) - 150;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(244,63,94,0.34)' : i % 3 === 1 ? 'rgba(192,132,252,0.30)' : 'rgba(255,255,255,0.28)';
      ctx.fillRect(gx, gy, 95 + (i % 4) * 42, 4 + (i % 2) * 3);
    }

    ctx.font = 'bold 22px monospace';
    ctx.fillStyle = 'rgba(224,242,254,0.22)';
    ctx.textBaseline = 'middle';
    const sOff = (this.t * 520 * (c.id === 0 ? -1 : 1)) % 440;
    for (let x = -480; x < W + 480; x += 440) {
      ctx.fillText('root@ncu:~# rm -rf --no-preserve-root /', x + sOff, -62);
      ctx.fillText('SIGSEGV 0x00000000 // KERNEL PANIC', x - sOff, 66);
    }

    ctx.save();
    ctx.translate(hx, 28);
    const hSc = 4.65;
    ctx.scale(c.id === 0 ? hSc : -hSc, hSc);
    drawHead(ctx, c.ch, 'ult', 0.9, 1, true);
    ctx.restore();
    ctx.restore();

    const tx = c.id === 0 ? 480 : W - 480;
    ctx.textAlign = c.id === 0 ? 'left' : 'right';
    ctx.textBaseline = 'middle';
    ctx.font = 'italic 900 22px monospace';
    ctx.fillStyle = '#010308'; ctx.fillText(c.ch.ultEn, tx + 3, -50 + 3);
    ctx.fillStyle = th.alert; ctx.fillText(c.ch.ultEn, tx, -50);

    ctx.font = 'italic 900 52px ' + CYBER_FONT;
    ctx.lineWidth = 12; ctx.strokeStyle = '#010308';
    ctx.strokeText(c.ch.ultName, tx, 14);
    const tgGrad = ctx.createLinearGradient(0, -20, 0, 48);
    tgGrad.addColorStop(0, '#ffffff'); tgGrad.addColorStop(0.55, th.hot); tgGrad.addColorStop(1, th.primary);
    ctx.fillStyle = tgGrad;
    ctx.fillText(c.ch.ultName, tx, 14);

    const sx = c.id === 0 ? tx + 515 : tx - 515;
    if (sx > 60 && sx < W - 60) {
      ctx.save();
      ctx.translate(sx, 14);
      ctx.rotate(-0.08);
      ctx.fillStyle = th.stamp;
      ctx.fillRect(-20, -40, 40, 80);
      ctx.strokeStyle = th.hot; ctx.lineWidth = 2.6;
      ctx.strokeRect(-20, -40, 40, 80);
      ctx.font = '900 16px monospace';
      ctx.fillStyle = th.stampTxt; ctx.textAlign = 'center';
      ['R', 'O', 'O', 'T'].forEach((ch, idx) => ctx.fillText(ch, 0, -24 + idx * 17));
      ctx.restore();
    }

    ctx.restore();
  }
}
