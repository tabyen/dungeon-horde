const gifts = [
  ["deepFreeze", "Deep Freeze", 3, n => `Frost Nova freezes enemies for ${3+n}s.`],
  ["shatter", "Shatter", 3, n => `Frozen foes burst on death for ${n*75}% spell damage nearby.`],
  ["permafrost", "Permafrost", 3, n => `Leave slowing ice behind for ${n*3+2}s.`],
  ["chainFrost", "Chain Frost", 1, () => "Striking a frozen foe freezes a nearby enemy for 2s."],
];

function passiveDuration(rank, coldSnap) {
  return (6 + rank) * (coldSnap ? 15 : 25) / 100;
}

const iceDuration = rank => 3 + rank;

const stackGifts = [
  ["deepFreeze", "Deep Freeze", 3, (n,p) => `Chill freezes for ${passiveDuration(n,p.coldSnap)}s and Frost Nova for ${3+n}s.`],
  ["shatter", "Shatter", 3, n => `Frozen foes burst on death for ${n*75}% spell damage nearby.`],
  ["permafrost", "Permafrost", 3, (n,p) => p.novaIceOnly
    ? `Foes killed while frozen by Frost Nova leave slowing ice for ${iceDuration(n)}s.`
    : `Frozen foes leave slowing ice for ${iceDuration(n)}s on death.`],
  ["chainFrost", "Chain Frost", 1, () => "Each freeze adds one Chill stack to the two nearest eligible foes within range."],
  ["coldSnap", "Cold Snap", 1, () => "Require one fewer stack. Passive freezes last 40% less time."],
];

// Each entry expires independently and represents half a Chill stack.
export function stackCount(e, now) {
  return (e.halfChillExpiry?.filter(expiry => expiry > now).length ?? 0) / 2;
}

const thawWindow = 2;

function canChill(e, now) {
  return !e.dead && (e.frozenUntil == null || now >= e.frozenUntil + thawWindow);
}

// A freeze consumes all stacks. Already-frozen foes cannot feed a loop.
function stack(g, e, chained, amount = 1) {
  if (!canChill(e,g.t)) return false;
  e.halfChillExpiry = (e.halfChillExpiry || []).filter(expiry => expiry > g.t);
  for (let i = 0; i < amount * 2; i++) e.halfChillExpiry.push(g.t+3);
  e.awake = true;
  if (e.king || e.guardian) {
    // Keep the two freshest stacks for slowing, even with Cold Snap.
    while (e.halfChillExpiry.length > 4) e.halfChillExpiry.shift();
    return false;
  }
  if (e.halfChillExpiry.length / 2 < (g.player.coldSnap ? 2 : 3) + (e.extraChill ?? 0)) return false;
  freeze(e, g.t, passiveDuration(g.player.deepFreeze,g.player.coldSnap));
  if (chained) g.player.frostStats.chain++;
  else g.player.frostStats.motes++;
  return true;
}

function spread(g, sources, visible) {
  if (!g.player.chainFrost) return;
  for (const source of sources) {
    const distance = e => (source.x-e.x)**2 + (source.y-e.y)**2;
    const nearby = g.enemies.filter(e => canChill(e,g.t) &&
      distance(e) <= 110**2 && visible(source,e));
    nearby.sort((a,b) => distance(a)-distance(b));
    for (const e of nearby.slice(0,2)) {
      if (stack(g,e,true)) sources.push(e);
    }
  }
}

export function moteChill(g, e, visible, amount = 1) {
  if (stack(g,e,false,amount)) spread(g,[e],visible);
}

export function frozenDeath(g,e,resistible = true) {
  const p = g.player;
  p.frostStats.kills++;
  if (!p.permafrost) return;
  if (p.novaIceOnly && !(g.t < e.novaFrozenUntil)) return;
  p.frostStats.icePatches = (p.frostStats.icePatches ?? 0) + 1;
  g.fields.push({resistible, x:e.x, y:e.y, born:g.t, radius:72, until:g.t+iceDuration(p.permafrost)});
}

export function drawStacks(ctx,e,x,y,now) {
  if (now >= e.frozenUntil && now < e.frozenUntil + thawWindow) {
    const remaining = (e.frozenUntil + thawWindow - now) / thawWindow;
    ctx.save();
    ctx.fillStyle = "#ffb655";
    ctx.fillRect(x-e.r, y-e.r-12, 2*e.r*remaining, 2);
    ctx.restore();
    return;
  }
  const count = stackCount(e,now);
  if (!count) return;
  ctx.save();
  ctx.translate(x-(Math.ceil(count)-1)*4, y-(e.king ? 42 : e.r+15));
  ctx.fillStyle="#a1f4ff";
  ctx.strokeStyle="#0d385b";
  ctx.lineWidth=1.5;
  for (let i=0;i<count;i++) {
    ctx.beginPath();
    ctx.moveTo(0,-5);
    if (i + 1 <= count) ctx.lineTo(3.5,0);
    ctx.lineTo(0,5);
    ctx.lineTo(-3.5,0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.translate(8,0);
  }
  ctx.restore();
}

export function frostChoices(p) {
  return (p.stackFrost ? stackGifts : gifts).flatMap(([id,name,cap,describe]) => {
    const rank = p[id]+1;
    return rank > cap ? [] : [{id,name,rank,desc:describe(rank,p)}];
  });
}

export function freeze(e, now, duration) {
  e.halfChillExpiry = [];
  e.frozenUntil = Math.max(e.frozenUntil || 0, now + duration);
  e.stunnedUntil = Math.max(e.stunnedUntil || 0, e.frozenUntil);
  e.charge = null;
  e.awake = true;
}

export function castNova(g, visible) {
  const p = g.player;
  const field = { x:p.x, y:p.y, born:g.t, radius:176, until:g.t + (!p.stackFrost && p.permafrost ? 2 + p.permafrost * 3 : 0) };
  g.fields.push(field);
  const sources = [];
  let frozen = 0, slowed = 0;
  for (const e of g.keeper ? [...g.enemies, g.keeper] : g.enemies) {
    const d = Math.hypot(p.x-e.x, p.y-e.y);
    if (d > 305 || !visible(p,e)) continue;
    if (d <= field.radius) {
      if (p.stackFrost && !(g.t < e.frozenUntil)) sources.push(e);
      // Nova can take over a passive freeze. Later Chill cannot renew its ice window.
      const duration = 3 + p.deepFreeze;
      freeze(e, g.t, duration);
      e.novaFrozenUntil = g.t + duration;
      frozen++;
    } else {
      e.slowUntil = g.t + 5;
      slowed++;
    }
  }
  spread(g,sources,visible);
  return { frozen, slowed, keeperFrozen: g.t < g.keeper?.frozenUntil };
}

export function chill(g, e) {
  if (g.t < e.slowUntil) return 0.45;
  // The strongest slow wins, even on overlapping patches.
  let speed = 1 - 0.15*Math.min(2,stackCount(e,g.t));
  for (const f of g.fields) {
    if (g.t >= f.until || Math.hypot(f.x-e.x, f.y-e.y) > f.radius) continue;
    speed = Math.min(speed, f.resistible ? (e.iceSpeed ?? 0.45) : 0.45);
  }
  return speed;
}

export function drawFrost(ctx,g) {
  for (const f of g.fields) {
    const age = g.t - f.born;
    ctx.save();
    ctx.translate(f.x-g.camX, f.y-g.camY);
    const r = f.radius * Math.min(1, age*3.5);
    ctx.globalAlpha = Math.max(0, 1-age*1.55, Math.min(0.38, f.until-g.t));
    const ice = ctx.createRadialGradient(0,0,0,0,0,Math.max(1,r));
    ice.addColorStop(0,"#256ca552");
    ice.addColorStop(0.85,"#69d5ff99");
    ice.addColorStop(1,"#bdffff");
    ctx.fillStyle = ice;
    ctx.beginPath();
    ctx.arc(0,0,r,0,Math.PI*2);
    ctx.fill();
    ctx.strokeStyle = "#d7faff";
    ctx.lineWidth = 2;
    for(let i=0;i<12;i++){
      ctx.rotate(Math.PI/6);
      ctx.beginPath();
      ctx.moveTo(0,r*0.38);
      ctx.lineTo(0,r);
      ctx.moveTo(-r*0.13,r*0.64);
      ctx.lineTo(0,r*0.8);
      ctx.lineTo(r*0.13,r*0.64);
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function drawIce(ctx, x, y, r) {
  ctx.save();
  ctx.translate(x,y);
  ctx.fillStyle="#66d6ff66";
  ctx.strokeStyle="#b0faff";
  ctx.lineWidth=1.5;
  ctx.beginPath();
  for(const [dx,dy] of [[-1,0],[-0.6,-1.2],[0,-1.55],[0.7,-1],[1,0],[0.6,1],[-0.7,1]]) ctx.lineTo(dx*r,dy*r);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
