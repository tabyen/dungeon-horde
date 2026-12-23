import test from "node:test";
import assert from "node:assert/strict";
import {makeStronghold,markCleared,waveSpots} from "../js/stronghold.js";
import {buildFlowField,TILE} from "../js/map.js";
import {roomAt} from "../js/heist-map.js";

test("stronghold replay preserves layout and residents, with separate mutable room state",()=>{
  const a=makeStronghold(801170), b=makeStronghold(801170);
  assert.deepEqual(a.tiles,b.tiles);
  assert.deepEqual(a.residents,b.residents);
  assert.notDeepEqual(a.tiles,makeStronghold(801171).tiles);
  a.rooms[0].visited=true;
  assert.ok(!b.rooms[0].visited);
});

test("strongholds have six crystals, two chests, a reachable return route and no wandering guards",()=>{
  for(let seed=1;seed<=500;seed++){
    const map=makeStronghold(seed);
    const flow=buildFlowField(map,map.spawn.x,map.spawn.y);
    assert.equal(new Set(map.rooms.map(r=>r.name)).size,20);
    assert.equal(map.crystals.length,6);
    assert.equal(map.chests.length,2);
    assert.equal(map.vials.length,2);
    assert.ok(!map.residents.some(e=>e.patrol));
    assert.equal(map.residents.filter(e=>e.king).length,1);
    assert.ok(map.floors.every(p=>flow.dist[p.y*map.width+p.x]<32767),String(seed));
    assert.ok(flow.dist[map.stairs.y*map.width+map.stairs.x]<90);
    for(const p of [map.heart,map.entrance,map.note,...map.vials,...map.residents,...map.chests,...map.crystals,...map.crystals.flatMap(c=>c.ambush||[])]) {
      assert.ok(!map.circleHitsWall(p.x,p.y,14),String(seed));
      assert.equal(roomAt(map,p),map.roomTiles[Math.floor(p.y/TILE)*map.width+Math.floor(p.x/TILE)]);
    }
  }
});

test("a room is not cleared by luring guards outside or by walking past the Crypt ambush",()=>{
  const m=makeStronghold(15);
  const ward=m.rooms.find(r=>r.name==="Infirmary"), crypt=m.rooms.find(r=>r.name==="Crypt");
  ward.visited=crypt.visited=true;
  const enemy={...m.entrance,homeRoom:ward};
  markCleared(m,[enemy]);
  assert.ok(!ward.cleared && !crypt.cleared);
  enemy.dead=true;
  markCleared(m,[enemy]);
  assert.ok(ward.cleared && !crypt.cleared);
  m.crystals.find(c=>c.ambush).ambush=null;
  markCleared(m,[]);
  assert.ok(crypt.cleared);
  assert.ok(!roomAt(m,m.entrance).cleared);
});

test("every room can be defended without reinforcements spawning inside cleared rooms",()=>{
  for(let seed=1;seed<=25;seed++) {
    const m=makeStronghold(seed);
    for(const room of m.rooms) room.cleared=true;
    for(const room of m.rooms) {
      const flow=buildFlowField(m,room.center.x,room.center.y);
      const spots=waveSpots(m,flow);
      assert.ok(spots.length);
      for(const {x,y} of spots) {
        assert.ok(!m.roomTiles[y*m.width+x]);
        assert.ok(flow.dist[y*m.width+x]>=6);
      }
    }
  }
});
