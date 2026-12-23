import {shuffle,roomAt} from "./heist-map.js";

// Choose leaves before assigning room themes. Reserve the short route
// 15-10-11-6-7 for the Keeper chase and both ends of the Gauntlet.
function connected(links, count) {
  const seen=new Set([15]);
  for (const i of seen) {
    for (const [a,b] of links) {
      if (a===i) seen.add(b);
      if (b===i) seen.add(a);
    }
  }
  return seen.size===count;
}

export function branchPlan(rng, themes) {
  const cells=Array.from({length:20},(_,i)=>i);
  const gauntlet=rng.pick([1,3,13,18]);
  const edges=[];
  for(const i of cells) {
    if(i%5<4) edges.push([i,i+1]);
    if(i<15 && i!==gauntlet && i+5!==gauntlet) edges.push([i,i+5]);
  }
  const reserved=[15,10,11,6,7,16,gauntlet-1,gauntlet,gauntlet+1];
  const candidates=shuffle(cells.filter(i=>!reserved.includes(i)),rng);
  for (const a of candidates) for (const b of candidates) for (const c of candidates) {
    if (a===b || b===c || a===c) continue;
    const leaves=[16,a,b,c];
    const links=edges.filter(edge=>!edge.some(i=>leaves.includes(i)));
    if (!connected(links,16)) continue;
    const doors=leaves.map(i=>edges.filter(e=>e.includes(i) && e.some(j=>!leaves.includes(j))));
    if(doors.some(list=>!list.length)) continue;
    const names=Array(20);
    names[15]="Gatehouse";
    names[7]="Heart Chamber";
    names[gauntlet]="Gauntlet";
    names[16]="Treasury";
    names[a]="Kennels";
    names[b]="Reliquary";
    names[c]="Foundry";
    const free=shuffle(cells.filter(i=>!names[i]),rng);
    // Spend the five remaining crystals on dead ends first.
    const ends=free.filter(i=>links.filter(e=>e.includes(i)).length===1);
    if (ends.length>4 || links.length<18) continue;
    const objectives=shuffle(["Sanctuary","Crypt","Vault","Barracks","Throne Room"],rng);
    // Give the main path a manageable first encounter and an early crystal.
    names[10]=rng.pick(["Sanctuary","Crossroads"]);
    if(names[10]==="Crossroads") names[11]="Sanctuary";
    objectives.splice(objectives.indexOf("Sanctuary"),1);
    for(const i of ends) names[i]=objectives.pop();
    for(const i of free) if(!names[i] && objectives.length) names[i]=objectives.pop();
    const spare=shuffle(["Watchtower",...themes.filter(n=>n!=="Foundry" && !names.includes(n))],rng);
    for(const i of free) if(!names[i]) names[i]=spare.pop();
    links.push([15,16],...doors.slice(1).map(list=>rng.pick(list)));
    return {names,links};
  }
  throw new Error("No connected treasure layout");
}

const bosses={
  Kennels:["Pack leader","runner"],
  Foundry:["Forgemaster","brute"],
  Reliquary:["Relic warden","husk"],
};

export function prepareBranches(map) {
  for(const room of map.rooms) {
    if(!Object.hasOwn(bosses,room.name)) continue;
    const {x,y}=room.center;
    const chest=map.chests.find(c=>c.name===room.name) ??
      {name:room.name,chest:true,x:map.worldX(x),y:map.worldY(y)};
    if(!map.chests.includes(chest)) map.chests.push(chest);
    chest.locked=true;
    room.chest=chest;
    room.leader=bosses[room.name][0];
  }
  // Put a second threat across each sightline, leaving the Infirmary quiet.
  for (const [name,kind,dx,dy] of [
    ["Archive","brute",-4,-3],["Archive","runner",4,3],
    ["Prison","runner",-4,0],["Prison","mite",5,-3],
    ["Temple","brute",0,4],["Cloister","watcher",0,-4],
  ]) {
    const {center}=map.rooms.find(r=>r.name===name);
    map.residents.push({kind,x:map.worldX(center.x+dx),y:map.worldY(center.y+dy)});
  }
  map.residents=map.residents.filter(e=>!roomAt(map,e)?.leader);
}

// Keep unopened branches out of alarm and escape AI until the hero commits.
export function elitePack(map,room,count,fortified=false) {
  const tier=Math.floor(count/2);
  const [leader,kind]=bosses[room.name];
  const pack=[];
  const add=(kind,dx,dy,extra={})=>pack.push({kind,x:map.worldX(room.center.x+dx),
    y:map.worldY(room.center.y+dy),...extra});
  add(kind,0,-1,{leader,guardian:true,leaderHP:(165+95*tier)*(fortified?2:1)});
  for(const side of [-1,1]) {
    if(room.name==="Kennels") {
      for(const x of [-3,0,3]) add(fortified && x===0 ? "brute" : "runner",x,side*2);
      if(tier>=1) for(const x of [-2,2]) add("runner",x,side*3);
      if(tier>=2) add("husk",side*4,0);
    } else if(room.name==="Foundry") {
      add("brute",side*4,0,{armor:0.35});
      add(fortified ? "husk" : "crawler",0,side*4);
      if(tier>=1) add("runner",side*4,3);
      if(tier>=2) add("brute",side*4,-3,{armor:0.35});
    } else {
      add("watcher",side*3,2);
      add(fortified ? "brute" : "runner",side*3,-2,fortified ? {armor:0.35} : {});
      if(tier>=1) add("crawler",side*2,0);
      if(tier>=2) add("watcher",side*4,0);
    }
    if(tier>=3) add("watcher",side,3);
  }
  return pack;
}

const guards={
  Archive:["runner","watcher","husk"], Temple:["brute","watcher","husk"],
  Prison:["mite","husk","brute"], Cloister:["runner","brute","watcher"],
  "Great Hall":["brute","husk","watcher"], Crossroads:["runner","brute","watcher"],
  Barracks:["runner","brute","husk"], Watchtower:["runner","brute","watcher"],
  Vault:["crawler","brute","watcher"], "Throne Room":["runner","brute","husk"],
  "Heart Chamber":["crawler","brute","husk"], Gauntlet:["runner","brute","watcher"],
};

export function reinforcements(map,count) {
  if(!count || count%2) return [];
  const result=[];
  for(const r of map.rooms) {
    if(r.visited || r.cleared || !guards[r.name]) continue;
    const tier=count/2-1;
    const kind=guards[r.name][tier];
    const dx=r.name==="Gauntlet"?[-3,0,3][tier]:[-2,2,4][tier];
    const dy=r.name==="Gauntlet" ? (tier===1?1:0) : -1;
    result.push({kind,x:map.worldX(r.center.x+dx),y:map.worldY(r.center.y+dy),
      armor:tier===2?0.35:undefined});
  }
  return result;
}

export function dealGifts(pool,ordinary,treasure) {
  const groups=treasure ? [pool.filter(c=>!ordinary.some(o=>o.id===c.id)),
    pool.filter(c=>ordinary.some(o=>o.id===c.id))] : [pool];
  const choices=[];
  for(const group of groups) while(choices.length<3 && group.length) {
    choices.push(group.splice(Math.floor(Math.random()*group.length),1)[0]);
  }
  return choices;
}
