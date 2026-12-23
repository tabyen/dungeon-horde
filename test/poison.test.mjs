import {test} from "node:test";
import assert from "node:assert/strict";
import {weakenedHit, poison, tickPoison, spreadPoison, poisonChoices} from "../js/poison.js";

function setup() {
  const player={damage:10,dmgMul:1,venom:0,contagion:0,nightshade:0};
  return {t:0,player,enemies:[],decoy:null};
}

test("a dose ticks six times, even through a move into Shadow Step",()=>{
  const g=setup(), e={};
  const hits=[];
  poison(e,0);
  for(const time of [.49,.5,1,1.5,2,2.5,3,3.5]) {
    g.t=time;
    if(time===1.5) g.decoy={};
    tickPoison(g,e,(_,n)=>hits.push(n));
  }
  assert.deepEqual(hits,Array(6).fill(.8));
  assert.equal(e.poison,undefined);
});

test("refreshing at the cap preserves the next tick and replaces only the oldest dose",()=>{
  const g=setup(),e={};
  for (const time of [0,.1,.2,.3,.4]) poison(e,time);
  assert.equal(e.poison.length,3);
  g.t=.51;
  let total=0;
  tickPoison(g,e,(_,n)=>total+=n);
  assert.equal(total,.8);
  g.t=3.3;
  tickPoison(g,e,(_,n)=>total+=n);
  assert.ok(Math.abs(total-14.4)<1e-9);
  assert.equal(e.poison,undefined);
});

test("Nightshade doubles poison only during Shadow Step, and maxed gifts retire",()=>{
  const g=setup(),e={};
  assert.equal(poisonChoices(g.player).length,3);
  Object.assign(g.player,{venom:3,contagion:3,nightshade:1});
  assert.deepEqual(poisonChoices(g.player),[]);
  poison(e,0);
  const hits=[];
  for(const decoy of [null,{},null]) {
    g.t+=.5;
    g.decoy=decoy;
    tickPoison(g,e,(_,n)=>hits.push(n));
  }
  assert.deepEqual(hits,[2,4,2]);
});

test("Contagion spreads on the last tick, choosing the nearest eligible foes in sight",()=>{
  const g=setup(),origin={x:0,y:0};
  g.player.contagion=2;
  const [far,near,hidden,second,full,dead]=g.enemies=[111,35,10,50,20,15].map(x=>({x,y:0}));
  dead.dead=true;
  for(let i=0;i<3;i++)poison(full,0);
  poison(origin,0);
  g.t=3;
  tickPoison(g,origin,e=>{
    assert.ok(e.poison);
    e.dead=true;
    assert.deepEqual(spreadPoison(g,e,(_,target)=>target!==hidden),[near,second]);
  });
  assert.deepEqual([near,second,far,hidden,full,dead].map(e=>e.poison?.length || 0),[1,1,0,0,3,0]);
});

test("weakening tracks active stacks and caps damage reduction at 30 percent",()=>{
  const e={};
  for (const expected of [20,18,16,14,14]) {
    const {loss}=weakenedHit(126,20,e.poison?.length);
    assert.equal(loss,expected);
    poison(e,0);
  }
  const g=setup();
  g.t=3;
  tickPoison(g,e,()=>{});
  assert.equal(weakenedHit(126,20,e.poison?.length).loss,20);
  assert.deepEqual(weakenedHit(5,20,3),{loss:5,prevented:0});
});
