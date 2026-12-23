import test from "node:test";
import assert from "node:assert/strict";
import {startCharge,advanceCharge} from "../js/charge.js";
import {shieldChoices} from "../js/shield.js";

function arena(wall=Infinity) {
  return {t:4,map:{circleHitsWall:(x,y,r)=>x+r>wall},
    player:{x:0,y:0,r:10,damage:12,dmgMul:1.5,quake:1,iron:2,slam:0,rush:0},
    enemies:[20,80,124,175].map(x=>({x,y:0,r:9}))};
}
test("a charge sweeps six tiles and stuns each visible target once, including the Keeper",()=>{
  const g=arena();
  g.keeper={x:90,y:0};
  const c=startCharge(g,1,0);
  const hits=[];
  for(let i=0;i<6;i++) advanceCharge(g,c,.05,(p,e)=>e.x!==80,(e,damage)=>hits.push(damage));
  assert.deepEqual(hits,[36,36,36]);
  assert.equal(g.player.x,192);
  assert.equal(g.keeper.stunnedUntil,6);
  assert.equal(c.keeperStunned,true);
  assert.equal(g.player.immuneUntil,6);
  assert.equal(g.player.guardUntil,7);
});
test("no aim or no clearance leaves the shield unused, walls stop the sweep",()=>{
  const g=arena(10);
  assert.equal(startCharge(g,0,0),null);
  assert.equal(startCharge(g,1,0),null);
  assert.equal(g.player.guardUntil,undefined);
  const h=arena(52), c=startCharge(h,1,0);
  assert.ok(advanceCharge(h,c,1,()=>true,()=>{}));
  assert.equal(c.blocked,true);
  assert.equal(h.player.x,40);
  assert.equal(c.hit.size,1);
});
test("diagonal range and charge gifts",()=>{
  const g=arena(),c=startCharge(g,-1,1);
  advanceCharge(g,c,.3,()=>true,()=>{});
  assert.ok(Math.abs(Math.hypot(g.player.x,g.player.y)-192)<.001);
  const cards=shieldChoices(g.player,true);
  assert.ok(cards.every(card=>!card.desc.toLowerCase().includes("bash")));
  assert.match(cards[0].desc,/300%/);
});
