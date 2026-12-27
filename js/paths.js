// Build 29. Paths occupy ordinary level picks, never chest rewards.
const caps = {damage:2, haste:2, boots:2, multi:2, ricochet:2, area:2, armor:3, vital:3};
const card = (id,name,desc) => ({id,name,desc});
const paths = [
  card("frostPath","Frost","Your skill leaves a slowing ice field where you cast it for 5s. Heavy foes resist."),
  card("arcanePath","Arcane","Your skill marks the toughest visible foe nearby. Deal 75% more damage to it for 6s."),
  card("stormPath","Storm","After using your skill, move 4½ tiles away within 4s to stun nearby foes for 2s."),
];
const advanced = {
  frostPath:[
    card("shelter","Ice Shelter","Take half damage while standing on your skill’s ice field."),
    card("glacier","Glacier","Your skill’s ice field spreads 50% farther and lasts 8s."),
    card("skate","Ice Skates","Leave your skill’s ice field to sprint 40% faster for 3s. Once per cast."),
  ],
  arcanePath:[
    card("drain","Soul Tap","Kill a marked foe before the mark fades to heal 18 HP."),
    card("rupture","Rupture","Kill a marked foe to stun nearby enemies, including the Keeper, for 3s."),
    card("doubleMark","Twin Sigils","Mark the two toughest nearby foes with each skill use."),
  ],
  stormPath:[
    card("thunder","Thunderclap","Cross the blue ring to strike stunned foes for double weapon damage. The Keeper only staggers."),
    card("tailwind","Tailwind","Sprint 40% faster for 3s after you trigger your storm."),
    card("wideStorm","Rolling Thunder","Your storm reaches 50% farther and stuns for 3s."),
  ],
};
export const escapes = [
  card("flight","Homeward","Recover up to 45 HP. Reach the gold entrance with the Keeper in pursuit."),
  card("banish","Banishment","No heal. Slay 5 foes to banish the Keeper. Reach the gold entrance to escape."),
  card("stand","Last Stand","No heal. Survive 12s inside the Heart ring to escape here. Leaving resets progress."),
];

export function escapeCards(build) {
  if (!build.ringTrial) return escapes;
  return escapes.map(c=>c.id!=="banish" ? c : {...c,
    desc:"No heal. Kill 5 foes while inside the Keeper’s ring to banish it. Escape at the gold entrance."});
}

export function newBuild(dualStrike=false,ringTrial=false) {
  return {dualStrike,ringTrial,ruptures:[],ranks:{}, path:null, mastery:null, escape:null, kills:0, held:0,
    field:null, storm:null, stormFx:null, sprintUntil:0};
}

function masteryCards(build) {
  const cards=advanced[build.path];
  if (!build.dualStrike || build.path!=="stormPath") return cards;
  return cards.map(c=>c.id==="thunder" ? {...c,
    desc:"Strike at both ends of your move. Each foe takes double weapon damage once. The Keeper only staggers."} : c);
}

export function milestone(build,level) {
  if (!build.path && level>=5) return {slot:"path",title:"Choose a path",cards:paths};
  if (build.path && !build.mastery && level>=11) return {
    slot:"mastery",title:paths.find(c=>c.id===build.path).name+" mastery",cards:masteryCards(build)};
}

export function cappedPool(build,pool) {
  return pool.flatMap(c=>{
    const limit=caps[c.id];
    if (!limit) return [c];
    const rank=(build.ranks[c.id]||0)+1;
    if (rank>limit) return [];
    return [{...c,rank,limit}];
  });
}

// Skip last round’s declined cards when enough fresh ones remain.
// Chests use the full class-first pool, even when a class card just appeared.
export function levelPool(pool,last) {
  if (!last?.picked) return pool;
  const declined=last.offered.filter(c=>c.name!==last.picked);
  const fresh=pool.filter(c=>!declined.some(d=>c.id===d.id));
  return fresh.length>=3 ? fresh : pool;
}

export function takeRank(build,id) {
  if (!caps[id]) return true;
  const rank=(build.ranks[id]||0)+1;
  if (rank>caps[id]) return false;
  build.ranks[id]=rank;
  return true;
}

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export function castPath(g,visible) {
  const p=g.player,b=p.build;
  if (!b?.path) return;
  const at={x:p.x,y:p.y};
  if (b.path==="frostPath") {
    const large=b.mastery==="glacier";
    b.field={...at,born:g.t,until:g.t+(large?8:5),radius:large?180:120,resistible:true};
    g.fields.push(b.field);
  } else if (b.path==="arcanePath") {
    const targets=g.enemies.filter(e=>!e.dead && distance(p,e)<=320 && visible(p,e))
      .sort((a,b)=>b.maxHp-a.maxHp).slice(0,b.mastery==="doubleMark"?2:1);
    for (const e of targets) e.markUntil=g.t+6;
    return {marked:targets.map(e=>e.label)};
  } else if (b.path==="stormPath") {
    b.storm={...at,until:g.t+4};
  }
}
export function inField(g) {
  const f=g.player.build?.field;
  return f && g.t<f.until && distance(g.player,f)<=f.radius;
}

export function stunAround(g,at,radius,seconds,visible,exclude=null) {
  const targets=g.enemies.filter(e=>!e.dead && !exclude?.has(e) && distance(at,e)<=radius && visible(at,e));
  if (g.keeper && !exclude?.has(g.keeper) && distance(at,g.keeper)<=radius && visible(at,g.keeper)) targets.push(g.keeper);
  for (const e of targets) {
    e.stunnedUntil=Math.max(e.stunnedUntil||0,g.t+seconds);
    e.charge=null;
    e.awake=true;
  }
  return targets;
}

export function advancePath(g,visible) {
  const b=g.player.build;
  if (b.mastery==="skate" && b.field && g.t<b.field.until && !inField(g)) {
    b.sprintUntil=g.t+3;
    b.field=null;
  }
  if (!b.storm) return;
  if (g.t>=b.storm.until) { b.storm=null; return; }
  if (distance(g.player,b.storm)<144) return;
  const origin=b.storm;
  b.storm=null;
  if (b.mastery==="tailwind") b.sprintUntil=g.t+3;
  const wide=b.mastery==="wideStorm";
  const targets=stunAround(g,g.player,wide?240:160,wide?3:2,visible);
  if (!b.dualStrike || b.mastery!=="thunder") return {targets};
  // Resolve the original destination strike first so overlap never doubles a hit.
  const extra=stunAround(g,origin,160,2,visible,new Set(targets));
  return {targets:targets.concat(extra),origin,extra:new Set(extra)};
}

export const standRadius=144;
export function holdHeart(g,dt) {
  const b=g.player.build;
  b.held=distance(g.player,g.map.heart)<=standRadius ? b.held+dt : 0;
  return b.held>=12;
}
export function escapeGoal(b) {
  if (b?.escape==="stand") return "Stay inside · "+Math.ceil(12-b.held)+"s or exit";
  if (b?.escape==="banish" && b.kills<5) return "Banish · "+b.kills+"/5 kills or exit";
  return "Escape to the gold entrance";
}

export function drawPath(ctx,g) {
  const p=g.player,b=p.build;
  ctx.save();
  ctx.translate(-g.camX,-g.camY);
  function ring(at,r,color,progress=1) {
    ctx.beginPath();
    ctx.arc(at.x,at.y,r,-Math.PI/2,Math.PI*(2*progress-0.5));
    ctx.strokeStyle=color;
    ctx.lineWidth=3;
    ctx.stroke();
  }
  if (b.escape==="stand") {
    ring(g.map.heart,standRadius,"#edaa54");
    ring(g.map.heart,standRadius-5,"#fff4bd",b.held/12);
  }
  if (b.storm) {
    ctx.setLineDash([8,5]);
    ring(b.storm,144,"#88eeff");
    ctx.setLineDash([]);
    ring(p,p.r+6,"#efffff",(b.storm.until-g.t)/4);
  }
  if (b.path==="arcanePath") for (const e of g.enemies) {
    if (g.t<e.markUntil) ring(e,e.r+5,"#ff90ed",(e.markUntil-g.t)/6);
  }
  ctx.restore();
}

export function buildSummary(b) {
  if (b.escape) return escapeCards(b).find(c=>c.id===b.escape).desc+" The gold entrance always works.";
  const path=paths.find(c=>c.id===b.path);
  if (!path) return "Choose a path at level 5 and a mastery at level 11. Steal the Heart to choose your escape.";
  const mastery=masteryCards(b).find(c=>c.id===b.mastery);
  return path.name+" · "+path.desc+" "+(mastery ? mastery.name+" · "+mastery.desc : "Choose a mastery at level 11.");
}
