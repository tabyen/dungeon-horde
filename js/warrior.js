export const weapons = {
  sword: {name: "Sweeping Sword", reach: 105, cooldown: 0.56, multiplier: 1.65,
    copy: "Your sword sweeps toward the nearest foe and pushes crowds back."},
  axes8: {name: "Returning Axes", reach: 165, cooldown: 0.74, multiplier: 1.1,
    copy: "Hit three foes each way. Move to steer the stronger return."},
  axes: {name: "Returning Axes", reach: 195, cooldown: 0.74, multiplier: 1.1,
    copy: "Axes pierce twice. Move to steer their return."},
};

const halfArc = Math.PI * 0.56;
export function sweep(player, aim, enemies, visible, move, strike) {
  const radius = weapons.sword.reach * player.area;
  const angle = Math.atan2(aim.y-player.y, aim.x-player.x);
  for (const e of enemies.slice()) {
    const dx = e.x-player.x, dy = e.y-player.y;
    const d = Math.hypot(dx,dy);
    if (e.dead || d > radius + e.r || !visible(player,e)) continue;
    if (d > e.r && Math.cos(Math.atan2(dy,dx)-angle) < Math.cos(halfArc)) continue;
    strike(e,"Sword");
    if (e.dead || !d) continue;
    const push = e.king || e.kind === "husk" ? 1 : 4;
    for (let i=0; i<4; i++) move(e, dx/d*push, dy/d*push);
  }
  return { x:player.x, y:player.y, angle, radius };
}

export function attackRate(p) {
  return p.atkSpd * (p.weapon === "axes8" ? 1 + 0.4*(p.projectiles-1) : p.projectiles);
}

export function throwAxe(p, aim, damage) {
  const angle = Math.atan2(aim.y-p.y,aim.x-p.x);
  const revised = p.weapon === "axes8";
  const reach = revised ? weapons.axes8.reach : weapons.axes.reach;
  return {x:p.x,y:p.y,angle,spin:angle,remaining:reach*p.area,
    outboundDamage:damage*(revised ? 0.85 : 1), returnDamage:damage*(revised ? 1.25 : 1),
    limit:revised ? 3+p.pierce : Infinity,
    returning:false,hit:new Set(),trail:[]};
}

// One hit per foe on each leg. A returning axe can cross masonry to reach
// its owner, but can't hit through it or attack monsters hidden from view.
export function advanceAxe(a, dt, p, enemies, map, visible, strike) {
  a.trail.unshift([a.x,a.y]);
  if (a.trail.length > 6) a.trail.pop();
  a.spin += dt*19;
  let travel = dt * (a.returning ? Math.max(440,p.speed+120) : 360);
  while (travel > 0) {
    const distance = Math.hypot(p.x-a.x,p.y-a.y);
    if (a.returning && distance <= 6) return false;
    const step = Math.min(6, travel, a.returning ? distance : a.remaining);
    const angle = a.returning ? Math.atan2(p.y-a.y,p.x-a.x) : a.angle;
    const x = a.x+Math.cos(angle)*step, y = a.y+Math.sin(angle)*step;
    const wall = map.circleHitsWall(x,y,4);
    if (!a.returning && (wall || step <= 0)) {
      a.returning = true;
      a.hit.clear();
      continue;
    }
    a.x=x;
    a.y=y;
    travel -= step;
    if (!a.returning) a.remaining -= step;
    if (!wall && a.hit.size < a.limit) {
      for (const e of enemies) {
        if (e.dead || a.hit.has(e.id) || Math.hypot(e.x-x,e.y-y)>e.r+10) continue;
        if (!visible(a,e) || (a.returning && !visible(p,e))) continue;
        a.hit.add(e.id);
        strike(e,a.returning ? "Axe return" : "Axe throw",a.returning ? a.returnDamage : a.outboundDamage);
        if (a.hit.size >= a.limit) {
          // Turn near the center of the last body so the return can hit it too.
          if (!a.returning) a.remaining = Math.min(a.remaining, e.r+10);
          break;
        }
      }
    }
  }
  return true;
}

export function drawSteel(ctx,p,time,screen) {
  const s = p.slash;
  if (s && time < s.until) {
    const t = 1-(s.until-time)/s.duration;
    const end = s.angle+s.direction*halfArc*(2*t-1);
    const start = s.angle+s.direction*halfArc*(2*Math.max(0,t-0.55)-1);
    ctx.save();
    ctx.translate(...screen(s.x,s.y));
    ctx.globalAlpha = Math.min(1, (1-t)*4);
    ctx.beginPath();
    ctx.arc(0,0,s.radius,start,end,s.direction<0);
    ctx.strokeStyle="#ffe49c";
    ctx.lineWidth=2;
    ctx.stroke();
    ctx.arc(0,0,s.radius*0.38,end,start,s.direction>0);
    ctx.closePath();
    const glint=ctx.createRadialGradient(0,0,0,0,0,s.radius);
    glint.addColorStop(0.35,"#ffc95200");
    glint.addColorStop(1,"#ffe39b77");
    ctx.fillStyle=glint;
    ctx.fill();
    ctx.rotate(end);
    ctx.fillStyle="#c08b42";
    ctx.fillRect(12,-2,16,4);
    ctx.fillRect(24,-9,4,18);
    ctx.beginPath();
    ctx.moveTo(28,-4);
    ctx.lineTo(s.radius-14,-3);
    ctx.lineTo(s.radius,0);
    ctx.lineTo(s.radius-14,3);
    ctx.lineTo(28,4);
    ctx.closePath();
    ctx.fillStyle="#f9faf2";
    ctx.fill();
    ctx.restore();
  }
  for (const a of p.axes) {
    ctx.save();
    ctx.strokeStyle=a.returning ? "#80e3ff99" : "#ffbe5788";
    ctx.lineWidth=4;
    ctx.beginPath();
    ctx.moveTo(...screen(a.x,a.y));
    for (const point of a.trail) ctx.lineTo(...screen(...point));
    ctx.stroke();
    ctx.translate(...screen(a.x,a.y));
    ctx.rotate(a.spin);
    ctx.fillStyle="#522f18";
    ctx.fillRect(-13,-3,25,6);
    ctx.fillStyle="#dfaa5f";
    ctx.fillRect(-13,-1.5,25,3);
    ctx.beginPath();
    ctx.moveTo(3,0);
    ctx.lineTo(-1,-10);
    ctx.quadraticCurveTo(9,-15,14,-9);
    ctx.lineTo(11,0);
    ctx.lineTo(14,9);
    ctx.quadraticCurveTo(9,15,-1,10);
    ctx.closePath();
    ctx.fillStyle=a.returning ? "#a3e6ff" : "#ffe0a2";
    ctx.fill();
    ctx.strokeStyle="#432b1a";
    ctx.lineWidth=1.5;
    ctx.stroke();
    ctx.restore();
  }
}
