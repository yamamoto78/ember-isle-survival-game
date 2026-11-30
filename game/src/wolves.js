// Grey wolves: they prowl the dark, circle a lit campfire, and hunt the survivor.
// One wolf is a scare; a pack at night is the run-ender.
import { dist, angleTo } from './random.js';
import { groundAt } from './world.js';
import { burst, floatText } from './particles.js';
import { sfx } from './audio.js';

export function createWolf(x, y) {
  return {
    x, y,
    r: 16,
    hp: 3,
    maxHp: 3,
    speed: 118 + Math.random() * 22,
    state: 'prowl',
    attackCd: 0,
    hitFlash: 0,
    growlCd: 2 + Math.random() * 4,
    wanderAngle: Math.random() * Math.PI * 2,
    wanderT: 0,
  };
}

export function updateWolves(wolves, ctx, dt) {
  const { player, world } = ctx;
  const fires = world.structures.filter((s) => s.kind === 'campfire' && s.fuel > 0);

  for (const w of wolves) {
    w.attackCd = Math.max(0, w.attackCd - dt);
    w.hitFlash = Math.max(0, w.hitFlash - dt);
    w.growlCd -= dt;
    const dPlayer = dist(w.x, w.y, player.x, player.y);

    // A lit campfire is a wall: wolves circle its glow instead of closing in.
    let nearestFire = null;
    let fireD = Infinity;
    for (const f of fires) {
      const d = dist(w.x, w.y, f.x, f.y);
      if (d < fireD) { fireD = d; nearestFire = f; }
    }
    const scared = nearestFire && fireD < 215 && dPlayer > 130;

    let tx = player.x;
    let ty = player.y;
    let speed = w.speed;
    if (scared) {
      // Circle the fire's edge, watching the survivor inside.
      const a = angleTo(nearestFire.x, nearestFire.y, w.x, w.y) + dt * 0.55;
      tx = nearestFire.x + Math.cos(a) * 225;
      ty = nearestFire.y + Math.sin(a) * 225;
      speed = w.speed * 0.7;
      w.state = 'circle';
    } else if (dPlayer < 430) {
      w.state = 'hunt';
      if (w.growlCd <= 0) {
        w.growlCd = 5 + Math.random() * 5;
        sfx(ctx.audio, 'growl');
      }
    } else {
      w.state = 'prowl';
      w.wanderT -= dt;
      if (w.wanderT <= 0) {
        w.wanderT = 2 + Math.random() * 3;
        w.wanderAngle = Math.random() * Math.PI * 2;
      }
      tx = w.x + Math.cos(w.wanderAngle) * 100;
      ty = w.y + Math.sin(w.wanderAngle) * 100;
      speed = w.speed * 0.45;
    }

    const a = angleTo(w.x, w.y, tx, ty);
    const nx = w.x + Math.cos(a) * speed * dt;
    const ny = w.y + Math.sin(a) * speed * dt;
    if (groundAt(nx, w.y) !== 'water') w.x = nx;
    if (groundAt(w.x, ny) !== 'water') w.y = ny;

    // The bite: contact damage with a short cooldown and a shove.
    if (dPlayer < w.r + player.r + 4 && w.attackCd <= 0 && player.hp > 0) {
      w.attackCd = 1.1;
      ctx.damagePlayer(10, angleTo(player.x, player.y, w.x, w.y));
    }
  }
}

// The player's swing: wolves caught in the arc take a hit and are knocked back.
export function swingHitWolves(wolves, ctx, angle, range, arc) {
  const { player } = ctx;
  for (const w of wolves) {
    const d = dist(player.x, player.y, w.x, w.y);
    if (d > range + w.r) continue;
    let da = Math.atan2(w.y - player.y, w.x - player.x) - angle;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    if (Math.abs(da) > arc / 2) continue;
    w.hp -= 1;
    w.hitFlash = 0.25;
    const ka = Math.atan2(w.y - player.y, w.x - player.x);
    w.x += Math.cos(ka) * 46;
    w.y += Math.sin(ka) * 46;
    sfx(ctx.audio, 'wolfHit');
    burst(ctx.particles, w.x, w.y - 10, { count: 8, colors: ['#ffd166', '#ffffff', '#ff6b6b'], speed: 110, life: 0.45, size: 3, gravity: 120 });
    if (w.hp <= 0) {
      sfx(ctx.audio, 'wolfDie');
      burst(ctx.particles, w.x, w.y, { count: 18, colors: ['#9aa0a6', '#6c757d', '#ffd166'], speed: 130, life: 0.8, size: 4, gravity: 180 });
      floatText(ctx.particles, w.x, w.y - 30, '+2 Meat', '#ff9f7a');
      player.inv.meat = (player.inv.meat || 0) + 2;
      ctx.toast('Wolf driven off — its meat will keep you fed');
    }
  }
  return wolves.filter((w) => w.hp > 0);
}
