const gifts = [
  ["quake", "Earthquake", 3, n => `Shield Bash deals ${100*n}% blade damage.`],
  ["iron", "Iron Will", 3, n => `Ignore damage for ${n}s after a bash.`],
  ["slam", "Vampiric Slam", 3, n => `Heal ${n*2} HP per enemy bashed, up to ${n*12} HP.`],
  ["rush", "Unstoppable", 1, () => "Sprint 40% faster and ignore knockback for 3s after a bash."],
];

export function shieldChoices(p) {
  return gifts.flatMap(([id,name,cap,describe]) => {
    const rank = p[id]+1;
    return rank > cap ? [] : [{id,name,rank,desc:describe(rank)}];
  });
}

export const bashRadius = 136;

export function bash(g, visible, move) {
  const p = g.player;
  p.guardUntil = g.t + 3;
  p.immuneUntil = g.t + p.iron;
  const struck = [];
  let keeperStunned = false;
  for (const e of g.keeper ? [...g.enemies, g.keeper] : g.enemies) {
    const dx = e.x-p.x, dy = e.y-p.y;
    const distance = Math.hypot(dx,dy);
    if (e.dead || distance > bashRadius || !visible(p,e)) continue;
    e.stunnedUntil = Math.max(e.stunnedUntil || 0, g.t + 2);
    e.charge = null;
    if (e === g.keeper) {
      keeperStunned = true;
      continue;
    }
    e.awake = true;
    struck.push(e);
    // Incremental movement keeps a knockback from crossing a thin wall.
    const angle = Math.atan2(dy,dx);
    for (let i=0; i<12; i++) {
      if (!move(e, 5*Math.cos(angle), 5*Math.sin(angle))) break;
    }
  }
  return { struck, keeperStunned, healing: Math.min(6,struck.length)*2*p.slam };
}

export function guardFactor(p, t) {
  return t < p.immuneUntil ? 0 : t < p.guardUntil ? 0.5 : 1;
}
