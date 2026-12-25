import { test } from "node:test";
import assert from "node:assert/strict";
import { Enemy } from "../js/enemy.js";
import { castNova, chill, frozenDeath } from "../js/frost.js";

const at = {x:200, y:0};
function ice(resistible = true) {
  const g = {t:0, fields:[], player:{x:0,y:0,stackFrost:true,permafrost:1,deepFreeze:0,frostStats:{kills:0}}};
  frozenDeath(g,at,resistible);
  return g;
}

test("Permafrost movement is a monster trait and expires with the ice", () => {
  const speeds = {mite:0.45,crawler:0.45,watcher:0.45,runner:0.45,brute:0.75,husk:0.9};
  for (const [kind,speed] of Object.entries(speeds)) {
    const e = new Enemy(kind,at);
    const g = ice();
    assert.equal(chill(g,e),speed);
    assert.equal(chill(ice(false),e),0.45);
    g.t = 4;
    assert.equal(chill(g,e),1);
  }
});

test("only elite leaders ignore ice, including among guardians", () => {
  const g = ice();
  for (const kind of ["runner","brute","husk"]) {
    const leader = new Enemy(kind,{...at,guardian:true,leader:"Elite",leaderHP:350});
    assert.equal(chill(g,leader),1);
    assert.ok(chill(g,new Enemy(kind,at)) < 1);
  }
  assert.equal(chill(g,new Enemy("brute",{...at,king:true})),0.75);
  assert.equal(chill(g,new Enemy("husk",{...at,guardian:true})),0.9);
});

test("overlapping ice, Chill and Nova use the strongest slow", () => {
  const g = ice();
  const e = new Enemy("husk",at);
  g.enemies = [e];
  frozenDeath(g,at);
  assert.equal(chill(g,e),0.9);
  e.halfChillExpiry = [3,3,3,3];
  assert.equal(chill(g,e),0.7);
  castNova(g,()=>true);
  assert.equal(chill(g,e),0.45);
  e.x = 0;
  castNova(g,()=>true);
  assert.equal(e.frozenUntil,3);
});
