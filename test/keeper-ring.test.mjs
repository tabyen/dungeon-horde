import test from "node:test";
import assert from "node:assert/strict";
import { newBuild,escapeCards } from "../js/paths.js";
import { countBanishKill,crystalStatus,markedDamage,ringRadius } from "../js/keeper-ring.js";

function setup(trial=true) {
  const build=newBuild(true,trial);
  build.escape="banish";
  return {player:{x:0,y:0,build},keeper:{x:0,y:0},t:2};
}

test("five kills inside the ring, with no progress lost or awarded outside",()=>{
  const g=setup();
  g.player.x=ringRadius;
  assert.equal(countBanishKill(g).kills,1);
  g.keeper.x=-0.01;
  assert.deepEqual(countBanishKill(g),{counted:false,kills:1});
  g.player.x=0;
  for(let i=2;i<=5;i++) assert.equal(countBanishKill(g).kills,i);
  assert.equal(countBanishKill(g),undefined);
  assert.match(escapeCards(g.player.build)[1].desc,/inside/);
});
test("other escapes, missing Keeper and previous build",()=>{
  const g=setup(false);
  g.player.x=999;
  assert.equal(countBanishKill(g).kills,1);
  g.player.build.escape="flight";
  assert.equal(countBanishKill(g),undefined);
  g.player.build.escape="banish";
  g.keeper=null;
  assert.equal(countBanishKill(g),undefined);
});
test("Arcane counts only additional HP removed while marked",()=>{
  const g=setup(),run={},e={hp:15,markUntil:3};
  assert.equal(markedDamage(run,g,e,10),17.5);
  assert.equal(run.arcaneBonus,5);
  e.hp=1;
  markedDamage(run,g,e,10);
  assert.equal(run.arcaneBonus,5);
  g.t=3;
  assert.equal(markedDamage(run,g,e,10),10);
});
test("crystal reminder gives remaining count without revealing locations",()=>{
  const g={map:{crystals:Array(6)},count:5};
  assert.equal(crystalStatus(g),"5 of 6 crystals · 1 remains");
  g.count++;
  assert.match(crystalStatus(g),/Full Clear/);
});
