import { TILE, buildFlowField } from "./map.js";
import { roomAt } from "./heist-map.js";
import { waveStats } from "./pursuit.js";
import { pursuitSpeed } from "./steering.js";

// iceSpeed is the fraction of normal movement retained on Permafrost.
const ENEMY_KINDS = {
  crawler: { hp: 18, speed: 46, r: 10, xp: 1, damage: 8, color: "#4e5a32", eyes: "#c4d46a" },
  runner: { hp: 10, speed: 98, r: 8, xp: 2, damage: 6, color: "#7a3e28", eyes: "#f0c070" },
  brute: { iceSpeed: 0.75, extraChill: 1, hp: 58, speed: 78, r: 14, xp: 5, damage: 16, color: "#3a322c", eyes: "#e07040" },
  watcher: { patrolAlarm: true, hp: 30, speed: 186, r: 12, xp: 6, damage: 14, color: "#2e2438", eyes: "#d080ff" },
  mite: { hp: 7, speed: 138, r: 5, xp: 1, damage: 5, color: "#6a3028", eyes: "#f09060" },
  husk: { iceSpeed: 0.9, extraChill: 2, hp: 96, speed: 72, r: 14, xp: 9, damage: 22, color: "#241e1a", eyes: "#c9a35a", resist: 0.35 },
};

for (const [kind, spec] of Object.entries(ENEMY_KINDS)) {
  ENEMY_KINDS[kind] = Object.freeze({ iceSpeed: 0.45, extraChill: 0, patrolAlarm: false, ...spec });
}
Object.freeze(ENEMY_KINDS);

export class Enemy {
  constructor(kind, at, { id, map, resident = false, escaping = false, directTrial = true, holdTrial = true } = {}) {
    const spec = ENEMY_KINDS[kind];
    const directSpeed = directTrial ? pursuitSpeed(kind, at) : null;
    const tier = at.rank ? waveStats(at.rank) : null;
    const baseHP = at.king ? 380 : at.guardian ? 245 : spec.hp;
    const hp = at.leader ? at.leaderHP : baseHP * (holdTrial && resident && !at.guardian ? 1.25 : tier?.hp ?? 1);
    const patrol = at.patrol?.map(point => ({
      ...point, flow: buildFlowField(map, Math.floor(point.x / TILE), Math.floor(point.y / TILE)),
    }));
    Object.assign(this, {
      ...spec, id, kind, x: at.x, y: at.y,
      origin: at.intercept ? "Interception" : at.rank ? "Wave " + at.rank : resident ? "Resident" : escaping ? "Pursuit" : "Spawn",
      homeRoom: resident && map.large ? roomAt(map,at) : at.homeRoom,
      patrol, leg: 1, alarm: !!at.alarm || (!!at.patrol && spec.patrolAlarm),
      armored: at.armor !== undefined, nextCharge: 0,
      leader: at.leader,
      label: at.leader ? at.leader : at.intercept ? "Interceptor" : patrol ? "Patrol " + kind : at.king ? "King" : at.guardian ? "Vault guardian" : kind[0].toUpperCase() + kind.slice(1),
      king: at.king, guardian: at.guardian, resist: at.armor ?? spec.resist,
      direct: directSpeed !== null,
      speed: directSpeed ?? (at.guardian ? 121 : spec.speed),
      iceSpeed: at.leader ? 1 : spec.iceSpeed,
      damage: at.king ? 35 : at.guardian ? 27 : spec.damage * (tier?.damage ?? 1),
      hp, maxHp: hp, awake: !!at.leader || !resident, hitFlash: 0,
    });
  }
}
