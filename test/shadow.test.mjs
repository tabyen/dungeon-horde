import { test } from "node:test";
import assert from "node:assert/strict";
import { shadowChoices, shadowValue, smokeStun } from "../js/shadow.js";

test("the next rank is offered until a gift reaches rank three", () => {
  for (const rank of [0, 1, 2, 3]) {
    const cards = shadowChoices({ shadowKnives: rank, vanish: rank, smoke: rank });
    assert.equal(cards.length, rank === 3 ? 0 : 3);
    assert.ok(cards.every(c => c.rank === rank + 1));
  }
  assert.deepEqual(shadowChoices({ shadowKnives: 3, vanish: 2, smoke: 3 }).map(c => c.id), ["vanish"]);
});

test("the three upgrades scale independently", () => {
  const ranks = [1, 2, 3];
  assert.deepEqual(ranks.map(n => shadowValue("shadowKnives", n)), [0.5, 0.75, 1]);
  assert.deepEqual(ranks.map(n => shadowValue("vanish", n)), [4, 5, 6]);
  assert.deepEqual(ranks.map(n => shadowValue("smoke", n)), [2, 3, 4]);
});

test("smoke staggers the Keeper for a quarter of the stun and leaves distant foes alone", () => {
  const decoy = {x: 100, y: 200};
  const keeper = { ...decoy }, guard = { ...decoy }, far = { x: 100, y: 350 };
  smokeStun(keeper, decoy, 10, 3, true);
  smokeStun(guard, decoy, 10, 3);
  smokeStun(far, decoy, 10, 3);
  assert.equal(keeper.stunnedUntil, 10.75);
  assert.equal(guard.stunnedUntil, 13);
  assert.equal(far.stunnedUntil, undefined);
});
