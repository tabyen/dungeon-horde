import {execFileSync} from "node:child_process";
import {readFileSync,writeFileSync,cpSync,mkdirSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {buildSync} from "esbuild";

const ref="6c08c5683c7d0186426f1fbf7aea8eb792e125a3";
const git=process.env.CRAWLER_GIT || ".";
const read=path=>readFileSync(path,"utf8");
const source=mkdtempSync(join(tmpdir(),"crawler-build-"));
function patch(text,from,to){
  if (!text.includes(from)) throw Error("Review V2 integration for "+from);
  return text.replaceAll(from,()=>to);
}
try {
  const archive=execFileSync("git",["-C",git,"archive",ref,"js","css","index.html"],{maxBuffer:5000000});
  execFileSync("tar",["-xf","-","-C",source],{input:archive});
  const src=file=>read(join(source,file));
  cpSync("site/report.js",join(source,"js/report.js"));
  let game='import {report} from "./report.js";\n'+src("js/game.js");
  game=patch(game,"historyStore(() => localStorage, prototype)",'historyStore(() => localStorage, prototype, document.getElementById("sharing").dataset.binding)');
  game=patch(game,"journalHistory.add(snapshot(run, G, outcome));","saveJournal(outcome);");
  game=patch(game,'journalHistory.add(snapshot(run, G, "Interrupted"));','saveJournal("Interrupted");');
  game+='\nfunction saveJournal(outcome){const data=snapshot(run,G,outcome);journalHistory.add(data);report(data);}\n';
  const history=patch(src("js/playtest.js"),"historyStore(storage, prototype = 7)","historyStore(storage, prototype = 7, binding)");
  writeFileSync(join(source,"js/playtest.js"),patch(history,"crawler.stronghold.p","${binding}.crawler.stronghold.p"));
  writeFileSync(join(source,"js/journal.js"),patch(src("js/journal.js"),"Nothing is uploaded.","See sharing status on the title screen."));
  let html=src("index.html").replaceAll('src="assets/','src="/assets/').replace('href="css/style.css"','href="style.css"').replace('src="js/game.js"','src="game.js"');
  html=patch(html,'<button class="journal-link" data-journal="all"','<form id="sharing" action="/v2/logout" method="post" data-binding="__BINDING__" data-share="__SHARING__"><span id="sync">__STATUS__</span> · <button type="submit">Sign out</button> · <a href="/">Home</a></form><button class="journal-link" data-journal="all"');
  html=patch(html,'The undying Keeper wakes. XP stops. Flee to the <strong class="exit">gold entrance</strong>.','Choose how to escape the Keeper. XP stops. The <strong class="exit">gold entrance</strong> always works.');
  const feedback=read("site/feedback.html");
  html=patch(html,'<p id="dead-best" class="fine"></p>','<p id="dead-best" class="fine"></p>'+feedback);
  html=patch(html,'<form id="sharing"',feedback+'<form id="sharing"');
  game=patch(game,'if (journal.open ||', 'if (e.target?.closest?.(".feedback, #sharing")) return; if (journal.open ||');
  writeFileSync(join(source,"js/game.js"),game);
  const css=src("css/style.css")+read("site/feedback.css")+'\n#sharing{font-size:15px;text-align:center;margin-top:10px}#sharing button,#sharing a{color:#eccb90;font:inherit;cursor:pointer;text-decoration:underline;background:none;border:none;padding:0}';
  const js=buildSync({entryPoints:[join(source,"js/game.js")],bundle:true,format:"esm",write:false}).outputFiles[0].text;
  mkdirSync("dist",{recursive:true});
  writeFileSync("dist/game.json",JSON.stringify({js,css,html}));
  const out="dist/public";
  rmSync(out,{recursive:true,force:true});
  mkdirSync(out+"/v1",{recursive:true});
  for(const dir of ["assets","js","css"]) cpSync(dir,out+"/"+dir,{recursive:true});
  for(const file of ["index.html","site.css"]) cpSync("site/"+file,out+"/"+file);
  writeFileSync(out+"/v1/index.html",read("index.html").replaceAll('src="assets/','src="/assets/').replace('href="css/style.css"','href="/css/style.css"').replace('src="js/game.js"','src="/js/game.js"').replaceAll("https://tabyen.github.io/game-portal/#dungeon-horde","/"));
} finally { rmSync(source,{recursive:true,force:true}); }
