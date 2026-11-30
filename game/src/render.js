// Everything the player sees: the island, the survivor, the wolves, the firelight
// of night, and the HUD — all drawn on one canvas, in the same painted style.
import { clamp, lerp, hash2, dist } from './random.js';
import { WORLD_W, WORLD_H, ISLAND_CX, ISLAND_CY, groundAt, NODE_DEFS } from './world.js';
import { RECIPES, ITEM_NAMES } from './crafting.js';
import { GATHER_REACH } from './player.js';

export const VIEW_W = 1280;
export const VIEW_H = 800;

// timeOfDay 0 = sunrise, 0.25 = noon, 0.5 = sunset, 0.75 = midnight.
export function daylight(t) {
  const sun = Math.sin(t * Math.PI * 2);
  return clamp(0.22 + 0.78 * Math.pow(Math.max(0, sun), 0.8), 0.22, 1);
}

export function isNight(t) {
  return daylight(t) < 0.55;
}

export function createRenderer(canvas) {
  const light = document.createElement('canvas');
  light.width = VIEW_W;
  light.height = VIEW_H;
  return { canvas, ctx: canvas.getContext('2d'), light, lctx: light.getContext('2d') };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawHeart(ctx, x, y, size, filled, half) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 16, size / 16);
  ctx.beginPath();
  ctx.moveTo(0, 5);
  ctx.bezierCurveTo(-8, -3, -4, -9, 0, -4);
  ctx.bezierCurveTo(4, -9, 8, -3, 0, 5);
  ctx.closePath();
  ctx.fillStyle = filled ? '#ff4757' : '#3a2b2b';
  ctx.fill();
  if (half) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(-8, -9, 8, 14);
    ctx.clip();
    ctx.beginPath();
    ctx.moveTo(0, 5);
    ctx.bezierCurveTo(-8, -3, -4, -9, 0, -4);
    ctx.bezierCurveTo(4, -9, 8, -3, 0, 5);
    ctx.closePath();
    ctx.fillStyle = '#ff4757';
    ctx.fill();
    ctx.restore();
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();
}

function drawItemIcon(ctx, item, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  if (item === 'wood') {
    ctx.fillStyle = '#8b5a2b';
    ctx.fillRect(-s * 0.5, -s * 0.28, s, s * 0.56);
    ctx.fillStyle = '#d9a05b';
    ctx.beginPath();
    ctx.arc(s * 0.5, 0, s * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8b5a2b';
    ctx.beginPath();
    ctx.arc(s * 0.5, 0, s * 0.16, 0, Math.PI * 2);
    ctx.stroke();
  } else if (item === 'stone') {
    ctx.fillStyle = '#9aa0a8';
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.5, s * 0.38, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c9ced6';
    ctx.beginPath();
    ctx.ellipse(-s * 0.12, -s * 0.12, s * 0.22, s * 0.14, -0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (item === 'berry') {
    ctx.fillStyle = '#e75480';
    for (const [dx, dy] of [[-0.22, 0.1], [0.2, 0.14], [0, -0.2]]) {
      ctx.beginPath();
      ctx.arc(dx * s, dy * s, s * 0.24, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ff8fab';
    ctx.beginPath();
    ctx.arc(-s * 0.22, s * 0.02, s * 0.08, 0, Math.PI * 2);
    ctx.fill();
  } else if (item === 'meat') {
    ctx.fillStyle = '#d98873';
    ctx.beginPath();
    ctx.ellipse(0, s * 0.05, s * 0.42, s * 0.3, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f5f0e6';
    ctx.lineWidth = s * 0.12;
    ctx.beginPath();
    ctx.moveTo(-s * 0.4, s * 0.34);
    ctx.lineTo(-s * 0.55, s * 0.5);
    ctx.moveTo(-s * 0.32, s * 0.42);
    ctx.lineTo(-s * 0.48, s * 0.58);
    ctx.stroke();
  }
  ctx.restore();
}

function drawTree(ctx, n, time) {
  const sway = Math.sin(time * 1.3 + n.sway) * 2.5;
  const shake = n.shake > 0 ? Math.sin(time * 60) * n.shake * 14 : 0;
  ctx.save();
  ctx.translate(n.x + sway + shake, n.y);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(0, 6, 22, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  if (n.amount <= 0) {
    ctx.fillStyle = '#8b5a2b';
    ctx.fillRect(-7, -8, 14, 12);
    ctx.fillStyle = '#d9a05b';
    ctx.beginPath();
    ctx.ellipse(0, -8, 8, 3, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#7a4a21';
    ctx.fillRect(-6, -14, 12, 22);
    ctx.fillStyle = '#2f7d32';
    ctx.beginPath();
    ctx.arc(-12, -22, 16, 0, Math.PI * 2);
    ctx.arc(12, -22, 16, 0, Math.PI * 2);
    ctx.arc(0, -36, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#43a047';
    ctx.beginPath();
    ctx.arc(-8, -28, 12, 0, Math.PI * 2);
    ctx.arc(9, -30, 11, 0, Math.PI * 2);
    ctx.arc(0, -40, 12, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawRock(ctx, n) {
  ctx.save();
  ctx.translate(n.x, n.y);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(0, 5, 20, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  if (n.amount <= 0) {
    ctx.fillStyle = '#8d8d99';
    ctx.beginPath();
    ctx.ellipse(-6, 0, 9, 5, 0.3, 0, Math.PI * 2);
    ctx.ellipse(7, 1, 7, 4, -0.4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#8d8d99';
    ctx.beginPath();
    ctx.moveTo(-18, 6);
    ctx.lineTo(-12, -14);
    ctx.lineTo(2, -20);
    ctx.lineTo(16, -8);
    ctx.lineTo(18, 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c9ced6';
    ctx.beginPath();
    ctx.moveTo(-12, -14);
    ctx.lineTo(2, -20);
    ctx.lineTo(8, -10);
    ctx.lineTo(-4, -6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawBush(ctx, n, time) {
  ctx.save();
  ctx.translate(n.x, n.y);
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  ctx.beginPath();
  ctx.ellipse(0, 5, 20, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2e7d32';
  ctx.beginPath();
  ctx.arc(-10, -4, 12, 0, Math.PI * 2);
  ctx.arc(10, -4, 12, 0, Math.PI * 2);
  ctx.arc(0, -12, 13, 0, Math.PI * 2);
  ctx.fill();
  if (n.amount > 0) {
    ctx.fillStyle = '#e75480';
    const spots = [[-12, -8], [4, -14], [12, -4], [-2, -2], [0, -20]];
    for (let i = 0; i < Math.min(n.amount, 3) * 2 - 1 && i < spots.length; i++) {
      ctx.beginPath();
      ctx.arc(spots[i][0], spots[i][1], 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ff8fab';
    ctx.beginPath();
    ctx.arc(-12, -9, 1.2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = '#6d4c41';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-8, -6); ctx.lineTo(-14, -18);
    ctx.moveTo(0, -8); ctx.lineTo(2, -20);
    ctx.moveTo(9, -6); ctx.lineTo(15, -16);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCampfire(ctx, s, time) {
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(0, 8, 26, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8d8d99';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 20, Math.sin(a) * 12 + 2, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#7a4a21';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-13, 4); ctx.lineTo(13, -4);
  ctx.moveTo(13, 4); ctx.lineTo(-13, -4);
  ctx.stroke();
  if (s.fuel > 0) {
    const fl = 1 + Math.sin(time * 9 + s.flicker) * 0.18 + Math.sin(time * 23 + s.flicker) * 0.1;
    ctx.fillStyle = '#ff6d00';
    ctx.beginPath();
    ctx.moveTo(0, -30 * fl);
    ctx.quadraticCurveTo(11, -12, 7, 0);
    ctx.quadraticCurveTo(0, 5, -7, 0);
    ctx.quadraticCurveTo(-11, -12, 0, -30 * fl);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(0, -20 * fl);
    ctx.quadraticCurveTo(7, -8, 4, 0);
    ctx.quadraticCurveTo(0, 3, -4, 0);
    ctx.quadraticCurveTo(-7, -8, 0, -20 * fl);
    ctx.fill();
  }
  ctx.restore();
}

function drawShelter(ctx, s, time, night) {
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath();
  ctx.ellipse(0, 10, 42, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  // A-frame of planks with a thatch roof.
  ctx.fillStyle = '#8b5a2b';
  ctx.beginPath();
  ctx.moveTo(-40, 10);
  ctx.lineTo(0, -34);
  ctx.lineTo(40, 10);
  ctx.lineTo(28, 10);
  ctx.lineTo(0, -20);
  ctx.lineTo(-28, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#d9a05b';
  ctx.beginPath();
  ctx.moveTo(-34, 10);
  ctx.lineTo(0, -28);
  ctx.lineTo(34, 10);
  ctx.lineTo(24, 10);
  ctx.lineTo(0, -17);
  ctx.lineTo(-24, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#6ab04c';
  ctx.beginPath();
  ctx.moveTo(-36, -2);
  ctx.lineTo(0, -36);
  ctx.lineTo(36, -2);
  ctx.lineTo(30, 2);
  ctx.lineTo(0, -28);
  ctx.lineTo(-30, 2);
  ctx.closePath();
  ctx.fill();
  if (night) {
    ctx.fillStyle = 'rgba(255, 190, 90, 0.85)';
    ctx.beginPath();
    ctx.moveTo(-16, 10);
    ctx.lineTo(0, -12);
    ctx.lineTo(16, 10);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawPlayer(ctx, p, time) {
  ctx.save();
  ctx.translate(p.x, p.y);
  const bob = p.moving ? Math.sin(p.walkCycle) * 2 : Math.sin(time * 2) * 0.8;
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 10, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Swinging stick.
  if (p.swing > 0) {
    ctx.save();
    ctx.rotate(p.swingAngle);
    ctx.strokeStyle = '#7a4a21';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(34, 0);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 44, -0.9, 0.9);
    ctx.stroke();
    ctx.restore();
  }
  ctx.translate(0, bob * 0.4);
  // Body: teal tunic, head, hair, face in the walk direction.
  ctx.fillStyle = '#0e7c7b';
  ctx.beginPath();
  ctx.arc(0, 2, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0a5e5d';
  ctx.beginPath();
  ctx.arc(0, 6, 13, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath();
  ctx.arc(0, -10, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4a2f1d';
  ctx.beginPath();
  ctx.arc(0, -12, 10, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#222';
  const ex = p.facing * 3.5;
  ctx.beginPath();
  ctx.arc(-3.5 + ex, -10, 1.6, 0, Math.PI * 2);
  ctx.arc(3.5 + ex, -10, 1.6, 0, Math.PI * 2);
  ctx.fill();
  if (p.hurt > 0) {
    ctx.fillStyle = `rgba(255, 60, 60, ${clamp(p.hurt * 1.6, 0, 0.55)})`;
    ctx.beginPath();
    ctx.arc(0, -2, 16, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawWolf(ctx, w, time) {
  ctx.save();
  ctx.translate(w.x, w.y);
  const run = Math.sin(time * 12 + w.x * 0.05) * 2;
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 9, 17, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  const body = w.hitFlash > 0 ? '#e8e8e8' : '#7d8590';
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(0, 0, 18, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  // Tail.
  ctx.strokeStyle = body;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-16, -2);
  ctx.quadraticCurveTo(-26, -6 + run, -24, 2);
  ctx.stroke();
  // Head, ears, snout.
  const face = w.state === 'hunt' ? 1 : -1;
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(15 * face, -6, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(10 * face, -13);
  ctx.lineTo(13 * face, -20);
  ctx.lineTo(17 * face, -12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5c636d';
  ctx.beginPath();
  ctx.ellipse(22 * face, -4, 5, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Eyes: they glow red when the wolf is hunting.
  ctx.fillStyle = w.state === 'hunt' ? '#ff3b30' : '#ffd166';
  ctx.beginPath();
  ctx.arc(16 * face, -8, 1.8, 0, Math.PI * 2);
  ctx.arc(12 * face, -9, 1.5, 0, Math.PI * 2);
  ctx.fill();
  // Health pips when hurt.
  if (w.hp < w.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(-14, -26, 28, 5);
    ctx.fillStyle = '#ff4757';
    ctx.fillRect(-13, -25, 26 * (w.hp / w.maxHp), 3);
  }
  ctx.restore();
}

function drawWorld(r, g, cam, time) {
  const { ctx } = r;
  const { world } = g;
  const bright = daylight(g.timeOfDay);
  const night = bright < 0.55;
  const x0 = cam.x;
  const y0 = cam.y;
  const x1 = cam.x + VIEW_W;
  const y1 = cam.y + VIEW_H;

  // Sea with slow waves.
  const sea = ctx.createLinearGradient(0, y0, 0, y1);
  sea.addColorStop(0, '#2a7fbf');
  sea.addColorStop(1, '#1d5f96');
  ctx.fillStyle = sea;
  ctx.fillRect(x0, y0, VIEW_W, VIEW_H);
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    const wy = y0 + ((i * 137 + time * 12) % (VIEW_H + 80)) - 40;
    const wx = x0 + ((i * 311) % (VIEW_W + 120)) - 60;
    ctx.beginPath();
    ctx.arc(wx, wy, 26 + (i % 3) * 8, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }

  // Sand ring, then grass.
  ctx.fillStyle = '#f0dca8';
  ctx.beginPath();
  ctx.ellipse(ISLAND_CX, ISLAND_CY, 1180 * 0.94, 800 * 0.94, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#79b264';
  ctx.beginPath();
  ctx.ellipse(ISLAND_CX, ISLAND_CY, 1180 * 0.8, 800 * 0.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Grass tile shading so the ground reads as meadow, not flat paint.
  const TILE = 72;
  const tx0 = Math.max(0, Math.floor(x0 / TILE));
  const tx1 = Math.min(Math.ceil(x1 / TILE), Math.ceil(WORLD_W / TILE));
  const ty0 = Math.max(0, Math.floor(y0 / TILE));
  const ty1 = Math.min(Math.ceil(y1 / TILE), Math.ceil(WORLD_H / TILE));
  for (let ty = ty0; ty < ty1; ty++) {
    for (let tx = tx0; tx < tx1; tx++) {
      const cx = tx * TILE + TILE / 2;
      const cy = ty * TILE + TILE / 2;
      if (groundAt(cx, cy) !== 'grass') continue;
      const h = hash2(tx, ty);
      if (h > 0.72) {
        ctx.fillStyle = 'rgba(255,255,220,0.10)';
        ctx.fillRect(tx * TILE, ty * TILE, TILE, TILE);
      } else if (h < 0.22) {
        ctx.fillStyle = 'rgba(20,80,20,0.10)';
        ctx.fillRect(tx * TILE, ty * TILE, TILE, TILE);
      }
    }
  }

  // Shells on the sand, pebbles and flowers on the grass.
  for (const s of world.shells) {
    if (s.x < x0 - 20 || s.x > x1 + 20 || s.y < y0 - 20 || s.y > y1 + 20) continue;
    ctx.fillStyle = '#fff3e0';
    ctx.beginPath();
    ctx.arc(s.x, s.y, 4 * s.s, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e8b4b8';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  for (const p of world.pebbles) {
    if (p.x < x0 - 20 || p.x > x1 + 20 || p.y < y0 - 20 || p.y > y1 + 20) continue;
    ctx.fillStyle = '#a9a9b2';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 5 * p.s, 3.5 * p.s, p.v, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const t of world.tufts) {
    if (t.x < x0 - 20 || t.x > x1 + 20 || t.y < y0 - 20 || t.y > y1 + 20) continue;
    ctx.strokeStyle = 'rgba(46,125,50,0.7)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(t.x - 4, t.y);
    ctx.lineTo(t.x - 6, t.y - 9 * t.s);
    ctx.moveTo(t.x, t.y);
    ctx.lineTo(t.x, t.y - 11 * t.s);
    ctx.moveTo(t.x + 4, t.y);
    ctx.lineTo(t.x + 6, t.y - 9 * t.s);
    ctx.stroke();
  }
  const flowerCols = ['#ff8fab', '#ffd166', '#c77dff', '#ffffff'];
  for (const f of world.flowers) {
    if (f.x < x0 - 20 || f.x > x1 + 20 || f.y < y0 - 20 || f.y > y1 + 20) continue;
    ctx.fillStyle = flowerCols[Math.floor(f.v * flowerCols.length) % flowerCols.length];
    ctx.beginPath();
    ctx.arc(f.x, f.y, 3.4 * f.s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(f.x, f.y, 1.4 * f.s, 0, Math.PI * 2);
    ctx.fill();
  }

  // Structures, then nodes, sorted loosely by y so nearer things overlap.
  const drawables = [];
  for (const s of world.structures) drawables.push({ y: s.y, kind: s.kind, obj: s });
  for (const n of world.nodes) drawables.push({ y: n.y, kind: n.kind, obj: n });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) {
    if (d.obj.x < x0 - 80 || d.obj.x > x1 + 80 || d.obj.y < y0 - 90 || d.obj.y > y1 + 80) continue;
    if (d.kind === 'campfire') drawCampfire(ctx, d.obj, time);
    else if (d.kind === 'shelter') drawShelter(ctx, d.obj, time, night);
    else if (d.kind === 'tree') drawTree(ctx, d.obj, time);
    else if (d.kind === 'rock') drawRock(ctx, d.obj);
    else if (d.kind === 'bush') drawBush(ctx, d.obj, time);
  }

  for (const w of g.wolves) {
    if (w.x < x0 - 60 || w.x > x1 + 60 || w.y < y0 - 60 || w.y > y1 + 60) continue;
    drawWolf(ctx, w, time);
  }
  drawPlayer(ctx, g.player, time);

  // Particles and floating labels.
  for (const p of g.particles.list) {
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px "Trebuchet MS", Verdana, sans-serif';
  for (const t of g.particles.texts) {
    ctx.globalAlpha = clamp(t.life / t.maxLife, 0, 1);
    ctx.fillStyle = t.color;
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 3;
    ctx.strokeText(t.text, t.x, t.y);
    ctx.fillText(t.text, t.x, t.y);
  }
  ctx.globalAlpha = 1;

  // Drifting clouds.
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  for (const c of world.clouds) {
    const cx = ((c.x + time * c.speed) % (WORLD_W + 400)) - 200;
    const cy = c.y;
    if (cx < x0 - 160 || cx > x1 + 160 || cy < y0 - 80 || cy > y1 + 80) continue;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 90 * c.s, 24 * c.s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 50 * c.s, cy + 8, 60 * c.s, 18 * c.s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 55 * c.s, cy + 10, 55 * c.s, 16 * c.s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fireflies after dark.
  if (night) {
    for (const f of world.fireflies) {
      if (f.x < x0 - 10 || f.x > x1 + 10 || f.y < y0 - 10 || f.y > y1 + 10) continue;
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(time * 1.6 + f.ph));
      ctx.fillStyle = `rgba(190, 255, 120, ${0.75 * tw})`;
      ctx.beginPath();
      ctx.arc(f.x + Math.sin(time * 0.7 + f.ph) * 12, f.y + Math.cos(time * 0.9 + f.ph) * 8, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawLighting(r, g) {
  const { ctx, light, lctx } = r;
  const bright = daylight(g.timeOfDay);
  const dark = (1 - bright) * 0.78;
  if (dark < 0.03) return;
  lctx.clearRect(0, 0, VIEW_W, VIEW_H);
  lctx.globalCompositeOperation = 'source-over';
  lctx.fillStyle = `rgba(8, 12, 42, ${dark})`;
  lctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Warm dusk tint.
  const dusk = Math.exp(-Math.pow((g.timeOfDay - 0.5) / 0.045, 2)) + Math.exp(-Math.pow((g.timeOfDay - 1) / 0.045, 2)) + Math.exp(-Math.pow(g.timeOfDay / 0.045, 2));
  if (dusk > 0.05) {
    lctx.fillStyle = `rgba(255, 120, 40, ${clamp(dusk * 0.10, 0, 0.14)})`;
    lctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  // Punch light holes: campfires glow wide, the survivor carries a small one.
  lctx.globalCompositeOperation = 'destination-out';
  const cam = g.camera;
  const hole = (wx, wy, radius, strength) => {
    const sx = wx - cam.x;
    const sy = wy - cam.y;
    const grad = lctx.createRadialGradient(sx, sy, 10, sx, sy, radius);
    grad.addColorStop(0, `rgba(0,0,0,${strength})`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = grad;
    lctx.beginPath();
    lctx.arc(sx, sy, radius, 0, Math.PI * 2);
    lctx.fill();
  };
  for (const s of g.world.structures) {
    if (s.kind === 'campfire' && s.fuel > 0) {
      const flick = 1 + Math.sin(g.time * 7 + s.flicker) * 0.08;
      hole(s.x, s.y, 250 * flick, 0.95);
      hole(s.x, s.y, 120 * flick, 0.9);
    }
    if (s.kind === 'shelter') hole(s.x, s.y, 90, 0.5);
  }
  hole(g.player.x, g.player.y, 110, 0.55);
  ctx.drawImage(light, 0, 0);
}

function drawStars(r, g) {
  const { ctx } = r;
  const bright = daylight(g.timeOfDay);
  if (bright > 0.5) return;
  const alpha = clamp((0.5 - bright) * 2.4, 0, 0.9);
  for (const s of g.world.stars) {
    const tw = 0.5 + 0.5 * Math.sin(g.time * 2.2 + s.tw);
    ctx.fillStyle = `rgba(255,255,255,${alpha * tw})`;
    ctx.beginPath();
    ctx.arc(s.x * VIEW_W, s.y * VIEW_H, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function objectiveText(g) {
  const p = g.player;
  if (g.timeOfDay > 0.58 && g.timeOfDay < 0.95) {
    return p.campfiresBuilt > 0 ? 'Night is here — stay near your campfire, wolves fear its light' : 'Night is here — wolves hunt in the dark! Build a campfire (B)';
  }
  if (p.campfiresBuilt === 0) return 'Gather wood & stone, then build a campfire (B) before dark';
  if (p.sheltersBuilt === 0) return 'Campfire lit! Now gather more and build a shelter (N) to heal';
  return `Day ${g.day} — you are surviving. Gather, eat, and outlast the night`;
}

export function drawHUD(r, g) {
  const { ctx } = r;
  const p = g.player;
  const bright = daylight(g.timeOfDay);

  // Top-left: hearts and hunger.
  ctx.save();
  ctx.fillStyle = 'rgba(20, 26, 20, 0.42)';
  roundRect(ctx, 14, 12, 250, 64, 12);
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const v = clamp(p.hp - i * 20, 0, 20);
    drawHeart(ctx, 38 + i * 32, 34, 22, v >= 20, v > 0 && v < 20);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  roundRect(ctx, 28, 52, 160, 12, 6);
  ctx.fill();
  const hungry = p.hunger < 25;
  ctx.fillStyle = hungry && Math.sin(g.time * 8) > 0 ? '#ff6b6b' : '#ff9f1c';
  roundRect(ctx, 28, 52, 160 * clamp(p.hunger / 100, 0, 1), 12, 6);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 12px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${Math.round(p.hunger)}`, 196, 62);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = 'bold 10px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('HUNGER', 222, 62);

  // Top-center: the day clock.
  ctx.save();
  ctx.translate(VIEW_W / 2, 44);
  ctx.fillStyle = 'rgba(20, 26, 20, 0.42)';
  ctx.beginPath();
  ctx.arc(0, 0, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, 30, 0, Math.PI * 2);
  ctx.stroke();
  const dialA = g.timeOfDay * Math.PI * 2 - Math.PI / 2;
  const dx = Math.cos(dialA) * 19;
  const dy = Math.sin(dialA) * 19;
  if (bright > 0.5) {
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(dx, dy, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(dx + Math.cos(a) * 10, dy + Math.sin(a) * 10);
      ctx.lineTo(dx + Math.cos(a) * 13, dy + Math.sin(a) * 13);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = '#f5f3ce';
    ctx.beginPath();
    ctx.arc(dx, dy, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(20,26,20,0.6)';
    ctx.beginPath();
    ctx.arc(dx + 3, dy - 2, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Day ${g.day}`, 0, 52);
  ctx.restore();

  // Top-right: inventory chips.
  const items = ['wood', 'stone', 'berry', 'meat'];
  let ix = VIEW_W - 16;
  ctx.textAlign = 'left';
  for (let i = items.length - 1; i >= 0; i--) {
    const item = items[i];
    const count = p.inv[item] || 0;
    const label = `${count}`;
    ctx.font = 'bold 16px "Trebuchet MS", Verdana, sans-serif';
    const w = 34 + ctx.measureText(label).width + 18;
    ix -= w + 8;
    ctx.fillStyle = 'rgba(20, 26, 20, 0.42)';
    roundRect(ctx, ix, 14, w, 34, 10);
    ctx.fill();
    drawItemIcon(ctx, item, ix + 17, 31, 20);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, ix + 32, 37);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '12px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('INVENTORY', VIEW_W - 18, 62);

  // Objective banner under the clock.
  ctx.textAlign = 'center';
  ctx.font = 'bold 14px "Trebuchet MS", Verdana, sans-serif';
  const obj = objectiveText(g);
  const ow = ctx.measureText(obj).width + 28;
  ctx.fillStyle = 'rgba(20, 26, 20, 0.45)';
  roundRect(ctx, VIEW_W / 2 - ow / 2, 100, ow, 26, 13);
  ctx.fill();
  ctx.fillStyle = '#ffe8a3';
  ctx.fillText(obj, VIEW_W / 2, 118);

  // Toast message.
  if (g.toastText && g.toastT > 0) {
    ctx.globalAlpha = clamp(g.toastT, 0, 1);
    ctx.font = 'bold 15px "Trebuchet MS", Verdana, sans-serif';
    const tw = ctx.measureText(g.toastText).width + 30;
    ctx.fillStyle = 'rgba(20, 26, 20, 0.6)';
    roundRect(ctx, VIEW_W / 2 - tw / 2, 134, tw, 28, 14);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(g.toastText, VIEW_W / 2, 153);
    ctx.globalAlpha = 1;
  }

  // Hotbar: eat and build, with costs.
  const slots = [
    { key: 'F', item: 'berry', label: 'Eat Berry', sub: '+25 food' },
    { key: 'G', item: 'meat', label: 'Eat Meat', sub: '+45 food' },
    { key: 'B', item: null, label: 'Campfire', sub: '5 wood · 3 stone', recipe: 'campfire' },
    { key: 'N', item: null, label: 'Shelter', sub: '8 wood · 4 stone', recipe: 'shelter' },
  ];
  const slotW = 118;
  const slotH = 52;
  const totalW = slots.length * slotW + (slots.length - 1) * 10;
  let sx = VIEW_W / 2 - totalW / 2;
  const sy = VIEW_H - slotH - 14;
  slots.forEach((slot, i) => {
    const afford = slot.recipe ? (() => {
      for (const [it, n] of Object.entries(RECIPES[slot.recipe].cost)) {
        if ((p.inv[it] || 0) < n) return false;
      }
      return true;
    })() : (p.inv[slot.item] || 0) > 0;
    ctx.fillStyle = afford ? 'rgba(20, 40, 24, 0.72)' : 'rgba(20, 26, 20, 0.5)';
    roundRect(ctx, sx, sy, slotW, slotH, 10);
    ctx.fill();
    ctx.strokeStyle = afford ? '#7ed957' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 11px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(slot.key, sx + 8, sy + 16);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(slot.label, sx + 26, sy + 17);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = '11px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(slot.sub, sx + 8, sy + 38);
    if (slot.item) {
      drawItemIcon(ctx, slot.item, sx + slotW - 20, sy + 34, 18);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 13px "Trebuchet MS", Verdana, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`${p.inv[slot.item] || 0}`, sx + slotW - 32, sy + 39);
      ctx.textAlign = 'left';
    }
    sx += slotW + 10;
  });

  // Controls hint, bottom-left.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '12px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('WASD move · E gather · Click swing / chop · P pause', 16, VIEW_H - 18);

  // Wolf warning when one is hunting.
  const hunting = g.wolves.some((w) => w.state === 'hunt');
  if (hunting) {
    ctx.fillStyle = '#ff6b6b';
    ctx.font = 'bold 15px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    const warn = '⚠ Wolves are hunting you!';
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 4;
    ctx.strokeText(warn, VIEW_W / 2, 192);
    ctx.fillText(warn, VIEW_W / 2, 192);
  }

  // Hurt vignette.
  if (p.hurt > 0) {
    const grad = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.35, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.75);
    grad.addColorStop(0, 'rgba(255,0,0,0)');
    grad.addColorStop(1, `rgba(255,0,0,${clamp(p.hurt * 0.9, 0, 0.45)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  ctx.restore();
}

function drawGatherPrompt(r, g) {
  const { ctx } = r;
  const p = g.player;
  const node = p.gatherNode;
  if (!node || g.screen !== 'play') return;
  const cam = g.camera;
  const sx = node.x - cam.x;
  const sy = node.y - cam.y - 58;
  const def = NODE_DEFS[node.kind];
  const label = node.kind === 'tree' ? 'Hold E — Chop Pine' : node.kind === 'rock' ? 'Hold E — Mine Stone' : 'Hold E — Pick Berries';
  ctx.save();
  ctx.font = 'bold 13px "Trebuchet MS", Verdana, sans-serif';
  const w = ctx.measureText(label).width + 24;
  ctx.fillStyle = 'rgba(20, 26, 20, 0.65)';
  roundRect(ctx, sx - w / 2, sy - 14, w, 22, 11);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(label, sx, sy + 2);
  if (p.gatherProgress > 0) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    roundRect(ctx, sx - 26, sy + 12, 52, 6, 3);
    ctx.fill();
    ctx.fillStyle = '#7ed957';
    roundRect(ctx, sx - 26, sy + 12, 52 * clamp(p.gatherProgress, 0, 1), 6, 3);
    ctx.fill();
  }
  ctx.restore();
}

function screenShade(ctx, alpha) {
  ctx.fillStyle = `rgba(8, 14, 10, ${alpha})`;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function bigText(ctx, text, y, size, color) {
  ctx.font = `bold ${size}px "Trebuchet MS", Verdana, sans-serif`;
  ctx.textAlign = 'center';
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = 6;
  ctx.strokeText(text, VIEW_W / 2, y);
  ctx.fillStyle = color;
  ctx.fillText(text, VIEW_W / 2, y);
}

export function drawTitle(r, g) {
  const { ctx } = r;
  screenShade(ctx, 0.45);
  bigText(ctx, 'EMBER ISLE', 240, 84, '#ffd166');
  ctx.font = 'bold 20px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('A tiny island. One survivor. Survive the night.', VIEW_W / 2, 282);
  const lines = [
    'WASD / Arrows — move        E — gather wood, stone & berries',
    'Click or Space — swing your stick        F — eat berries        G — eat meat',
    'B — build a campfire (5 wood, 3 stone)        N — build a shelter (8 wood, 4 stone)',
    'Wolves hunt after dark — a campfire keeps them at bay. A shelter heals you.',
  ];
  ctx.font = '16px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 340 + i * 30));
  const pulse = 0.65 + 0.35 * Math.sin(g.time * 3);
  ctx.globalAlpha = pulse;
  bigText(ctx, 'Press ENTER or click to play', 540, 30, '#7ed957');
  ctx.globalAlpha = 1;
  ctx.font = '14px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillText('How many days can you last?', VIEW_W / 2, 600);
}

export function drawPause(r, g) {
  const { ctx } = r;
  screenShade(ctx, 0.55);
  bigText(ctx, 'Paused', 330, 56, '#ffffff');
  ctx.font = '18px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillText('P — resume      R — restart from Day 1', VIEW_W / 2, 390);
}

export function drawGameOver(r, g) {
  const { ctx } = r;
  screenShade(ctx, 0.6);
  bigText(ctx, 'The island claims another…', 280, 52, '#ff8fab');
  ctx.font = '20px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`You survived ${g.day - 1} night${g.day - 1 === 1 ? '' : 's'} and gathered ${g.player.gatheredTotal} resources.`, VIEW_W / 2, 340);
  ctx.fillText(`Campfires built: ${g.player.campfiresBuilt} · Shelters built: ${g.player.sheltersBuilt}`, VIEW_W / 2, 378);
  const pulse = 0.65 + 0.35 * Math.sin(g.time * 3);
  ctx.globalAlpha = pulse;
  bigText(ctx, 'Press R to try again', 470, 28, '#7ed957');
  ctx.globalAlpha = 1;
}

export function drawGame(r, g) {
  const { ctx } = r;
  const cam = g.camera;
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  drawWorld(r, g, cam, g.time);
  ctx.restore();
  drawLighting(r, g);
  drawStars(r, g);
  if (g.screen === 'play' || g.screen === 'pause') {
    drawGatherPrompt(r, g);
    drawHUD(r, g);
  }
  if (g.screen === 'title') drawTitle(r, g);
  if (g.screen === 'pause') drawPause(r, g);
  if (g.screen === 'over') drawGameOver(r, g);
}

export { ITEM_NAMES };
