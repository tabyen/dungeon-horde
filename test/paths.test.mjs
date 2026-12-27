import test from "node:test";
import assert from "node:assert/strict";
import { newBuild,milestone,cappedPool,levelPool,takeRank,castPath,advancePath,inField,holdHeart,standRadius,escapeGoal } from "../js/paths.js";
import {chill} from "../js/frost.js";

function setup(path,mastery) {
  const player={x:0,y:0,build:{...newBuild(),path,mastery}};
  return {player,fields:[],enemies:[],map:{heart:{x:0,y:0}},t:1};
}
const visible=()=>true;
test("milestones offer unique paths and a matching, exclusive mastery",()=>{
  const b=newBuild();
  assert.equal(milestone(b,4),undefined);
  const paths=milestone(b,5).cards;
  assert.equal(paths.length,3);
  const ids=new Set();
  for(const p of paths) {
    b.path=p.id;
    assert.equal(milestone(b,10),undefined);
    const cards=milestone(b,11).cards;
    assert.equal(cards.length,3);
    for(const c of cards) ids.add(c.id);
  }
  assert.equal(ids.size,9);
  b.mastery="wideStorm";
  assert.equal(milestone(b,15),undefined);
});

test("limited gifts leave the pool and fresh runs reset all ranks",()=>{
  const b=newBuild();
  for(const id of ["damage","multi","haste","boots","area","ricochet","armor","vital"]) {
    const limit=["armor","vital"].includes(id)?3:2;
    for(let rank=1;rank<=limit;rank++) {
      assert.equal(cappedPool(b,[{id}])[0].rank,rank);
      assert.ok(takeRank(b,id));
    }
    assert.equal(takeRank(b,id),false);
    assert.deepEqual(cappedPool(b,[{id}]),[]);
    assert.equal(cappedPool(newBuild(),[{id}])[0].rank,1);
  }
});
test("declines skip one normal offer without starving small pools",()=>{
  const pool=["a","b","c","d","e"].map(id=>({id,name:id}));
  const last={picked:"b",offered:pool.slice(0,3)};
  assert.deepEqual(levelPool(pool,last).map(c=>c.id),["b","d","e"]);
  assert.equal(levelPool(pool.slice(0,4),last).length,4);
});

test("Frost slows heavies according to their own resistance and skating triggers once",()=>{
  const g=setup("frostPath","skate");
  castPath(g,visible);
  assert.ok(inField(g));
  assert.equal(chill(g,{x:5,y:0,iceSpeed:0.9}),0.9);
  g.player.x=130;
  advancePath(g,visible);
  g.t=2;
  advancePath(g,visible);
  assert.equal(g.player.build.sprintUntil,4);
  assert.equal(g.fields[0].until,6);
  const wide=setup("frostPath","glacier");
  castPath(wide,visible);
  assert.equal(wide.fields[0].radius,180);
  assert.equal(wide.fields[0].until,9);
});

test("Arcane marks by maximum HP and respects walls and range",()=>{
  const g=setup("arcanePath","doubleMark");
  g.enemies=[10,80,50,90,100].map(maxHp=>({maxHp,x:maxHp===100?400:20,y:0}));
  castPath(g,(_,e)=>e.maxHp!==90);
  assert.deepEqual(g.enemies.map(e=>e.markUntil),[undefined,7,7,undefined,undefined]);
});

test("Storm needs real displacement before expiry and cannot fire twice",()=>{
  const g=setup("stormPath","wideStorm");
  g.keeper={x:370,y:0};
  castPath(g,visible);
  g.player.x=143;
  assert.equal(advancePath(g,visible),undefined);
  g.player.x=144;
  assert.deepEqual(advancePath(g,visible).targets,[g.keeper]);
  assert.equal(g.keeper.stunnedUntil,4);
  assert.equal(advancePath(g,visible),undefined);
  castPath(g,visible);
  g.player.x=0;
  g.t+=4;
  assert.equal(advancePath(g,visible),undefined);
});
test("Last Stand requires 12 continuous seconds in the ring",()=>{
  const g=setup();
  g.player.build.escape="stand";
  assert.equal(holdHeart(g,11),false);
  g.player.x=standRadius+1;
  assert.equal(holdHeart(g,1),false);
  assert.match(escapeGoal(g.player.build),/12s/);
  g.player.x=0;
  assert.equal(holdHeart(g,12),true);
});

import {stormResult} from "../js/storm-fx.js";

test("Thunderclap distinguishes misses, timeouts, hit counts and Keeper staggers",()=>{
  const g=setup("stormPath","thunder");
  g.keeper={x:10,y:0};
  assert.equal(stormResult(g,[]).label,"Thunderclap · Miss");
  assert.equal(stormResult(g).label,"Thunderclap · Expired");
  assert.equal(stormResult(g,[g.keeper]).label,"Thunderclap · Keeper staggered");
  const enemy={x:60,y:30};
  const fx=stormResult(g,[enemy,g.keeper]);
  enemy.x=90;
  assert.equal(fx.label,"Thunderclap · 1 hit + Keeper staggered");
  assert.equal(fx.points[0].x,60);
  g.player.build.mastery="wideStorm";
  assert.equal(stormResult(g,[enemy]).label,"Storm · 1 stunned");
});

test("dual Thunderclap checks sight from each end and counts overlapping targets once",()=>{
  const g=setup("stormPath","thunder");
  g.player.build.dualStrike=true;
  const [start,both,end,blocked,dead]=g.enemies=[-60,80,230,-100,-30].map(x=>({x,y:0}));
  dead.dead=true;
  g.keeper={x:50,y:0};
  castPath(g,visible);
  g.player.x=150;
  const shot=advancePath(g,(_,e)=>e!==blocked);
  assert.deepEqual(shot.targets,[both,end,g.keeper,start]);
  assert.deepEqual([...shot.extra],[start]);
  assert.equal(blocked.stunnedUntil,undefined);
  assert.equal(start.stunnedUntil,g.t+2);
  const fx=stormResult(g,shot.targets,shot);
  assert.equal(fx.hits,3);
  assert.equal(fx.origin.hits,1);
  assert.equal(fx.keeperHit,true);
  assert.equal(fx.origin.x,0);
  assert.equal(advancePath(g,visible),undefined);
});

test("only Build 30 Thunderclap adds a second strike, including when only the origin sees the Keeper",()=>{
  for(const [dual,mastery] of [[false,"thunder"],[true,"tailwind"],[true,"thunder"]]) {
    const g=setup("stormPath",mastery);
    g.player.build.dualStrike=dual;
    g.keeper={x:-40,y:0};
    castPath(g,visible);
    g.player.x=150;
    const shot=advancePath(g,visible);
    const fx=stormResult(g,shot.targets,shot);
    assert.equal(fx.keeperHit,dual && mastery==="thunder");
    assert.equal(fx.hits,0);
    if (fx.origin) assert.equal(fx.origin.hits,0);
  }
});
