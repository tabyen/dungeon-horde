import { REQUIRED } from "./heist-map.js";
import { TILE, TILE_WALL } from "./map.js";

const circle = 2 * Math.PI;
const ice = "#79f1fe";
const gold = "#ffd276";
const ruby = "#ff586c";

function halo(ctx, color, size) {
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, size);
  glow.addColorStop(0, color + "a0");
  glow.addColorStop(0.38, color + "44");
  glow.addColorStop(1, color + "00");
  ctx.fillStyle = glow;
  ctx.fillRect(-size, -size, 2 * size, 2 * size);
}

function ring(ctx, radius, color, width = 1, fraction = 1) {
  ctx.beginPath();
  ctx.arc(0, 0, radius, -Math.PI / 2, circle * (fraction - 0.25));
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function facet(ctx, color, ...coords) {
  ctx.beginPath();
  for (let i = 0; i < coords.length; i += 2) ctx.lineTo(coords[i], coords[i + 1]);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function crystal(ctx) {
  facet(ctx, "#f2ffff", 0, -19, -10, -3, 0, 0);
  facet(ctx, "#78edff", 0, -19, 10, -3, 0, 0);
  facet(ctx, "#26a4cd", -10, -3, 0, 15, 0, 0);
  facet(ctx, "#1978ac", 10, -3, 0, 15, 0, 0);
  facet(ctx, "#c0fbff", 0, -19, -4, -4, 0, 15, 2, -3);
}

function heart(ctx, open, t) {
  const beat = open ? 1 + 0.15 * Math.pow(Math.max(0, Math.cos(t * 5)), 6) : 1;
  ctx.scale(beat, beat);
  facet(ctx, open ? "#ec274a" : "#843441", 0, -6, 7, -11, 14, -6, 13, 1, 0, 14, -13, 1, -14, -6, -7, -11);
  facet(ctx, open ? "#ff8f98" : "#bc6971", -14, -6, -7, -11, 0, -6, -7, 0);
  facet(ctx, open ? "#a80e36" : "#53232e", 0, -6, 13, 1, 0, 14);
  facet(ctx, "#ffd6ae", -12, -6, -7, -9, -10, -4);
}

function seal(ctx, point, G, isHeart) {
  const locked = isHeart && G.count < REQUIRED;
  const color = isHeart ? ruby : ice;
  ctx.save();
  ctx.translate(point.x, point.y);
  halo(ctx, color, locked ? 40 : 75 + 6 * Math.sin(G.t * 3));
  ring(ctx, 22, color + "77");
  const charging = G.target === point && G.channel > 0;
  if (charging) {
    ring(ctx, 26, "#110e0bca", 5);
    ring(ctx, 26, "#fff8c7", 3, G.channel);
  } else if (locked) {
    for (let i = 0; i < REQUIRED; i++) {
      const x = 12 * (i - (REQUIRED - 1) / 2);
      facet(ctx, i < G.count ? ice : "#2e1918", x, 17, x + 4, 22, x, 27, x - 4, 22);
    }
  }
  ctx.translate(0, -4 + 2 * Math.sin(G.t * 3 + point.x));
  if (isHeart) heart(ctx, !locked, G.t);
  else crystal(ctx);
  ctx.restore();
}

function apparition(ctx, { x, y, life, duration }, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = Math.min(0.84, life * 1.6);
  halo(ctx, "#aea1ff", 40);
  ring(ctx, 17, "#c6baffad", 1.5, Math.min(1, life / duration));
  ctx.translate(0, Math.sin(t * 6));
  // Ragged cloak and hood, cut from the same silhouette as the Rogue.
  facet(ctx, "#d2caff", -7, -4, -6, -11, 1, -16, 8, -6, 5, -2,
    9, 13, 3, 10, 0, 16, -3, 9, -9, 12, -5, -2);
  facet(ctx, "#32254e", -4, -5, 2, -12, 7, -6, 5, -3, -4, -2);
  facet(ctx, "#8671bf", -4, -1, 6, 0, 1, 10);
  ctx.fillStyle = "#fcffff";
  ctx.fillRect(2, -7, 3, 2);
  ctx.restore();
}

export function drawRelics(ctx, G) {
  const { entrance, crystals, heart } = G.map;
  ctx.save();
  ctx.translate(-G.camX, -G.camY);
  ctx.save();
  drawChambers(ctx, G);
  if (G.map.large) drawMasonry(ctx,G.map);
  ctx.translate(entrance.x, entrance.y);
  if (G.escaping) halo(ctx, gold, 90 + 9 * Math.sin(G.t * 4));
  ring(ctx, 20, gold, G.escaping ? 3 : 1);
  ctx.fillStyle = gold;
  for (let i = 0; i < 4; i++) ctx.fillRect(-6 - i * 2, -9 + i * 5, 12 + i * 4, 3);
  ctx.restore();
  if (!G.escaping) {
    for (const c of G.map.chests) if (c.seen && !c.taken) drawChest(ctx, c, G);
    for (const c of crystals) if (c.seen && !c.taken) seal(ctx, c, G, false);
    seal(ctx, heart, G, true);
  }
  if (G.decoy) apparition(ctx, G.decoy, G.t);
  ctx.restore();
}

const explored = new WeakMap();

export function drawRadar(ctx, G) {
  const { map, player } = G;
  if (!explored.has(map)) explored.set(map, new Uint8Array(map.width * map.height));
  const seen = explored.get(map);
  const dpr = ctx.getTransform().a;
  const w = ctx.canvas.width / dpr;
  const h = ctx.canvas.height / dpr;
  const compact = w < 700 || h < 500;
  const scale = (compact ? 112 : map.large ? 225 : 192) / map.width;
  const width = map.width * scale;
  const height = map.height * scale;
  ctx.save();
  ctx.translate(w - width - (compact ? 16 : 26), compact ? 120 : 90);
  ctx.fillStyle = "#100c09dc";
  ctx.fillRect(-5, -5, width + 10, height + 10);
  ctx.strokeStyle = "#bd965879";
  ctx.lineWidth = 1;
  ctx.strokeRect(-5, -5, width + 10, height + 10);

  const px = player.x / TILE;
  const py = player.y / TILE;
  ctx.fillStyle = "#66543f";
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      const i = y * map.width + x;
      if (!seen[i]) {
        if ((x + 0.5 - px) ** 2 + (y + 0.5 - py) ** 2 > 36 || map.get(x, y) === TILE_WALL) continue;
        seen[i] = 1;
      }
      if (map.large) ctx.fillStyle = !G.escaping && map.roomTiles[i]?.cleared ? "#367c72" : "#66543f";
      ctx.fillRect(x * scale, y * scale, scale + 0.35, scale + 0.35);
    }
  }

  function mark(point, color, active) {
    ctx.save();
    ctx.translate(point.x / TILE * scale, point.y / TILE * scale);
    if (active) ring(ctx, 6 + Math.sin(G.t * 4), color, 1.5);
    facet(ctx, color, 0, -4, 3.5, 0, 0, 4, -3.5, 0);
    ctx.restore();
  }
  if (G.escaping) {
    ctx.fillStyle = "#d4ad69";
    for (const tile of map.trail) {
      ctx.fillRect(tile % map.width * scale, Math.floor(tile / map.width) * scale, scale, scale);
    }
  }
  if (G.keeper) mark(G.keeper, "#ff542c", true);
  mark(map.entrance, gold, G.escaping);
  if (!G.escaping) {
    mark(map.heart, ruby, G.count >= REQUIRED);
    if (map.large) for (const u of G.pickups) {
      if (!u.reserve || !seen[Math.floor(u.y/TILE)*map.width+Math.floor(u.x/TILE)]) continue;
      const x=u.x/TILE*scale, y=u.y/TILE*scale;
      ctx.fillStyle="#ffac9d";
      ctx.fillRect(x-3,y-1,6,2);
      ctx.fillRect(x-1,y-3,2,6);
    }
    for (const c of map.chests) if (c.seen && !c.taken) {
      ctx.fillStyle = gold;
      ctx.fillRect(c.x / TILE * scale - 3, c.y / TILE * scale - 2, 6, 4);
    }
    for (const c of map.crystals) if (c.seen && !c.taken) mark(c, ice, player.build?.ringTrial);
  }
  ctx.translate(px * scale, py * scale);
  ring(ctx, 3, "#140d07", 3);
  ring(ctx, 1.75, "#fffce7", 3.5);
  ctx.restore();
}

// The Keeper's crown and eyes stay visible as the lantern fades.
export function drawKeeper(ctx, G) {
  const k = G.keeper;
  ctx.save();
  ctx.translate(k.x - G.camX, k.y - G.camY);
  const pulse = Math.sin(G.t * 9);
  halo(ctx, "#ff361d", 78 + 9 * pulse);
  if (G.t < k.rises) {
    ring(ctx, 40, "#ff552a", 3, (k.rises - G.t) / (k.rises - k.born));
    ctx.globalAlpha = (G.t - k.born) / (k.rises - k.born);
  }
  ctx.translate(0, 2 * pulse);
  facet(ctx, "#20131b", 0,-31, 27,-16, 34,19, 17,11, 12,28, 0,18, -13,28, -19,12, -35,20, -28,-16);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    facet(ctx, "#773533", 12,-22, 30,-17, 34,-6, 20,-10, 11,0);
    facet(ctx, "#e17b36", 8,-20, 25,-41, 20,-17, 11,-10);
    facet(ctx, "#ffcb66", 25,-41, 20,-17, 16,-15);
    facet(ctx, "#ff6026", 4,-8, 14,-13, 11,-6, 4,-4);
    ctx.restore();
  }
  facet(ctx, "#ffaf50", 0,-38, 6,-23, 0,-14, -6,-23);
  facet(ctx, "#ec4026", 0,0, 7,6, 0,16, -7,6);
  ctx.restore();
}

// Small silhouettes keep the pickups distinct even in dim rooms.
export function drawLoot(ctx, G) {
  ctx.save();
  ctx.translate(-G.camX, -G.camY);
  for (const g of G.gems) {
    ctx.save();
    ctx.translate(g.x, g.y);
    const r = g.r * (0.82 + 0.1 * Math.sin(G.t * 5 + g.x));
    halo(ctx, "#299cff", r * 3.5);
    ctx.fillStyle = "#399aff";
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, circle);
    ctx.fill();
    ctx.fillStyle = "#cbf6ff";
    ctx.beginPath();
    ctx.arc(-0.15 * r, -0.15 * r, r * 0.55, 0, circle);
    ctx.fill();
    ctx.restore();
  }
  for (const u of G.pickups) {
    ctx.save();
    ctx.translate(u.x, u.y);
    ctx.strokeStyle = "#21140e";
    ctx.lineWidth = 2;
    ctx.lineJoin = "round";
    if (u.kind === "note") {
      halo(ctx, "#ffca74", 21);
      ctx.rotate(0.35);
      ctx.fillStyle = "#f3d19b";
      ctx.fillRect(-6, -9, 12, 18);
      ctx.strokeRect(-6, -9, 12, 18);
      for (const y of [-10, 6]) {
        ctx.fillStyle = "#c59257";
        ctx.fillRect(-8, y, 16, 4);
        ctx.strokeRect(-8, y, 16, 4);
      }
      ctx.fillStyle = "#763e24";
      for (const y of [-4, -1, 2]) ctx.fillRect(-3, y, y === 2 ? 4 : 7, 1);
    } else {
      const red = u.kind === "health";
      halo(ctx, red ? "#ff3434" : "#ffc135", 22);
      ctx.fillStyle = "#d59752";
      ctx.fillRect(-3, -12, 6, 5);
      ctx.strokeRect(-3, -12, 6, 5);
      ctx.fillStyle = red ? "#ffb8a6" : "#ffed9a";
      ctx.beginPath();
      ctx.moveTo(-3, -8);
      ctx.lineTo(3, -8);
      ctx.lineTo(3, -5);
      if (red) ctx.arc(0, 2, 8, -1.16, Math.PI + 1.16);
      else {
        ctx.lineTo(10, 7);
        ctx.lineTo(8, 10);
        ctx.lineTo(-8, 10);
        ctx.lineTo(-10, 7);
      }
      ctx.lineTo(-3, -5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.clip();
      ctx.fillStyle = red ? "#d82337" : "#e58b0b";
      ctx.fillRect(-9, -2, 18, 11);
      ctx.fillStyle = red ? "#fff6e6" : "#ffe86e";
      if (red) {
        ctx.fillRect(-1, -1, 2, 8);
        ctx.fillRect(-4, 2, 8, 2);
      } else facet(ctx, "#fff4ad", 0, -2, 3, 5, 0, 8, -3, 5);
    }
    ctx.restore();
  }
  ctx.restore();
}

function drawChest(ctx, point, G) {
  ctx.save();
  ctx.translate(point.x, point.y);
  halo(ctx, point.locked ? "#ff6035" : gold, 54);
  if (point.locked) {
    ctx.strokeStyle="#ff9956";
    ctx.lineWidth=3;
    ctx.beginPath();
    ctx.arc(0,-12,7,Math.PI,2*Math.PI);
    ctx.stroke();
  }
  if (G.target === point) ring(ctx, 23, "#fff7d2", 3, G.channel);
  ctx.fillStyle = "#25150e";
  ctx.fillRect(-17, -12, 34, 25);
  ctx.fillStyle = "#874022";
  ctx.fillRect(-15, -10, 30, 21);
  ctx.fillStyle = "#f9c867";
  for (const x of [-13, 9]) ctx.fillRect(x, -11, 4, 22);
  ctx.fillRect(-16, -3, 32, 3);
  ctx.fillRect(-4, -4, 8, 9);
  ctx.fillStyle = "#331d19";
  ctx.fillRect(-1, -1, 2, 4);
  ctx.restore();
}

// Floor markings are decorative. Keep the two-tile paths clear of collision props.
function drawChambers(ctx, G) {
  for (const r of G.map.rooms) {
    const x = G.map.worldX(r.center.x), y = G.map.worldY(r.center.y);
    if (Math.hypot(G.player.x - x, G.player.y - y) > 400 && !r.visited) continue;
    ctx.save();
    ctx.translate(x, y);
    const w = r.w * TILE, h = r.h * TILE;
    const holy = r.name === "Sanctuary", tomb = r.name === "Crypt";
    const royal = ["Throne Room", "Heart Chamber"].includes(r.name);
    const tint = r.cleared && !G.escaping ? "#63d2c0" : holy ? "#63d2a4" : tomb ? "#a2a2cf" : royal ? "#fe796a" : "#f9c475";
    ctx.fillStyle = holy ? "#11433666" : tomb ? "#21183388" : royal ? "#531a2444" : "#2c201939";
    ctx.fillRect(-w/2, -h/2, w, h);
    ctx.lineWidth = 2;
    ctx.strokeStyle = tint + "55";
    ctx.strokeRect(-w/2+9, -h/2+9, w-18, h-18);
    if (royal || r.name === "Gatehouse") {
      ctx.fillStyle = royal ? "#692332cc" : "#2b4a46bd";
      ctx.fillRect(-44, -h/2, 88, h);
      ctx.fillStyle = "#d5a5549c";
      for (const dx of [-40, 38]) ctx.fillRect(dx, -h/2, 2, h);
    }
    if (r.name === "Gauntlet") {
      for (const side of [-1,1]) for (const n of [2,3,4]) {
        const dx = side * n * TILE;
        facet(ctx, "#dea7576e", dx,-20, dx-12*side,0, dx,20, dx+6*side,20, dx-6*side,0, dx+6*side,-20);
      }
    } else {
      ring(ctx, 48, tint + "68", 2);
      ring(ctx, 54, tint + "50", 1);
      for (let i=0; i<8; i++) {
        ctx.rotate(Math.PI/4);
        facet(ctx,tint+"99", -4,51, 0,42, 4,51, 0,60);
      }
    }
    if (holy) {
      halo(ctx, "#56e7b4", 115);
      ctx.fillStyle = "#95fbd5";
      ctx.fillRect(-3,-91,6,22);
      ctx.fillRect(-11,-83,22,6);
    }
    for (const dx of [-1,1]) for (const dy of [-1,1]) {
      ctx.save();
      ctx.translate(dx * 96, dy * (r.name === "Gauntlet" ? 32 : 96));
      if (tomb) {
        ctx.fillStyle = "#252130";
        ctx.fillRect(-14,-24,28,48);
        ctx.fillStyle = "#555465";
        ctx.fillRect(-12,-22,24,42);
        ctx.fillStyle = "#262536";
        ctx.fillRect(-2,-14,4,24);
        ctx.fillRect(-8,-7,16,4);
      } else if (r.name === "Barracks" || r.name === "Kennels") {
        ctx.strokeStyle = "#251c16a0";
        ctx.lineWidth = 3;
        for (let k=-1; k<=1; k++) {
          ctx.beginPath();
          ctx.moveTo(k*7-6,14);
          ctx.lineTo(k*7+6,-14);
          ctx.stroke();
        }
      } else {
        const flame = holy ? "#6dffbd" : r.name === "Watchtower" ? "#db8eff" : "#ff9b42";
        halo(ctx, flame, 36 + 4*Math.sin(G.t*7+dx+dy));
        ctx.fillStyle = "#241b18";
        ctx.fillRect(-6,-1,12,8);
        facet(ctx,flame,-5,0, 1,-13, 5,0, 0,3);
        facet(ctx,"#fff2bd",-2,0, 0,-6, 2,0);
      }
      ctx.restore();
    }
    ctx.restore();
  }
}

// Draw solid cover on top of the room markings, aligned to collision tiles.
function drawMasonry(ctx,map) {
  for(const index of map.obstacles) {
    const r=map.roomTiles[index];
    const x=index%map.width*TILE, y=Math.floor(index/map.width)*TILE;
    ctx.save();
    ctx.translate(x,y);
    ctx.fillStyle="#171312";
    ctx.fillRect(0,0,TILE,TILE);
    if(r.name!=="Crossroads") {
      const books=r.name==="Archive", fire=r.name==="Foundry";
      ctx.fillStyle=books?"#56331f":fire?"#543024":"#433d36";
      ctx.fillRect(1,1,30,29);
      ctx.fillStyle=books?"#a37743":fire?"#cf7138":"#827462";
      ctx.fillRect(1,1,30,3);
      ctx.fillStyle="#25201d";
      ctx.fillRect(4,6,24,19);
      if (books) {
        for(let i=0;i<5;i++) {
          ctx.fillStyle=["#8f4931","#ba965d","#4d786b"][i%3];
          ctx.fillRect(6+i*4,9+i%3,3,14-i%3);
        }
      } else if(fire || r.name==="Prison") {
        ctx.fillStyle=fire?"#ff8e36":"#70675f";
        for(let i=0;i<4;i++) ctx.fillRect(7+5*i,7,2,17);
      } else {
        ctx.fillStyle="#595146";
        ctx.fillRect(6,8,20,15);
        ctx.fillStyle="#696054";
        ctx.fillRect(8,9,16,10);
      }
    }
    ctx.restore();
  }
}
