import { Enemy } from "../js/enemy.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { castNova, frostChoices, chill, freeze, moteChill, frozenDeath, stackCount } from "../js/frost.js";
import { newRun, event } from "../js/playtest.js";
import { makeFloor } from "../js/heist-map.js";

function setup() {
  const map = makeFloor(123);
  const player = { ...map.entrance, deepFreeze:0, chainFrost:0, shatter:0, permafrost:0, classId:"wizard", level:1, hp:98, maxHp:98 };
  const enemies = [50,210,320,80].map(d=>({x:player.x+d,y:player.y}));
  return { player, enemies, map, t:1, fields:[], waves:[], count:0, keeper:{...map.entrance} };
}

test("Nova separates frozen, slowed and unaffected enemies, respecting walls",()=>{
  const g=setup();
  const [near,far,distant,hidden]=g.enemies;
  near.charge={};
  const result=castNova(g,(_,e)=>e!==hidden);
  assert.deepEqual(result,{frozen:2,slowed:1,keeperFrozen:true});
  assert.equal(near.stunnedUntil,4);
  assert.equal(near.charge,null);
  assert.equal(g.keeper.stunnedUntil,4);
  assert.equal(chill(g,far),0.45);
  assert.equal(chill(g,distant),1);
  assert.equal(hidden.stunnedUntil,undefined);
  g.t=6;
  assert.equal(chill(g,far),1);
});

test("Deep Freeze extends control, Chain Frost cannot shorten it and ice slows newcomers",()=>{
  const g=setup();
  g.player.deepFreeze=3;
  g.player.permafrost=2;
  castNova(g,()=>true);
  freeze(g.enemies[0],2,2);
  assert.equal(g.enemies[0].frozenUntil,7);
  g.t=8;
  assert.equal(chill(g,g.player),0.45);
  g.t=9;
  assert.equal(chill(g,g.player),1);
});

test("Wizard gifts leave the pool at their cap",()=>{
  const {player}=setup();
  assert.equal(frostChoices(player).length,4);
  Object.assign(player,{shatter:3,deepFreeze:3,permafrost:2,chainFrost:1});
  assert.deepEqual(frostChoices(player).map(c=>[c.id,c.rank]),[["permafrost",3]]);
});

test("journal separates the two abilities and records Nova effectiveness",()=>{
  const g=setup(), r=newRun(g);
  event(r,g,"Frost Nova",castNova(g,()=>true));
  assert.equal(r.hero,"wizard");
  assert.equal(r.novas,1);
  assert.equal(r.steps,0);
  assert.equal(r.events[0].keeperFrozen,true);
});

function stackSetup() {
  const g=setup();
  Object.assign(g.player,{stackFrost:true,coldSnap:0,frostStats:{motes:0,chain:0,kills:0}});
  return g;
}

test("each Chill stack lasts three seconds and the third freezes without refreshing while frozen",()=>{
  const g=stackSetup(), e=g.enemies[0];
  const hit=()=>moteChill(g,e,()=>true);
  hit();
  assert.equal(chill(g,e),0.85);
  g.t=2;
  hit();
  assert.equal(chill(g,e),0.7);
  g.t=4;
  assert.equal(chill(g,e),0.85);
  hit();
  hit();
  assert.equal(e.frozenUntil,5.5);
  assert.equal(stackCount(e,g.t),0);
  g.t=5;
  hit();
  assert.equal(e.frozenUntil,5.5);
  g.t=5.5;
  assert.equal(chill(g,e),1);
});

test("Cold Snap and Deep Freeze combine, spreading Chill only within sight",()=>{
  const g=stackSetup();
  Object.assign(g.player,{coldSnap:1,deepFreeze:2,chainFrost:1});
  const [a,b,c,d]=g.enemies;
  b.x=a.x+80;
  c.x=b.x+80;
  const hit=e=>moteChill(g,e,(_,other)=>other!==d);
  hit(b);
  hit(a);
  hit(a);
  assert.equal(a.frozenUntil,2.2);
  assert.equal(b.frozenUntil,2.2);
  assert.equal(stackCount(c,g.t),1);
  assert.equal(stackCount(d,g.t),0);
  assert.deepEqual(g.player.frostStats,{motes:1,chain:1,kills:0});
  assert.ok(!frostChoices(g.player).some(c=>c.id==="coldSnap"));
});

test("Nova spreads Chill once per new freeze, and Permafrost follows the fallen enemy",()=>{
  const g=stackSetup();
  const [a,b]=g.enemies;
  g.enemies=[a,b];
  g.keeper=null;
  a.x=g.player.x+160;
  Object.assign(g.player,{deepFreeze:2,permafrost:1,chainFrost:1});
  assert.equal(frostChoices(stackSetup().player).length,5);
  castNova(g,()=>true);
  castNova(g,()=>true);
  assert.equal(a.frozenUntil,6);
  assert.equal(stackCount(b,g.t),1);
  assert.equal(chill(g,g.player),1);
  frozenDeath(g,a);
  assert.equal(chill(g,a),0.45);
  assert.equal(g.player.frostStats.kills,1);
  g.t=6;
  assert.equal(chill(g,a),1);
});

test("Chain Frost selects the two nearest visible, unfrozen targets regardless of spawn order",()=>{
  const g=stackSetup();
  g.player.chainFrost=1;
  const [source,far,near,hidden,second] = g.enemies = [0,90,20,10,40].map(x=>({x,y:0}));
  for(let i=0;i<3;i++) moteChill(g,source,(_,e)=>e!==hidden);
  assert.deepEqual([near,second,far,hidden].map(e=>stackCount(e,g.t)),[1,1,0,0]);
});

test("Cold Snap shortens passive control only and Permafrost caps at six seconds",()=>{
  for (const rank of [0,1,2,3]) {
    const g=stackSetup(),e=g.enemies[0];
    Object.assign(g.player,{deepFreeze:rank,coldSnap:1,permafrost:3});
    moteChill(g,e,()=>true);
    moteChill(g,e,()=>true);
    assert.ok(Math.abs(e.frozenUntil-g.t-[0.9,1.05,1.2,1.35][rank])<1e-8);
    castNova(g,()=>true);
    assert.equal(e.frozenUntil-g.t,3+rank);
    frozenDeath(g,e);
    assert.equal(g.fields.at(-1).until-g.t,6);
  }
});

test("heavy enemies need extra stacks without additional slowing",()=>{
  for (const [kind,base] of [["runner",3],["brute",4],["husk",5]]) {
    for (const coldSnap of [0,1]) {
      const g=stackSetup(), e=g.enemies[0];
      Object.assign(e, new Enemy(kind,e));
      g.player.coldSnap=coldSnap;
      for (let i=1;i<base-coldSnap;i++) moteChill(g,e,()=>true);
      assert.equal(e.frozenUntil,undefined);
      assert.ok(chill(g,e)>=0.7);
      moteChill(g,e,()=>true);
      assert.ok(e.frozenUntil>g.t);
    }
  }
});

test("thaw protection blocks both sources for two seconds and does not consume a chain target",()=>{
  const g=stackSetup();
  g.player.chainFrost=1;
  const [a,b,c,d]=g.enemies;
  [a,b,c,d].forEach((e,i)=>e.x=a.x+10*i);
  freeze(b,0,1);
  g.t=2.99;
  moteChill(g,b,()=>true);
  for(let i=0;i<3;i++) moteChill(g,a,()=>true);
  assert.deepEqual([b,c,d].map(e=>stackCount(e,g.t)),[0,1,1]);
  g.t=3;
  moteChill(g,b,()=>true);
  assert.equal(stackCount(b,g.t),1);
});

test("King and guardian slow but never passively freeze, Nova ignores resistance and thaw",()=>{
  const g=stackSetup();
  const [king,guardian,thawed]=g.enemies;
  Object.assign(king,{king:true,kind:"brute"});
  Object.assign(guardian,{guardian:true,kind:"husk"});
  g.player.coldSnap=1;
  g.player.chainFrost=1;
  for(const e of [king,guardian]) {
    e.x=g.player.x+50;
    for(let i=0;i<10;i++) moteChill(g,e,()=>true);
    assert.equal(chill(g,e),0.7);
    assert.equal(e.frozenUntil,undefined);
  }
  thawed.x=g.player.x+80;
  freeze(thawed,0,1);
  castNova(g,()=>true);
  for(const e of [king,guardian,thawed,g.keeper]) assert.equal(e.frozenUntil,4);
  assert.equal(g.player.frostStats.motes,0);
});

test("two bonus hits complete one stack and half stacks expire independently",()=>{
  const g=stackSetup(), e=g.enemies[0];
  g.t=0;
  const bonus=()=>moteChill(g,e,()=>true,0.5);
  bonus();
  assert.equal(stackCount(e,g.t),0.5);
  assert.equal(chill(g,e),0.925);
  g.t=1;
  bonus();
  assert.equal(stackCount(e,g.t),1);
  g.t=3;
  assert.equal(stackCount(e,g.t),0.5);
  moteChill(g,e,()=>true);
  moteChill(g,e,()=>true);
  assert.equal(stackCount(e,g.t),2.5);
  bonus();
  assert.ok(e.frozenUntil>g.t);
  assert.equal(stackCount(e,g.t),0);
});

test("Cold Snap still needs four half hits and Chain Frost spreads full stacks",()=>{
  const g=stackSetup(), [a,b]=g.enemies;
  g.player.coldSnap=g.player.chainFrost=1;
  b.x=a.x+10;
  for(let i=0;i<3;i++) moteChill(g,a,()=>true,0.5);
  assert.equal(stackCount(a,g.t),1.5);
  moteChill(g,a,()=>true,0.5);
  assert.ok(a.frozenUntil>g.t);
  assert.equal(stackCount(b,g.t),1);
});

test("Nova Ice counts passive frozen kills but only direct Nova freezes leave ice",()=>{
  const g=stackSetup(), [near,outer,,hidden]=g.enemies;
  Object.assign(g.player,{novaIceOnly:true,permafrost:2,deepFreeze:3});
  for (const e of [near,outer,hidden]) {
    for (let i=0;i<3;i++) moteChill(g,e,()=>true);
  }
  castNova(g,(_,e)=>e!==hidden);
  g.t+=1;
  for (const e of [near,outer,hidden]) frozenDeath(g,e);
  assert.equal(g.player.frostStats.kills,3);
  assert.equal(g.player.frostStats.icePatches,1);
  const ice=g.fields.filter(f=>f.until>g.t);
  assert.equal(ice.length,1);
  assert.equal(ice[0].x,near.x);
  assert.equal(ice[0].until,g.t+5);
  assert.match(frostChoices(g.player).find(c=>c.id==="permafrost").desc,/Frost Nova.*6s/);
});

test("a new passive freeze after Nova thaws cannot produce ice",()=>{
  const g=stackSetup(), e=g.enemies[0];
  Object.assign(g.player,{novaIceOnly:true,permafrost:1});
  castNova(g,()=>true);
  g.t=e.frozenUntil+2;
  for (let i=0;i<3;i++) moteChill(g,e,()=>true);
  assert.ok(e.frozenUntil>g.t);
  frozenDeath(g,e);
  assert.equal(g.fields.filter(f=>f.until>g.t).length,0);
});

test("Chain Frost triggered by Nova does not grant Permafrost to indirect targets",()=>{
  const g=stackSetup(), [near,outer]=g.enemies;
  Object.assign(g.player,{novaIceOnly:true,permafrost:1,chainFrost:1});
  near.x=g.player.x+150;
  g.enemies=[near,outer];
  g.keeper=null;
  for (let i=0;i<2;i++) moteChill(g,outer,()=>true);
  castNova(g,()=>true);
  assert.ok(outer.frozenUntil>g.t);
  frozenDeath(g,outer);
  assert.equal(g.fields.filter(f=>f.until>g.t).length,0);
});
