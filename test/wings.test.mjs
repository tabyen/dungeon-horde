import test from "node:test";
import assert from "node:assert/strict";
import {makeStronghold} from "../js/stronghold.js";
import {buildFlowField,TILE_WALL,TILE} from "../js/map.js";
import {roomAt,REQUIRED} from "../js/heist-map.js";

const dungeon=seed=>makeStronghold(seed,true,true);
function block(map,room) {
  for(let y=room.y;y<room.y+room.h;y++)
    map.tiles.fill(TILE_WALL,y*map.width+room.x,y*map.width+room.x+room.w);
}

test("wings replay deterministically, including special rooms",()=>{
  const a=dungeon(651643), b=dungeon(651643);
  assert.deepEqual(a.rooms,b.rooms);
  assert.deepEqual(a.tiles,b.tiles);
  assert.deepEqual(a.residents,b.residents);
});

test("carved floors require the crossing, preserve optional treasure and vary the escape",()=>{
  const gates=new Set(),hearts=new Set(),bosses=new Set(),lengths=[];
  let heartBlocksRoute=0;
  for(let seed=1;seed<=1000;seed++){
    const m=dungeon(seed);
    const at=p=>Math.floor(p.y/TILE)*m.width+Math.floor(p.x/TILE);
    const flow=()=>buildFlowField(m,m.spawn.x,m.spawn.y).dist;
    const home=flow(),tiles=m.tiles.slice();
    assert.equal(m.crystals.length,6);
    assert.equal(m.chests.length,4);
    assert.equal(new Set(m.rooms.map(r=>r.name)).size,20);
    assert.ok(m.floors.every(({x,y})=>home[y*m.width+x]<32767),String(seed));
    assert.deepEqual(m.spawn,roomAt(m,m.entrance).center);
    assert.deepEqual(m.stairs,roomAt(m,m.heart).center);
    gates.add(m.rooms.indexOf(roomAt(m,m.entrance)));
    hearts.add(m.rooms.indexOf(roomAt(m,m.heart)));
    bosses.add(m.crossing);
    lengths.push(home[at(m.heart)]);
    const crossing=m.rooms.find(r=>r.name===m.crossing);
    assert.ok(crossing.leader && crossing.chest.locked);
    block(m,crossing);
    const start=flow();
    assert.ok(m.crystals.filter(c=>start[at(c)]<32767).length<REQUIRED, String(seed));
    assert.ok(start[at(m.chests.find(c=>c.name==="Treasury"))]<50);
    m.tiles.set(tiles);
    assert.ok(m.rooms.some(r=>{
      if(!r.leader || r===crossing) return false;
      block(m,r);
      const bypass=flow();
      m.tiles.set(tiles);
      return m.rooms.every(other=>other===r || bypass[other.center.y*m.width+other.center.x]<32767);
    }));
    block(m,roomAt(m,m.heart));
    const paths=flow();
    if(m.crystals.some(c=>paths[at(c)]===32767)) heartBlocksRoute++;
  }
  assert.ok(heartBlocksRoute>0 && heartBlocksRoute<1000);
  assert.equal(gates.size,14);
  assert.equal(hearts.size,20);
  assert.equal(bosses.size,3);
  assert.ok(Math.min(...lengths)<60 && Math.max(...lengths)>110);
});
