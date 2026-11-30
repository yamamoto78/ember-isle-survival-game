// The survivor: movement, gathering, eating, building and swinging a stick.
// The game loop passes a context with the world, the fx helpers and the rules.
import { clamp, dist, angleTo } from './random.js';
import { NODE_DEFS, nearestNode, groundAt, structureAt, WORLD_W, WORLD_H } from './world.js';
import { RECIPES, canAfford, payCost, addItem, missingItems } from './crafting.js';
import { burst, floatText } from './particles.js';
import { isDown, wasPressed } from './input.js';
import { sfx } from './audio.js';

export const GATHER_REACH = 78;
export const SWING_RANGE = 82;
export const SWING_ARC = 1.9;

export function createPlayer(x, y) {
  return {
    x, y,
    r: 15,
    hp: 100,
    maxHp: 100,
    hunger: 100,
    facing: 1,
    moveAngle: -Math.PI / 2,
    moving: false,
    walkCycle: 0,
    swing: 0,
    swingCd: 0,
    swingAngle: 0,
    hurt: 0,
    gatherNode: null,
    gatherProgress: 0,
    inv: { wood: 0, stone: 0, berry: 0, meat: 0 },
    campfiresBuilt: 0,
    sheltersBuilt: 0,
    gatheredTotal: 0,
  };
}

function tryEat(player, ctx, item, hungerGain, hpGain) {
  if ((player.inv[item] || 0) <= 0) {
    ctx.toast(item === 'berry' ? 'No berries — pick some from a bush' : 'No meat — defeat a wolf first');
    sfx(ctx.audio, 'denied');
    return;
  }
  player.inv[item] -= 1;
  player.hunger = clamp(player.hunger + hungerGain, 0, 100);
  player.hp = clamp(player.hp + hpGain, 0, player.maxHp);
  sfx(ctx.audio, 'eat');
  burst(ctx.particles, player.x, player.y - 20, { count: 6, colors: ['#ffd166', '#fff3b0'], speed: 50, life: 0.5, size: 3, gravity: 40 });
  floatText(ctx.particles, player.x, player.y - 34, item === 'berry' ? '+25 food' : '+45 food', '#ffd166');
}

function tryBuild(player, ctx, kind) {
  const recipe = RECIPES[kind];
  if (!canAfford(player.inv, recipe)) {
    ctx.toast(`Need ${missingItems(player.inv, recipe).join(', ')} to build a ${recipe.label}`);
    sfx(ctx.audio, 'denied');
    return;
  }
  const px = player.x + player.facing * 44;
  const py = player.y + 26;
  if (groundAt(px, py) !== 'grass') {
    ctx.toast('Too close to the shore — build on grass');
    sfx(ctx.audio, 'denied');
    return;
  }
  if (structureAt(ctx.world, px, py, 70)) {
    ctx.toast('Something is already built here');
    sfx(ctx.audio, 'denied');
    return;
  }
  payCost(player.inv, recipe);
  const built = kind === 'campfire'
    ? { kind, x: px, y: py, fuel: 100, flicker: Math.random() * 10 }
    : { kind, x: px, y: py };
  ctx.world.structures.push(built);
  if (kind === 'campfire') player.campfiresBuilt += 1;
  else player.sheltersBuilt += 1;
  sfx(ctx.audio, 'build');
  burst(ctx.particles, px, py, { count: 14, colors: ['#ffb703', '#fb8500', '#ffe8a3'], speed: 80, life: 0.7, size: 4, gravity: 30, up: -60 });
  floatText(ctx.particles, px, py - 40, `${recipe.label} built!`, '#ffb703');
  ctx.toast(kind === 'campfire' ? 'Campfire lit — wolves will keep away from its glow' : 'Shelter built — rest nearby to heal');
}

export function updatePlayer(player, input, ctx, dt) {
  const world = ctx.world;
  player.hurt = Math.max(0, player.hurt - dt);
  player.swingCd = Math.max(0, player.swingCd - dt);
  if (player.swing > 0) player.swing = Math.max(0, player.swing - dt * 3.2);

  // Movement: WASD or arrows, blocked by the sea.
  let mx = 0;
  let my = 0;
  if (isDown(input, 'a', 'ArrowLeft')) mx -= 1;
  if (isDown(input, 'd', 'ArrowRight')) mx += 1;
  if (isDown(input, 'w', 'ArrowUp')) my -= 1;
  if (isDown(input, 's', 'ArrowDown')) my += 1;
  player.moving = mx !== 0 || my !== 0;
  if (player.moving) {
    const len = Math.hypot(mx, my);
    const speed = 178;
    const nx = player.x + (mx / len) * speed * dt;
    const ny = player.y + (my / len) * speed * dt;
    if (groundAt(nx, player.y) !== 'water') player.x = nx;
    if (groundAt(player.x, ny) !== 'water') player.y = ny;
    player.x = clamp(player.x, 40, WORLD_W - 40);
    player.y = clamp(player.y, 40, WORLD_H - 40);
    player.moveAngle = Math.atan2(my, mx);
    if (mx !== 0) player.facing = mx > 0 ? 1 : -1;
    player.walkCycle += dt * 11;
    player.gatherNode = null;
    player.gatherProgress = 0;
  }

  // Gathering: hold E near a node, or click it for one solid chop.
  const node = nearestNode(world, player.x, player.y, GATHER_REACH);
  let chopped = false;
  if (node) {
    const def = NODE_DEFS[node.kind];
    if (isDown(input, 'e')) {
      player.gatherNode = node;
      player.gatherProgress += dt / def.gatherTime;
      node.shake = 0.12;
      if (Math.random() < dt * 8) {
        const cols = node.kind === 'tree' ? ['#6ab04c', '#a5d6a7'] : node.kind === 'rock' ? ['#b8b8c0', '#8d8d99'] : ['#e75480', '#ff8fab'];
        burst(ctx.particles, node.x, node.y - 10, { count: 2, colors: cols, speed: 40, life: 0.5, size: 3, gravity: 120 });
      }
    } else if (input.clicked && dist(ctx.mouseWorldX, ctx.mouseWorldY, node.x, node.y) < 70) {
      chopped = true;
      player.gatherNode = node;
      player.gatherProgress += 0.36;
      node.shake = 0.16;
      sfx(ctx.audio, 'chop');
      burst(ctx.particles, node.x, node.y - 8, {
        count: 6,
        colors: node.kind === 'tree' ? ['#6ab04c', '#8fce6e'] : node.kind === 'rock' ? ['#b8b8c0', '#8d8d99'] : ['#e75480', '#ff8fab'],
        speed: 70, life: 0.5, size: 3, gravity: 140,
      });
    }
    if (player.gatherProgress >= 1) {
      player.gatherProgress = 0;
      node.amount -= 1;
      node.shake = 0.25;
      addItem(player.inv, def.yield, def.per);
      player.gatheredTotal += def.per;
      sfx(ctx.audio, 'pickup');
      burst(ctx.particles, node.x, node.y - 16, { count: 10, colors: ['#ffd166', '#fff3b0', '#ffffff'], speed: 70, life: 0.6, size: 3, gravity: 60, up: -50 });
      floatText(ctx.particles, node.x, node.y - 44, `+${def.per} ${def.yield === 'wood' ? 'Wood' : def.yield === 'stone' ? 'Stone' : 'Berries'}`, '#ffd166');
      if (node.amount <= 0) {
        ctx.toast(node.kind === 'tree' ? 'The pine is spent — it will regrow at dawn' : node.kind === 'rock' ? 'The stone is mined out — it returns at dawn' : 'Bush picked clean — berries return at dawn');
      }
    }
  } else {
    player.gatherNode = null;
    player.gatherProgress = 0;
  }

  // Swing the stick: a click swings toward the mouse; Space / J swings toward
  // the nearest wolf in reach, else the way the survivor is walking.
  const clickSwing = input.clicked && !chopped;
  const keySwing = wasPressed(input, ' ') || wasPressed(input, 'j');
  if (clickSwing || keySwing) {
    if (player.swingCd <= 0) {
      let angle = player.moveAngle;
      if (clickSwing && dist(player.x, player.y, ctx.mouseWorldX, ctx.mouseWorldY) > 30) {
        angle = angleTo(player.x, player.y, ctx.mouseWorldX, ctx.mouseWorldY);
      } else if (keySwing) {
        let best = null;
        let bestD = 160;
        for (const w of ctx.wolves || []) {
          const d = dist(player.x, player.y, w.x, w.y);
          if (d < bestD) { bestD = d; best = w; }
        }
        if (best) angle = angleTo(player.x, player.y, best.x, best.y);
      }
      player.swing = 1;
      player.swingCd = 0.38;
      player.swingAngle = angle;
      sfx(ctx.audio, 'swing');
      ctx.swingHit(angle);
    }
  }

  // Eating and building.
  if (wasPressed(input, 'f')) tryEat(player, ctx, 'berry', 25, 0);
  if (wasPressed(input, 'g')) tryEat(player, ctx, 'meat', 45, 6);
  if (wasPressed(input, 'b')) tryBuild(player, ctx, 'campfire');
  if (wasPressed(input, 'n')) tryBuild(player, ctx, 'shelter');

  // Refuel a campfire: press E while standing by one with wood to spare.
  const fire = structureAt(world, player.x, player.y, 64);
  if (fire && fire.kind === 'campfire' && fire.fuel < 100 && wasPressed(input, 'e') && !node) {
    if ((player.inv.wood || 0) > 0) {
      player.inv.wood -= 1;
      fire.fuel = clamp(fire.fuel + 30, 0, 100);
      sfx(ctx.audio, 'build');
      floatText(ctx.particles, fire.x, fire.y - 40, 'Fire refuelled', '#ffb703');
    }
  }

  // Hunger drains; an empty belly eats health instead.
  player.hunger = clamp(player.hunger - dt * 0.34, 0, 100);
  if (player.hunger <= 0) {
    player.hp = clamp(player.hp - dt * 2.2, 0, player.maxHp);
  }

  // Resting by a shelter heals; a lit campfire warms a little too.
  let heal = 0;
  for (const s of world.structures) {
    if (s.kind === 'shelter' && dist(player.x, player.y, s.x, s.y) < 78) heal += 3;
    if (s.kind === 'campfire' && s.fuel > 0 && dist(player.x, player.y, s.x, s.y) < 90) heal += 0.6;
  }
  if (heal > 0) player.hp = clamp(player.hp + heal * dt, 0, player.maxHp);
}
