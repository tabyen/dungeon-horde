import { TILE } from "./map.js";

export function pursuitSpeed(kind, at) {
  if (at.king || at.guardian) return null;
  if (kind === "watcher") return 145;
  if (kind === "runner") return 115;
  return null;
}

// Check the width of the pursuer, not just the line between its eyes and the target.
// Slightly overlapping circles cover the swept path between samples at corners.
export function clearPath(map, e, target) {
  const dx = target.x - e.x, dy = target.y - e.y;
  const length = Math.hypot(dx, dy);
  const steps = Math.max(1, Math.ceil(length / 6));
  const radius = Math.hypot(e.r, length / (2 * steps));
  for (let i = 0; i <= steps; i++) {
    if (map.circleHitsWall(e.x + dx * i / steps, e.y + dy * i / steps, radius)) return false;
  }
  return true;
}

export function steer(map, e, target, flow) {
  if (e.direct && clearPath(map, e, target)) return [target.x - e.x, target.y - e.y];
  if (flow) {
    const tx = Math.max(0, Math.min(flow.w - 1, Math.floor(e.x / TILE)));
    const ty = Math.max(0, Math.min(flow.h - 1, Math.floor(e.y / TILE)));
    const i = ty * flow.w + tx;
    if (flow.dist[i] > 0 && flow.dist[i] < 32767) {
      return [map.worldX(tx + flow.dx[i]) - e.x, map.worldY(ty + flow.dy[i]) - e.y];
    }
  }
  return [target.x - e.x, target.y - e.y];
}
