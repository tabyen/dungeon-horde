const maxDoses = 3;
const interval = 0.5;
const ticks = 6;

export function poisonChoices(p) {
  const choices = [];
  if (p.venom < 3) {
    const rank = p.venom+1;
    choices.push({id:"venom",name:"Potent Venom",rank,
      desc:`Each stack deals ${8+4*rank}% of normal knife damage every half second.`});
  }
  if (p.contagion < 3) {
    const rank = p.contagion+1;
    choices.push({id:"contagion",name:"Contagion",rank,
      desc:`When a poisoned foe dies, spread one stack to ${rank} nearby ${rank===1?"foe":"foes"}.`});
  }
  if (!p.nightshade) choices.push({id:"nightshade",name:"Nightshade",
    desc:"Poison deals double damage while your Shadow Step decoy is active."});
  return choices;
}

export function poison(e, now) {
  if (e.dead) return;
  e.awake = true;
  const doses = e.poison ??= [];
  if (doses.length === maxDoses) {
    // Refresh the oldest dose without continually postponing its next tick.
    const oldest = doses.shift();
    oldest.remaining = ticks;
    doses.push(oldest);
  } else {
    doses.push({next:now+interval, remaining:ticks});
  }
}

export function tickPoison(g,e,damage) {
  if (!e.poison || e.dead) return;
  let count=0;
  for (const dose of e.poison) {
    while (dose.remaining && g.t >= dose.next) {
      dose.remaining--;
      dose.next += interval;
      count++;
    }
  }
  if (!count) return;
  const p=g.player;
  const scale=(8+4*p.venom)/100 * (p.nightshade && g.decoy ? 2 : 1);
  // Resolve death while the last dose still counts for Contagion.
  damage(e, count*p.damage*p.dmgMul*scale);
  e.poison=e.poison.filter(d=>d.remaining);
  if (!e.poison.length) delete e.poison;
}

export function spreadPoison(g,origin,visible) {
  const distance=e=>(e.x-origin.x)**2+(e.y-origin.y)**2;
  const targets=g.enemies.filter(e=>e!==origin && !e.dead && distance(e)<=110**2 &&
    (e.poison?.length || 0)<maxDoses && visible(origin,e))
    .sort((a,b)=>distance(a)-distance(b)).slice(0,g.player.contagion);
  for (const e of targets) poison(e,g.t);
  return targets;
}

export function drawPoison(ctx,e,x,y) {
  const n=e.poison.length;
  ctx.save();
  ctx.translate(x-(n-1)*4,y-(e.king?42:e.r+16));
  ctx.fillStyle="#bafa60";
  ctx.strokeStyle="#244719";
  ctx.lineWidth=1.4;
  for (let i=0;i<n;i++) {
    ctx.beginPath();
    ctx.moveTo(0,-5);
    ctx.bezierCurveTo(1,-3,3.5,0,3.5,1);
    ctx.arc(0,1,3.5,0,Math.PI);
    ctx.lineTo(0,-5);
    ctx.fill();
    ctx.stroke();
    ctx.translate(8,0);
  }
  ctx.restore();
}

// Compare actual HP lost, accounting for armor and overkill on a lethal hit.
export function weakenedHit(hp, damage, stacks = 0) {
  const reduced = damage * (1 - Math.min(maxDoses, stacks) / 10);
  const loss = Math.min(hp, reduced);
  return {loss, prevented:Math.min(hp, damage)-loss};
}
