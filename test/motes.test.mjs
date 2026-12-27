import test from "node:test";
import assert from "node:assert/strict";
import {canAddProjectile, chillPerMote, grantCrown, moteDamage} from "../js/motes.js";

test("the first mote keeps full damage and penetration compounds independently per mote",()=>{
  for (const [number,expected] of [[1,[100,70,49]],[2,[60,42,29.4]]]) {
    expected.forEach((damage,i)=>assert.ok(Math.abs(moteDamage(100,number,i,false)-damage)<1e-9));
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

test("Build 26 tapers from the fourth mote, with no cap or change to prior builds",()=>{
  const expected=[100,60,60,40,30,20,20,20];
  expected.forEach((percent,i)=>{
    assert.equal(moteDamage(100,i+1,0,true),percent);
    assert.equal(moteDamage(100,i+1,1,true),percent*0.7);
    assert.equal(moteDamage(100,i+1,0,false),i===0?100:60);
  });
  assert.equal(moteDamage(100,20,0,true),20);
});

test("the Crown reports the actual next mote's damage and keeps granting motes",()=>{
  const p={stackFrost:true,diminishingMotes:true,projectiles:2};
  for (const percent of [60,40,30,20,20]) {
    assert.equal(grantCrown(p,false,true),`+1 mote at ${percent}% damage, half Chill`);
  }
  assert.equal(p.projectiles,7);
});

test("only the starting pair apply Chill in Build 27, including after a Crown",()=>{
  const p={stackFrost:true,projectiles:2,bonusChill:0};
  assert.match(grantCrown(p,false,true),/no Chill/);
  assert.deepEqual([1,2,3,4,5,6,7].map(n=>chillPerMote(p,n)),[1,1,0,0,0,0,0]);
  assert.equal(chillPerMote({bonusChill:0.5},3),0.5);
});

test("two Another picks and one Crown fill five slots in any order",()=>{
  for (const order of ["CAA","ACA","AAC"]) {
    const p={stackFrost:true,projectiles:2,cappedMotes:true,bonusChill:0};
    for (const action of order) {
      if (action==="C") grantCrown(p,false,true);
      else {
        assert.ok(canAddProjectile(p));
        p.projectiles++;
      }
    }
    assert.equal(canAddProjectile(p),false);
    grantCrown(p,false,true);
    assert.equal(p.projectiles,5);
  }
  assert.equal(canAddProjectile({cappedMotes:true,projectiles:4}),false);
  assert.equal(canAddProjectile({cappedMotes:false,projectiles:7}),true);
});
