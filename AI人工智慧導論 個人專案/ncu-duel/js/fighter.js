/* ========================================================================
   5. 2-Bone IK 動漫角色建模、頭像與流暢動作系統（升級作畫版）
   ======================================================================== */

const FIGHTER_INK = '#141318';

/* 追蹤標準膠囊體路徑（修正 arc 方向為 anticlockwise=true，使兩端向外圓滑凸出） */
function traceCapsule(ctx, x1, y1, x2, y2, r1, r2) {
  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 0.001) {
    ctx.beginPath();
    ctx.arc(x1, y1, Math.max(r1, r2), 0, Math.PI * 2);
    ctx.closePath();
    return;
  }
  const nx = -dy / len, ny = dx / len;
  const aOut = Math.atan2(ny, nx);
  const aIn = Math.atan2(-ny, -nx);
  ctx.beginPath();
  ctx.moveTo(x1 + nx * r1, y1 + ny * r1);
  ctx.lineTo(x2 + nx * r2, y2 + ny * r2);
  ctx.arc(x2, y2, r2, aOut, aIn, true);
  ctx.lineTo(x1 - nx * r1, y1 - ny * r1);
  ctx.arc(x1, y1, r1, aIn, aOut, true);
  ctx.closePath();
}

/* 單段體積四肢（保留全域接口供外部或特效呼叫） */
function drawLimb(ctx, x1, y1, x2, y2, r1, r2, fill, shade, silhouette = null) {
  traceCapsule(ctx, x1, y1, x2, y2, r1, r2);
  if (silhouette) {
    ctx.fillStyle = silhouette;
    ctx.fill();
    return;
  }
  ctx.fillStyle = fill;
  ctx.fill();

  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  const side = (nx * -0.65 + ny * 0.76) >= 0 ? 1 : -1;
  const snx = nx * side, sny = ny * side;

  ctx.save();
  ctx.clip();
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x2 + snx * (r2 + 6), y2 + sny * (r2 + 6));
  ctx.lineTo(x1 + snx * (r1 + 6), y1 + sny * (r1 + 6));
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = FIGHTER_INK;
  ctx.lineWidth = 2.5;
  ctx.stroke();
}

/* 無縫雙段賽璐珞四肢（先統一畫外層墨線剪影，再依固定光源填色與陰影，消除關節黑圈） */
function drawLimbChain(ctx, rx, ry, jx, jy, ex, ey, r0, r1, r2, opts) {
  const {
    fill1, shade1, hi1 = null,
    fill2 = fill1, shade2 = shade1, hi2 = hi1,
    inkW = 2.6,
    cuffColor = null, cuffLen = 0,
    creaseSide = 1,
    silhouette = null
  } = opts;

  if (silhouette) {
    ctx.fillStyle = silhouette;
    traceCapsule(ctx, rx, ry, jx, jy, r0 + 0.8, r1 + 0.8);
    ctx.fill();
    traceCapsule(ctx, jx, jy, ex, ey, r1 + 0.8, r2 + 0.8);
    ctx.fill();
    return;
  }

  // Pass 1：統一外層粗黑墨線（覆蓋兩段與關節）
  ctx.fillStyle = FIGHTER_INK;
  traceCapsule(ctx, rx, ry, jx, jy, r0 + inkW, r1 + inkW);
  ctx.fill();
  traceCapsule(ctx, jx, jy, ex, ey, r1 + inkW, r2 + inkW);
  ctx.fill();

  // Pass 2：固定前上方光源（陰影落在後下方 -0.65, +0.76）的硬邊賽璐珞填色
  const fillSeg = (x1, y1, x2, y2, ra, rb, base, sh, hi) => {
    const dx = x2 - x1, dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    const side = (nx * -0.65 + ny * 0.76) >= 0 ? 1 : -1;
    const snx = nx * side, sny = ny * side;

    traceCapsule(ctx, x1, y1, x2, y2, ra, rb);
    ctx.fillStyle = base;
    ctx.fill();

    ctx.save();
    ctx.clip();
    // 後下方硬邊陰影
    ctx.fillStyle = sh;
    ctx.beginPath();
    ctx.moveTo(x1 + snx * (ra * 0.14), y1 + sny * (ra * 0.14));
    ctx.lineTo(x2 + snx * (rb * 0.14), y2 + sny * (rb * 0.14));
    ctx.lineTo(x2 + snx * (rb + 8), y2 + sny * (rb + 8));
    ctx.lineTo(x1 + snx * (ra + 8), y1 + sny * (ra + 8));
    ctx.closePath();
    ctx.fill();

    // 前上方細亮緣
    if (hi) {
      ctx.strokeStyle = hi;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(x1 - snx * (ra * 0.7), y1 - sny * (ra * 0.7));
      ctx.lineTo(x2 - snx * (rb * 0.7), y2 - sny * (rb * 0.7));
      ctx.stroke();
    }
    ctx.restore();
  };

  fillSeg(rx, ry, jx, jy, r0, r1, fill1, shade1, hi1);
  fillSeg(jx, jy, ex, ey, r1, r2, fill2, shade2, hi2);

  // Pass 3：袖口收邊
  if (cuffColor && cuffLen > 0) {
    const dx = ex - jx, dy = ey - jy;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len;
    const nx = -uy, ny = ux;
    const cx = ex - ux * cuffLen, cy = ey - uy * cuffLen;
    const rc = lerp(r1, r2, clamp(1 - cuffLen / len, 0, 1)) + 0.5;
    ctx.save();
    ctx.fillStyle = cuffColor;
    ctx.beginPath();
    ctx.moveTo(cx + nx * rc, cy + ny * rc);
    ctx.lineTo(ex + nx * (r2 + 0.4), ey + ny * (r2 + 0.4));
    ctx.lineTo(ex - nx * (r2 + 0.4), ey - ny * (r2 + 0.4));
    ctx.lineTo(cx - nx * rc, cy - ny * rc);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = FIGHTER_INK;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(cx + nx * rc, cy + ny * rc);
    ctx.lineTo(cx - nx * rc, cy - ny * rc);
    ctx.stroke();
    ctx.restore();
  }

  // Pass 4：關節內側俐落漫畫衣摺短線（依彎曲程度出現）
  const v1x = rx - jx, v1y = ry - jy;
  const v2x = ex - jx, v2y = ey - jy;
  const l1 = Math.hypot(v1x, v1y) || 1;
  const l2 = Math.hypot(v2x, v2y) || 1;
  const dot = clamp((v1x * v2x + v1y * v2y) / (l1 * l2), -1, 1);
  if (dot > -0.92) {
    const bx = v1x / l1 + v2x / l2;
    const by = v1y / l1 + v2y / l2;
    const bl = Math.hypot(bx, by) || 1;
    const ix = (bx / bl) * creaseSide;
    const iy = (by / bl) * creaseSide;
    const px = -iy, py = ix;
    ctx.strokeStyle = 'rgba(20, 19, 24, 0.7)';
    ctx.lineWidth = 1.65;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(jx + ix * (r1 * 0.2), jy + iy * (r1 * 0.2));
    ctx.lineTo(jx + ix * (r1 * 0.9) + px * 2.5, jy + iy * (r1 * 0.9) + py * 2.5);
    ctx.moveTo(jx + ix * (r1 * 0.45) - px * 2.8, jy + iy * (r1 * 0.45) - py * 2.8);
    ctx.lineTo(jx + ix * (r1 * 0.86) - px * 1.0, jy + iy * (r1 * 0.86) - py * 1.0);
    ctx.stroke();
  }
}

/* 輔助：繪製角色前髮路徑（供正常渲染與剪影共用） */
function traceFrontHair(ctx, id, sway) {
  ctx.beginPath();
  if (id === 0) {
    // 林陽：俐落有層次的微亂熱血棕短髮＋呆毛
    ctx.moveTo(-17.5, -3);
    ctx.quadraticCurveTo(-21, -18, -8, -25.5);
    ctx.quadraticCurveTo(-2, -28.5, 4, -26.5);
    ctx.quadraticCurveTo(8 + sway * 1.6, -32.5, 11.5 + sway * 2.4, -27.5);
    ctx.quadraticCurveTo(10, -25.5, 8.5, -24.5);
    ctx.quadraticCurveTo(18.5 + sway * 1.4, -22, 18, -11.5);
    ctx.quadraticCurveTo(20 + sway * 1.8, -7, 15.8, -5.5);
    ctx.lineTo(13.5, -10.5);
    ctx.quadraticCurveTo(13.2, -4.5, 9.8, -2.2);
    ctx.quadraticCurveTo(8.5, -6.5, 6.4, -10.2);
    ctx.quadraticCurveTo(4.2, -3.5, 0.6, -1.8);
    ctx.quadraticCurveTo(-0.5, -7.2, -2.8, -10.8);
    ctx.quadraticCurveTo(-6.2, -4.2, -9.8, -2.0);
    ctx.quadraticCurveTo(-11.2, -6.2, -12.6, -9.0);
    ctx.quadraticCurveTo(-13.8, -1.5, -12.2, 4.5);
    ctx.quadraticCurveTo(-16.2, 1.5, -17.5, -3);
    ctx.closePath();
  } else if (id === 2) {
    // 阿明：灑脫不羈的凌亂遊俠長短髮（前額碎瀏海隨風微揚）
    ctx.moveTo(-18.5, -2);
    ctx.quadraticCurveTo(-22, -19, -7, -26.5);
    ctx.quadraticCurveTo(3, -30, 14, -22.5);
    ctx.quadraticCurveTo(20 + sway * 1.5, -17, 18.2, -9.5);
    ctx.lineTo(14.5, -12.5);
    ctx.quadraticCurveTo(15.2 + sway * 1.2, -5.2, 11.2, -2.0);
    ctx.lineTo(8.8, -9.8);
    ctx.quadraticCurveTo(6.2, -2.8, 1.8, -1.0);
    ctx.lineTo(-1.0, -9.5);
    ctx.quadraticCurveTo(-4.8, -2.4, -9.2, -0.5);
    ctx.lineTo(-11.2, -8.2);
    ctx.quadraticCurveTo(-14.2, 0.5, -11.5, 7.2);
    ctx.quadraticCurveTo(-16.8, 3.2, -18.5, -2);
    ctx.closePath();
  } else if (id === 3) {
    // 陳童：冷霧銀白中長碎髮（微斜瀏海帶陰鬱靈氣，兩側較長垂鬢）
    ctx.moveTo(-19, -2);
    ctx.quadraticCurveTo(-22.5, -20, -6.5, -27);
    ctx.quadraticCurveTo(5, -30, 15.5, -22);
    ctx.quadraticCurveTo(20.5 + sway * 1.4, -15, 17.5, -8.5);
    ctx.lineTo(13.8, -12.2);
    ctx.quadraticCurveTo(15.0 + sway * 1.2, -3.2, 11.8, 1.5);
    ctx.quadraticCurveTo(10.0, -5.5, 7.6, -10.0);
    ctx.quadraticCurveTo(5.2, -2.5, 1.2, -0.5);
    ctx.lineTo(-1.2, -9.8);
    ctx.quadraticCurveTo(-5.2, -2.2, -9.6, 0.8);
    ctx.lineTo(-11.4, -7.8);
    ctx.quadraticCurveTo(-15.2, 3.0, -10.8, 12.2);
    ctx.quadraticCurveTo(-17.8, 6.2, -19, -2);
    ctx.closePath();
  } else if (id === 4) {
    // 光明：得道高僧剃度光頭，無前髮
    return;
  } else {
    // 陸鋒：冷酷銳利旁分暗色短髮
    ctx.moveTo(-18.5, -4);
    ctx.quadraticCurveTo(-21, -20, -6, -26.5);
    ctx.quadraticCurveTo(7, -29.5, 16.5, -20.5);
    ctx.quadraticCurveTo(20, -15.5, 16.8, -9.5);
    ctx.lineTo(13.2, -13.5);
    ctx.quadraticCurveTo(13.6, -6.8, 10.2, -2.8);
    ctx.quadraticCurveTo(7.8, -8.5, 4.8, -12.8);
    ctx.quadraticCurveTo(3.2, -5.8, -0.8, -1.5);
    ctx.quadraticCurveTo(-2.6, -8.2, -5.4, -13.2);
    ctx.quadraticCurveTo(-9.2, -7.5, -11.8, -4.2);
    ctx.quadraticCurveTo(-13.2, 0.8, -11.4, 5.8);
    ctx.quadraticCurveTo(-16.2, 1.8, -18.5, -4);
    ctx.closePath();
  }
}

/* 共用精細動漫頭像繪製（戰場角色、HUD 頭像、大招特寫共用） */
function drawHead(ctx, ch, expr = 'idle', hairSway = 0, scale = 1, eyeFlash = false, silhouette = null, showNeck = true, skipDynamicBackHair = false) {
  ctx.save();
  ctx.scale(scale, scale);

  const sway = clamp(hairSway, -1.5, 1.5);
  const drawFacePath = () => {
    ctx.beginPath();
    ctx.moveTo(-11.5, -12.5);
    ctx.lineTo(12.2, -11.8);
    ctx.quadraticCurveTo(15.6, -2.5, 14.2, 6.2);
    ctx.quadraticCurveTo(13.2, 11.2, 8.2, 15.8);
    ctx.quadraticCurveTo(5.8, 17.6, 3.2, 17.0);
    ctx.quadraticCurveTo(-4.8, 15.0, -10.2, 7.6);
    ctx.quadraticCurveTo(-12.2, 2.0, -11.5, -12.5);
    ctx.closePath();
  };

  if (silhouette) {
    ctx.fillStyle = silhouette;
    ctx.beginPath();
    ctx.ellipse(-5, -6, 18, 18.5, -0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    if (ch.id === 2 && !skipDynamicBackHair) {
      ctx.moveTo(-15, -16);
      ctx.quadraticCurveTo(-30 - sway * 6, -24, -40 - sway * 9, -2);
      ctx.quadraticCurveTo(-29 - sway * 5, 4, -15, -6);
    } else if (ch.id === 3 && !skipDynamicBackHair) {
      ctx.moveTo(-16, -8);
      ctx.quadraticCurveTo(-28 - sway * 5, 4, -22 - sway * 7, 22);
      ctx.lineTo(-12, 14);
    } else if (ch.id !== 2 && ch.id !== 3 && ch.id !== 4) {
      ctx.moveTo(-17, -4);
      ctx.lineTo(-24 - sway * 4, ch.id === 0 ? 7 : -2);
      ctx.lineTo(-14, 11);
    }
    ctx.closePath();
    ctx.fill();
    drawFacePath();
    ctx.fill();
    if (ch.id !== 4) {
      traceFrontHair(ctx, ch.id, sway);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  // 1. 脖子（HUD 頭像與大招特寫顯示，戰場本體由軀幹層負責避免蓋住領帶）
  if (showNeck) {
    ctx.fillStyle = ch.skin;
    ctx.beginPath();
    ctx.moveTo(-6.8, 10.5);
    ctx.lineTo(4.2, 11.5);
    ctx.lineTo(3.4, 24.5);
    ctx.lineTo(-7.8, 24.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = ch.skinSh;
    ctx.beginPath();
    ctx.moveTo(-6.8, 10.5);
    ctx.lineTo(4.2, 11.5);
    ctx.lineTo(2.4, 19.2);
    ctx.quadraticCurveTo(-3.2, 18.2, -7.2, 15.8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = FIGHTER_INK;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-6.8, 12); ctx.lineTo(-7.6, 23.5);
    ctx.moveTo(3.8, 14.5); ctx.lineTo(3.3, 23.5);
    ctx.stroke();
  }

  // 2. 後髮與飛揚髮尾（光明為剃度光頭，改用圓潤膚色後腦勺）
  ctx.fillStyle = ch.id === 4 ? ch.skin : ch.hair;
  ctx.beginPath();
  ctx.ellipse(ch.id === 4 ? -3.2 : -4.8, ch.id === 4 ? -7.2 : -6.5, ch.id === 4 ? 17.6 : 17.8, ch.id === 4 ? 18.6 : 18.2, -0.12, 0, Math.PI * 2);
  if (ch.id === 0) {
    ctx.moveTo(-17.5, -3);
    ctx.quadraticCurveTo(-24 - sway * 3.5, 2, -23.5 - sway * 4.5, 9.5);
    ctx.quadraticCurveTo(-17.5, 11, -13.5, 10.5);
    ctx.moveTo(-14, 6);
    ctx.lineTo(-18.5 - sway * 3, 14.5);
    ctx.lineTo(-9.5, 12.2);
  } else if (ch.id === 2) {
    if (!skipDynamicBackHair) {
    // 逍遙劍客高束長馬尾（隨風飛揚，展現俐落俊朗輪廓；頭像／特寫用）
    ctx.moveTo(-14, -15);
    ctx.quadraticCurveTo(-28 - sway * 5.5, -24 - sway * 2.0, -39 - sway * 8.5, -6);
    ctx.quadraticCurveTo(-31 - sway * 5.5, -4, -24 - sway * 4, -8);
    ctx.quadraticCurveTo(-32 - sway * 7, 4, -37 - sway * 9.5, 17);
    ctx.quadraticCurveTo(-26 - sway * 5, 13, -19 - sway * 3.5, 3);
    ctx.quadraticCurveTo(-20 - sway * 3, 12, -16, 17);
    ctx.lineTo(-11, 11);
    }
  } else if (ch.id === 3) {
    if (!skipDynamicBackHair) {
      ctx.moveTo(-17, -10);
      ctx.quadraticCurveTo(-27 - sway * 4.5, 0, -24 - sway * 6.5, 20);
      ctx.lineTo(-15, 16);
      ctx.lineTo(-18 - sway * 4, 24);
      ctx.lineTo(-9, 17);
    }
  } else if (ch.id === 4) {
    // 剃度光頭無後髮尾
  } else {
    ctx.moveTo(-18, -11);
    ctx.quadraticCurveTo(-25.5 - sway * 3.5, -8, -24.5 - sway * 4, -1.5);
    ctx.lineTo(-15.5, 4.5);
    ctx.moveTo(-15.5, 3);
    ctx.lineTo(-20.5 - sway * 3, 10.5);
    ctx.lineTo(-10.5, 10.8);
  }
  ctx.fill();
  ctx.strokeStyle = FIGHTER_INK;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // 阿明：高馬尾暗紅束髮絲帶與雙飄尾（戰場上由動態布料引擎繪製）
  if (ch.id === 2 && !skipDynamicBackHair) {
    const rib = ch.hairRibbon || '#b91c1c';
    ctx.fillStyle = rib;
    ctx.beginPath();
    ctx.moveTo(-16, -15);
    ctx.quadraticCurveTo(-29 - sway * 6, -19, -41 - sway * 10, -10);
    ctx.lineTo(-39 - sway * 9.5, -6.2);
    ctx.quadraticCurveTo(-27 - sway * 5, -14.5, -15.5, -11.8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = FIGHTER_INK; ctx.lineWidth = 1.5; ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-16.5, -12.5);
    ctx.quadraticCurveTo(-27 - sway * 5.5, -7, -34 - sway * 8.5, 4);
    ctx.lineTo(-30.5 - sway * 7.8, 5.2);
    ctx.quadraticCurveTo(-24 - sway * 4.5, -4.5, -15, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 束髮結
    ctx.beginPath();
    ctx.ellipse(-15.5, -13.5, 3.6, 4.8, -0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // 3. 臉部 3/4 輪廓
  drawFacePath();
  ctx.fillStyle = ch.skin;
  ctx.fill();

  ctx.save();
  ctx.clip();
  ctx.fillStyle = ch.skinSh;
  ctx.beginPath();
  ctx.moveTo(-12, -10);
  ctx.lineTo(-6.2, -6);
  ctx.lineTo(-4.8, 5.5);
  ctx.quadraticCurveTo(-1.0, 12.2, 8.8, 14.8);
  ctx.lineTo(4.0, 18.5);
  ctx.lineTo(-13, 12);
  ctx.closePath();
  ctx.fill();

  // 瀏海額頭投影（光頭高僧略過）
  if (ch.id !== 4) {
  ctx.fillStyle = 'rgba(120, 72, 48, 0.18)';
  ctx.beginPath();
  ctx.moveTo(-12, -12);
  ctx.lineTo(14, -11);
  ctx.lineTo(13, -3.5);
  ctx.lineTo(8.5, -5.5);
  ctx.lineTo(4.5, -2.5);
  ctx.lineTo(0, -5.2);
  ctx.lineTo(-5, -2.2);
  ctx.lineTo(-11, -4.5);
  ctx.closePath();
  ctx.fill();
  }

  // 臉頰微淡光暈
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.beginPath();
  ctx.ellipse(9.5, 3.8, 2.8, 4.2, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (ch.id === 4) {
    // 光明：圓潤光頭無縫銜接與頭頂柔和佛光反光
    ctx.fillStyle = ch.skin;
    ctx.beginPath(); ctx.ellipse(-1.2, -10.2, 14.8, 12.6, -0.08, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = ch.skinSh;
    ctx.beginPath(); ctx.ellipse(-13.8, -8.5, 6.2, 13.0, -0.22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255, 250, 235, 0.42)';
    ctx.beginPath(); ctx.ellipse(1.5, -18.5, 7.2, 3.0, 0.22, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = FIGHTER_INK; ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(12.2, -11.8);
    ctx.quadraticCurveTo(15.6, -2.5, 14.2, 6.2);
    ctx.quadraticCurveTo(13.2, 11.2, 8.2, 15.8);
    ctx.quadraticCurveTo(5.8, 17.6, 3.2, 17.0);
    ctx.quadraticCurveTo(-4.8, 15.0, -10.2, 7.6);
    ctx.stroke();
  } else {
    drawFacePath();
    ctx.strokeStyle = FIGHTER_INK;
    ctx.lineWidth = 2.1;
    ctx.stroke();
  }

  // 4. 耳朵
  ctx.fillStyle = ch.skin;
  ctx.beginPath();
  ctx.ellipse(-10.8, ch.id === 4 ? 3.4 : 2.2, ch.id === 4 ? 3.5 : 3.1, ch.id === 4 ? 6.6 : 4.8, -0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = FIGHTER_INK;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.strokeStyle = ch.skinSh;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(-10.6, 2.4, 1.5, -1.1, 1.2);
  ctx.stroke();

  // 5. 動漫風格眉眼表情
  const angry = expr === 'atk' || expr === 'ult' || expr === 'block';
  const hurt = expr === 'hit' || expr === 'ko';
  const irisColor = ch.id === 0 ? '#6e3f22' : (ch.id === 2 ? '#4d4637' : ch.id === 3 ? '#9333ea' : ch.id === 4 ? '#d97706' : '#254a78');
  const irisDark = ch.id === 0 ? '#2f190c' : (ch.id === 2 ? '#1c1914' : ch.id === 3 ? '#2e1065' : ch.id === 4 ? '#78350f' : '#0f1c30');

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (hurt) {
    ctx.strokeStyle = FIGHTER_INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-2.4, -3.2); ctx.lineTo(2.8, -0.2); ctx.lineTo(-2.4, 2.8);
    ctx.moveTo(12.8, -3.2); ctx.lineTo(8.2, -0.2); ctx.lineTo(12.8, 2.8);
    ctx.stroke();
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(-3.2, -6.2); ctx.lineTo(2.8, -4.6);
    ctx.moveTo(13.0, -6.2); ctx.lineTo(8.2, -4.6);
    ctx.stroke();
  } else {
    const drawAnimeEye = (ex, ey, w, h, isNear) => {
      const topSlope = angry ? (isNear ? 1.1 : -1.0) : (expr === 'win' ? -0.3 : 0.2);
      const squint = angry ? 0.78 : (ch.id === 1 ? 0.84 : (ch.id === 2 ? 0.88 : 1.0));
      const eh = h * squint;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(ex - w * 0.5, ey - eh * 0.45 - topSlope);
      ctx.quadraticCurveTo(ex, ey - eh * 0.72, ex + w * 0.5, ey - eh * 0.4 + topSlope);
      ctx.lineTo(ex + w * 0.4, ey + eh * 0.52);
      ctx.quadraticCurveTo(ex, ey + eh * 0.62, ex - w * 0.42, ey + eh * 0.46);
      ctx.closePath();
      ctx.fillStyle = '#ffffff';
      ctx.fill();

      ctx.clip();
      const px = ex + 0.55;
      const py = ey + 0.1;
      const ir = Math.min(w, h) * 0.44;
      ctx.fillStyle = eyeFlash ? ENERGY[ch.palId ?? ch.id].hot : irisColor;
      ctx.beginPath();
      ctx.ellipse(px, py, ir * 0.92, ir * 1.1, 0, 0, Math.PI * 2);
      ctx.fill();
      if (!eyeFlash) {
        ctx.fillStyle = irisDark;
        ctx.beginPath();
        ctx.arc(px, py - 0.3, ir * 0.52, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(px - ir * 0.36, py - ir * 0.42, 0.95, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = FIGHTER_INK;
      ctx.lineWidth = isNear ? 2.15 : 1.9;
      ctx.beginPath();
      ctx.moveTo(ex - w * 0.56, ey - eh * 0.42 - topSlope);
      ctx.quadraticCurveTo(ex, ey - eh * 0.78, ex + w * 0.54, ey - eh * 0.38 + topSlope);
      ctx.stroke();

      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(ex - w * 0.32, ey + eh * 0.48);
      ctx.lineTo(ex + w * 0.34, ey + eh * 0.52);
      ctx.stroke();
    };

    drawAnimeEye(0.8, 0.2, 6.2, 4.1, true);
    drawAnimeEye(10.4, 0.3, 4.9, 3.9, false);

    ctx.strokeStyle = ch.hair;
    ctx.lineWidth = 2.05;
    ctx.beginPath();
    if (angry) {
      ctx.moveTo(-3.2, -5.6); ctx.lineTo(3.8, -3.1);
      ctx.moveTo(13.2, -5.4); ctx.lineTo(7.8, -3.1);
    } else if (expr === 'win') {
      ctx.moveTo(-3.0, -5.6); ctx.quadraticCurveTo(0.8, -7.2, 4.0, -4.8);
      ctx.moveTo(7.8, -4.8); ctx.quadraticCurveTo(10.5, -6.8, 13.2, -5.4);
    } else {
      ctx.moveTo(-2.8, -4.8); ctx.lineTo(3.8, -4.2);
      ctx.moveTo(8.0, -4.2); ctx.lineTo(13.0, -4.7);
    }
    ctx.stroke();

    if (eyeFlash) {
      ctx.save();
      ctx.fillStyle = ENERGY[ch.palId ?? ch.id].core;
      ctx.beginPath();
      ctx.moveTo(1.2, -7.5); ctx.lineTo(2.1, -0.5); ctx.lineTo(10.5, 0.2); ctx.lineTo(2.1, 0.9);
      ctx.lineTo(1.2, 8.2); ctx.lineTo(0.3, 0.9); ctx.lineTo(-7.2, 0.2); ctx.lineTo(0.3, -0.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  // 6. 鼻樑與鼻影
  ctx.strokeStyle = FIGHTER_INK;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(7.4, 2.8);
  ctx.lineTo(8.5, 6.0);
  ctx.lineTo(7.2, 6.4);
  ctx.stroke();

  // 7. 嘴巴
  ctx.strokeStyle = FIGHTER_INK;
  ctx.lineWidth = 1.85;
  ctx.beginPath();
  if (expr === 'ult' || expr === 'atk') {
    ctx.fillStyle = '#7f1d1d';
    ctx.moveTo(2.2, 9.6);
    ctx.lineTo(9.8, 9.0);
    ctx.quadraticCurveTo(9.4, 13.8, 5.8, 13.8);
    ctx.quadraticCurveTo(2.6, 13.6, 2.2, 9.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(3.2, 9.7, 5.6, 1.5);
  } else if (hurt) {
    ctx.fillStyle = '#7f1d1d';
    ctx.ellipse(5.8, 11.4, 3.0, 2.3, 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (expr === 'win') {
    ctx.moveTo(2.6, 10.2);
    ctx.quadraticCurveTo(6.4, 12.8, 10.2, 9.2);
    ctx.stroke();
  } else if (expr === 'block') {
    ctx.moveTo(2.4, 10.8); ctx.lineTo(8.8, 10.4);
    ctx.stroke();
  } else if (ch.id === 4) {
    // 得道高僧慈悲從容微笑
    ctx.moveTo(2.8, 10.6);
    ctx.quadraticCurveTo(6.5, 12.6, 10.2, 10.0);
    ctx.stroke();
  } else if (ch.id === 3) {
    // 御鬼師冷淡邪氣淺笑
    ctx.moveTo(2.4, 11.2);
    ctx.quadraticCurveTo(6.6, 11.4, 10.6, 8.8);
    ctx.stroke();
  } else if (ch.id === 2) {
    // 遊俠自信微揚嘴角
    ctx.moveTo(2.8, 10.9);
    ctx.quadraticCurveTo(6.8, 11.8, 10.2, 9.4);
    ctx.stroke();
  } else {
    ctx.moveTo(3.4, 10.8);
    ctx.quadraticCurveTo(6.4, 11.2, 9.0, 10.1);
    ctx.stroke();
  }



  // 8. 林陽細半框眼鏡（具 3/4 透視感與俐落斜反光）
  if (ch.glasses) {
    ctx.save();
    ctx.fillStyle = eyeFlash ? 'rgba(253, 224, 71, 0.30)' : 'rgba(226, 242, 255, 0.24)';
    ctx.beginPath();
    ctx.moveTo(-3.4, -2.5); ctx.lineTo(4.8, -2.3); ctx.lineTo(4.2, 3.4); ctx.lineTo(-2.8, 3.2);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(7.4, -2.3); ctx.lineTo(13.8, -2.4); ctx.lineTo(13.2, 3.2); ctx.lineTo(7.8, 3.4);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(-1.8, 2.1); ctx.lineTo(1.6, -1.6);
    ctx.moveTo(8.6, 2.1); ctx.lineTo(11.4, -1.5);
    ctx.stroke();

    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 1.45;
    ctx.beginPath();
    ctx.moveTo(-3.8, -2.5); ctx.lineTo(5.0, -2.3);
    ctx.moveTo(7.2, -2.3); ctx.lineTo(14.0, -2.4);
    ctx.moveTo(4.8, -1.0); ctx.lineTo(7.4, -1.0);
    ctx.moveTo(-3.6, -1.8); ctx.lineTo(-10.2, 0.4);
    ctx.stroke();
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-2.8, 3.2); ctx.lineTo(4.2, 3.4);
    ctx.moveTo(7.8, 3.4); ctx.lineTo(13.2, 3.2);
    ctx.stroke();
    ctx.restore();
  }

  if (ch.id === 3) {
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(6.2, -10.2); ctx.lineTo(8.0, -7.2); ctx.lineTo(6.2, -4.2); ctx.lineTo(4.4, -7.2);
    ctx.closePath(); ctx.fill();
  }

  if (ch.id === 4) {
    // 光明：額心金色白毫／硃砂印與六點戒疤
    ctx.fillStyle = eyeFlash ? '#fef08a' : '#dc2626';
    ctx.beginPath(); ctx.arc(6.0, -7.2, 1.75, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fde047'; ctx.lineWidth = 0.7; ctx.stroke();
    ctx.fillStyle = '#8b6245';
    for (const [sx, sy] of [[0.2, -15.0], [5.4, -15.4], [10.0, -14.2], [-0.4, -19.2], [4.6, -19.6], [9.0, -18.2]]) {
      ctx.beginPath(); ctx.arc(sx, sy, 0.95, 0, Math.PI * 2); ctx.fill();
    }
  } else {
    // 9. 前髮與動漫高光帶
    traceFrontHair(ctx, ch.id, sway);
    ctx.fillStyle = ch.hair;
    ctx.fill();

    ctx.save();
    ctx.clip();
    ctx.fillStyle = ch.hairHi;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.moveTo(-13, -15.5);
    ctx.quadraticCurveTo(-5, -20.5, 2, -18.2);
    ctx.quadraticCurveTo(8, -20.2, 13.5, -14.8);
    ctx.lineTo(12, -12.6);
    ctx.quadraticCurveTo(7.2, -16.8, 1.8, -15.2);
    ctx.quadraticCurveTo(-4.8, -17.2, -11.5, -13.2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    traceFrontHair(ctx, ch.id, sway);
    ctx.strokeStyle = FIGHTER_INK;
    ctx.lineWidth = 2.15;
    ctx.stroke();
  }



  ctx.restore();
}

/* 輔助：繪製角色專屬鞋子（林陽：紅白高筒球鞋；陸鋒：俐落黑皮鞋） */
function drawShoe(ctx, ch, ex, ey, angle, isFront, silhouette) {
  ctx.save();
  ctx.translate(ex, ey);
  ctx.rotate(angle);

  const traceSneaker = () => {
    ctx.beginPath();
    ctx.moveTo(-9, -7);
    ctx.lineTo(4, -7);
    ctx.quadraticCurveTo(13, -5, 19.5, 0.5);
    ctx.quadraticCurveTo(21.5, 3, 20, 5.8);
    ctx.lineTo(-9, 5.8);
    ctx.closePath();
  };

  const traceDressShoe = () => {
    ctx.beginPath();
    ctx.moveTo(-9.5, -6.5);
    ctx.lineTo(4, -6.5);
    ctx.quadraticCurveTo(14, -4, 22, 1.8);
    ctx.quadraticCurveTo(23.5, 4.2, 21.5, 5.8);
    ctx.lineTo(4, 5.8);
    ctx.lineTo(2, 4.2);
    ctx.lineTo(-3, 4.2);
    ctx.lineTo(-3.5, 5.8);
    ctx.lineTo(-9.5, 5.8);
    ctx.closePath();
  };

  if (silhouette) {
    ctx.fillStyle = silhouette;
    if (ch.id === 0) traceSneaker(); else traceDressShoe();
    ctx.fill();
    ctx.restore();
    return;
  }

  if (ch.id === 0) {
    traceSneaker();
    ctx.fillStyle = isFront ? ch.shoe : '#cbd5e1';
    ctx.fill();

    ctx.fillStyle = isFront ? ch.shoeAcc : '#991b1b';
    ctx.beginPath();
    ctx.moveTo(-9, -6.5); ctx.lineTo(-2, -6.5); ctx.lineTo(-5, 2.5); ctx.lineTo(-9, 2.5);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, -1.5); ctx.lineTo(10, -2.5); ctx.lineTo(8, 1.5); ctx.lineTo(-1, 2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(-9, 2.6, 29, 3.2);
    ctx.fillStyle = '#334155';
    ctx.fillRect(-9, 4.8, 29, 1.4);

    traceSneaker();
    ctx.strokeStyle = FIGHTER_INK;
    ctx.lineWidth = 2.2;
    ctx.stroke();
  } else if (ch.id === 2 || ch.id === 3 || ch.id === 4) {
    // 阿明／陳童／光明：軟布靴／僧鞋配素白千層鞋底
    ctx.beginPath();
    ctx.moveTo(-9, -7); ctx.lineTo(4, -7);
    ctx.quadraticCurveTo(13.5, -4.5, 20.5, 1.4);
    ctx.quadraticCurveTo(22.2, 3.6, 20.2, 5.8);
    ctx.lineTo(-9, 5.8);
    ctx.closePath();
    ctx.fillStyle = isFront ? (ch.shoe || '#1b1f26') : '#0f1217';
    ctx.fill();
    ctx.fillStyle = isFront ? '#e5e7eb' : '#9ca3af';
    ctx.fillRect(-9, 3.2, 29.5, 2.5);
    ctx.strokeStyle = FIGHTER_INK; ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(-9, -7); ctx.lineTo(4, -7);
    ctx.quadraticCurveTo(13.5, -4.5, 20.5, 1.4);
    ctx.quadraticCurveTo(22.2, 3.6, 20.2, 5.8);
    ctx.lineTo(-9, 5.8);
    ctx.closePath();
    ctx.stroke();
    if (isFront) {
      ctx.strokeStyle = ch.shoeAcc || '#64748b';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-7, -3.5); ctx.lineTo(5, -3.5);
      ctx.stroke();
    }
  } else {
    traceDressShoe();
    ctx.fillStyle = isFront ? '#1c1f26' : '#0f1117';
    ctx.fill();
    ctx.strokeStyle = FIGHTER_INK;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    if (isFront) {
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(5, -3.6);
      ctx.quadraticCurveTo(12, -2.2, 16.5, 0.6);
      ctx.stroke();
    }
  }

  ctx.restore();
}

/* 輔助：繪製帶指節與拇指輪廓的動漫拳頭（依前臂角度旋轉） */
function drawFist(ctx, ch, pal, ex, ey, angle, glow, silhouette, vfx) {
  if (glow && !silhouette && vfx && vfx.glows[pal.name]) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(vfx.glows[pal.name], ex - 44, ey - 44, 88, 88);
    ctx.restore();
  }

  ctx.save();
  ctx.translate(ex, ey);
  ctx.rotate(angle);
  const sc = glow ? 1.15 : 1.0;
  ctx.scale(sc, sc);

  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(-6, -6.5);
    ctx.lineTo(5.5, -7.2);
    ctx.quadraticCurveTo(9.5, -6.0, 9.5, 0);
    ctx.quadraticCurveTo(9.2, 6.2, 4.5, 7.0);
    ctx.lineTo(-5.5, 6.2);
    ctx.quadraticCurveTo(-8.5, 3.0, -6, -6.5);
    ctx.closePath();
  };

  trace();
  if (silhouette) {
    ctx.fillStyle = silhouette;
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.fillStyle = ch.skin;
  ctx.fill();
  ctx.fillStyle = ch.skinSh;
  ctx.beginPath();
  ctx.moveTo(-5, 1.5); ctx.lineTo(8.5, 1.5); ctx.lineTo(4.5, 6.8); ctx.lineTo(-5.5, 6.0);
  ctx.closePath();
  ctx.fill();

  trace();
  ctx.strokeStyle = glow ? pal.core : FIGHTER_INK;
  ctx.lineWidth = glow ? 2.6 : 2.1;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(20, 19, 24, 0.72)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0.5, 0.5); ctx.lineTo(5.5, 1.2); ctx.lineTo(4.2, 4.8);
  ctx.moveTo(4.5, -6.2); ctx.lineTo(4.5, -2.5);
  ctx.stroke();

  ctx.restore();
}

/* 輔助：繪製阿明小腿布綁腿（俠客遠行裝束） */
function drawShinWraps(ctx, ch, jx, jy, ex, ey, isFront, silhouette) {
  if (silhouette) return;
  const dx = ex - jx, dy = ey - jy;
  const len = Math.hypot(dx, dy) || 1;
  const ang = Math.atan2(dy, dx);
  ctx.save();
  ctx.translate(jx + dx * 0.24, jy + dy * 0.24);
  ctx.rotate(ang);
  const wLen = len * 0.64;
  ctx.fillStyle = isFront ? (ch.wrap || '#cfc2a8') : (ch.wrapSh || '#9a8b70');
  ctx.beginPath();
  ctx.moveTo(0, -10.2);
  ctx.lineTo(wLen, -8.8);
  ctx.lineTo(wLen, 8.8);
  ctx.lineTo(0, 10.2);
  ctx.closePath();
  ctx.fill();

  // 陰影面
  ctx.fillStyle = 'rgba(28, 22, 16, 0.28)';
  ctx.beginPath();
  ctx.moveTo(0, 1.5); ctx.lineTo(wLen, 1.2); ctx.lineTo(wLen, 8.8); ctx.lineTo(0, 10.2);
  ctx.closePath();
  ctx.fill();

  // 交錯纏繞綁帶紋
  ctx.strokeStyle = 'rgba(20, 19, 24, 0.72)';
  ctx.lineWidth = 1.45;
  for (let i = 0; i < 4; i++) {
    const x0 = (i / 4) * wLen;
    const x1 = ((i + 1) / 4) * wLen;
    ctx.beginPath();
    ctx.moveTo(x0, -9.5); ctx.lineTo(x1, 9.0);
    ctx.stroke();
  }
  ctx.strokeStyle = FIGHTER_INK;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(0, -10.2); ctx.lineTo(wLen, -8.8);
  ctx.moveTo(0, 10.2); ctx.lineTo(wLen, 8.8);
  ctx.moveTo(0, -10.2); ctx.lineTo(0, 10.2);
  ctx.stroke();
  ctx.restore();
}

/* 輔助：繪製阿明副手「劍指」（兩指併攏前指，瀟灑俠氣） */
function drawSwordHand(ctx, ch, ex, ey, angle, silhouette) {
  ctx.save();
  ctx.translate(ex, ey);
  ctx.rotate(angle);
  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(-5.5, -5.2);
    ctx.lineTo(4, -5.8);
    ctx.lineTo(13.5, -4.4);
    ctx.quadraticCurveTo(15.2, -3.0, 13.2, -1.2);
    ctx.lineTo(5.2, -0.4);
    ctx.quadraticCurveTo(8.2, 2.2, 5.2, 5.6);
    ctx.lineTo(-4.8, 5.2);
    ctx.quadraticCurveTo(-7.2, 2.0, -5.5, -5.2);
    ctx.closePath();
  };
  trace();
  if (silhouette) {
    ctx.fillStyle = silhouette;
    ctx.fill();
    ctx.restore();
    return;
  }
  ctx.fillStyle = ch.skin;
  ctx.fill();
  ctx.fillStyle = ch.skinSh;
  ctx.beginPath();
  ctx.moveTo(-4, 0.5); ctx.lineTo(6.2, 0.8); ctx.lineTo(5.0, 5.4); ctx.lineTo(-4.6, 5.0);
  ctx.closePath();
  ctx.fill();
  trace();
  ctx.strokeStyle = FIGHTER_INK;
  ctx.lineWidth = 1.9;
  ctx.lineJoin = 'round';
  ctx.stroke();
  // 雙指分縫線
  ctx.strokeStyle = 'rgba(20, 19, 24, 0.65)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(4.5, -3.0); ctx.lineTo(12.2, -2.8);
  ctx.stroke();
  ctx.restore();
}

/* 輔助：繪製阿明腰間漆面酒葫蘆（附掛繩緊繫腰帶） */
function drawGourd(ctx, ch, x, y, swing, silhouette) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(clamp(swing, -0.7, 0.7));
  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(-3.0, 2);
    ctx.bezierCurveTo(-9.5, 3.5, -9.5, 13.5, -4.8, 15.8);
    ctx.bezierCurveTo(-13.2, 18.5, -13.5, 34.5, 0, 35.0);
    ctx.bezierCurveTo(13.5, 34.5, 13.2, 18.5, 4.8, 15.8);
    ctx.bezierCurveTo(9.5, 13.5, 9.5, 3.5, 3.0, 2);
    ctx.closePath();
  };
  if (silhouette) {
    trace();
    ctx.fillStyle = silhouette;
    ctx.fill();
    ctx.restore();
    return;
  }
  // 繫於腰帶的紅掛繩
  ctx.strokeStyle = ch.gourdCord || '#dc2626';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(0, -6); ctx.lineTo(0, 15.2);
  ctx.stroke();

  // 軟木塞
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(-2.4, -2.5, 4.8, 4.8);
  ctx.strokeStyle = FIGHTER_INK; ctx.lineWidth = 1.5;
  ctx.strokeRect(-2.4, -2.5, 4.8, 4.8);

  // 葫蘆本體
  trace();
  ctx.fillStyle = ch.gourd || '#c26d1f';
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = ch.gourdSh || '#7c3f0c';
  ctx.beginPath();
  ctx.rect(-15, 0, 13, 40);
  ctx.fill();
  // 漆面溫潤反光
  ctx.fillStyle = ch.gourdHi || '#f3c57a';
  ctx.globalAlpha = 0.72;
  ctx.beginPath();
  ctx.ellipse(4.4, 24.5, 2.4, 5.2, -0.18, 0, Math.PI * 2);
  ctx.ellipse(3.2, 8.8, 1.5, 2.6, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  trace();
  ctx.strokeStyle = FIGHTER_INK; ctx.lineWidth = 2.0; ctx.stroke();

  // 腰際紅繩束結與小流蘇
  ctx.strokeStyle = ch.gourdCord || '#dc2626';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-5.8, 15.6); ctx.lineTo(5.8, 15.6);
  ctx.stroke();
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(4.0, 16.0);
  ctx.quadraticCurveTo(8.0 + swing * 8, 22, 6.2 + swing * 12, 28);
  ctx.stroke();
  ctx.restore();
}

/* ========================================================================
   輕量級 2D 彈簧布料／飄帶物理（供阿明白袍、衣襬、腰帶、長髮、劍穗使用）
   ======================================================================== */
function createClothChain(count, segLen, ax, ay, initDx = -0.38, initDy = 0.92) {
  const nodes = [];
  for (let i = 0; i < count; i++) {
    nodes.push({ x: ax + initDx * segLen * i, y: ay + initDy * segLen * i, vx: 0, vy: 0 });
  }
  return { segLen, nodes };
}

function stepClothChain(chain, ax, ay, dt, opts) {
  const {
    windX = -80, windY = 0, grav = 540,
    drag = 0.88, waveAmp = 240, wavePhase = 0,
    inDx = 0, inDy = 0, floorY = 2, stiff = 0
  } = opts;
  const nodes = chain.nodes;
  const seg = chain.segLen;
  nodes[0].x = ax; nodes[0].y = ay;
  nodes[0].vx = 0; nodes[0].vy = 0;

  const damp = Math.pow(drag, dt * 60);
  for (let i = 1; i < nodes.length; i++) {
    const u = i / (nodes.length - 1);
    const n = nodes[i];
    n.x -= inDx * (0.28 + u * 0.72);
    n.y -= inDy * (0.22 + u * 0.78);
    const wave = Math.sin(wavePhase - i * 0.85) * waveAmp * (0.25 + u * 0.85);
    const waveY = Math.cos(wavePhase * 0.8 - i * 0.7) * waveAmp * 0.18 * u;
    const fx = windX * (0.4 + u * 0.85) + wave + stiff * (1 - u);
    const fy = grav * (0.55 + u * 0.45) + windY * u + waveY;
    n.vx = (n.vx + fx * dt) * damp;
    n.vy = (n.vy + fy * dt) * damp;
    n.x += n.vx * dt;
    n.y += n.vy * dt;
    if (floorY !== null && n.y > floorY) {
      n.y = floorY;
      if (n.vy > 0) n.vy *= -0.15;
    }
  }
  for (let iter = 0; iter < 3; iter++) {
    nodes[0].x = ax; nodes[0].y = ay;
    for (let i = 1; i < nodes.length; i++) {
      const a = nodes[i - 1], b = nodes[i];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 0.0001;
      const diff = (d - seg) / d;
      if (i === 1) {
        b.x -= dx * diff;
        b.y -= dy * diff;
      } else {
        a.x += dx * diff * 0.22;
        a.y += dy * diff * 0.22;
        b.x -= dx * diff * 0.78;
        b.y -= dy * diff * 0.78;
      }
      if (floorY !== null && b.y > floorY) b.y = floorY;
    }
  }
}

/* 繪製寬幅動態布料長袍／披擺（支援上下漸寬、雙色賽璐珞陰影、衣摺與雙色下緣滾邊） */
function drawClothRibbon(ctx, nodes, wStart, wEnd, opts) {
  const {
    fill, shade, deep = null, trim = null, gold = null,
    inkW = 2.1, foldCount = 2, splitEnd = 0, silhouette = null, shiftX = 0
  } = opts;
  const n = nodes.length;
  if (n < 2) return;

  const left = [];
  const right = [];
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const p = nodes[i];
    const prev = nodes[Math.max(0, i - 1)];
    const next = nodes[Math.min(n - 1, i + 1)];
    let tx = next.x - prev.x, ty = next.y - prev.y;
    const tl = Math.hypot(tx, ty) || 1;
    tx /= tl; ty /= tl;
    const nx = -ty, ny = tx;
    const sign = nx >= 0 ? 1 : -1;
    const halfW = lerp(wStart, wEnd, Math.pow(u, 0.88));
    const bx = p.x + shiftX * u;
    const by = p.y;
    right.push({ x: bx + nx * sign * halfW, y: by + ny * sign * halfW });
    left.push({ x: bx - nx * sign * halfW, y: by - ny * sign * halfW });
  }

  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(right[0].x, right[0].y);
    for (let i = 1; i < n; i++) {
      const mx = (right[i - 1].x + right[i].x) * 0.5;
      const my = (right[i - 1].y + right[i].y) * 0.5;
      ctx.quadraticCurveTo(right[i - 1].x, right[i - 1].y, mx, my);
    }
    ctx.lineTo(right[n - 1].x, right[n - 1].y);

    if (splitEnd > 0) {
      const rLast = right[n - 1], lLast = left[n - 1];
      const midX = (rLast.x + lLast.x) * 0.5;
      const midY = (rLast.y + lLast.y) * 0.5;
      const up = nodes[n - 2];
      const ux = (up.x - nodes[n - 1].x) * splitEnd;
      const uy = (up.y - nodes[n - 1].y) * splitEnd;
      ctx.lineTo(midX + ux, midY + uy);
      ctx.lineTo(lLast.x, lLast.y);
    } else {
      ctx.lineTo(left[n - 1].x, left[n - 1].y);
    }

    for (let i = n - 2; i >= 0; i--) {
      const mx = (left[i + 1].x + left[i].x) * 0.5;
      const my = (left[i + 1].y + left[i].y) * 0.5;
      ctx.quadraticCurveTo(left[i + 1].x, left[i + 1].y, mx, my);
    }
    ctx.lineTo(left[0].x, left[0].y);
    ctx.closePath();
  };

  trace();
  ctx.fillStyle = silhouette || fill;
  ctx.fill();
  if (silhouette) return;

  ctx.save();
  ctx.clip();

  if (shade) {
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const sx = lerp(left[i].x, right[i].x, 0.48);
      const sy = lerp(left[i].y, right[i].y, 0.48);
      if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
    }
    for (let i = n - 1; i >= 0; i--) ctx.lineTo(left[i].x, left[i].y);
    ctx.closePath();
    ctx.fillStyle = shade;
    ctx.fill();
  }
  if (deep) {
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const sx = lerp(left[i].x, right[i].x, 0.22);
      const sy = lerp(left[i].y, right[i].y, 0.22);
      if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
    }
    for (let i = n - 1; i >= 0; i--) ctx.lineTo(left[i].x, left[i].y);
    ctx.closePath();
    ctx.fillStyle = deep;
    ctx.fill();
  }

  if (foldCount > 0) {
    ctx.strokeStyle = 'rgba(71, 85, 105, 0.34)';
    ctx.lineWidth = 1.25;
    ctx.lineCap = 'round';
    for (let f = 1; f <= foldCount; f++) {
      const frac = f / (foldCount + 1);
      ctx.beginPath();
      for (let i = 1; i < n; i++) {
        const fx = lerp(left[i].x, right[i].x, frac);
        const fy = lerp(left[i].y, right[i].y, frac);
        if (i === 1) ctx.moveTo(fx, fy); else ctx.lineTo(fx, fy);
      }
      ctx.stroke();
    }
  }

  if (trim) {
    const r0 = right[n - 2], r1 = right[n - 1], l0 = left[n - 2], l1 = left[n - 1];
    ctx.strokeStyle = trim;
    ctx.lineWidth = 4.6;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.moveTo(l1.x, l1.y);
    ctx.lineTo(r1.x, r1.y);
    ctx.stroke();
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(right[0].x, right[0].y);
    for (let i = 1; i < n; i++) ctx.lineTo(right[i].x, right[i].y);
    ctx.moveTo(left[0].x, left[0].y);
    for (let i = 1; i < n; i++) ctx.lineTo(left[i].x, left[i].y);
    ctx.stroke();
    if (gold) {
      ctx.strokeStyle = gold;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(lerp(l1.x, l0.x, 0.42), lerp(l1.y, l0.y, 0.42));
      ctx.lineTo(lerp(r1.x, r0.x, 0.42), lerp(r1.y, r0.y, 0.42));
      ctx.stroke();
    }
  }
  ctx.restore();

  trace();
  ctx.strokeStyle = FIGHTER_INK;
  ctx.lineWidth = inkW;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

/* 繪製細長動態絲帶／馬尾／劍穗 */
function drawClothStrand(ctx, nodes, wStart, wEnd, fill, shade, silhouette = null, tipGold = null, inkW = 1.65) {
  const n = nodes.length;
  if (n < 2) return;
  const left = [], right = [];
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const p = nodes[i];
    const prev = nodes[Math.max(0, i - 1)];
    const next = nodes[Math.min(n - 1, i + 1)];
    let tx = next.x - prev.x, ty = next.y - prev.y;
    const tl = Math.hypot(tx, ty) || 1;
    tx /= tl; ty /= tl;
    const nx = -ty, ny = tx;
    const hw = lerp(wStart, wEnd, u);
    left.push({ x: p.x + nx * hw, y: p.y + ny * hw });
    right.push({ x: p.x - nx * hw, y: p.y - ny * hw });
  }
  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(left[0].x, left[0].y);
    for (let i = 1; i < n; i++) ctx.lineTo(left[i].x, left[i].y);
    for (let i = n - 1; i >= 0; i--) ctx.lineTo(right[i].x, right[i].y);
    ctx.closePath();
  };
  trace();
  ctx.fillStyle = silhouette || fill;
  ctx.fill();
  if (silhouette) return;
  if (shade) {
    ctx.save(); ctx.clip();
    ctx.strokeStyle = shade; ctx.lineWidth = wStart * 0.9;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      if (i === 0) ctx.moveTo(left[i].x, left[i].y); else ctx.lineTo(left[i].x, left[i].y);
    }
    ctx.stroke();
    if (tipGold && n >= 2) {
      const a = nodes[n - 2], b = nodes[n - 1];
      ctx.strokeStyle = tipGold; ctx.lineWidth = Math.max(2, wStart * 1.4);
      ctx.beginPath();
      ctx.moveTo(lerp(a.x, b.x, 0.45), lerp(a.y, b.y, 0.45));
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.restore();
  }
  trace();
  ctx.strokeStyle = FIGHTER_INK;
  ctx.lineWidth = inkW;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

/* 輔助：繪製阿明飄逸武俠寬袖垂擺（腕部仍以護腕收緊，手肘至前臂下方自然鼓起搖擺） */
function drawWideSleeveDrape(ctx, ch, sx, sy, jx, jy, ex, ey, lagX, lagY, animTime, isFront, silhouette) {
  const dx = ex - jx, dy = ey - jy;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len, uy = dy / len;
  const wx = ex - ux * 11, wy = ey - uy * 11;
  const flutter = Math.sin(animTime * 8.2 + (isFront ? 0 : 1.7)) * 3.8;
  const mx = (jx + wx) * 0.5;
  const my = (jy + wy) * 0.5;
  const sag = isFront ? 22 : 18;
  const bx1 = jx + lagX * 0.65 - 6 + flutter * 0.5;
  const by1 = jy + sag + lagY * 0.45;
  const bx2 = mx + lagX * 0.9 + flutter;
  const by2 = my + sag * 0.85 + lagY * 0.55;

  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(lerp(sx, jx, 0.35), lerp(sy, jy, 0.35));
    ctx.lineTo(jx, jy);
    ctx.lineTo(wx, wy);
    ctx.quadraticCurveTo(bx2 + ux * 6, by2, bx2, by2);
    ctx.quadraticCurveTo(bx1, by1, lerp(sx, jx, 0.35) - 4, lerp(sy, jy, 0.35) + 8);
    ctx.closePath();
  };
  trace();
  ctx.fillStyle = silhouette || (isFront ? ch.coat : ch.coatSh);
  ctx.fill();
  if (silhouette) return;

  ctx.save(); ctx.clip();
  ctx.fillStyle = isFront ? ch.coatSh : (ch.coatDeep || '#98a2b3');
  ctx.beginPath();
  ctx.moveTo(jx - 18, jy + 10);
  ctx.lineTo(wx + 12, wy + 12);
  ctx.lineTo(wx + 16, by1 + 28);
  ctx.lineTo(jx - 24, by1 + 28);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = ch.robeTrim || '#1f4e43';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(wx, wy);
  ctx.quadraticCurveTo(bx2 + ux * 6, by2, bx2, by2);
  ctx.quadraticCurveTo(bx1, by1, lerp(sx, jx, 0.35) - 4, lerp(sy, jy, 0.35) + 8);
  ctx.stroke();
  ctx.restore();

  trace();
  ctx.strokeStyle = FIGHTER_INK;
  ctx.lineWidth = 1.95;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

/* 輔助：繪製阿明腰間佩帶的空劍鞘（深墨漆鞘＋古銅金鞘口／鞘尾） */
function drawScabbard(ctx, ch, hipX, hipY, torsoAng, silhouette) {
  ctx.save();
  ctx.translate(hipX - 10, hipY + 4);
  ctx.rotate(torsoAng + 2.52);
  const len = 88;
  ctx.beginPath();
  ctx.moveTo(-6, -3.6);
  ctx.lineTo(len, -2.5);
  ctx.lineTo(len + 4, 0);
  ctx.lineTo(len, 2.5);
  ctx.lineTo(-6, 3.6);
  ctx.closePath();
  ctx.fillStyle = silhouette || (ch.scabbard || '#161b22');
  ctx.fill();
  if (!silhouette) {
    ctx.fillStyle = ch.metal || '#d4af37';
    ctx.fillRect(-5, -4.0, 9, 8.0);
    ctx.fillRect(len - 10, -2.9, 10, 5.8);
    ctx.fillRect(28, -3.4, 5, 6.8);
    ctx.strokeStyle = FIGHTER_INK;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(-6, -3.6); ctx.lineTo(len, -2.5); ctx.lineTo(len + 4, 0); ctx.lineTo(len, 2.5); ctx.lineTo(-6, 3.6);
    ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();
}

/* 輔助：繪製阿明手持的經典三尺長劍（雙刃鋼鋒、中央劍脊、鎏金雲紋劍格、玉石鑲嵌、動態紅劍穗） */
function drawLongSword(ctx, ch, pal, x, y, angle, glow, silhouette, vfx, tasselNodes = null, animTime = 0, coatLag = 0) {
  const pommel = -28;
  const guardX = 10;
  const tip = 132;
  if (tasselNodes && tasselNodes.length >= 2) {
    drawClothStrand(ctx, tasselNodes, 2.5, 0.7, ch.tassel || '#b91c1c', '#7f1d1d', silhouette, ch.metal || '#d4af37', 1.25);
    if (!silhouette) {
      const p0 = tasselNodes[0];
      ctx.fillStyle = ch.metal || '#d4af37';
      ctx.beginPath(); ctx.arc(p0.x, p0.y, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = FIGHTER_INK; ctx.lineWidth = 1.0; ctx.stroke();
    }
  } else if (!silhouette) {
    const px = x + Math.cos(angle) * (pommel - 1.5);
    const py = y + Math.sin(angle) * (pommel - 1.5);
    const tSway = clamp(-coatLag * 14 + Math.sin(animTime * 6.4) * 4.5, -24, 18);
    ctx.save();
    ctx.strokeStyle = ch.tassel || '#b91c1c';
    ctx.lineWidth = 2.0; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.quadraticCurveTo(px + tSway * 0.45, py + 11, px + tSway, py + 24);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  const traceBlade = () => {
    ctx.beginPath();
    ctx.moveTo(guardX + 2, -3.5);
    ctx.lineTo(tip - 18, -2.5);
    ctx.lineTo(tip, 0);
    ctx.lineTo(tip - 18, 2.5);
    ctx.lineTo(guardX + 2, 3.5);
    ctx.closePath();
  };

  if (silhouette) {
    ctx.fillStyle = silhouette;
    ctx.fillRect(pommel, -2.8, guardX - pommel, 5.6);
    ctx.fillRect(guardX - 1, -10.5, 4.6, 21);
    traceBlade();
    ctx.fill();
    ctx.restore();
    return;
  }

  if (glow) {
    if (vfx && vfx.glows[pal.name]) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.4;
      ctx.drawImage(vfx.glows[pal.name], 34, -24, 128, 48);
      ctx.restore();
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = pal.mid;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.moveTo(guardX + 3, -4.4);
    ctx.lineTo(tip - 14, -3.3);
    ctx.lineTo(tip + 18, 0);
    ctx.lineTo(tip - 14, 3.3);
    ctx.lineTo(guardX + 3, 4.4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(guardX + 6, 0);
    ctx.lineTo(tip + 16, 0);
    ctx.stroke();
    ctx.restore();
  }

  traceBlade();
  ctx.fillStyle = ch.bladeHi || '#eef3f8';
  ctx.fill();

  ctx.fillStyle = ch.bladeLo || '#9aa8ba';
  ctx.beginPath();
  ctx.moveTo(guardX + 2, 0);
  ctx.lineTo(tip, 0);
  ctx.lineTo(tip - 18, 2.5);
  ctx.lineTo(guardX + 2, 3.5);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = ch.bladeEdge || '#ffffff';
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.moveTo(guardX + 4, 0);
  ctx.lineTo(tip - 2, 0);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(30, 41, 59, 0.35)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(guardX + 12, -1.2);
  ctx.lineTo(guardX + 58, -1.0);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
  ctx.beginPath();
  ctx.moveTo(56, -3.0); ctx.lineTo(66, -2.9); ctx.lineTo(59, 0); ctx.lineTo(50, 0);
  ctx.closePath();
  ctx.fill();

  traceBlade();
  ctx.strokeStyle = FIGHTER_INK;
  ctx.lineWidth = 1.75;
  ctx.lineJoin = 'round';
  ctx.stroke();

  ctx.fillStyle = ch.hilt || '#1a2026';
  ctx.fillRect(pommel + 3, -2.9, guardX - pommel - 3, 5.8);
  ctx.strokeStyle = ch.hiltWrap || '#1f4e43';
  ctx.lineWidth = 1.45;
  for (let gx = pommel + 6; gx < guardX - 1; gx += 5.5) {
    ctx.beginPath();
    ctx.moveTo(gx, -2.7); ctx.lineTo(gx + 3.2, 2.7);
    ctx.moveTo(gx + 3.2, -2.7); ctx.lineTo(gx, 2.7);
    ctx.stroke();
  }
  ctx.strokeStyle = FIGHTER_INK;
  ctx.lineWidth = 1.65;
  ctx.strokeRect(pommel + 3, -2.9, guardX - pommel - 3, 5.8);

  const traceGuard = () => {
    ctx.beginPath();
    ctx.moveTo(guardX - 2.2, -10.6);
    ctx.quadraticCurveTo(guardX + 2.5, -8.5, guardX + 4.8, -4.4);
    ctx.lineTo(guardX + 6.8, 0);
    ctx.lineTo(guardX + 4.8, 4.4);
    ctx.quadraticCurveTo(guardX + 2.5, 8.5, guardX - 2.2, 10.6);
    ctx.quadraticCurveTo(guardX + 0.6, 5.5, guardX - 0.6, 0);
    ctx.quadraticCurveTo(guardX + 0.6, -5.5, guardX - 2.2, -10.6);
    ctx.closePath();
  };
  traceGuard();
  ctx.fillStyle = ch.metal || '#d4af37';
  ctx.fill();
  ctx.fillStyle = ch.metalSh || '#8a6d1c';
  ctx.save(); ctx.clip();
  ctx.fillRect(guardX - 4, 0, 12, 12);
  ctx.restore();
  traceGuard();
  ctx.strokeStyle = FIGHTER_INK;
  ctx.lineWidth = 1.6;
  ctx.lineJoin = 'round';
  ctx.stroke();

  ctx.fillStyle = ch.gem || '#10b981';
  ctx.beginPath();
  ctx.moveTo(guardX + 2.0, -2.0);
  ctx.lineTo(guardX + 4.2, 0);
  ctx.lineTo(guardX + 2.0, 2.0);
  ctx.lineTo(guardX + 0.2, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = FIGHTER_INK; ctx.lineWidth = 0.9; ctx.stroke();

  ctx.fillStyle = ch.metal || '#d4af37';
  ctx.beginPath();
  ctx.moveTo(pommel - 1.5, 0);
  ctx.quadraticCurveTo(pommel + 0.8, -4.2, pommel + 4.2, -3.5);
  ctx.lineTo(pommel + 4.2, 3.5);
  ctx.quadraticCurveTo(pommel + 0.8, 4.2, pommel - 1.5, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = FIGHTER_INK; ctx.lineWidth = 1.5; ctx.stroke();

  ctx.restore();
}

/* 輔助：繪製陳童身側懸浮的幽冥鬼火與鎮魂符咒（可分前後層繪製） */
function drawGhostOrbitals(ctx, ch, pal, cx, cy, t, isFront, awakened, silhouette) {
  if (silhouette) return;
  const count = awakened ? 4 : 3;
  for (let i = 0; i < count; i++) {
    const a = t * (awakened ? 3.2 : 2.1) + (i / count) * Math.PI * 2;
    const depth = Math.sin(a);
    if ((isFront && depth < 0) || (!isFront && depth >= 0)) continue;
    const rx = awakened ? 56 : 48;
    const ry = 22;
    const wx = cx + Math.cos(a) * rx;
    const wy = cy + depth * ry + Math.sin(t * 4.5 + i * 2) * 14 - (i % 2) * 26;
    const sc = (0.78 + (depth + 1) * 0.22) * (awakened ? 1.18 : 1.0);

    ctx.save();
    ctx.translate(wx, wy);
    ctx.scale(sc, sc);
    ctx.fillStyle = pal.glow || 'rgba(168,85,247,0.55)';
    ctx.globalAlpha = 0.42;
    ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 0.95;
    ctx.fillStyle = ch.wispDeep || pal.deep;
    ctx.beginPath();
    ctx.moveTo(0, -14 - Math.sin(t * 14 + i) * 3);
    ctx.quadraticCurveTo(9, -2, 0, 8);
    ctx.quadraticCurveTo(-9, -2, 0, -14 - Math.sin(t * 14 + i) * 3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = ch.wisp || pal.mid;
    ctx.beginPath(); ctx.arc(0, 1, 5.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = ch.wispCore || '#faf5ff';
    ctx.beginPath(); ctx.arc(0, 2, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  for (let i = 0; i < 2; i++) {
    const a = -t * 1.65 + i * Math.PI + 0.6;
    const depth = Math.sin(a);
    if ((isFront && depth < 0) || (!isFront && depth >= 0)) continue;
    const tx = cx + Math.cos(a) * 42;
    const ty = cy - 18 + depth * 18 + Math.cos(t * 3.8 + i) * 10;
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(Math.sin(t * 3.4 + i) * 0.22);
    ctx.fillStyle = ch.talisman || '#fef08a';
    ctx.fillRect(-4, -9, 8, 18);
    ctx.strokeStyle = ch.talismanInk || '#dc2626';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -6.5); ctx.lineTo(0, 6.5);
    ctx.moveTo(-2.2, -3); ctx.lineTo(2.2, -0.5);
    ctx.moveTo(2.2, 2); ctx.lineTo(-2.2, 4.2);
    ctx.stroke();
    ctx.strokeStyle = FIGHTER_INK; ctx.lineWidth = 1.15;
    ctx.strokeRect(-4, -9, 8, 18);
    ctx.restore();
  }
}

/* 輔助：繪製光明身後旋轉的金色佛光法輪與前後懸浮蓮瓣靈光 */
function drawBuddhaHalo(ctx, ch, pal, cx, cy, t, isFront, awakened, silhouette) {
  if (silhouette) return;
  const colMid = pal.mid || '#f59e0b';
  const colHot = pal.hot || '#fef08a';
  if (!isFront) {
    const r = awakened ? 54 : 42;
    const pulse = 1 + Math.sin(t * (awakened ? 8 : 3.8)) * 0.04;
    ctx.save();
    ctx.translate(cx - 2, cy - 12);
    ctx.scale(pulse, pulse);
    const prevA = ctx.globalAlpha;
    ctx.globalAlpha = prevA * (awakened ? 0.34 : 0.22);
    ctx.fillStyle = colHot;
    ctx.beginPath(); ctx.arc(0, 0, r * 1.24, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = prevA * (awakened ? 0.88 : 0.68);
    ctx.rotate(t * (awakened ? 0.95 : 0.42));
    ctx.strokeStyle = colHot; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = colMid; ctx.lineWidth = 1.6;
    ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.arc(0, 0, r * 1.12, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath(); ctx.arc(0, 0, r * 0.68, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.28, Math.sin(a) * r * 0.28);
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.stroke();
      ctx.fillStyle = colHot;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * (r + 3.5), Math.sin(a) * (r + 3.5), 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  const count = awakened ? 5 : 3;
  for (let i = 0; i < count; i++) {
    const a = t * (awakened ? 2.6 : 1.55) + (i / count) * Math.PI * 2;
    const depth = Math.sin(a);
    if ((isFront && depth < 0) || (!isFront && depth >= 0)) continue;
    const px = cx + Math.cos(a) * (awakened ? 58 : 48);
    const py = cy + 12 + depth * 22 + Math.sin(t * 3.8 + i * 1.9) * 16 - (i % 2) * 32;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(Math.sin(t * 3.2 + i) * 0.6 + 0.4);
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = i % 2 === 0 ? colHot : colMid;
    ctx.beginPath();
    ctx.moveTo(7.5, 0);
    ctx.quadraticCurveTo(0, -3.4, -6.5, 0);
    ctx.quadraticCurveTo(0, 3.4, 7.5, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

/* ========================================================================
   角色戰鬥類別（狀態機、輸入緩衝、連段、物理、2-Bone IK 渲染）
   ======================================================================== */
class Fighter {
  constructor(id, x, facing, charId = id) {
    this.id = id; // 0 = P1, 1 = CPU/P2（隊伍與站位槽位）
    this.wins = 0;
    this.maxCombo = 0;
    this.infiniteHp = false;
    this.setCharacter(charId, false);
    this.reset(x, facing, true);
  }

  setCharacter(charId, altPalette = false) {
    const safeId = clamp(Number.isInteger(charId) ? charId : 0, 0, CHARS.length - 1);
    const base = CHARS[safeId];
    this.charId = safeId;
    this.altPalette = Boolean(altPalette);
    const palId = this.altPalette ? ((safeId + 1) % CHARS.length) : safeId;
    this.pal = ENERGY[palId] || ENERGY[this.id];
    this.ch = (this.altPalette && base.alt)
      ? { ...base, ...base.alt, palId }
      : { ...base, palId };
    if (this.cloth !== undefined) this._initCloth();
  }

  reset(x, facing, resetEnergy = false) {
    this.x = x;
    this.y = CONFIG.GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing; // 1 = 右, -1 = 左
    this.grounded = true;
    this.jumpsLeft = CONFIG.MAX_JUMPS;

    this.hp = CONFIG.MAX_HP;
    this.guard = CONFIG.MAX_GUARD;
    this.guardBroken = false;
    this.guardRegenDelay = 0;
    if (resetEnergy) this.energy = 0;
    this.rangedCd = 0;
    this.teleportCd = 0;
    this.gravityCd = 0;
    this.gravityHold = 0;
    this.gravityX = 0;
    this.gravityY = 0;

    this.state = 'idle'; // idle | walk | crouch | jump | block | attack | hit | knockdown | wakeup | ult | ko | win
    this.stateTime = 0;
    this.animTime = 0;
    this.stunTime = 0;
    this.invulnTime = 0;
    this.hitFlash = 0;

    this.moveKey = null;
    this.moveTime = 0;
    this.moveHit = false;
    this.moveEffectDone = false;
    this.moveProjSpawned = false;
    this.comboStep = 0;
    this.comboQueued = false;
    this.bufAttack = 0;
    this.bufRanged = 0;
    this.bufJump = 0;
    this.bufTeleport = 0;
    this.bufGravity = 0;
    this.bufUlt = 0;

    this.comboCount = 0;
    this.comboTimer = 0;

    this.scaleX = 1;
    this.scaleY = 1;
    this.hairSway = 0;
    this.coatLag = 0;
    this.afterimages = [];
    this.afterTimer = 0;
    this.ultPose = 'charge'; // charge | beam | slash | finish
    this.prevX = x;
    this.prevY = CONFIG.GROUND_Y;
    this.prevFacing = facing;
    this.clothImpX = 0;
    this.clothImpY = 0;
    this.sleeveLagF = { x: 0, y: 0 };
    this.sleeveLagB = { x: 0, y: 0 };
    this.cloth = null;
    this._initCloth();
  }

  _initCloth() {
    if (this.charId !== 2 && this.charId !== 3 && this.charId !== 4) { this.cloth = null; return; }
    this.cloth = {
      cape:     createClothChain(8, 12.5, -14, -142, -0.34, 0.94),
      skirtL:   createClothChain(6, 11.0, -14, -92,  -0.36, 0.93),
      skirtR:   createClothChain(6, 11.0,  10, -92,  -0.22, 0.97),
      sash1:    createClothChain(7, 10.2,   4, -90,  -0.32, 0.95),
      sash2:    createClothChain(6,  9.5,  -2, -90,  -0.44, 0.90),
      hairTail: createClothChain(6,  8.8, -12, -180, -0.58, 0.81),
      hairRib1: createClothChain(7,  8.6, -13, -181, -0.78, 0.62),
      hairRib2: createClothChain(6,  8.2, -13, -179, -0.66, 0.75),
      tassel:   createClothChain(5,  5.6, -12, -104, -0.25, 0.97)
    };
  }

  kickCloth(ix, iy = 0) {
    if (!this.cloth) return;
    this.clothImpX = clamp(this.clothImpX + ix, -1600, 1600);
    this.clothImpY = clamp(this.clothImpY + iy, -900, 900);
  }

  _snapCloth() {
    if (!this.cloth) return null;
    const snap = {};
    for (const [k, c] of Object.entries(this.cloth)) {
      snap[k] = c.nodes.map(nd => ({ x: nd.x, y: nd.y }));
    }
    return snap;
  }

  updateIdleCloth(dt) {
    if (this.charId !== 2 && this.charId !== 3 && this.charId !== 4) return;
    if (!this.cloth) this._initCloth();
    const wind = Math.sin(this.animTime * 2.8 + this.id * 1.4) * 0.45 + Math.sin(this.animTime * 5.6) * 0.16;
    this.coatLag = lerp(this.coatLag, 0.25 + wind, clamp(dt * 6, 0, 1));
    this.hairSway = lerp(this.hairSway, 0.2 + wind * 0.85, clamp(dt * 8, 0, 1));
    this._updateCloth(dt, this.getPose());
  }

  _updateCloth(dt, p) {
    if (this.charId !== 2 && this.charId !== 3 && this.charId !== 4) return;
    if (!this.cloth) this._initCloth();
    const t = this.animTime;

    let inDx = (this.x - this.prevX) * this.facing;
    let inDy = this.y - this.prevY;
    if (this.facing !== this.prevFacing) {
      this.kickCloth(-780, -140);
      inDx *= 0.25;
    }
    inDx = clamp(inDx, -30, 30);
    inDy = clamp(inDy, -26, 26);
    this.prevX = this.x;
    this.prevY = this.y;
    this.prevFacing = this.facing;

    const gust = Math.pow(Math.max(0, Math.sin(t * 1.15 + this.id * 2.1)), 2) * 190;
    const baseWindX = -155 - gust - Math.sin(t * 2.9 + this.id) * 85;
    const atkBoost = this.state === 'attack' ? -360 : this.state === 'ult' ? -520 : 0;
    const wx = baseWindX + atkBoost + this.clothImpX;
    const wy = this.clothImpY;
    const floorY = this.grounded ? -2 : 46;

    const cosT = Math.cos(p.torsoAng), sinT = Math.sin(p.torsoAng);
    const toLocal = (lx, ly) => ({ x: p.hipX + lx * cosT - ly * sinT, y: p.hipY + lx * sinT + ly * cosT });

    const aCape = toLocal(-14, -48);
    const aSkL = toLocal(-14, 2);
    const aSkR = toLocal(9, 2);
    const aSash1 = toLocal(4, 4);
    const aSash2 = toLocal(-2, 4);

    const hAng = clamp(p.torsoAng * 0.42, -0.4, 0.4);
    const cosH = Math.cos(hAng), sinH = Math.sin(hAng);
    const aHair = { x: p.headX + (-15 * 0.8) * cosH - (-13.5 * 0.8) * sinH, y: p.headY + (-15 * 0.8) * sinH + (-13.5 * 0.8) * cosH };

    const armF = solveIK(p.shFX, p.shFY, p.handFX, p.handFY, 39, 36, 1);
    const sAng = p.staffAng ?? -0.30;
    const aTassel = { x: armF.ex + Math.cos(sAng) * -29.5, y: armF.ey + Math.sin(sAng) * -29.5 };

    const c = this.cloth;
    stepClothChain(c.cape,     aCape.x,   aCape.y,   dt, { windX: wx * 1.08, windY: wy * 0.8, grav: 620, drag: 0.87, waveAmp: 230, wavePhase: t * 5.8,       inDx, inDy, floorY });
    stepClothChain(c.skirtL,   aSkL.x,    aSkL.y,    dt, { windX: wx * 0.95, windY: wy * 0.7, grav: 690, drag: 0.86, waveAmp: 200, wavePhase: t * 6.4 + 0.7, inDx, inDy, floorY });
    stepClothChain(c.skirtR,   aSkR.x,    aSkR.y,    dt, { windX: wx * 0.88, windY: wy * 0.7, grav: 710, drag: 0.86, waveAmp: 190, wavePhase: t * 6.1 + 1.9, inDx, inDy, floorY });
    stepClothChain(c.sash1,    aSash1.x,  aSash1.y,  dt, { windX: wx * 1.28, windY: wy * 0.9, grav: 490, drag: 0.85, waveAmp: 310, wavePhase: t * 7.4 + 0.4, inDx, inDy, floorY });
    stepClothChain(c.sash2,    aSash2.x,  aSash2.y,  dt, { windX: wx * 1.38, windY: wy * 0.9, grav: 460, drag: 0.84, waveAmp: 330, wavePhase: t * 7.9 + 2.1, inDx, inDy, floorY });
    stepClothChain(c.hairTail, aHair.x,   aHair.y,   dt, { windX: wx * 1.15 - 90, windY: wy * 0.6, grav: 560, drag: 0.86, waveAmp: 240, wavePhase: t * 6.9 + 1.1, inDx, inDy, floorY: null });
    stepClothChain(c.hairRib1, aHair.x,   aHair.y,   dt, { windX: wx * 1.48 - 140, windY: wy * 0.8 - 60, grav: 340, drag: 0.83, waveAmp: 380, wavePhase: t * 8.6 + 0.2, inDx, inDy, floorY: null });
    stepClothChain(c.hairRib2, aHair.x,   aHair.y,   dt, { windX: wx * 1.35 - 110, windY: wy * 0.8, grav: 390, drag: 0.84, waveAmp: 340, wavePhase: t * 8.1 + 2.5, inDx, inDy, floorY: null });
    stepClothChain(c.tassel,   aTassel.x, aTassel.y, dt, { windX: wx * 1.35, windY: wy * 0.9, grav: 640, drag: 0.82, waveAmp: 290, wavePhase: t * 8.8 + 1.5, inDx, inDy, floorY: null });

    const slTargetX = clamp((-inDx * 2.2) + (wx * 0.032), -26, 16);
    const slTargetY = clamp((-inDy * 1.4) + (wy * 0.015), -14, 14);
    this.sleeveLagF.x = lerp(this.sleeveLagF.x, slTargetX, clamp(dt * 10, 0, 1));
    this.sleeveLagF.y = lerp(this.sleeveLagF.y, slTargetY, clamp(dt * 10, 0, 1));
    this.sleeveLagB.x = lerp(this.sleeveLagB.x, slTargetX * 0.85, clamp(dt * 9, 0, 1));
    this.sleeveLagB.y = lerp(this.sleeveLagB.y, slTargetY * 0.85, clamp(dt * 9, 0, 1));

    const impDamp = Math.pow(0.008, dt);
    this.clothImpX *= impDamp;
    this.clothImpY *= impDamp;
  }

  get awakened() {
    if (this.infiniteHp) return false;
    return this.hp > 0 && this.hp / CONFIG.MAX_HP <= CONFIG.AWAKEN_RATIO;
  }

  addEnergy(amt, audio, vfx) {
    if (amt <= 0) return;
    const prev = this.energy;
    this.energy = clamp(this.energy + amt, 0, CONFIG.MAX_ENERGY);
    if (prev < CONFIG.MAX_ENERGY && this.energy >= CONFIG.MAX_ENERGY) {
      if (audio) audio.playChime('max');
      if (vfx) {
        vfx.spawnRing(this.x, this.y - 115, 20, 145, this.pal.hot, 0.28, 10);
        vfx.spawnCallout(this.x, this.y - 205, 'EX MAX!', '#facc15', 26);
      }
    }
  }

  startMove(key, audio, vfx) {
    const mv = CONFIG.MOVES[key];
    if (!mv) return false;
    this.state = 'attack';
    this.stateTime = 0;
    this.moveKey = key;
    this.moveTime = 0;
    this.moveHit = false;
    this.moveEffectDone = false;
    this.moveProjSpawned = false;
    this.comboQueued = false;

    if (key === 'k1') {
      this.comboStep = 1;
      this.vx = this.facing * 150;
    } else if (key === 'k2') {
      this.comboStep = 2;
      this.vx = this.facing * 230;
    } else if (key === 'k3') {
      this.comboStep = 3;
      this.vx = this.facing * 290;
      this.vy = -210;
      this.grounded = false;
    } else if (key === 'sweep') {
      this.comboStep = 0;
      this.vx = this.facing * 240;
    } else if (key === 'airK') {
      this.comboStep = 0;
      this.vx += this.facing * 120;
    } else if (key === 'ranged') {
      this.comboStep = 0;
      this.rangedCd = CONFIG.RANGED_CD;
      this.vx = -this.facing * 60;
    } else if (key === 'gravity') {
      this.comboStep = 0;
      this.gravityCd = CONFIG.GRAVITY_CD;
      this.vx = -this.facing * 48;
      if (!this.grounded) this.vy *= 0.25;
    }

    this.scaleX = 1.1;
    this.scaleY = 0.92;
    if (key === 'k1') this.kickCloth(-520, -60);
    else if (key === 'k2') this.kickCloth(-760, -240);
    else if (key === 'k3') this.kickCloth(-1080, -420);
    else if (key === 'sweep') this.kickCloth(-980, -180);
    else if (key === 'airK') this.kickCloth(-740, -160);
    else if (key === 'ranged' || key === 'gravity') this.kickCloth(-860, -190);
    if (audio && key !== 'ranged' && key !== 'gravity') audio.playSfx('swing');
    if (vfx && (key === 'k3' || key === 'sweep')) {
      vfx.spawnRing(this.x, this.y - 10, 10, 82, this.pal.mid, 0.16, 6, 0.35);
    }
    return true;
  }

  update(dt, input, opponent, canAct, callbacks) {
    const { audio, vfx, onSpawnProj, onSpawnGravity, onStartUlt, onTeleport, onDoubleJump } = callbacks;
    this.animTime += dt;
    this.stateTime += dt;
    if (this.rangedCd > 0) this.rangedCd = Math.max(0, this.rangedCd - dt);
    if (this.teleportCd > 0) this.teleportCd = Math.max(0, this.teleportCd - dt);
    if (this.gravityCd > 0) this.gravityCd = Math.max(0, this.gravityCd - dt);
    if (this.invulnTime > 0) this.invulnTime = Math.max(0, this.invulnTime - dt);
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.guardRegenDelay > 0) this.guardRegenDelay = Math.max(0, this.guardRegenDelay - dt);

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.comboCount = 0;
    }

    this.scaleX = lerp(this.scaleX, 1, clamp(dt * 16, 0, 1));
    this.scaleY = lerp(this.scaleY, 1, clamp(dt * 16, 0, 1));
    const wind = Math.sin(this.animTime * 4.2 + this.id * 1.3) * 0.28 + Math.sin(this.animTime * 7.8) * 0.1;
    const targetSway = clamp((-this.vx * this.facing) / 360 + wind, -1.5, 1.5);
    this.hairSway = lerp(this.hairSway, targetSway, clamp(dt * 11, 0, 1));
    const targetCoat = clamp((-this.vx * this.facing) / 280 + wind * 0.9 + (this.state === 'attack' ? 0.55 : 0), -1.4, 1.8);
    this.coatLag = lerp(this.coatLag, targetCoat, clamp(dt * 8.5, 0, 1));

    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].life -= dt;
      if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
    }

    if (this.awakened && vfx && Math.random() < (vfx.extreme ? 0.42 : 0.2)) {
      vfx.spawnSpark(
        this.x + rand(-28, 28),
        this.y - rand(10, 135),
        rand(-35, 35),
        rand(-240, -110),
        Math.random() < 0.4 ? this.pal.core : this.pal.mid,
        rand(10, 22),
        rand(0.18, 0.36)
      );
    }

    if (this.state === 'ult') {
      this.gravityHold = 0;
      this.afterTimer -= dt;
      if (this.afterTimer <= 0) {
        this.afterTimer = 0.045;
        this.afterimages.push({ x: this.x, y: this.y, facing: this.facing, pose: this.getPose(), cloth: this._snapCloth(), life: 0.22, maxLife: 0.22 });
      }
      this._updateCloth(dt, this.getPose());
      return;
    }

    // 重力球硬控：被吸向球心並懸浮定身 1 秒（不可操作、不可移動，但仍可被追擊）
    if (this.gravityHold > 0) {
      this.gravityHold = Math.max(0, this.gravityHold - dt);
      if (this.state !== 'ko') {
        const pullT = clamp(dt * 22, 0, 1);
        const tx = clamp(this.gravityX, CONFIG.STAGE_PAD, CONFIG.W - CONFIG.STAGE_PAD);
        const ty = clamp(this.gravityY + 100, 180, CONFIG.GROUND_Y - 10);
        this.x = lerp(this.x, tx, pullT);
        this.y = lerp(this.y, ty, pullT);
        this.vx = 0;
        this.vy = 0;
        this.grounded = false;
        this.state = 'hit';
        this.stunTime = Math.max(this.stunTime, this.gravityHold + 0.08);
        this.kickCloth(Math.sin(this.animTime * 18) * 180, -120);
        this._updateCloth(dt, this.getPose());
        return;
      } else {
        this.gravityHold = 0;
      }
    }

    if (canAct && input) {
      if (input.attackPressed) this.bufAttack = 0.16;
      if (input.rangedPressed) this.bufRanged = 0.16;
      if (input.upPressed) this.bufJump = 0.14;
      if (input.teleportPressed) this.bufTeleport = 0.14;
      if (input.gravityPressed) this.bufGravity = 0.16;
      if (input.ultPressed) this.bufUlt = 0.16;
    }
    this.bufAttack = Math.max(0, this.bufAttack - dt);
    this.bufRanged = Math.max(0, this.bufRanged - dt);
    this.bufJump = Math.max(0, this.bufJump - dt);
    this.bufTeleport = Math.max(0, this.bufTeleport - dt);
    this.bufGravity = Math.max(0, this.bufGravity - dt);
    this.bufUlt = Math.max(0, this.bufUlt - dt);

    if (this.state !== 'block' && this.state !== 'hit' && this.guardRegenDelay <= 0) {
      this.guard = clamp(this.guard + CONFIG.GUARD_REGEN * dt, 0, CONFIG.MAX_GUARD);
      if (this.guard >= CONFIG.MAX_GUARD * 0.4) this.guardBroken = false;
    }

    if (opponent && (this.state === 'idle' || this.state === 'walk' || this.state === 'crouch' || this.state === 'block')) {
      if (opponent.x !== this.x) this.facing = opponent.x > this.x ? 1 : -1;
    }

    const inp = (canAct && input) ? input : { left: false, right: false, up: false, down: false, block: false };

    if (this.state === 'ko') {
      this.vx *= Math.pow(0.02, dt);
    } else if (this.state === 'win') {
      this.vx *= Math.pow(0.005, dt);
    } else if (this.state === 'hit') {
      this.stunTime -= dt;
      if (this.grounded) this.vx *= Math.pow(0.012, dt);
      else this.vx *= Math.pow(0.4, dt);
      if (this.stunTime <= 0 && this.grounded) {
        this.state = 'idle';
        this.stateTime = 0;
      }
    } else if (this.state === 'knockdown') {
      this.vx *= Math.pow(0.01, dt);
      if (this.grounded && this.stateTime >= 0.42) {
        this.state = 'wakeup';
        this.stateTime = 0;
        this.invulnTime = 0.36;
      }
    } else if (this.state === 'wakeup') {
      this.vx = 0;
      if (this.stateTime >= 0.24) {
        this.state = 'idle';
        this.stateTime = 0;
      }
    } else if (this.state === 'attack') {
      const mv = CONFIG.MOVES[this.moveKey];
      this.moveTime += dt;
      if (this.grounded) this.vx *= Math.pow(0.004, dt);

      if ((this.moveKey === 'k1' || this.moveKey === 'k2') && this.bufAttack > 0 && this.moveTime > mv.start) {
        this.comboQueued = true;
        this.bufAttack = 0;
      }

      if (this.moveKey === 'k3' || this.moveKey === 'sweep' || this.moveKey === 'airK') {
        this.afterTimer -= dt;
        if (this.afterTimer <= 0) {
          this.afterTimer = 0.035;
          this.afterimages.push({ x: this.x, y: this.y, facing: this.facing, pose: this.getPose(), cloth: this._snapCloth(), life: 0.18, maxLife: 0.18 });
        }
      }

      if (!this.moveEffectDone && this.moveTime >= mv.start) {
        this.moveEffectDone = true;
        this._emitMoveVfx(vfx, audio);
      }

      if (this.moveKey === 'ranged' && !this.moveProjSpawned && this.moveTime >= mv.start) {
        this.moveProjSpawned = true;
        if (onSpawnProj) onSpawnProj(this);
        if (audio) audio.playSfx('proj');
      } else if (this.moveKey === 'gravity' && !this.moveProjSpawned && this.moveTime >= mv.start) {
        this.moveProjSpawned = true;
        if (onSpawnGravity) onSpawnGravity(this);
        if (audio) audio.playSfx('gravity');
      }

      if (this.comboQueued && this.moveTime >= mv.end + 0.02) {
        const next = this.moveKey === 'k1' ? 'k2' : 'k3';
        this.startMove(next, audio, vfx);
      } else if (this.moveTime >= mv.dur) {
        this.moveKey = null;
        this.comboStep = 0;
        this.state = this.grounded ? 'idle' : 'jump';
        this.stateTime = 0;
      }
    } else {
      if (this.bufUlt > 0 && this.energy >= CONFIG.MAX_ENERGY && this.grounded && onStartUlt) {
        this.bufUlt = 0;
        if (onStartUlt(this)) return;
      }

      if (this.bufTeleport > 0 && this.teleportCd <= 0) {
        this.bufTeleport = 0;
        const moveDir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
        const dir = moveDir !== 0 ? moveDir : this.facing;
        const oldX = this.x;
        const oldY = this.y;
        const pose = this.getPose();
        this.x = clamp(this.x + dir * CONFIG.TELEPORT_DIST, CONFIG.STAGE_PAD, CONFIG.W - CONFIG.STAGE_PAD);
        this.teleportCd = CONFIG.TELEPORT_CD;
        this.invulnTime = Math.max(this.invulnTime, CONFIG.TELEPORT_INVULN);
        this.scaleX = 1.24;
        this.scaleY = 0.78;
        if (this.grounded) {
          this.vx = dir * 120;
          this.state = 'idle';
        } else {
          this.vx = dir * 180;
          this.vy = Math.min(this.vy, -80);
          this.state = 'jump';
        }
        this.stateTime = 0;
        if (opponent && opponent.x !== this.x) {
          this.facing = opponent.x > this.x ? 1 : -1;
        }
        // 沿瞬移軌跡留下殘影
        for (let k = 0; k < 3; k++) {
          const u = k / 3;
          this.afterimages.push({
            x: lerp(oldX, this.x, u),
            y: oldY,
            facing: dir,
            pose,
            cloth: this._snapCloth(),
            life: 0.24 - k * 0.04,
            maxLife: 0.24
          });
        }
        if (audio) audio.playSfx('teleport');
        if (vfx) {
          vfx.spawnRing(oldX, oldY - 105, 10, 96, this.pal.mid, 0.22, 8);
          vfx.spawnRing(this.x, this.y - 105, 16, 118, this.pal.core, 0.24, 9);
          vfx.spawnBolt(oldX, oldY - 105, this.x, this.y - 105, this.pal, 8, 0.2, false, false);
          for (let i = 0; i < 8; i++) {
            const a = rand(0, Math.PI * 2);
            const sp = rand(140, 420);
            vfx.spawnSpark(oldX, oldY - 105, Math.cos(a) * sp, Math.sin(a) * sp, this.pal.mid, 16, 0.18);
            vfx.spawnSpark(this.x, this.y - 105, Math.cos(a) * sp, Math.sin(a) * sp, this.pal.core, 18, 0.2);
          }
          vfx.addShake(4, dir * 5, 0);
        }
        this.kickCloth(-1350 * (dir === this.facing ? 1 : -1), -220);
        if (onTeleport) onTeleport(this, oldX, this.x);
      } else if (this.bufGravity > 0 && this.gravityCd <= 0) {
        this.bufGravity = 0;
        this.startMove('gravity', audio, vfx);
      } else if (this.bufRanged > 0 && this.rangedCd <= 0 && this.grounded) {
        this.bufRanged = 0;
        this.startMove('ranged', audio, vfx);
      } else if (this.bufAttack > 0) {
        this.bufAttack = 0;
        if (!this.grounded) this.startMove('airK', audio, vfx);
        else if (inp.down) this.startMove('sweep', audio, vfx);
        else this.startMove('k1', audio, vfx);
      } else if (this.grounded && inp.block && !this.guardBroken) {
        this.state = 'block';
        this.vx *= Math.pow(0.002, dt);
      } else if (this.bufJump > 0 && (this.grounded || this.jumpsLeft > 0)) {
        this.bufJump = 0;
        const isFirst = this.grounded;
        if (isFirst) {
          this.vy = CONFIG.JUMP_VY;
          this.grounded = false;
          this.jumpsLeft = CONFIG.MAX_JUMPS - 1;
          this.scaleX = 0.86;
          this.scaleY = 1.15;
          if (audio) audio.playSfx('jump');
          this.kickCloth(-320, 380);
          if (vfx) vfx.burstDust(this.x, CONFIG.GROUND_Y, 4, 110);
        } else {
          // 空中連跳（支援三連跳，允許即時轉向躲避遠程波）
          const clampedLeft = Math.min(this.jumpsLeft, CONFIG.MAX_JUMPS - 1);
          const isThird = clampedLeft <= 1 && CONFIG.MAX_JUMPS >= 3;
          this.vy = isThird ? (CONFIG.TRIPLE_JUMP_VY || CONFIG.DOUBLE_JUMP_VY) : CONFIG.DOUBLE_JUMP_VY;
          this.jumpsLeft = Math.max(0, clampedLeft - 1);
          const moveDir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
          if (moveDir !== 0) {
            const spd = moveDir === this.facing ? CONFIG.WALK_FWD : CONFIG.WALK_BACK;
            this.vx = moveDir * spd * (isThird ? 1.12 : 1.05);
          }
          this.scaleX = isThird ? 0.78 : 0.82;
          this.scaleY = isThird ? 1.24 : 1.2;
          this.kickCloth(isThird ? -760 : -520, isThird ? 480 : 340);
          this.afterimages.push({ x: this.x, y: this.y, facing: this.facing, pose: this.getPose(), cloth: this._snapCloth(), life: isThird ? 0.22 : 0.18, maxLife: 0.22 });
          if (audio) audio.playSfx('jump2');
          if (vfx) {
            vfx.spawnRing(this.x, this.y - 6, 12, isThird ? 104 : 82, isThird ? this.pal.hot : this.pal.core, isThird ? 0.26 : 0.22, isThird ? 7 : 6, 0.3);
            if (isThird) {
              vfx.spawnRing(this.x, this.y - 10, 8, 66, '#ffffff', 0.18, 4, 0.28);
            }
            const spCnt = isThird ? 9 : 6;
            for (let i = 0; i < spCnt; i++) {
              vfx.spawnSpark(this.x + rand(-26, 26), this.y - 6, rand(-210, 210), rand(35, 155), isThird && i % 2 === 0 ? this.pal.mid : this.pal.hot, isThird ? 15 : 12, 0.18);
            }
          }
          if (onDoubleJump) onDoubleJump(this);
        }
        this.state = 'jump';
        this.stateTime = 0;
      } else if (this.grounded && inp.down) {
        this.state = 'crouch';
        this.vx *= Math.pow(0.002, dt);
      } else {
        const moveDir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
        if (moveDir !== 0) {
          const isFwd = moveDir === this.facing;
          const spd = isFwd ? CONFIG.WALK_FWD : CONFIG.WALK_BACK;
          if (this.grounded) {
            this.vx = moveDir * spd;
            this.state = 'walk';
          } else {
            this.vx = lerp(this.vx, moveDir * spd, clamp(dt * 4.5, 0, 1));
          }
        } else if (this.grounded) {
          this.vx *= Math.pow(0.0008, dt);
          if (Math.abs(this.vx) < 8) this.vx = 0;
          this.state = 'idle';
        }
      }
    }

    const wasGrounded = this.grounded;
    this.vy += CONFIG.GRAVITY * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    if (this.y >= CONFIG.GROUND_Y) {
      this.y = CONFIG.GROUND_Y;
      const impactVy = this.vy;
      this.vy = 0;
      this.grounded = true;
      this.jumpsLeft = CONFIG.MAX_JUMPS;
      if (!wasGrounded) {
        if (this.state === 'hit' && this.stunTime > 0 && impactVy > 340) {
          this.state = 'knockdown';
          this.stateTime = 0;
          if (vfx) {
            vfx.burstDust(this.x, CONFIG.GROUND_Y, 5, 160);
            vfx.addShake(7, 0, 6);
          }
        } else if (this.state === 'attack' && this.moveKey === 'airK') {
          this.moveKey = null;
          this.state = 'idle';
          this.stateTime = 0;
        } else if (this.state === 'jump') {
          this.state = 'idle';
          this.stateTime = 0;
        }
        if (impactVy > 300) {
          this.scaleX = 1.14;
          this.scaleY = 0.87;
          this.kickCloth(-260, -480);
          if (vfx) vfx.burstDust(this.x, CONFIG.GROUND_Y, 3, 95);
        }
      }
    } else {
      this.grounded = false;
    }

    if (this.y < 140) { this.y = 140; this.vy = Math.max(0, this.vy); }
    this.x = clamp(this.x, CONFIG.STAGE_PAD, CONFIG.W - CONFIG.STAGE_PAD);
    this._updateCloth(dt, this.getPose());
  }

  _emitMoveVfx(vfx, audio) {
    if (!vfx) return;
    const f = this.facing;
    if (this.moveKey === 'k1') {
      if (this.charId === 2) {
        vfx.spawnSlash(this.x + f * 48, this.y - 130, 108, 18, f > 0 ? -0.55 : Math.PI - 0.45, f > 0 ? 0.45 : Math.PI + 0.55, 11, this.pal, 0.13, 'front', false);
      } else if (this.charId === 3) {
        for (const dy of [-14, 0, 14]) {
          vfx.spawnSlash(this.x + f * 48, this.y - 132 + dy, 96, 16, f > 0 ? -0.75 : Math.PI - 0.55, f > 0 ? 0.55 : Math.PI + 0.75, 9, this.pal, 0.14, 'front', false);
        }
      } else if (this.charId === 4) {
        vfx.spawnSlash(this.x + f * 44, this.y - 132, 92, 28, f > 0 ? -0.9 : Math.PI - 0.6, f > 0 ? 0.6 : Math.PI + 0.9, 15, this.pal, 0.14);
        vfx.spawnRing(this.x + f * 78, this.y - 132, 8, 56, this.pal.hot, 0.16, 5);
      } else {
        vfx.spawnSlash(this.x + f * 32, this.y - 134, 76, 26, f > 0 ? -0.9 : Math.PI - 0.5, f > 0 ? 0.5 : Math.PI + 0.9, 14, this.pal, 0.13);
      }
    } else if (this.moveKey === 'k2') {
      if (this.charId === 3) {
        vfx.spawnSlash(this.x + f * 46, this.y - 134, 112, 34, f > 0 ? -1.2 : Math.PI - 0.65, f > 0 ? 0.65 : Math.PI + 1.2, 18, this.pal, 0.17);
        vfx.spawnSlash(this.x + f * 52, this.y - 118, 98, 28, f > 0 ? -0.95 : Math.PI - 0.85, f > 0 ? 0.85 : Math.PI + 0.95, 14, this.pal, 0.15);
        vfx.spawnCloud(this.x + f * 78, this.y - 126, f * 120, -30, 24, this.pal, 0.22, false);
      } else if (this.charId === 4) {
        vfx.spawnSlash(this.x + f * 46, this.y - 128, 110, 38, f > 0 ? -1.2 : Math.PI - 0.7, f > 0 ? 0.7 : Math.PI + 1.2, 20, this.pal, 0.17);
        vfx.spawnRing(this.x + f * 88, this.y - 128, 12, 78, this.pal.mid, 0.2, 7);
        vfx.spawnCloud(this.x + f * 78, this.y - 128, f * 110, -20, 22, this.pal, 0.22, false);
      } else {
        vfx.spawnSlash(this.x + f * 40, this.y - 128, 96, 36, f > 0 ? -1.1 : Math.PI - 0.65, f > 0 ? 0.65 : Math.PI + 1.1, 20, this.pal, 0.16);
      }
    } else if (this.moveKey === 'k3') {
      const sx = this.x + f * 102;
      vfx.spawnSlash(this.x + f * 38, this.y - 102, 122, 100, f > 0 ? -1.8 : Math.PI - 0.35, f > 0 ? 0.35 : Math.PI + 1.8, 30, this.pal, 0.22, 'front', true);
      vfx.burstSlam(sx, CONFIG.GROUND_Y, this.pal, f);
      if (this.charId === 3) {
        vfx.spawnRing(sx, CONFIG.GROUND_Y - 12, 16, 155, this.pal.mid, 0.28, 12, 0.34);
        vfx.spawnBolt(sx, CONFIG.GROUND_Y - 220, sx, CONFIG.GROUND_Y, this.pal, 14, 0.2, true, false);
        vfx.spawnCloud(sx, CONFIG.GROUND_Y - 36, 0, -140, 32, this.pal, 0.3, false);
      } else if (this.charId === 4) {
        vfx.spawnRing(sx, CONFIG.GROUND_Y - 10, 18, 185, this.pal.hot, 0.3, 14, 0.32);
        vfx.spawnRing(sx, CONFIG.GROUND_Y - 10, 12, 125, '#ffffff', 0.22, 8, 0.30);
        vfx.spawnBolt(sx, CONFIG.GROUND_Y - 250, sx, CONFIG.GROUND_Y, this.pal, 14, 0.2, false, false);
      }
      vfx.addShake(15, f * 8, 12, f * 0.025);
      if (audio) audio.playSfx('heavy');
    } else if (this.moveKey === 'sweep') {
      vfx.spawnSlash(this.x + f * 10, this.y - 30, 142, 32, Math.PI, Math.PI * 2, 22, this.pal, 0.22, 'back', false);
      vfx.spawnSlash(this.x + f * 10, this.y - 30, 142, 32, 0, Math.PI, 28, this.pal, 0.22, 'front', true);
      vfx.burstDust(this.x + f * 58, CONFIG.GROUND_Y, 5, 190);
      vfx.addShake(8, f * 6, 4);
    } else if (this.moveKey === 'airK') {
      vfx.spawnSlash(this.x + f * 30, this.y - 82, 90, 50, f > 0 ? -0.7 : Math.PI - 1.1, f > 0 ? 1.1 : Math.PI + 0.7, 22, this.pal, 0.18);
    }
  }

  getHurtbox() {
    if (this.state === 'knockdown' || this.state === 'ko') {
      return { x: this.x - 56, y: this.y - 46, w: 112, h: 46 };
    }
    if (this.state === 'crouch' || (this.state === 'attack' && this.moveKey === 'sweep')) {
      return { x: this.x - 38, y: this.y - 122, w: 76, h: 122 };
    }
    return { x: this.x - 36, y: this.y - 192, w: 72, h: 192 };
  }

  getHitbox() {
    if (this.state !== 'attack' || !this.moveKey || this.moveHit) return null;
    const mv = CONFIG.MOVES[this.moveKey];
    if (!mv || mv.reach <= 0) return null;
    if (this.moveTime < mv.start || this.moveTime > mv.end) return null;
    const x = this.facing > 0 ? this.x + 10 : this.x - 10 - mv.reach;
    return { x, y: this.y + mv.y0, w: mv.reach, h: mv.y1 - mv.y0, move: mv, key: this.moveKey };
  }

  receiveHit(info, attacker, callbacks) {
    const { audio, vfx, stage, onHitstop, onHit } = callbacks;
    if (this.invulnTime > 0 || this.state === 'ko' || this.state === 'ult') return false;

    const dir = info.dir || (attacker ? (attacker.x <= this.x ? 1 : -1) : 1);
    const hitX = clamp(info.hitX ?? (this.x - dir * 18), CONFIG.STAGE_PAD, CONFIG.W - CONFIG.STAGE_PAD);
    const hitY = info.hitY ?? (this.y - (info.kind === 'sweep' ? 36 : 126));
    const pal = attacker ? attacker.pal : ENERGY[1 - this.id];
    const isBlocking = this.state === 'block' && !this.guardBroken && !info.unblockable && this.facing !== dir;

    if (isBlocking) {
      this.guard = Math.max(0, this.guard - (info.gDmg || 14));
      this.guardRegenDelay = 1.1;
      const chip = this.infiniteHp ? 0 : Math.max(0, info.chip || 0);
      if (!this.infiniteHp && this.hp > 1) this.hp = Math.max(1, this.hp - chip);
      this.vx = dir * (info.kb || 220) * 0.52;
      this.stunTime = info.blkstun || 0.16;

      if (attacker && info.energy) {
        attacker.addEnergy(Math.round(info.energy * CONFIG.BLOCK_ENERGY_RATIO), audio, vfx);
      }

      if (this.guard <= 0) {
        this.guardBroken = true;
        this.state = 'hit';
        this.stateTime = 0;
        this.stunTime = 0.72;
        this.hitFlash = 0.22;
        if (attacker) attacker.addEnergy(CONFIG.GUARD_BREAK_ENERGY, audio, vfx);
        if (audio) audio.playSfx('guardbreak');
        if (vfx) {
          vfx.burstHit(hitX, hitY, pal, true, false, dir);
          vfx.spawnRing(hitX, hitY, 12, 165, '#4ade80', 0.28, 12);
          vfx.spawnCallout(this.x, this.y - 205, 'GUARD BREAK!', '#ef4444', 28);
          vfx.addShake(14, dir * 10, 6);
        }
        if (onHitstop) onHitstop(0.11);
        if (onHit) onHit({ defender: this, attacker, blocked: true, guardBreak: true, blackSpark: false, dmg: chip, key: info.key, kind: info.kind, heavy: Boolean(info.heavy) });
      } else {
        if (audio) audio.playSfx('block');
        if (vfx) {
          vfx.spawnRing(hitX, hitY, 10, 68, '#4ade80', 0.16, 7);
          for (let i = 0; i < 6; i++) {
            vfx.spawnSpark(hitX, hitY, -dir * rand(120, 380), rand(-240, 240), '#86efac', 14, 0.16);
          }
          vfx.addShake((info.shake || 5) * 0.45, dir * 4, 0);
        }
        if (onHitstop) onHitstop((info.hitstop || 0.04) * 0.65);
        if (onHit) onHit({ defender: this, attacker, blocked: true, guardBreak: false, blackSpark: false, dmg: chip, key: info.key, kind: info.kind, heavy: Boolean(info.heavy) });
      }
      return true;
    }

    const isBlackSpark = Boolean(info.blackSpark);
    const dmgMul = isBlackSpark ? 1.25 : 1.0;
    const dmg = Math.round((info.dmg || 50) * dmgMul);
    this.hp = this.infiniteHp ? CONFIG.MAX_HP : Math.max(0, this.hp - dmg);
    this.hitFlash = info.heavy || isBlackSpark ? 0.18 : 0.1;
    this.moveKey = null;
    this.comboStep = 0;
    this.comboQueued = false;
    this.facing = -dir;
    this.vx = dir * (info.kb || 240);
    if (info.up && info.up < 0) {
      this.vy = info.up;
      this.grounded = false;
    }
    this.stunTime = info.hitstun || 0.28;
    this.scaleX = 0.86;
    this.scaleY = 1.13;
    this.kickCloth(info.heavy ? 920 : 480, info.heavy ? -320 : -140);

    if (this.hp <= 0) {
      this.gravityHold = 0;
      this.state = 'ko';
      this.stateTime = 0;
      this.vy = Math.min(this.vy, -460);
      this.vx = dir * 480;
      this.grounded = false;
    } else if (info.kind === 'gravity') {
      // 重力球命中（未格擋）：吸住並硬控 1 秒
      this.gravityHold = CONFIG.GRAVITY_HOLD_TIME;
      this.gravityX = hitX;
      this.gravityY = hitY;
      this.vx = 0;
      this.vy = 0;
      this.grounded = false;
      this.stunTime = Math.max(this.stunTime, CONFIG.GRAVITY_HOLD_TIME + 0.08);
      this.state = 'hit';
      this.stateTime = 0;
    } else if (this.gravityHold > 0) {
      // 處於重力球硬控期間遭受追擊：照常扣血，維持被吸住不飛出
      this.vx = 0;
      this.vy = 0;
      this.state = 'hit';
      this.stateTime = 0;
    } else if (info.knock && this.grounded) {
      this.state = 'knockdown';
      this.stateTime = 0;
    } else {
      this.state = 'hit';
      this.stateTime = 0;
    }

    if (attacker) {
      attacker.comboCount += 1;
      attacker.comboTimer = 1.45;
      if (attacker.comboCount > attacker.maxCombo) attacker.maxCombo = attacker.comboCount;
      let gain = info.energy || 0;
      if (isBlackSpark) gain += CONFIG.BLACK_SPARK_ENERGY;
      attacker.addEnergy(gain, audio, vfx);
    }

    if (audio) {
      if (isBlackSpark) audio.playSfx('blackspark');
      else if (info.heavy) audio.playSfx('heavy');
      else audio.playSfx(info.key === 'k2' ? 'hit2' : 'hit1');
    }

    if (vfx) {
      vfx.burstHit(hitX, hitY, pal, Boolean(info.heavy), isBlackSpark, dir);
      vfx.addShake(info.shake || 6, dir * (info.heavy ? 12 : 5), info.heavy ? 6 : 2, dir * (info.heavy ? 0.022 : 0.008));
      if (isBlackSpark) {
        vfx.spawnCallout(hitX, hitY - 46, 'BLACK SPARK!', pal.hot, 32);
      } else if (info.kind === 'sweep') {
        vfx.spawnCallout(this.x, this.y - 175, 'SWEEP!', '#fde047', 26);
      }
    }

    if (stage && (info.heavy || isBlackSpark)) {
      stage.addScar(hitX, hitY - 60, rand(-0.7, 0.7), rand(90, 190), pal.mid);
    }

    if (onHitstop) {
      onHitstop(isBlackSpark ? 0.14 : (info.hitstop || 0.045));
    }
    if (onHit) {
      onHit({ defender: this, attacker, blocked: false, guardBreak: false, blackSpark: isBlackSpark, dmg, key: info.key, kind: info.kind, heavy: Boolean(info.heavy) });
    }
    return true;
  }

  getExpr() {
    if (this.state === 'ko') return 'ko';
    if (this.state === 'hit' || this.state === 'knockdown') return 'hit';
    if (this.state === 'ult') return 'ult';
    if (this.state === 'attack') return 'atk';
    if (this.state === 'block') return 'block';
    if (this.state === 'win') return 'win';
    return 'idle';
  }

  /* 計算角色 2-Bone IK 局部骨架（原點為腳底中心，面朝 +X，約 5.5 頭身 3/4 透視比例）
     注意：面朝右(+X)的 3/4 視角中，遠側(B)肩膀/手在前方(+X)，近側(F)肩膀/手在後方(-X) */
  getPose() {
    const t = this.animTime;
    const isP1 = this.charId === 0;
    const isLiang = this.charId === 2;
    const isChen = this.charId === 3;
    const isMonk = this.charId === 4;
    const breath = Math.sin(t * (isP1 ? 4.6 : isLiang ? 3.2 : (isChen || isMonk) ? 2.6 : 3.6) + this.id * 1.5) * (isP1 ? 3.0 : isLiang ? 2.2 : isMonk ? 1.8 : isChen ? 2.8 : 2.0);
    const sway = this.coatLag * 10;

    // 預設戰鬥待機（各角色具不同格鬥性格站姿）
    const p = isP1 ? {
      // 林陽：熱血前傾拳擊架勢（遠手前刺警戒，近手護於下顎）
      hipX: 0, hipY: -94 + breath * 0.65,
      torsoAng: 0.16,
      handBX: 46, handBY: -144 + breath,
      handFX: 18, handFY: -136 + breath * 0.85,
      footBX: 38, footBY: -5,
      footFX: -34, footFY: -5,
      coatSway: sway,
      autoUpper: true,
      glowF: false, glowB: false, glowFoot: false
    } : {
      // 陸鋒：冷靜沉穩格鬥架勢（挺拔、遠手前探、近手蓄勢於腰際）
      hipX: -2, hipY: -98 + breath * 0.5,
      torsoAng: 0.05,
      handBX: 48, handBY: -140 + breath * 0.8,
      handFX: -14, handFY: -112 + breath * 0.6,
      footBX: 34, footBY: -5,
      footFX: -32, footFY: -5,
            coatSway: sway,
      autoUpper: true,
      glowF: false, glowB: false, glowFoot: false,
      staffAng: -0.38
    };
    if (isMonk) {
      p.hipX = -1; p.hipY = -98 + breath * 0.5;
      p.torsoAng = 0.01;
      p.handBX = 28; p.handBY = -142 + breath * 0.5;
      p.handFX = -18; p.handFY = -108 - breath * 0.4;
      p.footBX = 34; p.footFX = -34;
    }
    if (isChen) {
      p.hipX = -2; p.hipY = -98 + breath * 0.6;
      p.torsoAng = 0.03;
      p.handBX = 38; p.handBY = -146 + breath * 0.7;
      p.handFX = -20; p.handFY = -104 - breath * 0.5;
      p.footBX = 34; p.footFX = -30;
    }
    if (isLiang) {
      // 阿明：逍遙劍客仗劍式（身姿挺拔、遠手立劍指、近手持三尺長劍斜指前方，露出腰間酒葫蘆）
      p.hipX = -1; p.hipY = -98 + breath * 0.45;
      p.torsoAng = 0.05;
      p.handBX = 45; p.handBY = -136 + breath * 0.65;
      p.handFX = 16; p.handFY = -110 + breath * 0.4;
      p.footBX = 37; p.footFX = -34;
      p.staffAng = -0.30 + Math.sin(t * 3.0) * 0.035;
    }

    if (this.state === 'walk') {
      const cyc = t * 11.5;
      const fwd = this.vx * this.facing >= 0 ? 1 : -1;
      const s = Math.sin(cyc) * fwd;
      const c = Math.cos(cyc);
      p.hipY = -95 - Math.abs(s) * 5;
      p.torsoAng = fwd > 0 ? 0.24 : -0.05;
      p.footBX = s * 38;
      p.footBY = -5 - Math.max(0, c) * 24;
      p.footFX = -s * 38;
      p.footFY = -5 - Math.max(0, -c) * 24;
      p.handBX = 30 - s * 22;
      p.handBY = -128 + Math.abs(s) * 6;
      p.handFX = 0 + s * 24;
      p.handFY = -120 + Math.abs(s) * 6;
    } else if (this.state === 'crouch') {
      p.hipX = -8; p.hipY = -56;
      p.torsoAng = 0.42;
      p.handBX = 46; p.handBY = -86;
      p.handFX = 10; p.handFY = -76;
      p.footBX = 34; p.footBY = -5;
      p.footFX = -34; p.footFY = -5;
    } else if (this.state === 'jump') {
      const rising = this.vy < 0;
      p.hipY = -108;
      p.torsoAng = rising ? 0.14 : 0.26;
      p.footBX = rising ? 28 : 20; p.footBY = rising ? -48 : -28;
      p.footFX = rising ? -30 : -22; p.footFY = rising ? -26 : -44;
      p.handBX = rising ? 42 : 48; p.handBY = rising ? -160 : -148;
      p.handFX = -20; p.handFY = rising ? -142 : -158;
    } else if (this.state === 'block') {
      p.hipX = -10; p.hipY = -84;
      p.torsoAng = -0.08;
      p.handBX = 34; p.handBY = -148;
      p.handFX = 22; p.handFY = -132;
      p.footBX = 28; p.footBY = -5;
      p.footFX = -36; p.footFY = -5;
    } else if (this.state === 'hit') {
      p.hipX = -12; p.hipY = -90;
      p.torsoAng = -0.34;
      p.handBX = 22; p.handBY = -124;
      p.handFX = -42; p.handFY = -126;
      p.footBX = 20; p.footBY = -10;
      p.footFX = -32; p.footFY = -5;
    } else if (this.state === 'knockdown' || this.state === 'ko') {
      p.autoUpper = false;
      p.hipX = -6; p.hipY = -20;
      p.torsoAng = -1.44;
      p.shFX = -48; p.shFY = -26;
      p.shBX = -50; p.shBY = -18;
      p.headX = -72; p.headY = -24;
      p.handFX = -22; p.handFY = -10;
      p.handBX = -70; p.handBY = -10;
      p.footBX = 54; p.footBY = -6;
      p.footFX = 66; p.footFY = -14;
    } else if (this.state === 'wakeup') {
      const u = clamp(this.stateTime / 0.24, 0, 1);
      p.hipY = lerp(-36, -94, easeOut(u));
      p.torsoAng = lerp(0.68, 0.1, easeOut(u));
      p.handBX = lerp(38, 44, u); p.handBY = lerp(-14, -140, u);
      p.handFX = -8; p.handFY = lerp(-42, -124, u);
      p.footBX = 30; p.footBY = -5;
      p.footFX = -28; p.footFY = -5;
    } else if (this.state === 'win') {
      p.hipY = -100 + breath * 0.35;
      p.torsoAng = isP1 ? -0.06 : 0.0;
      p.handFX = isP1 ? 16 : 6;
      p.handFY = isP1 ? -216 + breath : -166 + breath * 0.4;
      p.handBX = 16; p.handBY = -108;
      p.footBX = 28; p.footBY = -5;
      p.footFX = -26; p.footFY = -5;
    } else if (this.state === 'ult') {
      p.hipY = -92;
      p.glowF = true; p.glowB = true;
      if (this.ultPose === 'charge') {
        p.torsoAng = -0.18;
        p.handBX = 26; p.handBY = -146;
        p.handFX = -24; p.handFY = -138;
        p.footBX = 44; p.footBY = -5;
        p.footFX = -42; p.footFY = -5;
      } else if (this.ultPose === 'beam') {
        p.torsoAng = 0.34;
        p.handBX = 92; p.handBY = -134;
        p.handFX = 78; p.handFY = -124;
        p.footBX = 50; p.footBY = -5;
        p.footFX = -48; p.footFY = -5;
      } else {
        p.torsoAng = 0.44;
        p.handBX = -38; p.handBY = -114;
        p.handFX = 94; p.handFY = -158;
        p.footBX = 50; p.footBY = -5;
        p.footFX = -46; p.footFY = -5;
      }
    } else if (this.state === 'attack' && this.moveKey) {
      const mv = CONFIG.MOVES[this.moveKey];
      const u = clamp(this.moveTime / mv.dur, 0, 1);
      const act = u < 0.25 ? easeOut(u / 0.25) : u < 0.65 ? 1 : 1 - easeIn((u - 0.65) / 0.35);

      if (this.moveKey === 'k1') {
        // 第一段：遠手（前手）高速直拳刺擊
        p.torsoAng = lerp(0.12, 0.3, act);
        p.hipX = lerp(0, 12, act);
        p.handBX = lerp(44, 106, act); p.handBY = -138;
        p.handFX = lerp(16, -20, act); p.handFY = -126;
        p.footBX = lerp(36, 48, act);
        p.glowB = act > 0.5;
      } else if (this.moveKey === 'k2') {
        // 第二段：轉肩近手（後手）重直拳／勾拳
        p.torsoAng = lerp(-0.06, 0.42, act);
        p.hipX = lerp(-4, 20, act);
        p.handFX = lerp(-26, 98, act); p.handFY = lerp(-118, -142, act);
        p.handBX = lerp(42, -14, act); p.handBY = -120;
        p.footBX = lerp(36, 52, act);
        p.glowF = act > 0.45;
      } else if (this.moveKey === 'k3') {
        // 第三段：雙手高舉蓄力後近手重砸地面
        if (this.moveTime < mv.start) {
          const w = easeOut(this.moveTime / mv.start);
          p.hipY = lerp(-96, -118, w);
          p.torsoAng = lerp(0.12, -0.34, w);
          p.handFX = -6; p.handFY = -222;
          p.handBX = 20; p.handBY = -212;
        } else {
          const s = easeOut(clamp((this.moveTime - mv.start) / 0.16, 0, 1));
          p.hipX = lerp(0, 28, s);
          p.hipY = lerp(-112, -62, s);
          p.torsoAng = lerp(-0.2, 0.72, s);
          p.handFX = lerp(16, 96, s); p.handFY = lerp(-200, -10, s);
          p.handBX = -20; p.handBY = -134;
          p.footBX = 50; p.footFX = -44;
        }
        p.glowF = true;
      } else if (this.moveKey === 'sweep') {
        // 橫掃腿：近手撐地，前腿大幅橫掃
        p.hipX = lerp(-4, 16, act);
        p.hipY = lerp(-88, -36, act);
        p.torsoAng = lerp(0.1, -0.56, act);
        p.handFX = -46; p.handFY = -8;
        p.handBX = 28; p.handBY = -68;
        p.footBX = -22; p.footBY = -5;
        p.footFX = lerp(-10, 110, act); p.footFY = -10;
        p.glowFoot = act > 0.4;
      } else if (this.moveKey === 'airK') {
        p.hipY = -108;
        p.torsoAng = -0.26;
        p.footFX = lerp(-16, 92, act); p.footFY = lerp(-44, -56, act);
        p.footBX = -30; p.footBY = -34;
        p.handBX = 36; p.handBY = -148;
        p.handFX = -34; p.handFY = -138;
        p.glowFoot = act > 0.4;
      } else if (this.moveKey === 'ranged' || this.moveKey === 'gravity') {
        p.torsoAng = lerp(-0.1, 0.32, act);
        p.handBX = lerp(14, 92, act); p.handBY = -136;
        p.handFX = lerp(-18, 72, act); p.handFY = -126;
        p.footBX = 44; p.footFX = -42;
        p.glowF = act > 0.35; p.glowB = act > 0.35;
      }
    }

    // 阿明專屬長劍劍術姿勢與劍身角度
    if (isLiang) {
      if (this.state === 'walk') {
        const fwd = this.vx * this.facing >= 0 ? 1 : -1;
        if (fwd > 0) {
          // 疾步拖劍前行（劍尖斜指身後下方，遠手劍指開路）
          p.torsoAng = 0.20;
          p.handFX = -14; p.handFY = -102;
          p.handBX = 42; p.handBY = -132;
          p.staffAng = 2.58 + Math.sin(t * 11.5) * 0.06;
        } else {
          // 退步警戒
          p.torsoAng = -0.04;
          p.handFX = 18; p.handFY = -116;
          p.handBX = 38; p.handBY = -138;
          p.staffAng = -0.52;
        }
      } else if (this.state === 'block') {
        p.handFX = 26; p.handFY = -122;
        p.staffAng = -1.48;
      } else if (this.state === 'jump') {
        // 御風輕功姿態
        const rising = this.vy < 0;
        p.handBX = rising ? 46 : 42; p.handBY = rising ? -152 : -144;
        p.handFX = rising ? -16 : 12; p.handFY = rising ? -112 : -122;
        p.staffAng = rising ? 2.42 : 0.36;
      } else if (this.state === 'hit') {
        p.staffAng = -1.85;
      } else if (this.state === 'knockdown' || this.state === 'ko') {
        p.staffAng = 0.08;
      } else if (this.state === 'win') {
        // 三尺長劍輕扛肩頭，昂首逍遙
        p.torsoAng = -0.04;
        p.handFX = 12; p.handFY = -152 + breath * 0.45;
        p.handBX = 14; p.handBY = -104;
        p.staffAng = -2.48 + Math.sin(t * 2.6) * 0.025;
      } else if (this.state === 'ult') {
        if (this.ultPose === 'charge') {
          p.handFX = 18; p.handFY = -132;
          p.handBX = 36; p.handBY = -148;
          p.staffAng = -1.55;
        } else if (this.ultPose === 'beam') {
          p.torsoAng = -0.08;
          p.handFX = 22; p.handFY = -196;
          p.handBX = 52; p.handBY = -142;
          p.staffAng = -1.48;
        } else if (this.ultPose === 'slash') {
          p.torsoAng = 0.22;
          p.handFX = 72; p.handFY = -136;
          p.handBX = -24; p.handBY = -126;
          p.staffAng = 0.04;
        } else {
          p.torsoAng = 0.42;
          p.handFX = 78; p.handFY = -102;
          p.handBX = -30; p.handBY = -136;
          p.staffAng = 0.72;
        }
      } else if (this.state === 'attack' && this.moveKey) {
        const mv = CONFIG.MOVES[this.moveKey];
        const u = clamp(this.moveTime / mv.dur, 0, 1);
        const act = u < 0.25 ? easeOut(u / 0.25) : u < 0.65 ? 1 : 1 - easeIn((u - 0.65) / 0.35);
        if (this.moveKey === 'k1') {
          // 疾刺
          p.handFX = lerp(-10, 90, act); p.handFY = -130;
          p.handBX = lerp(32, -18, act); p.handBY = -124;
          p.staffAng = lerp(-0.18, 0.02, act);
          p.glowF = act > 0.45; p.glowB = false;
        } else if (this.moveKey === 'k2') {
          // 斜撩上挑
          p.handFX = lerp(18, 82, act); p.handFY = lerp(-96, -162, act);
          p.staffAng = lerp(0.88, -1.08, act);
          p.glowF = act > 0.4;
        } else if (this.moveKey === 'k3') {
          // 力劈華山
          if (this.moveTime < mv.start) {
            const w = easeOut(this.moveTime / mv.start);
            p.staffAng = lerp(-0.5, -2.35, w);
          } else {
            const s = easeOut(clamp((this.moveTime - mv.start) / 0.16, 0, 1));
            p.staffAng = lerp(-2.2, 0.56, s);
          }
          p.glowF = true;
        } else if (this.moveKey === 'sweep') {
          p.handFX = lerp(-26, 74, act); p.handFY = -26;
          p.staffAng = lerp(-2.6, 0.16, act);
          p.glowF = act > 0.35;
        } else if (this.moveKey === 'airK') {
          p.handFX = lerp(-12, 76, act); p.handFY = lerp(-148, -92, act);
          p.staffAng = lerp(-1.25, 0.68, act);
          p.glowF = act > 0.35;
        } else if (this.moveKey === 'ranged') {
          // 揮劍斬出劍氣
          p.torsoAng = lerp(-0.16, 0.34, act);
          p.handFX = lerp(-22, 82, act); p.handFY = lerp(-162, -108, act);
          p.handBX = lerp(26, -24, act); p.handBY = -126;
          p.staffAng = lerp(-1.55, 0.62, act);
          p.glowF = act > 0.3; p.glowB = false;
        } else if (this.moveKey === 'gravity') {
          // 橫劍於側，遠手劍指前推凝出重力球
          p.torsoAng = lerp(-0.08, 0.26, act);
          p.handBX = lerp(22, 88, act); p.handBY = -132;
          p.handFX = lerp(10, -16, act); p.handFY = -112;
          p.staffAng = -0.35;
          p.glowB = act > 0.3; p.glowF = false;
        }
      }
    }

    if (isChen) {
      if (this.state === 'walk') {
        p.torsoAng = this.vx * this.facing >= 0 ? 0.14 : -0.06;
        p.handBX = 36; p.handBY = -142 + breath * 0.5;
        p.handFX = -24; p.handFY = -106;
      } else if (this.state === 'ult') {
        if (this.ultPose === 'charge') {
          p.torsoAng = -0.08;
          p.handBX = 26; p.handBY = -144;
          p.handFX = 22; p.handFY = -142;
        } else if (this.ultPose === 'beam' || this.ultPose === 'slash') {
          p.torsoAng = -0.14;
          p.handBX = 78; p.handBY = -168;
          p.handFX = -54; p.handFY = -162;
        } else {
          p.torsoAng = 0.18;
          p.handBX = 74; p.handBY = -126;
          p.handFX = -18; p.handFY = -152;
        }
      } else if (this.state === 'win') {
        p.torsoAng = -0.05;
        p.handBX = 30; p.handBY = -154 + breath * 0.5;
        p.handFX = -18; p.handFY = -104;
      }
    }

    if (isMonk) {
      if (this.state === 'walk') {
        p.torsoAng = this.vx * this.facing >= 0 ? 0.10 : -0.04;
        p.handBX = 28; p.handBY = -142 + breath * 0.4;
        p.handFX = -20; p.handFY = -108;
      } else if (this.state === 'ult') {
        if (this.ultPose === 'charge') {
          p.torsoAng = -0.02;
          p.handBX = 25; p.handBY = -144;
          p.handFX = 21; p.handFY = -143;
        } else if (this.ultPose === 'beam' || this.ultPose === 'slash') {
          p.torsoAng = 0.24;
          p.handBX = 86; p.handBY = -138;
          p.handFX = 18; p.handFY = -124;
        } else {
          p.torsoAng = 0.14;
          p.handBX = 58; p.handBY = -196;
          p.handFX = 62; p.handFY = -112;
        }
      } else if (this.state === 'win') {
        p.torsoAng = 0.04;
        p.handBX = 25; p.handBY = -146 + breath * 0.4;
        p.handFX = 21; p.handFY = -145 + breath * 0.4;
      }
    }

        // 依軀幹角度計算 3/4 視角肩頸與頭部位置（近肩在 -X、遠肩在 +X）
    if (p.autoUpper) {
      const torsoLen = 56;
      const sx = p.hipX + Math.sin(p.torsoAng) * torsoLen;
      const sy = p.hipY - Math.cos(p.torsoAng) * torsoLen;
      const cosT = Math.cos(p.torsoAng);
      const sinT = Math.sin(p.torsoAng);
      p.shFX = sx - cosT * 11 - sinT * 2;
      p.shFY = sy - sinT * 11 + cosT * 2;
      p.shBX = sx + cosT * 11;
      p.shBY = sy + sinT * 11;
      p.headX = sx + sinT * 20;
      p.headY = sy - cosT * 20;
    }

    return p;
  }

  _drawPose(ctx, p, silhouette = null, eyeFlash = false, vfx = null, clothOverride = null) {
    const ch = this.ch;
    const isP1 = this.charId === 0;
    const isLiang = this.charId === 2;
    const isChen = this.charId === 3;
    const isMonk = this.charId === 4;
    const hasRobe = isLiang || isChen || isMonk;
    const thigh = 51, shin = 51;
    const upper = 39, fore = 36;

    // 2-Bone IK 解算（3/4 視角：遠臀 +5，近臀 -5；腿往前彎 -1，手往後彎 +1）
    const legB = solveIK(p.hipX + 5, p.hipY, p.footBX, p.footBY, thigh, shin, -1);
    const legF = solveIK(p.hipX - 5, p.hipY, p.footFX, p.footFY, thigh, shin, -1);
    const armB = solveIK(p.shBX, p.shBY, p.handBX, p.handBY, upper, fore, 1);
    const armF = solveIK(p.shFX, p.shFY, p.handFX, p.handFY, upper, fore, 1);

    const shoeAng = (leg, fy) => {
      if (this.grounded && fy >= -10 && this.moveKey !== 'sweep' && this.state !== 'knockdown' && this.state !== 'ko') return 0;
      if (this.moveKey === 'sweep' || this.moveKey === 'airK') return 0.28;
      if (this.state === 'knockdown' || this.state === 'ko') return 1.1;
      return clamp((Math.atan2(leg.ey - leg.jy, leg.ex - leg.jx) - Math.PI * 0.5) * 0.45, -0.45, 0.55);
    };

    const backCoatShade = this.altPalette ? ch.coatSh : (isP1 ? '#806b4f' : isLiang ? '#b8c1ce' : isChen ? '#080510' : isMonk ? '#78350f' : '#0b1628');
    const backPantShade = this.altPalette ? ch.pantsSh : (isP1 ? '#11233b' : isLiang ? '#0c0f14' : isChen ? '#06040b' : isMonk ? '#240c02' : '#08101c');
    const sleeveFill = ch.coat;
    const sleeveShade = ch.coatSh;
    const sleeveBackShade = hasRobe ? (ch.coatDeep || '#98a2b3') : backCoatShade;
    const sleeveHi = ch.coatHi;
    const cuffCol = hasRobe ? (ch.robeTrim || ch.belt) : (isP1 ? (this.altPalette ? '#475569' : '#b8a080') : '#f1f5f9');
    const cuffLen = hasRobe ? 10 : (isP1 ? 7 : 5);
    const sway = p.coatSway || 0;

    const cData = hasRobe ? (clothOverride || (this.cloth ? {
      cape: this.cloth.cape.nodes, skirtL: this.cloth.skirtL.nodes, skirtR: this.cloth.skirtR.nodes,
      sash1: this.cloth.sash1.nodes, sash2: this.cloth.sash2.nodes,
      hairTail: this.cloth.hairTail.nodes, hairRib1: this.cloth.hairRib1.nodes,
      hairRib2: this.cloth.hairRib2.nodes, tassel: this.cloth.tassel.nodes
    } : null)) : null;

    if (isChen) {
      drawGhostOrbitals(ctx, ch, this.pal, p.hipX, p.hipY - 34, this.animTime, false, this.awakened, silhouette);
    } else if (isMonk) {
      drawBuddhaHalo(ctx, ch, this.pal, p.hipX, p.hipY - 56, this.animTime, false, this.awakened, silhouette);
    }

    // ===== 1. 外套後擺（阿明／陳童使用多節動態布料長袍後披） =====
    if (hasRobe) {
      if (cData && cData.cape) {
        drawClothRibbon(ctx, cData.cape, 16, isChen ? 44 : 40, {
          fill: ch.coatSh, shade: ch.coatDeep || '#a2aebf',
          trim: ch.robeTrim || '#1f4e43', gold: ch.robeGold || '#d4af37',
          inkW: 2.3, foldCount: 3, splitEnd: isChen ? 0.35 : 0.25, silhouette
        });
      }
      if (isLiang && this.state !== 'knockdown' && this.state !== 'ko') {
        drawScabbard(ctx, ch, p.hipX, p.hipY, p.torsoAng, silhouette);
      }
    } else if (this.state !== 'knockdown' && this.state !== 'ko') {
      ctx.save();
      ctx.translate(p.hipX, p.hipY);
      ctx.rotate(p.torsoAng);
      ctx.beginPath();
      if (isP1) {
        ctx.moveTo(-16, -42);
        ctx.lineTo(8, -42);
        ctx.lineTo(10, 12);
        ctx.quadraticCurveTo(-8 - sway * 0.5, 22, -28 - sway, 18);
        ctx.quadraticCurveTo(-24 - sway * 0.5, -10, -16, -42);
      } else {
        ctx.moveTo(-17, -44);
        ctx.lineTo(10, -44);
        ctx.lineTo(12, 24);
        ctx.quadraticCurveTo(-6 - sway * 0.7, 46, -34 - sway * 1.45, 40);
        ctx.quadraticCurveTo(-25 - sway * 0.6, 2, -17, -44);
      }
      ctx.closePath();
      ctx.fillStyle = silhouette || backCoatShade;
      ctx.fill();
      if (!silhouette) {
        ctx.strokeStyle = FIGHTER_INK;
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }
      ctx.restore();
    }

    // ===== 2. 遠手臂（無縫雙段＋阿明／陳童飄逸寬袖）與拳頭 =====
    if (hasRobe) {
      drawWideSleeveDrape(ctx, ch, p.shBX, p.shBY, armB.jx, armB.jy, armB.ex, armB.ey, this.sleeveLagB.x, this.sleeveLagB.y, this.animTime, false, silhouette);
    }
    drawLimbChain(ctx, p.shBX, p.shBY, armB.jx, armB.jy, armB.ex, armB.ey, 10.2, 8.4, 7.0, {
      fill1: sleeveShade, shade1: sleeveBackShade,
      cuffColor: cuffCol, cuffLen, creaseSide: -1, silhouette
    });
    const angArmB = Math.atan2(armB.ey - armB.jy, armB.ex - armB.jx);
    if ((isLiang || isChen) && (this.state === 'idle' || this.state === 'walk' || this.state === 'jump' || this.state === 'ult' || this.state === 'win' || (this.state === 'attack' && (this.moveKey === 'ranged' || this.moveKey === 'gravity')))) {
      drawSwordHand(ctx, ch, armB.ex, armB.ey, angArmB, silhouette);
    } else {
      drawFist(ctx, ch, this.pal, armB.ex, armB.ey, angArmB, Boolean(p.glowB), silhouette, vfx);
    }

    // ===== 3. 遠腿（無縫雙段）與鞋 =====
    drawLimbChain(ctx, p.hipX + 5, p.hipY, legB.jx, legB.jy, legB.ex, legB.ey, 13.5, 10.8, 8.8, {
      fill1: ch.pantsSh, shade1: backPantShade,
      creaseSide: 1, silhouette
    });
    if (isLiang) drawShinWraps(ctx, ch, legB.jx, legB.jy, legB.ex, legB.ey, false, silhouette);
    drawShoe(ctx, ch, legB.ex, legB.ey, shoeAng(legB, p.footBY), false, silhouette);

    // ===== 4. 骨盆褲襠銜接塊 =====
    ctx.save();
    ctx.translate(p.hipX, p.hipY);
    ctx.rotate(p.torsoAng * 0.4);
    ctx.fillStyle = silhouette || ch.pants;
    ctx.beginPath();
    ctx.moveTo(-16, -8);
    ctx.lineTo(16, -8);
    ctx.lineTo(18, 12);
    ctx.quadraticCurveTo(0, 17, -18, 12);
    ctx.closePath();
    ctx.fill();
    if (!silhouette) {
      ctx.fillStyle = ch.pantsSh;
      ctx.beginPath();
      ctx.moveTo(-16, -8); ctx.lineTo(-1, -8); ctx.lineTo(-2, 14); ctx.lineTo(-18, 12);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = FIGHTER_INK;
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }
    ctx.restore();

    // ===== 5. 近腿（畫在軀幹前襟與腰帶之前，讓衣擺自然垂掛覆蓋大腿根部） =====
    drawLimbChain(ctx, p.hipX - 5, p.hipY, legF.jx, legF.jy, legF.ex, legF.ey, 14.0, 11.2, 9.0, {
      fill1: ch.pants, shade1: ch.pantsSh,
      hi1: isP1 ? 'rgba(96, 165, 250, 0.30)' : 'rgba(148, 163, 184, 0.24)',
      creaseSide: 1, silhouette
    });
    if (p.glowFoot && !silhouette && vfx && vfx.glows[this.pal.name]) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(vfx.glows[this.pal.name], legF.ex - 42, legF.ey - 42, 84, 84);
      ctx.restore();
    }
    if (isLiang) drawShinWraps(ctx, ch, legF.jx, legF.jy, legF.ex, legF.ey, true, silhouette);
    drawShoe(ctx, ch, legF.ex, legF.ey, shoeAng(legF, p.footFY), true, silhouette);

    // ===== 6. 軀幹（脖子、倒三角襯衫、領帶、腰帶、翻領開襟外套） =====
    ctx.save();
    ctx.translate(p.hipX, p.hipY);
    ctx.rotate(p.torsoAng);

    // 脖子（畫在襯衫領口與領帶後面）
    ctx.fillStyle = silhouette || ch.skinSh;
    ctx.fillRect(-5.2, -70, 10.6, 18);
    if (!silhouette) {
      ctx.strokeStyle = FIGHTER_INK;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(-5.2, -70); ctx.lineTo(-5.2, -54);
      ctx.moveTo(5.4, -70); ctx.lineTo(5.4, -54);
      ctx.stroke();
    }

    // 內搭白襯衫（V 型運動身形）
    ctx.beginPath();
    ctx.moveTo(-14.5, 0);
    ctx.lineTo(-19.5, -56);
    ctx.lineTo(19.5, -56);
    ctx.lineTo(14.5, 0);
    ctx.closePath();
    ctx.fillStyle = silhouette || ch.shirt;
    ctx.fill();

    if (!silhouette) {
      ctx.fillStyle = ch.shirtSh;
      ctx.beginPath();
      ctx.moveTo(-14.5, 0); ctx.lineTo(-19.5, -56); ctx.lineTo(-4, -56); ctx.lineTo(-3, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-5, -34); ctx.quadraticCurveTo(4, -31, 13, -35);
      ctx.stroke();
      ctx.strokeStyle = FIGHTER_INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-14.5, 0); ctx.lineTo(-19.5, -56); ctx.lineTo(19.5, -56); ctx.lineTo(14.5, 0);
      ctx.closePath();
      ctx.stroke();

      if (ch.tie) {
        const tieSwing = clamp(-sway * 0.42, -7, 9);
        ctx.fillStyle = ch.tie;
        ctx.beginPath();
        ctx.moveTo(-1.0, -52);
        ctx.lineTo(4.6, -52);
        ctx.lineTo(3.6, -46);
        ctx.lineTo(6.0 + tieSwing, -12);
        ctx.lineTo(2.4 + tieSwing, -5);
        ctx.lineTo(-0.8 + tieSwing, -12);
        ctx.lineTo(0.4, -46);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = FIGHTER_INK; ctx.lineWidth = 1.6; ctx.stroke();

        // 襯衫領角
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(-8, -58); ctx.lineTo(1, -49); ctx.lineTo(-11, -46); ctx.closePath();
        ctx.moveTo(10, -58); ctx.lineTo(3, -49); ctx.lineTo(12, -47); ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = FIGHTER_INK; ctx.lineWidth = 1.6; ctx.stroke();
      } else if (!hasRobe) {
        ctx.strokeStyle = FIGHTER_INK;
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        ctx.moveTo(-7, -56); ctx.quadraticCurveTo(2, -49, 10, -56);
        ctx.stroke();
      }

      if (!hasRobe) {
        // 腰帶與金屬扣
        ctx.fillStyle = ch.belt;
        ctx.fillRect(-15.5, -4, 31, 7.5);
        ctx.strokeStyle = FIGHTER_INK; ctx.lineWidth = 1.8;
        ctx.strokeRect(-15.5, -4, 31, 7.5);
        ctx.fillStyle = isP1 ? '#eab308' : '#cbd5e1';
        ctx.fillRect(0.5, -3.2, 6.5, 5.8);
      }
    }

    // 阿明／陳童專屬：多層次長袍上衫（陳童額外配玄木鎮魂念珠）
    if (hasRobe) {
      ctx.beginPath();
      ctx.moveTo(-16.5, -2);
      ctx.lineTo(-21, -56.5);
      ctx.lineTo(20.5, -56.5);
      ctx.lineTo(15.5, -2);
      ctx.closePath();
      ctx.fillStyle = silhouette || ch.shirt;
      ctx.fill();

      if (!silhouette) {
        ctx.fillStyle = ch.shirtSh;
        ctx.beginPath();
        ctx.moveTo(-16.5, -2); ctx.lineTo(-21, -56.5); ctx.lineTo(-2, -56.5); ctx.lineTo(-1, -2);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = ch.robeTrimSh || '#112e27';
        ctx.beginPath();
        ctx.moveTo(-10.5, -57); ctx.lineTo(0, -45.5); ctx.lineTo(11.5, -57);
        ctx.lineTo(7, -57); ctx.lineTo(0, -50.5); ctx.lineTo(-6, -57);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = ch.robeTrim || '#1f4e43';
        ctx.lineWidth = 4.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-10, -56); ctx.lineTo(13, -18);
        ctx.moveTo(10.5, -56); ctx.lineTo(1.2, -39.5);
        ctx.stroke();

        ctx.strokeStyle = ch.robeGold || '#d4af37';
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.moveTo(-8.2, -56); ctx.lineTo(13.8, -20.5);
        ctx.moveTo(8.8, -56); ctx.lineTo(0.8, -42);
        ctx.stroke();

        ctx.strokeStyle = FIGHTER_INK;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-12.2, -56); ctx.lineTo(13.8, -16);
        ctx.moveTo(-7.2, -56); ctx.lineTo(14.5, -22);
        ctx.moveTo(12.2, -56); ctx.lineTo(2.0, -38.5);
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.moveTo(-22, -56.5);
      ctx.lineTo(-7.5, -56);
      ctx.lineTo(-2.5, -18);
      ctx.lineTo(-6, -2);
      ctx.lineTo(-18.5, -2);
      ctx.closePath();
      ctx.fillStyle = silhouette || ch.coat;
      ctx.fill();
      if (!silhouette) {
        ctx.fillStyle = ch.coatSh;
        ctx.beginPath();
        ctx.moveTo(-22, -56.5); ctx.lineTo(-14, -56); ctx.lineTo(-11, -2); ctx.lineTo(-18.5, -2);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = ch.robeTrim || '#1f4e43';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(-7.5, -56); ctx.lineTo(-2.5, -18); ctx.lineTo(-6, -2);
        ctx.stroke();
        ctx.strokeStyle = ch.robeGold || '#d4af37';
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(-9.5, -55); ctx.lineTo(-4.8, -18); ctx.lineTo(-8, -2);
        ctx.stroke();
        ctx.strokeStyle = FIGHTER_INK; ctx.lineWidth = 2.1;
        ctx.beginPath();
        ctx.moveTo(-22, -56.5); ctx.lineTo(-7.5, -56); ctx.lineTo(-2.5, -18); ctx.lineTo(-6, -2); ctx.lineTo(-18.5, -2);
        ctx.closePath();
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.moveTo(10, -56);
      ctx.lineTo(21.5, -56);
      ctx.lineTo(17, -2);
      ctx.lineTo(10.5, -2);
      ctx.lineTo(12, -20);
      ctx.closePath();
      ctx.fillStyle = silhouette || ch.coat;
      ctx.fill();
      if (!silhouette) {
        ctx.strokeStyle = ch.robeTrim || '#1f4e43';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(10, -56); ctx.lineTo(12, -20); ctx.lineTo(10.5, -2);
        ctx.stroke();
        ctx.strokeStyle = FIGHTER_INK; ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(10, -56); ctx.lineTo(21.5, -56); ctx.lineTo(17, -2); ctx.lineTo(10.5, -2); ctx.lineTo(12, -20);
        ctx.closePath();
        ctx.stroke();
      }

      if (!silhouette) {
        ctx.fillStyle = ch.belt || '#1f4e43';
        ctx.beginPath();
        ctx.moveTo(-19, -8.5);
        ctx.quadraticCurveTo(0, -6, 17.5, -8.5);
        ctx.lineTo(17, 5.2);
        ctx.quadraticCurveTo(0, 7.2, -18.5, 5.2);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = ch.beltSh || '#0f2b24';
        ctx.beginPath();
        ctx.moveTo(-19, -8.5); ctx.lineTo(-3, -6.8); ctx.lineTo(-3, 6.2); ctx.lineTo(-18.5, 5.2);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = ch.robeGold || '#d4af37'; ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(-17.5, -6.5); ctx.quadraticCurveTo(0, -4.4, 16, -6.5);
        ctx.moveTo(-17, 3.2); ctx.quadraticCurveTo(0, 5.0, 15.5, 3.2);
        ctx.stroke();
        ctx.strokeStyle = FIGHTER_INK; ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(-19, -8.5); ctx.quadraticCurveTo(0, -6, 17.5, -8.5);
        ctx.lineTo(17, 5.2); ctx.quadraticCurveTo(0, 7.2, -18.5, 5.2);
        ctx.closePath();
        ctx.stroke();

        ctx.fillStyle = ch.metal || '#d4af37';
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(1.5, -4.8, 9.2, 7.6, 2.2) : ctx.rect(1.5, -4.8, 9.2, 7.6);
        ctx.fill();
        ctx.strokeStyle = FIGHTER_INK; ctx.lineWidth = 1.4; ctx.stroke();

        const jSwing = clamp(-this.coatLag * 0.32, -0.5, 0.5);
        ctx.save();
        ctx.translate(6.1, 3.2);
        ctx.rotate(jSwing);
        ctx.fillStyle = ch.jade || '#34d399';
        ctx.beginPath();
        ctx.ellipse(0, 5.5, 3.8, 4.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = FIGHTER_INK; ctx.lineWidth = 1.2; ctx.stroke();
        ctx.strokeStyle = ch.tassel || '#b91c1c'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(0, 10.2); ctx.lineTo(0, 19); ctx.stroke();
        ctx.restore();
      }

      if (isLiang) {
        drawGourd(ctx, ch, -16, 2, -this.coatLag * 0.34 + 0.16, silhouette);
      } else if (isMonk && !silhouette) {
        // 光明：斜披朱紅金線袈裟與大顆檀木金珠佛珠
        ctx.fillStyle = ch.kasaya || '#b91c1c';
        ctx.beginPath();
        ctx.moveTo(-20, -56); ctx.lineTo(-4, -56); ctx.lineTo(17, -14); ctx.lineTo(16, -2); ctx.lineTo(-8, -2); ctx.lineTo(-19, -30);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = ch.robeGold || '#fef08a'; ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-16, -48); ctx.lineTo(14, -10);
        ctx.moveTo(-19, -32); ctx.lineTo(4, -3);
        ctx.stroke();
        ctx.strokeStyle = FIGHTER_INK; ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-20, -56); ctx.lineTo(-4, -56); ctx.lineTo(17, -14);
        ctx.moveTo(-19, -30); ctx.lineTo(-8, -2);
        ctx.stroke();
        const bCount = 11;
        for (let i = 0; i < bCount; i++) {
          const u = i / (bCount - 1);
          const ang = lerp(-2.75, -0.35, u);
          const bx = Math.cos(ang) * 14.5;
          const by = -54 - Math.sin(ang) * 28;
          const isCenter = i === 5;
          const br = isCenter ? 4.4 : 3.7;
          ctx.fillStyle = isCenter ? (ch.metal || '#facc15') : (ch.bead || '#7c2d12');
          ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = isCenter ? '#ffffff' : (ch.beadHi || '#fb923c');
          ctx.beginPath(); ctx.arc(bx - 1.0, by - 1.0, 1.2, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = FIGHTER_INK; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.stroke();
        }
      } else if (isChen && !silhouette) {
        const bCount = 9;
        for (let i = 0; i < bCount; i++) {
          const u = i / (bCount - 1);
          const bx = lerp(-15, 14, u);
          const by = lerp(-53, -15, u) + Math.sin(u * Math.PI) * 5;
          ctx.fillStyle = ch.bead || '#1f162e';
          ctx.beginPath(); ctx.arc(bx, by, 3.2, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = ch.beadHi || '#6b5594';
          ctx.beginPath(); ctx.arc(bx - 0.8, by - 0.8, 1.1, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = FIGHTER_INK; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.arc(bx, by, 3.2, 0, Math.PI * 2); ctx.stroke();
        }
      }
    } else {
    // 外套前襟（左近片寬、右遠片窄）
    const hemY = isP1 ? 19 : 36;
    const traceLeftFront = () => {
      ctx.beginPath();
      ctx.moveTo(-21, -56);
      ctx.lineTo(-5.5, -55);
      ctx.lineTo(-2.5, -24);
      ctx.lineTo(-5.5, hemY);
      ctx.quadraticCurveTo(-18 - sway * 0.4, hemY + 5, -26 - sway * 0.9, hemY - 2);
      ctx.quadraticCurveTo(-24 - sway * 0.3, -18, -21, -56);
      ctx.closePath();
    };
    traceLeftFront();
    ctx.fillStyle = silhouette || ch.coat;
    ctx.fill();
    if (!silhouette) {
      ctx.fillStyle = ch.coatSh;
      ctx.beginPath();
      ctx.moveTo(-21, -56); ctx.lineTo(-12, -55); ctx.lineTo(-15, hemY + 1); ctx.lineTo(-26 - sway * 0.9, hemY - 2);
      ctx.closePath();
      ctx.fill();
      traceLeftFront();
      ctx.strokeStyle = FIGHTER_INK; ctx.lineWidth = 2.4; ctx.stroke();
    }

    ctx.fillStyle = silhouette || ch.coat;
    ctx.beginPath();
    ctx.moveTo(9, -55);
    ctx.lineTo(20.5, -55);
    ctx.lineTo(20 - sway * 0.25, hemY - 3);
    ctx.quadraticCurveTo(13, hemY + 2, 8.5, hemY - 1);
    ctx.lineTo(9.5, -24);
    ctx.closePath();
    ctx.fill();
    if (!silhouette) {
      ctx.strokeStyle = FIGHTER_INK; ctx.lineWidth = 2.3; ctx.stroke();

      ctx.fillStyle = ch.coatHi;
      if (isP1) {
        ctx.beginPath();
        ctx.moveTo(-12, -55); ctx.lineTo(-10, -64); ctx.lineTo(-3, -61); ctx.lineTo(-5, -52);
        ctx.closePath();
        ctx.moveTo(11, -55); ctx.lineTo(13, -63); ctx.lineTo(8, -60); ctx.lineTo(8.5, -52);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = FIGHTER_INK; ctx.lineWidth = 1.9; ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(-6, -56); ctx.lineTo(-16, -42); ctx.lineTo(-10, -39); ctx.lineTo(-2.5, -24);
        ctx.closePath();
        ctx.moveTo(9, -55); ctx.lineTo(18, -42); ctx.lineTo(13, -39); ctx.lineTo(9.5, -24);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = FIGHTER_INK; ctx.lineWidth = 1.8; ctx.stroke();
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(-14.5, -36, 7, 2.6);
      }

      ctx.fillStyle = isP1 ? '#786246' : '#0f172a';
      ctx.beginPath();
      ctx.arc(-6.8, -14, 2.0, 0, Math.PI * 2);
      ctx.arc(-7.2, -3, 2.0, 0, Math.PI * 2);
      ctx.fill();
    }
    }

    ctx.restore();

    // ===== 6.5 阿明／陳童專屬：動態前開衩長袍襬、雙條腰帶飄帶與後髮 =====
    if (hasRobe && cData) {
      drawClothRibbon(ctx, cData.skirtR, 10.5, 19, {
        fill: ch.coatSh, shade: ch.coatDeep || '#a2aebf',
        trim: ch.robeTrim || '#1f4e43', gold: ch.robeGold || '#d4af37',
        inkW: 1.95, foldCount: 1, silhouette
      });
      drawClothRibbon(ctx, cData.skirtL, 12.5, 24, {
        fill: ch.coat, shade: ch.coatSh,
        trim: ch.robeTrim || '#1f4e43', gold: ch.robeGold || '#d4af37',
        inkW: 2.1, foldCount: 2, silhouette
      });
      drawClothStrand(ctx, cData.sash1, 4.0, 2.2, ch.beltSh || '#0f2b24', '#081814', silhouette, ch.robeGold || '#d4af37', 1.5);
      drawClothStrand(ctx, cData.sash2, 4.2, 2.4, ch.belt || '#1f4e43', ch.beltSh || '#0f2b24', silhouette, ch.robeGold || '#d4af37', 1.55);
      if (!isMonk) {
        drawClothStrand(ctx, cData.hairRib1, 3.0, 1.3, ch.hairRibbon || '#b91c1c', '#7f1d1d', silhouette, null, 1.35);
        drawClothStrand(ctx, cData.hairTail, isChen ? 7.6 : 6.2, isChen ? 2.2 : 1.4, ch.hair, isChen ? (ch.hairSh || '#958db8') : '#0c0d12', silhouette, null, 1.85);
        drawClothStrand(ctx, cData.hairRib2, 2.8, 1.2, ch.tasselHi || '#ef4444', ch.hairRibbon || '#b91c1c', silhouette, null, 1.35);
        if (!silhouette) {
          const h0 = cData.hairTail[0];
          ctx.fillStyle = ch.hairRibbon || '#b91c1c';
          ctx.beginPath(); ctx.ellipse(h0.x, h0.y, 3.6, 4.8, -0.45, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = FIGHTER_INK; ctx.lineWidth = 1.4; ctx.stroke();
        }
      }
    }

    // ===== 7. 頭部（5.5 頭身比例：戰場縮放 0.80 且不重複繪製脖子） =====
    ctx.save();
    ctx.translate(p.headX, p.headY);
    ctx.rotate(clamp(p.torsoAng * 0.42, -0.4, 0.4));
    drawHead(ctx, ch, this.getExpr(), this.hairSway, 0.80, eyeFlash, silhouette, false, hasRobe && Boolean(cData));
    ctx.restore();

    // ===== 8. 近手臂（無縫雙段＋阿明飄逸寬袖）與長劍／拳頭 =====
    if (hasRobe) {
      drawWideSleeveDrape(ctx, ch, p.shFX, p.shFY, armF.jx, armF.jy, armF.ex, armF.ey, this.sleeveLagF.x, this.sleeveLagF.y, this.animTime, true, silhouette);
    }
    drawLimbChain(ctx, p.shFX, p.shFY, armF.jx, armF.jy, armF.ex, armF.ey, 11.2, 9.0, 7.5, {
      fill1: sleeveFill, shade1: sleeveShade, hi1: sleeveHi,
      fill2: sleeveFill, shade2: sleeveShade, hi2: sleeveHi,
      cuffColor: cuffCol, cuffLen, creaseSide: -1, silhouette
    });
    if (hasRobe && !silhouette) {
      const dx = armF.ex - armF.jx, dy = armF.ey - armF.jy;
      const dl = Math.hypot(dx, dy) || 1;
      const ux = dx / dl, uy = dy / dl, nx = -uy, ny = ux;
      const gx = armF.ex - ux * 10, gy = armF.ey - uy * 10;
      ctx.strokeStyle = ch.robeGold || '#d4af37'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(gx + nx * 8.2, gy + ny * 8.2); ctx.lineTo(gx - nx * 8.2, gy - ny * 8.2); ctx.stroke();
    }
    const angArmF = Math.atan2(armF.ey - armF.jy, armF.ex - armF.jx);
    if (isLiang) {
      drawLongSword(ctx, ch, this.pal, armF.ex, armF.ey, p.staffAng ?? -0.30, Boolean(p.glowF), silhouette, vfx, cData ? cData.tassel : null, this.animTime, this.coatLag);
    }
    drawFist(ctx, ch, this.pal, armF.ex, armF.ey, angArmF, Boolean(p.glowF && !isLiang), silhouette, vfx);

    if (hasRobe && !silhouette) {
      ctx.save();
      ctx.translate(p.shFX, p.shFY);
      ctx.rotate(p.torsoAng * 0.6);
      ctx.fillStyle = ch.coatHi || '#ffffff';
      ctx.beginPath();
      ctx.ellipse(-1.5, -2.5, 11.5, 7.2, -0.25, Math.PI * 0.9, Math.PI * 2.15);
      ctx.fill();
      ctx.strokeStyle = FIGHTER_INK; ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(-1.5, -2.5, 11.5, 7.2, -0.25, Math.PI * 0.95, Math.PI * 2.1);
      ctx.stroke();
      ctx.restore();
    }

    if (isChen) {
      drawGhostOrbitals(ctx, ch, this.pal, p.hipX, p.hipY - 34, this.animTime, true, this.awakened, silhouette);
    } else if (isMonk) {
      drawBuddhaHalo(ctx, ch, this.pal, p.hipX, p.hipY - 56, this.animTime, true, this.awakened, silhouette);
    }
  }

  draw(ctx, vfx = null, silhouette = null) {
    if (!silhouette) {
      const hRatio = clamp(1 - (CONFIG.GROUND_Y - this.y) / 380, 0.35, 1);
      ctx.save();
      ctx.fillStyle = 'rgba(10, 9, 14, 0.46)';
      ctx.beginPath();
      ctx.ellipse(this.x, CONFIG.GROUND_Y + 4, 54 * hRatio, 12 * hRatio, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (!silhouette && this.afterimages.length) {
      for (const ai of this.afterimages) {
        ctx.save();
        ctx.globalAlpha = clamp((ai.life / ai.maxLife) * 0.42, 0, 0.42);
        ctx.translate(ai.x, ai.y);
        ctx.scale(ai.facing, 1);
        this._drawPose(ctx, ai.pose, this.pal.mid, false, null, ai.cloth || null);
        ctx.restore();
      }
    }

    if (!silhouette && this.awakened && vfx && vfx.glows[this.pal.name]) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.28 + Math.sin(this.animTime * 14) * 0.08;
      ctx.drawImage(vfx.glows[this.pal.name], this.x - 115, this.y - 240, 230, 260);
      ctx.restore();
    }

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.scale(this.facing * this.scaleX, this.scaleY);
    if (!silhouette && this.invulnTime > 0 && Math.floor(this.animTime * 20) % 2 === 0) {
      ctx.globalAlpha = 0.55;
    }
    const pose = this.getPose();
    const eyeFlash = this.awakened || this.state === 'ult' || this.energy >= CONFIG.MAX_ENERGY;
    const sil = silhouette || (this.hitFlash > 0 && Math.floor(this.hitFlash * 40) % 2 === 0 ? '#ffffff' : null);
    this._drawPose(ctx, pose, sil, eyeFlash, vfx);
    ctx.restore();

    if (!silhouette && this.state === 'block') {
      ctx.save();
      const bx = this.x + this.facing * 46;
      const by = this.y - 122;
      const ratio = this.guard / CONFIG.MAX_GUARD;
      ctx.strokeStyle = ratio < 0.3 ? '#ef4444' : '#4ade80';
      ctx.lineWidth = 5;
      ctx.globalAlpha = 0.78;
      ctx.beginPath();
      ctx.arc(bx, by, 52, this.facing > 0 ? -1.1 : Math.PI - 1.1, this.facing > 0 ? 1.1 : Math.PI + 1.1);
      ctx.stroke();
      ctx.restore();
    }
  }
}
