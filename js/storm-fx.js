// Keep the discharge fixed at the impact site even when its targets die or move.
export function stormResult(g, targets, strike) {
  const {player:p,t,keeper}=g;
  const thunder=p.build.mastery==="thunder";
  const name=thunder ? "Thunderclap" : "Storm";
  if (!targets) return {born:t,label:name+" · Expired",expired:true};
  const keeperHit=targets.includes(keeper);
  const hits=targets.length-Number(keeperHit);
  const parts=[];
  if (hits) parts.push(hits+(thunder ? " hit" : " stunned"));
  if (keeperHit) parts.push("Keeper staggered");
  const points=[],origin=strike?.origin ? {...strike.origin,points:[],hits:0} : null;
  for (const e of targets) {
    if (strike?.extra?.has(e)) {
      origin.points.push({x:e.x,y:e.y});
      if (e!==keeper) origin.hits++;
    } else points.push({x:e.x,y:e.y});
  }
  return {born:t,x:p.x,y:p.y,thunder,keeperHit,hits,origin,
    label:name+" · "+(parts.join(" + ") || "Miss"),
    points};
}

// Draw a fixed, jagged stroke without consuming gameplay randomness.
function bolt(ctx,x,y,seed) {
  const d=Math.hypot(x,y)||1;
  ctx.moveTo(0,0);
  for (let i=1;i<8;i++) {
    const offset=Math.sin(i*17+seed*31)*Math.min(10,d/7);
    ctx.lineTo(x*i/8-y/d*offset,y*i/8+x/d*offset);
  }
  ctx.lineTo(x,y);
}

export function drawStorm(ctx,g,width,height) {
  const fx=g.player.build?.stormFx;
  if (!fx) return;
  const age=g.t-fx.born;
  if (age>=1.6) return;
  ctx.save();
  if (fx.thunder && age<0.65) {
    for (const site of fx.origin ? [fx.origin,fx] : [fx]) {
      ctx.save();
      ctx.translate(site.x-g.camX,site.y-g.camY);
      ctx.globalAlpha=Math.min(1,(0.65-age)*2.5);
      ctx.strokeStyle="#65bfff";
      ctx.shadowColor="#5986ff";
      ctx.shadowBlur=12;
      ctx.lineWidth=3;
      ctx.beginPath();
      ctx.arc(0,0,160*(1-(1-Math.min(1,age/0.34))**3),0,Math.PI*2);
      ctx.stroke();
      ctx.beginPath();
      bolt(ctx,24,-190,3);
      site.points.forEach(({x,y},i)=>bolt(ctx,x-site.x,y-site.y,i));
      ctx.lineJoin="round";
      ctx.lineWidth=6;
      ctx.stroke();
      ctx.shadowBlur=0;
      ctx.lineWidth=2;
      ctx.strokeStyle="#efffff";
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.globalAlpha=Math.min(1,(1.6-age)*3);
  ctx.font="bold 15px system-ui, sans-serif";
  ctx.textAlign="center";
  ctx.lineWidth=5;
  ctx.lineJoin="round";
  ctx.strokeStyle="#08101e";
  ctx.fillStyle=fx.expired ? "#ffcd90" : "#b7f6ff";
  const y=Math.min(height*0.28,120);
  ctx.strokeText(fx.label,width/2,y,width-32);
  ctx.fillText(fx.label,width/2,y,width-32);
  ctx.restore();
}
