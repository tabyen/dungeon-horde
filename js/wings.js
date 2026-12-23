import {shuffle} from "./heist-map.js";

const cells = Array.from({length:20}, (_,i)=>i);
const edges = [];
for (const i of cells) {
  if (i%5 < 4) edges.push([i,i+1]);
  if (i < 15) edges.push([i,i+5]);
}

function distances(links, gate) {
  const dist = new Map([[gate,0]]);
  for (const [i,d] of dist) {
    for (const [a,b] of links) {
      const next = i===a ? b : i===b ? a : null;
      if (next !== null && !dist.has(next)) dist.set(next,d+1);
    }
  }
  return dist;
}

// One corridor joins two wings. Keep loops within each wing, with a
// horizontal passage for the Gauntlet and a leaf for optional treasure.
function layout(rng, themes) {
  const side = rng.pick([i=>i%5<2, i=>i%5>2, i=>i<10, i=>i>=10]);
  const crossing = rng.pick(edges.filter(([a,b])=>side(a)!==side(b)));
  const bridge = crossing.find(side);
  const perimeter = cells.filter(i=>i<5 || i>=15 || i%5===0 || i%5===4);
  const gate = rng.pick(perimeter.filter(i=>side(i) && i!==bridge));
  let links = edges.filter(([a,b])=>side(a)===side(b)).concat([crossing]);
  const target = rng.int(22,24);
  for (const edge of shuffle([...links],rng)) {
    if (links.length<=target) break;
    const reduced = links.filter(e=>e!==edge);
    if (distances(reduced,gate).size===20) links=reduced;
  }
  const dist=distances(links,gate);
  if (dist.get(bridge)<2) return;
  const degree=i=>links.filter(e=>e.includes(i)).length;
  const names=Array(20);
  const elites=shuffle(["Foundry","Reliquary","Kennels"],rng);
  names[gate]="Gatehouse";
  names[bridge]=elites.pop();
  const free=()=>cells.filter(i=>!names[i]);
  function place(name, eligible) {
    const options=free().filter(eligible);
    if (!options.length) return false;
    names[rng.pick(options)]=name;
    return true;
  }
  if (!place("Treasury",i=>side(i) && dist.get(i)<=2)) return;
  if (!place("Sanctuary",i=>side(i) && dist.get(i)<=2)) return;
  if (!place(elites.pop(),i=>degree(i)===1 && !side(i))) return;
  if (!place("Gauntlet",i=>degree(i)===2 && links.every(([a,b])=>a!==i && b!==i || b===a+1))) return;
  // The Heart can itself be the doorway to the second wing.
  if (!place("Heart Chamber",i=>dist.get(i)>=3 && dist.get(i)<=7)) return;
  if (!place(elites.pop(),i=>dist.get(i)>=3)) return;

  const objectives=shuffle(["Crypt","Vault","Barracks","Throne Room"],rng);
  const ends=free().filter(i=>degree(i)===1);
  if (ends.length>objectives.length) return;
  for(const i of ends) names[i]=objectives.pop();
  // Reserve at least three crystals beyond the crossing.
  const crystalNames=["Sanctuary","Gauntlet","Crypt","Vault","Barracks","Throne Room"];
  let early=cells.filter(i=>side(i) && crystalNames.includes(names[i])).length;
  if(early>3) return;
  for (const name of objectives) {
    const options=free().filter(i=>early<3 || !side(i));
    if(!options.length) return;
    const i=rng.pick(options);
    names[i]=name;
    if(side(i)) early++;
  }
  const spare=shuffle(["Watchtower",...themes.filter(n=>n!=="Foundry")],rng);
  for(const i of free()) names[i]=spare.pop();
  return {names,links,bridge};
}

export function wingPlan(rng,themes) {
  // Retry from the same seeded stream when the graph cannot fit all roles.
  for(let n=0;n<100;n++) {
    const plan=layout(rng,themes);
    if(plan) return plan;
  }
  throw new Error("Unable to place dungeon wings");
}
