/* 碳途纪元 · 2D 网页版（D-60）
 * 从 godot/scripts/main2d.gd + space2d.gd 移植：同一套投影/判定/节奏常量。
 * 纯 Canvas2D，无依赖、无构建，双击 index.html 即可玩。
 */
(() => {
"use strict";

// ───────────────────────── 常量（照抄 space2d.gd / main2d.gd）─────────────────────────
const W = 720, H = 1440;
const R_CYL = 1000, LANE_W = 3.2, H_CAM = 6.8, B_CAM = 14;
const F_PX = 780, Y_HORIZON = 576, CX = 360;
const EDGE_PAD = 48;

const SPEED_BASE = 25, SPEED_MAX = 35, SPEED_STEP = 1.5, SPEED_PER = 3;
const BOND_AHEAD = 3.0, BOND_BEHIND = 2.0, BOND_BUFFER = 0.20;
const SNAP_AHEAD = 5.0, SNAP_BEHIND = 3.5;   // 按下瞬间的吸附窗口，比自动判定更宽（D-76）
const ATOM_CLEARANCE = 7.0, WALL_SPAN = 20.0, DRAW_AHEAD = 150.0;
// 无缝换关首批内容：原子/墙落在视距内，门紧随其后（D-88）。
const TRANSITION_FIRST_ATOM = 82.0, TRANSITION_FIRST_WALL = 108.0, TRANSITION_FIRST_GATE = 142.0;
const RAMP_DIST = 240.0;
const COLLAPSE_LEN = 1.55, SKIP_AFTER = 0.6;
const DELIVERY_POINTS = 100, TIME_BONUS_PER_SECOND = 10;
const TRAIL_H = [1.85, 2.63, 3.41];
// 手机马达（D-91）：一套由轻到重的梯度，靠时长区分事件——成键 < 满链 < 交付 < 撞墙。
const HAPTIC_BOND = 18, HAPTIC_FULL = 30, HAPTIC_DELIVER = 60, HAPTIC_HIT = 140;

const COL_H = "#ff735e", COL_O = "#8bec62", COL_CYAN = "#78efff", COL_WALL = "#4fc3d9";
const PLAYER_BODY = "#2b3138", PLAYER_RIM = "#cfe9f2", PLAYER_INNER = "#9fc4cf";

const MODULE_LABEL = {
  "atom_H": "H", "atom_O": "O", "atom_C": "C",
  "group_CH3": "CH₃", "group_NH2": "NH₂", "group_OH": "OH", "group_CH2": "CH₂",
  "group_CN": "CN", "group_COOH": "COOH",
  "module_sugar": "糖", "module_phosphate": "磷", "base_A": "A",
  "aa_Ser": "Ser", "aa_His": "His", "aa_Asp": "Asp", "scaffold": "架",
  "nuc_A": "A", "nuc_U": "U", "nuc_G": "G", "nuc_C": "C",
  "bp_AT": "AT", "bp_GC": "GC",
};
const MODULE_COLOR = {
  "atom_H": "#ff735e", "atom_O": "#8bec62", "atom_C": "#9fb6c4",
  "group_CH3": "#ff9a7a", "group_NH2": "#8ea8ff", "group_OH": "#ffd479", "group_CH2": "#ffb08a",
  "group_CN": "#a0c8ff", "group_COOH": "#ffcf9a",
  "module_sugar": "#b7a6ff", "module_phosphate": "#7fd8ff", "base_A": "#ffb3c7",
  "aa_Ser": "#9fe6c3", "aa_His": "#7fc8ff", "aa_Asp": "#ffb07f", "scaffold": "#c9d6e0",
  "nuc_A": "#ffb3c7", "nuc_U": "#b7a6ff", "nuc_G": "#ffd479", "nuc_C": "#7fd8ff",
  "bp_AT": "#ff9a7a", "bp_GC": "#7fd8ff",
};
const ELEMENT_COLOR = { H: "#ff735e", C: "#9aa6ad", N: "#8ca8ff", O: "#8bec62", P: "#e0b45a", S: "#dbdb66" };

// 每关的视觉主题（对应 level_visual.gd 的 ENV 表，取主色即可）
const ENV = {
  primordial_ocean:      { top: "#04070d", hor: "#0a2a33", groundNear: "#020d14", groundFar: "#08303a", lane: "#78efff", edge: "#47d8e8", accent: "#a9f8ff" },
  primordial_atmosphere: { top: "#06090f", hor: "#123038", groundNear: "#041014", groundFar: "#0c2c34", lane: "#78efff", edge: "#3ab0c0", accent: "#8defff" },
  hydrothermal:          { top: "#07070a", hor: "#2a1e0c", groundNear: "#080604", groundFar: "#2a1c0c", lane: "#ffd479", edge: "#c9973f", accent: "#ffe0a0" },
  enzyme_network:        { top: "#0e0a06", hor: "#2a1f10", groundNear: "#0a0703", groundFar: "#241a0c", lane: "#ffd479", edge: "#e0b45a", accent: "#ffe6a8" },
  deep_vent:             { top: "#0a0816", hor: "#231b3a", groundNear: "#07050f", groundFar: "#1c1630", lane: "#b7a6ff", edge: "#7a6cf0", accent: "#d7cdff" },
  rna_mouth:             { top: "#0a0816", hor: "#1e2440", groundNear: "#07060f", groundFar: "#171d33", lane: "#a0c8ff", edge: "#5f7be0", accent: "#cfe0ff" },
  rna:                   { top: "#08101a", hor: "#123040", groundNear: "#050b12", groundFar: "#10263a", lane: "#7fd8ff", edge: "#3f9fd0", accent: "#c8f0ff" },
  dna:                   { top: "#0a0f14", hor: "#14303a", groundNear: "#060a0e", groundFar: "#0f2530", lane: "#9fe6c3", edge: "#41b48a", accent: "#d6ffe9" },
};

// 赛道两侧装饰外形（与 Godot 版一一对应，D-64）
const SIDE_SHAPES = {
  1: "disc", 2: "rain", 3: "tetra", 4: "pyramid",
  5: "droplet", 6: "hex", 7: "triple", 8: "carbonyl",
  9: "beads", 10: "nucleotide", 11: "ribbon",
  12: "hairpin", 13: "helix",
};
const sideShapeOf = (id) => SIDE_SHAPES[id] || "disc";

// 分子越大 → 路外景越大；场景越"稠/深" → 漂得越慢，大的更慢（÷√尺寸）（D-65）
const SIDE_SCALE = {
  1: 0.90, 2: 0.90, 3: 1.02, 4: 0.96, 5: 1.08, 6: 1.08, 7: 0.90,
  8: 0.96, 9: 1.24, 10: 1.32, 11: 1.36, 12: 1.38, 13: 1.42,
};
const SIDE_SPEED = {
  1: 1.15, 2: 1.30, 3: 0.85, 4: 0.95, 5: 0.78, 6: 1.05, 7: 1.00,
  8: 0.92, 9: 1.05, 10: 0.95, 11: 0.88, 12: 0.95, 13: 0.90,
};
const sideScaleOf = (id) => SIDE_SCALE[id] ?? 1.0;
const sideSpeedOf = (id) => SIDE_SPEED[id] ?? 1.0;

// ───────────────────────── 投影（space2d.gd）─────────────────────────
const horizonArc = () => Math.sqrt((R_CYL + H_CAM) * (R_CYL + H_CAM) - R_CYL * R_CYL);
function project(s, x = 0, h = 0) {
  const sc = B_CAM + s;
  const sag = (sc * sc) / (2 * R_CYL);
  const yc = H_CAM + sag - h;
  return { x: CX + (F_PX * x) / sc, y: Y_HORIZON + (F_PX * yc) / sc };
}
const scaleAt = (s) => F_PX / (B_CAM + s);
function horizonY() {
  const sh = horizonArc(), sc = B_CAM + sh, sag = (sc * sc) / (2 * R_CYL);
  return Y_HORIZON + (F_PX * (H_CAM + sag)) / sc;
}
const laneX = (lane) => (lane - 1) * LANE_W;

// ───────────────────────── 画布与缩放（aspect keep，黑边）─────────────────────────
const cv = document.getElementById("cv");
const ctx = cv.getContext("2d");
let dpr = Math.min(window.devicePixelRatio || 1, 2);
function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  const vw = window.innerWidth, vh = window.innerHeight;
  const scale = Math.min(vw / W, vh / H);          // keep：等比缩放 + 黑边
  const cw = Math.floor(W * scale), ch = Math.floor(H * scale);
  cv.style.width = cw + "px";
  cv.style.height = ch + "px";
  cv.width = Math.floor(W * dpr);
  cv.height = Math.floor(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  viewScale = scale;
  // 静态定格遇到窗口尺寸回写时重画，避免 resize 清空画布后没有下一帧。
  if (document.body.hasAttribute("data-shot")) draw();
}
let viewScale = 1;
window.addEventListener("resize", resize);

// ───────────────────────── 工具 ─────────────────────────
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;
function hash01(v) { return Math.abs(Math.sin(v * 12.9898 + 78.233) * 43758.5453) % 1; }
function rgba(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
function mix(hexA, hexB, t) {
  const a = parseInt(hexA.slice(1), 16), b = parseInt(hexB.slice(1), 16);
  const r = Math.round(lerp((a >> 16) & 255, (b >> 16) & 255, t));
  const g = Math.round(lerp((a >> 8) & 255, (b >> 8) & 255, t));
  const bl = Math.round(lerp(a & 255, b & 255, t));
  return "#" + ((1 << 24) + (r << 16) + (g << 8) + bl).toString(16).slice(1);
}
function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  const rr = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
const FONT = (size, bold) => `${bold ? "700 " : "400 "}${size}px "Carbon UI","Microsoft YaHei","PingFang SC","Noto Sans CJK SC",system-ui,sans-serif`;
const PANEL = {
  bg: "rgba(237,248,249,0.98)", ink: "#17343e", muted: "#56717a", accent: "#23768a",
  line: "rgba(23,52,62,0.34)", light: "#e4f0f2", outline: "#17343e",
};

// ───────────────────────── 音频辅助（audio.js 提供合成；未加载则全部静默）─────────────────────────
const audio = () => window.GameAudio || null;
function play(name, ...args) {
  const a = audio();
  if (!a || !a.ready) return;
  try { if (a[name]) a[name](...args); } catch (e) {}
}
// 手机马达（D-91）：Vibration API；iOS Safari 与部分浏览器不支持，调用是安全空操作。
// 需要页面已有过用户交互，Android Chrome 支持最好。
function haptic(ms) {
  if (!G.vibration) return;
  try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {}
}
let bgmStarted = false, bgmMode = "";
function syncMusic(retry = false) {
  const a = audio();
  if (!a || !a.ready) return;
  try {
    const modeChanged = bgmMode !== G.mode;
    bgmMode = G.mode;
    if (G.mode === "play") {
      // 仅真实跑酷启播；自动播放被拒绝时只在下次真实交互重试，不逐帧刷请求。
      if (!bgmStarted || (retry && a.musicPaused)) { bgmStarted = true; a.startMusic(); }
    } else if (bgmStarted || (modeChanged && G.mode !== "pause")) {
      // 即使已经在暂停页停过，切到地图/介绍时仍要再把进度归零。
      bgmStarted = false;
      a.stopMusic(G.mode === "pause");
    }
  } catch (e) {}
}
function unlockAudio() {
  const a = audio();
  if (!a) return;
  try {
    a.init();
    if (MUTED) a.setMuted(true);
    syncMusic(true);
  } catch (e) {}
}

// ───────────────────────── 游戏状态 ─────────────────────────
const SAVE_KEY = "carbon_era_2d_web_v1";
let save = {
  unlocked: 1, best: {}, fastest: {}, totalBest: 0, muted: false, helpShown: false,
  lifetimeBonds: 0, lifetimeDeliveries: 0, bestRunRank: 0, maxComboClear: 0, achievements: {},
};
try {
  const raw = localStorage.getItem(SAVE_KEY);
  if (raw) {
    const d = JSON.parse(raw);
    save = Object.assign(save, d);
    save.best = d.best && typeof d.best === "object" ? d.best : {};
    save.fastest = d.fastest && typeof d.fastest === "object" ? d.fastest : {};
    save.totalBest = Math.max(0, Number(d.totalBest) || 0);
    save.helpShown = !!d.helpShown;
    save.lifetimeBonds = Math.max(0, Number(d.lifetimeBonds) || 0);
    save.lifetimeDeliveries = Math.max(0, Number(d.lifetimeDeliveries) || 0);
    save.bestRunRank = Math.max(0, Number(d.bestRunRank) || 0);
    save.maxComboClear = Math.max(0, Number(d.maxComboClear) || 0);
    save.achievements = d.achievements && typeof d.achievements === "object" ? d.achievements : {};
  }
} catch (e) {}
let MUTED = !!save.muted;
function setMuted(m) {
  MUTED = !!m;
  save.muted = MUTED;
  writeSave();
  const a = audio();
  if (a && a.ready) { try { a.setMuted(MUTED); } catch (e) {} }
}
function writeSave() {
  if (new URLSearchParams(location.search).get("selftest") === "1" || new URLSearchParams(location.search).get("shot")) return;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {}
}

// 本地基准榜：不伪装联网玩家；同分同名次，玩家纪录只在当前设备保存。
function currentRank(score) { return 1 + BENCHMARK_SCORES.filter((r) => r.score > score).length; }
function totalRankRows() {
  const rows = BENCHMARK_SCORES.map((r) => ({ ...r, player: false }));
  if (save.totalBest > 0) rows.push({ name: "本机最佳", score: save.totalBest, player: true });
  rows.sort((a, b) => b.score - a.score || Number(b.player) - Number(a.player));
  let lastScore = -1, lastRank = 0;
  return rows.map((r, i) => {
    if (r.score !== lastScore) { lastRank = i + 1; lastScore = r.score; }
    return { ...r, rank: lastRank };
  });
}
function levelRankRows(level) {
  const base = level.goal * DELIVERY_POINTS;
  const parBonus = level.parTime * TIME_BONUS_PER_SECOND;
  const rows = [
    { name: "机器人 · 稳健", score: Math.round(base + parBonus * 0.45), player: false },
    { name: "机器人 · 敏捷", score: Math.round(base + parBonus * 0.75), player: false },
    { name: "机器人 · 极限", score: base + parBonus, player: false },
  ];
  const best = save.best[level.id] || 0;
  if (best > 0) rows.push({ name: "本机最佳", score: best, player: true });
  rows.sort((a, b) => b.score - a.score || Number(b.player) - Number(a.player));
  let lastScore = -1, lastRank = 0;
  return rows.map((r, i) => {
    if (r.score !== lastScore) { lastRank = i + 1; lastScore = r.score; }
    return { ...r, rank: lastRank };
  });
}
function clearedLevelCount() {
  const ids = new Set();
  for (const lv of LEVELS) if ((save.best[lv.id] || 0) > 0 || lv.id < save.unlocked) ids.add(lv.id);
  return ids.size;
}
function achievementCondition(id) {
  switch (id) {
    case "first_bond": return save.lifetimeBonds >= 1;
    case "first_delivery": return save.lifetimeDeliveries >= 1;
    case "clear_water": return (G.cleared && G.level.id === 1) || (save.best[1] || 0) > 0 || save.unlocked > 1;
    case "triple_delivery": return G.runDeliveries >= 3;
    case "speed_max": return currentSpeed() >= SPEED_MAX;
    case "chain_clear3": return G.runClears >= 3;
    case "all_levels": return clearedLevelCount() >= LEVELS.length;
    case "rank_one": return G.totalScore > 0 && currentRank(G.totalScore) === 1;
    default: return false;
  }
}
function achievementProgress(id) {
  switch (id) {
    case "first_bond": return [Math.min(1, save.lifetimeBonds), 1];
    case "first_delivery": return [Math.min(1, save.lifetimeDeliveries), 1];
    case "clear_water": return [Math.min(1, clearedLevelCount() > 0 || (G.cleared && G.level.id === 1) ? 1 : 0), 1];
    case "triple_delivery": return [Math.min(3, G.runDeliveries), 3];
    case "speed_max": return [Math.min(SPEED_MAX, currentSpeed()), SPEED_MAX];
    case "chain_clear3": return [Math.min(3, Math.max(G.runClears, save.maxComboClear)), 3];
    case "all_levels": return [clearedLevelCount(), LEVELS.length];
    case "rank_one": return [Math.min(1, save.bestRunRank === 1 || (G.totalScore > 0 && currentRank(G.totalScore) === 1) ? 1 : 0), 1];
    default: return [0, 1];
  }
}
function unlockAchievement(id) {
  if (save.achievements[id]) return false;
  const def = ACHIEVEMENTS.find((a) => a.id === id);
  if (!def) return false;
  save.achievements[id] = Math.floor(Date.now() / 1000);
  G.achievementQueue.push(def);
  writeSave();
  play("clear");
  return true;
}
function evaluateAchievements() {
  for (const def of ACHIEVEMENTS) if (!save.achievements[def.id] && achievementCondition(def.id)) unlockAchievement(def.id);
}
function stepAchievementToast(dt) {
  if (!G.achievementToast && G.achievementQueue.length) G.achievementToast = { def: G.achievementQueue.shift(), t: 0 };
  if (G.achievementToast) {
    G.achievementToast.t += dt;
    if (G.achievementToast.t >= 3.0) G.achievementToast = null;
  }
}

const G = {
  mode: "menu",            // menu | intro | countdown | play | collapse | lose
  level: LEVELS[0],
  levelIndex: 0,
  dist: 0, runTime: 0, levelTime: 0, lane: 1, laneXv: 0, laneVel: 0,
  speed: SPEED_BASE, deliveries: 0, runDeliveries: 0, runClears: 0,
  levelScore: 0, totalScore: 0, timeBonus: 0,
  cleared: false, clearTime: -1, hits: 0,
  rank: BENCHMARK_SCORES.length + 1, lastRank: 0, rankDelta: 0,
  achievementQueue: [], achievementToast: null,
  recordsTab: "total", recordsLevel: 0,
  collected: [], entities: [],
  nextAtom: 0, nextWall: 0, nextGate: 0, atomIndex: 0,
  bondBuffer: 0, collapseT: 0, collapseSpeed: 0, countdownT: 0,
  shake: 0, flash: 0, camKick: 0, camPan: 0,
  playerHidden: false, foldT: 0, foldActive: false,
  trailT: 0, fxT: 0,
  menuSel: 0, menuHover: -1, menuHoverMix: LEVELS.map(() => 0),
  introHover: false, introBtn: { x: 150, y: 1132, w: 420, h: 104 },
  bigText: "", bigTextColor: COL_CYAN, bigTextA: 0, bigTextHold: 0,
  helpPage: 0, press: { id: "", t: 0 },
  vibration: true,
  trans: null, levelStartDist: 0,
  bondDip: -1, frictionT: 0,
  chainSway: [0, 0, 0], chainSwayV: [0, 0, 0],
  sparks: [], dust: [], waves: [], shards: [], residue: [], rings: [],
};

const QUERY = new URLSearchParams(location.search);
const NO_TRANSITION = QUERY.get("selftest") === "1" || !!QUERY.get("shot");
const TRANSITION_LEN = 2.6;
const env = () => G.trans ? G.trans.current : (ENV[G.level.environment] || ENV.primordial_ocean);
const levelGoal = () => Math.max(1, (G.level.goal | 0) || 1);
const levelParTime = () => Math.max(1, Number(G.level.parTime) || 30);
const fastestTime = (id) => Math.max(0, Number(save.fastest[id]) || 0);

function beginLevelTransition(force = false) {
  if ((NO_TRANSITION && !force) || G.levelIndex >= LEVELS.length - 1) return;
  const clearBonus = G.timeBonus;
  const previous = Object.assign({}, env());
  G.levelIndex++;
  G.level = LEVELS[G.levelIndex];
  const next = ENV[G.level.environment] || ENV.primordial_ocean;
  G.trans = { t: 0, prev: previous, next, current: Object.assign({}, previous), announced: false };
  G.levelStartDist = G.dist;
  G.deliveries = 0;
  G.levelScore = 0;
  G.timeBonus = 0;
  G.levelTime = 0;
  G.cleared = false;
  G.clearTime = -1;
  // 撞门同一帧只移除旧关实体；保留场景与交付特效，立即在前方生成新关内容。
  G.entities = [];
  G.nextAtom = G.dist + TRANSITION_FIRST_ATOM;
  G.nextWall = G.dist + TRANSITION_FIRST_WALL;
  G.nextGate = G.dist + TRANSITION_FIRST_GATE;
  spawnAhead();
  bigText(`✓ 时间奖励 +${clearBonus} · 前往第 ${G.level.id} 关`, COL_CYAN, 1.6, 3.2);
}

function stepTransition(dt) {
  const tr = G.trans;
  if (!tr) return;
  tr.t += dt;
  const k = clamp(tr.t / TRANSITION_LEN, 0, 1);
  const s = k * k * (3 - 2 * k);
  for (const key of Object.keys(tr.next)) tr.current[key] = mix(tr.prev[key] || tr.next[key], tr.next[key], s);
  if (!tr.announced && k >= 0.5) {
    tr.announced = true;
    bigText(`第 ${G.level.id} 关 · ${G.level.name}`, COL_CYAN, 1.6, 3.2);
    play("ui");
  }
  if (k >= 1) G.trans = null;
}

function refreshRank() {
  const next = currentRank(G.totalScore);
  G.rankDelta = G.lastRank > 0 ? G.lastRank - next : 0;
  G.lastRank = next;
  G.rank = next;
  if (G.totalScore > 0 && (save.bestRunRank === 0 || next < save.bestRunRank)) save.bestRunRank = next;
}

function resetRun() {
  G.dist = 0; G.runTime = 0; G.levelTime = 0; G.lane = 1; G.laneXv = 0; G.laneVel = 0;
  G.speed = SPEED_BASE; G.deliveries = 0; G.runDeliveries = 0; G.runClears = 0;
  G.levelScore = 0; G.totalScore = 0; G.timeBonus = 0;
  G.rank = currentRank(0); G.lastRank = 0; G.rankDelta = 0;
  G.achievementQueue = []; G.achievementToast = null;
  G.cleared = false; G.clearTime = -1; G.hits = 0;
  G.collected = []; G.entities = [];
  G.nextAtom = 12; G.nextWall = 46; G.nextGate = 82; G.atomIndex = 0;
  G.bondBuffer = 0; G.collapseT = 0; G.collapseSpeed = 0; G.countdownT = 0;
  G.chainSway = [0, 0, 0]; G.chainSwayV = [0, 0, 0];
  G.shake = 0; G.flash = 0; G.camKick = 0; G.camPan = 0;
  G.playerHidden = false; G.foldT = 0; G.foldActive = false;
  G.trailT = 0; G.fxT = 0; G.trans = null; G.levelStartDist = 0;
  G.sparks = []; G.dust = []; G.waves = []; G.shards = []; G.residue = []; G.rings = [];
  G.bigTextA = 0; G.bigTextHold = 0;
  spawnAhead();
}

// ───────────────────────── 生成（含 D-59 难度爬坡）─────────────────────────
function speedScale() { return G.speed / SPEED_BASE; }
function difficulty() { return clamp((G.dist - G.levelStartDist) / RAMP_DIST, 0, 1); }

function safeLaneNear(s, preferred, clearance = 18) {
  for (const cand of [preferred, 0, 1, 2]) {
    let blocked = false;
    for (const e of G.entities) {
      if ((e.kind === "wall" || e.kind === "gate") && e.lane === cand && Math.abs(e.s - s) < clearance) { blocked = true; break; }
    }
    if (!blocked) return cand;
  }
  return preferred;
}
function wallBlockedNear(s, span) {
  for (const e of G.entities) if (e.kind === "wall" && Math.abs(e.s - s) < span) return true;
  return false;
}
function spawnAhead() {
  const k = speedScale(), d = difficulty();
  const atomLo = lerp(9.5, 15.0, d), atomHi = lerp(4.5, 6.5, d);
  const wallLo = lerp(44.0, 26.0, d), wallHi = lerp(14.0, 8.0, d);
  while (G.nextAtom < G.dist + DRAW_AHEAD) {
    const type = G.level.modules[G.atomIndex % G.level.modules.length];
    const lane = safeLaneNear(G.nextAtom, Math.floor(Math.random() * 3), ATOM_CLEARANCE);
    G.entities.push({ kind: "atom", type, s: G.nextAtom, lane, hit: false });
    G.atomIndex++;
    G.nextAtom += (atomLo + Math.random() * atomHi) * k;
  }
  while (G.nextWall < G.dist + DRAW_AHEAD) {
    if (wallBlockedNear(G.nextWall, WALL_SPAN)) { G.nextWall += 4; continue; }
    const lane = safeLaneNear(G.nextWall, Math.floor(Math.random() * 3));
    G.entities.push({ kind: "wall", s: G.nextWall, lane, hit: false });
    G.nextWall += (wallLo + Math.random() * wallHi) * k;
  }
  while (G.nextGate < G.dist + DRAW_AHEAD) {
    const lane = safeLaneNear(G.nextGate, Math.floor(Math.random() * 3));
    G.entities.push({ kind: "gate", s: G.nextGate, lane, hit: false });
    G.nextGate += 82 * k;
  }
}
function cull() { G.entities = G.entities.filter((e) => e.s - G.dist >= -3); }

// ───────────────────────── 判定 ─────────────────────────
function typeNeeded(type) {
  const need = G.level.modules.filter((m) => m === type).length;
  const have = G.collected.filter((m) => m === type).length;
  return have < need;
}
function targetComplete() {
  if (G.collected.length !== G.level.modules.length) return false;
  const need = [...G.level.modules].sort().join("|");
  const have = [...G.collected].sort().join("|");
  return need === have;
}
function remainingAtoms() { return Math.max(0, G.level.modules.length - G.collected.length); }

function currentSpeed() {
  const steps = Math.floor(G.deliveries / SPEED_PER);
  return Math.min(SPEED_MAX, SPEED_BASE + steps * SPEED_STEP);
}

function moveLane(dir) {
  if (G.mode !== "play") return;
  const next = clamp(G.lane + dir, 0, 2);
  if (next === G.lane) return;
  G.lane = next;
  G.laneVel = dir * 6.0;
  // 换道：头顶链被甩向反方向（D-77）
  for (let i = 0; i < 3; i++) G.chainSwayV[i] += -dir * (7.5 - i * 1.4);
  // 换道把身后的拖尾"拨"一下：给横向初速，它们会绕原位置摆回来（D-76）
  for (const d of G.dust) {
    if (!d.spring) continue;
    d.p.x = d.ax ?? d.p.x;
    d.v.x += -dir * 120;
  }
}
// 下滑压扁曲线（照搬 Godot 的 _dip_curve）：先快速压扁，再回弹过冲一点
function dipCurve(tt) {
  const tDown = 0.07, tUp = 0.27, depth = 0.42;
  if (tt < tDown) {
    const k1 = tt / tDown;
    const sy1 = 1 - depth * k1 * k1;
    return { x: Math.pow(sy1, -0.5), y: sy1 };
  }
  const k2 = clamp((tt - tDown) / tUp, 0, 1);
  const easeOut = 1 - Math.pow(1 - k2, 3);
  const wobble = Math.sin(k2 * Math.PI) * 0.055;
  const sy2 = lerp(1 - depth, 1 + wobble, easeOut);
  return { x: Math.pow(sy2, -0.5), y: sy2 };
}

function requestBond() {
  if (G.mode !== "play") return;
  G.bondBuffer = BOND_BUFFER;
  // 按下立即吸附：本车道、吸附窗口内的目标原子直接吸掉（D-76）
  {
    const reach = currentSpeed() / SPEED_BASE;
    let snap = null, snapRel = 1e9;
    for (const e of G.entities) {
      if (e.kind !== "atom" || e.hit) continue;
      if (e.lane !== G.lane) continue;
      const rel = e.s - G.dist;
      if (rel > SNAP_AHEAD * reach || rel < -SNAP_BEHIND * reach) continue;
      if (!targetComplete() && !typeNeeded(e.type)) continue;
      if (rel < snapRel) { snapRel = rel; snap = e; }
    }
    if (snap) { absorbAtom(snap); }
  }
  // 主角压扁再回弹（D-35）
  G.bondDip = 0;
  G.frictionT = 0.20;
  const ball = project(0, laneX(G.lane), 0.59);
  addWave(ball, 0.55, 110, 0.22, COL_CYAN);
  for (let i = 0; i < 5; i++) {
    const a = Math.random() * TAU, sp = 90 * (0.4 + Math.random());
    G.sparks.push({ p: { x: ball.x, y: ball.y + 26 }, v: { x: Math.cos(a) * sp, y: Math.sin(a) * sp },
      t: 0, life: 0.26 + Math.random() * 0.2, color: COL_CYAN, size: 1.4 + Math.random() * 1.4, drag: 3.0 });
  }
  // 地面摩擦：白色火花从球前后方甩出（窄扇形，朝屏幕下方）
  const g = project(0, laneX(G.lane), 0.10);
  const n = Math.round(14 + 6 * 1.0);
  for (let i = 0; i < n; i++) {
    const a = Math.PI * 0.5 + (Math.random() - 0.5) * 1.0;
    const sp = 180 + Math.random() * 190;
    G.dust.push({ p: { x: g.x + (Math.random() - 0.5) * 34, y: g.y - 8 + Math.random() * 8 },
      v: { x: Math.cos(a) * sp, y: Math.sin(a) * sp }, t: 0, life: 0.34 + Math.random() * 0.32,
      color: "#ffffff", size: 1.4 + Math.random() * 1.9, drag: 2.0, a0: 1 });
  }
}

// ─── 门的脉冲：成键轻 / 撞门重，放大再缩回，内→外逐圈变亮（D-66）───
const GATE_PULSE_LEN = 0.46;
function gatePulseOf(e) {
  const u = clamp((G.fxT - (e.pulseAt ?? -999)) / GATE_PULSE_LEN, 0, 1);
  if (u >= 1) return 0;
  return (e.pulseAmp ?? 0) * Math.sin(Math.PI * u);
}
function checkInteractions() {
  const reach = currentSpeed() / SPEED_BASE;
  for (const e of G.entities) {
    if (e.hit) continue;
    const rel = e.s - G.dist;
    if (rel < -BOND_BEHIND * reach || rel > BOND_AHEAD * reach || e.lane !== G.lane) continue;
    if (e.kind === "atom") {
      if (G.bondBuffer > 0 && !targetComplete() && typeNeeded(e.type)) absorbAtom(e);
      else if (targetComplete() && G.bondBuffer <= 0) kickAtom(e);
      else if (rel < 0.9 * reach) shatterAtom(e);
    } else if (e.kind === "wall") {
      e.hit = true;
      hitWall();
      return;
    } else if (e.kind === "gate") {
      e.hit = true;
      if (targetComplete()) deliver(e);
      else { beginCollapse("分子不符"); return; }
    }
  }
}

function absorbAtom(e) {
  // 收集入口硬校验：CH₄ 等复合模块关只允许目标模块各进一次，目标满后不再叠槽。
  if (!e || e.hit || targetComplete() || !typeNeeded(e.type)) return;
  e.hit = true;
  // 吸附新原子：该节被撞一下，链摆起来（D-77）
  {
    const si = clamp(G.collected.length, 0, 2);
    G.chainSwayV[si] += 6.5;
    if (si > 0) G.chainSwayV[si - 1] += 2.2;
  }

  const slot = G.collected.length;
  G.collected.push(e.type);
  save.lifetimeBonds++;
  evaluateAchievements();
  G.bondBuffer = 0;
  const p = project(e.s - G.dist, laneX(e.lane), 0.9);
  burst(p, MODULE_COLOR[e.type] || COL_CYAN, 14, 180);
  addWave(p, 0.85, 150, 0.45, COL_CYAN);
  G.shake = Math.max(G.shake, 2.5);
  play("bond", G.collected.length - 1);
  haptic(targetComplete() ? HAPTIC_FULL : HAPTIC_BOND);
  bigText(`${MODULE_LABEL[e.type] || e.type} 成键`, MODULE_COLOR[e.type] || COL_CYAN, 0.9);
  if (targetComplete()) {
    play("full");
    bigText(`${G.level.formula} 已成键 · 找门`, COL_CYAN, 1.4);
  }
}

function kickAtom(e) {
  e.hit = true;
  const p = project(e.s - G.dist, laneX(e.lane), 0.9);
  burst(p, MODULE_COLOR[e.type] || COL_CYAN, 10, 220);
  shatter(p, MODULE_COLOR[e.type] || COL_CYAN, 0.85, { x: 0, y: -1 });
}
function shatterAtom(e) {
  e.hit = true;
  const p = project(e.s - G.dist, laneX(e.lane), 0.9);
  const power = 0.55 + 0.45 * (currentSpeed() / SPEED_BASE);
  shatter(p, MODULE_COLOR[e.type] || COL_CYAN, power, { x: 0, y: -1 });
  play("shatter");
  addResidue(e.s, laneX(e.lane), 1.0);
  G.shake = Math.max(G.shake, 2.2 * power);
}

function deliver(e) {
  if (e) { e.pulseAt = G.fxT; e.pulseAmp = 0.45; }

  G.deliveries++;
  G.runDeliveries++;
  save.lifetimeDeliveries++;
  G.levelScore += DELIVERY_POINTS;
  G.totalScore += DELIVERY_POINTS;
  refreshRank();
  evaluateAchievements();
  G.collected = [];
  G.bondBuffer = 0;
  G.shake = Math.max(G.shake, 7);
  G.flash = Math.max(G.flash, 0.28);
  haptic(HAPTIC_DELIVER);
  const p = project(0, laneX(G.lane), 0.75);
  addWave(p, 1.05, 190, 0.5, COL_CYAN);
  burst(p, COL_CYAN, 14, 200);
  play("deliver");
  {
    const a = audio();
    if (a && a.ready) a.setTier(Math.min(2, Math.floor(G.deliveries / 2)));
  }
  bigText(`${G.level.formula} 交付`, COL_CYAN, 1.5);
  if (!G.cleared && G.deliveries >= levelGoal()) {
    G.cleared = true;
    G.clearTime = G.levelTime;
    G.timeBonus = Math.max(0, Math.round((levelParTime() - G.clearTime) * TIME_BONUS_PER_SECOND));
    G.levelScore += G.timeBonus;
    G.totalScore += G.timeBonus;
    G.runClears++;
    save.maxComboClear = Math.max(save.maxComboClear, G.runClears);
    refreshRank();
    const best = save.best[G.level.id] || 0;
    if (G.levelScore > best) save.best[G.level.id] = G.levelScore;
    const fastest = fastestTime(G.level.id);
    if (!fastest || G.clearTime < fastest) save.fastest[G.level.id] = +G.clearTime.toFixed(2);
    save.totalBest = Math.max(save.totalBest, G.totalScore);
    save.unlocked = Math.max(save.unlocked, Math.min(LEVELS.length + 1, G.level.id + 1));
    evaluateAchievements();
    writeSave();
    play("clear");
    bigText(`✓ ${G.clearTime.toFixed(1)} 秒 · 时间奖励 +${G.timeBonus}`, "#cfe9f2", 2.2);
    beginLevelTransition();
  }
}

function hitWall() {
  G.hits++;
  beginCollapse("撞上结构墙");
}

function beginCollapse(reason) {
  if (G.mode === "collapse" || G.mode === "lose") return;
  G.mode = "collapse";
  G.collapseT = 0;
  G.collapseSpeed = currentSpeed(); // 与 Godot 一致：相机带着撞击速度前移，再指数减速
  G.playerHidden = true;
  play("impact", reason.indexOf("墙") >= 0 ? "wall" : "gate");
  G.flash = Math.max(G.flash, 0.72);
  G.shake = 18;
  haptic(HAPTIC_HIT);
  const p = project(0, laneX(G.lane), 0.59);
  burst(p, "#ffffff", 40, 420);
  addWave(p, 1.8, 420, 0.7, "#ffffff");
  shatter(p, PLAYER_RIM, 1.5, { x: 0, y: -1 });
  bigText(reason, "#ffd0c8", 1.6);
}

function finishLose() {
  G.mode = "lose";
  save.totalBest = Math.max(save.totalBest, G.totalScore);
  if (G.cleared) {
    save.best[G.level.id] = Math.max(save.best[G.level.id] || 0, G.levelScore);
    save.unlocked = Math.max(save.unlocked, Math.min(LEVELS.length + 1, G.level.id + 1));
  }
  evaluateAchievements();
  writeSave();
}

// ───────────────────────── 特效 ─────────────────────────
function bigText(text, color, duration, hold = 0) {
  // duration 保留旧调用签名；hold 仅由换关提示显式传入，避免拖长普通成键提示。
  G.bigText = text; G.bigTextColor = color; G.bigTextA = 1; G.bigTextHold = Math.max(0, hold);
}
function burst(p, color, n, sp) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, s = sp * (0.35 + Math.random() * 0.9);
    G.sparks.push({ p: { x: p.x, y: p.y }, v: { x: Math.cos(a) * s, y: Math.sin(a) * s },
      t: 0, life: 0.3 + Math.random() * 0.4, color, size: 1.2 + Math.random() * 1.8, drag: 3.4 });
  }
}
function shatter(p, color, power, dir) {
  const n = Math.round(5 + 4 * power);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU;
    const spread = { x: Math.cos(a), y: Math.sin(a) * 0.85 };
    const push = 120 * power;
    const roll = Math.random();
    let size = roll < 0.18 ? 7 + Math.random() * 6 : roll < 0.55 ? 3.2 + Math.random() * 3 : 1 + Math.random() * 1.8;
    size *= 0.8 + power * 0.45;
    G.shards.push({
      p: { x: p.x + spread.x * 6, y: p.y + spread.y * 6 },
      v: { x: dir.x * push * (0.55 + Math.random() * 0.7) + spread.x * push * (0.35 + Math.random() * 0.65),
           y: dir.y * push * (0.55 + Math.random() * 0.7) + spread.y * push * (0.35 + Math.random() * 0.65) },
      rot: Math.random() * TAU, rv: (Math.random() - 0.5) * 14, size,
      color, t: 0, life: 0.5 + Math.random() * 0.45,
    });
  }
  for (let i = 0; i < 14; i++) {
    const a = Math.random() * TAU, s = 90 * power * (0.3 + Math.random());
    G.dust.push({ p: { x: p.x, y: p.y }, v: { x: Math.cos(a) * s, y: Math.sin(a) * s },
      t: 0, life: 0.35 + Math.random() * 0.35, color, size: 1 + Math.random() * 2, drag: 3.2, a0: 0.9 });
  }
}
function addWave(p, power, r1, life, color) {
  G.waves.push({ p: { x: p.x, y: p.y }, t: 0, life, power, r0: 12, r1, color });
}
function addResidue(s, x, strength) {
  const p = project(s, x, 0.02);
  G.residue.push({ p: { x: p.x, y: p.y }, t: 0, life: 3 + Math.random() * 2, size: 4 + Math.random() * 7 * strength });
}

function stepFx(dt) {
  const upd = (arr, grav) => {
    for (const o of arr) {
      o.t += dt;
      // 横向弹簧：拉回出生点 x，速度带阻尼 —— 换道被"拨"一下后会摆两下（D-76）
      if (o.spring) {
        o.v.x += (-26 * (o.p.x - (o.ax ?? o.p.x)) - 8 * o.v.x) * dt;
      }
      const drag = o.drag ?? 0;
      if (drag > 0) { const f = Math.exp(-drag * dt); o.v.x *= f; o.v.y *= f; }
      o.p.x += o.v.x * dt;
      o.p.y += (o.v.y + (grav || 0)) * dt;
      if (o.rot !== undefined) o.rot += (o.rv || 0) * dt;
    }
    return arr.filter((o) => o.t < o.life);
  };
  G.sparks = upd(G.sparks, 220);
  G.dust = upd(G.dust, 60);
  G.shards = upd(G.shards, 420);
  G.waves = G.waves.filter((w) => (w.t += dt) < w.life);
  G.residue = G.residue.filter((r) => (r.t += dt) < r.life);
  if (G.bigTextHold > 0) G.bigTextHold = Math.max(0, G.bigTextHold - dt);
  else G.bigTextA = Math.max(0, G.bigTextA - dt * 1.15);
}

// ───────────────────────── 主循环 ─────────────────────────
// 诊断覆盖层：?perf=1 时在左上角显示帧时间/堆/各特效队列长度（D-93）。
const PERF = new URLSearchParams(location.search).get("perf") === "1";
let perfMs = 16.7, perfFps = 60;
function drawPerf() {
  const heap = performance.memory ? (performance.memory.usedJSHeapSize / 1048576).toFixed(1) + "MB" : "n/a";
  const lines = [
    `${perfFps.toFixed(0)} fps · ${perfMs.toFixed(1)} ms`,
    `heap ${heap}`,
    `ent ${G.entities.length} · sparks ${G.sparks.length} · dust ${G.dust.length}`,
    `residue ${G.residue.length} · waves ${G.waves.length} · shards ${G.shards.length}`,
  ];
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = "rgba(0,0,0,0.62)";
  ctx.fillRect(0, 0, 430, 18 + lines.length * 26);
  ctx.fillStyle = "#8ff6ff";
  ctx.font = "17px ui-monospace,Consolas,monospace";
  ctx.textAlign = "left";
  for (let i = 0; i < lines.length; i++) ctx.fillText(lines[i], 12, 28 + i * 26);
  ctx.restore();
}
// 帧率上限：画面按 60 fps 设计。高刷屏（120/144 Hz）上不设限会让 update+draw 跑到 2×~2.4×，
// 笔记本上几十分钟就撞热墙、掉帧（D-93）。0.8 的余量让 120 Hz 恰好二选一、144 Hz 约 58 fps。
const MAX_FPS = 60;
const FRAME_BUDGET_MS = (1000 / MAX_FPS) * 0.8;
let last = performance.now();
function frame(now) {
  const rawMs = now - last;
  if (rawMs < FRAME_BUDGET_MS) { requestAnimationFrame(frame); return; }
  const dt = Math.min(rawMs / 1000, 1 / 30);
  last = now;
  update(dt);
  draw();
  if (PERF) {
    perfMs = perfMs * 0.9 + rawMs * 0.1;
    perfFps = 1000 / Math.max(perfMs, 0.1);
    drawPerf();
  }
  requestAnimationFrame(frame);
}

function update(dt) {
  syncMusic();
  G.press.t = Math.max(0, G.press.t - dt);
  for (let i = 0; i < G.menuHoverMix.length; i++) {
    const target = G.mode === "menu" && i === G.menuHover ? 1 : 0;
    G.menuHoverMix[i] = lerp(G.menuHoverMix[i], target, 1 - Math.exp(-dt * 15));
  }
  if (G.mode === "pause" || G.mode === "help") return;

  G.fxT += dt;
  stepAchievementToast(dt);
  stepTransition(dt);
  stepFx(dt);
  G.shake *= Math.exp(-9 * dt);
  G.flash = Math.max(0, G.flash - dt * 4.2);
  G.camKick += (0 - G.camKick) * (1 - Math.exp(-dt * 6));
  G.camPan = laneX(G.lane) * 0.15;
  if (G.foldActive) { G.foldT += dt; if (G.foldT > 1.8) G.foldActive = false; }

  if (G.mode === "play") {
    G.bondBuffer = Math.max(0, G.bondBuffer - dt);
    // 头顶链的横向弹簧：第 0 节锚在主角，1/2 节依次跟随上一节（D-77）
    for (let i = 0; i < 3; i++) {
      const target = i > 0 ? G.chainSway[i - 1] * 0.85 : 0;
      const CHAIN_K = 62, CHAIN_C = 7;
      G.chainSwayV[i] += (-CHAIN_K * (G.chainSway[i] - target) - CHAIN_C * G.chainSwayV[i]) * dt;
      G.chainSway[i] += G.chainSwayV[i] * dt;
    }
    if (G.bondDip >= 0) { G.bondDip += dt; if (G.bondDip > 0.35) G.bondDip = -1; }
    G.frictionT = Math.max(0, G.frictionT - dt);
    G.runTime += dt;
    G.levelTime += dt;
    G.dist += currentSpeed() * dt;
    G.laneXv += (laneX(G.lane) - G.laneXv) * (1 - Math.exp(-dt * 14));
    if (Math.abs(G.laneVel) > 0.001) { G.laneXv += G.laneVel * dt; G.laneVel *= Math.exp(-dt * 12); }
    spawnAhead();
    checkInteractions();
    cull();
    // 拖尾
    G.trailT -= dt;
    while (G.trailT <= 0) {
      G.trailT += 0.075;
      const pr = 0.6 * scaleAt(0);
      const p = project(0, G.laneXv, 0.42);
      const px = p.x + (Math.random() - 0.5) * 16;
      G.dust.push({ p: { x: px, y: p.y + 5 + Math.random() * 6 },
        v: { x: (Math.random() - 0.5) * 16 - G.laneVel * 40, y: 26 + Math.random() * 22 },
        t: 0, life: 0.62 + Math.random() * 0.42, color: "#76ccdf",
        size: pr * (0.29 + Math.random() * 0.09), shrink: true, a0: 0.5, drag: 2.4,
        spring: true, ax: px });   // 横向弹簧：绕出生点来回摆（D-76）
    }
  } else if (G.mode === "countdown") {
    const d0 = Math.max(1, Math.ceil(Math.max(G.countdownT, 0)));
    G.countdownT -= dt;
    const d1 = Math.max(1, Math.ceil(Math.max(G.countdownT, 0)));
    if (d1 !== d0) play("tick", d1);
    if (G.countdownT <= 0) { G.countdownT = 0; G.mode = "play"; }
  } else if (G.mode === "collapse") {
    G.collapseT += dt;
    G.dist += G.collapseSpeed * dt;
    G.collapseSpeed *= Math.exp(-dt * 2.4);
    cull();
    if (G.collapseT >= COLLAPSE_LEN) finishLose();
  } else if (G.mode === "menu") {
    G.dist += dt * 1.4;
  }
}

// ───────────────────────── 绘制 ─────────────────────────
function draw() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  if (G.mode === "menu") { drawMenu(); drawFlash(); return; }
  if (G.mode === "records") { drawRecords(); drawFlash(); return; }
  if (G.mode === "achievements") { drawAchievements(); drawFlash(); return; }

  const sx = G.shake > 0.01 ? (Math.random() - 0.5) * 26 * Math.pow(clamp(G.shake / 18, 0, 1), 2) : 0;
  const sy = G.shake > 0.01 ? (Math.random() - 0.5) * 26 * Math.pow(clamp(G.shake / 18, 0, 1), 2) : 0;
  const dx = -(G.camPan) * (F_PX / B_CAM) + sx;
  const dy = sy + G.camKick * 18;

  ctx.save();
  ctx.translate(dx, dy);
  drawSky(); drawGround(); drawHorizon(); drawBloom(); drawRoad(); drawRoadPatterns();
  // 换关时保留侧景，仅让颜色随主题渐变；不再插入空白段（D-88）。
  drawSideDiscs();
  drawAbsorbMarker(); drawEntities(); drawPlayer(); drawTrail(); drawFx();
  ctx.restore();

  if (G.mode !== "intro" && G.mode !== "help") drawHud();
  if (G.mode === "intro") drawIntro();
  if (G.mode === "countdown") drawCountdown();
  if (G.mode === "collapse" && G.collapseT > SKIP_AFTER) {
    ctx.fillStyle = "rgba(200,235,245,0.45)";
    ctx.font = FONT(13);
    ctx.textAlign = "center";
    ctx.fillText("空格 / 点击 · 跳过", W / 2, H * 0.72);
    ctx.textAlign = "left";
  }

  if (G.mode === "help") drawHelp();
  if (G.mode === "pause") drawPause();
  if (G.mode === "lose") drawLose();
  drawBigText();
  drawAchievementToast();
  drawFlash();
}

function drawFlash() {
  if (G.flash <= 0.001) return;
  ctx.fillStyle = `rgba(232,252,255,${G.flash})`;
  ctx.fillRect(0, 0, W, H);
}

function drawSky() {
  const e = env(), hy = horizonY();
  const top = e.top, hor = mix(mix(e.hor, e.lane, 0.20), "#ffffff", 0.07);
  const steps = 56;
  for (let i = 0; i < steps; i++) {
    const k0 = i / steps, k1 = (i + 1) / steps;
    ctx.fillStyle = mix(top, hor, Math.pow(k0, 2.6));
    ctx.fillRect(-EDGE_PAD, hy * k0, W + EDGE_PAD * 2, hy * (k1 - k0) + 1);
  }
  // 星点
  ctx.fillStyle = "rgba(191,234,255,0.75)";
  for (let i = 0; i < 120; i++) {
    const x = (hash01(i * 3.1) * W) | 0;
    const y = (hash01(i * 7.7) * hy * 0.92) | 0;
    const tw = 0.55 + 0.45 * Math.sin(G.fxT * 1.7 + i);
    ctx.globalAlpha = 0.25 + 0.5 * hash01(i * 5.3) * tw;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
}

function drawGround() {
  const e = env(), hy = horizonY();
  const steps = 14;
  for (let i = 0; i < steps; i++) {
    const k0 = i / steps, k1 = (i + 1) / steps;
    ctx.fillStyle = mix(e.groundFar, e.groundNear, Math.pow(k0, 0.6));
    ctx.fillRect(-EDGE_PAD, hy + (H - hy) * k0, W + EDGE_PAD * 2, (H - hy) * (k1 - k0) + 1);
  }
  // 天地过渡带
  const bandH = 90, bs = 16;
  for (let i = 0; i < bs; i++) {
    const t0 = i / bs, a = 0.55 * Math.pow(1 - t0, 1.5);
    ctx.fillStyle = rgba(e.hor, a);
    ctx.fillRect(-EDGE_PAD, hy + bandH * t0, W + EDGE_PAD * 2, (bandH / bs) + 1);
  }
}

function drawHorizon() {
  const e = env(), hy = horizonY();
  // 天空侧柔光
  for (let k = 0; k < 16; k++) {
    const t = 1 - k / 15, half = 2 + 34 * t * t, a = 0.16 * Math.pow(1 - t, 2.2);
    ctx.fillStyle = rgba(mix(e.edge, "#ffffff", 0.35), a);
    ctx.fillRect(-EDGE_PAD, hy - half, W + EDGE_PAD * 2, half);
  }
  // 远山脊（与 main2d 同构：整数序号驱动形状，dist 只做平移）
  const N = 9, SEG = 84;
  const segs = [], period = { v: 0 };
  for (let n = 0; n < N; n++) { const sg = SEG * (0.78 + hash01(n) * 0.50); segs.push(sg); period.v += sg; }
  const off = (G.dist * 0.16) % period.v;
  ctx.beginPath();
  let x = -period.v - 20 - off;
  ctx.moveTo(x, hy + 12);
  let i = 0;
  while (x <= W + 40) {
    const n = i % N, seg = segs[n], f = n;
    const valley = 6 + hash01(f + 11.3) * 7;
    const cluster = 0.85 + hash01(Math.floor(n / 3) + 5.5) * 0.45;
    const peak = (14 + hash01(f + 7.7) * 14) * cluster;
    const lean = 0.34 + hash01(f + 3.1) * 0.32;
    ctx.lineTo(x, hy - valley);
    ctx.lineTo(x + seg * lean, hy - peak);
    x += seg;
    ctx.lineTo(x, hy - valley);
    i++;
  }
  ctx.lineTo(x, hy + 12);
  ctx.closePath();
  ctx.fillStyle = "rgba(6,22,30,0.62)";
  ctx.fill();
  // 近处三座剪影山
  const scroll = G.dist % 320;
  for (let j = 0; j < 4; j++) {
    const bx = ((j * 220 - scroll * 0.45) % 900) - 90;
    const w = 66 + j * 12, h = 22 + j * 5;
    ctx.fillStyle = "rgba(6,22,30,0.62)";
    ctx.beginPath();
    ctx.moveTo(bx - w * 0.5, hy + 24);
    ctx.lineTo(bx - w * 0.32, hy + 4 - h);
    ctx.lineTo(bx + w * 0.12, hy + 4 - h * 1.18);
    ctx.lineTo(bx + w * 0.5, hy + 24);
    ctx.closePath();
    ctx.fill();
  }
}

function drawBloom() {
  const e = env(), hy = horizonY();
  const hl = mix(e.edge, "#ffffff", 0.45);
  for (let k = 0; k < 20; k++) {
    const t = 1 - k / 19, half = 1 + 31 * t * t, a = 0.090 * Math.pow(1 - t, 1.8);
    ctx.fillStyle = rgba(hl, a);
    ctx.fillRect(-EDGE_PAD, hy - half, W + EDGE_PAD * 2, half * 2);
  }
  for (let k = 0; k < 6; k++) {
    const t2 = 1 - k / 5, half2 = 0.6 + 4.5 * t2;
    ctx.fillStyle = `rgba(255,255,255,${0.06 * Math.pow(1 - t2, 1.5)})`;
    ctx.fillRect(-EDGE_PAD, hy - half2, W + EDGE_PAD * 2, half2 * 2);
  }
  // 空气透视（雾带 + 余辉）
  const haze = mix(e.hor, hl, 0.45);
  for (let k = 0; k < 14; k++) {
    const u = k / 13, yy = hy + 9 - u * 39, a = 0.115 * Math.pow(1 - u, 2.2);
    ctx.fillStyle = rgba(haze, a);
    ctx.fillRect(-EDGE_PAD, yy, W + EDGE_PAD * 2, 3.2);
  }
  for (let k = 0; k < 3; k++) {
    ctx.fillStyle = rgba(hl, 0.10 - 0.02 * k);
    ctx.fillRect(-EDGE_PAD, hy - (1.2 + k * 1.6) / 2, W + EDGE_PAD * 2, 1.2 + k * 1.6);
  }
  // 亮芯
  ctx.fillStyle = rgba(hl, 0.55);
  ctx.fillRect(-EDGE_PAD, hy - 1.3, W + EDGE_PAD * 2, 2.6);
  ctx.fillStyle = "rgba(255,255,255,0.72)";
  ctx.fillRect(-EDGE_PAD, hy - 0.65, W + EDGE_PAD * 2, 1.3);
}

function drawRoad() {
  const e = env(), sh = horizonArc();
  const laneHalf = (LANE_W * 3) / 2;
  // 路面
  ctx.beginPath();
  const a = project(-8, -laneHalf), b = project(-8, laneHalf);
  const c = project(sh, laneHalf), d = project(sh, -laneHalf);
  ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, horizonY(), 0, H);
  g.addColorStop(0, e.groundFar);
  g.addColorStop(1, mix(e.groundNear, e.lane, 0.10));
  ctx.fillStyle = g;
  ctx.fill();
  // 车道线
  for (const lx of [-LANE_W * 1.5, -LANE_W * 0.5, LANE_W * 0.5, LANE_W * 1.5]) {
    ctx.beginPath();
    let s = -8;
    while (s < sh) {
      const p = project(s, lx);
      if (s === -8) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
      s += 6;
    }
    ctx.strokeStyle = rgba(e.lane, 0.32);
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  // 刻度
  for (let s = 0; s < sh; s += 20) {
    const p1 = project(s - G.dist + (G.dist % 20), -laneHalf), p2 = project(s - G.dist + (G.dist % 20), laneHalf);
    if (p1.y > horizonY() + 6) {
      ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y);
      ctx.strokeStyle = rgba(e.lane, 0.07); ctx.lineWidth = 1; ctx.stroke();
    }
  }
}

function drawRoadPatterns() {
  // 简化：只画水波纹（第 1 关母题），其它关省略
  const e = env();
  const sh = horizonArc() - 2;
  for (let s = -10; s < sh; s += 10) {
    ctx.beginPath();
    for (let j = 0; j < 9; j++) {
      const x = -4.6 + (9.2 * j) / 8;
      const p = project(s + Math.sin(x * 1.7 + s * 0.2) * 0.35, x);
      if (j === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    }
    ctx.strokeStyle = rgba(e.lane, 0.10);
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
}

function drawSideDiscs() {
  const e = env();
  const shape = sideShapeOf(G.level.id);
  const sz = sideScaleOf(G.level.id);
  const sp = sideSpeedOf(G.level.id) / Math.sqrt(Math.max(0.5, sz));
  const wallFill = mix(mix(e.edge, e.groundFar, 0.5), "#000000", 0.16);
  const wallEdge = mix(e.edge, "#ffffff", 0.48);
  const SIDE_STEP = 5.2, SIDE_SLOTS = 24, SIDE_MOTION = 2.0, SIDE_DRIFT = 0.9;
  const span = SIDE_STEP * SIDE_SLOTS;
  for (let i = 0; i < SIDE_SLOTS; i++) {
    const s = hash01(i * 1.37 + 0.11), s2 = hash01(i * 2.71 + 3.70);
    const jit = 0.62 + s * 0.95;
    const travel = (G.dist * SIDE_MOTION + SIDE_DRIFT * G.fxT) * jit * sp;
    const rel = ((i * SIDE_STEP - travel) % span + span) % span - 8;
    if (rel < -3 || rel > 104) continue;
    const side = i % 2 === 0 ? -1 : 1;
    const xOff = side * (LANE_W * 1.5 + 0.5 + s * 2.4);
    const hgt = 0.55 + s2 * 2.1 + Math.sin(G.fxT * 0.9 + s * 6.28) * 0.12;
    const sway = Math.sin(G.fxT * 0.75 + s2 * 6.28) * 0.30;
    const p = project(rel, xOff + sway, hgt);
    const r = (0.15 + s2 * 0.30) * scaleAt(rel) * sz;
    if (r < 0.8) continue;
    const a = 0.20 + s * 0.10;
    const fade = clamp(1 - (rel - 64) / 38, 0, 1);
    drawSideShape(shape, p, r, wallFill, wallEdge, a * fade, s2);
  }
}
// 赛道两侧装饰外形（D-64）：与 Godot 版 13 种一一对应，颜色取当关 wall_fill/wall_edge
// p: {x,y}，r: 半径像素，fill/line: 十六进制色，a: 已乘距离淡出的透明度，s2: 每片固定随机
function drawSideShape(shape, p, r, fill, line, a, s2) {
  const fa = clamp(a, 0, 1);
  const fc = rgba(fill, fa);
  const lc = rgba(line, Math.min(1, fa * 1.25));
  const lw = Math.max(0.7, r * 0.11);
  const small = r < 9;
  let ang = 0;
  if (shape === "tetra" || shape === "hex" || shape === "ribbon") {
    ang = Math.sin(G.fxT * 0.55 + s2 * 6.283) * (8 * Math.PI / 180);
  }
  const rot = (dx, dy) => ({
    x: p.x + dx * Math.cos(ang) - dy * Math.sin(ang),
    y: p.y + dx * Math.sin(ang) + dy * Math.cos(ang),
  });
  const poly = (pts, close) => {
    ctx.beginPath();
    pts.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
    if (close) ctx.closePath();
  };
  switch (shape) {
    case "rain": {
      if (small) {
        ctx.beginPath(); ctx.moveTo(p.x, p.y - r * 1.4); ctx.lineTo(p.x, p.y + r * 1.4);
        ctx.strokeStyle = lc; ctx.lineWidth = Math.max(1, lw); ctx.stroke();
      } else {
        const w = r * 0.38, h = r * 1.45, pts = [];
        for (let k = 0; k < 12; k++) {
          const th = (Math.PI * 2 * k) / 12;
          pts.push({ x: p.x + Math.cos(th) * w, y: p.y + Math.sin(th) * h });
        }
        poly(pts, true); ctx.fillStyle = fc; ctx.fill();
        ctx.strokeStyle = lc; ctx.lineWidth = lw; ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(p.x - r * 0.22, p.y + h * 0.75); ctx.lineTo(p.x - r * 0.22, p.y + h * 1.75);
        ctx.moveTo(p.x + r * 0.2, p.y + h * 0.55); ctx.lineTo(p.x + r * 0.2, p.y + h * 1.3);
        ctx.strokeStyle = lc; ctx.lineWidth = Math.max(0.7, lw * 0.6); ctx.stroke();
      }
      break;
    }
    case "tetra": {
      const pts = [
        { x: p.x, y: p.y - r * 1.1 },
        { x: p.x + r * 0.95, y: p.y + r * 0.62 },
        { x: p.x - r * 0.95, y: p.y + r * 0.62 },
      ];
      poly(pts, true); ctx.fillStyle = fc; ctx.fill();
      ctx.strokeStyle = lc; ctx.lineWidth = lw; ctx.stroke();
      if (!small) {
        ctx.beginPath();
        pts.forEach((q) => { ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); });
        ctx.strokeStyle = lc; ctx.lineWidth = Math.max(0.7, lw * 0.6); ctx.stroke();
      }
      break;
    }
    case "pyramid": {
      const pts = [
        { x: p.x, y: p.y - r * 0.7 },
        { x: p.x + r * 0.9, y: p.y + r * 0.75 },
        { x: p.x - r * 0.9, y: p.y + r * 0.75 },
      ];
      poly(pts, true); ctx.fillStyle = fc; ctx.fill();
      ctx.strokeStyle = lc; ctx.lineWidth = lw; ctx.stroke();
      ctx.beginPath(); ctx.arc(p.x, p.y - r * 1.55, Math.max(1, r * 0.2), 0, Math.PI * 2);
      ctx.strokeStyle = lc; ctx.lineWidth = Math.max(0.7, lw * 0.7); ctx.stroke();
      break;
    }
    case "droplet": {
      ctx.beginPath(); ctx.arc(p.x - r * 0.25, p.y + r * 0.1, r * 0.72, 0, Math.PI * 2);
      ctx.fillStyle = fc; ctx.fill(); ctx.strokeStyle = lc; ctx.lineWidth = lw; ctx.stroke();
      ctx.beginPath(); ctx.arc(p.x + r * 0.75, p.y - r * 0.62, r * 0.42, 0, Math.PI * 2);
      ctx.fillStyle = fc; ctx.fill();
      if (!small) { ctx.strokeStyle = lc; ctx.lineWidth = Math.max(0.6, lw * 0.7); ctx.stroke(); }
      break;
    }
    case "hex": {
      const pts = [];
      for (let k = 0; k < 6; k++) {
        const th = (Math.PI * 2 * k) / 6 - Math.PI * 0.5;
        pts.push(rot(Math.cos(th) * r, Math.sin(th) * r));
      }
      poly(pts, true); ctx.fillStyle = fc; ctx.fill();
      ctx.strokeStyle = lc; ctx.lineWidth = lw; ctx.stroke();
      if (!small) {
        ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); ctx.lineTo(pts[3].x, pts[3].y);
        ctx.strokeStyle = lc; ctx.lineWidth = Math.max(0.7, lw * 0.7); ctx.stroke();
      }
      break;
    }
    case "triple": {
      const xs = [-r * 0.8, -r * 0.12, r * 0.55];
      const hs = [r * 1.05, r * 0.78, r * 1.3];
      ctx.beginPath();
      for (let k = 0; k < 3; k++) {
        ctx.moveTo(p.x + xs[k], p.y - hs[k] * 0.5);
        ctx.lineTo(p.x + xs[k], p.y + hs[k] * 0.5);
      }
      ctx.strokeStyle = lc; ctx.lineWidth = Math.max(1.2, r * 0.26); ctx.stroke();
      break;
    }
    case "carbonyl": {
      const pts = [];
      for (let k = 0; k < 12; k++) {
        const th = (Math.PI * 2 * k) / 12;
        pts.push({ x: p.x + Math.cos(th) * r * 0.8, y: p.y + Math.sin(th) * r * 0.55 });
      }
      poly(pts, true); ctx.fillStyle = fc; ctx.fill();
      ctx.strokeStyle = lc; ctx.lineWidth = lw; ctx.stroke();
      ctx.beginPath(); ctx.arc(p.x + r * 1.05, p.y - r * 0.15, Math.max(1, r * 0.22), 0, Math.PI * 2);
      ctx.strokeStyle = lc; ctx.lineWidth = Math.max(0.7, lw * 0.7); ctx.stroke();
      break;
    }
    case "beads": {
      const b = [
        { x: p.x - r * 0.78, y: p.y + r * 0.18 },
        { x: p.x, y: p.y - r * 0.28 },
        { x: p.x + r * 0.78, y: p.y + r * 0.12 },
      ];
      ctx.beginPath(); ctx.moveTo(b[0].x, b[0].y); ctx.lineTo(b[1].x, b[1].y); ctx.lineTo(b[2].x, b[2].y);
      ctx.strokeStyle = lc; ctx.lineWidth = Math.max(0.7, lw * 0.7); ctx.stroke();
      b.forEach((q) => {
        ctx.beginPath(); ctx.arc(q.x, q.y, Math.max(1.2, r * 0.34), 0, Math.PI * 2);
        ctx.fillStyle = fc; ctx.fill();
        ctx.strokeStyle = lc; ctx.lineWidth = Math.max(0.6, lw * 0.7); ctx.stroke();
      });
      break;
    }
    case "nucleotide": {
      const bw = r * 0.42, rad = Math.max(0.5, bw * 0.35);
      const blocks = [
        { x: p.x - bw * 0.5, y: p.y - r * 0.95, w: bw, h: r * 1.5 },
        { x: p.x - bw * 0.5, y: p.y + r * 0.35, w: r * 1.35, h: bw },
        { x: p.x + r * 0.5, y: p.y + r * 0.35, w: bw * 0.8, h: bw * 0.8 },
      ];
      blocks.forEach((bb) => {
        roundRect(bb.x, bb.y, bb.w, bb.h, rad);
        ctx.fillStyle = fc; ctx.fill();
        ctx.strokeStyle = lc; ctx.lineWidth = Math.max(0.6, lw * 0.8); ctx.stroke();
      });
      break;
    }
    case "ribbon": {
      const n = small ? 9 : 13;
      const pts = [], pts2 = [];
      for (let k = 0; k < n; k++) {
        const tt = k / (n - 1);
        const xx = lerp(-r, r, tt);
        const yy = Math.sin(tt * Math.PI * 2) * r * 0.55;
        pts.push(rot(xx, yy));
        pts2.push(rot(xx, yy + r * 0.42));
      }
      poly(pts, false); ctx.strokeStyle = lc; ctx.lineWidth = Math.max(1, r * 0.22); ctx.stroke();
      if (!small) {
        poly(pts2, false); ctx.strokeStyle = rgba(line, fa * 1.25 * 0.75); ctx.lineWidth = Math.max(0.8, r * 0.18); ctx.stroke();
      }
      break;
    }
    case "hairpin": {
      ctx.beginPath(); ctx.moveTo(p.x, p.y + r * 1.15); ctx.lineTo(p.x, p.y - r * 0.15);
      ctx.strokeStyle = lc; ctx.lineWidth = Math.max(0.8, lw * 0.9); ctx.stroke();
      if (small) {
        ctx.beginPath(); ctx.arc(p.x, p.y - r * 0.85, r * 0.5, 0, Math.PI * 2);
        ctx.fillStyle = lc; ctx.fill();
      } else {
        ctx.beginPath(); ctx.arc(p.x, p.y - r * 0.85, r * 0.55, 0, Math.PI * 2);
        ctx.strokeStyle = lc; ctx.lineWidth = Math.max(0.8, lw); ctx.stroke();
        ctx.beginPath(); ctx.arc(p.x, p.y - r * 0.85, r * 0.28, 0, Math.PI * 2);
        ctx.fillStyle = fc; ctx.fill();
      }
      break;
    }
    case "helix": {
      const m = small ? 9 : 13;
      const q1 = [], q2 = [], rungs = [];
      for (let k = 0; k < m; k++) {
        const t2 = k / (m - 1);
        const x2 = lerp(-r, r, t2);
        const ph = t2 * Math.PI * 2;
        const a1 = { x: p.x + x2, y: p.y + Math.sin(ph) * r * 0.55 };
        const a2 = { x: p.x + x2, y: p.y - Math.sin(ph) * r * 0.55 };
        q1.push(a1); q2.push(a2); rungs.push([a1, a2]);
      }
      poly(q1, false); ctx.strokeStyle = lc; ctx.lineWidth = Math.max(0.9, r * 0.16); ctx.stroke();
      poly(q2, false); ctx.strokeStyle = lc; ctx.lineWidth = Math.max(0.9, r * 0.16); ctx.stroke();
      if (!small) {
        ctx.beginPath();
        [3, 6, 9].forEach((k) => {
          if (k < rungs.length) { ctx.moveTo(rungs[k][0].x, rungs[k][0].y); ctx.lineTo(rungs[k][1].x, rungs[k][1].y); }
        });
        ctx.strokeStyle = lc; ctx.lineWidth = Math.max(0.6, lw * 0.6); ctx.stroke();
      }
      break;
    }
    default: {
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fillStyle = fc; ctx.fill();
      ctx.strokeStyle = lc; ctx.lineWidth = lw; ctx.stroke();
    }
  }
}


// 跑道上标出"下滑吸附起点"（D-79 = 方案 A：起点刻度 + 吸附光带）
// ① 刻度：本车道前方 SNAP_AHEAD·reach 处的虚线 + 两端竖点
// ② 光带：从刻度铺到原子、越靠原子越亮；原子越过刻度后换成"原子→主角"并整体亮一档
function drawAbsorbMarker() {
  if (G.mode !== "play" || targetComplete()) return;
  const reach = currentSpeed() / SPEED_BASE;
  const snapRel = SNAP_AHEAD * reach;
  let best = null, bestRel = 1e9;
  for (const e of G.entities) {
    if (e.kind !== "atom" || e.hit) continue;
    if (e.lane !== G.lane) continue;
    if (!typeNeeded(e.type)) continue;
    const rel = e.s - G.dist;
    if (rel < -1 || rel > snapRel + 6) continue;
    if (rel < bestRel) { bestRel = rel; best = e; }
  }
  if (!best) return;
  const e0 = env();
  const half = LANE_W * 0.42;
  const inside = bestRel <= snapRel;
  // ── 吸附光带 ──
  const farRel = !inside ? snapRel : Math.max(bestRel, 0.15);
  const nearRel = !inside ? bestRel : 0.15;
  const segs = 24;
  const aLo = !inside ? 0.075 : 0.10;
  const aHi = !inside ? 0.26 : 0.34;
  for (let k = 0; k < segs; k++) {
    const t0 = k / segs, t1 = (k + 1) / segs;
    const r0 = lerp(farRel, nearRel, t0), r1 = lerp(farRel, nearRel, t1);
    const aa = clamp(lerp(aLo, aHi, t0) * (inside ? 1.15 : 1.0), 0, 1);
    const p0l = project(r0, -half, 0.03), p0r = project(r0, half, 0.03);
    const p1l = project(r1, -half, 0.03), p1r = project(r1, half, 0.03);
    ctx.beginPath();
    ctx.moveTo(p0l.x, p0l.y); ctx.lineTo(p0r.x, p0r.y);
    ctx.lineTo(p1r.x, p1r.y); ctx.lineTo(p1l.x, p1l.y); ctx.closePath();
    ctx.fillStyle = rgba(e0.lane, aa); ctx.fill();
  }
  // ── 起点刻度：虚线 + 两端竖点 ──
  const tickA = !inside ? 0.42 : 0.92;
  const tl = project(snapRel, -half, 0.03), tr = project(snapRel, half, 0.03);
  ctx.strokeStyle = rgba(e0.lane, tickA); ctx.lineWidth = 2.6;
  for (let k = 0; k < 5; k++) {
    const u0 = k / 5, u1 = u0 + 0.58 / 5;
    ctx.beginPath();
    ctx.moveTo(lerp(tl.x, tr.x, u0), lerp(tl.y, tr.y, u0));
    ctx.lineTo(lerp(tl.x, tr.x, u1), lerp(tl.y, tr.y, u1));
    ctx.stroke();
  }
  ctx.lineWidth = 2.4;
  for (const s of [-1, 1]) {
    const pe = project(snapRel, half * s, 0.03);
    ctx.beginPath(); ctx.moveTo(pe.x, pe.y - 7); ctx.lineTo(pe.x, pe.y + 7);
    ctx.strokeStyle = rgba(e0.lane, tickA * 0.9); ctx.stroke();
  }
}
function drawEntities() {
  const e = env();
  for (const ent of G.entities) {
    const rel = ent.s - G.dist;
    if (rel < -6 || rel > horizonArc()) continue;
    if (ent.kind === "atom") {
      const p = project(rel, laneX(ent.lane), 0.9);
      const r = 0.30 * scaleAt(rel);
      const col = MODULE_COLOR[ent.type] || COL_CYAN;
      const label = MODULE_LABEL[ent.type] || "?";
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 1.9, 0, TAU);
      ctx.fillStyle = rgba(col, 0.12); ctx.fill();
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU);
      ctx.fillStyle = col; ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.55)"; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.fillStyle = "rgba(10,26,32,0.92)";
      ctx.font = FONT(Math.max(9, Math.min(26, r * 0.95)), true);
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(label, p.x, p.y + 1);
      ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    } else if (ent.kind === "wall") {
      const c = project(rel, laneX(ent.lane), 0.75);
      const r = 0.85 * scaleAt(rel);
      const fill = mix(mix(e.edge, e.groundFar, 0.5), "#000000", 0.16);
      ctx.beginPath();
      ctx.moveTo(c.x, c.y - r * 1.35); ctx.lineTo(c.x + r * 0.85, c.y);
      ctx.lineTo(c.x, c.y + r * 1.35); ctx.lineTo(c.x - r * 0.85, c.y);
      ctx.closePath();
      ctx.fillStyle = rgba(fill, 0.85); ctx.fill();
      ctx.strokeStyle = rgba(mix(e.edge, "#ffffff", 0.48), 0.9);
      ctx.lineWidth = Math.max(1.6, r * 0.13); ctx.stroke();
    } else if (ent.kind === "gate") {
      const cc = project(rel, laneX(ent.lane), 0.95);
      const pulse = gatePulseOf(ent);

      const r = 1.05 * scaleAt(rel) * (1 + pulse);
      const c = cc;
      const ok = targetComplete();
      // 门色跟场景走（与 Godot 版同一条规则：edge 与 accent 混色，只提亮 25%）
      const gateCol = mix(mix(env().edge, env().accent, 0.5), "#ffffff", 0.25);
      const col = ok ? mix(gateCol, "#ffffff", 0.45) : gateCol;
      // 撞门时：放大 → 缩小；亮度跟着走（大 = 亮且偏白，小 = 暗）（D-66）
      const boost = 1 + pulse * 2.4;
      const tc = mix(col, "#ffffff", pulse * 0.55);
      for (let k = 0; k < 4; k++) {
        const f = lerp(0.56, 1.0, k / 3);
        const w = Math.max(1, r * lerp(0.045, 0.10, k / 3));
        const ca = clamp(lerp(0.20, 0.90, Math.pow(k / 3, 1.25)) * boost, 0, 1);
        ctx.beginPath(); ctx.arc(c.x, c.y, r * f, 0, TAU);
        ctx.strokeStyle = rgba(tc, ca); ctx.lineWidth = w; ctx.stroke();
      }
      ctx.fillStyle = rgba(tc, 0.95);
      ctx.font = FONT(Math.max(10, Math.min(30, r * 0.6)), true);
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(G.level.formula, c.x, c.y);
      // 门里的原子/分子：常亮（D-69 去掉了依次点亮，跑太快看不清）
      const mods = G.level.modules;
      const n = mods.length;
      const dotSpan = Math.min(r * 1.5, n * 14);
      const dotX0 = c.x - dotSpan / 2;
      for (let i = 0; i < n; i++) {
        const mx = dotX0 + (dotSpan / Math.max(n, 1)) * (i + 0.5);
        ctx.beginPath(); ctx.arc(mx, c.y + r * 0.42, 4, 0, TAU);
        ctx.fillStyle = rgba(MODULE_COLOR[mods[i]] || "#78efff", 1); ctx.fill();
      }
      ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    }
  }
}

function drawPlayer() {
  if (G.playerHidden) return;
  const c = project(0, G.laneXv, 0.59);
  const k = scaleAt(0);
  const rim = mix(PLAYER_RIM, env().accent, 0.30);
  // 下划压扁：越按越扁，然后弹回（D-35）
  const dip = G.bondDip >= 0 ? dipCurve(G.bondDip) : { x: 1, y: 1 };
  const rx = 0.6 * k * dip.x, ry = 0.6 * k * dip.y;
  // 地面摩擦光：两条白色扁椭圆，随时间收缩淡出
  if (G.frictionT > 0) {
    const gk = clamp(G.frictionT / 0.20, 0, 1);
    const gp = project(0, G.laneXv, 0.12);
    ctx.beginPath();
    ctx.ellipse(gp.x, gp.y, 46 * gk + 12, 9 * gk + 3, 0, 0, TAU);
    ctx.fillStyle = rgba("#ffffff", 0.30 * gk); ctx.fill();
    ctx.beginPath();
    ctx.ellipse(gp.x, gp.y, 22 * gk + 6, 4.5 * gk + 2, 0, 0, TAU);
    ctx.fillStyle = rgba("#ffffff", 0.55 * gk); ctx.fill();
  }
  // 底部光晕
  const g = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, ry * 2.6);
  g.addColorStop(0, rgba(rim, 0.16)); g.addColorStop(1, rgba(rim, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c.x, c.y, ry * 2.6, 0, TAU); ctx.fill();
  // 球体
  ctx.beginPath(); ctx.ellipse(c.x, c.y, rx, ry, 0, 0, TAU);
  ctx.fillStyle = mix(PLAYER_BODY, env().accent, 0.06); ctx.fill();
  // 滚纹（向上翻：th = theta0 - roll）
  const roll = (G.dist * 0.22) % TAU;
  const markCol = mix(rim, "#ffffff", 0.35);
  for (let i = 0; i < 6; i++) {
    const th0 = (TAU * i) / 6 + i * 0.7;
    const phi = -0.55 + 0.22 * (i % 3);
    const th = th0 - roll;
    const depth = Math.sin(th) * Math.cos(phi);
    if (depth <= 0.08) continue;
    const sx = Math.sin(th) * Math.sin(phi) * rx;
    const sy = -Math.cos(th) * ry;
    ctx.beginPath();
    ctx.arc(c.x + sx, c.y + sy, Math.max(1, rx * (0.085 + 0.06 * depth)), 0, TAU);
    ctx.fillStyle = rgba(markCol, 0.16 + 0.30 * depth); ctx.fill();
  }
  // 内圈 + 外圈
  ctx.beginPath(); ctx.ellipse(c.x, c.y, rx * 0.95, ry * 0.95, 0, 0, TAU);
  ctx.strokeStyle = rgba(PLAYER_INNER, 0.75); ctx.lineWidth = 1.2; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(c.x, c.y, rx * 1.32, ry * 1.32, 0, 0, TAU);
  ctx.strokeStyle = rgba(rim, 0.95); ctx.lineWidth = 2.5; ctx.stroke();
  // 高光（固定不动）
  ctx.beginPath(); ctx.arc(c.x - rx * 0.3, c.y - ry * 0.35, Math.min(rx, ry) * 0.26, 0, TAU);
  ctx.fillStyle = "rgba(255,255,255,0.9)"; ctx.fill();
}

function drawTrail() {
  if (!G.collected.length || G.playerHidden) return;
  const k = scaleAt(0);
  let prev = project(0, G.laneXv, 0.59);
  for (let i = 0; i < Math.min(3, G.collected.length); i++) {
    const p = project(0, G.laneXv + (G.chainSway[i] ?? 0), TRAIL_H[i]);
    const r = 0.26 * k;
    const col = MODULE_COLOR[G.collected[i]] || COL_CYAN;
    ctx.beginPath(); ctx.moveTo(prev.x, prev.y); ctx.lineTo(p.x, p.y);
    ctx.strokeStyle = rgba(PLAYER_RIM, 0.35); ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 1.6, 0, TAU);
    ctx.fillStyle = rgba(col, 0.16); ctx.fill();
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU);
    ctx.fillStyle = col; ctx.fill();
    ctx.fillStyle = "rgba(10,26,32,0.9)";
    ctx.font = FONT(Math.max(8, r * 0.95), true);
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(MODULE_LABEL[G.collected[i]] || "?", p.x, p.y + 1);
    ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    prev = p;
  }
}

function drawFx() {
  // 地面残骸
  for (const r of G.residue) {
    const k = r.t / r.life;
    ctx.beginPath(); ctx.ellipse(r.p.x, r.p.y, r.size * (1 - k * 0.5), r.size * 0.4 * (1 - k * 0.5), 0, 0, TAU);
    ctx.fillStyle = `rgba(120,160,170,${0.30 * (1 - k)})`; ctx.fill();
  }
  // 撞击波
  for (const w of G.waves) {
    const k = clamp(w.t / w.life, 0, 1);
    const rad = lerp(w.r0, w.r1, 1 - Math.pow(1 - k, 2.6));
    const fade = Math.pow(1 - k, 1.4);
    const col = w.color || "#ffffff";
    ctx.beginPath(); ctx.arc(w.p.x, w.p.y, rad * 0.30, 0, TAU);
    ctx.fillStyle = rgba(col, 0.18 * fade * w.power); ctx.fill();
    const specs = [[0.52, 0.95], [0.76, 0.55], [1.0, 0.28]];
    ctx.lineWidth = 2 + 1.6 * clamp(w.power, 0.3, 2.0);
    for (const [f, bright] of specs) {
      ctx.beginPath(); ctx.arc(w.p.x, w.p.y, rad * f, 0, TAU);
      ctx.strokeStyle = rgba(col, fade * w.power * bright); ctx.stroke();
    }
  }
  // 碎块
  for (const s of G.shards) {
    const k = s.t / s.life, fade = 1 - k;
    ctx.save();
    ctx.translate(s.p.x, s.p.y); ctx.rotate(s.rot);
    const sz = s.size * (1 - 0.4 * k);
    ctx.beginPath();
    ctx.moveTo(-sz, sz * 0.6); ctx.lineTo(0, -sz); ctx.lineTo(sz * 0.8, sz * 0.5);
    ctx.closePath();
    ctx.fillStyle = rgba(s.color, 0.85 * fade); ctx.fill();
    ctx.restore();
  }
  // 火星 / 碎屑
  for (const d of G.dust) {
    const k = clamp(d.t / d.life, 0, 1);
    const fade = d.shrink ? 1 - k : Math.pow(1 - k, 2);
    const sz = d.shrink ? d.size * (1 - k) : d.size * (1 - 0.5 * k);
    if (sz <= 0.2) continue;
    ctx.beginPath(); ctx.arc(d.p.x, d.p.y, sz, 0, TAU);
    ctx.fillStyle = rgba(d.color, fade * 0.9 * (d.a0 ?? 1)); ctx.fill();
  }
  for (const s of G.sparks) {
    const k = clamp(s.t / s.life, 0, 1), fade = Math.pow(1 - k, 1.6);
    ctx.beginPath(); ctx.arc(s.p.x, s.p.y, Math.max(0.6, s.size * (1 - 0.7 * k)), 0, TAU);
    ctx.fillStyle = rgba(s.color, fade * 0.95); ctx.fill();
  }
}

// ───────────────────────── HUD / 通用按钮 ─────────────────────────
function pressFx(id) { G.press.id = id; G.press.t = 0.16; }
function btnScale(id) {
  return G.press.id === id && G.press.t > 0 ? 1 - 0.10 * clamp(G.press.t / 0.16, 0, 1) : 1;
}
function withPress(id, cx, cy, fn, hoverScale = 1) {
  const s = btnScale(id) * hoverScale;
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s); ctx.translate(-cx, -cy);
  fn(); ctx.restore();
}
function drawLightPanel(r, radius = 28) {
  ctx.save();
  roundRect(r.x, r.y, r.w, r.h, radius);
  ctx.shadowColor = "rgba(0,0,0,0.30)"; ctx.shadowBlur = 22; ctx.shadowOffsetY = 10;
  ctx.fillStyle = PANEL.bg; ctx.fill();
  ctx.shadowColor = "transparent"; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.strokeStyle = PANEL.line; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
}
function buttonText(label, x, y, fontSize) {
  ctx.font = FONT(fontSize, true); ctx.textAlign = "center";
  ctx.lineJoin = "round"; ctx.miterLimit = 2;
  ctx.strokeStyle = PANEL.outline; ctx.lineWidth = fontSize >= 28 ? 6 : 4;
  ctx.strokeText(label, x, y);
  ctx.fillStyle = "#ffffff"; ctx.fillText(label, x, y);
}
function drawPill(id, r, label, primary = false, fontSize = 22, withShadow = true) {
  withPress(id, r.x + r.w / 2, r.y + r.h / 2, () => {
    ctx.save();
    roundRect(r.x, r.y, r.w, r.h, r.h / 2);
    if (withShadow) { ctx.shadowColor = "rgba(0,0,0,0.42)"; ctx.shadowBlur = 16; ctx.shadowOffsetY = 7; }
    ctx.fillStyle = primary ? "rgba(163,242,255,0.98)" : PANEL.light; ctx.fill();
    ctx.shadowColor = "transparent"; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    ctx.strokeStyle = PANEL.outline; ctx.lineWidth = 2.2; ctx.stroke();
    buttonText(label, r.x + r.w / 2, r.y + r.h / 2 + fontSize * 0.35, fontSize);
    ctx.restore(); ctx.textAlign = "left";
  });
}
function drawCircleButton(id, cx, cy, r, label, fontSize = 25, filled = false, withShadow = true) {
  withPress(id, cx, cy, () => {
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU);
    if (withShadow) { ctx.shadowColor = "rgba(0,0,0,0.48)"; ctx.shadowBlur = 14; ctx.shadowOffsetY = 6; }
    ctx.fillStyle = filled ? "rgba(163,242,255,0.98)" : "rgba(5,22,30,0.72)"; ctx.fill();
    ctx.shadowColor = "transparent"; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    ctx.strokeStyle = filled ? PANEL.outline : "rgba(255,255,255,0.88)"; ctx.lineWidth = 2.2; ctx.stroke();
    if (filled) buttonText(label, cx, cy + fontSize * 0.34, fontSize);
    else {
      ctx.fillStyle = "rgba(240,252,255,0.96)"; ctx.font = FONT(fontSize, true);
      ctx.textAlign = "center"; ctx.fillText(label, cx, cy + fontSize * 0.34);
    }
    ctx.restore(); ctx.textAlign = "left";
  });
}

function drawHud() {
  ctx.textBaseline = "alphabetic";
  // 与 Godot 同字号：画布正文 ≥19px，竖屏缩放后仍清晰可读（D-88）。
  ctx.fillStyle = "rgba(240,252,255,0.95)"; ctx.font = FONT(32, true);
  ctx.fillText("碳途纪元", 24, 44);
  ctx.font = FONT(18); ctx.fillStyle = "rgba(178,214,224,0.72)";
  ctx.fillText(`球面灰盒 · R ${R_CYL}`, 24, 80);
  ctx.font = FONT(76, true); ctx.fillStyle = "rgba(245,255,255,0.96)";
  ctx.fillText(String(G.totalScore), 24, 152);
  ctx.font = FONT(19); ctx.fillStyle = "rgba(178,214,224,0.78)";
  ctx.fillText(`连续总分 · 本关 ${G.levelScore}`, 26, 184);
  ctx.font = FONT(17, true);
  ctx.fillStyle = G.rankDelta > 0 ? "#a4f3fc" : "rgba(178,214,224,0.72)";
  const rankArrow = G.rankDelta > 0 ? ` ↑${G.rankDelta}` : G.rankDelta < 0 ? ` ↓${-G.rankDelta}` : "";
  ctx.fillText(`本局排名 #${G.rank}${rankArrow} · 本地基准`, 26, 272);
  ctx.font = FONT(19);
  ctx.fillStyle = G.cleared ? rgba(COL_CYAN, 0.95) : "rgba(178,214,224,0.68)";
  ctx.fillText(G.cleared ? `✓ 已通关 · 交付 ${G.deliveries}` : `目标 ${levelGoal()} 次交付 · ${Math.min(G.deliveries, levelGoal())}/${levelGoal()}`, 26, 214);
  ctx.font = FONT(18); ctx.fillStyle = "rgba(178,214,224,0.68)";
  ctx.fillText(`用时 ${G.levelTime.toFixed(1)} / ${levelParTime()} 秒`, 26, 242);

  const specs = G.level.modules;
  ctx.textAlign = "center"; ctx.font = FONT(22); ctx.fillStyle = "rgba(199,230,240,0.86)";
  ctx.fillText(`目标 ${G.level.formula}`, W / 2, 128);
  const four = specs.length === 4, slotR = four ? 23 : 28, gap = four ? 8 : 10;
  for (let i = 0; i < specs.length; i++) {
    const colIndex = four ? i % 2 : i, row = four ? Math.floor(i / 2) : 0;
    const rowCount = four ? 2 : specs.length;
    const totalW = rowCount * slotR * 2 + (rowCount - 1) * gap;
    const cx = W / 2 - totalW / 2 + slotR + colIndex * (slotR * 2 + gap);
    const cy = four ? 158 + row * 54 : 170;
    const mod = specs[i], col = MODULE_COLOR[mod] || COL_CYAN;
    const filledCount = G.collected.filter((m) => m === mod).length;
    const before = specs.slice(0, i).filter((m) => m === mod).length;
    const filled = filledCount > before;
    ctx.beginPath(); ctx.arc(cx, cy, slotR, 0, TAU);
    if (filled) { ctx.fillStyle = rgba(col, 0.94); ctx.fill(); }
    else { ctx.fillStyle = "rgba(5,22,30,0.40)"; ctx.fill(); ctx.strokeStyle = "rgba(190,224,233,0.58)"; ctx.lineWidth = 1.8; ctx.stroke(); }
    ctx.fillStyle = filled ? "#061a20" : "rgba(234,252,255,0.68)";
    ctx.font = FONT(four ? 21 : 24, true); ctx.fillText(MODULE_LABEL[mod] || "?", cx, cy + 8);
  }
  ctx.font = FONT(21); ctx.fillStyle = "rgba(199,230,240,0.80)";
  ctx.fillText(targetComplete() ? "结构正确 · 寻找分子门" : `还需 ${remainingAtoms()} 个原子`, W / 2, four ? 278 : 238);

  ctx.textAlign = "left"; ctx.font = FONT(19); ctx.fillStyle = "rgba(184,219,230,0.68)";
  ctx.fillText(`弧长 ${Math.floor(G.dist)} u`, 26, H - 62);
  ctx.fillText(`撞墙 ${G.hits} 次`, 26, H - 30);
  const labels = ["‹", "↓", "›"], ids = ["hud:left", "hud:bond", "hud:right"];
  for (let i = 0; i < 3; i++) drawCircleButton(ids[i], W / 2 + (i - 1) * 94, H - 74, 38, labels[i], 34);
  drawCircleButton("hud:mute", W - 146, 48, 32, MUTED ? "✕" : "♪", 23);
  drawCircleButton("hud:pause", W - 74, 48, 32, "Ⅱ", 23);
  ctx.textAlign = "left";
}

function drawBigText() {
  if (G.bigTextA <= 0.01 || ["menu", "records", "achievements"].includes(G.mode)) return;
  ctx.save();
  ctx.textAlign = "center";
  ctx.font = FONT(44, true);
  const a = G.bigTextA;
  ctx.shadowColor = rgba(G.bigTextColor, 0.45 * a);
  ctx.shadowBlur = 18;
  ctx.fillStyle = rgba(mix(G.bigTextColor, "#ffffff", 0.55), a);
  ctx.fillText(G.bigText, W / 2, G.achievementToast ? 432 : 352);
  ctx.restore();
  ctx.textAlign = "left";
}

// ───────────────────────── 菜单 / 介绍 / 倒计时 / 结算 ─────────────────────────
const MARGIN = 32, NODE_TOP = 246, NODE_STEP = 84, NODE_R = 27, LABEL_W = 250;
const NODE_XS = [262, 322, 384, 430, 458, 466, 442, 398, 348, 314, 334, 392, 340];
const MAP_TOP = 186, MAP_BOTTOM = 1298;
const MENU_INK = "#17343e", MENU_MUTED = "#58727a", MENU_CYAN = "#167f92", MENU_LOCKED = "#71878d";
const STAGES = [
  { from: 0, to: 2, label: "原始汤 · 第 1–2 关", tint: "#e4f1ef" },
  { from: 2, to: 4, label: "热泉口 · 第 3–4 关", tint: "#f5ecdf" },
  { from: 4, to: 6, label: "酶网络 · 第 5–6 关", tint: "#f4efdc" },
  { from: 6, to: 8, label: "深海热泉 · 第 7–8 关", tint: "#eae7f3" },
  { from: 8, to: 10, label: "RNA 世界 · 第 9–10 关", tint: "#e8edf5" },
  { from: 10, to: 13, label: "DNA 双螺旋 · 第 11–13 关", tint: "#e3edf4" },
];
const nodePos = (i) => ({ x: NODE_XS[i] || W / 2, y: NODE_TOP + i * NODE_STEP });
const startRect = () => ({ x: 140, y: 1308, w: 440, h: 72 });
function labelRect(i) {
  const p = nodePos(i);
  return { x: p.x < 380 ? p.x + NODE_R + 10 : p.x - NODE_R - 10 - LABEL_W, y: p.y - 30, w: LABEL_W, h: 74 };
}
function nodeHit(p) {
  for (let i = LEVELS.length - 1; i >= 0; i--) {
    const n = nodePos(i);
    if (Math.hypot(p.x - n.x, p.y - n.y) <= NODE_R + 18 || inRect(p, labelRect(i))) return i;
  }
  return -1;
}
const isCleared = (i) => (save.best[LEVELS[i].id] || 0) > 0 || save.unlocked > i + 1;
const isUnlocked = (i) => i + 1 <= save.unlocked;
const nodeAccent = (i) => (ENV[LEVELS[i].environment] || ENV.primordial_ocean).accent;
function bandY(i) { return NODE_TOP + i * NODE_STEP - NODE_STEP * 0.5; }
function menuPath() {
  const pts = [];
  for (let i = 0; i < LEVELS.length - 1; i++) {
    const p0 = nodePos(Math.max(0, i - 1)), p1 = nodePos(i), p2 = nodePos(i + 1), p3 = nodePos(Math.min(LEVELS.length - 1, i + 2));
    for (let j = 0; j < 10; j++) {
      const t = j / 10, t2 = t * t, t3 = t2 * t;
      pts.push({
        x: 0.5 * ((2 * p1.x) + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
        y: 0.5 * ((2 * p1.y) + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
      });
    }
  }
  pts.push(nodePos(LEVELS.length - 1));
  return pts;
}
function strokePath(pts, color, width, dash = []) {
  ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.setLineDash(dash); ctx.stroke(); ctx.setLineDash([]);
}
function drawLock(cx, cy) {
  ctx.fillStyle = "#536c73"; ctx.fillRect(cx - 4.4, cy - 1, 8.8, 6.6);
  ctx.beginPath(); ctx.arc(cx, cy - 1, 3.3, Math.PI, TAU); ctx.strokeStyle = "#536c73"; ctx.lineWidth = 1.5; ctx.stroke();
}
function drawMenuNode(i) {
  const p = nodePos(i), locked = !isUnlocked(i), cleared = isCleared(i), sel = i === G.menuSel, accent = nodeAccent(i);
  const hoverScale = lerp(1, 1.18, G.menuHoverMix[i] || 0);
  withPress(`node:${i}`, p.x, p.y, () => {
    if (sel || (isUnlocked(i) && !cleared && i === Math.min(save.unlocked - 1, LEVELS.length - 1))) {
      const glow = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, 62);
      glow.addColorStop(0, rgba(accent, 0.15)); glow.addColorStop(1, rgba(accent, 0));
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(p.x, p.y, 62, 0, TAU); ctx.fill();
    }
    ctx.beginPath(); ctx.arc(p.x, p.y, NODE_R + (sel ? 14 : 10), 0, TAU);
    ctx.strokeStyle = sel ? rgba(MENU_CYAN, 0.95) : "rgba(64,115,125,0.50)";
    ctx.lineWidth = sel ? 2.4 : 1.2; ctx.setLineDash([3, 5]); ctx.stroke(); ctx.setLineDash([]);
    ctx.beginPath(); ctx.arc(p.x, p.y, NODE_R, 0, TAU);
    ctx.fillStyle = locked ? "#e0e8e9" : cleared ? mix(accent, "#ffffff", 0.10) : "#ffffff"; ctx.fill();
    ctx.strokeStyle = locked ? "#8ba1a7" : cleared ? "rgba(23,52,62,0.58)" : mix(accent, MENU_INK, 0.30);
    ctx.lineWidth = sel ? 2.2 : 1.5; ctx.stroke();
    ctx.fillStyle = locked ? MENU_LOCKED : MENU_INK;
    ctx.font = FONT(18, true); ctx.textAlign = "center"; ctx.fillText(String(LEVELS[i].id), p.x, p.y + 7);
    if (locked) {
      const bx = p.x + NODE_R * 0.72, by = p.y - NODE_R * 0.72;
      ctx.beginPath(); ctx.arc(bx, by, 10, 0, TAU); ctx.fillStyle = "#f7fafa"; ctx.fill();
      ctx.strokeStyle = MENU_LOCKED; ctx.lineWidth = 1.2; ctx.stroke(); drawLock(bx, by + 0.5);
    } else if (cleared) {
      const bx = p.x + NODE_R * 0.70, by = p.y + NODE_R * 0.70;
      ctx.beginPath(); ctx.arc(bx, by, 10, 0, TAU); ctx.fillStyle = MENU_INK; ctx.fill();
      ctx.beginPath(); ctx.moveTo(bx - 4.6, by + 0.2); ctx.lineTo(bx - 1.1, by + 3.5); ctx.lineTo(bx + 5, by - 3.8);
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.4; ctx.stroke();
    }
    ctx.textAlign = "left";
  }, hoverScale);
}
function drawMenuLabel(i) {
  const p = nodePos(i), right = p.x < 380, locked = !isUnlocked(i), cleared = isCleared(i), sel = i === G.menuSel;
  const r = labelRect(i), align = right ? "left" : "right", tx = right ? r.x + 10 : r.x + r.w - 10;
  ctx.textAlign = align;
  if (locked) {
    ctx.font = FONT(14); ctx.fillStyle = MENU_LOCKED;
    ctx.fillText(`通关第 ${Math.max(1, LEVELS[i].id - 1)} 关后解锁`, tx, p.y + 5);
    ctx.textAlign = "left"; return;
  }
  ctx.font = FONT(24, true); ctx.fillStyle = sel ? MENU_CYAN : MENU_INK;
  ctx.fillText(LEVELS[i].formula, tx, p.y - 1);
  const best = save.best[LEVELS[i].id] || 0, fastest = fastestTime(LEVELS[i].id);
  ctx.font = FONT(14); ctx.fillStyle = MENU_MUTED;
  const status = cleared
    ? (fastest ? `${best} 分 · 最快 ${fastest.toFixed(1)}s` : (best ? `最佳 ${best} 分 · 已通关` : "已通关"))
    : `交付 ×${LEVELS[i].goal} · 目标 ${LEVELS[i].parTime}s`;
  ctx.fillText(status, tx, p.y + 23);
  if (sel) { ctx.font = FONT(13); ctx.fillStyle = MENU_MUTED; ctx.fillText(LEVELS[i].name, tx, p.y + 43); }
  ctx.textAlign = "left";
}
function drawMenuLegendIcon(x, y, state) {
  ctx.beginPath(); ctx.arc(x + 7, y, 7, 0, TAU);
  ctx.fillStyle = state === 2 ? "#62c4d2" : state === 1 ? "#ffffff" : "#e0e8e9"; ctx.fill();
  ctx.strokeStyle = state === 2 ? MENU_INK : state === 1 ? MENU_CYAN : MENU_LOCKED;
  ctx.lineWidth = state === 1 ? 1.8 : 1.1; ctx.stroke();
  return x + 14;
}
function drawMenu() {
  ctx.fillStyle = "#f4f8f7"; ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 80; i++) {
    const x = hash01(i * 7.1) * W, y = MAP_TOP + hash01(i * 13.7 + 4) * (MAP_BOTTOM - MAP_TOP);
    ctx.fillStyle = `rgba(51,122,133,${0.02 + hash01(i * 3.3) * 0.05})`; ctx.fillRect(x, y, 1.2, 1.2);
  }
  for (let k = 0; k < STAGES.length; k++) {
    const st = STAGES[k], y0 = k === 0 ? MAP_TOP : bandY(st.from), y1 = k === STAGES.length - 1 ? MAP_BOTTOM : bandY(st.to);
    ctx.fillStyle = st.tint; ctx.fillRect(0, y0, W, y1 - y0);
    ctx.fillStyle = "rgba(255,255,255,0.16)"; ctx.fillRect(0, y0, W, (y1 - y0) * 0.55);
    if (k > 0) { ctx.fillStyle = "rgba(51,89,97,0.15)"; ctx.fillRect(0, y0, W, 1); ctx.fillStyle = "rgba(51,110,120,0.48)"; ctx.fillRect(24, y0, 40, 2); }
    ctx.save(); ctx.translate(34, (y0 + y1) / 2); ctx.rotate(-Math.PI / 2);
    ctx.font = FONT(13); ctx.fillStyle = "rgba(64,99,107,0.82)"; ctx.textAlign = "center"; ctx.fillText(st.label, 0, 0); ctx.restore();
  }
  ctx.fillStyle = "#f8fbfa"; ctx.fillRect(0, 0, W, MAP_TOP);
  ctx.textAlign = "left"; ctx.font = FONT(40, true); ctx.fillStyle = MENU_INK; ctx.fillText("分子进化地图", MARGIN, 66);
  ctx.font = FONT(17); ctx.fillStyle = MENU_MUTED; ctx.fillText("从水一路走到 DNA · 13 个关卡 · 通关解锁下一关", MARGIN, 104);
  const clearedCount = LEVELS.filter((_, i) => isCleared(i)).length;
  ctx.textAlign = "right"; ctx.font = FONT(17); ctx.fillStyle = MENU_CYAN; ctx.fillText(`已通关 ${clearedCount} / ${LEVELS.length}`, W - MARGIN, 64);
  ctx.fillStyle = "#d4e2e3"; ctx.fillRect(W - MARGIN - 220, 78, 220, 6);
  ctx.fillStyle = MENU_CYAN; ctx.fillRect(W - MARGIN - 220, 78, 220 * clearedCount / LEVELS.length, 6);
  ctx.font = FONT(15); ctx.fillStyle = MENU_MUTED;
  ctx.fillText(save.unlocked > LEVELS.length ? "全部完成" : `已解锁 ${Math.min(save.unlocked, LEVELS.length)} / ${LEVELS.length}`, W - MARGIN, 108);
  drawPill("menu:records", { x: 448, y: 122, w: 112, h: 48 }, "排行", false, 18, false);
  drawPill("menu:achievements", { x: 572, y: 122, w: 116, h: 48 }, "成就", false, 18, false);
  let lx = MARGIN;
  for (const [state, label] of [[2, "已通关"], [1, "可挑战"], [0, "未解锁"]]) {
    lx = drawMenuLegendIcon(lx, 138, state) + 7;
    ctx.textAlign = "left"; ctx.font = FONT(14); ctx.fillStyle = MENU_MUTED; ctx.fillText(label, lx, 144);
    lx += 96;
  }
  const pts = menuPath();
  strokePath(pts, "rgba(89,130,135,0.34)", 34); strokePath(pts, "#d1dfde", 26);
  const frontier = clamp(save.unlocked - 1, 0, LEVELS.length - 1);
  strokePath(pts.slice(0, frontier * 10 + 1), rgba(MENU_CYAN, 0.16), 20);
  strokePath(pts, "rgba(51,102,112,0.55)", 2, [7, 9]);
  for (let i = 0; i < LEVELS.length; i++) { drawMenuNode(i); drawMenuLabel(i); }
  const lv = LEVELS[G.menuSel], can = isUnlocked(G.menuSel);
  drawPill("menu:start", startRect(), can ? `出发 · 第 ${lv.id} 关 · ${lv.formula}` : `第 ${lv.id} 关未解锁 · 先通关第 ${lv.id - 1} 关`, can, can ? 24 : 21);
  ctx.textAlign = "center"; ctx.font = FONT(15); ctx.fillStyle = MENU_MUTED;
  ctx.fillText("↑↓ / ←→ / WASD 沿线选择 · Enter 出发 · 点关卡直接进", W / 2, 1405);
  ctx.font = FONT(14); ctx.fillStyle = rgba(MENU_MUTED, 0.82);
  ctx.fillText(MUTED ? "♪ 已静音 · 按 M 开启声音" : "♪ 声音开启 · 按 M 静音", W / 2, 1429);
  ctx.textAlign = "left";
}

// ───────────────────────── 本地排行榜 / 成就 ─────────────────────────
const RECORD_CLOSE = { x: 648, y: 68, r: 28 };
const RECORD_TAB_TOTAL = { x: 56, y: 142, w: 296, h: 60 };
const RECORD_TAB_LEVEL = { x: 368, y: 142, w: 296, h: 60 };
const RECORD_PREV = { x: 64, y: 236, r: 26 }, RECORD_NEXT = { x: 656, y: 236, r: 26 };

function drawRecordShell(title, subtitle) {
  ctx.fillStyle = "#f4f8f7"; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#e4f1ef"; ctx.fillRect(0, 0, W, 126);
  ctx.textAlign = "left"; ctx.font = FONT(38, true); ctx.fillStyle = PANEL.ink;
  ctx.fillText(title, 48, 74);
  ctx.font = FONT(16); ctx.fillStyle = PANEL.muted; ctx.fillText(subtitle, 48, 108);
  drawCircleButton("records:close", RECORD_CLOSE.x, RECORD_CLOSE.y, RECORD_CLOSE.r, "✕", 20, true, false);
}
function drawRankRow(r, y, row) {
  const bg = row.player ? "#cceef2" : "#ffffff";
  roundRect(r.x, y, r.w, 62, 16); ctx.fillStyle = bg; ctx.fill();
  ctx.strokeStyle = row.player ? PANEL.accent : PANEL.line; ctx.lineWidth = row.player ? 2 : 1.2; ctx.stroke();
  ctx.textAlign = "center"; ctx.font = FONT(22, true); ctx.fillStyle = row.rank <= 3 ? PANEL.accent : PANEL.muted;
  ctx.fillText(`#${row.rank}`, r.x + 48, y + 40);
  ctx.textAlign = "left"; ctx.font = FONT(20, !!row.player); ctx.fillStyle = PANEL.ink;
  ctx.fillText(row.name, r.x + 100, y + 39);
  ctx.textAlign = "right"; ctx.font = FONT(25, true); ctx.fillText(String(row.score), r.x + r.w - 28, y + 41);
  ctx.textAlign = "left";
}
function drawRecords() {
  drawRecordShell("本地排行榜", "机器人仅作离线基准 · 不上传成绩");
  drawPill("records:total", RECORD_TAB_TOTAL, "连续总分", G.recordsTab === "total", 21, false);
  drawPill("records:level", RECORD_TAB_LEVEL, "单关最佳", G.recordsTab === "level", 21, false);
  if (G.recordsTab === "total") {
    const rows = totalRankRows();
    ctx.font = FONT(17); ctx.fillStyle = PANEL.muted;
    ctx.fillText(`连续最佳 ${save.totalBest} 分 · 历史最高排名 ${save.bestRunRank ? `#${save.bestRunRank}` : "—"}`, 56, 246);
    rows.forEach((row, i) => drawRankRow({ x: 56, w: 608 }, 278 + i * 72, row));
    ctx.textAlign = "center"; ctx.font = FONT(16); ctx.fillStyle = PANEL.muted;
    ctx.fillText("积分来自交付与首次达标的时间奖励 · 同分同名次", W / 2, 1328);
  } else {
    drawCircleButton("records:prev", RECORD_PREV.x, RECORD_PREV.y, RECORD_PREV.r, "‹", 28, false, true);
    drawCircleButton("records:next", RECORD_NEXT.x, RECORD_NEXT.y, RECORD_NEXT.r, "›", 28, false, true);
    const lv = LEVELS[G.recordsLevel];
    ctx.textAlign = "center"; ctx.font = FONT(28, true); ctx.fillStyle = PANEL.ink;
    ctx.fillText(`第 ${lv.id} 关 · ${lv.formula}`, W / 2, 232);
    ctx.font = FONT(17); ctx.fillStyle = PANEL.muted;
    ctx.fillText(`目标 ${lv.parTime} 秒 · 每快 1 秒 +${TIME_BONUS_PER_SECOND} 分`, W / 2, 264);
    const rows = levelRankRows(lv);
    rows.forEach((row, i) => drawRankRow({ x: 72, w: 576 }, 334 + i * 88, row));
    const fastest = fastestTime(lv.id);
    ctx.font = FONT(20); ctx.fillStyle = PANEL.ink;
    ctx.fillText(fastest ? `本机最快 ${fastest.toFixed(1)} 秒` : "尚未留下通关纪录", W / 2, 760);
    ctx.font = FONT(17); ctx.fillStyle = PANEL.muted;
    ctx.fillText("左右箭头切换 13 个关卡", W / 2, 808);
  }
  ctx.textAlign = "left";
}
function drawAchievements() {
  const unlocked = Object.keys(save.achievements).filter((id) => ACHIEVEMENTS.some((a) => a.id === id)).length;
  drawRecordShell("成就图鉴", `已解锁 ${unlocked} / ${ACHIEVEMENTS.length} · 成就不额外加分`);
  ACHIEVEMENTS.forEach((a, i) => {
    const y = 152 + i * 146, done = !!save.achievements[a.id];
    roundRect(48, y, 624, 126, 20); ctx.fillStyle = done ? "#e0f3ef" : "#e8eeef"; ctx.fill();
    ctx.strokeStyle = done ? PANEL.accent : PANEL.line; ctx.lineWidth = done ? 2 : 1.2; ctx.stroke();
    ctx.beginPath(); ctx.arc(106, y + 55, 34, 0, TAU);
    ctx.fillStyle = done ? "#a3e4dc" : "#d5dfe1"; ctx.fill();
    ctx.textAlign = "center"; ctx.font = FONT(32, true); ctx.fillStyle = done ? PANEL.accent : PANEL.muted;
    ctx.fillText(done ? a.icon : "?", 106, y + 66);
    ctx.textAlign = "left"; ctx.font = FONT(23, true); ctx.fillStyle = PANEL.ink;
    ctx.fillText(a.name, 158, y + 43);
    ctx.font = FONT(17); ctx.fillStyle = PANEL.muted; ctx.fillText(a.description, 158, y + 75);
    const progress = achievementProgress(a.id);
    ctx.font = FONT(15); ctx.fillStyle = done ? PANEL.accent : PANEL.muted;
    const status = done ? `✓ ${new Date(save.achievements[a.id] * 1000).toLocaleDateString("zh-CN")}` : `进度 ${progress[0]} / ${progress[1]}`;
    ctx.fillText(status, 158, y + 105);
  });
  ctx.textAlign = "left";
}
function drawAchievementToast() {
  const toast = G.achievementToast;
  if (!toast || !["play", "collapse", "pause"].includes(G.mode)) return;
  const a = clamp(toast.t / 0.18, 0, 1) * clamp((3.0 - toast.t) / 0.35, 0, 1);
  // 只画两行文字，不画卡片、图标底或边框；深色文字描边保证赛道上的可读性。
  ctx.save(); ctx.globalAlpha = a; ctx.textAlign = "center"; ctx.lineJoin = "round";
  const title = `✦ 成就解锁 · ${toast.def.name}`;
  ctx.font = FONT(28, true); ctx.lineWidth = 6; ctx.strokeStyle = "rgba(3,13,18,0.88)";
  ctx.strokeText(title, W / 2, 330); ctx.fillStyle = "#c9f7ff"; ctx.fillText(title, W / 2, 330);
  ctx.font = FONT(17); ctx.lineWidth = 4; ctx.strokeStyle = "rgba(3,13,18,0.82)";
  ctx.strokeText(toast.def.description, W / 2, 366); ctx.fillStyle = "#b5d1d7"; ctx.fillText(toast.def.description, W / 2, 366);
  ctx.restore(); ctx.textAlign = "left";
}

function introCloseButton() { return { x: 620, y: 190, r: 24 }; }
function introGoalChip(info, panelW = W - 112) {
  ctx.font = FONT(20);
  const width = Math.min(panelW - 64, Math.max(400, ctx.measureText(info).width + 36));
  return { x: W / 2 - width / 2, y: 990, w: width, h: 56 };
}
function drawIntro() {
  ctx.fillStyle = "rgba(4,10,14,0.80)";
  ctx.fillRect(0, 0, W, H);
  const e = env();
  const panel = { x: 56, y: 144, w: W - 112, h: H - 300 };
  drawLightPanel(panel);

  ctx.textAlign = "left";
  ctx.font = FONT(22);
  ctx.fillStyle = PANEL.accent;
  ctx.fillText(`第 ${G.level.id} 关`, panel.x + 32, panel.y + 50);
  ctx.font = FONT(34, true);
  ctx.fillStyle = PANEL.ink;
  ctx.fillText(G.level.name, panel.x + 32, panel.y + 96);
  const close = introCloseButton();
  drawCircleButton("intro:close", close.x, close.y, close.r, "✕", 17, true, false);

  const structureCard = { x: panel.x + 32, y: panel.y + 138, w: panel.w - 64, h: 350 };
  roundRect(structureCard.x, structureCard.y, structureCard.w, structureCard.h, 22);
  ctx.fillStyle = "#e4f0f2"; ctx.fill();
  ctx.strokeStyle = PANEL.line; ctx.lineWidth = 1.4; ctx.stroke();
  drawStructure({ x: W / 2, y: 448 });

  ctx.textAlign = "center";
  ctx.font = FONT(27);
  ctx.fillStyle = "#354f58";
  wrapText(G.level.intro || "", W / 2, 692, panel.w - 72, 39);
  const info = `目标 ${G.level.formula} · ${G.level.modules.length} 个模块 · 交付 ×${G.level.goal} 过关`;
  const chip = introGoalChip(info, panel.w);
  roundRect(chip.x, chip.y, chip.w, chip.h, 28); ctx.fillStyle = "#dcecef"; ctx.fill();
  ctx.strokeStyle = PANEL.line; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.font = FONT(20); ctx.fillStyle = PANEL.ink;
  ctx.fillText(info, W / 2, 1027);
  const fastest = fastestTime(G.level.id);
  ctx.font = FONT(18); ctx.fillStyle = PANEL.muted;
  ctx.fillText(`目标用时 ${levelParTime()} 秒 · 每快 1 秒 +${TIME_BONUS_PER_SECOND} 分${fastest ? ` · 最快 ${fastest.toFixed(1)} 秒` : ""}`, W / 2, 1084);

  drawPill("intro:start", G.introBtn, "开始", true, 36);
  ctx.font = FONT(15);
  ctx.fillStyle = "rgba(158,204,214,0.55)";
  ctx.fillText("Enter / 空格 也可开始　·　Esc 返回关卡选择", W / 2, H - 42);
  ctx.textAlign = "left";
}

function wrapText(text, cx, y, maxW, lineH) {
  const chars = [...text];
  let line = "", yy = y;
  for (const ch of chars) {
    if (ch === "\n") { ctx.fillText(line, cx, yy); line = ""; yy += lineH; continue; }
    const test = line + ch;
    if (ctx.measureText(test).width > maxW && line.length) {
      ctx.fillText(line, cx, yy); line = ch; yy += lineH;
    } else line = test;
  }
  if (line) ctx.fillText(line, cx, yy);
}

function drawStructure(center) {
  const st = G.level.structure;
  if (st && st.atoms && st.atoms.length) {
    const atoms = st.atoms, bonds = st.bonds || [];
    let minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9;
    for (const a of atoms) { minx = Math.min(minx, a.x); maxx = Math.max(maxx, a.x); miny = Math.min(miny, a.y); maxy = Math.max(maxy, a.y); }
    const spanX = maxx - minx, spanY = maxy - miny;
    let unit = Math.min(400 / Math.max(spanX, 0.9), 250 / Math.max(spanY, 0.9));
    unit = clamp(unit, 40, 132);
    const midx = (minx + maxx) / 2, midy = (miny + maxy) / 2;
    const pos = atoms.map((a) => ({ x: center.x + (a.x - midx) * unit, y: center.y + (a.y - midy) * unit }));
    const rH = clamp(unit * 0.17, 9, 17), rX = clamp(unit * 0.25, 14, 26);
    const e = env();
    for (const b of bonds) {
      const A = pos[b[0]], B = pos[b[1]], order = b[2] || 1;
      const dx = B.x - A.x, dy = B.y - A.y, len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len, ny = dx / len, gap = 3.4;
      if (order <= 1) {
        ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y);
        ctx.strokeStyle = rgba(e.lane, 0.55); ctx.lineWidth = 3; ctx.stroke();
      } else {
        for (let k = 0; k < order; k++) {
          const off = (k - (order - 1) / 2) * gap * 2;
          ctx.beginPath(); ctx.moveTo(A.x + nx * off, A.y + ny * off); ctx.lineTo(B.x + nx * off, B.y + ny * off);
          ctx.strokeStyle = rgba(e.lane, 0.72); ctx.lineWidth = 1.9; ctx.stroke();
        }
      }
    }
    atoms.forEach((a, i) => {
      const r = a.e === "H" ? rH : rX;
      const col = ELEMENT_COLOR[a.e] || "#c0cdd4";
      ctx.beginPath(); ctx.arc(pos[i].x, pos[i].y, r * 1.42, 0, TAU);
      ctx.fillStyle = rgba(col, 0.13); ctx.fill();
      ctx.beginPath(); ctx.arc(pos[i].x, pos[i].y, r, 0, TAU);
      ctx.fillStyle = col; ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.78)"; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = PANEL.ink;
      ctx.font = FONT(Math.round(r * 1.55), true);
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(a.e, pos[i].x, pos[i].y + 1);
      ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    });
  } else {
    // 模块级示意
    const mods = G.level.modules, n = mods.length;
    const pts = [];
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0 : i / (n - 1);
      let p;
      if (n === 1) p = { x: center.x, y: center.y };
      else if (n === 2) p = { x: center.x + lerp(-112, 112, t), y: center.y };
      else if (n === 3 && String(G.level.geometry).startsWith("bent")) p = { x: center.x + lerp(-132, 132, t), y: center.y + (i === 1 ? 0 : 42) };
      else if (n === 3) p = { x: center.x + lerp(-132, 132, t), y: center.y };
      else { const ang = -Math.PI / 2 + TAU * i / n; p = { x: center.x + Math.cos(ang) * 104, y: center.y + Math.sin(ang) * 104 }; }
      pts.push(p);
    }
    for (let i = 1; i < pts.length; i++) {
      ctx.beginPath(); ctx.moveTo(pts[i - 1].x, pts[i - 1].y); ctx.lineTo(pts[i].x, pts[i].y);
      ctx.strokeStyle = rgba(env().lane, 0.6); ctx.lineWidth = 4; ctx.stroke();
    }
    pts.forEach((p, i) => {
      const col = MODULE_COLOR[mods[i]] || COL_CYAN;
      ctx.beginPath(); ctx.arc(p.x, p.y, 38 * 1.55, 0, TAU);
      ctx.fillStyle = rgba(col, 0.14); ctx.fill();
      ctx.beginPath(); ctx.arc(p.x, p.y, 38, 0, TAU);
      ctx.fillStyle = col; ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.fillStyle = PANEL.ink;
      ctx.font = FONT(26, true);
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(MODULE_LABEL[mods[i]] || "?", p.x, p.y + 1);
      ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    });
  }
  // 分子式 + 形状
  ctx.textAlign = "center";
  ctx.font = FONT(20);
  ctx.fillStyle = PANEL.muted;
  ctx.fillText(`${G.level.formula}　·　${geometryText(G.level.geometry)}`, center.x, center.y + 160);
  ctx.textAlign = "left";
}

function geometryText(g) {
  const map = {
    linear: "直线 180°", linear_180: "直线 180°", linear_triple: "直线 · 三键",
    bent_104_5: "弯曲 104.5°", trigonal_planar: "平面三角",
    trigonal_pyramidal: "三角锥 107°", trigonal_pyramidal_107: "三角锥 107°",
    tetrahedral: "四面体 109.5°", tetrahedral_109_5: "四面体 109.5°",
    planar_cc_120: "平面 120°", planar_co_120: "平面 120°", methanol_polar: "极性链",
    amino_acid: "氨基酸骨架", nucleotide: "核苷酸三段", folded_protein: "折叠的催化三联体",
    stem_loop: "茎环结构", ribbon: "丝带折叠", double_helix: "双螺旋",
  };
  return map[g] || String(g || "").replace(/_/g, " ");
}

function drawCountdown() {
  const rem = Math.max(G.countdownT, 0);
  const digit = Math.max(1, Math.ceil(rem));
  const frac = 1 - (rem - Math.floor(rem));
  const scale = 0.55 + 1.55 * frac;
  const alpha = clamp(1 - frac * frac, 0, 1);
  ctx.fillStyle = "rgba(3,8,10,0.30)";
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = "center";
  ctx.fillStyle = `rgba(235,255,255,${alpha})`;
  ctx.font = FONT(Math.round(190 * scale), true);
  ctx.fillText(String(digit), W / 2, H * 0.44 + 190 * scale * 0.34);
  ctx.font = FONT(20);
  ctx.fillStyle = rgba(env().lane, 0.45 * (1 - frac * 0.6));
  ctx.fillText(`准备 · ${G.level.name}`, W / 2, H * 0.72);
  ctx.textAlign = "left";
}

// ─── 首次进入的 4 页操作帮助（D-74）───
const HELP_TOTAL = 4;
const HELP_TITLES = ["目标分子", "左右换道", "下滑成键", "撞门交付"];
const HELP_BODY = [
  "顶部显示本关要凑的分子。收集路上的模块，按结构拼起来 —— 第 1 关是 H₂O：两个 H、一个 O。",
  "用 ← → 或 A / D 在三车道间换道。撞上菱形结构墙会直接湮灭，看到墙要提前让开。",
  "模块进入当前车道、贴近主角时，按 ↓ 或 S 把它吸到链上；位置对了才吸得到。",
  "凑齐结构后撞进前方的分子门，就完成一次交付。达到本关要求的交付次数即过关。",
];
function helpCard() { return { x: 80, y: 300, w: W - 160, h: 840 }; }
function helpButton() {
  const c = helpCard();
  return { x: c.x + 56, y: c.y + c.h - 132, w: c.w - 112, h: 84 };
}
function beginHelp() { G.helpPage = 0; G.mode = "help"; }
function helpNext(withSound = true) {
  if (G.helpPage + 1 < HELP_TOTAL) { if (withSound) play("ui"); G.helpPage++; return; }
  closeHelp(withSound);
}
function closeHelp(withSound = true) {
  save.helpShown = true;
  writeSave();
  if (withSound) play("ui");
  G.mode = "countdown";
  G.countdownT = 3.0;
  G.helpPage = 0;
}

function drawHelp() {
  ctx.fillStyle = "rgba(3,8,10,0.88)";
  ctx.fillRect(0, 0, W, H);
  const e = env();
  const c = helpCard();
  drawLightPanel(c);
  // 顶部
  ctx.textAlign = "left";
  ctx.font = FONT(17);
  ctx.fillStyle = PANEL.accent;
  ctx.fillText("首次进入 · 操作帮助", c.x + 40, c.y + 56);
  ctx.textAlign = "right";
  ctx.fillText(`${G.helpPage + 1} / ${HELP_TOTAL}`, c.x + c.w - 40, c.y + 56);
  ctx.textAlign = "left";
  ctx.font = FONT(38, true);
  ctx.fillStyle = PANEL.ink;
  ctx.fillText(HELP_TITLES[G.helpPage], c.x + 40, c.y + 108);
  // 示意图
  const img = { x: c.x + 40, y: c.y + 136, w: c.w - 80, h: 320 };
  drawHelpImage(img, e.lane, e.accent);
  // 文字
  ctx.font = FONT(25);
  ctx.fillStyle = PANEL.muted;
  ctx.textAlign = "left";
  wrapTextLeft(HELP_BODY[G.helpPage], img.x, img.y + img.h + 46, img.w, 38);
  // 按钮
  const b = helpButton();
  const last = G.helpPage === HELP_TOTAL - 1;
  drawPill("help:next", b, last ? "关闭教学" : "下一页", true, 32);
  ctx.textAlign = "center";
  ctx.font = FONT(13);
  ctx.fillStyle = PANEL.muted;
  ctx.fillText("点击按钮 · Enter / 空格 也可以　·　Esc 跳过", b.x + b.w / 2, b.y + b.h + 28);
  ctx.textAlign = "left";
}

// 左对齐的自动换行（wrapText 是居中版）
function wrapTextLeft(text, x, y, maxW, lineH) {
  const chars = [...text];
  let line = "", yy = y;
  for (const ch of chars) {
    const test = line + ch;
    if (ctx.measureText(test).width > maxW && line.length) {
      ctx.fillText(line, x, yy); line = ch; yy += lineH;
    } else line = test;
  }
  if (line) ctx.fillText(line, x, yy);
}

function drawHelpImage(r, lane, accent) {
  roundRect(r.x, r.y, r.w, r.h, 20);
  ctx.fillStyle = "#dcecef"; ctx.fill();
  ctx.strokeStyle = PANEL.line; ctx.lineWidth = 1.2; ctx.stroke();
  const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
  if (G.helpPage === 0) {
    const o = { x: cx, y: cy + 44 }, h1 = { x: cx - 96, y: cy - 40 }, h2 = { x: cx + 96, y: cy - 40 };
    ctx.strokeStyle = rgba(lane, 0.8); ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(h1.x, h1.y); ctx.moveTo(o.x, o.y); ctx.lineTo(h2.x, h2.y); ctx.stroke();
    ctx.beginPath(); ctx.arc(o.x, o.y, 42, 0, TAU); ctx.fillStyle = "#8bec62"; ctx.fill();
    ctx.beginPath(); ctx.arc(h1.x, h1.y, 27, 0, TAU); ctx.fillStyle = "#ff735e"; ctx.fill();
    ctx.beginPath(); ctx.arc(h2.x, h2.y, 27, 0, TAU); ctx.fillStyle = "#ff735e"; ctx.fill();
    ctx.fillStyle = "rgba(8,26,30,0.9)"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = FONT(32, true); ctx.fillText("O", o.x, o.y);
    ctx.font = FONT(24, true); ctx.fillText("H", h1.x, h1.y); ctx.fillText("H", h2.x, h2.y);
    ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
  } else if (G.helpPage === 1) {
    ctx.strokeStyle = rgba(lane, 0.45); ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, r.y + 52); ctx.lineTo(r.x + 56, r.y + r.h - 40);
    ctx.moveTo(cx, r.y + 52); ctx.lineTo(r.x + r.w - 56, r.y + r.h - 40);
    ctx.stroke();
    const ball = { x: cx, y: cy + 96 };
    ctx.beginPath(); ctx.arc(ball.x, ball.y, 32, 0, TAU); ctx.fillStyle = "#2b3138"; ctx.fill();
    ctx.strokeStyle = "rgba(210,236,244,0.9)"; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = PANEL.ink; ctx.lineWidth = 7; ctx.lineCap = "round";
    for (const s of [-1, 1]) {
      for (let k = 0; k < 2; k++) {
        const bx = cx + s * 150 - s * k * 30, by = cy + 96;
        ctx.beginPath();
        ctx.moveTo(bx - s * 18, by - 32); ctx.lineTo(bx + s * 16, by); ctx.lineTo(bx - s * 18, by + 32);
        ctx.stroke();
      }
    }
  } else if (G.helpPage === 2) {
    const ball = { x: cx, y: cy + 92 };
    ctx.beginPath(); ctx.arc(ball.x, ball.y, 40, 0, TAU); ctx.fillStyle = "#2b3138"; ctx.fill();
    ctx.strokeStyle = "rgba(210,236,244,0.9)"; ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy + 6, 28, 0, TAU); ctx.fillStyle = "#ff735e"; ctx.fill();
    ctx.fillStyle = "rgba(8,26,30,0.9)"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = FONT(24, true); ctx.fillText("H", cx, cy + 8);
    ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    ctx.strokeStyle = PANEL.ink; ctx.lineWidth = 7;
    for (let k = 0; k < 2; k++) {
      const oy = k * 34;
      ctx.beginPath();
      ctx.moveTo(cx - 24, cy - 104 + oy); ctx.lineTo(cx, cy - 80 + oy); ctx.lineTo(cx + 24, cy - 104 + oy);
      ctx.stroke();
    }
  } else {
    const gx = cx, gy = cy + 26;
    for (let k = 0; k < 3; k++) {
      ctx.beginPath(); ctx.arc(gx, gy, 92 * (0.62 + 0.19 * k), 0, TAU);
      ctx.strokeStyle = rgba(lane, 0.30 + 0.25 * k); ctx.lineWidth = 1.5 + k; ctx.stroke();
    }
    ctx.fillStyle = rgba(lane, 0.95); ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = FONT(34, true); ctx.fillText("H₂O", gx, gy);
    ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    const ball = { x: cx, y: r.y + r.h - 44 };
    ctx.beginPath(); ctx.arc(ball.x, ball.y, 26, 0, TAU); ctx.fillStyle = "#2b3138"; ctx.fill();
    ctx.strokeStyle = "rgba(210,236,244,0.9)"; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = PANEL.accent;
    ctx.font = FONT(58, true); ctx.textAlign = "center";
    ctx.fillText("✓", cx, cy - 96);
    ctx.textAlign = "left";
  }
}
function pauseLayout() {
  const card = { x: 80, y: 449, w: 560, h: 470 }, b = { x: 112, w: 496, h: 64 };
  return {
    card,
    resume: { x: b.x, y: 603, w: b.w, h: b.h },
    restart: { x: b.x, y: 681, w: b.w, h: b.h },
    levels: { x: b.x, y: 759, w: b.w, h: b.h },
    vibe: { x: b.x, y: 837, w: b.w, h: b.h },
  };
}
function drawPause() {
  ctx.fillStyle = "rgba(3,13,18,0.72)"; ctx.fillRect(0, 0, W, H);
  const l = pauseLayout(), c = l.card;
  drawLightPanel(c);
  ctx.textAlign = "left"; ctx.font = FONT(13); ctx.fillStyle = PANEL.accent; ctx.fillText("RUN SUSPENDED", c.x + 36, c.y + 48);
  ctx.font = FONT(36, true); ctx.fillStyle = PANEL.ink; ctx.fillText("轨道已冻结", c.x + 36, c.y + 102);
  ctx.font = FONT(17); ctx.fillStyle = PANEL.muted; ctx.fillText("球面仍在这里，随时继续。", c.x + 36, c.y + 136);
  drawPill("pause:resume", l.resume, "继续跑酷", true, 23);
  drawPill("pause:restart", l.restart, "重新开始", false, 21);
  drawPill("pause:levels", l.levels, "返回关卡选择", false, 21);
  drawPill("pause:vibe", l.vibe, G.vibration ? "震动：开" : "震动：关", false, 21);
}

function loseLayout() {
  const card = { x: 56, y: 420, w: 608, h: 580 };
  const stats = [];
  for (let i = 0; i < 3; i++) stats.push({ x: 92 + i * 182, y: 620, w: 170, h: 112 });
  return {
    card, stats, close: { x: card.x + card.w - 44, y: card.y + 46, r: 22 },
    again: { x: 92, y: 770, w: 536, h: 68 },
    levels: { x: 92, y: 854, w: 536, h: 58 },
  };
}
function drawLose() {
  ctx.fillStyle = "rgba(3,13,18,0.82)"; ctx.fillRect(0, 0, W, H);
  const l = loseLayout(), c = l.card;
  drawLightPanel(c);
  drawCircleButton("lose:close", l.close.x, l.close.y, l.close.r, "✕", 17, true, false);
  ctx.textAlign = "left"; ctx.font = FONT(13); ctx.fillStyle = PANEL.accent; ctx.fillText("STRUCTURE LOST", 92, 490);
  ctx.font = FONT(36, true); ctx.fillStyle = PANEL.ink; ctx.fillText(G.cleared ? "已通关 · 结构散架" : "结构散架", 92, 540);
  ctx.font = FONT(17); ctx.fillStyle = PANEL.muted;
  const best = save.best[G.level.id] || 0, fastest = fastestTime(G.level.id);
  const record = fastest ? `本关最佳 ${best} 分 · 最快 ${fastest.toFixed(1)} 秒` : `连续最佳 ${save.totalBest} 分`;
  ctx.fillText(record, 92, 578);
  const values = [[String(G.totalScore), "总积分"], [G.runTime.toFixed(1), "存活秒数"], [String(G.hits), "撞墙"]];
  values.forEach(([value, caption], i) => {
    const r = l.stats[i];
    roundRect(r.x, r.y, r.w, r.h, 16); ctx.fillStyle = "#dcecef"; ctx.fill();
    ctx.strokeStyle = PANEL.line; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.textAlign = "center"; ctx.font = FONT(38, true); ctx.fillStyle = PANEL.ink; ctx.fillText(value, r.x + r.w / 2, r.y + 55);
    ctx.font = FONT(14); ctx.fillStyle = PANEL.muted; ctx.fillText(caption, r.x + r.w / 2, r.y + 86);
  });
  drawPill("lose:again", l.again, "再次进入球面", true, 23);
  drawPill("lose:levels", l.levels, "返回关卡选择", false, 20);
  ctx.textAlign = "center"; ctx.font = FONT(14); ctx.fillStyle = PANEL.muted;
  ctx.fillText("最佳成绩仅保存在当前浏览器", W / 2, 956); ctx.textAlign = "left";
}

// ───────────────────────── 输入 ─────────────────────────
function canvasPos(ev) {
  const r = cv.getBoundingClientRect();
  return { x: ((ev.clientX - r.left) / r.width) * W, y: ((ev.clientY - r.top) / r.height) * H };
}
const inRect = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

function startLevel(idx, withSound = true) {
  G.levelIndex = idx;
  G.level = LEVELS[idx];
  resetRun();
  G.mode = "intro";
  G.introHover = false; G.menuHover = -1;
  unlockAudio();
  if (withSound) play("ui");
  syncMusic(); // 重进介绍页立即停掉上一局 BGM，不能等下一帧。
}
function beginCountdown(withSound = true) {
  if (G.mode !== "intro") return;
  unlockAudio();
  if (withSound) play("ui");
  // 第一次进游戏：先过 4 页操作帮助，再走 3、2、1（D-74）
  if (!save.helpShown) { beginHelp(); return; }
  G.mode = "countdown";
  G.countdownT = 3.0;
  play("tick", 3);
}
function backToMenu(withSound = true) {
  if (withSound) play("ui");
  G.mode = "menu";
  G.bigTextA = 0;
  G.trans = null;
  G.achievementToast = null; G.achievementQueue = [];
  writeSave();
  G.menuSel = clamp(G.levelIndex, 0, LEVELS.length - 1);
  syncMusic(); // 地图立即静音并归零，不等下一帧。
}

window.addEventListener("keydown", (ev) => {
  const k = ev.key.toLowerCase();
  unlockAudio();
  if (G.mode === "menu") {
    const prev = G.menuSel;
    if (k === "arrowleft" || k === "a" || k === "arrowup" || k === "w") G.menuSel = Math.max(0, G.menuSel - 1);
    else if (k === "arrowright" || k === "d" || k === "arrowdown" || k === "s") G.menuSel = Math.min(LEVELS.length - 1, G.menuSel + 1);
    else if (k === "enter" || k === " ") { if (isUnlocked(G.menuSel)) startLevel(G.menuSel); ev.preventDefault(); }
    else if (k === "m") setMuted(!MUTED);
    if (prev !== G.menuSel) { play("ui"); ev.preventDefault(); }
    return;
  }
  if (G.mode === "records" || G.mode === "achievements") {
    if (k === "escape" || k === "enter" || k === " ") backToMenu();
    else if (G.mode === "records" && (k === "arrowleft" || k === "a")) {
      if (G.recordsTab === "level") G.recordsLevel = (G.recordsLevel + LEVELS.length - 1) % LEVELS.length;
      else G.recordsTab = "level";
      play("ui");
    } else if (G.mode === "records" && (k === "arrowright" || k === "d")) {
      if (G.recordsTab === "level") G.recordsLevel = (G.recordsLevel + 1) % LEVELS.length;
      else G.recordsTab = "level";
      play("ui");
    }
    ev.preventDefault(); return;
  }
  if (G.mode === "intro") {
    if (k === "enter" || k === " ") beginCountdown();
    else if (k === "escape") backToMenu();
    ev.preventDefault(); return;
  }
  if (G.mode === "help") {
    if (k === "enter" || k === " ") { helpNext(); ev.preventDefault(); }
    else if (k === "escape") closeHelp();
    return;
  }
  if (G.mode === "pause") {
    if (k === "escape" || k === "enter" || k === " ") { G.mode = "play"; play("ui"); ev.preventDefault(); }
    else if (k === "m") setMuted(!MUTED);
    else if (k === "r") startLevel(G.levelIndex);
    return;
  }
  if (G.mode === "lose") {
    if (k === "enter" || k === " ") startLevel(G.levelIndex);
    else if (k === "escape") backToMenu();
    return;
  }
  if (G.mode === "collapse") { if (G.collapseT > SKIP_AFTER) finishLose(); return; }
  if (G.mode !== "play") return;
  if (k === "arrowleft" || k === "a") { moveLane(-1); ev.preventDefault(); }
  else if (k === "arrowright" || k === "d") { moveLane(1); ev.preventDefault(); }
  else if (k === "arrowdown" || k === "s") { requestBond(); ev.preventDefault(); }
  else if (k === "escape" || k === "p") G.mode = "pause";
  else if (k === "m") setMuted(!MUTED);
  else if (k === "r") startLevel(G.levelIndex);
});

function buttonAt(p) {
  if (G.mode === "menu") {
    if (inRect(p, { x: 448, y: 122, w: 112, h: 48 })) return "menu:records";
    if (inRect(p, { x: 572, y: 122, w: 116, h: 48 })) return "menu:achievements";
    if (inRect(p, startRect())) return "menu:start";
    const hit = nodeHit(p); return hit >= 0 ? `node:${hit}` : "";
  }
  if (G.mode === "records" || G.mode === "achievements") {
    if (Math.hypot(p.x - RECORD_CLOSE.x, p.y - RECORD_CLOSE.y) < 38) return "records:close";
    if (G.mode === "achievements") return "";
    if (inRect(p, RECORD_TAB_TOTAL)) return "records:total";
    if (inRect(p, RECORD_TAB_LEVEL)) return "records:level";
    if (G.recordsTab === "level") {
      if (Math.hypot(p.x - RECORD_PREV.x, p.y - RECORD_PREV.y) < 36) return "records:prev";
      if (Math.hypot(p.x - RECORD_NEXT.x, p.y - RECORD_NEXT.y) < 36) return "records:next";
    }
    return "";
  }
  if (G.mode === "intro") {
    const close = introCloseButton();
    if (Math.hypot(p.x - close.x, p.y - close.y) < 34) return "intro:close";
    return inRect(p, G.introBtn) ? "intro:start" : "";
  }
  if (G.mode === "help") return inRect(p, helpButton()) ? "help:next" : "";
  if (G.mode === "pause") {
    const l = pauseLayout();
    for (const key of ["resume", "restart", "levels"]) if (inRect(p, l[key])) return `pause:${key}`;
    return "";
  }
  if (G.mode === "lose") {
    const l = loseLayout();
    if (Math.hypot(p.x - l.close.x, p.y - l.close.y) < 32) return "lose:close";
    if (inRect(p, l.again)) return "lose:again";
    if (inRect(p, l.levels)) return "lose:levels";
    return "";
  }
  if (G.mode === "collapse") return G.collapseT > SKIP_AFTER ? "collapse:skip" : "";
  if (G.mode !== "play") return "";
  if (Math.hypot(p.x - (W - 136), p.y - 45) < 38) return "hud:mute";
  if (Math.hypot(p.x - (W - 66), p.y - 45) < 38) return "hud:pause";
  const ids = ["hud:left", "hud:bond", "hud:right"];
  for (let i = 0; i < 3; i++) if (Math.hypot(p.x - (W / 2 + (i - 1) * 94), p.y - (H - 74)) < 48) return ids[i];
  return "";
}
function activateButton(id) {
  unlockAudio();
  const muteToggle = id === "hud:mute";
  // 所有按钮统一在这里发声：每次有效点击一次，动作函数不再重复播放。
  if (!muteToggle) play("ui");
  if (id === "menu:start") { if (isUnlocked(G.menuSel)) startLevel(G.menuSel, false); return; }
  if (id === "menu:records") { G.mode = "records"; return; }
  if (id === "menu:achievements") { G.mode = "achievements"; return; }
  if (id === "records:close") { backToMenu(false); return; }
  if (id === "records:total" || id === "records:level") { G.recordsTab = id === "records:total" ? "total" : "level"; return; }
  if (id === "records:prev") { G.recordsLevel = (G.recordsLevel + LEVELS.length - 1) % LEVELS.length; return; }
  if (id === "records:next") { G.recordsLevel = (G.recordsLevel + 1) % LEVELS.length; return; }
  if (id.startsWith("node:")) {
    const i = Number(id.slice(5)); G.menuSel = i;
    if (isUnlocked(i)) startLevel(i, false);
    return;
  }
  if (id === "intro:start") { beginCountdown(false); return; }
  if (id === "intro:close") { backToMenu(false); return; }
  if (id === "help:next") { helpNext(false); return; }
  if (id === "pause:resume") { G.mode = "play"; return; }
  if (muteToggle) {
    // 静音时先响再关；取消静音后补一声确认，两种方向都有明确反馈。
    if (MUTED) { setMuted(false); play("ui"); }
    else { play("ui"); setMuted(true); }
    return;
  }
  if (id === "pause:restart" || id === "lose:again") { startLevel(G.levelIndex, false); return; }
  if (id === "pause:levels" || id === "lose:levels" || id === "lose:close") { backToMenu(false); return; }
  if (id === "pause:vibe") {
    G.vibration = !G.vibration;
    play("ui");
    if (G.vibration) haptic(18);
    return;
  }
  if (id === "hud:pause") { G.mode = "pause"; return; }
  if (id === "hud:left") { moveLane(-1); return; }
  if (id === "hud:right") { moveLane(1); return; }
  if (id === "hud:bond") { requestBond(); return; }
  if (id === "collapse:skip") finishLose();
}

let touchStart = null;
cv.addEventListener("pointerdown", (ev) => {
  const p = canvasPos(ev), id = buttonAt(p);
  unlockAudio();
  touchStart = { p, t: performance.now(), id };
  if (id) pressFx(id);
  try { cv.setPointerCapture(ev.pointerId); } catch (e) {}
  ev.preventDefault();
});
cv.addEventListener("pointermove", (ev) => {
  const p = canvasPos(ev);
  if (G.mode === "intro") G.introHover = inRect(p, G.introBtn);
  if (G.mode === "menu" && ev.pointerType !== "touch") {
    const next = nodeHit(p);
    if (next !== G.menuHover) {
      G.menuHover = next;
      if (next >= 0) play("hover");
    }
  } else if (G.mode !== "menu") G.menuHover = -1;
});
cv.addEventListener("pointerleave", () => { G.menuHover = -1; G.introHover = false; });
cv.addEventListener("pointerup", (ev) => {
  if (!touchStart) return;
  const p = canvasPos(ev), start = touchStart;
  const dx = p.x - start.p.x, dy = p.y - start.p.y;
  touchStart = null;
  if (start.id) {
    if (buttonAt(p) === start.id) activateButton(start.id);
    ev.preventDefault(); return;
  }
  if (G.mode !== "play") return;
  if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 30) moveLane(dx > 0 ? 1 : -1);
  else if (dy > 40) requestBond();
});
cv.addEventListener("pointercancel", () => { touchStart = null; G.press.id = ""; G.press.t = 0; });

// ───────────────────────── 启动 ─────────────────────────
window.__gameProbe = () => ({
  mode: G.mode, level: G.level.id, levelIndex: G.levelIndex, menuSel: G.menuSel,
  muted: MUTED, deliveries: G.deliveries, runDeliveries: G.runDeliveries, runClears: G.runClears,
  levelScore: G.levelScore, totalScore: G.totalScore, rank: G.rank, rankDelta: G.rankDelta,
  achievements: Object.keys(save.achievements), bestRunRank: save.bestRunRank,
  timeBonus: G.timeBonus, levelTime: +G.levelTime.toFixed(2), clearTime: +G.clearTime.toFixed(2),
  parTime: levelParTime(), fastest: fastestTime(G.level.id), lane: G.lane, collected: G.collected.length,
  dist: +G.dist.toFixed(3), collapseT: +G.collapseT.toFixed(3), collapseSpeed: +G.collapseSpeed.toFixed(3),
  collectedTypes: [...G.collected], menuHover: G.menuHover,
  menuHoverScale: G.menuHover >= 0 ? +(1 + 0.18 * (G.menuHoverMix[G.menuHover] || 0)).toFixed(3) : 1,
  bigText: { text: G.bigText, alpha: +G.bigTextA.toFixed(3), hold: +G.bigTextHold.toFixed(3) },
  entities: G.entities.length,
  entityKinds: [...new Set(G.entities.map((e) => e.kind))].sort(),
  nearestEntity: G.entities.length ? Math.min(...G.entities.map((e) => +(e.s - G.dist).toFixed(2))) : null,
  fx: { waves: G.waves.length, sparks: G.sparks.length, shards: G.shards.length },
  start: startRect(),
  press: { id: G.press.id, scale: btnScale(G.press.id) },
  transition: G.trans ? { t: +G.trans.t.toFixed(2), from: G.trans.prev.hor, to: G.trans.next.hor } : null,
  bgm: audio() ? { started: bgmStarted, paused: audio().musicPaused, time: +audio().musicTime.toFixed(2) } : null,
});
window.__GAME_READY__ = true;
resize();
G.level = LEVELS[0];

// 内置自检：?selftest=1 —— 不依赖浏览器扩展，用 headless --dump-dom 读结果
if (new URLSearchParams(location.search).get("selftest") === "1") {
  const out = [];
  const ok = (name, cond) => out.push((cond ? "PASS " : "FAIL ") + name);
  startLevel(0);
  G.mode = "play";
  moveLane(1);
  ok("换道 中→右", G.lane === 2);
  G.entities = [{ kind: "atom", type: "atom_H", s: G.dist + 0.5, lane: G.lane, hit: false }];
  requestBond();
  checkInteractions();
  ok("下滑成键吸收 1 个", G.collected.length === 1);
  ok("首次成键成就只解锁一次", !!save.achievements.first_bond && !unlockAchievement("first_bond"));
  G.collected = ["atom_H", "atom_H", "atom_O"];
  ok("满链判定（多重集）", targetComplete());
  G.runTime = 12; G.levelTime = 12;
  G.entities = [{ kind: "gate", s: G.dist + 0.5, lane: G.lane, hit: false }];
  checkInteractions();
  ok("撞门交付 +1", G.deliveries === 1);
  ok("首次交付与首关成就、HUD 实时排名", !!save.achievements.first_delivery && !!save.achievements.clear_water && !unlockAchievement("first_delivery") && G.rank === currentRank(G.totalScore) && G.rank < 11);
  ok("交付积分、首次时间奖励与最快纪录", G.levelScore === 100 + G.timeBonus && G.totalScore === G.levelScore && G.timeBonus === 180 && G.clearTime === 12 && fastestTime(1) === 12);
  const scoreAfterClear = G.levelScore, bonusAfterClear = G.timeBonus;
  deliver({});
  ok("后续交付不重复发时间奖励", G.timeBonus === bonusAfterClear && G.levelScore === scoreAfterClear + DELIVERY_POINTS);
  const continuousScore = G.totalScore;
  beginLevelTransition(true);
  ok("连关清零本关分与计时、保留总分", G.level.id === 2 && G.levelScore === 0 && G.levelTime === 0 && G.totalScore === continuousScore);
  G.mode = "play";
  G.entities = [{ kind: "wall", s: G.dist + 0.5, lane: G.lane, hit: false }];
  checkInteractions();
  ok("撞墙进入 collapse", G.mode === "collapse");
  const collisionDist = G.dist, collisionSpeed = G.collapseSpeed;
  for (let i = 0; i < 30; i++) update(1 / 60);
  const cameraCoasted = G.dist > collisionDist && G.collapseSpeed < collisionSpeed;
  for (let i = 0; i < 70; i++) update(1 / 60);
  ok("撞墙后相机惯性前移并减速停住", cameraCoasted && G.mode === "lose");
  G.dist = 0; const dA = difficulty();
  G.dist = 300; const dB = difficulty();
  ok("难度爬坡 0→1", dA === 0 && dB === 1);
  ok("速度随交付提升", (() => { G.deliveries = 3; return currentSpeed() > SPEED_BASE; })());
  startLevel(2); G.mode = "play";
  const ch3 = { kind: "atom", type: "group_CH3", s: 0, lane: 1, hit: false };
  const h1 = { kind: "atom", type: "atom_H", s: 0, lane: 1, hit: false };
  const h2 = { kind: "atom", type: "atom_H", s: 0, lane: 1, hit: false };
  absorbAtom(ch3); absorbAtom(h1); absorbAtom(h2);
  ok("CH₄ 只收 CH₃ + H 两个模块", G.collected.length === 2 && targetComplete() && !h2.hit);
  bigText("下一关", COL_CYAN, 1.6, 3.2); stepFx(1.0);
  const held = G.bigTextA === 1 && G.bigTextHold > 2.19 && G.bigTextHold < 2.21;
  stepFx(2.2); stepFx(0.2);
  ok("下一关提示先停留再淡出", held && G.bigTextHold === 0 && G.bigTextA < 1);
  let introCloseAll = true;
  for (let i = 0; i < LEVELS.length; i++) {
    startLevel(i, false);
    const c = introCloseButton(), id = buttonAt({ x: c.x, y: c.y });
    window.__uiClicks = 0;
    activateButton(id);
    introCloseAll = introCloseAll && id === "intro:close" && G.mode === "menu" && window.__uiClicks === 1;
  }
  ok("13 关介绍页返回按钮均可命中并返回地图", introCloseAll);
  const introChipsFit = LEVELS.every((lv) => {
    const info = `目标 ${lv.formula} · ${lv.modules.length} 个模块 · 交付 ×${lv.goal} 过关`;
    const chip = introGoalChip(info);
    ctx.font = FONT(20);
    return ctx.measureText(info).width <= chip.w - 24;
  });
  ok("13 关目标胶囊按字宽扩展且容纳完整文案", introChipsFit);
  const clickOnce = (id) => { window.__uiClicks = 0; activateButton(id); return window.__uiClicks === 1; };
  G.mode = "lose"; const closeSoundOnce = clickOnce("lose:close");
  G.mode = "intro"; const introCloseSoundOnce = clickOnce("intro:close");
  G.mode = "menu"; G.menuSel = 0; const startSoundOnce = clickOnce("menu:start");
  G.mode = "collapse"; G.collapseT = 1; const skipSoundOnce = clickOnce("collapse:skip");
  ok("按钮每次有效点击只播一次音效", closeSoundOnce && introCloseSoundOnce && startSoundOnce && skipSoundOnce);
  const rankRules = currentRank(0) === 11 && currentRank(100) === 10 && currentRank(650) === 6 && currentRank(2400) === 1;
  const rankRows = totalRankRows(), sorted = rankRows.every((r, i) => i === 0 || rankRows[i - 1].score >= r.score);
  ok("排行榜跨线、同分同名次与玩家纪录排序", rankRules && sorted && rankRows.some((r) => r.player && r.rank === currentRank(save.totalBest)));
  G.runClears = 3; evaluateAchievements();
  G.mode = "menu"; activateButton("menu:achievements");
  const achievementsOpened = G.mode === "achievements" && !!save.achievements.chain_clear3;
  activateButton("records:close"); activateButton("menu:records");
  const recordsOpened = G.mode === "records";
  activateButton("records:level"); activateButton("records:next");
  const levelTabWorks = G.recordsTab === "level" && G.recordsLevel === 1;
  activateButton("records:close");
  ok("成就连关解锁与排行榜／成就页面返回", achievementsOpened && recordsOpened && levelTabWorks && G.mode === "menu");
  document.title = out.join(" | ");
  document.body.setAttribute("data-result", out.join(" | "));
  const pre = document.createElement("pre");
  pre.id = "selftest-out";
  pre.textContent = out.join("\n");
  document.body.appendChild(pre);
}

// 调试定格：?shot=menu|intro|play|pause|transition|collapse|lose（仅用于截图核对）
const qs = new URLSearchParams(location.search);
const shotName = qs.get("shot");
if (shotName && shotName !== "menu") {
  const shotLevel = Math.max(1, Math.min(LEVELS.length, parseInt(qs.get("level") || "1", 10) || 1));
  startLevel(shotLevel - 1);
  const N = { intro: 0, countdown: 140, play: 40, pause: 40, transition: 40, bond: 46, collapse: 250, lose: 320 }[shotName] ?? 0;
  if (shotName !== "intro") {
    G.mode = "countdown"; G.countdownT = 3.0;
    for (let i = 0; i < 200 && G.mode === "countdown"; i++) update(1 / 60);
  }
  for (let i = 0; i < N; i++) {
    // 简易自动驾驶：保命 + 追模块
    if (G.mode === "play") {
      let danger = null;
      for (const e of G.entities) {
        if (e.kind === "wall" && !e.hit && e.lane === G.lane) {
          const rel = e.s - G.dist;
          if (rel > 0 && rel < 24) { danger = e; break; }
        }
      }
      if (danger) {
        const cand = [G.lane === 0 ? 1 : 0, 1, 2].filter((l) => l !== G.lane);
        for (const l of cand) {
          let free = true;
          for (const e of G.entities) {
            if (e.kind === "wall" && e.lane === l && Math.abs(e.s - (G.dist + 22)) < 26) free = false;
          }
          if (free) { moveLane(Math.sign(l - G.lane)); break; }
        }
      } else if (!targetComplete()) {
        let best = null, bestRel = 999;
        for (const e of G.entities) {
          if (e.kind !== "atom" || e.hit) continue;
          const rel = e.s - G.dist;
          if (rel > 4 && rel < 60 && rel < bestRel) { bestRel = rel; best = e; }
        }
        if (best && best.lane !== G.lane) {
          let safe = true;
          for (const e of G.entities) {
            if (e.kind === "wall" && e.lane === best.lane && Math.abs(e.s - (G.dist + 20)) < 26) safe = false;
          }
          if (safe) moveLane(Math.sign(best.lane - G.lane));
        }
        if (best && best.lane === G.lane && bestRel < 3.0) requestBond();
      }
    }
    update(1 / 60);
  }
  if (shotName === "bond") {
    G.entities = [{ kind: "atom", type: G.level.modules[0], s: G.dist + 1.0, lane: G.lane, hit: false }];
    requestBond();
    for (let i = 0; i < 10; i++) update(1 / 60);
  }
  if (shotName === "squash") {
    G.mode = "play";
    requestBond();
    for (let i = 0; i < 3; i++) update(1 / 60);
  }
  if (shotName === "mark" || shotName === "mark2") {
    G.mode = "play";
    G.collected = [G.level.modules[0]];
    G.entities = [{ kind: "atom", type: G.level.modules[1],
      s: G.dist + (shotName === "mark" ? 9 : 3), lane: 1, hit: false }];
    G.lane = 1;
    G.laneXv = 0;
    for (let i = 0; i < 2; i++) update(1 / 60);
  }
  if (shotName === "help" || shotName === "help4") {
    G.mode = "help";
    G.helpPage = shotName === "help" ? 0 : 3;
    G.entities = [];
  }
  if (shotName === "gate") {
    // 把镜头推到第一个门前面，方便核对门色
    G.mode = "play";
    const g = G.entities.find((e) => e.kind === "gate");
    if (g) G.dist = g.s - 20;
    for (let i = 0; i < 4; i++) update(1 / 60);
  }
  if (shotName === "collapse") { G.mode = "play"; beginCollapse("撞上结构墙"); for (let i = 0; i < 30; i++) update(1 / 60); }
  if (shotName === "lose") { G.deliveries = 2; G.levelScore = 200; G.totalScore = 200; G.runTime = 12.4; G.hits = 2; finishLose(); }
  if (shotName === "play") { G.lane = 1; G.laneXv = 0; G.laneVel = 0; G.camPan = 0; }
  if (shotName === "play" && qs.get("toast") === "achievement") G.achievementToast = { def: ACHIEVEMENTS[2], t: 1.0 };
  if (shotName === "records") {
    G.mode = "records"; save.totalBest = Math.max(save.totalBest, 650);
    G.recordsTab = qs.get("tab") === "level" ? "level" : "total";
    G.recordsLevel = clamp((parseInt(qs.get("level") || "1", 10) || 1) - 1, 0, LEVELS.length - 1);
  }
  if (shotName === "achievements") {
    G.mode = "achievements";
    save.achievements.first_bond = save.achievements.first_bond || 1767225600;
    save.achievements.first_delivery = save.achievements.first_delivery || 1767225600;
  }
  if (shotName === "pause") G.mode = "pause";
  if (shotName === "transition") {
    // 先真实撞门制造交付波/火星，再强制换关：验证特效保留且新关实体同帧生成。
    G.mode = "play";
    G.collected = [...G.level.modules];
    G.entities = [{ kind: "gate", s: G.dist + 0.5, lane: G.lane, hit: false }];
    checkInteractions();
    beginLevelTransition(true);
    const transitionFrames = Math.max(0, parseInt(qs.get("at") || "78", 10) || 0);
    for (let i = 0; i < transitionFrames; i++) stepTransition(1 / 60);
    G.bigTextA = 1;
  }
  document.body.setAttribute("data-shot", JSON.stringify({
    shot: shotName, mode: G.mode, dist: Math.round(G.dist), lane: G.lane,
    level: G.level.id, transitioning: !!G.trans,
    deliveries: G.deliveries, collected: G.collected.length, hits: G.hits,
    laneXv: +G.laneXv.toFixed(2), playerPx: +project(0, G.laneXv, 0.59).x.toFixed(1),
    camPan: +G.camPan.toFixed(2), camDx: +(-(G.camPan) * (F_PX / B_CAM)).toFixed(1),
    walls: G.entities.filter((e) => e.kind === "wall").map((e) => `${Math.round(e.s)}/L${e.lane}`),
  }));
}
// 地图定格也登记 data-shot，窗口尺寸回写触发 resize 后才能重画，不会留下空白画布。
if (shotName === "menu") document.body.setAttribute("data-shot", JSON.stringify({ shot: "menu", mode: "menu" }));
// 调试定格只画一次，避免截图等待期间继续跑过死亡缓冲或进入结算。
if (shotName) draw();
else requestAnimationFrame(frame);
})();
