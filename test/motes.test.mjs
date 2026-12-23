import test from "node:test";
import assert from "node:assert/strict";
import {grantCrown, moteDamage} from "../js/motes.js";

test("the first mote keeps full damage and penetration compounds independently per mote",()=>{
  for (const [extra,expected] of [[false,[100,70,49]],[true,[60,42,29.4]]]) {
    expected.forEach((damage,i)=>assert.ok(Math.abs(moteDamage(100,extra,i)-damage)<1e-9));
  }
});

test("only the revised Wizard's Crown leaves penetration unchanged",()=>{
  for(const [classId,stackFrost] of [["wizard",true],["rogue",false],["warrior",false],["wizard",false]]) {
    const p={classId,stackFrost,projectiles:3,pierce:2};
    grantCrown(p);
    assert.equal(p.projectiles,4);
    assert.equal(p.pierce,stackFrost?2:3);
  }
});

test("P18 Crown keeps the extra attack without adding penetration",()=>{
  for (const [weapon,description] of [["knives","+1 projectile"],["axes8","+40% base throw rate"],["missile","+1 mote at 60% damage"]]) {
    const p={weapon,stackFrost:weapon==="missile",projectiles:1,pierce:0};
    assert.equal(grantCrown(p,false),description);
    assert.equal(p.projectiles,2);
    assert.equal(p.pierce,0);
  }
});
