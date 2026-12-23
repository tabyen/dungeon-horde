import { assembleMap, makeRng, TILE, TILE_FLOOR, TILE_WALL } from "./map.js";

export const REQUIRED = 4;
const WIDTH = 60, HEIGHT = 42;

export function shuffle(items, rng) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

// Link neighbouring chambers in a spanning tree, then add three loops.
// The Gauntlet always connects its two ends, with no side entrance.
function passages(rooms, rng) {
  const edges = [], links = [], spare = [];
  const groups = rooms.map((_, i) => i);
  for (let i = 0; i < rooms.length; i++) {
    if (i % 4 < 3) edges.push([i, i + 1]);
    if (i < 8 && rooms[i].name !== "Gauntlet" && rooms[i + 4].name !== "Gauntlet") edges.push([i, i + 4]);
  }
  const first = ([a,b]) => a === 8 || b === 8 || rooms[a].name === "Gauntlet" || rooms[b].name === "Gauntlet";
  for (const [a, b] of shuffle(edges, rng).sort((a,b) => Number(first(b)) - Number(first(a)))) {
    const from = groups[a], to = groups[b];
    if (from === to) spare.push([a, b]);
    else {
      links.push([a, b]);
      groups.forEach((g, i) => { if (g === to) groups[i] = from; });
    }
  }
  return links.concat(spare.slice(0, 3));
}

export function makeFloor(seed = 1 + Math.floor(Math.random() * 999999)) {
  const rng = makeRng(seed);
  const tiles = new Uint8Array(WIDTH * HEIGHT).fill(TILE_WALL);
  const carve = (x, y, w, h) => {
    for (let j = y; j < y + h; j++) tiles.fill(TILE_FLOOR, j * WIDTH + x, j * WIDTH + x + w);
  };
  const names = shuffle(["Vault", "Barracks", "Sanctuary", "Crypt", "Throne Room",
    "Kennels", "Watchtower", "Reliquary"], rng);
  const gauntlet = rng.pick([1, 2, 9, 10]);
  // Give the Rogue a chance to build before the first horde.
  const treasury = gauntlet === 9 ? 4 : rng.pick([4, 9]);
  const rooms = Array.from({length: 12}, (_, i) => {
    const name = i === 8 ? "Gatehouse" : i === 3 ? "Heart Chamber" :
      i === gauntlet ? "Gauntlet" : i === treasury ? "Treasury" : names.pop();
    const w = name === "Gauntlet" ? 13 : rng.pick([9, 11]);
    const h = name === "Gauntlet" ? 3 : rng.pick([9, 11]);
    const x = i % 4 * 15 + rng.int(1, 14 - w);
    const y = Math.floor(i / 4) * 14 + rng.int(1, 13 - h);
    const center = { x: x + (w >> 1), y: y + (h >> 1) };
    carve(x, y, w, h);
    return { x, y, w, h, name, center };
  });
  const links = passages(rooms, rng);
  for (const [i, j] of links) {
    const a = rooms[i].center, b = rooms[j].center;
    // Two tiles wide, with a bend in the gap between rooms.
    if (j === i + 1) {
      const mid = j % 4 * 15;
      carve(a.x, a.y - 1, mid - a.x + 1, 2);
      carve(mid - 1, Math.min(a.y, b.y) - 1, 2, Math.abs(a.y - b.y) + 2);
      carve(mid, b.y - 1, b.x - mid + 1, 2);
    } else {
      const mid = Math.floor(j / 4) * 14;
      carve(a.x - 1, a.y, 2, mid - a.y + 1);
      carve(Math.min(a.x, b.x) - 1, mid - 1, Math.abs(a.x - b.x) + 2, 2);
      carve(b.x - 1, mid, 2, b.y - mid + 1);
    }
  }

  const map = assembleMap(WIDTH, HEIGHT, tiles, rooms, rooms[8].center, rooms[3].center, seed);
  return populate(map,links,rng);
}

export function populate(map,links,rng) {
  const rooms = map.rooms;
  map.crystals = [];
  map.chests = [];
  map.residents = [];
  for (const room of rooms) {
    const point = (dx = 0, dy = 0) => ({
      x: map.worldX(room.center.x + dx), y: map.worldY(room.center.y + dy),
    });
    const add = (kind, dx, dy, options) => map.residents.push({ kind, ...point(dx, dy), ...options });
    const relic = { ...point(), name: room.name };
    if (room.guards) {
      for (const [kind,x,y] of room.guards) add(kind,x,y);
      continue;
    }
    // Patrols follow connected corridors, never a straight line through stone.
    const patrol = (kind, dx, dy) => {
      if (map.large) return add(kind,dx,dy,{alarm:kind==="watcher"});
      const i = rooms.indexOf(room);
      const neighbours = links.filter(edge => edge.includes(i))
        .map(([a,b]) => rooms[a === i ? b : a])
        .filter(r => !["Gatehouse", "Sanctuary", "Crypt"].includes(r.name));
      const end = neighbours.length ? rng.pick(neighbours).center : room.center;
      add(kind, dx, dy, { patrol: [point(dx, dy), {x: map.worldX(end.x), y: map.worldY(end.y)}] });
    };
    switch (room.name) {
      case "Gatehouse":
        map.entrance = point();
        map.note = point(-1, -2);
        continue;
      case "Heart Chamber":
        map.heart = point();
        add("watcher", -3, 2);
        add("brute", 2, -2);
        add("husk", 0, 3, { armor: 0.45 });
        continue;
      case "Treasury":
      case "Reliquary":
        map.chests.push({ ...relic, chest: true });
        add(room.name === "Treasury" ? "brute" : "watcher", -2, 1);
        add("runner", 2, -1);
        add("crawler", 2, 3);
        continue;
      case "Vault":
        add("runner", -3, -2);
        add("husk", 0, 2, { guardian: true, armor: 0.55 });
        break;
      case "Barracks":
        add("husk", 0, -3, { armor: 0.45 });
        for (const x of [-3, 0, 3]) for (const y of [-2, 2]) add(rng.pick(["runner", "crawler"]), x, y);
        break;
      case "Gauntlet":
        add("brute", -5, 0);
        add("runner", 3, 1);
        add("brute", 5, 0);
        break;
      case "Throne Room":
        add("husk", 2, -2, { armor: 0.45 });
        add("runner", 3, 2);
        add("brute", -2, 1, { guardian: true, king: true });
        break;
      case "Crypt":
        relic.ambush = [[-3,-3],[3,-3],[-3,3],[3,3]].map(([x,y]) => point(x,y));
        break;
      case "Kennels":
        patrol("runner", 0, 2);
        patrol("runner", 0, -2);
        for (const dx of [-3, 3]) for (const dy of [-2, 2]) add("runner", dx, dy);
        continue;
      case "Watchtower":
        patrol("watcher", 0, 3);
        add("brute", 0, -2);
        add("watcher", -3, 0);
        add("watcher", 3, 0);
        continue;
      case "Sanctuary":
        break;
    }
    map.crystals.push(relic);
  }
  return map;
}

export function roomAt(map, player) {
  const x = Math.floor(player.x / TILE), y = Math.floor(player.y / TILE);
  return map.rooms.find(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
}
