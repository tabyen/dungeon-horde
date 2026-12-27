import { TILE } from "./map.js";

export const ringRadius=4*TILE;
export const banishGoal=5;

export function insideRing(g) {
  return !!g.keeper && Math.hypot(g.player.x-g.keeper.x,g.player.y-g.keeper.y)<=ringRadius;
}

// Called only for player kills. Delayed poison and decoy kills use the hero's
// position at death, so throwing a projectile into the circle isn't enough.
export function countBanishKill(g) {
  const b=g.player.build;
  if (b?.escape!=="banish" || !g.keeper || b.kills>=banishGoal) return;
  const counted=!b.ringTrial || insideRing(g);
  if (counted) b.kills++;
  return {counted,kills:b.kills};
}

export function crystalStatus(g) {
  const total=g.map.crystals.length, left=total-g.count;
  return left ? `${g.count} of ${total} crystals · ${left} ${left===1?"remains":"remain"}` :
    `◆ All ${total} crystals · Escape for a Full Clear`;
}

// Count only additional HP actually removed by the mark, excluding overkill.
export function markedDamage(run,g,e,base) {
  if (!(g.t<e.markUntil)) return base;
  const damage=base*1.75;
  if (g.player.build?.ringTrial) {
    const bonus=Math.max(0,Math.min(e.hp,damage)-base);
    run.arcaneBonus=Math.round(((run.arcaneBonus||0)+bonus)*100)/100;
  }
  return damage;
}

export function drawSignals(ctx,g) {
  const b=g.player.build;
  ctx.save();
  ctx.translate(-g.camX,-g.camY);
  function arc(at,r,color,width,portion=1) {
    ctx.beginPath();
    ctx.arc(at.x,at.y,r,-Math.PI/2,Math.PI*(2*portion-0.5));
    ctx.lineWidth=width;
    ctx.strokeStyle=color;
    ctx.stroke();
  }
  if (g.keeper && b.escape==="banish") {
    const inside=insideRing(g);
    arc(g.keeper,ringRadius,"#160a08",5);
    ctx.setLineDash(inside?[]:[10,6]);
    arc(g.keeper,ringRadius,inside?"#ffe680":"#ff8066",3);
    ctx.setLineDash([]);
    arc(g.keeper,ringRadius-6,"#fff1b1",4,b.kills/banishGoal);
    arc(g.player,g.player.r+4,inside?"#ffe680":"#ff8066",2);
  }
  for (const wave of b.ruptures) {
    const t=(g.t-wave.born)/0.65;
    ctx.globalAlpha=Math.max(0,1-t*t);
    arc(wave,160*(1-(1-t)**3),"#cb6fff",5);
    arc(wave,150*(1-(1-t)**3),"#fff0ff",1.5);
  }
  ctx.globalAlpha=1;
  if (b.path==="arcanePath") for (const e of g.enemies) {
    if (e.dead || !(g.t<e.markUntil)) continue;
    const left=e.markUntil-g.t;
    const y=e.y-Math.max(e.r+28,46);
    ctx.save();
    ctx.translate(e.x,y);
    ctx.rotate(Math.PI/4);
    ctx.fillStyle="#340946";
    ctx.fillRect(-10,-10,20,20);
    ctx.lineWidth=2;
    ctx.strokeStyle="#ee99ff";
    ctx.strokeRect(-10,-10,20,20);
    ctx.rotate(-Math.PI/4);
    ctx.font="bold 13px system-ui";
    ctx.textAlign="center";
    ctx.textBaseline="middle";
    ctx.fillStyle="#fff4ff";
    ctx.fillText(Math.ceil(left),0,0);
    ctx.restore();
  }
  ctx.restore();
}
