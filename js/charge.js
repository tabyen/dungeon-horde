import {TILE} from "./map.js";

const reach = 6*TILE;
const speed = reach/0.3;

export function startCharge(g, x, y) {
  const p=g.player;
  const length=Math.hypot(x,y);
  if (length<=0.01) return null;
  const dx=x/length, dy=y/length;
  if (g.map.circleHitsWall(p.x+dx*4,p.y+dy*4,p.r)) return null;
  p.guardUntil=g.t+3;
  p.immuneUntil=g.t+p.iron;
  return {x:p.x,y:p.y,dx,dy,born:g.t,distance:0,hit:new Set(),keeperStunned:false,blocked:false};
}

// Take small steps even at low frame rates so walls and small enemies cannot be skipped.
export function advanceCharge(g,c,dt,visible,strike) {
  const p=g.player;
  function contact(e,keeper=false) {
    if (e.dead || c.hit.has(e) || (keeper && c.keeperStunned)) return;
    if (Math.hypot(e.x-p.x,e.y-p.y)>24+(keeper?26:e.r) || !visible(p,e)) return;
    e.stunnedUntil=Math.max(e.stunnedUntil||0,g.t+2);
    if (keeper) {
      c.keeperStunned=true;
      return;
    }
    e.charge=null;
    e.awake=true;
    c.hit.add(e);
    strike(e,p.damage*p.dmgMul*(1+p.quake));
  }
  let travel=Math.min(dt*speed,reach-c.distance);
  while(travel>0) {
    const step=Math.min(4,travel);
    const x=p.x+c.dx*step, y=p.y+c.dy*step;
    if(g.map.circleHitsWall(x,y,p.r)) {
      c.blocked=true;
      break;
    }
    p.x=x;
    p.y=y;
    c.distance+=step;
    travel-=step;
    for(const enemy of g.enemies) contact(enemy);
    if(g.keeper) contact(g.keeper,true);
  }
  return c.blocked || c.distance>=reach-0.001;
}

export function drawCharge(ctx,c,now,screen) {
  const age=now-c.born;
  if(age>0.55) return;
  ctx.save();
  ctx.translate(...screen(c.x,c.y));
  ctx.rotate(Math.atan2(c.dy,c.dx));
  ctx.globalAlpha=Math.min(1,(0.55-age)*4);
  const d=c.distance;
  const gold=ctx.createLinearGradient(0,0,d+1,0);
  gold.addColorStop(0,"#ffd27200");
  gold.addColorStop(1,"#ffc15288");
  ctx.fillStyle=gold;
  ctx.fillRect(0,-16,d,32);
  ctx.strokeStyle="#ffe4a7";
  ctx.lineWidth=2;
  for(const side of [-1,1]){
    ctx.beginPath();
    ctx.moveTo(d*0.35,side*10);
    ctx.lineTo(d,side*18);
    ctx.stroke();
  }
  ctx.lineWidth=5;
  ctx.beginPath();
  ctx.arc(d,0,21,-1.2,1.2);
  ctx.stroke();
  ctx.restore();
}

// Use the same clearance and four-pixel samples as the live charge.
export function chargePreview(g,x,y) {
  const length=Math.hypot(x,y);
  if(length<=0.01) return null;
  const dx=x/length,dy=y/length,p=g.player;
  let distance=0;
  for(let d=4;d<=reach;d+=4) {
    if(g.map.circleHitsWall(p.x+dx*d,p.y+dy*d,p.r)) break;
    distance=d;
  }
  return {dx,dy,distance,blocked:distance<reach,ready:distance>=TILE/2};
}

export function drawAim(ctx,p,screen,aim,focus) {
  ctx.save();
  ctx.translate(...screen(p.x,p.y));
  ctx.lineWidth=3;
  ctx.strokeStyle="#1b100ad9";
  ctx.beginPath();
  ctx.arc(0,0,28,0,2*Math.PI);
  ctx.stroke();
  ctx.strokeStyle="#ffdb82";
  ctx.beginPath();
  ctx.arc(0,0,28,-Math.PI/2,2*Math.PI*focus-Math.PI/2);
  ctx.stroke();
  if(aim) {
    const {dx,dy,distance:d,ready,blocked}=aim;
    ctx.rotate(Math.atan2(dy,dx));
    ctx.lineJoin="round";
    if(ready) {
      ctx.fillStyle="#ffc34a38";
      ctx.fillRect(0,-22,d,44);
      ctx.beginPath();
      ctx.moveTo(0,-4);
      ctx.lineTo(d-14,-4);
      ctx.lineTo(d-14,-12);
      ctx.lineTo(d,0);
      ctx.lineTo(d-14,12);
      ctx.lineTo(d-14,4);
      ctx.lineTo(0,4);
      ctx.closePath();
      ctx.strokeStyle="#382106";
      ctx.stroke();
      ctx.fillStyle="#ffdb79";
      ctx.fill();
    }
    if(blocked) {
      ctx.strokeStyle="#ff7960";
      ctx.beginPath();
      ctx.moveTo(d+5,-13);
      ctx.lineTo(d+5,13);
      ctx.stroke();
    }
  }
  ctx.restore();
}
