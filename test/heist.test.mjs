import { test } from "node:test";
import assert from "node:assert/strict";
import { makeFloor, roomAt, REQUIRED } from "../js/heist-map.js";
import { buildFlowField, TILE } from "../js/map.js";

test("same layout replays deterministically and other seeds change the dungeon", () => {
  const a = makeFloor(123), b = makeFloor(123), c = makeFloor(456);
  assert.deepEqual(a.rooms, b.rooms);
  assert.deepEqual(a.tiles, b.tiles);
  assert.deepEqual(a.residents, b.residents);
  assert.notDeepEqual(a.tiles, c.tiles);
  assert.deepEqual([a.width, a.height, a.rooms.length, a.crystals.length, REQUIRED, a.chests.length], [60,42,12,6,4,2]);
});

test("all objectives and ambush spawns are reachable on 250 layouts", () => {
  for (let seed = 1; seed <= 250; seed++) {
    const map = makeFloor(seed);
    const field = buildFlowField(map, map.spawn.x, map.spawn.y);
    assert.ok(map.floors.every(({x,y}) => field.dist[y * map.width + x] < 32767), 'seed ' + seed);
    const crypt = map.crystals.find(c => c.name === "Crypt");
    assert.equal(crypt.ambush.length, 4);
    for (const p of [map.entrance, map.heart, map.note, ...map.crystals, ...map.chests, ...map.residents, ...crypt.ambush]) {
      assert.equal(map.circleHitsWall(p.x,p.y,14), false);
      const i = Math.floor(p.y/TILE) * map.width + Math.floor(p.x/TILE);
      assert.ok(field.dist[i] < 32767);
    }
    const gauntlet = map.crystals.find(c => c.name === "Gauntlet");
    assert.ok(map.isWalkable(gauntlet.x >> 5, gauntlet.y >> 5));
    for (const c of [...map.chests, ...map.crystals]) assert.equal(roomAt(map,c).name,c.name);
    assert.equal(map.residents.filter(e => e.king).length, 1);
    for (const e of map.residents) {
      assert.ok(!["Sanctuary","Crypt","Gatehouse"].includes(roomAt(map,e).name));
    }
  }
});

test("patrol rooms have no crystals and patrols start away from the entrance", () => {
  for (let seed=1; seed<=80; seed++) {
    const map = makeFloor(seed);
    assert.equal(map.residents.length, 34);
    assert.ok(!map.crystals.some(c => ["Kennels","Watchtower"].includes(c.name)));
    const patrols = map.residents.filter(e => e.patrol);
    assert.equal(patrols.length,3);
    for (const e of patrols) {
      for (const p of e.patrol) {
        assert.notEqual(roomAt(map,p).name,"Gatehouse");
        assert.equal(map.circleHitsWall(p.x,p.y,12),false);
      }
    }
  }
});
