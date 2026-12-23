import test from "node:test";
import assert from "node:assert/strict";
import { assembleMap, buildFlowField, TILE_WALL } from "../js/map.js";
import { pursuitSpeed, steer, clearPath } from "../js/steering.js";

function arena(blocked=false) {
  const tiles = new Uint8Array(81);
  if (blocked) tiles[4*9+4] = TILE_WALL;
  return assembleMap(9,9,tiles,[],{x:2,y:2},{x:6,y:6},1);
}

test("only ordinary Runners and Watchers use the new speeds, including interceptors",()=>{
  assert.equal(pursuitSpeed("watcher",{}),145);
  assert.equal(pursuitSpeed("watcher",{intercept:true}),145);
  assert.equal(pursuitSpeed("runner",{rank:6}),115);
  for (const kind of ["brute","crawler","mite","husk"]) assert.equal(pursuitSpeed(kind,{}),null);
  assert.equal(pursuitSpeed("watcher",{guardian:true}),null);
  assert.equal(pursuitSpeed("runner",{king:true}),null);
});

test("open ground permits diagonal pursuit of either the player or a decoy",()=>{
  const map=arena(),flow=buildFlowField(map,6,6);
  const e={x:80,y:80,r:12,direct:true},p={x:208,y:208};
  assert.deepEqual(steer(map,e,p,flow),[128,128]);
  assert.deepEqual(steer(map,e,{x:100,y:200},flow),[20,120]);
  assert.deepEqual(steer(map,{...e,direct:false},p,flow),[0,32]);
});

test("a pillar forces the existing detour, then direct pursuit resumes",()=>{
  const map=arena(true),flow=buildFlowField(map,6,6);
  const e={x:80,y:80,r:12,direct:true},p={x:208,y:208};
  assert.equal(clearPath(map,e,p),false);
  assert.deepEqual(steer(map,e,p,flow),steer(map,{...e,direct:false},p,flow));
  e.y=198;
  assert.deepEqual(steer(map,e,p,flow),[128,10]);
});

test("a clear center line isn't sufficient if the Watcher would scrape the wall",()=>{
  const map=arena(true), e={x:80,y:118,r:12},target={x:208,y:118};
  assert.equal(clearPath(map,e,target),false);
  assert.equal(clearPath(map,{...e,r:8},target),true);
});
