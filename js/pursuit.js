import { TILE } from "./map.js";

// Repeating patrols guarantee each awakening brings its signature threat.
const ranks = [
  ["crawler", "runner", "crawler", "runner", "brute", "crawler", "runner"],
  ["runner", "brute", "crawler", "runner", "brute", "runner"],
  ["watcher", "crawler", "runner", "brute", "runner", "watcher"],
  ["watcher", "watcher", "runner", "mite", "brute", "watcher"],
  ["husk", "watcher", "brute", "runner", "husk", "watcher"],
  ["husk", "watcher", "runner", "watcher", "brute", "husk", "watcher"],
];

// Each crystal keeps its original tier even after another wave starts.
const tiers = [
  { hp: 1, damage: 1 },
  { hp: 1.15, damage: 1.08 },
  { hp: 1.35, damage: 1.15 },
  { hp: 1.5, damage: 1.2 },
  { hp: 2, damage: 1.4 },
  { hp: 2.5, damage: 1.5 },
];

export function waveStats(rank) {
  return tiers[rank - 1];
}

// A watcher takes the shortest path home and waits ahead of the runner.
export function ambushTile(map, home, player) {
  let x = Math.floor(player.x / TILE), y = Math.floor(player.y / TILE);
  for (let n = 0; n < 9; n++) {
    const i = y * home.w + x;
    if (home.dist[i] <= 2) return null;
    x += home.dx[i];
    y += home.dy[i];
  }
  const point = {x: map.worldX(x), y: map.worldY(y)};
  return Math.hypot(point.x - player.x, point.y - player.y) >= 6 * TILE ? point : null;
}

export function nextEnemy(wave) {
  const group = ranks[wave.rank - 1];
  return group[wave.spawned++ % group.length];
}

export function awaken(heart, now) {
  return { x: heart.x, y: heart.y, born: now, rises: now + 0.8, strike: 0, footfall: 0 };
}

// Commit to the next tile centre before turning so the Keeper can round
// tight corners without clipping through walls or getting stuck on a crowd.
export function pursue(k, now, dt, flow, target) {
  if (now < k.rises) return;
  let travel = dt * Math.min(280, 195 + 8 * (now - k.rises));
  while (travel > 0) {
    if (!k.next) {
      const x = Math.floor(k.x / TILE);
      const y = Math.floor(k.y / TILE);
      const i = y * flow.w + x;
      if (flow.dist[i] === 0) {
        k.next = { x: target.x, y: target.y };
      } else {
        k.next = { x: (x + flow.dx[i] + 0.5) * TILE, y: (y + flow.dy[i] + 0.5) * TILE };
      }
    }
    const dx = k.next.x - k.x, dy = k.next.y - k.y;
    const d = Math.hypot(dx, dy);
    if (travel < d) {
      k.x += travel * dx / d;
      k.y += travel * dy / d;
      break;
    }
    Object.assign(k, k.next);
    k.next = null;
    if (d === 0) break;
    travel -= d;
  }
}
