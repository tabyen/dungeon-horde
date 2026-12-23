import { roomAt } from "./heist-map.js";

const LIMIT = 50;
const round = n => Math.round(n * 100) / 100;
const tally = (totals, name, value) => { totals[name] = round((totals[name] || 0) + value); };

function context(g) {
  return {
    seconds: round(g.t), room: roomAt(g.map, g.player)?.name || "Passage",
    phase: g.escaping ? "Escape" : "Exploration", crystals: g.count,
    waves: g.waves.filter(w => w.end !== Infinity && w.end > g.t).length,
    hp: round(g.player.hp), maxHp: g.player.maxHp, level: g.player.level,
  };
}

export function newRun(g, prototype = 7) {
  return {
    prototype, weapon: g.player.weapon, bashes: 0, hero: g.player.classId || "rogue", novas: 0, started: new Date().toISOString(), seed: g.map.seed, outcome: "Playing",
    ...context(g), kills: 0, taken: 0, dealt: 0, healed: 0, steps: 0,
    incoming: {}, outgoing: {}, targets: {}, phases: {
      Exploration: { dealt: 0, taken: 0 }, Escape: { dealt: 0, taken: 0 },
    },
    gifts: [], events: [],
  };
}

export function recordHit(run, g, target, weapon, effectiveDamage, mote = null) {
  // Only credit HP actually removed, including on the killing hit.
  const damage = round(Math.min(Math.max(0, target.hp), effectiveDamage));
  if (!damage || target.dead) return;
  tally(run, "dealt", damage);
  tally(run.phases[g.escaping ? "Escape" : "Exploration"], "dealt", damage);
  tally(run.outgoing, weapon, damage);
  if (mote) {
    run.moteDamage ??= {};
    const label = (mote.extra ? "Extra" : "First") + (mote.hit.size > 1 ? " · Through" : " · initial hit");
    tally(run.moteDamage, label, damage);
  }
  tally(run.targets, target.label, damage);
}

export function event(run, g, type, fields = {}) {
  if (type === "Hit") {
    if (fields.prevented) tally(run, "prevented", fields.prevented);
    tally(run, "taken", fields.amount);
    tally(run.phases[g.escaping ? "Escape" : "Exploration"], "taken", fields.amount);
    tally(run.incoming, fields.source, fields.amount);
  }
  if (type === "Heal") tally(run, "healed", fields.amount);
  if (type === "Shield Charge") run.charges=(run.charges||0)+1;
  if (type === "Shield Bash") run.bashes++;
  if (type === "Frost Nova") run.novas++;
  if (type === "Shadow Step") run.steps++;
  if (type === "Dismiss decoy") tally(run, "dismissals", 1);
  run.events.push({ ...context(g), type, ...fields, dealt: run.dealt, taken: run.taken });
}

export function offer(run, g, treasure) {
  run.gifts.push({
    ...context(g), source: treasure ? "Chest" : "Level", dealt: run.dealt, taken: run.taken,
    offered: g.choices.map(c => ({ id: c.id, name: c.name, rank: c.rank || null })),
    picked: null,
  });
}

export function choose(run, id) {
  const hand = run.gifts.at(-1);
  if (hand && !hand.picked) hand.picked = hand.offered.find(c => c.id === id)?.name || null;
}

export function snapshot(run, g, outcome) {
  const stats=g.player.poisonStats;
  const poison=g.player.poisonKnives ? {poison:{...stats,stepDamage:round(stats.stepDamage)}} : {};
  const rooms = g.map.large ? {rooms:{total:g.map.rooms.length,
    visited:g.map.rooms.filter(r=>r.visited).length,cleared:g.map.rooms.filter(r=>r.cleared).length}} : {};
  return { ...run, ...context(g), ...rooms, ...poison, ...(g.player.stackFrost ? { frost: {...g.player.frostStats} } : {}), outcome, fullClear: outcome === "Escaped" && g.count === g.map.crystals.length, kills: g.kills };
}

export function giftStats(runs) {
  const counts = new Map();
  for (const run of runs) {
    for (const hand of run.gifts) {
      if (!hand.picked) continue;
      for (const {name} of hand.offered) {
        const row = counts.get(name) || { name, offered: 0, picked: 0 };
        row.offered++;
        if (name === hand.picked) row.picked++;
        counts.set(name, row);
      }
    }
  }
  return [...counts.values()].sort((a,b) => b.offered - a.offered);
}

export function historyStore(storage, prototype = 7) {
  const KEY = prototype >= 15 ? `crawler.stronghold.p${prototype}.v1` : prototype >= 13 ? `crawler.poison.p${prototype}.v1` : prototype >= 10 ? `crawler.chill.p${prototype}.v1` : prototype === 9 ? "crawler.chill.playtests.v1" : prototype === 8 ? "crawler.axes8.playtests.v1" : "crawler.weapons.playtests.v1";
  let runs = [], saved = true;
  function read() {
    const data = JSON.parse(storage().getItem(KEY) || "[]");
    return Array.isArray(data) ? data.slice(0, LIMIT) : [];
  }
  try { runs = read(); } catch { saved = false; }
  return {
    get runs() {
      // The other weapon may have been played in a second tab.
      if (saved) {
        try { runs = read(); } catch { saved = false; }
      }
      return runs;
    },
    get saved() { return saved; },
    add(run) {
      // A player may have multiple game tabs open. Merge their latest saves.
      const merged = new Map(runs.map(r => [r.started, r]));
      try {
        for (const r of read()) merged.set(r.started, r);
      } catch { saved = false; }
      merged.set(run.started, run);
      runs = [run, ...Array.from(merged.values()).filter(r => r.started !== run.started)
        .sort((a,b) => Date.parse(b.started) - Date.parse(a.started))].slice(0, LIMIT);
      try {
        storage().setItem(KEY, JSON.stringify(runs));
        saved = true;
      } catch { saved = false; }
    },
  };
}
