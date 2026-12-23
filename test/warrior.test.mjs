import test from "node:test";
import assert from "node:assert/strict";
import {sweep, throwAxe, advanceAxe, attackRate} from "../js/warrior.js";

const foe = (id,x,y=0) => ({id,x,y,r:8});
const hero = () => ({x:0,y:0,area:1,speed:135});
const visible = (_,e) => !e.hidden;
const open = {circleHitsWall:()=>false};

test("a sweep hits the whole forward arc, skips walls and pushes survivors away",()=>{
  const enemies = [foe(1,90),foe(2,0,75),foe(3,-80),foe(4,145),{...foe(5,35),hidden:true}];
  const hit = [];
  const move = (e,dx,dy)=>{e.x+=dx; e.y+=dy;};
  const p = hero();
  sweep(p,enemies[0],enemies,visible,move,e=>hit.push(e.id));
  assert.deepEqual(hit,[1,2]);
  assert.equal(enemies[0].x,106);
  assert.equal(enemies[1].y,91);
  p.area=1.5;
  sweep(p,enemies[0],enemies,visible,move,e=>hit.push(e.id));
  assert.deepEqual(hit,[1,2,1,2,4]);
});

function flight(p,enemies,map=open,onReturn=()=>{}) {
  const a=throwAxe(p,foe(0,100),20);
  const hits=[];
  for (let frame=0;frame<240;frame++) {
    if (a.returning) onReturn(p);
    const active=advanceAxe(a,1/60,p,enemies,map,visible,(e,label,damage)=>{
      assert.equal(damage,20);
      hits.push([e.id,label]);
    });
    if (!active) return hits;
  }
  assert.fail("axe did not return");
}

test("axes pierce multiple enemies exactly once on each leg",()=>{
  assert.deepEqual(flight(hero(),[foe(1,65),foe(2,130)]),
    [[1,"Axe throw"],[2,"Axe throw"],[2,"Axe return"],[1,"Axe return"]]);
});

test("a moving Warrior steers the return through another enemy",()=>{
  assert.deepEqual(flight(hero(),[foe(1,90),foe(2,90,54)],open,p=>{p.y=100;}),
    [[1,"Axe throw"],[2,"Axe return"]]);
});

test("a wall turns the axe around before it reaches a second enemy",()=>{
  assert.deepEqual(flight(hero(),[foe(1,45),foe(2,130)],{circleHitsWall:x=>x>=85}),
    [[1,"Axe throw"],[1,"Axe return"]]);
});

test("revised axes turn at the hit cap and Through adds a hit in both directions",()=>{
  for (const pierce of [0,1]) {
    const p={...hero(),weapon:"axes8",pierce};
    const a=throwAxe(p,foe(0,90),20);
    assert.equal(a.remaining,165);
    const enemies=[35,65,95,125,155].map(x=>foe(x,x));
    const hits=[];
    for(let i=0;i<100;i++){
      if (!advanceAxe(a,1/60,p,enemies,open,visible,(e,label,dmg)=>hits.push([e.id,label,dmg]))) break;
    }
    const ids=[35,65,95,125].slice(0,3+pierce);
    assert.deepEqual(hits,[...ids.map(x=>[x,"Axe throw",17]),...ids.reverse().map(x=>[x,"Axe return",25])]);
  }
});

test("extra axe attacks stack additively before Faster Hands",()=>{
  const p={weapon:"axes8",projectiles:1,atkSpd:1};
  assert.equal(attackRate(p),1);
  p.projectiles++;
  assert.equal(attackRate(p),1.4);
  p.projectiles++;
  p.atkSpd=1.18;
  assert.equal(attackRate(p),1.8*1.18);
  p.weapon="axes";
  assert.equal(attackRate(p),3*1.18);
});
