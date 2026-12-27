import {randomBytes,createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {writeFileSync} from "node:fs";
import {resolve} from "node:path";

const args=process.argv.slice(2);
const remote=args.includes("--remote");
const [action,value,output]=args.filter(a=>a!=="--remote");
function query(sql) {
  const raw=execFileSync(resolve("node_modules/.bin/wrangler"),["d1","execute","crawler-scores",
    remote?"--remote":"--local","--json","--command",sql],{encoding:"utf8",maxBuffer:16*1024*1024});
  const response=JSON.parse(raw);
  if (!response[0]?.success) throw Error("D1 query failed");
  return response[0].results;
}
function save(file,contents) {
  writeFileSync(file,contents,{flag:"wx",mode:0o600});
  console.log("Private file saved to",resolve(file));
}
function checkId(){
  if(!/^T-[A-F0-9]{12}$/.test(value)) throw Error("Expected tester ID, e.g. T-000000000001");
}
console.log(remote?"Cloudflare D1":"Local D1");
switch(action) {
  case "invite": {
    if(!/^([1-9]|[1-9][0-9]|100)$/.test(value)||!output) throw Error("Specify 1–100 and a new private CSV path");
    const list=Array.from({length:Number(value)},()=>{
      const code=randomBytes(12).toString("hex").toUpperCase();
      const id="T-"+randomBytes(6).toString("hex").toUpperCase();
      return {id,code:code.match(/.{4}/g).join("-"),hash:createHash("sha256").update(code).digest("hex")};
    });
    save(output,"tester,code\n"+list.map(i=>i.id+","+i.code).join("\n")+"\n");
    query("INSERT INTO playtest_invites(tester,code_hash,created) VALUES "+list.map(i=>
      "('"+i.id+"','"+i.hash+"',"+Date.now()+")").join(","));
    console.log("Activated",list.length,"invitations");
    break;
  }
  case "revoke":
    checkId();
    console.table(query("UPDATE playtest_invites SET revoked="+Date.now()+" WHERE tester='"+value+"' RETURNING tester,revoked"));
    break;
  case "delete-reports":
    checkId();
    query("DELETE FROM playtest_runs WHERE tester='"+value+"'");
    break;
  case "list":
    console.table(query("SELECT i.tester,i.revoked IS NULL AS active,count(r.id) AS reports FROM playtest_invites i LEFT JOIN playtest_runs r USING(tester) GROUP BY i.tester ORDER BY i.created"));
    break;
  case "coverage": {
    const build=Number(value||31);
    if(!Number.isSafeInteger(build)||build<=0) throw Error("Expected a build number");
    const runs=`WITH runs AS (
      SELECT tester, outcome, json_extract(journal,'$.hero') AS hero,
        json_extract(journal,'$.feedback') AS note,
        (SELECT json_extract(value,'$.id') FROM json_each(journal,'$.events')
          WHERE json_extract(value,'$.type')='Choice' AND json_extract(value,'$.slot')='path' LIMIT 1) AS path,
        (SELECT json_extract(value,'$.id') FROM json_each(journal,'$.events')
          WHERE json_extract(value,'$.type')='Choice' AND json_extract(value,'$.slot')='mastery' LIMIT 1) AS mastery,
        (SELECT json_extract(value,'$.id') FROM json_each(journal,'$.events')
          WHERE json_extract(value,'$.type')='Choice' AND json_extract(value,'$.slot')='escape' LIMIT 1) AS escape_choice
      FROM playtest_runs WHERE build=${build})`;
    console.log("Build",build,"· Testers counted by invitation");
    console.table(query(runs+` SELECT count(*) AS runs,count(distinct tester) AS testers,
      count(path) AS paths,count(mastery) AS masteries,count(escape_choice) AS escapesChosen,
      count(note) AS notes FROM runs`));
    console.table(query(runs+` SELECT hero,path,mastery,escape_choice,outcome,
      count(distinct tester) AS testers,count(*) AS runs,count(note) AS notes FROM runs
      GROUP BY 1,2,3,4,5 ORDER BY 1,2,3,4,5`));
    break;
  }
  case "summary":
    console.table(query(`SELECT build,json_extract(journal,'$.hero') AS hero,outcome,count(*) AS runs,
      count(DISTINCT tester) AS testers,round(avg(json_extract(journal,'$.seconds'))) AS seconds,
      round(avg(json_extract(journal,'$.crystals')),1) AS crystals,round(avg(json_extract(journal,'$.taken'))) AS taken,
      round(avg(json_extract(journal,'$.dealt'))) AS dealt FROM playtest_runs GROUP BY 1,2,3 ORDER BY 1,2,3`));
    console.table(query(`SELECT build,json_extract(journal,'$.hero') AS hero,json_extract(card.value,'$.name') AS gift,
      count(*) AS offered,sum(json_extract(hand.value,'$.picked')=json_extract(card.value,'$.name')) AS picked
      FROM playtest_runs,json_each(journal,'$.gifts') hand,json_each(hand.value,'$.offered') card
      WHERE json_extract(hand.value,'$.picked') IS NOT NULL GROUP BY 1,2,3 ORDER BY 1,2,5 DESC`));
    break;
  case "export": {
    if(!value) throw Error("Provide a private output filename");
    const runs=[];
    let cursor=0;
    for(;;){
      const rows=query("SELECT id,tester,journal FROM playtest_runs WHERE id>"+cursor+" ORDER BY id LIMIT 10");
      for(const row of rows) runs.push({...JSON.parse(row.journal),tester:row.tester});
      if(rows.length<10) break;
      cursor=rows.at(-1).id;
    }
    save(value,JSON.stringify({version:1,runs},null,2));
    break;
  }
  default: throw Error("Choose invite, list, revoke, summary, coverage, export or delete-reports. Add --remote for production.");
}
