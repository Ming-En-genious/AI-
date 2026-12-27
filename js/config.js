'use strict';

/* ========================================================================
   0. 擴充素材接口與全域錯誤保護
   ======================================================================== */
window.NCU_ASSETS = window.NCU_ASSETS || {
  customBg: null,      // 日後可指派 Image 物件替換背景
  customSprites: {}    // 日後可擴充自製精靈圖
};

function showFatal(msg) {
  const el = document.getElementById('err-box');
  if (!el) return;
  el.textContent = '⚠ 執行錯誤：' + msg;
  el.classList.remove('hidden');
}
window.addEventListener('error', e => {
  if (e && e.message) showFatal(`${e.message} (L${e.lineno || '?'})`);
});
window.addEventListener('unhandledrejection', e => {
  if (e && e.reason && e.reason.message) showFatal(e.reason.message);
});

/* ========================================================================
   1. 核心設定、色票與數學工具
   ======================================================================== */
const CONFIG = {
  W: 1280,
  H: 720,
  GROUND_Y: 618,
  STAGE_PAD: 92,
  GRAVITY: 2550,
  WALK_FWD: 365,
  WALK_BACK: 280,
  JUMP_VY: -960,
  DOUBLE_JUMP_VY: -860,
  TRIPLE_JUMP_VY: -800,
  MAX_JUMPS: 3,
  TELEPORT_CD: 3.0,
  TELEPORT_DIST: 290,
  TELEPORT_INVULN: 0.2,
  GRAVITY_CD: 10.0,
  GRAVITY_HOLD_TIME: 1.0,
  MAX_HP: 1000,
  MAX_GUARD: 100,
  GUARD_REGEN: 18,
  MAX_ENERGY: 100,
  BLOCK_ENERGY_RATIO: 0.35,
  BLACK_SPARK_ENERGY: 6,
  GUARD_BREAK_ENERGY: 10,
  RANGED_CD: 0,
  ROUND_TIME: 99,
  WINS_NEEDED: 2,
  FIXED_DT: 1 / 60,
  MAX_PARTICLES: 460,
  AWAKEN_RATIO: 0.30,
  PUSH_RADIUS: 44,
  // 招式幀表（以秒為單位）與判定框
  MOVES: {
    k1:     { dur: 0.28, start: 0.06, end: 0.14, dmg: 52,  chip: 6,  gDmg: 14, hitstun: 0.26, blkstun: 0.16, kb: 220, up: 0,    reach: 112, y0: -158, y1: -98,  hitstop: 0.045, shake: 5,  energy: 12, heavy: false, kind: 'mid' },
    k2:     { dur: 0.36, start: 0.08, end: 0.18, dmg: 74,  chip: 10, gDmg: 20, hitstun: 0.32, blkstun: 0.20, kb: 310, up: -80,  reach: 134, y0: -162, y1: -92,  hitstop: 0.068, shake: 9,  energy: 15, heavy: false, kind: 'mid' },
    k3:     { dur: 0.58, start: 0.19, end: 0.31, dmg: 128, chip: 20, gDmg: 36, hitstun: 0.55, blkstun: 0.28, kb: 540, up: -520, reach: 158, y0: -175, y1: 8,    hitstop: 0.125, shake: 18, energy: 25, heavy: true,  kind: 'slam', knock: true },
    sweep:  { dur: 0.48, start: 0.13, end: 0.27, dmg: 88,  chip: 12, gDmg: 26, hitstun: 0.48, blkstun: 0.22, kb: 260, up: -460, reach: 148, y0: -68,  y1: 12,   hitstop: 0.085, shake: 12, energy: 18, heavy: true,  kind: 'sweep', knock: true },
    airK:   { dur: 0.38, start: 0.07, end: 0.22, dmg: 76,  chip: 10, gDmg: 18, hitstun: 0.32, blkstun: 0.18, kb: 290, up: -120, reach: 126, y0: -128, y1: -22,  hitstop: 0.068, shake: 8,  energy: 15, heavy: false, kind: 'air' },
    ranged: { dur: 0.42, start: 0.14, end: 0.20, dmg: 82,  chip: 12, gDmg: 22, hitstun: 0.34, blkstun: 0.20, kb: 360, up: -140, reach: 0,   y0: 0,    y1: 0,    hitstop: 0.072, shake: 10, energy: 14, heavy: false, kind: 'proj' },
    gravity:{ dur: 0.42, start: 0.14, end: 0.20, dmg: 35,  chip: 4,  gDmg: 16, hitstun: 1.0,  blkstun: 0.22, kb: 0,   up: 0,    reach: 0,   y0: 0,    y1: 0,    hitstop: 0.055, shake: 8,  energy: 10, heavy: false, kind: 'gravity' }
  }
};

const ENERGY = {
  0: { name: 'red',   core: '#fffbeb', hot: '#fde047', mid: '#f97316', deep: '#dc2626', dark: '#450a0a', glow: 'rgba(249,115,22,0.85)', hex: '#f97316' },
  1: { name: 'blue',  core: '#f0f9ff', hot: '#bae6fd', mid: '#38bdf8', deep: '#0284c7', dark: '#082f49', glow: 'rgba(56,189,248,0.85)', hex: '#38bdf8' },
  2: { name: 'green', core: '#f0fdf4', hot: '#fde68a', mid: '#10b981', deep: '#047857', dark: '#052e16', glow: 'rgba(16,185,129,0.85)', hex: '#10b981' },
  3: { name: 'purple', core: '#faf5ff', hot: '#e9d5ff', mid: '#a855f7', deep: '#6b21a8', dark: '#2e1065', glow: 'rgba(168,85,247,0.85)', hex: '#a855f7' },
  4: { name: 'gold',   core: '#fffef5', hot: '#fef08a', mid: '#f59e0b', deep: '#b45309', dark: '#451a03', glow: 'rgba(250,204,21,0.88)', hex: '#f59e0b' }
};

const CHARS = [
  {
    id: 0, name: '林陽',
    rangedName: '火球', projKind: 'fireball',
    ultName: '溢位領域・無限遞迴', ultEn: 'STACK OVERFLOW',
    skin: '#f6d0b1', skinSh: '#d7a27e', hair: '#4a2e1f', hairHi: '#7c4d33',
    coat: '#d6c3a5', coatSh: '#a89272', coatHi: '#efe4d2', shirt: '#f8fafc', shirtSh: '#cbd5e1',
    pants: '#2b5282', pantsSh: '#1b3556', belt: '#2b2118', shoe: '#f8fafc', shoeAcc: '#dc2626',
    glasses: true, tie: null,
    // 同角色對戰（2P 鏡像）異色外觀
    alt: {
      coat: '#64748b', coatSh: '#334155', coatHi: '#94a3b8',
      pants: '#1e293b', pantsSh: '#0f172a', shoeAcc: '#0284c7'
    }
  },
  {
    id: 1, name: '陸鋒',
    rangedName: '空間斬', projKind: 'blade',
    ultName: '核心領域・強制抹除', ultEn: 'SIGSEGV // RM -RF',
    skin: '#f3d1b8', skinSh: '#cfa081', hair: '#181a24', hairHi: '#3d4663',
    coat: '#1e3557', coatSh: '#111f36', coatHi: '#345585', shirt: '#f8fafc', shirtSh: '#cbd5e1',
    pants: '#172740', pantsSh: '#0d1728', belt: '#18181b', shoe: '#14151a', shoeAcc: '#475569',
    glasses: false, tie: '#9f1239',
    // 同角色對戰（2P 鏡像）異色外觀
    alt: {
      coat: '#451a2b', coatSh: '#280d18', coatHi: '#7c2d4a',
      pants: '#27141c', pantsSh: '#16090f', tie: '#eab308'
    }
  },
  {
    id: 2, name: '阿明',
    rangedName: '劍氣', projKind: 'swordqi',
    ultName: '萬劍歸宗', ultEn: 'MYRIAD SWORDS',
    skin: '#f2ccb0', skinSh: '#cc9876', hair: '#181922', hairHi: '#4a5068',
    coat: '#f8f7f2', coatSh: '#cfd7e3', coatHi: '#ffffff', coatDeep: '#a2aebf',
    shirt: '#eef2f0', shirtSh: '#c4d0ca', shirtHi: '#ffffff',
    robeTrim: '#1f4e43', robeTrimSh: '#112e27', robeGold: '#d4af37',
    pants: '#1c222a', pantsSh: '#0e1217', wrap: '#ece9e1', wrapSh: '#b8b4a8',
    belt: '#1f4e43', beltHi: '#2f7262', beltSh: '#0f2b24',
    jade: '#34d399', tassel: '#b91c1c', tasselHi: '#ef4444', hairRibbon: '#b91c1c',
    shoe: '#1a1e25', shoeAcc: '#64748b',
    gourd: '#c26d1f', gourdSh: '#7c3f0c', gourdHi: '#f3c57a', gourdCord: '#dc2626',
    bladeHi: '#eef3f8', bladeLo: '#9aa8ba', bladeEdge: '#ffffff',
    hilt: '#1a2026', hiltWrap: '#1f4e43', metal: '#d4af37', metalSh: '#8a6d1c',
    gem: '#10b981', scabbard: '#161b22',
    glasses: false, tie: null,
    // 同角色對戰（2P 鏡像）異色外觀（玄墨劍袍）
    alt: {
      coat: '#282d38', coatSh: '#15181f', coatHi: '#3f4759', coatDeep: '#0c0e13',
      shirt: '#1e222a', shirtSh: '#101319', shirtHi: '#313845',
      robeTrim: '#cbd5e1', robeTrimSh: '#64748b', robeGold: '#f59e0b',
      wrap: '#475569', wrapSh: '#1e293b',
      belt: '#991b1b', beltHi: '#dc2626', beltSh: '#5c0f0f',
      jade: '#fbbf24', tassel: '#eab308', tasselHi: '#fef08a', hairRibbon: '#dc2626',
      gourd: '#9a3412', gourdSh: '#5c1d0a', gourdHi: '#fdba74', gourdCord: '#facc15',
      bladeHi: '#cbd5e1', bladeLo: '#475569', bladeEdge: '#f8fafc',
      hilt: '#111318', hiltWrap: '#991b1b', metal: '#e2e8f0', metalSh: '#64748b',
      gem: '#ef4444', scabbard: '#271115'
    }
  },
  {
    id: 3, name: '陳童',
    rangedName: '怨靈彈', projKind: 'spirit',
    ultName: '百鬼夜行', ultEn: 'HYAKKI YAKO',
    skin: '#efe2dc', skinSh: '#c9b3aa', hair: '#d8d4e8', hairSh: '#958db8', hairHi: '#ffffff',
    coat: '#1a1428', coatSh: '#0e0a18', coatHi: '#342752', coatDeep: '#07050d',
    shirt: '#2a1d3d', shirtSh: '#170f24',
    robeTrim: '#b91c1c', robeTrimSh: '#6e1010', robeGold: '#d4af37',
    pants: '#130f1e', pantsSh: '#08060e',
    belt: '#4c1d95', beltHi: '#7c3aed', beltSh: '#240c4a',
    jade: '#e9d5ff', tassel: '#dc2626', tasselHi: '#f87171', hairRibbon: '#7c3aed',
    bead: '#1f162e', beadHi: '#6b5594', talisman: '#fef08a', talismanInk: '#dc2626',
    wisp: '#c084fc', wispCore: '#faf5ff', wispDeep: '#6b21a8',
    shoe: '#120f1a', shoeAcc: '#b91c1c',
    metal: '#d4af37', metalSh: '#8a6d1c',
    glasses: false, tie: null,
    // 同角色對戰（2P 鏡像）異色外觀（赤獄喪衣）
    alt: {
      hair: '#1f1a24', hairSh: '#0e0b12', hairHi: '#6b536b',
      coat: '#e5e2e8', coatSh: '#b8b1c0', coatHi: '#ffffff', coatDeep: '#847c90',
      shirt: '#3b1018', shirtSh: '#1f070c',
      robeTrim: '#991b1b', robeTrimSh: '#4c0d0d', robeGold: '#f59e0b',
      belt: '#991b1b', beltHi: '#ef4444', beltSh: '#450a0a',
      jade: '#fde047', tassel: '#eab308', tasselHi: '#fef08a', hairRibbon: '#dc2626',
      bead: '#3b1518', beadHi: '#991b1b', talisman: '#fee2e2', talismanInk: '#7f1d1d',
      wisp: '#fb923c', wispCore: '#fffbeb', wispDeep: '#dc2626',
      shoeAcc: '#f59e0b'
    }
  },
  {
    id: 4, name: '光明',
    rangedName: '金剛掌波', projKind: 'lotus',
    ultName: '如來神掌', ultEn: 'BUDDHA PALM',
    bald: true,
    skin: '#f2cfb2', skinSh: '#c99974', hair: '#5c4028', hairSh: '#3a2616', hairHi: '#a67c52',
    coat: '#d97706', coatSh: '#92400e', coatHi: '#fde047', coatDeep: '#78350f',
    shirt: '#991b1b', shirtSh: '#5c0f0f',
    robeTrim: '#7f1d1d', robeTrimSh: '#450a0a', robeGold: '#fef08a',
    kasaya: '#b91c1c', kasayaSh: '#6e1010',
    pants: '#451a03', pantsSh: '#240c02',
    belt: '#92400e', beltHi: '#f59e0b', beltSh: '#451a03',
    jade: '#fef08a', tassel: '#dc2626', tasselHi: '#fde047',
    bead: '#7c2d12', beadHi: '#fb923c',
    shoe: '#3b1d0a', shoeAcc: '#f59e0b',
    metal: '#facc15', metalSh: '#a16207',
    glasses: false, tie: null,
    // 同角色對戰（2P 鏡像）異色外觀（白蓮淨世）
    alt: {
      coat: '#f5f2eb', coatSh: '#cfc8b8', coatHi: '#ffffff', coatDeep: '#9e9582',
      shirt: '#991b1b', shirtSh: '#5c0f0f',
      robeTrim: '#b91c1c', robeTrimSh: '#6e1010', robeGold: '#f59e0b',
      kasaya: '#dc2626', kasayaSh: '#7f1d1d',
      pants: '#2c1e16', pantsSh: '#170f0a',
      belt: '#b91c1c', beltHi: '#ef4444', beltSh: '#5c0f0f',
      jade: '#fde047', tassel: '#eab308', tasselHi: '#fef08a',
      bead: '#1e3a8a', beadHi: '#60a5fa',
      shoeAcc: '#dc2626'
    }
  }
];

const DIFF_LABELS = { dummy: '練習木樁', easy: '簡單', normal: '普通', hard: '困難' };
const DIFF_ORDER = ['dummy', 'easy', 'normal', 'hard'];
const CODE_TOKENS = [
  '0101', '1010', '0xDEADBEEF', '0xFF', '0x0000', 'while(1)', 'fork()',
  'malloc()', 'NaN', 'O(2^n)', 'NULL', 'free()', 'kill -9', 'int*',
  'SIGSEGV', 'return 0;', 'if(!ok)', 'sudo', 'async', 'await', 'λx.xx'
];

const safeNum = (v, fb = 0) => (Number.isFinite(v) ? v : fb);
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const randInt = (a, b) => Math.floor(rand(a, b + 1));
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const easeOut = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const easeIn = t => Math.pow(clamp(t, 0, 1), 2.5);
const easeInOut = t => {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
const midiHz = m => 440 * Math.pow(2, (m - 69) / 12);

/* 雙骨骼 2-Bone IK 解算（防 acos 越界與除以零） */
function solveIK(rx, ry, tx, ty, l1, l2, bendDir) {
  const dx = tx - rx, dy = ty - ry;
  const minD = Math.max(0.001, Math.abs(l1 - l2) + 0.001);
  const maxD = Math.max(minD, l1 + l2 - 0.001);
  const rawD = Math.hypot(dx, dy);
  const d = clamp(rawD || 0.001, minD, maxD);
  const base = Math.atan2(dy, dx);
  const cosA = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
  const a = base + bendDir * Math.acos(cosA);
  const jx = rx + Math.cos(a) * l1;
  const jy = ry + Math.sin(a) * l1;
  const ex = rawD > maxD ? rx + (dx / rawD) * maxD : tx;
  const ey = rawD > maxD ? ry + (dy / rawD) * maxD : ty;
  return { jx: safeNum(jx, rx), jy: safeNum(jy, ry), ex: safeNum(ex, tx), ey: safeNum(ey, ty) };
}

/* 16 小節 D 小調熱血動漫搖滾編曲資料（168 BPM，殘血 182 BPM） */
const SONG = {
  // 每小節和弦根音 MIDI（A 段 8 小節疾走 + B 段 8 小節高亢副歌）
  roots: [50, 50, 46, 48, 50, 50, 46, 45,  46, 48, 50, 53, 43, 46, 48, 45],
  // 每小節副歌弦樂三和弦（MIDI）
  chords: [
    [62, 65, 69], [62, 65, 69], [58, 62, 65], [60, 64, 67],
    [62, 65, 69], [62, 65, 69], [58, 62, 65], [57, 61, 64],
    [58, 62, 65], [60, 64, 67], [62, 65, 69], [65, 69, 72],
    [55, 58, 62], [58, 62, 65], [60, 64, 67], [57, 61, 64]
  ],
  // 每小節 8 個八分音符主旋律（0 為休止或延音）
  melody: [
    [74, 0, 77, 76, 74, 0, 69, 72],
    [74, 0, 77, 79, 81, 0, 79, 77],
    [70, 0, 74, 72, 70, 0, 69, 70],
    [72, 0, 76, 74, 72, 0, 74, 76],
    [74, 0, 81, 79, 77, 0, 76, 74],
    [77, 0, 79, 81, 86, 0, 84, 81],
    [79, 0, 77, 74, 70, 0, 74, 77],
    [76, 0, 73, 76, 81, 0, 0,  0 ],
    // B 段副歌
    [82, 0, 81, 79, 77, 0, 74, 77],
    [79, 0, 81, 82, 84, 0, 79, 0 ],
    [81, 0, 84, 82, 81, 0, 77, 81],
    [86, 0, 84, 82, 81, 0, 79, 77],
    [79, 0, 77, 74, 79, 0, 81, 82],
    [84, 0, 82, 81, 79, 0, 77, 74],
    [79, 0, 84, 82, 81, 0, 79, 76],
    [81, 0, 85, 81, 88, 0, 86, 0 ]
  ]
};
