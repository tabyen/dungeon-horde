import {wingPlan} from "./wings.js";
import {branchPlan,prepareBranches} from "./branches.js";
import {assembleMap, makeRng, TILE_WALL, TILE_FLOOR} from "./map.js";
import {populate, roomAt, shuffle} from "./heist-map.js";

const cols=5, rows=4, cellW=18, cellH=16;
const width=cols*cellW, height=rows*cellH;
const gate=15, heart=7;

// Fixed formations leave the center and all four doorway approaches free.
const formations = {
  "Great Hall":[["brute",4,3],["brute",-4,-3],["runner",3,-4],["runner",-3,4]],
  Temple:[["watcher",0,-4],["crawler",4,0],["crawler",-4,0]],
  Infirmary:[["crawler",2,2],["crawler",-2,-2]],
  Cloister:[["runner",-5,0],["runner",5,0],["husk",0,4]],
  Archive:[["watcher",4,-3],["crawler",-4,3]],
  Foundry:[["brute",-4,0],["brute",4,0]],
  Crossroads:[["runner",0,4],["runner",0,-4],["runner",5,0]],
  Prison:[["husk",0,-3],["mite",0,3],["mite",4,0]],
};

function originalNames(rng) {
  const names=Array(cols*rows);
  names[gate]="Gatehouse";
  names[heart]="Heart Chamber";
  names[16]="Treasury";
  names[rng.pick([1,3,13,18])]="Gauntlet";
  const crystals=shuffle(["Sanctuary","Crypt","Vault","Barracks","Throne Room"],rng);
  // Spread objectives across wings rather than clustering them around spawn.
  for(const candidates of [[10,11],[0,5,6],[2,4,9],[8,14],[12,17,19]]) {
    names[rng.pick(candidates)]=crystals.pop();
  }
  const spare=shuffle(["Kennels","Watchtower","Reliquary",...Object.keys(formations)],rng);
  return Array.from(names,fixed=>fixed || spare.pop());
}

function chambers(rng,names,branches) {
  return names.map((name,i)=>{
    const guards=formations[name];
    const large=guards || (branches && ["Kennels","Reliquary"].includes(name));
    const w=name==="Gauntlet"?15:large?15:rng.pick([11,13,15]);
    const h=name==="Gauntlet"?3:large?13:rng.pick([9,11,13]);
    const x=i%cols*cellW+rng.int(1,cellW-w-1);
    const y=Math.floor(i/cols)*cellH+rng.int(1,cellH-h-1);
    return {name,x,y,w,h,center:{x:x+(w>>1),y:y+(h>>1)},guards};
  });
}

function connect(rooms,rng) {
  // Keep a four-link route home so additional wings need no Keeper changes.
  const route=rng.pick([[15,10,11,6,7],[15,16,11,12,7],[15,16,17,12,7],[15,10,5,6,7]]);
  const edges=[];
  for(let i=0;i<rooms.length;i++) {
    if(i%cols<cols-1) edges.push([i,i+1]);
    if(i+cols<rooms.length && ![i,i+cols].some(n=>rooms[n].name==="Gauntlet")) edges.push([i,i+cols]);
  }
  const priority=([a,b])=>a===gate || b===gate ||
    [a,b].some(n=>rooms[n].name==="Gauntlet") ||
    route.some((n,i)=>i>0 && Math.min(n,route[i-1])===a && Math.max(n,route[i-1])===b);
  const links=[],spare=[],groups=rooms.map((_,i)=>i);
  for(const edge of shuffle(edges,rng).sort((a,b)=>Number(priority(b))-Number(priority(a)))) {
    const [a,b]=edge.map(i=>groups[i]);
    if(a===b) { spare.push(edge); continue; }
    links.push(edge);
    groups.forEach((v,i)=>{if(v===b) groups[i]=a;});
  }
  return links.concat(spare.slice(0,5));
}

export function makeStronghold(seed=1+Math.floor(Math.random()*999999), branches=false, wings=false) {
  const rng=makeRng(seed);
  const plan=wings ? wingPlan(rng,Object.keys(formations)) : branches ? branchPlan(rng,Object.keys(formations)) : null;
  const rooms=chambers(rng,plan?.names ?? originalNames(rng),branches), links=plan?.links ?? connect(rooms,rng);
  const tiles=new Uint8Array(width*height).fill(TILE_WALL);
  const carve=(x,y,w,h)=>{
    for(let j=y;j<y+h;j++) tiles.fill(TILE_FLOOR,j*width+x,j*width+x+w);
  };
  for(const r of rooms) carve(r.x,r.y,r.w,r.h);
  for(const [i,j] of links) {
    const a=rooms[i].center,b=rooms[j].center;
    if(j===i+1) {
      const mid=j%cols*cellW;
      carve(a.x,a.y-1,mid-a.x,2);
      carve(mid-1,Math.min(a.y,b.y)-1,2,Math.abs(a.y-b.y)+2);
      carve(mid,b.y-1,b.x-mid+1,2);
    } else {
      const mid=Math.floor(j/cols)*cellH;
      carve(a.x-1,a.y,2,mid-a.y);
      carve(Math.min(a.x,b.x)-1,mid-1,Math.abs(a.x-b.x)+2,2);
      carve(b.x-1,mid,2,b.y-mid+1);
    }
  }
  const obstacles=new Set();
  for(const r of rooms) {
    function block(dx,dy) {
      const index=(r.center.y+dy)*width+r.center.x+dx;
      tiles[index]=TILE_WALL;
      obstacles.add(index);
    }
    for(const sx of [-1,1]) for(const sy of [-1,1]) {
      const wall=(x,y)=>block(sx*x,sy*y);
      switch(r.name) {
        case "Crossroads":
          for(let x=3;x<=7;x++) for(let y=3;y<=6;y++) wall(x,y);
          break;
        case "Cloister":
          for(let x=2;x<=4;x++) wall(x,3);
          wall(4,2);
          break;
        case "Temple":
          wall(3,2); wall(3,4); wall(5,4);
          break;
        case "Archive":
          for(let y=2;y<=4;y++) wall(2,y);
          wall(5,2); wall(5,3);
          break;
        case "Prison":
          for(let x=2;x<=6;x++) wall(x,2);
          break;
        case "Foundry":
          for(let x=2;x<=3;x++) for(let y=2;y<=3;y++) wall(x,y);
          break;
        case "Great Hall":
          wall(6,5);wall(6,6);wall(7,5);wall(7,6);
          break;
        case "Throne Room": wall(4,2); break;
        case "Barracks": wall(2,2);wall(2,3); break;
        case "Crypt": wall(2,2); break;
      }
    }
  }
  const map=assembleMap(width,height,tiles,rooms,rooms.find(r=>r.name==="Gatehouse").center,rooms.find(r=>r.name==="Heart Chamber").center,seed);
  map.large=true;
  map.obstacles=obstacles;
  map.roomTiles=Array(width*height);
  for(const room of rooms) {
    for(let y=room.y;y<room.y+room.h;y++) for(let x=room.x;x<room.x+room.w;x++)
      map.roomTiles[y*width+x]=room;
  }
  populate(map,links,rng);
  if(branches) prepareBranches(map);
  if(wings) map.crossing=rooms[plan.bridge].name;
  const ward=rooms.find(r=>r.name==="Infirmary").center;
  map.vials=[-3,3].map(dx=>({x:map.worldX(ward.x+dx),y:map.worldY(ward.y),kind:"health",r:8,reserve:true}));
  return map;
}

// A cleared room stays free of new spawns. Pursuers can still enter by a door.
export function markCleared(map,enemies) {
  const occupied=new Set();
  for(const e of enemies) {
    if(e.dead) continue;
    occupied.add(e.homeRoom);
    occupied.add(roomAt(map,e));
  }
  for(const r of map.rooms) {
    if (!r.visited || r.cleared || occupied.has(r)) continue;
    if (r.name==="Crypt" && map.crystals.some(c=>c.ambush)) continue;
    r.cleared=true;
  }
}

export function waveSpots(map,flow) {
  const spots=[],fallback=[];
  let nearest=Infinity;
  for (const tile of map.floors) {
    const i=tile.y*map.width+tile.x;
    const d=flow.dist[i];
    if(d<6 || d>=32767 || map.roomTiles[i]?.cleared) continue;
    if(d<=10) spots.push(tile);
    else if(d<=nearest) {
      if(d<nearest) fallback.length=0;
      fallback.push(tile);
      nearest=d;
    }
  }
  return spots.length ? spots : fallback;
}
