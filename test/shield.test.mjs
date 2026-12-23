import test from "node:test";
import assert from "node:assert/strict";
import { bash, guardFactor, shieldChoices } from "../js/shield.js";
import { event, newRun } from "../js/playtest.js";

function setup() {
  const player = {x:0,y:0,quake:0,iron:0,slam:0,rush:0,classId:"warrior"};
  return {player,t:10,enemies:[],map:{rooms:[]},waves:[]};
}

test("bash interrupts charges in sight and stops pushing at walls", () => {
  const g = setup();
  const foe = {x:20,y:0,charge:{}};
  const behind = {x:-30,y:0};
  const far = {x:140,y:0};
  g.enemies = [foe, behind, far];
  g.keeper = {x:45,y:0};
  const result = bash(g, (_,e)=> e.x>=0, (e,dx)=>{
    if(e.x+dx>45) return 0;
    return e.x+=dx;
  });
  assert.deepEqual(result.struck,[foe]);
  assert.equal(foe.charge,null);
  assert.equal(foe.x,45);
  assert.equal(foe.stunnedUntil,12);
  assert.equal(g.keeper.stunnedUntil,12);
  assert.equal(result.keeperStunned,true);
  assert.equal(behind.stunnedUntil,undefined);
  assert.equal(far.stunnedUntil,undefined);
});

test("Iron Will expires into half damage and Slam healing caps at six enemies",()=>{
  const g = setup();
  Object.assign(g.player,{iron:1,slam:2});
  g.enemies = Array.from({length:10},()=>({x:50,y:0}));
  assert.equal(bash(g,()=>true,()=>0).healing,24);
  assert.equal(guardFactor(g.player,10),0);
  assert.equal(guardFactor(g.player,11),0.5);
  assert.equal(guardFactor(g.player,13),1);
});

test("maxed shield gifts retire and the journal counts bashes",()=>{
  const g = setup();
  assert.equal(shieldChoices(g.player).length,4);
  Object.assign(g.player,{iron:3,slam:3,rush:1,quake:2});
  assert.deepEqual(shieldChoices(g.player).map(c=>[c.id,c.rank]),[["quake",3]]);
  const run = newRun(g);
  event(run,g,"Shield Bash",{struck:2});
  assert.equal(run.bashes,1);
  assert.equal(run.events[0].struck,2);
});
