import test from "node:test";
import assert from "node:assert/strict";
import {makeStronghold} from "../js/stronghold.js";
import {roomAt} from "../js/heist-map.js";
import {buildFlowField,TILE_WALL} from "../js/map.js";
import {dealGifts,elitePack,reinforcements} from "../js/branches.js";

test("all four treasure rooms are leaves and removing them preserves the floor",()=>{
  for(let seed=1;seed<=500;seed++) {
    const m=makeStronghold(seed,true);
    assert.equal(new Set(m.rooms.map(r=>r.name)).size,20);
    assert.equal(m.chests.length,4);
    assert.equal(m.crystals.length,6);
    assert.equal(m.chests.filter(c=>c.locked).length,3);
    assert.equal(m.rooms[16].name,"Treasury");
    const flow=()=>buildFlowField(m,m.spawn.x,m.spawn.y).dist;
    const dist=flow();
    assert.ok(m.floors.every(p=>dist[p.y*m.width+p.x]<32767));
    for(const p of [...m.residents,...[2,4,6].flatMap(n=>reinforcements(m,n)),...m.chests,...m.crystals])
      assert.ok(!m.circleHitsWall(p.x,p.y,14),seed+" "+JSON.stringify(p));
    for(const chest of m.chests) {
      const r=roomAt(m,chest);
      if(chest.locked) {
        assert.equal(r.chest,chest);
        assert.ok(!m.residents.some(e=>roomAt(m,e)===r));
        for(const p of elitePack(m,r,6)) assert.ok(!m.circleHitsWall(p.x,p.y,14));
      }
      // A bend can widen a door. Count contiguous openings on each wall.
      const openings=(length,walkable)=>Array.from({length},(_,i)=>walkable(i))
        .filter((walk,i,side)=>walk && !side[i-1]).length;
      const exits=openings(r.w,i=>m.isWalkable(r.x+i,r.y-1))+
        openings(r.w,i=>m.isWalkable(r.x+i,r.y+r.h))+
        openings(r.h,i=>m.isWalkable(r.x-1,r.y+i))+
        openings(r.h,i=>m.isWalkable(r.x+r.w,r.y+i));
      assert.equal(exits,1,seed+" "+r.name);
      for(let j=r.y;j<r.y+r.h;j++)
        m.tiles.fill(TILE_WALL,j*m.width+r.x,j*m.width+r.x+r.w);
    }
    const remaining=flow();
    for(const r of m.rooms) if(!m.chests.some(c=>c.name===r.name))
      assert.ok(remaining[r.center.y*m.width+r.center.x]<32767);
    assert.ok(remaining[m.stairs.y*m.width+m.stairs.x]<90);
  }
});
test("every two crystals strengthen unexplored rooms and elite packs",()=>{
  const m=makeStronghold(659305,true);
  const r=m.rooms.find(r=>r.leader);
  const a=elitePack(m,r,0), b=elitePack(m,r,6);
  assert.ok(b.length>a.length && b[0].leaderHP>a[0].leaderHP);
  assert.equal(reinforcements(m,1).length,0);
  assert.ok(reinforcements(m,2).length);
  m.rooms.forEach((r,i)=>{if(i%2)r.visited=true;else r.cleared=true;});
  assert.deepEqual(reinforcements(m,4),[]);
});
test("chests exhaust available class cards before filling any gaps",()=>{
  const ordinary=[1,2,3,4].map(id=>({id}));
  for(let n=0;n<=5;n++){
    const special=Array.from({length:n},(_,i)=>({id:10+i}));
    const draw=dealGifts([...ordinary,...special],ordinary,true);
    assert.equal(new Set(draw).size,3);
    assert.equal(draw.filter(c=>special.includes(c)).length,Math.min(n,3));
  }
});

test("P18 doubles leaders and upgrades two escorts at every awakening tier",()=>{
  const map=makeStronghold(235881,true);
  for(const room of map.rooms.filter(r=>r.leader)) {
    for(let count=0;count<=6;count++){
      const before=elitePack(map,room,count), after=elitePack(map,room,count,true);
      assert.equal(after[0].leaderHP,before[0].leaderHP*2);
      assert.equal(after.length,before.length);
      const escorts=after.filter((e,i)=>e.kind!==before[i].kind);
      assert.equal(escorts.length,2);
      for(const e of escorts) {
        assert.ok(["husk","brute"].includes(e.kind));
        assert.ok(!map.circleHitsWall(e.x,e.y,14));
      }
    }
  }
});
