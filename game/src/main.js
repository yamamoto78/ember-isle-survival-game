// Ember Isle — a tiny island survival game. Gather by day, build a campfire,
// and outlast the wolves that hunt after dark. One canvas, no libraries,
// no network: everything the game needs lives in game/.
import { createInput, isDown, wasPressed, endFrameInput } from './input.js';
import { createWorld, regrowAtDawn, SPAWN_X, SPAWN_Y, WORLD_W, WORLD_H } from './world.js';
import { createPlayer, updatePlayer, SWING_RANGE, SWING_ARC } from './player.js';
import { createWolf, updateWolves, swingHitWolves } from './wolves.js';
import { createParticles, updateParticles, burst, floatText } from './particles.js';
import { createAudio, sfx } from './audio.js';
import { createRenderer, drawGame, VIEW_W, VIEW_H } from './render.js';
import { applyShot } from './shots.js';
import { clamp } from './random.js';

const DAY_LENGTH = 150;
const SEED = 20261130;

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const renderer = createRenderer(canvas);
const input = createInput(canvas);
const audio = createAudio();

const game = {
  screen: 'title',
  world: null,
  player: null,
  wolves: [],
  particles: createParticles(),
  camera: { x: 0, y: 0 },
  time: 0,
  timeOfDay: 0.12,
  day: 1,
  toastText: '',
  toastT: 0,
  mouseWorldX: SPAWN_X,
  mouseWorldY: SPAWN_Y,
  nightSpawned: false,
  dawnAnnounced: false,
  shotStaged: false,
  titlePan: 0,
};

function resetGame() {
  game.world = createWorld(SEED);
  game.player = createPlayer(SPAWN_X, SPAWN_Y);
  game.wolves = [];
  game.particles = createParticles();
  game.timeOfDay = 0.12;
  game.day = 1;
  game.time = 0;
  game.toastText = '';
  game.toastT = 0;
  game.nightSpawned = false;
  game.dawnAnnounced = false;
  game.camera.x = clamp(game.player.x - VIEW_W / 2, 0, WORLD_W - VIEW_W);
  game.camera.y = clamp(game.player.y - VIEW_H / 2, 0, WORLD_H - VIEW_H);
}

function toast(text) {
  game.toastText = text;
  game.toastT = 4;
}

function spawnNightWolves() {
  const count = Math.min(1 + game.day, 4);
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 0.55 + Math.random() * 0.2;
    const x = clamp(1300 + Math.cos(a) * r * 1180, 80, WORLD_W - 80);
    const y = clamp(900 + Math.sin(a) * r * 800, 80, WORLD_H - 80);
    game.wolves.push(createWolf(x, y));
  }
  toast(count === 1 ? 'Something howls in the dark…' : `${count} wolves are hunting tonight — stay near the fire!`);
  sfx(audio, 'growl');
}

function makeCtx() {
  return {
    world: game.world,
    player: game.player,
    wolves: game.wolves,
    particles: game.particles,
    audio,
    mouseWorldX: game.mouseWorldX,
    mouseWorldY: game.mouseWorldY,
    toast,
    swingHit: (angle) => {
      game.wolves = swingHitWolves(game.wolves, makeCtx(), angle, SWING_RANGE, SWING_ARC);
    },
    damagePlayer: (amount, fromAngle) => {
      const p = game.player;
      if (p.hp <= 0) return;
      p.hp = clamp(p.hp - amount, 0, p.maxHp);
      p.hurt = 0.7;
      p.x += Math.cos(fromAngle) * -26;
      p.y += Math.sin(fromAngle) * -26;
      sfx(audio, 'hurt');
      burst(game.particles, p.x, p.y - 8, { count: 10, colors: ['#ff4757', '#ff6b81'], speed: 120, life: 0.5, size: 3, gravity: 100 });
      floatText(game.particles, p.x, p.y - 34, `-${amount}`, '#ff6b6b');
      if (p.hp <= 0) {
        game.screen = 'over';
      }
    },
  };
}

function startPlay() {
  resetGame();
  game.screen = 'play';
  game.shotStaged = applyShot(game);
}

function update(dt) {
  game.time += dt;
  game.toastT = Math.max(0, game.toastT - dt);

  // The mouse aims in world coordinates through the camera.
  game.mouseWorldX = game.camera.x + input.mouseX;
  game.mouseWorldY = game.camera.y + input.mouseY;

  if (game.screen === 'title') {
    game.titlePan += dt * 14;
    const cx = 1300 + Math.cos(game.titlePan * 0.0016) * 260;
    const cy = 900 + Math.sin(game.titlePan * 0.0016) * 150;
    game.camera.x = clamp(cx - VIEW_W / 2, 0, WORLD_W - VIEW_W);
    game.camera.y = clamp(cy - VIEW_H / 2, 0, WORLD_H - VIEW_H);
    if (wasPressed(input, 'Enter') || input.clicked) startPlay();
    return;
  }

  if (game.screen === 'over') {
    if (wasPressed(input, 'r')) startPlay();
    return;
  }

  if (game.screen === 'pause') {
    if (wasPressed(input, 'p') || wasPressed(input, 'Escape')) game.screen = 'play';
    if (wasPressed(input, 'r')) startPlay();
    return;
  }

  // Play: the clock runs, day turns to night, wolves come with the dark.
  const prevT = game.timeOfDay;
  game.timeOfDay = (game.timeOfDay + dt / DAY_LENGTH) % 1;
  if (prevT < 0.58 && game.timeOfDay >= 0.58 && !game.nightSpawned) {
    game.nightSpawned = true;
    spawnNightWolves();
  }
  if (prevT > game.timeOfDay) {
    // A new day dawns.
    game.day += 1;
    game.nightSpawned = false;
    game.wolves = [];
    regrowAtDawn(game.world);
    toast(`Day ${game.day} — the island is yours again. Gather and prepare.`);
    sfx(audio, 'dawn');
  }

  // Campfires burn down; an unlit fire is just stones.
  for (const s of game.world.structures) {
    if (s.kind === 'campfire' && s.fuel > 0) {
      s.fuel = Math.max(0, s.fuel - dt * 0.22);
      if (Math.random() < dt * 6) {
        burst(game.particles, s.x + (Math.random() - 0.5) * 10, s.y - 12, {
          count: 1, colors: ['#ffb703', '#ff6d00'], speed: 12, life: 0.9, size: 2.5, gravity: -60, up: -30,
        });
      }
    }
  }

  const ctx = makeCtx();
  updatePlayer(game.player, input, ctx, dt);
  updateWolves(game.wolves, ctx, dt);
  updateParticles(game.particles, dt);

  for (const n of game.world.nodes) {
    n.shake = Math.max(0, n.shake - dt);
  }

  // Camera follows the survivor, clamped to the island.
  const targetX = clamp(game.player.x - VIEW_W / 2, 0, WORLD_W - VIEW_W);
  const targetY = clamp(game.player.y - VIEW_H / 2, 0, WORLD_H - VIEW_H);
  game.camera.x += (targetX - game.camera.x) * Math.min(1, dt * 6);
  game.camera.y += (targetY - game.camera.y) * Math.min(1, dt * 6);

  if (wasPressed(input, 'p') || wasPressed(input, 'Escape')) game.screen = 'pause';
  if (wasPressed(input, 'r')) startPlay();
  if (wasPressed(input, 'm')) audio.muted = !audio.muted;
}

// The title screen shows the island in daylight behind the menu.
resetGame();
game.world = createWorld(SEED);
game.player = createPlayer(SPAWN_X, SPAWN_Y);
game.timeOfDay = 0.12;
game.shotStaged = applyShot(game);
if (game.shotStaged) {
  game.screen = 'play';
} else {
  game.screen = 'title';
}

let last = performance.now();
let shotReadySent = false;
function frame(now) {
  // Clamp the frame step: a headless browser can hand the first callback a
  // timestamp a few milliseconds before the one performance.now() gave at
  // load, and a negative step would run the clock backwards (and fake a dawn).
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  update(dt);
  drawGame(renderer, game);
  endFrameInput(input);
  if (game.shotStaged && !shotReadySent) {
    shotReadySent = true;
    window.__shotReady = true;
  }
  requestAnimationFrame(frame);
}
window.__game = game;
requestAnimationFrame(frame);

// Keep the status line honest for screen readers.
const status = document.getElementById('status');
if (status) {
  setInterval(() => {
    const p = game.player;
    if (!p) return;
    status.textContent = game.screen === 'play'
      ? `Day ${game.day}, health ${Math.round(p.hp)}, hunger ${Math.round(p.hunger)}, wood ${p.inv.wood}, stone ${p.inv.stone}, berries ${p.inv.berry}.`
      : game.screen;
  }, 1000);
}
