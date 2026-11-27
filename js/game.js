import { TILE, TILE_WALL, TILE_STAIRS, generateDungeon, buildFlowField } from "./map.js";
import { createAudio } from "./audio.js";
import { bindBoard, pingSession, startSession } from "./board.js";
import { native, store } from "./native.js";

const TAU = Math.PI * 2;
const BEST_KEY = "crawler-best";
const DIFF_KEY = "crawler-difficulty";

const DIFFICULTIES = {
  lantern: {
    id: "lantern",
    name: "Lantern",
    playerHp: 1.4,
    playerDmg: 1.2,
    enemyHp: 0.7,
    enemyDmg: 0.6,
    enemySpeed: 0.82,
    spawn: 0.5,
    ramp: 0.55,
    eliteDelay: 1.7,
    enemyCap: 70,
    startEnemies: 1,
    vialHeal: 28,
    stairHeal: 0.35,
    xpMul: 1.25,
    extraRunner: 0.06,
    extraRunnerAt: 95,
    iframes: 0.9,
    pickups: 7,
    light: 340,
  },
  candle: {
    id: "candle",
    name: "Candle",
    playerHp: 1,
    playerDmg: 1,
    enemyHp: 1,
    enemyDmg: 1,
    enemySpeed: 1,
    spawn: 1,
    ramp: 1,
    eliteDelay: 1,
    enemyCap: 110,
    startEnemies: 2,
    vialHeal: 18,
    stairHeal: 0.2,
    xpMul: 1,
    extraRunner: 0.15,
    extraRunnerAt: 70,
    iframes: 0.7,
    pickups: 5,
    light: 260,
  },
  black: {
    id: "black",
    name: "No Light",
    playerHp: 0.85,
    playerDmg: 0.92,
    enemyHp: 1.4,
    enemyDmg: 1.4,
    enemySpeed: 1.18,
    spawn: 1.5,
    ramp: 1.45,
    eliteDelay: 0.55,
    enemyCap: 140,
    startEnemies: 4,
    vialHeal: 12,
    stairHeal: 0.1,
    xpMul: 0.85,
    extraRunner: 0.28,
    extraRunnerAt: 40,
    iframes: 0.55,
    pickups: 3,
    light: 140,
  },
};

const CLASSES = {
  rogue: {
    name: "Rogue",
    hp: 90,
    speed: 168,
    r: 11,
    color: "#6e6258",
    accent: "#d8c4a4",
    weapon: "knives",
    cooldown: 0.36,
    damage: 9,
    projectiles: 1,
  },
  warrior: {
    name: "Warrior",
    hp: 150,
    speed: 122,
    r: 13,
    color: "#6a5844",
    accent: "#c9b089",
    weapon: "orbit",
    cooldown: 0.42,
    damage: 13,
    projectiles: 1,
    armor: 0.1,
  },
  wizard: {
    name: "Wizard",
    hp: 70,
    speed: 138,
    r: 11,
    color: "#4a3a58",
    accent: "#9b74c4",
    weapon: "missile",
    cooldown: 0.7,
    damage: 16,
    projectiles: 1,
  },
};

const ENEMY_KINDS = {
  crawler: { hp: 18, speed: 46, r: 10, xp: 1, damage: 8, color: "#4e5a32", eyes: "#c4d46a" },
  runner: { hp: 10, speed: 98, r: 8, xp: 2, damage: 6, color: "#7a3e28", eyes: "#f0c070" },
  brute: { hp: 58, speed: 30, r: 16, xp: 5, damage: 16, color: "#3a322c", eyes: "#e07040" },
  watcher: { hp: 30, speed: 118, r: 12, xp: 6, damage: 14, color: "#2e2438", eyes: "#d080ff" },
  mite: { hp: 7, speed: 138, r: 5, xp: 1, damage: 5, color: "#6a3028", eyes: "#f09060" },
  husk: { hp: 96, speed: 26, r: 19, xp: 9, damage: 22, color: "#241e1a", eyes: "#c9a35a", resist: 0.35 },
};

const UPGRADES = [
  { id: "damage", name: "Sharper", desc: "Wounds open wider. +25% damage." },
  { id: "haste", name: "Faster Hands", desc: "The work comes quicker. +18% attack speed." },
  { id: "boots", name: "Quiet Boots", desc: "The floor complains less. +14% move speed." },
  { id: "vital", name: "Second Wind", desc: "+25 max HP. A little of it now." },
  { id: "magnet", name: "Greedy", desc: "Light pulls the remnants closer." },
  { id: "pierce", name: "Through", desc: "Projectiles pass through one more body." },
  { id: "ricochet", name: "Ricochet", desc: "A knife or mote may kick off the stone. A blade throws a spark." },
  { id: "multi", name: "Another", desc: "One more knife, blade, or mote." },
  { id: "area", name: "Reach", desc: "Attacks travel farther. Blades grow longer." },
  { id: "regen", name: "Slow Close", desc: "Wounds remember how to shut. +1 HP/s." },
  { id: "armor", name: "Hide", desc: "The dark takes a smaller bite. +15% resist." },
  { id: "light", name: "Brighter Lantern", desc: "See farther. The light itself stings." },
];

function harden(o) {
  if (!o || typeof o !== "object" || Object.isFrozen(o)) return o;
  Object.freeze(o);
  for (const v of Object.values(o)) harden(v);
  return o;
}
harden(DIFFICULTIES);
harden(CLASSES);
harden(ENEMY_KINDS);
harden(UPGRADES);

const NOTES = [
  "The walls remember names. I've stopped reading them.",
  "It follows sound. I've learned to hold my breath.",
  "Level 3. The lights here aren't lanterns.",
  "I found a room that wasn't on my map. It was on the map when I left.",
  "Do not eat the blue fungi. Do not eat the blue fungi. Do not eat the—",
  "Seven days below. My compass points down now.",
  "Someone has been here recently. The torch was still warm.",
  "The scratches on this door spell a word in a language I do not know.",
  "Left my mark at every junction. Someone has been erasing them.",
  "It didn't attack me. It just watched. That's worse.",
  "There is a room at the bottom. I've been told not to open it.",
  "The bones here are arranged too carefully to be accidental.",
];

const audio = createAudio();
const keys = new Set();
const stick = { active: false, id: null, ox: 0, oy: 0, dx: 0, dy: 0 };

const canvas = document.getElementById("c");
const ctx = canvas.getContext("2d");
let W = 0;
let H = 0;

const ui = {
  hud: document.getElementById("hud"),
  title: document.getElementById("title"),
  select: document.getElementById("select"),
  difficulty: document.getElementById("difficulty"),
  levelup: document.getElementById("levelup"),
  pause: document.getElementById("pause"),
  dead: document.getElementById("dead"),
  board: document.getElementById("board"),
  note: document.getElementById("note"),
  floor: document.getElementById("floor"),
  timer: document.getElementById("timer"),
  kills: document.getElementById("kills"),
  xp: document.getElementById("xp"),
  hpfill: document.getElementById("hpfill"),
  hptext: document.getElementById("hptext"),
  log: document.getElementById("log"),
  choices: document.getElementById("choices"),
  deadStats: document.getElementById("dead-stats"),
  deadBest: document.getElementById("dead-best"),
  hint: document.getElementById("hint"),
  pauseBtn: document.getElementById("btn-pause"),
  stick: document.getElementById("stick"),
  knob: document.getElementById("stick-knob"),
  muteBtn: document.getElementById("btn-mute"),
  titleFine: document.getElementById("title-fine"),
  selectFine: document.getElementById("select-fine"),
  levelFine: document.getElementById("level-fine"),
};

const G = {
  mode: "title",
  classId: "rogue",
  difficulty: "candle",
  t: 0,
  floor: 1,
  kills: 0,
  spawnCredit: 0,
  nextId: 1,
  player: null,
  enemies: [],
  bullets: [],
  gems: [],
  particles: [],
  floaters: [],
  pickups: [],
  map: null,
  camX: 0,
  camY: 0,
  shake: 0,
  log: [],
  noteT: 0,
  usedNotes: [],
  flow: null,
  flowAt: -1,
  choices: [],
  whisper45: false,
  whisperMite: false,
  whisperHusk: false,
};

let writeDepth = 0;
function auth(fn) {
  writeDepth += 1;
  try {
    return fn();
  } finally {
    writeDepth -= 1;
  }
}
function lockField(obj, key) {
  let v = obj[key];
  Object.defineProperty(obj, key, {
    configurable: false,
    enumerable: true,
    get() {
      return v;
    },
    set(next) {
      if (writeDepth > 0) v = next;
    },
  });
}
function lockPlayer(p) {
  for (const key of [
    "hp",
    "maxHp",
    "speed",
    "damage",
    "dmgMul",
    "atkSpd",
    "projectiles",
    "pierce",
    "ricochet",
    "area",
    "magnet",
    "regen",
    "armor",
    "light",
    "lightDmg",
    "iframes",
    "xp",
    "xpNeed",
    "level",
    "cd",
  ]) {
    lockField(p, key);
  }
}
lockField(G, "t");
lockField(G, "kills");
lockField(G, "floor");
lockField(G, "player");
Object.seal(G);

let playerRef = null;
let tampered = false;

function voidRun(why) {
  if (tampered) return;
  tampered = true;
  stopSession();
  sessionId = null;
  sessionReady = Promise.resolve(null);
  if (why) log("The wall looks away.");
}

function playerIntact() {
  const p = G.player;
  if (!p || p !== playerRef) return false;
  const hp = Object.getOwnPropertyDescriptor(p, "hp");
  const dmg = Object.getOwnPropertyDescriptor(p, "dmgMul");
  if (!hp || hp.configurable || typeof hp.get !== "function") return false;
  if (!dmg || dmg.configurable) return false;
  return true;
}

function pruneDead(list) {
  let w = 0;
  for (let i = 0; i < list.length; i++) {
    if (!list[i].dead) list[w++] = list[i];
  }
  list.length = w;
}

let sessionId = null;
let pingTimer = null;
let sessionLive = false;
let sessionReady = Promise.resolve(null);

function stopSession() {
  sessionLive = false;
  if (pingTimer) {
    clearInterval(pingTimer);
    pingTimer = null;
  }
}

function beginSession() {
  stopSession();
  sessionId = null;
  sessionLive = true;
  sessionReady = startSession({ board: G.difficulty, classId: G.classId })
    .then((id) => {
      if (sessionLive) {
        sessionId = id;
        pingTimer = setInterval(() => {
          if (!sessionLive || !sessionId) return;
          pingSession(sessionId, Math.round(G.t * 1000), {
            kills: G.kills,
            floor: G.floor,
            level: G.player ? G.player.level : 1,
          }).catch(() => {});
        }, 7000);
      }
      return id;
    })
    .catch(() => null);
}

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, Number(window.__CRAWLER_DPR_CAP) || 2);
  const vv = window.visualViewport;
  W = Math.max(1, (vv && vv.width) || window.innerWidth || document.documentElement.clientWidth || 1280);
  H = Math.max(1, (vv && vv.height) || window.innerHeight || document.documentElement.clientHeight || 800);
  const bw = Math.floor(W * dpr);
  const bh = Math.floor(H * dpr);
  if (canvas.width !== bw || canvas.height !== bh) {
    canvas.width = bw;
    canvas.height = bh;
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function show(el) {
  el.classList.remove("hidden");
}
function hide(el) {
  el.classList.add("hidden");
}

function isCoarse() {
  return window.matchMedia("(pointer: coarse)").matches || navigator.maxTouchPoints > 0;
}

function refreshChrome() {
  document.body.classList.toggle("coarse", isCoarse());
  if (ui.muteBtn) ui.muteBtn.textContent = audio.muted ? "Unmute" : "Mute";
}

function endStick() {
  stick.active = false;
  stick.id = null;
  stick.dx = 0;
  stick.dy = 0;
  if (ui.knob) ui.knob.style.transform = "";
  hide(ui.stick);
}

function D() {
  return DIFFICULTIES[G.difficulty] || DIFFICULTIES.candle;
}

function markLastDifficulty() {
  const last = store.get(DIFF_KEY) || "candle";
  document.querySelectorAll(".diff-card").forEach((btn) => {
    btn.classList.toggle("last-pick", btn.dataset.diff === last);
  });
}

function setMode(mode) {
  G.mode = mode;
  if (mode !== "play") endStick();
  native.keepAwake(mode === "play" || mode === "levelup");
  if (mode === "pause") audio.suspend();
  else if (mode === "play" && !document.hidden) audio.resume();
  hide(ui.title);
  hide(ui.select);
  hide(ui.difficulty);
  hide(ui.levelup);
  hide(ui.pause);
  hide(ui.dead);
  hide(ui.board);
  hide(ui.pauseBtn);
  if (mode === "title") {
    hide(ui.hud);
    show(ui.title);
  } else if (mode === "select") {
    hide(ui.hud);
    show(ui.select);
  } else if (mode === "difficulty") {
    hide(ui.hud);
    markLastDifficulty();
    show(ui.difficulty);
  } else if (mode === "play") {
    show(ui.hud);
    show(ui.pauseBtn);
  } else if (mode === "levelup") {
    show(ui.hud);
    show(ui.levelup);
  } else if (mode === "pause") {
    show(ui.hud);
    show(ui.pause);
    if (ui.muteBtn) ui.muteBtn.textContent = audio.muted ? "Unmute" : "Mute";
  } else if (mode === "dead") {
    show(ui.hud);
    show(ui.dead);
  } else if (mode === "board") {
    hide(ui.hud);
    show(ui.board);
    board.openFrom(board.cameFrom());
  }
}

function log(msg) {
  G.log.unshift(msg);
  if (G.log.length > 4) G.log.pop();
  ui.log.innerHTML = G.log.map((line) => `<div>${line}</div>`).join("");
}

function showNote(text) {
  ui.note.textContent = text;
  show(ui.note);
  G.noteT = 4.2;
}

function hash(x, y) {
  let n = (x * 374761393 + y * 668265263) | 0;
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function dist2(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
}

function len(x, y) {
  return Math.hypot(x, y) || 1;
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const len2 = vx * vx + vy * vy;
  if (len2 < 1e-6) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * vx + (py - y1) * vy) / len2;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  return Math.hypot(px - (x1 + t * vx), py - (y1 + t * vy));
}

function startRun(classId, difficulty) {
  board.clearPending();
  G.classId = classId;
  G.difficulty = DIFFICULTIES[difficulty] ? difficulty : G.difficulty || "candle";
  store.set(DIFF_KEY, G.difficulty);
  G.spawnCredit = 0;
  G.nextId = 1;
  G.whisper45 = false;
  G.whisperMite = false;
  G.whisperHusk = false;
  G.log = [];
  tampered = false;
  ui.log.innerHTML = "";
  const spec = CLASSES[classId];
  const d = D();
  const hp = Math.round(spec.hp * d.playerHp);
  const p = {
    classId,
    x: 0,
    y: 0,
    r: spec.r,
    hp,
    maxHp: hp,
    speed: spec.speed,
    color: spec.color,
    accent: spec.accent,
    weapon: spec.weapon,
    cooldown: spec.cooldown,
    cd: 0.15,
    damage: spec.damage * d.playerDmg,
    dmgMul: 1,
    atkSpd: 1,
    projectiles: spec.projectiles,
    pierce: 0,
    ricochet: 0,
    area: 1,
    magnet: 48,
    regen: 0,
    armor: spec.armor || 0,
    light: d.light,
    lightDmg: 0,
    facing: 0,
    moving: false,
    iframes: 0,
    xp: 0,
    xpNeed: 6,
    level: 1,
    orbitAngle: 0,
    orbitHits: new Map(),
    pendingLevels: 0,
  };
  lockPlayer(p);
  Object.seal(p);
  playerRef = p;
  auth(() => {
    G.t = 0;
    G.floor = 1;
    G.kills = 0;
    G.player = p;
  });
  buildFloor(true);
  setMode("play");
  log(`${d.name}. You descend into the dark.`);
  audio.descend();
  native.haptic("descend");
  resize();
  snapCamera();
  updateHud();
  render();
  beginSession();
}

function buildFloor(first) {
  G.map = generateDungeon();
  const spawn = G.map.spawn;
  G.player.x = G.map.worldX(spawn.x);
  G.player.y = G.map.worldY(spawn.y);
  snapCamera();
  G.enemies.length = 0;
  G.bullets.length = 0;
  G.gems.length = 0;
  G.particles.length = 0;
  G.floaters.length = 0;
  G.pickups.length = 0;
  const d = D();
  G.flow = null;
  G.flowAt = -1;
  G.spawnCredit = first ? 0.25 * d.spawn : 1.2 * d.spawn;
  placePickups();
  const n = first ? d.startEnemies : d.startEnemies + 1;
  for (let i = 0; i < n; i++) spawnEnemy(i === 0 && !first ? "runner" : "crawler");
}

function placePickups() {
  const rooms = G.map.rooms.slice(1);
  const count = Math.min(D().pickups, rooms.length);
  for (let i = 0; i < count; i++) {
    const room = rooms[i];
    const tx = room.x + 1 + ((room.w - 2) * Math.random()) | 0;
    const ty = room.y + 1 + ((room.h - 2) * Math.random()) | 0;
    if (!G.map.isWalkable(tx, ty)) continue;
    const kind = i === 0 ? "note" : i % 2 === 0 ? "health" : "fuel";
    G.pickups.push({
      x: G.map.worldX(tx),
      y: G.map.worldY(ty),
      kind,
      r: 8,
    });
  }
}

function nextNote() {
  if (G.usedNotes.length >= NOTES.length) G.usedNotes = [];
  let pick;
  do {
    pick = NOTES[(Math.random() * NOTES.length) | 0];
  } while (G.usedNotes.includes(pick) && G.usedNotes.length < NOTES.length);
  G.usedNotes.push(pick);
  return pick;
}

function xpNeeded(level) {
  return Math.floor(6 * Math.pow(level, 1.32));
}

function gainXp(amount) {
  const p = G.player;
  p.xp += amount * D().xpMul;
  while (p.xp >= p.xpNeed) {
    p.xp -= p.xpNeed;
    p.level += 1;
    p.xpNeed = xpNeeded(p.level);
    p.pendingLevels += 1;
  }
  if (p.pendingLevels > 0 && G.mode === "play") openLevelUp();
}

function openLevelUp() {
  audio.level();
  native.haptic("level");
  const pool = UPGRADES.slice();
  const choices = [];
  while (choices.length < 3 && pool.length) {
    const i = (Math.random() * pool.length) | 0;
    choices.push(pool.splice(i, 1)[0]);
  }
  G.choices = choices;
  ui.choices.innerHTML = choices
    .map(
      (c, i) => `
      <button class="choice" type="button" data-i="${i}">
        <span class="key">${i + 1}</span>
        <h3>${c.name}</h3>
        <p>${c.desc}</p>
      </button>`
    )
    .join("");
  setMode("levelup");
}

function applyUpgrade(id) {
  const p = G.player;
  auth(() => {
    switch (id) {
      case "damage":
        p.dmgMul *= 1.25;
        break;
      case "haste":
        p.atkSpd *= 1.18;
        break;
      case "boots":
        p.speed *= 1.14;
        break;
      case "vital":
        p.maxHp += 25;
        p.hp = Math.min(p.maxHp, p.hp + 25);
        break;
      case "magnet":
        p.magnet += 42;
        break;
      case "pierce":
        p.pierce += 1;
        break;
      case "ricochet":
        p.ricochet += 1;
        break;
      case "multi":
        p.projectiles += 1;
        break;
      case "area":
        p.area *= 1.22;
        break;
      case "regen":
        p.regen += 1;
        break;
      case "armor":
        p.armor = Math.min(0.65, p.armor + 0.15);
        break;
      case "light":
        p.light += 70;
        p.lightDmg += 2.2;
        break;
    }
  });
  p.pendingLevels = Math.max(0, p.pendingLevels - 1);
  if (p.pendingLevels > 0) openLevelUp();
  else setMode("play");
}

function pickSpawnTile(kind) {
  const p = G.player;
  const minD = kind === "mite" ? 110 : 240;
  const span = kind === "mite" ? 150 : 220;
  const base = kind === "mite" ? 130 : 320;
  for (let i = 0; i < 24; i++) {
    const ang = Math.random() * TAU;
    const d = base + Math.random() * span;
    const x = p.x + Math.cos(ang) * d;
    const y = p.y + Math.sin(ang) * d;
    const tx = Math.floor(x / TILE);
    const ty = Math.floor(y / TILE);
    if (!G.map.isWalkable(tx, ty)) continue;
    if (Math.hypot(x - p.x, y - p.y) < minD) continue;
    return { x: G.map.worldX(tx), y: G.map.worldY(ty) };
  }
  const far = G.map.floors.filter((t) => {
    const dx = G.map.worldX(t.x) - p.x;
    const dy = G.map.worldY(t.y) - p.y;
    return dx * dx + dy * dy > minD * minD;
  });
  const t = far.length ? far[(Math.random() * far.length) | 0] : G.map.floors[(Math.random() * G.map.floors.length) | 0];
  return { x: G.map.worldX(t.x), y: G.map.worldY(t.y) };
}

function enemyKindForTime(t) {
  const delay = D().eliteDelay;
  const roll = Math.random();
  if (t > 150 * delay && roll < 0.1) return "husk";
  if (t > 95 * delay && roll < 0.12) return "watcher";
  if (t > 70 * delay && roll < 0.18) return "mite";
  if (t > 55 * delay && roll < 0.22) return "brute";
  if (t > 22 * delay && roll < 0.42) return "runner";
  return "crawler";
}

function enemyHpMul() {
  const d = D();
  const floorMul = 1 + (G.floor - 1) * 0.16;
  const t = Math.max(0, G.t - 50);
  const timeMul = 1 + d.ramp * Math.pow(t / 110, 1.38);
  const lanternMul = G.player ? 1 + d.ramp * Math.max(0, G.player.level - 1) * 0.08 : 1;
  return floorMul * timeMul * lanternMul * d.enemyHp;
}

function enemyDmgMul() {
  const d = D();
  const t = Math.max(0, G.t - 50);
  return d.enemyDmg * (1 + d.ramp * Math.min(1.2, t / 300));
}

function enemyCapNow() {
  const d = D();
  return d.enemyCap + Math.floor(G.t * 0.12 * d.ramp);
}

function spawnEnemy(kind, at) {
  if (G.enemies.length >= enemyCapNow()) return;
  const spec = ENEMY_KINDS[kind];
  if (!spec) return;
  const pos = at || pickSpawnTile(kind);
  const hp = spec.hp * enemyHpMul();
  G.enemies.push({
    id: G.nextId++,
    kind,
    x: pos.x,
    y: pos.y,
    r: spec.r,
    hp,
    maxHp: hp,
    speed: spec.speed * D().enemySpeed,
    damage: spec.damage * enemyDmgMul(),
    xp: spec.xp,
    color: spec.color,
    eyes: spec.eyes,
    resist: spec.resist || 0,
    charged: kind !== "watcher",
    hitFlash: 0,
  });
}

function spawnBurst(x, y, color, n, speed = 80) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU;
    const s = speed * (0.3 + Math.random());
    G.particles.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: 0.25 + Math.random() * 0.35,
      max: 0.6,
      color,
      r: 1.5 + Math.random() * 2,
    });
  }
}

function floater(x, y, text, color) {
  G.floaters.push({ x, y, text, color, life: 0.7 });
}

function hurtEnemy(e, amount, fromX, fromY) {
  const dealt = amount * (1 - (e.resist || 0));
  e.hp -= dealt;
  e.hitFlash = 0.08;
  const kb = e.kind === "husk" ? 8 : 28;
  const d = len(e.x - fromX, e.y - fromY);
  e.x += ((e.x - fromX) / d) * kb * 0.08;
  e.y += ((e.y - fromY) / d) * kb * 0.08;
  floater(e.x, e.y - e.r - 6, `${Math.round(dealt)}`, "#f0d8a8");
  if (e.hp <= 0) killEnemy(e);
}

function killEnemy(e) {
  if (e.dead) return;
  e.dead = true;
  G.kills += 1;
  G.gems.push({ x: e.x, y: e.y, v: e.xp, r: 4 + e.xp * 0.4, pull: false });
  spawnBurst(e.x, e.y, e.color, 10, 110);
  if (e.kind === "brute" && Math.random() < 0.28) {
    G.pickups.push({ x: e.x, y: e.y, kind: "health", r: 8 });
  }
  if (e.kind === "watcher" && Math.random() < 0.45) {
    G.pickups.push({ x: e.x, y: e.y, kind: "fuel", r: 8 });
  }
  if (e.kind === "husk") {
    spawnEnemy("mite", { x: e.x + 12, y: e.y });
    spawnEnemy("mite", { x: e.x - 12, y: e.y });
  }
}

function nearestEnemies(n) {
  const p = G.player;
  return G.enemies
    .map((e) => ({ e, d: dist2(p, e) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, n)
    .map((x) => x.e);
}

function fireWeapons(dt) {
  const p = G.player;
  p.cd -= dt;
  if (p.weapon === "orbit") {
    p.orbitAngle += dt * (2.4 * p.atkSpd);
    const count = p.projectiles;
    const inner = Math.max(4, p.r * 0.35);
    const radius = 42 * p.area;
    const thick = 10;
    const dmg = p.damage * p.dmgMul;
    for (let i = 0; i < count; i++) {
      const a = p.orbitAngle + (TAU * i) / count;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const x1 = p.x + ca * inner;
      const y1 = p.y + sa * inner;
      const x2 = p.x + ca * radius;
      const y2 = p.y + sa * radius;
      for (const e of G.enemies) {
        if (distToSegment(e.x, e.y, x1, y1, x2, y2) < e.r + thick) {
          const last = p.orbitHits.get(e.id) || 0;
          if (G.t - last > 0.28 / p.atkSpd) {
            p.orbitHits.set(e.id, G.t);
            hurtEnemy(e, dmg, p.x, p.y);
            audio.hit();
            throwSpark(p, e, dmg);
          }
        }
      }
    }
    if (p.orbitHits.size > 80) {
      for (const id of p.orbitHits.keys()) {
        if (!G.enemies.some((e) => e.id === id)) p.orbitHits.delete(id);
      }
    }
    return;
  }

  if (p.cd > 0) return;
  const targets = nearestEnemies(p.projectiles);
  if (!targets.length) return;

  p.cd = p.cooldown / p.atkSpd;
  audio.shoot();

  if (p.weapon === "knives") {
    const aim = targets[0];
    const base = Math.atan2(aim.y - p.y, aim.x - p.x);
    p.facing = base;
    const n = p.projectiles;
    const spread = 0.2;
    for (let i = 0; i < n; i++) {
      const a = base + (i - (n - 1) / 2) * spread;
      G.bullets.push({
        x: p.x,
        y: p.y,
        vx: Math.cos(a) * 420,
        vy: Math.sin(a) * 420,
        r: 4,
        life: 0.7 * p.area,
        damage: p.damage * p.dmgMul,
        pierce: p.pierce,
        kind: "knife",
        hit: new Set(),
        bounces: 0,
        ricochet: p.ricochet,
      });
    }
  } else {
    const n = p.projectiles;
    for (let i = 0; i < n; i++) {
      const t = targets[i % targets.length];
      const a = Math.atan2(t.y - p.y, t.x - p.x);
      G.bullets.push({
        x: p.x,
        y: p.y,
        vx: Math.cos(a) * 260,
        vy: Math.sin(a) * 260,
        r: 5,
        life: 1.4 * p.area,
        damage: p.damage * p.dmgMul,
        pierce: p.pierce,
        kind: "missile",
        hit: new Set(),
        targetId: t.id,
        bounces: 0,
        ricochet: p.ricochet,
      });
    }
  }
}

function moveWithWalls(ent, dx, dy) {
  const nx = ent.x + dx;
  const ny = ent.y + dy;
  if (!G.map.circleHitsWall(nx, ny, ent.r)) {
    ent.x = nx;
    ent.y = ny;
    return Math.hypot(dx, dy);
  }
  if (!G.map.circleHitsWall(nx, ent.y, ent.r)) {
    ent.x = nx;
    return Math.abs(dx);
  }
  if (!G.map.circleHitsWall(ent.x, ny, ent.r)) {
    ent.y = ny;
    return Math.abs(dy);
  }
  return 0;
}

function refreshFlow() {
  if (!G.map || !G.player) return;
  const tx = Math.floor(G.player.x / TILE);
  const ty = Math.floor(G.player.y / TILE);
  G.flow = buildFlowField(G.map, tx, ty);
  G.flowAt = G.t;
}

function steerEnemy(e, p) {
  const flow = G.flow;
  if (flow) {
    const tx = Math.max(0, Math.min(flow.w - 1, Math.floor(e.x / TILE)));
    const ty = Math.max(0, Math.min(flow.h - 1, Math.floor(e.y / TILE)));
    const i = ty * flow.w + tx;
    if (flow.dist[i] > 0 && flow.dist[i] < 32767) {
      const ntx = tx + flow.dx[i];
      const nty = ty + flow.dy[i];
      return [G.map.worldX(ntx) - e.x, G.map.worldY(nty) - e.y];
    }
  }
  return [p.x - e.x, p.y - e.y];
}

function unstick(e) {
  if (!G.map.circleHitsWall(e.x, e.y, e.r)) return;
  const cx = (Math.floor(e.x / TILE) + 0.5) * TILE;
  const cy = (Math.floor(e.y / TILE) + 0.5) * TILE;
  moveWithWalls(e, (cx - e.x) * 0.6, (cy - e.y) * 0.6);
  if (G.map.circleHitsWall(e.x, e.y, e.r) && G.map.isWalkable(Math.floor(cx / TILE), Math.floor(cy / TILE))) {
    e.x = cx;
    e.y = cy;
  }
}

function updatePlayer(dt) {
  const p = G.player;
  let ax = 0;
  let ay = 0;
  if (keys.has("KeyW") || keys.has("ArrowUp")) ay -= 1;
  if (keys.has("KeyS") || keys.has("ArrowDown")) ay += 1;
  if (keys.has("KeyA") || keys.has("ArrowLeft")) ax -= 1;
  if (keys.has("KeyD") || keys.has("ArrowRight")) ax += 1;
  const usingKeys = ax !== 0 || ay !== 0;
  if (stick.active) {
    ax += stick.dx;
    ay += stick.dy;
  }
  const mag = len(ax, ay);
  p.moving = mag > 0.01;
  if (p.moving) {
    const nx = ax / mag;
    const ny = ay / mag;
    const speed = usingKeys ? p.speed : p.speed * Math.min(1, mag);
    p.facing = Math.atan2(ny, nx);
    moveWithWalls(p, nx * speed * dt, ny * speed * dt);
  }
  if (p.iframes > 0) p.iframes -= dt;
  if (p.regen > 0 && p.hp > 0) p.hp = Math.min(p.maxHp, p.hp + p.regen * dt);

  const stair = G.map.stairs;
  if (Math.hypot(p.x - G.map.worldX(stair.x), p.y - G.map.worldY(stair.y)) < 18) {
    G.floor += 1;
    p.hp = Math.min(p.maxHp, p.hp + p.maxHp * D().stairHeal);
    log("A staircase. You go deeper.");
    audio.descend();
    native.haptic("descend");
    buildFloor(false);
  }
}

function updateEnemies(dt) {
  const p = G.player;
  const d = D();
  const timeMul = 1 + (G.t * 0.012 + (G.floor - 1) * 0.18) * d.ramp;
  G.spawnCredit += dt * (0.9 + G.t * 0.035 + (G.floor - 1) * 0.25) * d.spawn;
  while (G.spawnCredit >= 1) {
    G.spawnCredit -= 1;
    spawnEnemy(enemyKindForTime(G.t));
    if (G.t > d.extraRunnerAt && Math.random() < d.extraRunner) spawnEnemy("runner");
    if (G.t > 90 * d.eliteDelay && Math.random() < 0.22 * d.ramp) spawnEnemy("mite");
  }

  for (let i = 0; i < G.enemies.length; i++) {
    const e = G.enemies[i];
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const dist = Math.hypot(dx, dy) || 1;
    if (e.kind === "watcher" && !e.charged) {
      if (dist < 170) e.charged = true;
      else continue;
    }
    const speed = e.speed * (e.kind === "watcher" ? 1.05 : 1) * Math.min(timeMul, 1.8);
    const step = speed * dt;
    const [sx, sy] = steerEnemy(e, p);
    const sm = Math.hypot(sx, sy) || 1;
    const moved = moveWithWalls(e, (sx / sm) * step, (sy / sm) * step);
    if (moved < step * 0.2) {
      const px = -sy / sm;
      const py = sx / sm;
      if (moveWithWalls(e, px * step, py * step) < step * 0.2) {
        moveWithWalls(e, -px * step, -py * step);
      }
    }

    if (e.hitFlash > 0) e.hitFlash -= dt;

    if (p.lightDmg > 0 && dist < p.light * 0.28) {
      e.hp -= p.lightDmg * dt * (1 - (e.resist || 0));
      if (e.hp <= 0) {
        killEnemy(e);
        continue;
      }
    }

    if (dist < e.r + p.r - 1 && p.iframes <= 0 && G.mode === "play") {
      const dmg = e.damage * (1 - p.armor);
      p.hp -= dmg;
      p.iframes = D().iframes;
      G.shake = 8;
      audio.hurt();
      native.haptic("hurt");
      spawnBurst(p.x, p.y, "#c44a3a", 8, 90);
      const kb = 90;
      moveWithWalls(p, (-dx / dist) * kb * dt * 8, (-dy / dist) * kb * dt * 8);
      if (p.hp <= 0) {
        p.hp = 0;
        die();
        return;
      }
    }
  }

  pruneDead(G.enemies);

  for (let i = 0; i < G.enemies.length; i++) {
    for (let j = i + 1; j < G.enemies.length; j++) {
      const a = G.enemies[i];
      const b = G.enemies[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 1;
      const min = a.r + b.r - 2;
      if (d < min) {
        const push = ((min - d) / 2) * 0.6;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
  for (let i = 0; i < G.enemies.length; i++) unstick(G.enemies[i]);
}

function throwSpark(p, enemy, dmg) {
  if (!p.ricochet || G.t - (p.sparkAt || 0) < 0.28) return;
  if (Math.random() > Math.min(0.8, 0.34 * p.ricochet)) return;
  p.sparkAt = G.t;
  const a = Math.atan2(enemy.y - p.y, enemy.x - p.x);
  G.bullets.push({
    x: enemy.x,
    y: enemy.y,
    vx: Math.cos(a) * 380,
    vy: Math.sin(a) * 380,
    r: 3,
    life: 0.55,
    damage: dmg * 0.7,
    pierce: 0,
    kind: "spark",
    hit: new Set([enemy.id]),
    bounces: 0,
    ricochet: p.ricochet,
  });
}

function glance(b, dt) {
  if (!(b.bounces < b.ricochet) || Math.random() >= 0.65) return false;
  b.x -= b.vx * dt;
  b.y -= b.vy * dt;
  if (G.map.circleHitsWall(b.x, b.y, 2)) return false;
  const hitX = G.map.circleHitsWall(b.x + Math.sign(b.vx || 1) * 4, b.y, 2);
  const hitY = G.map.circleHitsWall(b.x, b.y + Math.sign(b.vy || 1) * 4, 2);
  if (hitX) b.vx *= -1;
  if (hitY) b.vy *= -1;
  if (!hitX && !hitY) {
    b.vx *= -1;
    b.vy *= -1;
  }
  b.bounces += 1;
  b.life = Math.max(b.life, 0.45);
  b.targetId = 0;
  b.x += Math.sign(b.vx || 1) * 3;
  b.y += Math.sign(b.vy || 1) * 3;
  return !G.map.circleHitsWall(b.x, b.y, 2);
}

function updateBullets(dt) {
  for (let i = G.bullets.length - 1; i >= 0; i--) {
    const b = G.bullets[i];
    if (b.kind === "missile" && b.targetId) {
      const target = G.enemies.find((e) => e.id === b.targetId) || nearestEnemies(1)[0];
      if (target) {
        const desired = Math.atan2(target.y - b.y, target.x - b.x);
        const cur = Math.atan2(b.vy, b.vx);
        let diff = desired - cur;
        while (diff > Math.PI) diff -= TAU;
        while (diff < -Math.PI) diff += TAU;
        const next = cur + diff * Math.min(1, 10 * dt);
        const spd = 280;
        b.vx = Math.cos(next) * spd;
        b.vy = Math.sin(next) * spd;
      }
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.life <= 0) {
      G.bullets.splice(i, 1);
      continue;
    }
    if (G.map.circleHitsWall(b.x, b.y, 2)) {
      if (!glance(b, dt)) {
        G.bullets.splice(i, 1);
        continue;
      }
    }
    for (const e of G.enemies) {
      if (b.hit.has(e.id)) continue;
      if (Math.hypot(e.x - b.x, e.y - b.y) < e.r + b.r) {
        b.hit.add(e.id);
        hurtEnemy(e, b.damage, b.x, b.y);
        audio.hit();
        spawnBurst(b.x, b.y, "#f0e0b0", 4, 70);
        if (b.hit.size > b.pierce) {
          G.bullets.splice(i, 1);
          break;
        }
      }
    }
  }
}

function updateGems(dt) {
  const p = G.player;
  for (let i = G.gems.length - 1; i >= 0; i--) {
    const g = G.gems[i];
    const d = Math.hypot(g.x - p.x, g.y - p.y);
    if (d < p.magnet) g.pull = true;
    if (g.pull) {
      const spd = 280 + (p.magnet - d);
      g.x += ((p.x - g.x) / (d || 1)) * spd * dt;
      g.y += ((p.y - g.y) / (d || 1)) * spd * dt;
    }
    if (d < p.r + 8) {
      gainXp(g.v);
      audio.gem();
      G.gems.splice(i, 1);
    }
  }
}

function updatePickups() {
  const p = G.player;
  for (let i = G.pickups.length - 1; i >= 0; i--) {
    const u = G.pickups[i];
    if (Math.hypot(u.x - p.x, u.y - p.y) > p.r + u.r + 4) continue;
    G.pickups.splice(i, 1);
    audio.pickup();
    if (u.kind === "health") {
      p.hp = Math.min(p.maxHp, p.hp + D().vialHeal);
      log("A vial. The wound remembers less.");
    } else if (u.kind === "fuel") {
      p.light += 40;
      log("Lantern oil. The dark steps back.");
    } else {
      const text = nextNote();
      showNote(text);
      log("A fragment of writing.");
    }
  }
}

function updateFx(dt) {
  if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 18);
  if (G.noteT > 0) {
    G.noteT -= dt;
    if (G.noteT <= 0) hide(ui.note);
  }
  for (let i = G.particles.length - 1; i >= 0; i--) {
    const q = G.particles[i];
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    q.vx *= 0.92;
    q.vy *= 0.92;
    q.life -= dt;
    if (q.life <= 0) G.particles.splice(i, 1);
  }
  for (let i = G.floaters.length - 1; i >= 0; i--) {
    const f = G.floaters[i];
    f.y -= 28 * dt;
    f.life -= dt;
    if (f.life <= 0) G.floaters.splice(i, 1);
  }
}

function die() {
  audio.death();
  native.haptic("death");
  log("You have died.");
  const rec = {
    time: G.t,
    kills: G.kills,
    floor: G.floor,
    classId: G.classId,
    difficulty: G.difficulty,
    level: G.player.level,
    sessionId,
  };
  stopSession();
  const pendingId = sessionId;
  sessionId = null;
  const prev = JSON.parse(store.get(BEST_KEY) || "null");
  if (!prev || rec.time > prev.time) store.set(BEST_KEY, JSON.stringify(rec));
  ui.deadStats.textContent = `${CLASSES[G.classId].name} · ${D().name} · ${fmtTime(G.t)} · ${G.kills} slain · floor ${G.floor} · lantern ${G.player.level}`;
  const best = JSON.parse(store.get(BEST_KEY) || "null");
  const bestDiff = best && DIFFICULTIES[best.difficulty] ? DIFFICULTIES[best.difficulty].name : "";
  ui.deadBest.textContent = best
    ? `Longest lantern: ${fmtTime(best.time)} (${CLASSES[best.classId].name}${bestDiff ? ", " + bestDiff : ""}, ${best.kills} slain)`
    : "";
  setMode("dead");
  const sign = async () => {
    if (!playerIntact()) voidRun(false);
    const sid = tampered ? null : pendingId || (await sessionReady);
    rec.sessionId = sid;
    if (sid) {
      await pingSession(sid, Math.round(rec.time * 1000), {
        kills: rec.kills,
        floor: rec.floor,
        level: rec.level,
      }).catch(() => {});
    }
    await board.onDeath(rec);
  };
  sign();
}

function fmtTime(t) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function updateHud() {
  const p = G.player;
  ui.floor.textContent = W < 600 ? `F${G.floor}` : `Floor ${G.floor} · ${D().name}`;
  ui.timer.textContent = fmtTime(G.t);
  ui.kills.textContent = W < 640 ? `${G.kills}` : `${G.kills} slain`;
  ui.xp.style.width = `${(p.xp / p.xpNeed) * 100}%`;
  const ratio = p.hp / p.maxHp;
  ui.hpfill.style.width = `${Math.max(0, ratio) * 100}%`;
  ui.hpfill.style.background =
    ratio > 0.55
      ? "linear-gradient(90deg, #2a6a28, #6bc45a)"
      : ratio > 0.3
        ? "linear-gradient(90deg, #6a4a10, #d4b04a)"
        : "linear-gradient(90deg, #6a1814, #c44a3a)";
  ui.hptext.textContent = `${Math.ceil(p.hp)} / ${p.maxHp}`;
}

function worldToScreen(x, y) {
  return [x - G.camX, y - G.camY];
}

function drawTiles() {
  const map = G.map;
  const x0 = Math.max(0, Math.floor(G.camX / TILE) - 1);
  const y0 = Math.max(0, Math.floor(G.camY / TILE) - 1);
  const x1 = Math.min(map.width, Math.ceil((G.camX + W) / TILE) + 1);
  const y1 = Math.min(map.height, Math.ceil((G.camY + H) / TILE) + 1);
  for (let ty = y0; ty < y1; ty++) {
    for (let tx = x0; tx < x1; tx++) {
      const t = map.get(tx, ty);
      const x = tx * TILE - G.camX;
      const y = ty * TILE - G.camY;
      const n = hash(tx, ty);
      if (t === TILE_WALL) {
        ctx.fillStyle = n > 0.7 ? "#161210" : "#100e0c";
        ctx.fillRect(x, y, TILE, TILE);
        if (ty + 1 < map.height && map.get(tx, ty + 1) !== TILE_WALL) {
          ctx.fillStyle = "#2a241c";
          ctx.fillRect(x, y + TILE - 5, TILE, 5);
        }
        if (n > 0.86) {
          ctx.fillStyle = "#1c3a28";
          ctx.fillRect(x + 8, y + 10, 3, 5);
        }
      } else {
        const shade = 0.28 + n * 0.12;
        ctx.fillStyle = `rgb(${72 + shade * 50}, ${58 + shade * 36}, ${40 + shade * 24})`;
        ctx.fillRect(x, y, TILE, TILE);
        if (n > 0.82) {
          ctx.fillStyle = "rgba(0,0,0,0.18)";
          ctx.fillRect(x + 6, y + 9, 11, 2);
        }
        if (t === TILE_STAIRS) {
          ctx.fillStyle = "#c9a35a";
          ctx.fillRect(x + 6, y + 6, TILE - 12, TILE - 12);
          ctx.fillStyle = "#1a140c";
          for (let s = 0; s < 4; s++) ctx.fillRect(x + 8, y + 8 + s * 5, TILE - 16, 3);
        }
      }
    }
  }
}

function drawPickups() {
  for (const u of G.pickups) {
    const [x, y] = worldToScreen(u.x, u.y);
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, TAU);
    if (u.kind === "health") ctx.fillStyle = "#8b2c24";
    else if (u.kind === "fuel") ctx.fillStyle = "#c9a35a";
    else ctx.fillStyle = "#d8c8a0";
    ctx.fill();
    ctx.strokeStyle = "#1a140c";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function drawGems() {
  for (const g of G.gems) {
    const [x, y] = worldToScreen(g.x, g.y);
    ctx.fillStyle = "#7ec8e0";
    ctx.beginPath();
    ctx.moveTo(x, y - g.r);
    ctx.lineTo(x + g.r * 0.7, y);
    ctx.lineTo(x, y + g.r);
    ctx.lineTo(x - g.r * 0.7, y);
    ctx.closePath();
    ctx.fill();
  }
}

function oval(ox, oy, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(ox, oy, rx, ry, 0, 0, TAU);
  ctx.fill();
}

function drawCrawlerFig(walk, flash) {
  const l = walk * 2.2;
  ctx.fillStyle = flash ? "#e8e0c8" : "#3a4428";
  oval(-3.4, 7.6 + l, 2.4, 3.2);
  oval(3.2, 7.8 - l, 2.4, 3.2);
  ctx.fillStyle = flash ? "#f0e8d8" : "#4e5a32";
  oval(0, 1.2, 6.2, 5.4);
  ctx.fillStyle = flash ? "#d8d0b8" : "#2e3a20";
  oval(-7.4, 2.8 + l * 0.4, 2.1, 4.6);
  oval(7.2, 3.2 - l * 0.4, 2.1, 4.6);
  ctx.fillStyle = flash ? "#e8e0c8" : "#5a6840";
  oval(0.6, -5.4, 4.2, 3.8);
  ctx.fillStyle = flash ? "#f0e8d8" : "#c4d46a";
  oval(1.8, -5.6, 1.15, 1.2);
  oval(-0.6, -5.4, 1.05, 1.1);
  ctx.fillStyle = "#1a0a00";
  oval(2.05, -5.6, 0.5, 0.5);
  oval(-0.4, -5.4, 0.45, 0.45);
}

function drawRunnerFig(walk, flash) {
  const l = walk * 4.2;
  ctx.fillStyle = flash ? "#e8e0c8" : "#5a2a1c";
  oval(-5.5, 6.5 + l, 1.8, 3.6);
  oval(4.8, 6.8 - l, 1.8, 3.6);
  ctx.fillStyle = flash ? "#f0e8d8" : "#7a3e28";
  ctx.beginPath();
  ctx.moveTo(-5, 4);
  ctx.lineTo(-7, -2);
  ctx.lineTo(2, -4);
  ctx.lineTo(7, 1);
  ctx.lineTo(4, 7);
  ctx.lineTo(-3, 7);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = flash ? "#d8d0b8" : "#4a2418";
  oval(6.5, -0.5 - l * 0.3, 1.7, 4.2);
  oval(-6.8, 1.5 + l * 0.3, 1.6, 3.8);
  ctx.fillStyle = flash ? "#e8e0c8" : "#8a4a30";
  oval(3.2, -5.8, 3.2, 2.6);
  ctx.fillStyle = flash ? "#f0e8d8" : "#f0c070";
  oval(4.6, -6, 1.1, 0.95);
  ctx.fillStyle = "#1a0a00";
  oval(4.85, -6, 0.45, 0.4);
}

function drawBruteFig(walk, flash) {
  const l = walk * 1.4;
  ctx.fillStyle = flash ? "#e8e0c8" : "#2a221c";
  oval(-4.6, 7.4 + l, 3.4, 3.6);
  oval(4.4, 7.6 - l, 3.4, 3.6);
  ctx.fillStyle = flash ? "#f0e8d8" : "#3a322c";
  oval(0, 1.5, 8.4, 7.2);
  ctx.fillStyle = flash ? "#d8d0b8" : "#2a2420";
  oval(-8.6, 3.5, 3.2, 5.4);
  oval(8.4, 3.8, 3.2, 5.4);
  ctx.fillStyle = flash ? "#e8e0c8" : "#4a4038";
  oval(0.4, -6.2, 3.6, 3.2);
  ctx.fillStyle = flash ? "#f0e8d8" : "#e07040";
  oval(-0.8, -6.4, 1.15, 1.05);
  oval(1.8, -6.5, 1.15, 1.05);
  ctx.fillStyle = "#1a0a00";
  oval(-0.55, -6.4, 0.5, 0.45);
  oval(2.05, -6.5, 0.5, 0.45);
}

function drawWatcherFig(walk, flash) {
  const float = Math.sin(walk) * 1.2;
  ctx.fillStyle = flash ? "#e8e0c8" : "#1a1420";
  ctx.beginPath();
  ctx.moveTo(-5, 8 + float);
  ctx.lineTo(-7, 12 + float);
  ctx.lineTo(7, 12 + float);
  ctx.lineTo(5, 8 + float);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = flash ? "#f0e8d8" : "#2e2438";
  oval(0, 1 + float, 4.2, 7.4);
  ctx.fillStyle = flash ? "#d8d0b8" : "#1e1828";
  oval(-5.5, 2 + float, 1.6, 5.5);
  oval(5.5, 2 + float, 1.6, 5.5);
  ctx.fillStyle = flash ? "#e8e0c8" : "#3a2e48";
  oval(0.4, -7.2 + float, 3.4, 3.6);
  ctx.fillStyle = flash ? "#f0e8d8" : "#d080ff";
  oval(-2.4, -7.4 + float, 1.05, 1.15);
  oval(0.5, -8.1 + float, 1.15, 1.25);
  oval(3.3, -7.3 + float, 1.05, 1.15);
  ctx.fillStyle = "#1a0a00";
  oval(-2.2, -7.4 + float, 0.4, 0.45);
  oval(0.7, -8.1 + float, 0.45, 0.5);
  oval(3.5, -7.3 + float, 0.4, 0.45);
}

function drawMiteFig(walk, flash) {
  const l = walk * 2.8;
  ctx.fillStyle = flash ? "#e8e0c8" : "#4a2018";
  oval(-6.5, 2 + l, 1.2, 4.2);
  oval(-3.5, 4 - l, 1.1, 3.6);
  oval(3.2, 4 + l, 1.1, 3.6);
  oval(6.4, 2 - l, 1.2, 4.2);
  ctx.fillStyle = flash ? "#f0e8d8" : "#6a3028";
  oval(0, 0.4, 5.4, 4.2);
  ctx.fillStyle = flash ? "#e8e0c8" : "#8a4030";
  oval(1.6, -1.2, 3.2, 2.8);
  ctx.fillStyle = flash ? "#f0e8d8" : "#f09060";
  oval(2.6, -1.4, 1.6, 1.5);
  ctx.fillStyle = "#1a0a00";
  oval(2.9, -1.4, 0.7, 0.65);
}

function drawHuskFig(walk, flash) {
  const l = walk * 0.8;
  ctx.fillStyle = flash ? "#e8e0c8" : "#1a1612";
  oval(-5.2, 7.8 + l, 3.6, 3.4);
  oval(5, 8 - l, 3.6, 3.4);
  ctx.fillStyle = flash ? "#f0e8d8" : "#241e1a";
  oval(0, 1.2, 9.2, 8);
  ctx.fillStyle = flash ? "#d8d0b8" : "#3a3228";
  ctx.fillRect(-6, -1, 4.5, 2);
  ctx.fillRect(2, 3, 5, 2.2);
  ctx.fillRect(-1, -4, 2, 6);
  ctx.fillStyle = flash ? "#e8e0c8" : "#1a1612";
  oval(-7.8, 2.5, 2.8, 4.8);
  oval(8, 2.8, 2.8, 4.8);
  ctx.fillStyle = flash ? "#f0e8d8" : "#2e2820";
  oval(0.2, -6.6, 4.8, 3.4);
  ctx.fillStyle = flash ? "#e8e0c8" : "#c9a35a";
  oval(-1.4, -6.8, 1.2, 0.7);
  oval(1.8, -6.9, 1.2, 0.7);
  ctx.fillStyle = "#1a0a00";
  oval(-1.2, -6.8, 0.55, 0.35);
  oval(2, -6.9, 0.55, 0.35);
}

const ENEMY_DRAW = {
  crawler: drawCrawlerFig,
  runner: drawRunnerFig,
  brute: drawBruteFig,
  watcher: drawWatcherFig,
  mite: drawMiteFig,
  husk: drawHuskFig,
};

function drawEnemies() {
  for (const e of G.enemies) {
    const [x, y] = worldToScreen(e.x, e.y);
    const look = Math.atan2(G.player.y - e.y, G.player.x - e.x);
    const gait = e.kind === "runner" || e.kind === "mite" ? 16 : e.kind === "watcher" ? 5 : 9;
    const walk = Math.sin(G.t * gait + e.id);
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.beginPath();
    ctx.ellipse(x, y + e.r * 0.85, e.r * 0.95, e.r * 0.32, 0, 0, TAU);
    ctx.fill();
    ctx.save();
    ctx.translate(x, y + 1);
    ctx.scale((e.r / 10) * (Math.cos(look) < 0 ? -1 : 1), e.r / 10);
    (ENEMY_DRAW[e.kind] || drawCrawlerFig)(walk, e.hitFlash > 0);
    ctx.restore();
    if (e.hp < e.maxHp) {
      ctx.fillStyle = "#1a1010";
      ctx.fillRect(x - e.r, y - e.r - 8, e.r * 2, 3);
      ctx.fillStyle = "#c44a3a";
      ctx.fillRect(x - e.r, y - e.r - 8, e.r * 2 * Math.max(0, e.hp / e.maxHp), 3);
    }
  }
}

function drawRogue(walk) {
  const l = walk * 3.2;
  ctx.fillStyle = "#1a1612";
  oval(-3.2, 10.5 + l, 2.2, 3.4);
  oval(3.2, 10.5 - l, 2.2, 3.4);
  ctx.fillStyle = "#2c2824";
  ctx.beginPath();
  ctx.moveTo(-8, 2);
  ctx.lineTo(-6, 11);
  ctx.lineTo(6, 11);
  ctx.lineTo(8, 2);
  ctx.lineTo(5, -4);
  ctx.lineTo(-5, -4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#3a3530";
  oval(0, 1, 5.2, 6.2);
  ctx.fillStyle = "#c4a88a";
  oval(1.4, -6.2, 3.4, 3.8);
  ctx.fillStyle = "#1f1c18";
  ctx.beginPath();
  ctx.moveTo(-7, -4);
  ctx.quadraticCurveTo(-8, -14, 1, -16);
  ctx.lineTo(7, -7);
  ctx.lineTo(6, -3);
  ctx.lineTo(-5, -2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#e07030";
  oval(3.2, -6.4, 1.15, 1.05);
  ctx.fillStyle = "#1a0a00";
  oval(3.55, -6.4, 0.55, 0.5);
  ctx.fillStyle = "#d8c4a4";
  ctx.save();
  ctx.translate(6.5, 2);
  ctx.rotate(0.5);
  ctx.fillRect(-1, -7, 2, 9);
  ctx.fillStyle = "#8a8a8a";
  ctx.fillRect(-1.6, -10, 3.2, 4);
  ctx.restore();
}

function drawWarrior(walk) {
  const l = walk * 2.4;
  ctx.fillStyle = "#3a3028";
  oval(-3.6, 10.8 + l, 2.6, 3.2);
  oval(3.6, 10.8 - l, 2.6, 3.2);
  ctx.fillStyle = "#6a5848";
  oval(0, 2.5, 6.4, 7.4);
  ctx.fillStyle = "#5a4030";
  ctx.fillRect(-6, 0, 12, 3);
  ctx.fillStyle = "#8a8a8a";
  ctx.beginPath();
  ctx.moveTo(-7.5, 1);
  ctx.lineTo(-6, 8);
  ctx.lineTo(-3, 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#c9a07a";
  oval(1.2, -5.6, 3.6, 4);
  ctx.fillStyle = "#9a9a9a";
  oval(0.4, -8.2, 5.4, 4.4);
  ctx.fillRect(-1.1, -8, 2.2, 5.5);
  ctx.fillStyle = "#6a6a6a";
  oval(-2.2, -8.4, 1.1, 1.1);
  oval(3.2, -8.6, 1.1, 1.1);
  ctx.fillStyle = "#1a0a00";
  oval(3.1, -5.8, 1.05, 0.9);
  ctx.fillStyle = "#c9b089";
  oval(3.35, -5.85, 0.4, 0.35);
}

function drawWizard(walk) {
  const l = walk * 2.2;
  ctx.fillStyle = "#2a2a28";
  oval(-2.8, 11 + l, 2.1, 2.8);
  oval(2.8, 11 - l, 2.1, 2.8);
  ctx.fillStyle = "#3a3a38";
  ctx.beginPath();
  ctx.moveTo(-7.5, -1);
  ctx.lineTo(-9, 12);
  ctx.lineTo(9, 12);
  ctx.lineTo(7.5, -1);
  ctx.lineTo(3, -6);
  ctx.lineTo(-3, -6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#2e4a32";
  oval(-4, 6, 1.6, 2.2);
  oval(5, 3, 1.3, 1.8);
  ctx.fillStyle = "#9aaa9a";
  oval(1.2, -7.4, 3.3, 3.6);
  ctx.fillStyle = "#5a2a78";
  ctx.beginPath();
  ctx.moveTo(-9, -8);
  ctx.lineTo(-7, -10.5);
  ctx.lineTo(8, -10);
  ctx.lineTo(10, -7.2);
  ctx.lineTo(6, -7);
  ctx.lineTo(-6, -7.4);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-2, -10);
  ctx.lineTo(-8, -22);
  ctx.lineTo(5, -11);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#3a1848";
  ctx.fillRect(-3.5, -11.2, 8, 1.6);
  ctx.fillStyle = "#e8c36a";
  oval(2.9, -7.5, 1.15, 1.05);
  ctx.fillStyle = "#1a0a00";
  oval(3.15, -7.5, 0.5, 0.45);
  ctx.fillStyle = "#6a4a28";
  ctx.fillRect(7.2, -12, 1.8, 22);
  ctx.fillStyle = "#40c060";
  oval(8.1, -14.2, 2.4, 2.4);
  ctx.fillStyle = "#c8f0c0";
  oval(7.5, -14.8, 0.9, 0.9);
}

function drawPlayer() {
  const p = G.player;
  const flicker = p.iframes > 0 && Math.sin(G.t * 42) > 0;
  if (flicker) ctx.globalAlpha = 0.4;
  const [x, y] = worldToScreen(p.x, p.y);
  const bob = Math.sin(G.t * (p.moving ? 14 : 6)) * 1.4;
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.beginPath();
  ctx.ellipse(x, y + p.r + 1, p.r * 1.05, p.r * 0.34, 0, 0, TAU);
  ctx.fill();
  ctx.save();
  ctx.translate(x, y + bob + 1);
  ctx.scale((p.r / 11) * (Math.cos(p.facing) < 0 ? -1 : 1), p.r / 11);
  if (p.classId === "rogue") drawRogue(p.moving ? Math.sin(G.t * 14) : 0);
  else if (p.classId === "warrior") drawWarrior(p.moving ? Math.sin(G.t * 12) : 0);
  else drawWizard(p.moving ? Math.sin(G.t * 11) : 0);
  ctx.restore();
  ctx.globalAlpha = 1;

  if (p.weapon === "orbit") {
    const count = p.projectiles;
    const inner = Math.max(4, p.r * 0.35);
    const radius = 42 * p.area;
    for (let i = 0; i < count; i++) {
      const a = p.orbitAngle + (TAU * i) / count;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.fillStyle = p.accent;
      ctx.fillRect(inner, -2.5, radius - inner, 5);
      ctx.fillStyle = "#e8e0d0";
      ctx.fillRect(radius - 9, -3.5, 11, 7);
      ctx.restore();
    }
  }
}

function drawBullets() {
  for (const b of G.bullets) {
    const [x, y] = worldToScreen(b.x, b.y);
    if (b.kind === "spark") {
      const a = Math.atan2(b.vy, b.vx);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.fillStyle = "#e8c36a";
      ctx.fillRect(-5, -1.2, 10, 2.4);
      ctx.restore();
    } else if (b.kind === "missile") {
      ctx.fillStyle = "#9b74c4";
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "#e8d6ff";
      ctx.beginPath();
      ctx.arc(x, y, 2.2, 0, TAU);
      ctx.fill();
    } else {
      const a = Math.atan2(b.vy, b.vx);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.fillStyle = "#d8c4a4";
      ctx.fillRect(-8, -1.5, 14, 3);
      ctx.fillStyle = "#8a8a8a";
      ctx.fillRect(4, -1.5, 4, 3);
      ctx.restore();
    }
  }
}

function drawFx() {
  for (const q of G.particles) {
    const [x, y] = worldToScreen(q.x, q.y);
    ctx.globalAlpha = Math.max(0, q.life / q.max);
    ctx.fillStyle = q.color;
    ctx.beginPath();
    ctx.arc(x, y, q.r, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = "12px Cinzel, Palatino, serif";
  ctx.textAlign = "center";
  for (const f of G.floaters) {
    const [x, y] = worldToScreen(f.x, f.y);
    ctx.globalAlpha = Math.max(0, f.life / 0.7);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, x, y);
  }
  ctx.globalAlpha = 1;
}

function drawLight() {
  const p = G.player;
  const [x, y] = worldToScreen(p.x, p.y);
  const paid = window.__CRAWLER_EDITION === "paid";
  const warm = ctx.createRadialGradient(x, y, 0, x, y, paid ? 210 : 170);
  warm.addColorStop(0, paid ? "rgba(255,214,120,0.28)" : "rgba(255,170,70,0.12)");
  warm.addColorStop(paid ? 0.4 : 1, paid ? "rgba(255,150,40,0.08)" : "rgba(255,170,70,0)");
  if (paid) warm.addColorStop(1, "rgba(255,170,70,0)");
  ctx.fillStyle = warm;
  ctx.fillRect(0, 0, W, H);
  const g = ctx.createRadialGradient(x, y, 36, x, y, p.light);
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(0.62, "rgba(0,0,0,0.12)");
  g.addColorStop(1, "rgba(0,0,0,0.62)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  if (paid) {
    const flick = 2.1 + Math.sin(G.t * 9) * 0.45;
    ctx.fillStyle = "rgba(255,220,140,0.95)";
    ctx.beginPath();
    ctx.arc(x, y - 22, flick, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "rgba(255,120,40,0.35)";
    ctx.beginPath();
    ctx.arc(x, y - 22, flick + 3, 0, TAU);
    ctx.fill();
  }
}

function drawMinimap() {
  const map = G.map;
  const compact = W < 700 || H < 500;
  const size = compact ? 88 : 148;
  const pad = 10;
  const ox = W - size - pad;
  const oy = compact ? (W < 600 ? 86 : H - size - 16) : H - size - 48;
  ctx.fillStyle = "rgba(10,8,6,0.72)";
  ctx.fillRect(ox - 6, oy - 6, size + 12, size + 12);
  const sx = size / map.width;
  const sy = size / map.height;
  for (let ty = 0; ty < map.height; ty++) {
    for (let tx = 0; tx < map.width; tx++) {
      const t = map.get(tx, ty);
      if (t === TILE_WALL) continue;
      ctx.fillStyle = t === TILE_STAIRS ? "#c9a35a" : "#3a3228";
      ctx.fillRect(ox + tx * sx, oy + ty * sy, sx + 0.4, sy + 0.4);
    }
  }
  const px = ox + (G.player.x / TILE) * sx;
  const py = oy + (G.player.y / TILE) * sy;
  ctx.fillStyle = "#e8dcc8";
  ctx.beginPath();
  ctx.arc(px, py, 2.4, 0, TAU);
  ctx.fill();
}

function render() {
  try {
    ctx.fillStyle = "#080706";
    ctx.fillRect(0, 0, W, H);
    if (!G.map || !G.player) return;
    const shx = G.shake ? (Math.random() - 0.5) * G.shake : 0;
    const shy = G.shake ? (Math.random() - 0.5) * G.shake : 0;
    ctx.save();
    ctx.translate(shx, shy);
    drawTiles();
    drawPickups();
    drawGems();
    drawEnemies();
    drawPlayer();
    drawBullets();
    drawFx();
    ctx.restore();
    drawLight();
    drawMinimap();
  } catch (err) {
    log(String(err && err.message ? err.message : err));
  }
}

function clampCamera() {
  const maxX = G.map.width * TILE - W;
  const maxY = G.map.height * TILE - H;
  G.camX = Math.max(0, Math.min(maxX, G.camX));
  G.camY = Math.max(0, Math.min(maxY, G.camY));
}

function snapCamera() {
  if (!G.player || !G.map) return;
  G.camX = G.player.x - W / 2;
  G.camY = G.player.y - H / 2;
  clampCamera();
}

function updateCamera() {
  const p = G.player;
  G.camX += (p.x - W / 2 - G.camX) * 0.12;
  G.camY += (p.y - H / 2 - G.camY) * 0.12;
  clampCamera();
}

function update(dt) {
  if (G.mode !== "play") {
    if (G.map) render();
    return;
  }
  if (!playerIntact()) voidRun(true);
  auth(() => {
    G.t += dt;
    if (!G.flow || G.t - G.flowAt > 0.14) refreshFlow();
    updatePlayer(dt);
    fireWeapons(dt);
    updateEnemies(dt);
    updateBullets(dt);
    pruneDead(G.enemies);
    updateGems(dt);
    updatePickups();
    updateFx(dt);
    updateCamera();
    updateHud();
    if (Math.floor(G.t) === 45 && !G.whisper45) {
      G.whisper45 = true;
      log("It follows sound.");
    }
    if (Math.floor(G.t) === Math.floor(70 * D().eliteDelay) && !G.whisperMite) {
      G.whisperMite = true;
      log("Something smaller. Closer.");
    }
    if (Math.floor(G.t) === Math.floor(150 * D().eliteDelay) && !G.whisperHusk) {
      G.whisperHusk = true;
      log("It does not notice the knives.");
    }
  });
  render();
}

let last = performance.now();
function loop(now) {
  resize();
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  requestAnimationFrame(loop);
}

function onKey(e, down) {
  if (e.target && e.target.closest && e.target.closest("input, textarea")) {
    if (down && e.code === "Escape") e.target.blur();
    return;
  }
  if (down && ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)) {
    e.preventDefault();
  }
  if (down) keys.add(e.code);
  else keys.delete(e.code);
  if (!down) return;
  audio.unlock();

  if (e.code === "KeyM") {
    const muted = audio.toggleMute();
    log(muted ? "The dark goes quiet." : "The dark hums again.");
  }

  if (G.mode === "title" && (e.code === "Enter" || e.code === "Space")) {
    setMode("select");
    return;
  }
  if (G.mode === "title" && e.code === "KeyB") {
    board.openFrom("title");
    setMode("board");
    return;
  }
  if (G.mode === "board") {
    if (e.code === "Escape") setMode(board.cameFrom());
    if (e.code === "Digit1") board.pickTab("lantern");
    if (e.code === "Digit2") board.pickTab("candle");
    if (e.code === "Digit3") board.pickTab("black");
    return;
  }
  if (G.mode === "select") {
    if (e.code === "Digit1") pickClass("rogue");
    if (e.code === "Digit2") pickClass("warrior");
    if (e.code === "Digit3") pickClass("wizard");
    if (e.code === "Escape") setMode("title");
    return;
  }
  if (G.mode === "difficulty") {
    if (e.code === "Digit1") startRun(G.classId, "lantern");
    if (e.code === "Digit2") startRun(G.classId, "candle");
    if (e.code === "Digit3") startRun(G.classId, "black");
    if (e.code === "Escape") setMode("select");
    return;
  }
  if (G.mode === "levelup") {
    const i = { Digit1: 0, Digit2: 1, Digit3: 2 }[e.code];
    if (i != null && G.choices[i]) applyUpgrade(G.choices[i].id);
    return;
  }
  if (G.mode === "pause") {
    if (e.code === "Escape" || e.code === "Enter") setMode("play");
    return;
  }
  if (G.mode === "dead") {
    if (e.code === "Enter") startRun(G.classId, G.difficulty);
    if (e.code === "Escape") setMode("title");
    return;
  }
  if (G.mode === "play" && e.code === "Escape") setMode("pause");
}

function onPointerDown(e) {
  audio.unlock();
  if (G.mode !== "play") return;
  if (e.pointerType === "mouse") return;
  if (e.target.closest("button")) return;
  if (stick.active) return;
  stick.active = true;
  stick.id = e.pointerId;
  stick.ox = e.clientX;
  stick.oy = e.clientY;
  stick.dx = 0;
  stick.dy = 0;
  ui.stick.style.left = `${stick.ox}px`;
  ui.stick.style.top = `${stick.oy}px`;
  ui.knob.style.transform = "";
  show(ui.stick);
  try {
    e.target.setPointerCapture(e.pointerId);
  } catch {
    /* some targets cannot capture */
  }
  e.preventDefault();
}

function onPointerMove(e) {
  if (!stick.active || e.pointerId !== stick.id) return;
  const max = 56;
  let dx = e.clientX - stick.ox;
  let dy = e.clientY - stick.oy;
  const m = Math.hypot(dx, dy);
  if (m > max) {
    dx = (dx / m) * max;
    dy = (dy / m) * max;
  }
  stick.dx = Math.abs(dx / max) < 0.12 ? 0 : dx / max;
  stick.dy = Math.abs(dy / max) < 0.12 ? 0 : dy / max;
  ui.knob.style.transform = `translate(${dx}px, ${dy}px)`;
  e.preventDefault();
}

function onPointerUp(e) {
  if (!stick.active || e.pointerId !== stick.id) return;
  endStick();
}

window.addEventListener("keydown", (e) => onKey(e, true), { passive: false });
window.addEventListener("keyup", (e) => onKey(e, false));
window.addEventListener("resize", resize);
window.visualViewport?.addEventListener("resize", resize);
window.addEventListener("pointerdown", onPointerDown, { passive: false });
window.addEventListener("pointermove", onPointerMove, { passive: false });
window.addEventListener("pointerup", onPointerUp);
window.addEventListener("pointercancel", onPointerUp);
window.addEventListener("contextmenu", (e) => e.preventDefault());

const board = bindBoard({
  getDifficulty: () => G.difficulty || store.get(DIFF_KEY) || "candle",
  className: (id) => (CLASSES[id] ? CLASSES[id].name : id),
});

document.getElementById("btn-descend").addEventListener("click", () => {
  audio.unlock();
  setMode("select");
});
document.getElementById("btn-board").addEventListener("click", () => {
  audio.unlock();
  board.openFrom("title");
  setMode("board");
});
document.getElementById("btn-board-close").addEventListener("click", () => setMode(board.cameFrom()));
document.getElementById("btn-dead-board").addEventListener("click", () => {
  board.openFrom("dead");
  setMode("board");
});
function pickClass(classId) {
  G.classId = classId;
  setMode("difficulty");
}

document.querySelectorAll(".card").forEach((btn) => {
  btn.addEventListener("click", () => {
    audio.unlock();
    pickClass(btn.dataset.class);
  });
});
document.querySelectorAll(".diff-card").forEach((btn) => {
  btn.addEventListener("click", () => {
    audio.unlock();
    startRun(G.classId, btn.dataset.diff);
  });
});
ui.choices.addEventListener("click", (e) => {
  const btn = e.target.closest(".choice");
  if (!btn) return;
  const i = Number(btn.dataset.i);
  if (G.choices[i]) applyUpgrade(G.choices[i].id);
});
document.getElementById("btn-resume").addEventListener("click", () => setMode("play"));
document.getElementById("btn-title").addEventListener("click", () => setMode("title"));
document.getElementById("btn-retry").addEventListener("click", () => startRun(G.classId, G.difficulty));
document.getElementById("btn-dead-title").addEventListener("click", () => setMode("title"));
ui.pauseBtn.addEventListener("click", () => {
  audio.unlock();
  if (G.mode === "play") setMode("pause");
});
ui.muteBtn.addEventListener("click", () => {
  audio.unlock();
  const muted = audio.toggleMute();
  ui.muteBtn.textContent = muted ? "Unmute" : "Mute";
  log(muted ? "The dark goes quiet." : "The dark hums again.");
});

refreshChrome();
window.matchMedia("(pointer: coarse)").addEventListener("change", refreshChrome);
if (window.__CRAWLER_STORE) {
  document.querySelectorAll("[data-portal]").forEach((el) => el.remove());
}

function onHiddenChange(hidden) {
  if (hidden) {
    if (G.mode === "play") setMode("pause");
    audio.suspend();
  } else if (G.mode !== "pause") {
    audio.resume();
  }
}
document.addEventListener("visibilitychange", () => onHiddenChange(document.hidden));

function handleBack() {
  if (G.mode === "levelup") return true;
  if (G.mode === "play") {
    setMode("pause");
    return true;
  }
  if (G.mode === "pause") {
    setMode("title");
    return true;
  }
  if (G.mode === "board") {
    setMode(board.cameFrom());
    return true;
  }
  if (G.mode === "difficulty") {
    setMode("select");
    return true;
  }
  if (G.mode === "select" || G.mode === "dead") {
    setMode("title");
    return true;
  }
  return false;
}

// Entry points for the native shell (menu items, scene lifecycle).
window.__crawlerBack = handleBack;
window.__crawlerSetHidden = onHiddenChange;
window.__crawlerPause = () => {
  if (G.mode === "play") setMode("pause");
};
window.__crawlerMute = () => {
  const muted = audio.toggleMute();
  refreshChrome();
  log(muted ? "The dark goes quiet." : "The dark hums again.");
  return muted;
};

let backArmed = false;
function armBack() {
  if (backArmed) return;
  history.pushState({ crawler: 1 }, "");
  backArmed = true;
}
window.addEventListener("popstate", () => {
  backArmed = false;
  if (handleBack()) armBack();
});
armBack();
resize();
const boot = location.hash.slice(1);
if (boot === "select") setMode("select");
if (boot === "difficulty") setMode("difficulty");
if (boot.startsWith("play")) {
  const parts = boot.split("/");
  const id = parts[1] || "rogue";
  const diff = parts[2] || store.get(DIFF_KEY) || "candle";
  G.difficulty = DIFFICULTIES[diff] ? diff : "candle";
  startRun(CLASSES[id] ? id : "rogue", G.difficulty);
}
requestAnimationFrame(loop);
