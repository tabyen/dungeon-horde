import { test } from "node:test";
import assert from "node:assert/strict";
import { newRun, event, recordHit, offer, choose, snapshot, giftStats, historyStore } from "../js/playtest.js";
import { makeFloor } from "../js/heist-map.js";

function start() {
  const map = makeFloor(1);
  const g = { t: 0, map, player: { ...map.entrance, hp: 126, maxHp: 126, level: 1 }, count: 0, kills: 0, waves: [] };
  return {g, run:newRun(g)};
}

test("dealt damage excludes overkill and corpses, splitting attacks and phases", () => {
  const {g,run} = start();
  const enemy = {label:"Vault guardian",hp:7.5};
  recordHit(run,g,enemy,"Shadow Knives",40);
  recordHit(run,g,{...enemy,dead:true},"Knives",5);
  g.escaping = true;
  recordHit(run,g,enemy,"Assassin",6);
  assert.equal(run.dealt,13.5);
  assert.equal(run.targets["Vault guardian"],13.5);
  assert.deepEqual(run.outgoing,{"Shadow Knives":7.5,Assassin:6});
  assert.equal(run.phases.Escape.dealt,6);
});

test("incoming damage includes hit context, healing, wave overlap and death", () => {
  const {g,run}=start();
  g.waves=[{end:30},{end:31},{end:Infinity}];
  g.player.hp=100;
  event(run,g,"Hit",{source:"Runner",amount:26});
  assert.equal(run.events[0].waves,2);
  g.player.hp=126;
  event(run,g,"Heal",{source:"Potion",amount:26});
  g.t=33;
  g.escaping=true;
  g.player.hp=0;
  event(run,g,"Hit",{source:"Keeper",amount:126});
  const result=snapshot(run,g,"Died");
  assert.equal(result.taken,152);
  assert.equal(result.healed,26);
  assert.equal(result.incoming.Keeper,126);
  assert.equal(result.events.at(-1).room,"Gatehouse");
  assert.equal(result.events.at(-1).waves,0);
  assert.equal(result.phases.Exploration.taken,26);
  assert.equal(result.phases.Escape.taken,126);
});

test("repeat choices count and unfinished offers stay out of pick rates", () => {
  const {g,run}=start();
  g.choices=[{id:"damage",name:"Sharper"},{id:"vanish",name:"Vanishing Act",rank:2}];
  offer(run,g,true);
  choose(run,"damage");
  offer(run,g,false);
  choose(run,"damage");
  offer(run,g,false);
  assert.equal(run.gifts[0].source,"Chest");
  assert.equal(run.gifts[0].offered[1].rank,2);
  assert.equal(run.gifts[2].picked,null);
  assert.deepEqual(giftStats([run]),[{name:"Sharper",picked:2,offered:2},{name:"Vanishing Act",picked:0,offered:2}]);
});

test("history survives reload, replaces a checkpoint, and retains only 50 runs", () => {
  let value;
  const storage=()=>({getItem:()=>value,setItem:(_,v)=>{value=v;}});
  const store=historyStore(storage);
  const date = i => new Date(i * 1000).toISOString();
  for(let i=1;i<=51;i++)store.add({started:date(i)});
  store.add({started:date(51),outcome:"Escaped"});
  const persisted=historyStore(storage);
  assert.equal(persisted.runs.length,50);
  assert.equal(persisted.runs[0].outcome,"Escaped");
  assert.equal(persisted.runs.at(-1).started,date(2));
  const blocked=historyStore(()=>{throw Error("disabled");});
  blocked.add({started:1});
  assert.equal(blocked.saved,false);
  assert.equal(blocked.runs.length,1);
});

test("Full Clear requires all six crystals and a successful escape", () => {
  const {g,run} = start();
  g.count = 4;
  assert.equal(snapshot(run,g,"Escaped").fullClear,false);
  g.count = 6;
  assert.equal(snapshot(run,g,"Died").fullClear,false);
  assert.equal(snapshot(run,g,"Escaped").fullClear,true);
});

test("mote breakdown counts actual HP once per hit and keeps the aggregate",()=>{
  const {run,g}=start();
  const target={label:"Brute",hp:12};
  recordHit(run,g,target,"Motes",15,{extra:false,hit:new Set([1])});
  recordHit(run,g,target,"Motes",6,{extra:true,hit:new Set([1,2])});
  assert.deepEqual(run.moteDamage,{"First · initial hit":12,"Extra · Through":6});
  assert.equal(run.outgoing.Motes,18);
  assert.equal(run.dealt,18);
});

test("dismissal keeps the original cast count and poison savings stay separate from damage taken",()=>{
  const {g,run}=start();
  event(run,g,"Shadow Step");
  event(run,g,"Dismiss decoy",{remaining:1});
  event(run,g,"Hit",{source:"Watcher",amount:14.7,prevented:6.3,stacks:3});
  assert.equal(run.steps,1);
  assert.equal(run.dismissals,1);
  assert.equal(run.prevented,6.3);
  assert.equal(run.taken,14.7);
});
