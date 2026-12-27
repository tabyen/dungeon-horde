import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {createHash,randomBytes} from "node:crypto";
import {playtest} from "../worker/playtest.js";

const origin="https://example.test";
function fixture(){
  const db=new DatabaseSync(":memory:");
  db.exec(readFileSync("worker/migrations/0007_playtests.sql","utf8"));
  const codes=[0,1].map(()=>randomBytes(12).toString("hex"));
  for(const [i,code] of codes.entries()){
    db.prepare("INSERT INTO playtest_invites VALUES(?,?,0,NULL)").run("tester"+i,createHash("sha256").update(code.toUpperCase()).digest("hex"));
  }
  const adapter={prepare(sql){return {bind(...params){
    const s=db.prepare(sql);
    return {run:()=>s.run(...params),first:()=>s.get(...params)};
  }}}, batch:statements=>statements.forEach(s=>s.run())};
  const files={html:"__BINDING__",js:"private script"};
  const send=(path,cookie="",body,source=origin)=>playtest(new Request(origin+"/v2/"+path,{
    method:body===undefined?"GET":"POST",body,headers:{origin:source,cookie,"Content-Type":["report","feedback"].includes(path)?"application/json":"application/x-www-form-urlencoded"}
  }),adapter,files,()=>true);
  async function enter(i,share=true) {
    const response=await send("","","code="+codes[i]+(share?"&share=yes":""));
    assert.equal(response.status,303);
    const cookie=response.headers.get("Set-Cookie").split(";")[0];
    return {cookie,binding:await (await send("",cookie)).text()};
  }
  return {db,send,enter};
}

test("a valid session is required for game files, and revocation ends access",async()=>{
  const {db,send,enter}=fixture();
  assert.equal((await send("game.js")).status,401);
  assert.equal((await send("","","code=invalid")).status,403);
  const {cookie}=await enter(0);
  assert.equal((await send("game.js",cookie)).headers.get("Cache-Control"),"private, no-store");
  assert.equal(await (await send("game.js",cookie)).text(),"private script");
  db.exec("UPDATE playtest_invites SET revoked=1");
  assert.equal((await send("game.js",cookie)).status,401);
});

test("opt-out, cross-origin requests, swapped testers, oversized and malformed reports fail closed",async()=>{
  const {db,send,enter}=fixture();
  const a=await enter(0,false), b=await enter(1);
  assert.equal((await send("report",a.cookie,"{}")).status,403);
  assert.equal((await send("report",b.cookie,"{}","https://elsewhere.test")).status,403);
  assert.equal((await send("report",b.cookie,JSON.stringify(a))).status,403);
  assert.equal((await send("report",b.cookie," ".repeat(270000))).status,413);
  assert.equal((await send("report",b.cookie,JSON.stringify({binding:b.binding}))).status,400);
  assert.equal(db.prepare("SELECT count(*) AS n FROM playtest_runs").get().n,0);
  await send("logout",b.cookie,"");
  assert.equal((await send("game.js",b.cookie)).status,401);
});

test("a completed run replaces an interruption exactly once, with server-assigned identity",async()=>{
  const {db,send,enter}=fixture();
  const {binding,cookie}=await enter(1);
  const run={tester:"tester0",prototype:20,hero:"wizard",seed:1234,started:new Date().toISOString(),kills:3,crystals:1,
    seconds:120,taken:2,dealt:30,events:[{type:"Crystal",seconds:4}],gifts:[{offered:[{name:"Another"}],picked:"Another"}]};
  for(const outcome of ["Interrupted","Escaped","Escaped","Interrupted"]){
    const res=await send("report",cookie,JSON.stringify({binding,run:{...run,outcome}}));
    assert.equal(res.status,200);
  }
  const rows=db.prepare("SELECT * FROM playtest_runs").all();
  assert.equal(rows.length,1);
  assert.equal(rows[0].tester,"tester1");
  assert.equal(rows[0].outcome,"Escaped");
});

test("Build 31 accepts only opted-in notes tied to the same invitation and finished run",async()=>{
  const {db,send,enter}=fixture();
  const a=await enter(0),b=await enter(1),privateSession=await enter(0,false);
  const started=new Date().toISOString();
  const run={prototype:31,hero:"warrior",seed:413811,started,kills:14,crystals:5,outcome:"Interrupted",
    seconds:122,taken:50,dealt:390,events:[{type:"Choice",slot:"escape",id:"banish",seconds:120}],
    gifts:[{source:"Heart",offered:[{name:"Banishment"}],picked:"Banishment"}]};
  const upload=r=>send("report",a.cookie,JSON.stringify({binding:a.binding,run:r}));
  const note=(session,text="The ring helped.")=>send("feedback",session.cookie,JSON.stringify({
    binding:session.binding,build:31,started,note:text}));
  assert.equal((await upload({...run,prototype:32})).status,400);
  assert.equal((await upload({...run,feedback:"unexpected"})).status,400);
  assert.equal((await upload(run)).status,200);
  assert.equal((await note(a)).status,404);
  run.outcome="Escaped";
  assert.equal((await upload(run)).status,200);
  assert.equal((await note(privateSession)).status,403);
  assert.equal((await note(b)).status,404);
  assert.equal((await note(a," ")).status,400);
  assert.equal((await note(a,"a".repeat(501))).status,400);
  assert.equal((await note(a)).status,200);
  assert.equal((await upload(run)).status,200);
  const saved=JSON.parse(db.prepare("SELECT journal FROM playtest_runs").get().journal);
  assert.deepEqual(saved,{...run,feedback:"The ring helped."});
});
