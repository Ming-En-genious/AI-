/* ========================================================================
   3. 舞台繪製 — 國立中央大學 工程五館（E6／資訊工程學系）實景重製
   ======================================================================== */
class Stage {
  constructor() {
    this.fontMain = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';
    this.marqueeText = '   NCU CSIE 國立中央大學 資訊工程學系  ★  工程五館 E6  ★  WELCOME TO NCU DUEL  ★  ';
    this.scars = [];
    this.leaves = Array.from({ length: 18 }, () => ({
      x: rand(0, CONFIG.W), y: rand(60, 560),
      vx: rand(22, 54), vy: rand(12, 32),
      a: rand(0, Math.PI * 2), va: rand(-2.2, 2.2), sz: rand(4, 7.5)
    }));
    // 預先生成樹冠團塊，避免每幀抖動
    this.treePuffs = [];
    const seeds = [
      [80, 290, 96], [170, 240, 88], [260, 250, 78], [335, 310, 70],
      [45, 385, 86], [140, 355, 92], [240, 355, 82], [350, 385, 68],
      [418, 412, 50], [458, 442, 40], [110, 448, 72], [210, 440, 74],
      [298, 445, 64], [190, 198, 62], [295, 212, 54]
    ];
    for (const [x, y, r] of seeds) {
      this.treePuffs.push({ x, y, r, tone: rand(0, 1) });
      for (let i = 0; i < 4; i++) {
        this.treePuffs.push({
          x: x + rand(-r * 0.55, r * 0.55),
          y: y + rand(-r * 0.48, r * 0.42),
          r: r * rand(0.38, 0.58),
          tone: rand(0, 1)
        });
      }
    }
    this.treePuffs.sort((a, b) => a.tone - b.tone);
  }

  resetRound() { this.scars.length = 0; }

  addScar(x, y, ang, len, color) {
    if (this.scars.length > 26) this.scars.shift();
    this.scars.push({ x, y: clamp(y, 160, 535), ang, len, color, life: 1 });
  }

  draw(ctx, t, skyRed, skyBlue, skyGreen = false, skyPurple = false, skyGold = false) {
    const W = CONFIG.W, H = CONFIG.H;
    if (window.NCU_ASSETS && window.NCU_ASSETS.customBg && window.NCU_ASSETS.customBg.complete) {
      try {
        ctx.drawImage(window.NCU_ASSETS.customBg, 0, 0, W, H);
        ctx.fillStyle = 'rgba(20,19,24,0.22)'; ctx.fillRect(0, 0, W, H);
        return;
      } catch (_) {}
    }

    // 1. 清爽帶暖金夕陽的天空（殘血覺醒時轉為風暴紅／藍／翠竹綠／雙色裂空）
    const activeSkies = [];
    if (skyRed) activeSkies.push('#dc2626');
    if (skyBlue) activeSkies.push('#0284c7');
    if (skyGreen) activeSkies.push('#059669');
    if (skyPurple) activeSkies.push('#7e22ce');
    if (skyGold) activeSkies.push('#eab308');
    const anyAwaken = activeSkies.length > 0;
    const sky = ctx.createLinearGradient(0, 0, 0, 420);
    if (activeSkies.length >= 2) {
      sky.addColorStop(0, '#0f172a'); sky.addColorStop(0.55, '#1f2438'); sky.addColorStop(1, '#3b2620');
    } else if (skyRed) {
      sky.addColorStop(0, '#1c0b0e'); sky.addColorStop(0.55, '#6b1414'); sky.addColorStop(1, '#d9531e');
    } else if (skyBlue) {
      sky.addColorStop(0, '#071324'); sky.addColorStop(0.55, '#0c3b66'); sky.addColorStop(1, '#1d82b8');
    } else if (skyGreen) {
      sky.addColorStop(0, '#041a13'); sky.addColorStop(0.55, '#0c4a34'); sky.addColorStop(1, '#15803d');
    } else if (skyPurple) {
      sky.addColorStop(0, '#0f061c'); sky.addColorStop(0.55, '#3b1566'); sky.addColorStop(1, '#7e22ce');
    } else if (skyGold) {
      sky.addColorStop(0, '#1f1204'); sky.addColorStop(0.55, '#78350f'); sky.addColorStop(1, '#eab308');
    } else {
      sky.addColorStop(0, '#9db4c8'); sky.addColorStop(0.52, '#cdd7de');
      sky.addColorStop(0.84, '#eadac4'); sky.addColorStop(1, '#f0be86');
    }
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, 460);

    // 雙方同時覺醒：雙色對峙裂空天幕
    if (activeSkies.length >= 2) {
      ctx.save();
      ctx.globalAlpha = 0.42;
      ctx.fillStyle = activeSkies[0];
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W * 0.52, 0); ctx.lineTo(W * 0.44, 420); ctx.lineTo(0, 420); ctx.fill();
      ctx.fillStyle = activeSkies[1];
      ctx.beginPath(); ctx.moveTo(W * 0.52, 0); ctx.lineTo(W, 0); ctx.lineTo(W, 420); ctx.lineTo(W * 0.44, 420); ctx.fill();
      ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(W * 0.52, 0); ctx.lineTo(W * 0.49, 130); ctx.lineTo(W * 0.51, 210); ctx.lineTo(W * 0.44, 420); ctx.stroke();
      ctx.restore();
    } else {
      // 柔和暮色雲帶
      ctx.fillStyle = anyAwaken ? 'rgba(0,0,0,0.22)' : 'rgba(255,250,242,0.34)';
      for (let i = 0; i < 4; i++) {
        const cx = ((i * 380 + t * 6) % (W + 360)) - 180;
        ctx.beginPath(); ctx.ellipse(cx, 72 + i * 26, 220, 26 + (i % 2) * 10, -0.02, 0, Math.PI * 2); ctx.fill();
      }
    }

    // 2. 後方斜頂機房與雙避雷針
    ctx.save();
    ctx.fillStyle = '#7e8690';
    ctx.beginPath(); ctx.moveTo(395, 138); ctx.lineTo(665, 62); ctx.lineTo(665, 165); ctx.lineTo(395, 165); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#68707a';
    ctx.beginPath(); ctx.moveTo(665, 62); ctx.lineTo(1002, 134); ctx.lineTo(1002, 230); ctx.lineTo(665, 165); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#3f454d'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(650, 68); ctx.lineTo(650, 44); ctx.moveTo(718, 76); ctx.lineTo(718, 36); ctx.stroke();
    ctx.restore();

    // 3. 右側相連平直翼樓（「工程五館」）
    ctx.save();
    const wingG = ctx.createLinearGradient(1005, 190, W, 190);
    wingG.addColorStop(0, '#9fa5ac'); wingG.addColorStop(1, '#c3c8ce');
    ctx.fillStyle = wingG; ctx.fillRect(1005, 186, W - 1005, 360);
    // 屋頂深凹橫溝與女兒牆
    ctx.fillStyle = '#777e87'; ctx.fillRect(1005, 186, W - 1005, 22);
    ctx.fillStyle = '#3a3f46'; ctx.fillRect(1005, 224, W - 1005, 18);
    ctx.fillStyle = '#8b929b'; ctx.fillRect(1005, 242, W - 1005, 14);
    // 磁磚水平垂直分縫
    ctx.strokeStyle = 'rgba(55,60,68,0.22)'; ctx.lineWidth = 1;
    for (let y = 270; y < 455; y += 26) { ctx.beginPath(); ctx.moveTo(1005, y); ctx.lineTo(W, y); ctx.stroke(); }
    for (let x = 1045; x < W; x += 48) { ctx.beginPath(); ctx.moveTo(x, 256); ctx.lineTo(x, 455); ctx.stroke(); }
    // 兩棟銜接深色暗槽
    ctx.fillStyle = '#1f2228'; ctx.fillRect(928, 228, 78, 318);
    ctx.fillStyle = '#101216'; ctx.fillRect(942, 248, 48, 286);
    // 翼樓 1F 暗處與細紅柱
    ctx.fillStyle = '#1d1f24'; ctx.fillRect(1005, 458, W - 1005, 88);
    ctx.fillStyle = '#991b1b'; ctx.fillRect(1022, 466, 15, 80);
    ctx.fillStyle = '#d1d5db'; ctx.fillRect(1048, 514, 58, 12); // 長椅/平台
    // 直書「工程五館」
    ctx.font = '900 24px ' + this.fontMain;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ['工', '程', '五', '館'].forEach((ch, i) => {
      ctx.fillStyle = 'rgba(255,255,255,0.42)'; ctx.fillText(ch, 1117, 293 + i * 36);
      ctx.fillStyle = '#2d3138'; ctx.fillText(ch, 1116, 292 + i * 36);
    });
    ctx.restore();

    // 4. 工程五館主體：圓弧 4F 退縮層與格柵棚架
    ctx.save();
    const top4 = ctx.createLinearGradient(85, 0, 960, 0);
    top4.addColorStop(0, '#5a616a'); top4.addColorStop(0.5, '#8c939b'); top4.addColorStop(1, '#4f555e');
    ctx.fillStyle = top4;
    ctx.beginPath();
    ctx.moveTo(85, 224);
    ctx.quadraticCurveTo(510, 128, 960, 212);
    ctx.lineTo(960, 280);
    ctx.quadraticCurveTo(510, 200, 85, 286);
    ctx.closePath(); ctx.fill();

    // 4F 中央挑空與木／金屬格柵棚架
    ctx.fillStyle = '#272b31';
    ctx.beginPath(); ctx.moveTo(410, 178); ctx.quadraticCurveTo(530, 166, 652, 178); ctx.lineTo(652, 232); ctx.lineTo(410, 232); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#9aa1a9'; ctx.lineWidth = 2.4;
    for (let i = 0; i < 7; i++) {
      const bx = 428 + i * 34;
      ctx.beginPath(); ctx.moveTo(bx, 180); ctx.lineTo(bx + 18, 212); ctx.stroke();
    }
    // 4F 左右深色窗帶
    ctx.fillStyle = '#181c22';
    ctx.fillRect(218, 198, 152, 42);
    ctx.fillRect(686, 186, 108, 42);
    ctx.fillRect(816, 196, 98, 42);
    ctx.strokeStyle = '#64748b'; ctx.lineWidth = 1.5;
    ctx.fillStyle = 'rgba(148,185,212,0.22)';
    ctx.fillRect(226, 206, 62, 26); ctx.fillRect(694, 194, 44, 26); ctx.fillRect(824, 204, 40, 26);

    // 4F 大跨距弧形挑簷
    ctx.fillStyle = '#3c4148';
    ctx.beginPath();
    ctx.moveTo(58, 194); ctx.quadraticCurveTo(510, 74, 988, 178);
    ctx.lineTo(970, 214); ctx.quadraticCurveTo(510, 120, 74, 224);
    ctx.closePath(); ctx.fill();
    const eaveG = ctx.createLinearGradient(58, 0, 988, 0);
    eaveG.addColorStop(0, '#c0c5ca'); eaveG.addColorStop(0.45, '#e2e5e8'); eaveG.addColorStop(1, '#aeb4bc');
    ctx.fillStyle = eaveG;
    ctx.beginPath();
    ctx.moveTo(54, 180); ctx.quadraticCurveTo(510, 58, 992, 162);
    ctx.lineTo(988, 180); ctx.quadraticCurveTo(510, 76, 58, 196);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#2d3138'; ctx.lineWidth = 2; ctx.stroke();

    // 4F 露台弧形金屬欄杆
    ctx.strokeStyle = '#3f454e'; ctx.lineWidth = 2;
    for (let r = 0; r < 2; r++) {
      ctx.beginPath();
      ctx.moveTo(110, 248 + r * 11);
      ctx.quadraticCurveTo(518, 170 + r * 11, 948, 238 + r * 11);
      ctx.stroke();
    }
    ctx.lineWidth = 1.3;
    for (let i = 0; i <= 32; i++) {
      const u = i / 32;
      const rx = lerp(110, 948, u);
      const ry = (1 - u) * (1 - u) * 248 + 2 * (1 - u) * u * 170 + u * u * 238;
      ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx, ry + 18); ctx.stroke();
    }
    ctx.restore();

    // 5. 圓弧 2F–3F 淺灰白清水模／磁磚主立面
    ctx.save();
    const wallG = ctx.createLinearGradient(110, 0, 948, 0);
    wallG.addColorStop(0, '#b5bbc1');
    wallG.addColorStop(0.28, '#d4d8dc');
    wallG.addColorStop(0.55, '#e1e4e7');
    wallG.addColorStop(0.84, '#c7ccd1');
    wallG.addColorStop(1, '#9fa5ad');
    ctx.fillStyle = wallG;
    ctx.beginPath();
    ctx.moveTo(110, 266);
    ctx.quadraticCurveTo(518, 190, 948, 256);
    ctx.lineTo(954, 464);
    ctx.quadraticCurveTo(518, 434, 108, 464);
    ctx.closePath(); ctx.fill();

    // 圓柱面水平與垂直建築分縫（裁切在主立面內）
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = 'rgba(65,72,82,0.22)'; ctx.lineWidth = 1.3;
    for (let row = 0; row < 6; row++) {
      const k = row / 6;
      ctx.beginPath();
      ctx.moveTo(106, lerp(296, 444, k));
      ctx.quadraticCurveTo(518, lerp(228, 412, k), 958, lerp(286, 444, k));
      ctx.stroke();
    }
    for (let col = 0; col <= 14; col++) {
      const u = col / 14;
      const x = lerp(112, 950, u);
      ctx.beginPath(); ctx.moveTo(x, 200); ctx.lineTo(x, 470); ctx.stroke();
    }
    // 頂部收邊亮帶
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(110, 268); ctx.quadraticCurveTo(518, 192, 948, 258); ctx.stroke();
    // 右下標誌性暗紅小三角裝飾
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath(); ctx.moveTo(862, 432); ctx.lineTo(874, 456); ctx.lineTo(852, 456); ctx.closePath(); ctx.fill();
    ctx.restore();

    ctx.strokeStyle = '#333840'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(110, 266); ctx.quadraticCurveTo(518, 190, 948, 256);
    ctx.lineTo(954, 464); ctx.quadraticCurveTo(518, 434, 108, 464);
    ctx.closePath(); ctx.stroke();

    // 5a. 中央 2F–3F 挑高凹槽大開口與橫跨白布條
    const ax = 412, ay = 266, aw = 212, ah = 148;
    ctx.fillStyle = '#1d2026';
    ctx.fillRect(ax, ay, aw, ah);
    // 凹槽天花與冷氣主機剪影
    ctx.fillStyle = '#353a42'; ctx.fillRect(ax, ay, aw, 18);
    ctx.fillStyle = '#474d56'; ctx.fillRect(ax + 118, ay + 24, 48, 28);
    ctx.fillStyle = '#252930'; ctx.beginPath(); ctx.arc(ax + 135, ay + 38, 9, 0, Math.PI * 2); ctx.fill();
    // 橫跨白布條
    const banG = ctx.createLinearGradient(ax, ay + 52, ax + aw, ay + 98);
    banG.addColorStop(0, '#d8dfe6'); banG.addColorStop(0.5, '#f2f5f8'); banG.addColorStop(1, '#cfd7e0');
    ctx.fillStyle = banG;
    ctx.fillRect(ax + 4, ay + 54, aw - 8, 46);
    ctx.strokeStyle = '#8b97a4'; ctx.lineWidth = 1.5; ctx.strokeRect(ax + 4, ay + 54, aw - 8, 46);
    ctx.fillStyle = '#4f5d6b'; ctx.font = 'bold 15px ' + this.fontMain;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('資訊工程學系', ax + aw / 2, ay + 71);
    ctx.font = 'bold 10px ' + this.fontMain;
    ctx.fillStyle = '#6c7a89';
    ctx.fillText('NCU CSIE 賀 專題競賽佳績', ax + aw / 2, ay + 88);
    ctx.strokeStyle = '#3b4048'; ctx.lineWidth = 3; ctx.strokeRect(ax, ay, aw, ah);

    // 5b. 標誌性金色直書「資訊工程學系」立體大字
    const goldChars = ['資', '訊', '工', '程', '學', '系'];
    ctx.font = '900 22px ' + this.fontMain;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    goldChars.forEach((ch, i) => {
      const gy = 266 + i * 24;
      const gx = 682;
      ctx.fillStyle = '#422006'; ctx.fillText(ch, gx + 2, gy + 2);
      ctx.fillStyle = '#b45309'; ctx.fillText(ch, gx + 1, gy + 1);
      ctx.fillStyle = '#eab308'; ctx.fillText(ch, gx, gy);
      ctx.fillStyle = '#fef08a'; ctx.fillText(ch, gx - 0.6, gy - 0.8);
    });

    // 5c. 右側 3F 與 2F 深凹水平窗帶
    const drawRecessWin = (wx, wy, ww, wh, slant) => {
      ctx.save();
      ctx.fillStyle = '#181c22';
      ctx.beginPath();
      ctx.moveTo(wx, wy); ctx.lineTo(wx + ww, wy + slant);
      ctx.lineTo(wx + ww, wy + wh + slant); ctx.lineTo(wx, wy + wh);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(130,175,205,0.22)';
      ctx.beginPath();
      ctx.moveTo(wx + 8, wy + 8); ctx.lineTo(wx + ww - 8, wy + slant + 8);
      ctx.lineTo(wx + ww - 8, wy + wh + slant - 6); ctx.lineTo(wx + 8, wy + wh - 6);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#363c45'; ctx.lineWidth = 2.6;
      for (let k = 1; k < 4; k++) {
        const mx = wx + (ww * k) / 4;
        ctx.beginPath(); ctx.moveTo(mx, wy + slant * (k / 4)); ctx.lineTo(mx, wy + wh + slant * (k / 4)); ctx.stroke();
      }
      // 中間白色立柱隔斷
      ctx.fillStyle = '#cfd4da';
      ctx.fillRect(wx + ww * 0.49 - 7, wy + slant * 0.45 - 1, 14, wh + 3);
      ctx.restore();
    };
    drawRecessWin(736, 272, 168, 46, 12);
    drawRecessWin(738, 356, 168, 46, 8);
    ctx.restore();

    // 6. 1F 深色玻璃大廳、捲動藍色 LED 跑馬燈、左紅右白立柱與階梯
    ctx.save();
    ctx.fillStyle = '#12151a';
    ctx.fillRect(110, 444, 844, 102);
    // 玻璃門框反光
    ctx.strokeStyle = '#334155'; ctx.lineWidth = 2;
    for (let x = 140; x < 940; x += 48) {
      ctx.beginPath(); ctx.moveTo(x, 452); ctx.lineTo(x, 544); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(148,185,212,0.1)';
    ctx.fillRect(420, 472, 220, 72);

    // 藍色 LED 捲動跑馬燈
    const mx = 532, my = 478, mw = 132, mh = 18;
    ctx.fillStyle = '#060c18'; ctx.fillRect(mx, my, mw, mh);
    ctx.strokeStyle = '#1e3a8a'; ctx.lineWidth = 1.5; ctx.strokeRect(mx, my, mw, mh);
    ctx.save();
    ctx.beginPath(); ctx.rect(mx + 2, my + 2, mw - 4, mh - 4); ctx.clip();
    ctx.font = 'bold 11px monospace';
    ctx.fillStyle = '#38bdf8';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    const tw = Math.max(100, ctx.measureText(this.marqueeText).width);
    const off = (t * 48) % tw;
    ctx.fillText(this.marqueeText, mx - off, my + mh / 2 + 0.5);
    ctx.fillText(this.marqueeText, mx - off + tw, my + mh / 2 + 0.5);
    ctx.restore();

    // 左側經典大紅方柱
    const redP = ctx.createLinearGradient(258, 0, 304, 0);
    redP.addColorStop(0, '#7f1d1d'); redP.addColorStop(0.45, '#dc2626'); redP.addColorStop(1, '#991b1b');
    ctx.fillStyle = redP; ctx.fillRect(262, 424, 40, 124);
    ctx.strokeStyle = '#450a0a'; ctx.lineWidth = 2; ctx.strokeRect(262, 424, 40, 124);

    // 右側兩根經典白色圓柱
    const drawWhiteCol = (cx, cw) => {
      const g = ctx.createLinearGradient(cx, 0, cx + cw, 0);
      g.addColorStop(0, '#9aa1aa'); g.addColorStop(0.38, '#eef1f4'); g.addColorStop(0.78, '#cfd4db'); g.addColorStop(1, '#858c96');
      ctx.fillStyle = g; ctx.fillRect(cx, 444, cw, 104);
      ctx.fillStyle = '#6c737d'; ctx.fillRect(cx - 2, 540, cw + 4, 8);
    };
    drawWhiteCol(696, 44);
    drawWhiteCol(896, 38);

    // 大廳寬敞階梯
    ctx.fillStyle = '#a3a8ae'; ctx.fillRect(108, 542, W - 108, 7);
    ctx.fillStyle = '#737880'; ctx.fillRect(108, 549, W - 108, 4);
    ctx.fillStyle = '#b9bdc2'; ctx.fillRect(108, 553, W - 108, 7);
    ctx.restore();

    // 建築外牆戰損斬痕（該回合累積）
    for (const s of this.scars) {
      ctx.save();
      ctx.translate(s.x, s.y); ctx.rotate(s.ang);
      ctx.strokeStyle = '#09090b'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(-s.len / 2, 0); ctx.lineTo(s.len / 2, 0); ctx.stroke();
      ctx.strokeStyle = s.color; ctx.lineWidth = 2; ctx.globalAlpha = 0.72;
      ctx.beginPath(); ctx.moveTo(-s.len * 0.45, 0); ctx.lineTo(s.len * 0.45, 0); ctx.stroke();
      ctx.restore();
    }

    // 7. 米白人行廣場與深灰柏油戰鬥路面
    const walkG = ctx.createLinearGradient(0, 560, 0, 606);
    walkG.addColorStop(0, '#d2c8b4'); walkG.addColorStop(1, '#b8ae99');
    ctx.fillStyle = walkG; ctx.fillRect(0, 560, W, 46);
    ctx.fillStyle = '#5c584e'; ctx.fillRect(0, 602, W, 6); // 緣石

    const roadG = ctx.createLinearGradient(0, 608, 0, H);
    roadG.addColorStop(0, '#5a5f66'); roadG.addColorStop(0.45, '#43484e'); roadG.addColorStop(1, '#2a2d32');
    ctx.fillStyle = roadG; ctx.fillRect(0, 608, W, H - 608);

    // 透視伸縮縫（微弱）
    ctx.strokeStyle = 'rgba(20,22,26,0.28)'; ctx.lineWidth = 2;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath(); ctx.moveTo(W / 2 + i * 190, 608); ctx.lineTo(W / 2 + i * 310, H); ctx.stroke();
    }
    // 右下黃色網狀線
    ctx.save();
    ctx.strokeStyle = 'rgba(234,179,8,0.58)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(1010, H); ctx.lineTo(1070, 668); ctx.lineTo(W, 668); ctx.stroke();
    for (let x = 1045; x < W + 60; x += 38) {
      ctx.beginPath(); ctx.moveTo(x, H); ctx.lineTo(x + 36, 668); ctx.stroke();
    }
    ctx.restore();

    // 8. 左側茂密大樹與整排學生腳踏車
    ctx.save();
    ctx.fillStyle = '#3b2b1e';
    ctx.fillRect(102, 412, 26, 152);
    ctx.beginPath(); ctx.moveTo(114, 445); ctx.lineTo(175, 378); ctx.lineTo(186, 386); ctx.lineTo(126, 456); ctx.fill();
    for (const p of this.treePuffs) {
      const sway = Math.sin(t * 1.4 + p.x * 0.02) * 2.2;
      ctx.fillStyle = p.tone < 0.35 ? '#264219' : p.tone < 0.72 ? '#3f6d24' : '#659835';
      ctx.beginPath(); ctx.arc(p.x + sway, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
    // 腳踏車列
    for (let i = 0; i < 7; i++) {
      const bx = 26 + i * 54, by = 556;
      ctx.strokeStyle = i % 2 === 0 ? '#1f2937' : '#334155'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(bx, by, 13, 0, Math.PI * 2); ctx.arc(bx + 32, by, 13, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = ['#94a3b8', '#ef4444', '#38bdf8', '#e5e7eb', '#f59e0b'][i % 5]; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(bx, by); ctx.lineTo(bx + 14, by - 14); ctx.lineTo(bx + 28, by - 14);
      ctx.lineTo(bx + 15, by); ctx.closePath();
      ctx.moveTo(bx + 28, by - 14); ctx.lineTo(bx + 32, by);
      ctx.moveTo(bx + 25, by - 20); ctx.lineTo(bx + 32, by - 20);
      ctx.stroke();
    }
    // 最右側點綴綠葉
    ctx.fillStyle = '#355c20';
    ctx.beginPath(); ctx.arc(W - 8, 368, 56, 0, Math.PI * 2); ctx.arc(W - 36, 405, 42, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // 9. 中央雙頭方形路燈、警示立牌、右側反射鏡與石柱車阻
    // 雙頭路燈
    ctx.fillStyle = '#3f454e'; ctx.fillRect(584, 412, 7, 178);
    ctx.fillRect(568, 412, 39, 5);
    ctx.fillStyle = '#fef3c7'; ctx.fillRect(564, 394, 17, 18); ctx.fillRect(594, 394, 17, 18);
    ctx.strokeStyle = '#1f242b'; ctx.lineWidth = 2;
    ctx.strokeRect(564, 394, 17, 18); ctx.strokeRect(594, 394, 17, 18);
    // 柔和暖光暈
    ctx.fillStyle = 'rgba(254,240,138,0.16)';
    ctx.beginPath(); ctx.arc(587, 403, 38, 0, Math.PI * 2); ctx.fill();

    // 紅白直立警示牌
    const drawSign = (x, y, text) => {
      ctx.fillStyle = '#334155'; ctx.fillRect(x - 2.5, y - 132, 5, 132);
      ctx.fillStyle = '#f8fafc'; ctx.fillRect(x - 12, y - 116, 24, 96);
      ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 2.6; ctx.strokeRect(x - 12, y - 116, 24, 96);
      ctx.fillStyle = '#b91c1c'; ctx.font = '900 12px ' + this.fontMain;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (let i = 0; i < text.length; i++) ctx.fillText(text[i], x, y - 103 + i * 14.5);
    };
    drawSign(332, 608, '注意右側來車');
    ctx.fillStyle = '#b91c1c'; ctx.fillRect(344, 430, 12, 22);
    drawSign(1174, 608, '注意左右來車');

    // 右側圓形道路反射鏡
    ctx.save();
    const mrx = 1170, mry = 456;
    const mg = ctx.createRadialGradient(mrx - 8, mry - 8, 4, mrx, mry, 32);
    mg.addColorStop(0, '#cbd5e1'); mg.addColorStop(0.55, '#64748b'); mg.addColorStop(1, '#1e293b');
    ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(mrx, mry, 31, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#c2410c'; ctx.lineWidth = 3.5; ctx.stroke();
    ctx.strokeStyle = '#141318'; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();

    // 花崗石車阻柱（含藍白告示）
    [136, 268, 540, 686, 842, 1020].forEach((bx, i) => {
      ctx.fillStyle = '#9ca3af'; ctx.fillRect(bx - 12, 578, 24, 28);
      ctx.fillStyle = '#6b7280'; ctx.fillRect(bx - 13, 576, 26, 6);
      ctx.strokeStyle = '#1f2937'; ctx.lineWidth = 1.6; ctx.strokeRect(bx - 12, 578, 24, 28);
      if (i >= 2) {
        ctx.fillStyle = '#eff6ff'; ctx.fillRect(bx - 8, 585, 16, 16);
        ctx.fillStyle = '#2563eb'; ctx.fillRect(bx - 6, 587, 12, 4);
      }
    });

    // 輕微戰鬥對比壓暗（確保兩位角色與作畫特效清晰銳利）
    const scrim = ctx.createLinearGradient(0, 320, 0, 620);
    scrim.addColorStop(0, 'rgba(20,19,24,0.0)');
    scrim.addColorStop(0.65, anyAwaken ? 'rgba(10,12,20,0.34)' : 'rgba(20,19,24,0.18)');
    scrim.addColorStop(1, 'rgba(20,19,24,0.28)');
    ctx.fillStyle = scrim; ctx.fillRect(0, 320, W, 300);

    // 10. 飄落葉片
    ctx.fillStyle = anyAwaken ? (skyGold && !skyRed && !skyBlue && !skyGreen && !skyPurple ? 'rgba(254,240,138,0.82)' : skyPurple && !skyRed && !skyBlue && !skyGreen ? 'rgba(216,180,254,0.78)' : skyGreen && !skyRed && !skyBlue ? 'rgba(110,231,183,0.72)' : 'rgba(251,146,60,0.65)') : 'rgba(101,152,53,0.72)';
    for (const lf of this.leaves) {
      lf.x += lf.vx * 0.016; lf.y += lf.vy * 0.016; lf.a += lf.va * 0.016;
      if (lf.x > W + 20 || lf.y > 610) { lf.x = rand(-40, W * 0.7); lf.y = rand(60, 260); }
      ctx.save(); ctx.translate(lf.x, lf.y); ctx.rotate(lf.a);
      ctx.beginPath(); ctx.ellipse(0, 0, lf.sz, lf.sz * 0.42, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }
}
