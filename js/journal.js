import { giftStats } from "./playtest.js";

const names = {sword:"Sweeping Sword",axes:"Returning Axes",wizard:"Wizard",rogue:"Rogue"};
const category = r => r.weapon === "axes8" ? "axes" : r.hero === "warrior" ? r.weapon : r.hero;
const number = n => n.toLocaleString(undefined, { maximumFractionDigits: 1 });
const clock = t => Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");

function line(parent, tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  parent.append(node);
  return node;
}

function table(parent, title, headers, rows) {
  if (!rows.length) return;
  const table = document.createElement("table");
  parent.append(table);
  line(table, "caption", title);
  const header = table.createTHead().insertRow();
  for (const label of headers) line(header, "th", label);
  const body = table.createTBody();
  for (const row of rows) {
    const tr = body.insertRow();
    for (const value of row) line(tr, "td", value);
  }
}

function breakdown(totals) {
  return Object.entries(totals).sort((a,b) => b[1]-a[1]).map(([k,v]) => [k,number(v)]);
}

function detail(parent, r) {
  if (r.fullClear) line(parent, "h3", "◆ Full Clear · All six crystals and the Heart");
  line(parent, "p", `${r.phase} · ${r.room} · ${r.crystals} crystal${r.crystals===1?"":"s"} · ${r.kills} kill${r.kills===1?"":"s"} · ${r.hero==="warrior" ? (r.prototype>=20 ? "Shield Charge ×"+(r.charges||0) : "Shield Bash ×"+r.bashes) : r.hero==="wizard" ? "Frost Nova ×"+r.novas : "Shadow Step ×"+r.steps}`);
  if (r.layout) line(parent,"p",`Elite crossing · ${r.layout.crossing}   /   Shortest escape · ${r.layout.escapeTiles} tiles`);
  if (r.rooms) line(parent,"p",`Rooms explored · ${r.rooms.visited} / ${r.rooms.total}   /   Cleared · ${r.rooms.cleared}`);
  if (r.prototype >= 14 && r.poison) line(parent,"p",`Damage prevented by poison · ${number(r.prevented || 0)}   /   Early dismissals · ${r.dismissals || 0}`);
  if (r.poison) line(parent,"p",`Poison kills · ${r.poison.kills}   /   Stacks spread · ${r.poison.spread}   /   Poison damage during Shadow Step · ${number(r.poison.stepDamage)}`);
  if (r.frost) line(parent,"p",`Mote freezes · ${r.frost.motes}   /   Chain freezes · ${r.frost.chain}   /   Frozen kills · ${r.frost.kills}`);
  if (r.prototype>=31 && r.events.some(e=>e.id==="arcanePath")) {
    const waves=r.events.filter(e=>e.type==="Rupture");
    const stuns=waves.reduce((sum,e)=>sum+e.stunned,0);
    line(parent,"p",`Arcane bonus damage · ${number(r.arcaneBonus||0)}   /   Ruptures · ${waves.length}   /   Targets stunned · ${stuns}`);
  }
  if (r.prototype>=31 && r.events.some(e=>e.id==="banish")) {
    const kills=r.events.filter(e=>e.type==="Banishment kill");
    line(parent,"p",`Banishment · ${kills.filter(e=>e.counted).length}/5 inside · ${kills.filter(e=>!e.counted).length} outside`);
  }
  table(parent, "Damage", ["Phase","Dealt","Taken"], [
    ...Object.entries(r.phases).map(([key,v]) => [key, number(v.dealt), number(v.taken)]),
    ["Total", number(r.dealt), number(r.taken)],
  ]);
  line(parent, "p", `${number(r.healed)} HP restored · ${number(r.hp)} / ${r.maxHp} HP left`);
  if (r.prototype>=17) table(parent,"Treasure branches",["Time","Room","Event","Crystals"],
    r.events.filter(e=>/^(Branch |Chest )/.test(e.type)).map(e=>[clock(e.seconds),e.name,e.type,e.crystals]));
  if (r.charges) table(parent,"Shield Charge",["Time","Room","Tiles","Hits","Axes out"],
    r.events.filter(e=>e.type==="Shield Charge").map(e=>[clock(e.seconds),e.room,e.tiles??"…",
      (e.struck??"…")+(e.keeperStunned?" + Keeper":""),e.axesInFlight]));
  table(parent,"Storm activity",["Time","Room","Result"],
    r.events.filter(e=>e.type==="Storm" || e.type==="Storm expired")
      .map(e=>[clock(e.seconds),e.room,(e.label ?? ("Storm · "+e.stunned+" stunned"))+
        (e.originOnly==null ? "" : " · "+e.destination+" at destination, "+e.originOnly+" extra at start")]));
  table(parent, "Gift choices", ["Time","Source","Picked","Passed over"], r.gifts.map(h => [
    clock(h.seconds), h.source, h.picked || "Unfinished", h.offered.filter(c => c.name !== h.picked).map(c=>c.name).join(", "),
  ]));
  table(parent, "Damage received", ["Enemy","HP lost"], breakdown(r.incoming));
  table(parent, "Damage dealt", ["Attack","HP removed"], breakdown(r.outgoing));
  if (r.moteDamage) table(parent, "Mote damage", ["Mote","HP removed"], breakdown(r.moteDamage));
  table(parent, "Hits taken", ["Time","Room","Enemy","Loss"], r.events.filter(e=>e.type==="Hit")
    .map(e=>[clock(e.seconds),e.room,e.source,number(e.amount)]));
}

function overview(parent, runs, prototype) {
  const wins = runs.filter(r=>r.outcome==="Escaped").length;
  const deaths = runs.filter(r=>r.outcome==="Died");
  line(parent, "p", `${wins} escaped (${runs.filter(r=>r.fullClear).length} full clears) · ${deaths.length} died · ${runs.length-wins-deaths.length} unfinished`);
  table(parent,"Class comparison",["Hero","Runs","Escaped","Avg. taken"],Object.keys(names).filter(id=>prototype < 8 || id !== "sword").map(hero=>{
    const played = runs.filter(r=>category(r)===hero && ["Escaped","Died"].includes(r.outcome));
    return [names[hero],played.length,played.filter(r=>r.outcome==="Escaped").length,
      played.length ? number(played.reduce((n,r)=>n+r.taken,0)/played.length) : "—"];
  }));
  const totals = {};
  for (const r of runs) for (const [name,amount] of Object.entries(r.incoming)) {
    totals[name] = (totals[name] || 0) + amount;
  }
  const phases = ["Exploration", "Escape"];
  table(parent,"Where runs end", ["Phase","Deaths","Damage taken"], phases.map(phase=>[
    phase, deaths.filter(r=>r.phase===phase).length,number(runs.reduce((sum,r)=>sum+r.phases[phase].taken,0)),
  ]));
  table(parent,"Gift preferences", ["Gift","Offered","Picked","Pick rate"], giftStats(runs)
    .map(g=>[g.name,g.offered,g.picked,Math.round(100*g.picked/g.offered)+"%"]));
  table(parent,"Damage received",["Enemy","HP lost"],breakdown(totals));
}

export function bindJournal(history, current, prototype = 7) {
  const dialog = document.getElementById("journal");
  const select = document.getElementById("run-select");
  const content = document.getElementById("run-detail");
  const download = document.getElementById("export-runs");
  let runs = [];
  function show() {
    content.replaceChildren();
    if (!runs.length) line(content, "p", "Play a run to start your journal.");
    else if (select.value === "all") overview(content, runs, prototype);
    else detail(content, runs[Number(select.value)]);
    content.scrollTop = 0;
  }
  select.addEventListener("change", show);
  document.querySelectorAll("[data-journal]").forEach(button => button.addEventListener("click", () => {
    const active = current();
    runs = active ? [active, ...history.runs.filter(r=>r.started!==active.started)] : history.runs;
    select.replaceChildren(new Option(`All runs (${runs.length})`, "all"));
    runs.forEach((r,i) => select.add(new Option(`${names[category(r)]} · #${r.seed} · ${r.fullClear ? "Full Clear" : r.outcome} · ${clock(r.seconds)} · ${new Date(r.started).toLocaleString()}`, i)));
    if (runs.length && button.dataset.journal === "latest") select.value = "0";
    download.disabled = !runs.length;
    document.getElementById("journal-note").textContent = history.saved ?
      "Last 50 runs in this browser. Nothing is uploaded." : "Browser storage unavailable. Export before closing.";
    show();
    dialog.showModal();
  }));
  download.addEventListener("click", () => {
    const data = JSON.stringify({ version: 1, prototype: prototype === 31 ? "Keeper’s Ring" : prototype === 30 ? "Twin Thunder" : prototype === 29 ? "Paths of the Heart" : prototype === 28 ? "Five Motes" : prototype === 27 ? "Chilling Pair" : prototype === 26 ? "Tapered Motes" : prototype === 25 ? "Nova Ice" : prototype === 24 ? "Half Chill" : prototype === 23 ? "Heavy Footing" : prototype === 22 ? "Twin Motes" : prototype === 21 ? "Aim and Charge" : prototype === 20 ? "Shield Charge" : prototype === 19 ? "Divided Halls" : prototype === 18 ? "Hold the Line" : prototype === 17 ? "Treasure Branches" : prototype === 16 ? "Direct Pursuit" : prototype === 15 ? "The Stronghold" : prototype === 14 ? "Weakening Poison" : prototype === 13 ? "Poisoned Knives" : prototype === 12 ? "Homing Motes" : prototype === 11 ? "Frost Resistance" : prototype >= 9 ? "Stacking Chill" : prototype === 8 ? "Returning Axes" : "Warrior weapons", runs }, null, 2);
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([data], { type:"application/json" }));
    link.download = "crawler-playtests-p" + prototype + "-" + new Date().toISOString().slice(0,10) + ".json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  });
  return dialog;
}
