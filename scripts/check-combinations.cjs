// Run after build-warrior.mjs with Playwright and Chromium installed.
// Inject test controls only into an isolated in-memory copy of the bundled demo.
const {chromium}=require("playwright");
const {readFileSync}=require("node:fs");
const assert=require("node:assert/strict");
const html=readFileSync("dist/ring31.html","utf8");
const hook="requestAnimationFrame(loop);";
assert.ok(html.includes(hook),"Update test hook for game loop");
const body=html.replaceAll(hook,`window.testGame={G,keys,auth,startRun,spawnEnemy,activateSkill,shieldCharge,
  update,updateHeist,updateHud,drawSignals,openLevelUp,claim,render,hurtEnemy,killEnemy,refreshFlow,
  snapCamera,damagePlayer,journalHistory,run:()=>run};`).replace('log(String(err && err.message ? err.message : err));','throw err;');

async function main() {
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    const page=await browser.newPage({viewport:{width:1160,height:760}});
    const errors=[];
    page.on("pageerror",err=>errors.push(err.message));
    await page.route("**/*",r=>r.request().isNavigationRequest()
      ? r.fulfill({body,contentType:"text/html"}) : r.abort());
    await page.goto("http://localhost/ring31.html?seed=413811");
    await page.click("#btn-descend");
    const results=await page.evaluate(()=>{
      const {G,keys,auth,startRun,spawnEnemy,activateSkill,shieldCharge,update,updateHeist,
        updateHud,openLevelUp,claim,render,hurtEnemy,killEnemy,refreshFlow,snapCamera,damagePlayer,
        journalHistory,run}=window.testGame;
      const passed=[],failed=[];
      function check(value,message) { if(!value) throw Error(message); }
      function pick(index) {
        check(G.mode==="levelup" && G.choices.length===3,"missing choice");
        const id=G.choices[index].id;
        document.querySelectorAll("#choices button")[index].click();
        check(G.mode==="play","choice blocked");
        return id;
      }
      function level(n,i) { G.player.level=n; G.player.pendingLevels=1; openLevelUp(); return pick(i); }
      function enemy(x,y) { spawnEnemy("brute",{x,y}); return G.enemies.at(-1); }
      for (const hero of ["wizard","rogue","warrior"]) for(let i=0;i<3;i++)
      for(let j=0;j<3;j++) for(let k=0;k<3;k++) {
        let name=[hero,i,j,k].join("/");
        try {
          startRun(413811,hero);
          auth(()=>{
            const p=G.player,b=p.build;
            G.enemies=[];
            const path=level(5,i),mastery=level(11,j);
            name=[hero,path,mastery,k].join("/");
            check(path===b.path && mastery===b.mastery,"milestones");
            const a=enemy(p.x+36,p.y),other=enemy(p.x+60,p.y);
            p.hp=40;
            if(hero==="warrior") { keys.add("KeyD"); shieldCharge(.3); keys.clear(); }
            else activateSkill();
            check(run().events.some(e=>e.type==="Path skill" && e.path===path),"ability");
            // Isolate the path payoff from subsequent auto attacks and charge travel.
            G.charging=null; G.decoy=null; p.cd=10; p.guardUntil=p.immuneUntil=0;
            if(path==="arcanePath") {
              check(a.markUntil>G.t,"first mark");
              check((other.markUntil>G.t)===(mastery==="doubleMark"),"secondary mark");
              hurtEnemy(a,10,p.x,p.y);
              check(run().arcaneBonus===7.5,"bonus damage");
              killEnemy(a);
              if(mastery==="drain") check(p.hp===58,"healing");
              if(mastery==="rupture") check(b.ruptures.length===1 && run().events.at(-1).stunned===1,"rupture");
            } else if(path==="frostPath") {
              check(b.field.radius===(mastery==="glacier"?180:120),"field size");
              if(mastery==="shelter") {
                damagePlayer(10,1,0,"test");
                check(Math.abs(p.hp-(40-5*(1-p.armor)))<0.01,"shelter");
              }
              if(mastery==="skate") { p.x+=125; update(.01); check(b.sprintUntil>G.t,"skate"); }
            } else {
              const oldHp=a.hp;
              p.x+=145;
              update(.01);
              check(b.stormFx?.hits>=1,"storm trigger");
              if(mastery==="thunder") check(a.hp<oldHp,"strike");
              if(mastery==="tailwind") check(b.sprintUntil>G.t,"tailwind");
              if(mastery==="wideStorm") check(a.stunnedUntil>=G.t+2.99,"long stun");
            }
            G.enemies=[]; G.waves=[]; G.count=5;
            Object.assign(p,{x:G.map.heart.x,y:G.map.heart.y,hp:30});
            refreshFlow();snapCamera();updateHud();render();
            check(document.querySelector("#milestone").textContent.includes("1 remains"),"crystal reminder");
            claim(G.map.heart);
            const escape=pick(k);
            check(G.escaping && b.escape===escape && !!G.keeper,"escape choice");
            check(p.hp===(escape==="flight"?75:30),"Heart healing");
            if(escape==="banish") {
              p.x+=160;killEnemy(enemy(p.x,p.y));check(b.kills===0,"distant kill");
              p.x-=160;
              for(let n=1;n<=5;n++) {
                killEnemy(enemy(p.x+220,p.y));
                check(b.kills===n && !!G.keeper===(n<5),"ring progress");
                updateHud();render();
              }
              check(G.mode==="play","banishment still requires exit");
            }
            if(escape==="stand") {
              G.waves=[];updateHeist(10);p.x+=160;updateHeist(.1);p.x-=160;
              check(b.held===0,"stand reset");updateHeist(12.01);
            } else {
              Object.assign(p,G.map.entrance);updateHeist(.01);
            }
            const saved=journalHistory.runs[0];
            check(G.mode==="dead" && saved.outcome==="Escaped" && saved.events.some(e=>e.type===(escape==="stand"?"Heart defended":"Entrance reached")),"exit and journal");
            passed.push([hero,path,mastery,escape].join("/"));
          });
        } catch(err) {failed.push(name+" "+err.message);}
      }
      return {unique:new Set(passed).size,failed};
    });
    console.log(results.unique+"/81 distinct combinations passed");
    assert.deepEqual(errors,[]);
    assert.deepEqual(results.failed,[]);
    assert.equal(results.unique,81);
  } finally { await browser.close(); }
}
main().catch(e=>{console.error(e);process.exitCode=1});
