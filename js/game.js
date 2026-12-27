import { insideRing, countBanishKill, banishGoal, drawSignals, crystalStatus, markedDamage } from "./keeper-ring.js";
import { stormResult, drawStorm } from "./storm-fx.js";
import { buildSummary, newBuild, milestone, cappedPool, levelPool, takeRank, escapeCards, castPath, advancePath, stunAround, inField, holdHeart, escapeGoal, drawPath } from "./paths.js";
import {dealGifts,elitePack,reinforcements} from "./branches.js";
import { Enemy } from "./enemy.js";
import { steer } from "./steering.js";
import { weakenedHit, poison, tickPoison, spreadPoison, drawPoison, poisonChoices } from "./poison.js";
import { canAddProjectile, chillPerMote, moteDamage, motePercent, grantCrown } from "./motes.js";
import { weapons, attackRate, sweep, throwAxe, advanceAxe, drawSteel } from "./warrior.js";
import { startCharge, advanceCharge, drawCharge, chargePreview, drawAim } from "./charge.js";
import { bash, bashRadius, guardFactor, shieldChoices } from "./shield.js";
import { frostChoices, castNova, freeze, chill, moteChill, frozenDeath, drawStacks, drawFrost, drawIce } from "./frost.js";
import { newRun, event as track, recordHit, offer, choose, snapshot, historyStore } from "./playtest.js";
import { bindJournal } from "./journal.js";
import { shadowChoices, shadowValue, smokeStun } from "./shadow.js";
import { TILE, TILE_WALL, TILE_STAIRS, buildFlowField } from "./map.js";
import { createAudio } from "./audio.js";
import { native } from "./native.js";
import { makeStronghold, markCleared, waveSpots } from "./stronghold.js";
import { makeFloor, roomAt, REQUIRED } from "./heist-map.js";
import { awaken, nextEnemy, pursue, ambushTile } from "./pursuit.js";
import { drawRelics, drawRadar, drawKeeper, drawLoot } from "./heist-art.js";

const TAU = Math.PI * 2;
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

const standalone = /\/(sword|axes|axes8)\.html$/.test(location.pathname || "");
const requested = standalone ? document.documentElement.dataset.weapon :
  new URLSearchParams(location.search).get("weapon");
const trialId = Object.hasOwn(weapons, requested) ? requested : "axes8";
const revised = trialId === "axes8";
const stackTrial = !standalone && !requested;
const poisonTrial = stackTrial && !location.pathname?.endsWith("/motes12.html");
const weakening = poisonTrial && !location.pathname?.endsWith("/poison13.html");
const stronghold = weakening && !location.pathname?.endsWith("/poison14.html");
const directTrial = stronghold && !location.pathname?.endsWith("/stronghold15.html");
const branches = directTrial && !location.pathname?.endsWith("/pursuit16.html");
const holdTrial = branches && !location.pathname?.endsWith("/treasure17.html");
const wings = holdTrial && !location.pathname?.endsWith("/hold18.html");
const chargeTrial = wings && !location.pathname?.endsWith("/halls19.html");
const aimTrial = chargeTrial && !location.pathname?.endsWith("/charge20.html");
const twinTrial = aimTrial && !location.pathname?.endsWith("/aim21.html");
const iceTrial = twinTrial && !location.pathname?.endsWith("/twin22.html");
const halfTrial = iceTrial && !location.pathname?.endsWith("/ice23.html");
const novaTrial = halfTrial && !location.pathname?.endsWith("/half24.html");
const taperTrial = novaTrial && !location.pathname?.endsWith("/nova25.html");
const pairTrial = taperTrial && !location.pathname?.endsWith("/taper26.html");
const capTrial = pairTrial && !location.pathname?.endsWith("/pair27.html");
const pathTrial = capTrial && !location.pathname?.endsWith("/cap28.html");
const dualTrial = pathTrial && !location.pathname?.endsWith("/paths29.html");
const ringTrial = dualTrial && !location.pathname?.endsWith("/twin30.html");
const prototype = ringTrial ? 31 : dualTrial ? 30 : pathTrial ? 29 : capTrial ? 28 : pairTrial ? 27 : taperTrial ? 26 : novaTrial ? 25 : halfTrial ? 24 : iceTrial ? 23 : twinTrial ? 22 : aimTrial ? 21 : chargeTrial ? 20 : wings ? 19 : holdTrial ? 18 : branches ? 17 : directTrial ? 16 : stronghold ? 15 : weakening ? 14 : poisonTrial ? 13 : stackTrial ? 12 : revised ? 8 : 7;
document.getElementById("version").textContent = prototype;
const trial = weapons[trialId];
if (wings) document.getElementById("heart-action").textContent = "Stop and press E or tap Steal Heart at the";
document.getElementById("trial").textContent = ringTrial ? "Keeper’s Ring" : dualTrial ? "Twin Thunder" : pathTrial ? "Paths of the Heart" : capTrial ? "Five Motes" : pairTrial ? "Chilling Pair" : taperTrial ? "Tapered Motes" : novaTrial ? "Nova Ice" : halfTrial ? "Half Chill" : iceTrial ? "Heavy Footing" : twinTrial ? "Twin Motes" : aimTrial ? "Aim and Charge" : chargeTrial ? "Shield Charge" : wings ? "Divided Halls" : holdTrial ? "Hold the Line" : branches ? "Treasure Branches" : directTrial ? "Direct Pursuit" : stronghold ? "The Stronghold" : weakening ? "Weakening Poison" : poisonTrial ? "Poisoned Knives" : stackTrial ? "Homing Motes" : trial.name;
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
    speed: 135,
    r: 13,
    color: "#6a5844",
    accent: "#c9b089",
    weapon: trialId,
    cooldown: trial.cooldown,
    damage: 13,
    projectiles: 1,
    armor: revised ? 0.2 : 0.3,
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
    damage: stackTrial ? 12.8 : 16,
    projectiles: twinTrial ? 2 : 1,
  },
};

const UPGRADES = [
  { id: "damage", name: "Sharper", desc: "Wounds open wider. +25% damage." },
  { id: "haste", name: "Faster Hands", desc: "The work comes quicker. +18% attack speed." },
  { id: "boots", name: "Quiet Boots", desc: "The floor complains less. +14% move speed." },
  { id: "vital", name: "Second Wind", desc: "+25 max HP. A little of it now." },
  ...(holdTrial ? [] : [{ id: "pierce", name: "Through", desc: "Projectiles pass through one more body." }]),
  { id: "ricochet", name: "Ricochet", desc: "A knife or mote may bounce. Warrior hits can throw sparks." },
  { id: "multi", name: "Another", desc: "One more knife or mote." },
  { id: "area", name: "Reach", desc: "Extend attack reach by 22%." },
  { id: "armor", name: "Hide", desc: "The dark takes a smaller bite. +15% resist." },
];

function harden(o) {
  if (!o || typeof o !== "object" || Object.isFrozen(o)) return o;
  Object.freeze(o);
  for (const v of Object.values(o)) harden(v);
  return o;
}
harden(DIFFICULTIES);
harden(CLASSES);
harden(UPGRADES);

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
  levelup: document.getElementById("levelup"),
  pause: document.getElementById("pause"),
  dead: document.getElementById("dead"),
  step: document.getElementById("step"),
  steal: document.getElementById("steal"),
  objective: document.getElementById("objective"),
  waves: document.getElementById("waves"),
  result: document.getElementById("result"),
  milestone: document.getElementById("milestone"),
  room: document.getElementById("room"),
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
  pauseBtn: document.getElementById("btn-pause"),
  stick: document.getElementById("stick"),
  knob: document.getElementById("stick-knob"),
  muteBtn: document.getElementById("btn-mute"),
  levelFine: document.getElementById("level-fine"),
};

const G = {
  mode: "title",
  classId: twinTrial ? "wizard" : chargeTrial ? "warrior" : poisonTrial ? "rogue" : stackTrial ? "wizard" : "warrior",
  fields: [],
  bashFx: null,
  charging: null,
  aim: null,
  focus: 0,
  difficulty: "candle",
  t: 0,
  floor: 1,
  kills: 0,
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
  noteT: 0,
  flow: null,
  flowAt: -1,
  choices: [],
  waves: [],
  count: 0,
  channel: 0,
  stealing: false,
  target: null,
  escaping: false,
  keeper: null,
  decoy: null,
  cooldown: 0,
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
    "armor",
    "light",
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

function pruneDead(list) {
  let w = 0;
  for (let i = 0; i < list.length; i++) {
    if (!list[i].dead) list[w++] = list[i];
  }
  list.length = w;
}

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, Number(window.__CRAWLER_DPR_CAP) || 2);
  const vv = window.visualViewport;
  W = Math.max(1, (vv && vv.width) || window.innerWidth || document.documentElement.clientWidth || 1280);
  H = Math.max(1, (vv && vv.height) || window.innerHeight || document.documentElement.clientHeight || 800);
  const bw = Math.floor(W * dpr);
  const bh = Math.floor(H * dpr);
  if (canvas.width !== bw || canvas.height !== bh) {
    snapCamera();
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

let run = null;
const journalHistory = historyStore(() => localStorage, prototype);
const journal = bindJournal(journalHistory, () => run && snapshot(run, G, "Playing"), prototype);

function saveRun(outcome) {
  if (!run) return;
  journalHistory.add(snapshot(run, G, outcome));
  run = null;
}

window.addEventListener("pagehide", () => {
  if (run) journalHistory.add(snapshot(run, G, "Interrupted"));
});

function setMode(mode) {
  if (mode === "title") saveRun("Abandoned");
  if(mode!=="play") G.aim=null;
  G.mode = mode;
  if (mode !== "play") hide(ui.milestone);
  if (mode !== "play") {
    endStick();
  }
  native.keepAwake(mode === "play" || mode === "levelup");
  if (mode === "pause") audio.suspend();
  else if (mode === "play" && !document.hidden) audio.resume();
  hide(ui.title);
  hide(ui.levelup);
  hide(ui.pause);
  hide(ui.dead);
  hide(ui.pauseBtn);
  if (mode === "title") {
    hide(ui.hud);
    show(ui.title);
  } else if (mode === "play") {
    show(ui.hud);
    show(ui.pauseBtn);
  } else if (mode === "levelup") {
    show(ui.hud);
    show(ui.levelup);
  } else if (mode === "pause") {
    show(ui.hud);
    if (G.player.build) {
      document.querySelector("#pause .tagline").textContent=buildSummary(G.player.build);
    }
    show(ui.pause);
    if (ui.muteBtn) ui.muteBtn.textContent = audio.muted ? "Unmute" : "Mute";
  } else if (mode === "dead") {
    show(ui.hud);
    show(ui.dead);
  }
}

function log(msg) {
  ui.log.textContent = msg;
  G.noteT = 3;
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

function skillName() {
  return G.classId === "warrior" ? (chargeTrial ? "Shield Charge" : "Shield Bash") : G.classId === "wizard" ? "Frost Nova" : "Shadow Step";
}

function selectHero(id) {
  G.classId = id;
  const wizard = id === "wizard";
  document.querySelectorAll("[data-hero]").forEach(btn => btn.setAttribute("aria-pressed", String(btn.dataset.hero === id)));
  document.getElementById("wizard-art").classList.toggle("hidden", !wizard);
  document.getElementById("rogue-art").classList.toggle("hidden", id !== "rogue");
  document.getElementById("warrior-art").classList.toggle("hidden", id !== "warrior");
  document.getElementById("weapon-copy").textContent = id === "warrior" ? trial.copy : wizard ? (capTrial ? "Only the first two motes Chill. Add two with Another and one with the Crown." : pairTrial ? "Only the first two motes apply Chill. Extra motes deal damage only." : twinTrial ? "Fire two motes. The second deals 60% damage. Both apply full Chill." : stackTrial ? "Motes slow foes. Freeze most foes in 3 hits, Brutes in 4 and Husks in 5." : "Motes seek enemies.") :
    weakening ? "Knives poison for 3s. Each green drop cuts enemy damage by 10%, up to 30%." :
    poisonTrial ? "Knives poison foes for 3s. Green drops show up to three stacks." : "Knives fire automatically.";
  document.getElementById("touch-skill").textContent = skillName();
  const hold=aimTrial && id==="warrior";
  document.getElementById("keyboard-verb").textContent=hold?"Hold":"Press";
  document.getElementById("touch-verb").textContent=hold?"Hold":"Tap";
  document.getElementById("skill-copy").textContent = id === "warrior" ?
    aimTrial ? "to aim with movement. Release to charge. Center your aim to cancel." :
    chargeTrial ? "while moving to charge six tiles. Hit and stun foes for 2s. Walls stop you." :
    "to bash nearby foes. Stun for 2s and take half damage for 3s." : wizard ?
    stackTrial ? "to cast Frost Nova. Only Nova freezes bosses and guardians. It bypasses the 2s thaw protection." : "to cast Frost Nova. Freeze nearby foes for 3s and slow the outer ring for 5s." :
    weakening ? "to leave a decoy and sprint. Use it again to dismiss the decoy and resume throwing knives." :
    "to use Shadow Step. Leave a decoy and sprint for 3 seconds.";
}

function startRun(seed, classId = G.classId) {
  selectHero(classId);
  G.fields = [];
  G.bashFx = G.charging = G.aim = null;
  G.focus=focusSeconds;
  ui.step.classList.toggle("ice", classId === "wizard");
  document.getElementById("end-class").textContent = "The " + CLASSES[classId].name;
  const alternate = trialId === "axes" ? "sword" : "axes";
  const swapWeapon = document.getElementById("btn-weapon");
  swapWeapon.hidden = stackTrial;
  swapWeapon.textContent = "Same map · " + (revised ? "Original axes" : weapons[alternate].name);
  swapWeapon.onclick = () => {
    location.href = standalone ? alternate + ".html?seed=" + G.map.seed :
      "?weapon=" + alternate + "&seed=" + G.map.seed;
  };
  const others = Object.keys(CLASSES).filter(id => id !== classId);
  ["btn-swap", "btn-alt"].forEach((id,i) => {
    const button = document.getElementById(id);
    button.textContent = "Same map · " + CLASSES[others[i]].name;
    button.onclick = () => startRun(G.map.seed, others[i]);
  });
  G.difficulty = "lantern";
  G.nextId = 1;
  G.count = G.cooldown = G.channel = G.shake = 0;
  G.escaping = false;
  G.keeper = null;
  G.target = G.decoy = null;
  G.stealing = false;
  G.waves = [];
  keys.clear();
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
    assassin: false,
    volleys: 0,
    stackFrost: stackTrial && classId === "wizard", coldSnap: 0,
    novaIceOnly: novaTrial,
    cappedMotes: capTrial && classId === "wizard",
    crownMote: false,
    bonusChill: pairTrial ? 0 : halfTrial ? 0.5 : 1,
    diminishingMotes: taperTrial && classId === "wizard",
    frostStats: {motes:0, chain:0, kills:0, icePatches:0},
    deepFreeze: 0, shatter: 0, permafrost: 0, chainFrost: 0,
    poisonKnives: poisonTrial && classId === "rogue",
    venom: 0, contagion: 0, nightshade: 0,
    poisonStats: {kills:0,spread:0,stepDamage:0},
    shadowKnives: 0,
    vanish: 0,
    smoke: 0,
    armor: spec.armor || 0,
    light: d.light,
    facing: 0,
    moving: false,
    iframes: 0,
    xp: 0,
    xpNeed: 6,
    level: 1,
    quake: 0, iron: 0, slam: 0, rush: 0, sparkAt: -1,
    guardUntil: 0, immuneUntil: 0,
    slash: null, axes: [],
    pendingLevels: 0,
    build: pathTrial ? newBuild(dualTrial,ringTrial) : null,
  };
  lockPlayer(p);
  Object.seal(p);
  auth(() => {
    G.t = 0;
    G.floor = 1;
    G.kills = 0;
    G.player = p;
  });
  buildFloor(seed);
  run = newRun(G, prototype);
  if (wings) run.layout = {
    gate: G.map.spawn, heart: G.map.stairs, crossing: G.map.crossing,
    escapeTiles: G.map.home.dist[G.map.stairs.y*G.map.width+G.map.stairs.x],
  };
  run.trial = ringTrial ? "keepers-ring" : dualTrial ? "twin-thunder" : pathTrial ? "paths-of-the-heart" : capTrial ? "five-motes" : pairTrial ? "chilling-pair" : taperTrial ? "tapered-motes" : novaTrial ? "nova-ice" : halfTrial ? "half-chill" : iceTrial ? "heavy-footing" : twinTrial ? "twin-motes" : aimTrial ? "aim" : chargeTrial ? "charge" : wings ? "wings" : holdTrial ? "hold-the-line" : branches ? "branches" : directTrial ? "pursuit" : stronghold ? "stronghold" : weakening ? "weakening" : poisonTrial ? "poison" : stackTrial ? "motes" : trialId;
  setMode("play");
  log(wings ? "Find the nearby Treasury · Four crystals unlock the Heart" : branches ? "Treasury east · Four optional class chests" : "The guards are listening.");
  audio.descend();
  native.haptic("descend");
  resize();
  snapCamera();
  updateHud();
  render();
}

function buildFloor(seed) {
  G.map = stronghold ? makeStronghold(seed,branches,wings) : makeFloor(seed);
  G.map.trail = new Set();
  G.map.home = buildFlowField(G.map, G.map.spawn.x, G.map.spawn.y);
  document.getElementById("layout").textContent = "Dungeon " + G.map.seed;
  if (aimTrial && G.classId==="warrior") document.querySelector("#pause .tagline").textContent =
    "Hold Space or the charge button. Aim with movement, then release to charge. Let go of movement first to cancel. The gold ring gives 1.5 seconds of slow motion per charge.";
  else if (wings) document.querySelector("#pause .tagline").textContent =
    "An elite guards the crossing. You can slip past or slay the leader for the chest. Four crystals unlock the Heart. Stop on it and press E or tap Steal Heart. Follow your gold trail home.";
  else if (branches) document.querySelector("#pause .tagline").textContent =
    "Four optional chests favor class gifts. Defeat gold-marked leaders to unlock three of them. Every two crystals strengthen unexplored rooms. Four unlock the Heart. Follow your gold trail home.";
  else if (G.map.large) document.querySelector("#pause .tagline").textContent =
    "Teal rooms are cleared. Hordes can still follow you inside. Four crystals unlock the Heart. Follow your gold trail home.";
  Object.assign(G.player, G.map.entrance);
  G.enemies = [];
  G.bullets = [];
  G.gems = [];
  G.particles = [];
  G.floaters = [];
  G.pickups = [{ kind: "note", ...G.map.note, r: 8 }];
  if (G.map.large) G.pickups.push(...G.map.vials);
  G.flow = null;
  for (const resident of G.map.residents) spawnEnemy(resident.kind, resident, true);
}

function xpNeeded(level) {
  return Math.floor(6 * Math.pow(level, 1.32));
}

function gainXp(amount) {
  const p = G.player;
  const earned = amount * D().xpMul;
  p.xp += earned;
  showLoot("XP", earned, "#86e0ff");
  while (p.xp >= p.xpNeed) {
    p.xp -= p.xpNeed;
    p.level += 1;
    p.xpNeed = xpNeeded(p.level);
    p.pendingLevels += 1;
  }
  if (p.pendingLevels > 0 && G.mode === "play") openLevelUp();
}

function openLevelUp(treasure = false) {
  const level = G.player.level - G.player.pendingLevels + 1;
  const opening = G.target?.chest && G.channel > 0;
  document.getElementById("gift-source").textContent = treasure ? (branches ? "Treasure · " + CLASSES[G.classId].name : "Treasure chest opened") :
    `Level up · ${level}` + (opening ? " · Chest still opening" : "");
  audio.level();
  native.haptic("level");
  const wizard = G.classId === "wizard";
  const warrior = G.classId === "warrior";
  const pool = warrior ? UPGRADES.filter(c => revised || c.id !== "pierce").concat(shieldChoices(G.player,chargeTrial))
    : UPGRADES.filter(c => c.id !== "multi" || canAddProjectile(G.player)).concat(wizard ? frostChoices(G.player) : shadowChoices(G.player));
  if (G.classId === "rogue" && !G.player.assassin) pool.push({id: "assassin", name: "Assassin",
    desc: "After Shadow Step ends, your next three volleys deal triple damage."});
  if (G.player.poisonKnives) pool.push(...poisonChoices(G.player));
  if (warrior && revised) {
    // Replace individual cards without mutating the shared, frozen upgrade definitions.
    for (const [i,c] of pool.entries()) {
      if (c.id === "multi") pool[i] = {...c,desc:"Add 40% of the base throw rate."};
      if (c.id === "pierce") pool[i] = {...c,desc:`Hit up to ${4+G.player.pierce} foes in each direction.`};
    }
  }
  if (wizard && stackTrial) {
    for (const [i,c] of pool.entries()) {
      if (c.id === "multi") pool[i] = {...c,desc:halfTrial ? `Fire ${G.player.projectiles+1} motes. The new mote deals ${motePercent(G.player.projectiles+1, G.player.diminishingMotes)}% damage and ${pairTrial ? "applies no Chill" : "adds half a Chill stack"}.` : `Fire ${G.player.projectiles+1} motes. Extra motes deal 60% damage and apply full Chill.`};
      if (c.id === "pierce") pool[i] = {...c,desc:"Hit one more foe. Each successive hit deals 30% less damage and applies full Chill."};
    }
  }
  const build=G.player.build;
  const special=build && !treasure && milestone(build,level);
  const eligible=build ? cappedPool(build,pool) : pool;
  const available=build && !treasure ? levelPool(eligible,run.gifts.at(-1)) : eligible;
  const choices=special ? special.cards : dealGifts(available,UPGRADES,branches && treasure);
  showChoices(choices,treasure,special);
}

function showChoices(choices,treasure,special) {
  const wizard=G.classId==="wizard", warrior=G.classId==="warrior";
  if (G.player.build) updateHud();
  if (G.player.build) G.player.build.slot=special?.slot || null;
  ui.levelup.querySelector("h2").textContent=special?.title || "Choose a gift";
  G.choices=choices;
  offer(run,G,treasure);
  if (special) run.gifts.at(-1).source=special.slot==="escape" ? "Heart" : special.title;
  ui.choices.innerHTML = choices
    .map(
      (c, i) => `
      <button class="choice" type="button" data-i="${i}">
        <span class="key">${i + 1}</span>
        <h3>${c.name}${c.rank ? " · " + c.rank : ""}${c.limit ? "/" + c.limit : ""}</h3>
        <p>${warrior && !revised && c.id === "multi" ? `Make ${G.player.projectiles + 1} evenly spaced ${trialId === "axes" ? "throws" : "sweeps"} per cycle.` : wizard && !stackTrial && c.id === "multi" ? `Fire ${G.player.projectiles + 1} homing motes per volley.` : c.desc}</p>
      </button>`
    )
    .join("");
  setMode("levelup");
}

function applyUpgrade(id) {
  const p = G.player;
  if (id === "multi" && !canAddProjectile(p)) return;
  const b=p.build;
  if (b?.slot && !G.choices.some(c=>c.id===id)) return;
  if (b && !takeRank(b,id)) return;
  choose(run, id);
  if (b?.slot) {
    const slot=b.slot;
    b[slot]=id;
    b.slot=null;
    track(run,G,"Choice",{slot,id});
    if (slot==="escape") {
      auth(()=>beginEscape(G.map.heart));
      setMode("play");
      updateHud();
      return;
    }
  }
  auth(() => {
    switch (id) {
      case "assassin":
        p.assassin = true;
        break;
      case "damage":
        if (b) p.dmgMul += 0.25; else p.dmgMul *= 1.25;
        break;
      case "haste":
        if (b) p.atkSpd += 0.18; else p.atkSpd *= 1.18;
        break;
      case "boots":
        if (b) p.speed += CLASSES[p.classId].speed*0.14; else p.speed *= 1.14;
        break;
      case "vital":
        p.maxHp += 25;
        heal(25, "Second Wind");
        break;
      case "nightshade":
      case "coldSnap":
      case "chainFrost":
        p[id] = 1;
        break;
      case "deepFreeze":
      case "shatter":
      case "quake":
      case "iron":
      case "slam":
      case "rush":
      case "permafrost":
      case "venom":
      case "contagion":
      case "shadowKnives":
      case "vanish":
      case "smoke":
        p[id] = Math.min(3, p[id] + 1);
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
        if (b) p.area += 0.22; else p.area *= 1.22;
        break;
      case "armor":
        p.armor = Math.min(0.65, p.armor + 0.15);
        break;
    }
  });
  p.pendingLevels = Math.max(0, p.pendingLevels - 1);
  if (p.pendingLevels > 0) openLevelUp();
  else setMode("play");
}

function visible(a, b) {
  const samples = Math.ceil(Math.sqrt(dist2(a, b)) / 8);
  for (let i = 1; i < samples; i++) {
    const x = a.x + (b.x - a.x) * i / samples;
    const y = a.y + (b.y - a.y) * i / samples;
    if (!G.map.isWalkable(Math.floor(x / TILE), Math.floor(y / TILE))) return false;
  }
  return true;
}

function spawnEnemy(kind, at, resident = false) {
  G.enemies.push(new Enemy(kind, at, {
    id: G.nextId++, map: G.map, resident, escaping: G.escaping, directTrial, holdTrial,
  }));
}

function reinforce(wave) {
  if (G.enemies.length >= 100) return;
  if (wave.end === Infinity && wave.spawned % 3 === 0) {
    const point = ambushTile(G.map, G.map.home, G.player);
    if (point) {
      wave.spawned++;
      spawnEnemy("watcher", { ...point, intercept: true });
      spawnBurst(point.x, point.y, "#ff9e63", 16);
      return;
    }
  }
  const spots = G.map.large && !G.escaping ? waveSpots(G.map,G.flow) : G.map.floors.filter(({x,y}) => {
    const d = G.flow.dist[y * G.map.width + x];
    return d >= 6 && d <= 10;
  });
  if (!spots.length) return;
  const tile = spots[Math.floor(Math.random() * spots.length)];
  const pos = { x: G.map.worldX(tile.x), y: G.map.worldY(tile.y) };
  if (wave.end !== Infinity) pos.rank = wave.rank;
  spawnEnemy(nextEnemy(wave), pos);
  spawnBurst(pos.x, pos.y, "#d36446", 5);
}

function dismissDecoy() {
  const origin = G.decoy;
  G.decoy = null;
  if (G.player.assassin) G.player.volleys = 3;
  if (!G.player.smoke) return;
  const seconds = shadowValue("smoke", G.player.smoke);
  for (const enemy of G.enemies) {
    if (visible(origin, enemy)) smokeStun(enemy, origin, G.t, seconds);
  }
  if (G.keeper && visible(origin, G.keeper)) smokeStun(G.keeper, origin, G.t, seconds, true);
  spawnBurst(origin.x, origin.y, "#c0b2ff", 55, 225);
  floater(origin.x, origin.y - 22, "Smoke Bomb", "#dfd5ff");
  audio.hit();
}

function triggerPath() {
  if (!G.player.build?.path) return;
  const result=castPath(G,visible);
  track(run,G,"Path skill",{path:G.player.build.path,...result});
}

function activateSkill() {
  if (G.mode !== "play") return;
  // Dismissal is available even while the original cast is recharging.
  if (weakening && G.decoy) {
    track(run, G, "Dismiss decoy", { remaining: G.decoy.life });
    dismissDecoy();
    auth(() => { G.player.cd = 0; });
    return;
  }
  if (G.cooldown > 0) return;
  if (G.classId === "rogue") return shadowStep();
  if (G.classId === "warrior") return auth(chargeTrial ? shieldCharge : shieldBash);
  triggerPath();
  const hits = castNova(G, visible);
  G.cooldown = G.escaping ? 7 : 20;
  track(run, G, "Frost Nova", hits);
  spawnBurst(G.player.x, G.player.y, "#b4edff", 48, 370);
  audio.frost();
  log(`Frost Nova · ${hits.frozen} frozen · ${hits.slowed} slowed`);
}

const focusSeconds=1.5;
function usesAim() {
  return aimTrial && G.classId==="warrior";
}

function beginAim(owner) {
  if(G.mode!=="play" || G.aim || G.charging) return;
  if(G.cooldown>0) return log("Shield Charge ready in "+Math.ceil(G.cooldown)+"s");
  G.aim={owner,elapsed:0};
}

function currentAim() {
  const {ax,ay}=movementInput();
  return chargePreview(G,ax,ay);
}

function releaseAim(owner) {
  if(G.aim?.owner!==owner) return;
  const aim=currentAim(), held=G.aim.elapsed;
  G.aim=null;
  if(!aim?.ready) {
    log(aim ? "Wall too close · Charge ready" : "Charge canceled · Hold and aim");
    track(run,G,"Charge canceled",{held,blocked:!!aim});
    return;
  }
  auth(()=>shieldCharge(held));
}

function shieldCharge(held=0) {
  if (G.charging) return;
  const {ax,ay}=movementInput();
  const c=startCharge(G,ax,ay);
  if (!c) return log(Math.hypot(ax,ay)<=0.01 ? "Move to aim your charge" : "Charge blocked by wall");
  triggerPath();
  G.charging=G.bashFx=c;
  G.cooldown=G.escaping ? 7 : 20;
  G.focus=focusSeconds;
  track(run,G,"Shield Charge",{axesInFlight:G.player.axes.length,...(aimTrial?{held:Math.round(held*100)/100}:{})});
  c.event=run.events.at(-1);
  audio.bash();
}

function moveCharge(dt) {
  const p=G.player,c=G.charging;
  p.moving=true;
  p.facing=Math.atan2(c.dy,c.dx);
  const done=advanceCharge(G,c,dt,visible,(enemy,damage)=>{
    hurtEnemy(enemy,damage,p.x,p.y,"Shield Charge");
    spawnBurst(enemy.x,enemy.y,"#ffd378",10,130);
  });
  pruneDead(G.enemies);
  if(!done) return;
  G.charging=null;
  const struck=c.hit.size;
  const healing=p.slam && struck ? heal(Math.min(6,struck)*2*p.slam,"Vampiric Slam") : 0;
  if(healing) showLoot("HP",healing,"#ff8680");
  Object.assign(c.event,{struck,keeperStunned:c.keeperStunned,tiles:Math.round(c.distance/TILE*10)/10,blocked:c.blocked,healing});
  c.hit.clear();
  spawnBurst(p.x,p.y,"#ffd378",18,170);
  log("Shield Charge · "+(struck+Number(c.keeperStunned))+" stunned"+(c.blocked?" · Wall":""));
}

function shieldBash() {
  const p = G.player;
  G.cooldown = G.escaping ? 7 : 20;
  const { struck, keeperStunned, healing } = bash(G, visible, moveWithWalls);
  track(run, G, "Shield Bash", { struck: struck.length, keeperStunned });
  if (p.quake) {
    for (const e of struck) hurtEnemy(e, p.damage * p.dmgMul * p.quake, p.x, p.y, "Earthquake");
    pruneDead(G.enemies);
  }
  if (healing) showLoot("HP", heal(healing, "Vampiric Slam"), "#ff8680");
  G.bashFx = {x:p.x, y:p.y, born:G.t};
  spawnBurst(p.x, p.y, "#ffd378", 52, 380);
  audio.bash();
  log("Shield Bash · " + (struck.length + Number(keeperStunned)) + " stunned");
}

function shadowStep() {
  if (G.mode !== "play" || G.cooldown > 0) return;
  const { x, y } = G.player;
  if (G.decoy) dismissDecoy();
  const duration = shadowValue("vanish", G.player.vanish) ?? 3;
  G.decoy = { x, y, life: duration, duration, cd: 0, flow: buildFlowField(G.map, Math.floor(x / TILE), Math.floor(y / TILE)) };
  G.cooldown = G.escaping ? 7 : 20;
  triggerPath();
  track(run, G, "Shadow Step");
  spawnBurst(x, y, "#97bfea", 20);
  audio.pickup();
  log("A shadow takes your place.");
}

function heal(limit, source) {
  const amount = Math.min(G.player.maxHp - G.player.hp, limit);
  G.player.hp += amount;
  if (amount > 0) track(run, G, "Heal", { source, amount });
  return amount;
}

function beginEscape(point) {
  G.escaping = true;
  G.keeper = awaken(point, G.t);
  G.cooldown = 0;
  G.gems.length = 0;
  track(run, G, "Heart");
  if (!G.player.build || G.player.build.escape==="flight") {
    const healed = heal(45, "Heart");
    showLoot(healed ? "HP" : "Full HP", healed, "#ff8680");
  }
  G.waves.push({ rank: 5, spawned: 0, end: Infinity, next: G.t, interval: 0.57 });
  spawnBurst(point.x, point.y, "#ff5656", 32);
  log(skillName() + " every 7s · XP sealed");
}

function claim(point) {
  G.channel = 0;
  G.target = null;
  if (point.chest) {
    if (point.locked || point.taken) return;
    if (branches) track(run,G,"Chest opened",{name:point.name});
    point.taken = true;
    G.player.pendingLevels++;
    openLevelUp(true);
    return;
  }
  G.shake = 6;
  audio.descend();
  if (point === G.map.heart) {
    G.stealing = false;
    if (pathTrial) {
      document.getElementById("gift-source").textContent="The Heart · The gold exit always works";
      showChoices(escapeCards(G.player.build),false,{slot:"escape",title:"Choose your escape"});
    } else beginEscape(point);
    return;
  }
  point.taken = true;
  G.count++;
  track(run, G, "Crystal", { name: point.name });
  if (branches) {
    for(const at of reinforcements(G.map,G.count)) spawnEnemy(at.kind,at,true);
  }
  G.player.dmgMul += 0.12;
  G.cooldown = 0;
  if (point.name === "Sanctuary") {
    const healed = heal(60, "Sanctuary");
    showLoot(healed ? "HP" : "Full HP", healed, "#ffabab");
  }
  G.waves.push({ rank: G.count, spawned: 0, end: G.t + 30,
    next: G.t, interval: 1 / (0.55 + G.count * 0.085) });
  spawnBurst(point.x, point.y, "#63dfff", 24);
  log(branches && !(G.count%2) ? "Unexplored rooms awaken · +12% damage" : "+12% damage · " + skillName() + " ready");
  if (G.count === REQUIRED || G.count === G.map.crystals.length) {
    const all = G.count === G.map.crystals.length;
    ui.milestone.textContent = ringTrial && all ? crystalStatus(G) : all ? "◆  All six collected · Escape for a Full Clear" : "Heart unlocked · Two optional crystals remain";
    G.map.bannerUntil = G.t + (ringTrial && all ? 5 : 3);
    audio.level();
  }
}

function startSteal() {
  if (!wings || G.mode !== "play" || G.escaping || G.target !== G.map.heart ||
      G.count < REQUIRED || G.player.moving || G.aim || G.stealing) return;
  G.stealing = true;
  track(run,G,"Heart channel started");
}

function updateHeist(dt) {
  const p = G.player;
  const { crystals, chests, heart, entrance } = G.map;
  if (G.fields.length) G.fields = G.fields.filter(f => G.t < Math.max(f.born + 0.66, f.until));
  const room = roomAt(G.map, p);
  if (branches && !G.escaping && G.flow) {
    for (const c of chests) {
      if (!c.locked || c.warned || roomAt(G.map,c).visited) continue;
      const tile = Math.floor(c.y/TILE)*G.map.width + Math.floor(c.x/TILE);
      if (G.flow.dist[tile] > 13) continue;
      c.warned=true;
      log(c.name + (c.name===G.map.crossing ? " · Elite crossing ahead" : " nearby · Optional elite chest"));
      track(run,G,"Branch nearby",{name:c.name});
    }
  }
  if (!G.escaping && room && !room.visited) {
    room.visited = true;
    if (room.leader) {
      for (const at of elitePack(G.map,room,G.count,holdTrial)) {
        spawnEnemy(at.kind,at,true);
        spawnBurst(at.x,at.y,"#ffbe68",6);
      }
    }
    const hints = {
      "Gatehouse": G.map.large ? "Teal rooms are cleared. Hordes can still follow you." : "Return here with the Heart.",
      "Heart Chamber": "The Keeper sleeps beneath the seal.",
      Sanctuary: "The crystal restores up to 60 HP.",
      Vault: "Armour absorbs part of every hit.",
      Barracks: "A whole company lies in wait.",
      Gauntlet: "Both ends are guarded.",
      Crypt: "The dead stir when you channel.",
      "Throne Room": "Slay the king to claim his crown.",
      Treasury: "Open the chest for a free gift.",
      Reliquary: "Open the chest for a free gift.",
      Watchtower: "The sentry calls nearby guards.",
      Kennels: G.map.large ? "The pack guards this den." : "The pack patrols these halls.",
      Infirmary: "Two vials. Leave them here until you need them.",
      "Great Hall": "Open ground. Watch your flanks.",
      Temple: "The columns break the line of sight.",
      Foundry: "Circle the furnaces to split a crowd.",
      Archive: "Narrow aisles lead around the shelves.",
      Crossroads: "Choose a retreat before you fight.",
      Prison: "The cell walls funnel the guards.",
      Cloister: "A covered walk circles the courtyard.",
    };
    if (!branches || room.name!=="Gatehouse") log(room.name===G.map.crossing ? "Slip past or defeat the " + room.leader + " for the chest." :
      room.leader ? "Defeat the " + room.leader + " to unlock the chest." :
      branches && room.name==="Treasury" ? "Treasure chests favor your class gifts." : hints[room.name]);
    if (G.map.large) track(run,G,"Room discovered");
  }
  if (branches && !G.escaping) {
    const branch = room?.leader || room?.name==="Treasury" ? room : null;
    if (branch !== G.map.branch) {
      if (G.map.branch) track(run,G,"Branch left",{name:G.map.branch.name});
      if (branch) track(run,G,"Branch entered",{name:branch.name});
      G.map.branch=branch;
    }
  }
  if (G.map.large && !G.escaping) markCleared(G.map,G.enemies);
  ui.room.textContent = (room?.name || "Passage") + (room?.cleared && !G.escaping ? " ✓" : "");
  G.cooldown = Math.max(0, G.cooldown - dt);
  if (G.decoy && (G.decoy.life -= dt) <= 0) dismissDecoy();
  if (G.escaping) {
    if (dist2(p, entrance) < 32 ** 2) {
      if (p.build) track(run,G,"Entrance reached");
      return finish(true);
    }
    if (p.build?.escape==="stand" && holdHeart(G,dt)) {
      track(run,G,"Heart defended");
      return finish(true);
    }
  } else {
    // Remember the explored route so the player can retrace it on the radar.
    G.map.trail.add(Math.floor(p.y / TILE) * G.map.width + Math.floor(p.x / TILE));
    const relics = crystals.concat(chests);
    for (const c of relics) {
      if (!c.seen && dist2(p, c) <= 225 ** 2 && visible(p, c)) {
        c.seen = true;
        audio.gem();
      }
    }
    const near = c => dist2(p, c) < 34 ** 2 && visible(p, c);
    const target = G.count >= REQUIRED && near(heart) ? heart :
      relics.find(c => c.seen && !c.taken && near(c));
    if (target !== G.target || p.moving || G.aim) {
      if (G.stealing) track(run,G,"Heart channel canceled");
      G.stealing = false;
      G.channel = 0;
    }
    G.target = target;
    if (target && !target.locked && !p.moving && !G.aim && (!wings || target !== heart || G.stealing)) {
      if (target.ambush) {
        for (const at of target.ambush) spawnEnemy("runner", {...at,homeRoom:room});
        target.ambush = null;
        audio.descend();
        log("The graves split open.");
      }
      G.channel += dt / (target.chest ? 0.8 : 1.5);
      if (G.channel >= 1) {
        claim(target);
        if (G.mode!=="play") return;
      }
    }
  }
  // Each crystal owns its full independent spawn schedule.
  G.waves = G.waves.filter(w => G.t < w.end);
  for (const wave of G.waves) {
    if (G.t >= wave.next) {
      reinforce(wave);
      wave.next += wave.interval;
    }
  }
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

function hurtEnemy(e, amount, fromX, fromY, weapon = "Knives", mote = null) {
  if (e.dead) return;
  // A freezing hit can trigger Shatter, but only later hits get bonus damage.
  const frozen = G.t < e.frozenUntil;
  if (G.player.stackFrost && weapon === "Motes" && mote?.chillStacks !== 0) moteChill(G,e,visible,mote?.chillStacks);
  const dealt = markedDamage(run,G,e,amount * (1 - (e.resist || 0)) * (frozen && weapon === "Motes" ? 1.5 : 1));
  if (!G.player.stackFrost && frozen && G.player.chainFrost && weapon === "Motes") {
    const next = G.enemies.find(other => other !== e && !other.dead && !(other.frozenUntil > G.t) &&
      dist2(e, other) < 110 ** 2 && visible(e, other));
    if (next) freeze(next, G.t, 2);
  }
  e.awake = true;
  recordHit(run, G, e, weapon, dealt, mote);
  e.hp -= dealt;
  e.hitFlash = 0.08;
  const kb = e.kind === "husk" ? 8 : 28;
  const d = len(e.x - fromX, e.y - fromY);
  e.x += ((e.x - fromX) / d) * kb * 0.08;
  e.y += ((e.y - fromY) / d) * kb * 0.08;
  floater(e.x, e.y - e.r - 6, `${Math.round(dealt)}`, "#f0d8a8");
  if (e.hp <= 0) killEnemy(e);
}

function poisonDamage(e, amount) {
  const damage=markedDamage(run,G,e,amount*(1-(e.resist || 0)));
  const stats=G.player.poisonStats;
  if (G.decoy) stats.stepDamage += Math.min(e.hp,damage);
  recordHit(run,G,e,"Poison",damage);
  e.hp-=damage;
  floater(e.x,e.y-e.r-7,String(Math.max(1,Math.round(damage))),"#bcf875");
  if (e.hp<=0) {
    stats.kills++;
    killEnemy(e);
  }
}

function killEnemy(e) {
  if (e.dead) return;
  e.dead = true;
  G.kills += 1;
  const build=G.player.build;
  if (build && G.t<e.markUntil) {
    if (build.mastery==="drain") heal(18,"Soul Tap");
    if (build.mastery==="rupture") {
      const stunned=stunAround(G,e,160,3,visible);
      if (ringTrial) {
        build.ruptures.push({x:e.x,y:e.y,born:G.t});
        track(run,G,"Rupture",{stunned:stunned.length,keeperStunned:stunned.includes(G.keeper)});
        floater(e.x,e.y-24,"Rupture · "+stunned.length,"#f8aeff");
      }
      spawnBurst(e.x,e.y,"#ff90ed",35,260);
    }
  }
  const progress=countBanishKill(G);
  if (ringTrial && progress) {
    track(run,G,"Banishment kill",progress);
    if (progress.counted) floater(e.x,e.y-22,"Seal "+progress.kills+"/"+banishGoal,"#ffdf80");
  }
  if (progress?.kills===banishGoal) {
    spawnBurst(G.keeper.x,G.keeper.y,"#ffc467",50,310);
    G.keeper=null;
    track(run,G,"Keeper banished");
    log("Keeper banished · Return to the entrance");
  }
  if (e.leader && !G.escaping) {
    e.homeRoom.chest.locked=false;
    track(run,G,"Chest unlocked",{name:e.homeRoom.name,leader:e.leader});
    log(e.homeRoom.name + " · Chest unlocked");
    audio.gem();
  }
  if (e.king && !G.escaping) {
    track(run, G, "King’s Crown");
    const reward = grantCrown(G.player, !holdTrial, halfTrial);
    showLoot("King’s Crown", 0, "#ffcf6e");
    log("King’s Crown · " + reward);
    audio.level();
  }
  G.cooldown = Math.max(0, G.cooldown - 1);
  if (!G.escaping) G.gems.push({ x: e.x, y: e.y, v: e.xp, r: 4 + e.xp * 0.4, pull: false });
  spawnBurst(e.x, e.y, e.color, 10, 110);
  if (e.kind === "brute" && Math.random() < 0.28) {
    G.pickups.push({ x: e.x, y: e.y, kind: "health", r: 8 });
  }
  if (e.kind === "watcher" && Math.random() < 0.45) {
    G.pickups.push({ x: e.x, y: e.y, kind: "fuel", r: 8 });
  }
  if (e.poison && G.player.contagion) {
    const targets = spreadPoison(G,e,visible);
    G.player.poisonStats.spread += targets.length;
    for (const target of targets) spawnBurst(target.x,target.y,"#aff451",5,65);
  }
  if (G.player.stackFrost && G.t < e.frozenUntil) frozenDeath(G,e,iceTrial);
  if (G.t < e.frozenUntil && G.player.shatter) {
    spawnBurst(e.x,e.y,"#82eaff",20,175);
    for (const other of G.enemies.slice()) {
      if (!other.dead && dist2(e,other) < 100 ** 2 && visible(e,other)) {
        hurtEnemy(other, G.player.damage * G.player.dmgMul * G.player.shatter * 0.75, e.x, e.y, "Shatter");
      }
    }
  }
  if (e.kind === "husk") {
    spawnEnemy("mite", { x: e.x + 12, y: e.y, homeRoom:e.homeRoom });
    spawnEnemy("mite", { x: e.x - 12, y: e.y, homeRoom:e.homeRoom });
  }
}

function nearestEnemies(n, p = G.player, exclude = null) {
  return G.enemies
    .filter(e => !e.dead && !exclude?.has(e.id) && e.awake && dist2(p, e) < (290 * G.player.area) ** 2 && visible(p, e))
    .map((e) => ({ e, d: dist2(p, e) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, n)
    .map((x) => x.e);
}

function fireWeapons(dt) {
  const p = G.player;
  // The Rogue stays silent during Shadow Step. The decoy owns its
  // firing timer but reads the Rogue's current weapon upgrades.
  const source = G.decoy || p;
  if (G.decoy && !p.shadowKnives) return;
  source.cd -= dt;
  if (p.classId === "warrior") {
    const strike = (e, label, damage) => {
      hurtEnemy(e, damage, p.x, p.y, label);
      audio.hit();
      throwSpark(p,e,damage);
    };
    p.axes = p.axes.filter(a => advanceAxe(a,dt,p,G.enemies,G.map,visible,strike));
    if (p.cd > 0) return;
    const aim = nearestEnemies(1,p)[0];
    if (!aim || dist2(p,aim) > (trial.reach*p.area+aim.r)**2) return;
    // Spread the extra attacks evenly, so each swing or throw can retarget.
    p.cd = p.cooldown / attackRate(p);
    p.facing = Math.atan2(aim.y-p.y,aim.x-p.x);
    const damage = p.damage*p.dmgMul*trial.multiplier;
    if (p.weapon === "sword") {
      const duration = Math.min(0.21,p.cd);
      const arc = sweep(p,aim,G.enemies,visible,moveWithWalls,(e,label)=>strike(e,label,damage));
      p.slash = {...arc,duration,until:G.t+duration,direction:-(p.slash?.direction || 1)};
    } else {
      p.axes.push(throwAxe(p,aim,damage));
    }
    audio.shoot();
    return;
  }

  if (source.cd > 0) return;
  const targets = nearestEnemies(p.projectiles, source);
  if (!targets.length) return;

  source.cd = p.cooldown / p.atkSpd;
  audio.shoot();

  if (p.weapon === "knives") {
    const aim = targets[0];
    const base = Math.atan2(aim.y - source.y, aim.x - source.x);
    if (!G.decoy) p.facing = base;
    const critical = !G.decoy && p.volleys > 0;
    if (critical) p.volleys--;
    const scale = G.decoy ? shadowValue("shadowKnives", p.shadowKnives) : critical ? 3 : 1;
    const n = p.projectiles;
    const spread = 0.2;
    for (let i = 0; i < n; i++) {
      const a = base + (i - (n - 1) / 2) * spread;
      G.bullets.push({
        x: source.x,
        y: source.y,
        shadow: !!G.decoy, critical,
        vx: Math.cos(a) * 420,
        vy: Math.sin(a) * 420,
        r: 4,
        life: 0.7 * p.area,
        damage: p.damage * p.dmgMul * scale,
        pierce: p.pierce,
        kind: "knife",
        hit: new Set(),
        bounces: 0,
        ricochet: p.ricochet,
      });
    }
  } else {
    p.facing = Math.atan2(targets[0].y - p.y, targets[0].x - p.x);
    const n = p.projectiles;
    // Simultaneous motes aimed at the same enemy would overlap for their entire flight.
    const repeats = Math.floor((n - 1) / targets.length);
    const spacing = Math.min(0.085, source.cd * 0.55 / Math.max(1, repeats));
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
        kind: "missile", extra: i > 0, moteNumber: i + 1,
        chillStacks: chillPerMote(p, i + 1),
        delay: Math.floor(i / targets.length) * spacing,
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

function movementInput() {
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
  return {ax,ay,usingKeys};
}

function updatePlayer(dt) {
  const p = G.player;
  if (p.iframes > 0) p.iframes -= dt;
  if (G.charging) return moveCharge(dt);
  if (G.aim) {
    p.moving=false;
    return;
  }
  const {ax,ay,usingKeys}=movementInput();
  const mag = Math.hypot(ax, ay);
  p.moving = mag > 0.01;
  if (p.moving) {
    const nx = ax / mag;
    const ny = ay / mag;
    const speed = p.speed * (G.t<p.build?.sprintUntil ? 1.4 : 1) * (usingKeys ? 1 : Math.min(1, mag)) * (G.decoy || (p.rush && G.t < p.guardUntil) ? 1.4 : 1);
    p.facing = Math.atan2(ny, nx);
    moveWithWalls(p, nx * speed * dt, ny * speed * dt);
  }
}

// Keep the Keeper outside the damageable enemy pool. Knives pass
// through it, and anything it tramples leaves no loot or kill credit.
function updateKeeper(dt) {
  const k = G.keeper;
  const p = G.player;
  if (G.t < k.rises || G.t < k.stunnedUntil) return;
  if (G.t >= k.footfall) {
    audio.footfall();
    k.footfall = G.t + Math.min(0.8, 0.36 + Math.sqrt(dist2(p, k)) / 1000);
  }
  const distracted = G.decoy && dist2(k, G.decoy) < 310 ** 2;
  pursue(k, G.t, dt * chill(G, k), distracted ? G.decoy.flow : G.flow, distracted ? G.decoy : p);
  for (const e of G.enemies) {
    if (dist2(k, e) < (26 + e.r) ** 2 && visible(k, e)) {
      e.dead = true;
      spawnBurst(e.x, e.y, "#ec5632", 9);
    }
  }
  pruneDead(G.enemies);
  if (!distracted && G.t >= k.strike && dist2(k, p) < 36 ** 2 && visible(k, p)) {
    k.strike = G.t + 1;
    damagePlayer(52, p.x - k.x, p.y - k.y, "Keeper");
  }
}

function damagePlayer(amount, dx, dy, source, origin = "Keeper", stacks = 0) {
  const p = G.player;
  const before = p.hp;
  const guard = guardFactor(p, G.t) * (p.build?.mastery==="shelter" && inField(G) ? 0.5 : 1);
  if (!guard) return;
  const {loss, prevented} = weakenedHit(before, amount * (1 - p.armor) * guard, stacks);
  p.hp = before - loss;
  track(run, G, "Hit", { source, origin, amount: loss, ...(stacks ? {stacks, prevented} : {}) });
  p.iframes = D().iframes;
  G.shake = 9;
  audio.hurt();
  native.haptic("hurt");
  spawnBurst(p.x, p.y, "#c44a3a", 8, 90);
  const dist = Math.hypot(dx, dy) || 1;
  if (!p.rush || G.t >= p.guardUntil) moveWithWalls(p, dx / dist * 10, dy / dist * 10);
  if (!p.hp) finish(false);
}

// Lock the charge direction before the attack. A sidestep or decoy
// can waste the King's charge, and a wall stops it immediately.
function chargeKing(e, target, dt) {
  if (!e.charge && G.t >= e.nextCharge && dist2(e, target) < 295 ** 2 && visible(e, target)) {
    const angle = Math.atan2(target.y - e.y, target.x - e.x);
    e.charge = { dx: Math.cos(angle), dy: Math.sin(angle), start: G.t + 0.62 };
    e.nextCharge = G.t + 3.4;
    audio.footfall();
  }
  const c = e.charge;
  if (!c) return false;
  if (G.t < c.start) return true;
  const dx = c.dx * 460 * dt, dy = c.dy * 460 * dt;
  if (G.t >= c.start + 0.55 || G.map.circleHitsWall(e.x + dx, e.y + dy, e.r)) {
    e.charge = null;
    return false;
  }
  e.x += dx;
  e.y += dy;
  return true;
}

function updateEnemies(dt) {
  const p = G.player;
  for (const e of G.enemies) {
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const dist = Math.hypot(dx, dy) || 1;
    if (G.t < e.stunnedUntil) {
      e.charge = null;
      continue;
    }
    if (!e.awake && !G.escaping && (dist > 195 || !visible(p, e))) {
      if (e.patrol) {
        if (dist2(e, e.patrol[e.leg]) < 20 ** 2) e.leg = 1 - e.leg;
        const waypoint = e.patrol[e.leg];
        const [x, y] = steer(G.map, e, waypoint, waypoint.flow);
        const scale = 64 * dt / (Math.hypot(x, y) || 1);
        moveWithWalls(e, x * scale, y * scale);
      }
      continue;
    }
    e.awake = true;
    if (e.alarm && !G.escaping) {
      e.alarm = false;
      const sound = buildFlowField(G.map, Math.floor(e.x / TILE), Math.floor(e.y / TILE));
      for (const guard of G.enemies) {
        const tile = Math.floor(guard.y / TILE) * sound.w + Math.floor(guard.x / TILE);
        if (sound.dist[tile] <= 17) guard.awake = true;
      }
      floater(e.x, e.y - 24, "Alarm!", "#ff9c63");
      audio.descend();
    }
    const fooled = G.decoy && dist2(e, G.decoy) < 310 ** 2;
    const charging = e.king && chargeKing(e, fooled ? G.decoy : p, dt);
    const speed = charging ? 0 : e.speed * chill(G, e) * (G.escaping ? 1.12 : 1);
    const step = speed * dt;
    const [sx, sy] = steer(G.map, e, fooled ? G.decoy : p, fooled ? G.decoy.flow : G.flow);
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

    if (!fooled && dist < e.r + p.r - 1 && p.iframes <= 0 && G.mode === "play") {
      damagePlayer(e.damage * (G.escaping ? 1.22 : 1), -dx, -dy, e.label, e.origin,
        weakening ? e.poison?.length : 0);
      if (G.mode !== "play") return;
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
    if (b.kind === "missile") {
      if (b.delay > 0) {
        b.delay -= dt;
        if (b.delay > 0) continue;
      }
      const target = G.enemies.find(e => e.id === b.targetId && !e.dead && !b.hit.has(e.id)) ||
        nearestEnemies(1, b, b.hit)[0];
      b.targetId = target?.id;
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
      if (e.dead || b.hit.has(e.id)) continue;
      if (Math.hypot(e.x - b.x, e.y - b.y) < e.r + b.r) {
        const mote = b.kind === "missile" && G.player.stackFrost;
        const damage = mote ? moteDamage(b.damage, b.moteNumber, b.hit.size, G.player.diminishingMotes) : b.damage;
        const weapon = b.kind === "spark" ? "Sparks" : b.kind === "missile" ? "Motes" :
          b.shadow ? "Shadow Knives" : b.critical ? "Assassin" : "Knives";
        b.hit.add(e.id);
        if (b.kind === "knife" && G.player.poisonKnives) poison(e,G.t);
        hurtEnemy(e, damage, b.x, b.y, weapon, mote ? b : null);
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

// Combine rapid pickups of the same kind so a pile of XP reads as one gain.
function showLoot(label, amount, color) {
  let f = G.floaters.find(item => item.label === label && item.life > 0.75);
  if (!f) {
    f = { label, color, amount: 0 };
    G.floaters.push(f);
  }
  f.amount += amount;
  f.text = f.amount ? `+${Number(f.amount.toFixed(2))} ${label}` : label;
  f.life = 1.25;
  f.x = G.player.x;
  f.y = G.player.y - 32;
  while (G.floaters.some(other => other !== f && other.label && Math.abs(other.x - f.x) < 90 && Math.abs(other.y - f.y) < 18)) {
    f.y -= 18;
  }
}

function updatePickups() {
  const p = G.player;
  for (let i = G.pickups.length - 1; i >= 0; i--) {
    const u = G.pickups[i];
    if (u.reserve && p.hp >= p.maxHp) continue;
    if (Math.hypot(u.x - p.x, u.y - p.y) > p.r + u.r + 4) continue;
    G.pickups.splice(i, 1);
    audio.pickup();
    if (u.kind === "health") {
      const healed = heal(D().vialHeal, "Potion");
      showLoot(healed ? "HP" : "Full HP", healed, "#ff9691");
      log("A vial. The wound remembers less.");
    } else if (u.kind === "fuel") {
      p.light += 40;
      showLoot("Light", 40, "#ffdc77");
      log("Lantern oil. The dark steps back.");
    } else if (u.kind === "note") {
      showLoot("Journal scrap", 0, "#ffe1ab");
      log(G.classId === "warrior" ? "“The shield staggered even the Keeper.”" : G.classId === "wizard" ? "“Even the Keeper can freeze.”" : "“It followed my shadow. I ran.”");
    }
  }
}

function updateFx(dt) {
  const build=G.player.build;
  if (build?.ruptures.length) build.ruptures=build.ruptures.filter(r=>G.t-r.born<0.65);
  if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 18);
  if (G.noteT > 0 && (G.noteT -= dt) <= 0) ui.log.textContent = "";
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

function finish(won) {
  document.getElementById("damage-summary").textContent =
    `${Math.round(run.dealt)} damage dealt · ${Math.round(run.taken)} taken · ${Math.round(run.healed)} HP restored`;
  saveRun(won ? "Escaped" : "Died");
  setMode("dead");
  if (won) audio.level();
  else audio.death();
  const fullClear = won && G.count === G.map.crystals.length;
  ui.result.textContent = fullClear ? "◆ Full Clear ◆" : won ? "Heart stolen" : "The dark closes in";
  ui.deadStats.textContent = `Dungeon ${G.map.seed} · ${fmtTime(G.t)} · ${G.count} crystals · ${G.kills} slain`;
  ui.deadBest.textContent = fullClear ? "All six crystals and the Heart. You made it home." : won ? "You carried the Heart into daylight." :
    G.escaping ? "The Heart fell on the way home." : "The Heart still beats below.";
}

function fmtTime(t) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function updateHud() {
  const p = G.player;
  const nearHeart=ringTrial && G.count>=REQUIRED && dist2(p,G.map.heart)<144**2 && visible(p,G.map.heart);
  if (nearHeart || (ringTrial && G.t<G.map.bannerUntil)) ui.milestone.textContent=crystalStatus(G);
  ui.milestone.classList.toggle("hidden", G.mode!=="play" || G.escaping || (!nearHeart && !(G.t<G.map.bannerUntil)));
  ui.floor.textContent = `◆ ${G.count} / ${G.map.crystals.length}`;
  const canDismiss = weakening && !!G.decoy;
  ui.step.classList.toggle("cooling", !canDismiss && G.cooldown > 0);
  ui.step.textContent = G.aim ? (currentAim()?.ready ? "Release to charge" : "Release to cancel") :
    usesAim() && G.cooldown<=0 ? (isCoarse() ? "Hold to aim" : "Hold Space to aim") :
    canDismiss ? (isCoarse() ? "Dismiss decoy" : "Dismiss · Space") :
    skillName() + (G.cooldown > 0 ? ` · ${Math.ceil(G.cooldown)}s` : isCoarse() ? "" : " · Space");
  const atHeart = wings && !G.escaping && G.target===G.map.heart;
  ui.steal.classList.toggle("hidden", !atHeart || p.moving || G.aim || G.stealing);
  ui.objective.textContent = G.escaping ? escapeGoal(p.build) :
    atHeart ? (G.stealing ? "Stealing… Move to cancel" : p.moving ? "Stop to steal the Heart" :
      isCoarse() ? "Tap Steal Heart to begin" : "Press E to steal the Heart") :
    G.target?.locked ? "Defeat the gold-marked guard" :
    G.target?.chest ? (G.channel ? "Opening…" : "Stop to open the chest") :
    G.target ? (G.channel ? "Channeling…" : "Stop here to channel") :
    G.count === G.map.crystals.length ? "Steal the Heart for a Full Clear" :
    G.count >= REQUIRED ? "Heart unlocked · Steal it or explore" : `Find ${REQUIRED-G.count} more crystal${G.count === REQUIRED-1 ? "" : "s"}`;
  if(G.aim) {
    const aim=currentAim();
    ui.objective.textContent=!aim ? (isCoarse()?"Drag the stick to aim":"Aim with WASD or arrows") :
      aim.ready ? "Release to charge · Center to cancel" : "Wall too close · Turn to aim";
  }
  const sealing=ringTrial && p.build.escape==="banish" && G.keeper;
  if (sealing) ui.objective.textContent=(insideRing(G)?"Inside":"Outside")+" ring · "+p.build.kills+"/"+banishGoal+" kills";
  const n = G.waves.length;
  ui.waves.textContent = G.escaping ? (!G.keeper ? "Keeper banished" : G.t < G.keeper.rises ? "The Keeper rises…" :
    G.t < G.keeper.frozenUntil ? "Keeper frozen" :
    G.t < G.keeper.stunnedUntil ? "Keeper staggered" :
    G.decoy && dist2(G.keeper, G.decoy) < 310 ** 2 ? "Keeper deceived" : "The Keeper hunts") : n ?
    `${n} horde${n > 1 ? "s" : ""} · ${Math.ceil(G.waves[0].end-G.t)}s` : "Dormant";
  if (p.volleys && !G.decoy) ui.waves.textContent += ` · Assassin ×${p.volleys}`;
  ui.timer.textContent = fmtTime(G.t);
  ui.kills.textContent = W < 640 ? `${G.kills}` : `${G.kills} slain`;
  ui.xp.style.width = sealing ? (100*p.build.kills/banishGoal)+"%" : G.escaping ? "0%" : `${(p.xp / p.xpNeed) * 100}%`;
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
    const focus = G.decoy && dist2(e, G.decoy) < 310 ** 2 ? G.decoy : G.player;
    const look = Math.atan2(focus.y - e.y, focus.x - e.x);
    const gait = e.kind === "runner" || e.kind === "mite" ? 16 : e.kind === "watcher" ? 5 : 9;
    if (e.charge && G.t < e.charge.start) {
      const c = e.charge;
      ctx.save();
      ctx.strokeStyle = "#ff693a";
      ctx.setLineDash([10, 5]);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let d = 8; d < 255; d += 8) {
        if (G.map.circleHitsWall(e.x + d*c.dx, e.y + d*c.dy, e.r)) break;
        ctx.lineTo(x + d*c.dx, y + d*c.dy);
      }
      ctx.stroke();
      ctx.restore();
    }
    if (e.armored) {
      ctx.strokeStyle = "#a1bad6";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, e.r+3, 0, TAU);
      ctx.stroke();
    }
    if (e.leader) {
      ctx.fillStyle="#ffd568";
      ctx.beginPath();
      ctx.moveTo(x,y-19);
      ctx.lineTo(x-6,y-28);
      ctx.lineTo(x,y-37);
      ctx.lineTo(x+6,y-28);
      ctx.fill();
    }
    if (e.king) {
      ctx.fillStyle = "#ffd568";
      ctx.beginPath();
      ctx.moveTo(x - 9, y - 21);
      for (const [dx, dy] of [[-11,-32],[-5,-27],[0,-35],[5,-27],[11,-32],[9,-21]]) ctx.lineTo(x+dx, y+dy);
      ctx.fill();
    }
    const stunned = G.t < e.stunnedUntil;
    const walk = stunned ? 0 : Math.sin(G.t * gait + e.id);
    if (stunned) {
      ctx.fillStyle = "#d9baff";
      for (let i = 0; i < 3; i++) {
        const a = G.t * 5 + i * TAU / 3;
        oval(x + 8 * Math.cos(a), y - e.r - 13 + 3 * Math.sin(a), 2, 1.6);
      }
    }
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.beginPath();
    ctx.ellipse(x, y + e.r * 0.85, e.r * 0.95, e.r * 0.32, 0, 0, TAU);
    ctx.fill();
    ctx.save();
    ctx.translate(x, y + 1);
    ctx.scale((e.r / 10) * (Math.cos(look) < 0 ? -1 : 1), e.r / 10);
    (ENEMY_DRAW[e.kind] || drawCrawlerFig)(walk, e.hitFlash > 0);
    ctx.restore();
    if (e.poison) drawPoison(ctx,e,x,y);
    if (G.t < e.frozenUntil) drawIce(ctx,x,y,e.r+4);
    else if (e.halfChillExpiry) drawStacks(ctx,e,x,y,G.t);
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
  if (G.decoy) {
    ctx.shadowColor = "#b9a5ff";
    ctx.shadowBlur = 12;
    ctx.globalAlpha = 0.74;
  }
  if (flicker) ctx.globalAlpha = 0.4;
  const [x, y] = worldToScreen(p.x, p.y);
  if (G.t < p.guardUntil) {
    ctx.save();
    const fx = G.bashFx;
    const elapsed = G.t - fx.born;
    if (chargeTrial) drawCharge(ctx,fx,G.t,worldToScreen);
    else if (elapsed < 0.38) {
      ctx.strokeStyle = "rgba(255,207,112," + (1-elapsed/0.38) + ")";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(...worldToScreen(fx.x,fx.y), bashRadius*Math.sqrt(elapsed/0.38), 0, TAU);
      ctx.stroke();
    }
    ctx.strokeStyle = G.t < p.immuneUntil ? "#fff" : "#ffcd70";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x,y,23,-Math.PI/2,TAU*(p.guardUntil-G.t)/3-Math.PI/2);
    ctx.stroke();
    ctx.restore();
  }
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
  ctx.shadowBlur = 0;

  if (p.classId === "warrior") drawSteel(ctx,p,G.t,worldToScreen);

}

function drawBullets() {
  for (const b of G.bullets) {
    if (b.delay > 0) continue;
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
      ctx.strokeStyle = "#abbbff92";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - b.vx * 0.055, y - b.vy * 0.055);
      ctx.lineTo(x,y);
      ctx.stroke();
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
      ctx.fillStyle = b.shadow ? "#c6afff" : b.critical ? "#ff633d" : "#d8c4a4";
      ctx.fillRect(-8, -1.5, 14, 3);
      ctx.fillStyle = G.player.poisonKnives ? "#bafa60" : "#8a8a8a";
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
    ctx.globalAlpha = Math.min(1, f.life / 0.7);
    if (f.label) {
      ctx.save();
      ctx.font = "bold 14px system-ui, sans-serif";
      ctx.strokeStyle = "#110b09";
      ctx.lineWidth = 3;
      ctx.lineJoin = "round";
      ctx.strokeText(f.text, x, y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, x, y);
      ctx.restore();
      continue;
    }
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
  const dusk = G.keeper ? Math.min(1, (G.t - G.keeper.born) / 10) : 0;
  const g = ctx.createRadialGradient(x, y, 36, x, y, p.light * (1 - dusk) + 125 * dusk);
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(0.62, "rgba(0,0,0,0.12)");
  g.addColorStop(1, `rgba(0,0,0,${0.62 + 0.32 * dusk})`);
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
    drawRelics(ctx, G);
    drawLoot(ctx, G);
    if (G.fields.length) drawFrost(ctx,G);
    drawEnemies();
    if (G.player.build) drawPath(ctx,G);
    drawPlayer();
    drawBullets();
    drawFx();
    ctx.restore();
    drawLight();
    if (G.keeper) drawKeeper(ctx, G);
    if (G.t < G.keeper?.frozenUntil) drawIce(ctx,G.keeper.x-G.camX,G.keeper.y-G.camY,34);
    if(G.aim) drawAim(ctx,G.player,worldToScreen,currentAim(),G.focus/focusSeconds);
    if (ringTrial) drawSignals(ctx,G);
    drawRadar(ctx, G);
    drawStorm(ctx,G,W,H);
  } catch (err) {
    log(String(err && err.message ? err.message : err));
  }
}

function clampCamera() {
  // Keep the Rogue clear of edge controls, even in the corner rooms.
  const margin = Math.min(155, W / 2, H / 2);
  function clamp(v, extra) {
    return extra < -2 * margin ? extra / 2 : Math.max(-margin, Math.min(extra + margin, v));
  }
  G.camX = clamp(G.camX, G.map.width * TILE - W);
  G.camY = clamp(G.camY, G.map.height * TILE - H);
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
  auth(() => {
    if(G.aim) {
      // Canceled holds share the same slow-time budget until a charge fires.
      G.aim.elapsed+=dt;
      const slow=Math.min(dt,G.focus);
      G.focus-=slow;
      dt-=slow*0.75;
    }
    G.t += dt;
    if (!G.flow || G.t - G.flowAt > 0.14) refreshFlow();
    updatePlayer(dt);
    if (G.player.build?.path) {
      const build=G.player.build;
      const armed=build.storm;
      const strike=advancePath(G,visible);
      const stunned=strike?.targets;
      if (armed && !build.storm) {
        build.stormFx=stormResult(G,stunned,strike);
        if (!stunned) track(run,G,"Storm expired",{label:build.stormFx.label});
      }
      if (stunned) {
        const p=G.player;
        const fx=build.stormFx;
        track(run,G,"Storm",{stunned:stunned.length,label:fx.label,keeperStunned:fx.keeperHit,
          ...(fx.origin ? {originOnly:fx.origin.hits,destination:fx.hits-fx.origin.hits} : {})});
        if (fx.thunder) audio.thunder();
        spawnBurst(p.x,p.y,"#8df6ff",52,320);
        const keeper=G.keeper;
        if (p.build.mastery==="thunder") for (const e of stunned) {
          if (e===keeper) continue;
          const at=strike.extra?.has(e) ? strike.origin : p;
          hurtEnemy(e,2*p.damage*p.dmgMul,at.x,at.y,"Thunderclap");
        }
        pruneDead(G.enemies);
      }
    }
    updateHeist(dt);
    if (G.mode === "play" && G.keeper) updateKeeper(dt);
    if (G.mode !== "play") return;
    if (G.player.poisonKnives) {
      for (const e of G.enemies) tickPoison(G,e,poisonDamage);
      pruneDead(G.enemies);
    }
    fireWeapons(dt);
    updateEnemies(dt);
    if (G.mode !== "play") return;
    updateBullets(dt);
    pruneDead(G.enemies);
    updateGems(dt);
    updatePickups();
    updateFx(dt);
    updateCamera();
    updateHud();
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
  if (!down) {
    keys.delete(e.code);
    if(e.code==="Space") releaseAim("keyboard");
  }
  if (e.target?.dataset?.hero && ["Enter","Space"].includes(e.code)) return;
  if (journal.open || e.target?.hasAttribute?.("data-journal") && ["Enter","Space"].includes(e.code)) return;
  if (e.target && e.target.closest && e.target.closest("input, textarea")) {
    if (down && e.code === "Escape") e.target.blur();
    return;
  }
  if (down && ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)) {
    e.preventDefault();
  }
  if (down) keys.add(e.code);
  if (!down) return;
  audio.unlock();

  if (e.code === "KeyM") {
    const muted = audio.toggleMute();
    log(muted ? "The dark goes quiet." : "The dark hums again.");
  }

  if (e.repeat) return;
  if (G.mode === "title" && (e.code === "Enter" || e.code === "Space")) {
    startRun(titleSeed);
    return;
  }
  if (e.code === "KeyE") startSteal();
  if (G.mode === "play" && e.code === "Space") {
    if(usesAim()) beginAim("keyboard");
    else activateSkill();
  }
  if (G.mode === "levelup") {
    if (e.repeat) return;
    const i = { Digit1: 0, Digit2: 1, Digit3: 2 }[e.code];
    if (i != null && G.choices[i]) applyUpgrade(G.choices[i].id);
    return;
  }
  if (G.mode === "pause") {
    if (e.code === "Escape" || e.code === "Enter") setMode("play");
    return;
  }
  if (G.mode === "dead") {
    if (e.code === "Enter") startRun();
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

const requestedSeed = Number(new URLSearchParams(location.search).get("seed"));
const titleSeed = Number.isInteger(requestedSeed) && requestedSeed > 0 && requestedSeed <= 999999 ? requestedSeed : undefined;
if (titleSeed) document.getElementById("btn-descend").textContent = "Enter dungeon " + titleSeed;
document.querySelectorAll("[data-hero]").forEach(btn => btn.addEventListener("click", () => selectHero(btn.dataset.hero)));
selectHero(G.classId);
document.getElementById("btn-descend").addEventListener("click", () => {
  audio.unlock();
  startRun(titleSeed);
});
ui.step.addEventListener("click",()=>{ if(!usesAim()) activateSkill(); });
ui.step.addEventListener("pointerdown",e=>{
  if(!usesAim() || e.button!==0) return;
  e.preventDefault();
  audio.unlock();
  ui.step.setPointerCapture(e.pointerId);
  beginAim(e.pointerId);
});
ui.step.addEventListener("pointerup",e=>releaseAim(e.pointerId));
ui.step.addEventListener("lostpointercapture",e=>{
  if(G.aim?.owner===e.pointerId) G.aim=null;
});
window.addEventListener("blur",()=>{
  if(usesAim()) {
    G.aim=null;
    keys.clear();
    endStick();
  }
});
ui.steal.addEventListener("click", startSteal);
ui.choices.addEventListener("click", (e) => {
  const btn = e.target.closest(".choice");
  if (!btn || G.mode!=="levelup") return;
  const i = Number(btn.dataset.i);
  if (G.choices[i]) applyUpgrade(G.choices[i].id);
});
document.getElementById("btn-resume").addEventListener("click", () => setMode("play"));
document.getElementById("btn-title").addEventListener("click", () => setMode("title"));
document.getElementById("btn-same").addEventListener("click", () => startRun(G.map.seed));
document.getElementById("btn-retry").addEventListener("click", () => startRun());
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
    keys.clear();
    if (G.mode === "play") setMode("pause");
    audio.suspend();
  } else if (G.mode !== "pause") {
    audio.resume();
  }
}
document.addEventListener("visibilitychange", () => onHiddenChange(document.hidden));

function handleBack() {
  if (journal.open) { journal.close(); return true; }
  if (G.mode === "levelup") return true;
  if (G.mode === "play") {
    setMode("pause");
    return true;
  }
  if (G.mode === "pause") {
    setMode("title");
    return true;
  }
  if (G.mode === "dead") {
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
requestAnimationFrame(loop);
