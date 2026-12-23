import { test } from "node:test";
import assert from "node:assert/strict";
import { makeFloor } from "../js/heist-map.js";
import { buildFlowField, TILE } from "../js/map.js";
import { awaken, nextEnemy, pursue, waveStats, ambushTile } from "../js/pursuit.js";

test("overlapping waves retain their own composition", () => {
  const early = { rank: 1, spawned: 0 };
  const late = { rank: 5, spawned: 0 };
  const members = new Set();
  for (let i = 0; i < 14; i++) {
    members.add(nextEnemy(early));
    assert.ok(["husk", "watcher", "brute", "runner"].includes(nextEnemy(late)));
  }
  assert.deepEqual(members, new Set(["crawler", "runner", "brute"]));
});

test("Keeper waits, pursues a decoy, then reaches the entrance through corridors", () => {
  const map = makeFloor(7);
  const k = awaken(map.heart, 10);
  const decoy = map.crystals[2];
  const field = p => buildFlowField(map, Math.floor(p.x / TILE), Math.floor(p.y / TILE));
  const lure = field(decoy);
  pursue(k, 10.7, 0.05, lure, decoy);
  assert.equal(k.x, map.heart.x);
  assert.equal(k.y, map.heart.y);
  let t = k.rises;
  for (const target of [decoy, map.entrance]) {
    const flow = field(target);
    for (let i = 0; i < 400; i++, t += 0.05) {
      pursue(k, t, 0.05, flow, target);
      assert.ok(map.isWalkable(Math.floor(k.x / TILE), Math.floor(k.y / TILE)));
    }
    assert.equal(k.x, target.x);
    assert.equal(k.y, target.y);
  }
});

test("each wave grows stronger and the two optional waves have the highest stakes", () => {
  const tiers = [1,2,3,4,5,6].map(waveStats);
  assert.deepEqual(tiers[0], {hp:1, damage:1});
  assert.deepEqual(tiers[5], {hp:2.5, damage:1.5});
  for (let i=1; i<tiers.length; i++) {
    assert.ok(tiers[i].damage > tiers[i-1].damage && tiers[i].hp > tiers[i-1].hp);
    assert.ok(nextEnemy({rank:i+1, spawned:0}));
  }
});

test("interceptors spawn ahead on a walkable route and never on the exit", () => {
  const map = makeFloor(31);
  const home = buildFlowField(map, map.spawn.x, map.spawn.y);
  const distance = p => home.dist[Math.floor(p.y/TILE)*map.width+Math.floor(p.x/TILE)];
  assert.equal(ambushTile(map,home,map.entrance),null);
  const ambush = ambushTile(map,home,map.heart);
  assert.equal(distance(ambush), distance(map.heart)-9);
  assert.equal(map.circleHitsWall(ambush.x,ambush.y,12),false);
});
