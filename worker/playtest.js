const month=30*86400;
const cookie="crawler_trial";
const noStore={"Cache-Control":"private, no-store","X-Robots-Tag":"noindex","Vary":"Cookie"};
function reply(text,status=200,type="text/plain",headers={}) {
  return new Response(text,{status,headers:{...noStore,"Content-Type":type+"; charset=utf-8",...headers}});
}
function gate(message="",status=200) {
  return reply(`<!doctype html><html lang="en"><head><title>Crawler II — Playtest</title>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="/site.css"></head><body><main>
<form class="gate" method="post">
<div class="tag">Closed playtest · Build 31</div><h2>Crawler II</h2>
${message ? '<p role="alert">'+message+'</p>' : ''}
<label>Individual playtest code<input required type="password" name="code" autocomplete="current-password" maxlength="64"></label>
<label><input type="checkbox" name="share" value="yes"> Share my playtest journals (optional)</label>
<small>Share new runs, including interrupted runs, with the developer for balancing. Reports include your tester ID, build, dungeon, timestamps, class, gifts, combat events and outcome. You can also send an optional note after a run. No name or email required.</small>
<small>Remember this choice on this device for 30 days. Sign out on the game title screen to change it. <a href="/privacy">Privacy</a></small>
<button type="submit">Enter playtest</button><a href="/">Back to Crawler</a></form></main></body></html>`,status,"text/html");
}
async function hash(value){
  const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,"0")).join("");
}
function redirect(location,token="") {
  return reply("",303,"text/plain",{Location:location,
    "Set-Cookie":`${cookie}=${token}; Max-Age=${token?month:0}; Path=/v2/; HttpOnly; Secure; SameSite=Lax`});
}
async function body(req,limit){
  if (Number(req.headers.get("Content-Length"))>limit) return null;
  const reader=req.body?.getReader();
  if(!reader) return "";
  const decoder=new TextDecoder();
  let text="", size=0;
  for(;;) {
    const {value,done}=await reader.read();
    if(done) return text+decoder.decode();
    size+=value.length;
    if(size>limit){void reader.cancel();return null;}
    text+=decoder.decode(value,{stream:true});
  }
}

export function validRun(r){
  const num=(x,max)=>Number.isFinite(x)&&x>=0&&x<=max;
  return [20,31].includes(r?.prototype) && ["rogue","wizard","warrior"].includes(r.hero) &&
    ["Escaped","Died","Interrupted","Abandoned"].includes(r.outcome) &&
    typeof r.started==="string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(r.started) &&
    Number.isFinite(Date.parse(r.started)) && Number.isInteger(r.seed) && r.seed>0 && r.seed<=999999 &&
    num(r.seconds,86400) && num(r.taken,1e8) && num(r.dealt,1e9) &&
    Number.isInteger(r.crystals) && num(r.crystals,6) && Number.isInteger(r.kills) && num(r.kills,1e6) &&
    Array.isArray(r.events) && r.events.length<=1500 && r.events.every(e=>typeof e?.type==="string" && num(e.seconds,86400)) &&
    Array.isArray(r.gifts) && r.gifts.length<=100 && r.gifts.every(g=>Array.isArray(g?.offered) &&
      g.offered.length<=3 && g.offered.every(o=>typeof o?.name==="string" && o.name.length<80) &&
      (g.picked===null || g.offered.some(o=>o.name===g.picked)));
}

export async function playtest(req,db,files,limit) {
  const url=new URL(req.url), path=url.pathname;
  if(path==="/v2") return reply("",303,"text/plain",{Location:"/v2/"+url.search});
  if(!["GET","POST"].includes(req.method)) return reply("Method not allowed",405);
  const post=req.method==="POST";
  if(post && req.headers.get("Origin")!==url.origin) return reply("Forbidden",403);
  if(post && path==="/v2/"){
    if(!await limit("invite",12)) return gate("Too many attempts. Try again in a minute.",429);
    const form=new URLSearchParams(await body(req,512)||"");
    const code=(form.get("code")||"").toUpperCase().replace(/[\s-]/g,"");
    const invite=await db.prepare("SELECT tester FROM playtest_invites WHERE code_hash=? AND revoked IS NULL")
      .bind(await hash(code)).first();
    if(!invite) return gate("That code is invalid or has been revoked.",403);
    const token=crypto.randomUUID()+crypto.randomUUID();
    await db.batch([
      db.prepare("DELETE FROM playtest_sessions WHERE expires<=?").bind(Date.now()),
      db.prepare("INSERT INTO playtest_sessions(token_hash,tester,expires,sharing) VALUES(?,?,?,?)")
        .bind(await hash(token),invite.tester,Date.now()+month*1000,Number(form.get("share")==="yes"))
    ]);
    return redirect("/v2/"+url.search,token);
  }
  const token=req.headers.get("Cookie")?.match(/(?:^|;\s*)crawler_trial=([a-f0-9-]{72})(?:;|$)/)?.[1];
  const digest=token && await hash(token);
  if(post && path==="/v2/logout") {
    if(digest) await db.prepare("DELETE FROM playtest_sessions WHERE token_hash=?").bind(digest).run();
    return redirect("/v2/");
  }
  const session=digest && await db.prepare(`SELECT s.tester,s.sharing FROM playtest_sessions s
    JOIN playtest_invites i USING(tester) WHERE token_hash=? AND expires>? AND i.revoked IS NULL`)
    .bind(digest,Date.now()).first();
  if(!session) return path==="/v2/" && !post ? gate() : reply("Sign in required",401);
  const binding=await hash("journal:"+session.tester);
  if(post && (path==="/v2/report" || path==="/v2/feedback")) {
    if(!session.sharing) return reply("Sharing disabled",403);
    if(!req.headers.get("Content-Type")?.startsWith("application/json")) return reply("JSON required",415);
    if(!await limit("journal-"+session.tester,30)) return reply("Try later",429);
    const text=await body(req,256*1024);
    if(text===null) return reply("Too large",413);
    let data;
    try { data=JSON.parse(text); } catch { return reply("Invalid JSON",400); }
    if(data?.binding!==binding) return reply("Wrong session",403);
    if(path==="/v2/feedback") {
      const note=typeof data.note==="string" ? data.note.trim() : "";
      if(!note || note.length>500 || typeof data.started!=="string" || data.build!==31)
        return reply("Invalid feedback",400);
      const row=await db.prepare(`UPDATE playtest_runs SET journal=json_set(journal,'$.feedback',?)
        WHERE tester=? AND build=? AND started=? AND outcome!='Interrupted' RETURNING id`)
        .bind(note,session.tester,data.build,data.started).first();
      return row ? reply("Saved") : reply("No matching run",404);
    }
    const r=data.run;
    if(!validRun(r) || Object.hasOwn(r,"feedback")) return reply("Invalid journal",400);
    await db.prepare(`INSERT INTO playtest_runs(tester,build,started,received,outcome,journal)
      VALUES(?,?,?,?,?,?) ON CONFLICT(tester,build,started) DO UPDATE SET
      outcome=excluded.outcome,journal=excluded.journal,received=excluded.received
      WHERE playtest_runs.outcome='Interrupted' AND (excluded.outcome!='Interrupted'
        OR json_extract(excluded.journal,'$.seconds')>json_extract(playtest_runs.journal,'$.seconds'))`)
      .bind(session.tester,r.prototype,r.started,Date.now(),r.outcome,JSON.stringify(r)).run();
    return reply("Saved");
  }
  if(post) return reply("Method not allowed",405);
  if(path==="/v2/game.js") return reply(files.js,200,"text/javascript");
  if(path==="/v2/style.css") return reply(files.css,200,"text/css");
  if(path!=="/v2/") return reply("Not found",404);
  if(url.searchParams.has("weapon")) return reply("",303,"text/plain",{Location:"/v2/"});
  return reply(files.html.replace("__BINDING__",binding).replace("__SHARING__",String(session.sharing))
    .replace("__STATUS__",session.sharing?"Sharing on":"Local only"),200,"text/html");
}
