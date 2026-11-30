// Staged states for screenshots (?shot=day|gather|night|camp&seed=N).
// Each one poses the same live game — real world, real HUD, real entities —
// at a moment that shows a different part of survival, then raises the flag
// the screenshot driver waits for.
import { createWolf } from './wolves.js';
import { SPAWN_X, SPAWN_Y, nearestNode } from './world.js';
import { clamp } from './random.js';

function placeNearSpawn(g, dx, dy) {
  g.player.x = SPAWN_X + dx;
  g.player.y = SPAWN_Y + dy;
}

function buildCamp(g, withShelter) {
  const fire = { kind: 'campfire', x: SPAWN_X + 70, y: SPAWN_Y + 46, fuel: 82, flicker: 1.7 };
  g.world.structures.push(fire);
  g.player.campfiresBuilt += 1;
  if (withShelter) {
    g.world.structures.push({ kind: 'shelter', x: SPAWN_X - 90, y: SPAWN_Y + 40 });
    g.player.sheltersBuilt += 1;
  }
  return fire;
}

function stageDay(g) {
  g.screen = 'play';
  g.timeOfDay = 0.14;
  g.day = 1;
  placeNearSpawn(g, 0, 0);
  g.player.inv = { wood: 0, stone: 0, berry: 0, meat: 0 };
  g.toastText = '';
  g.toastT = 0;
}

function stageGather(g) {
  g.screen = 'play';
  g.timeOfDay = 0.3;
  g.day = 1;
  const tree = g.world.nodes.find((n) => n.kind === 'tree' && n.x > SPAWN_X - 260 && n.x < SPAWN_X + 260 && n.y > SPAWN_Y - 200 && n.y < SPAWN_Y + 220);
  const node = tree || g.world.nodes.find((n) => n.kind === 'tree');
  placeNearSpawn(g, node.x - SPAWN_X - 52, node.y - SPAWN_Y + 8);
  g.player.inv = { wood: 6, stone: 4, berry: 5, meat: 0 };
  g.player.gatheredTotal = 15;
  g.player.gatherNode = node;
  g.player.gatherProgress = 0.62;
  node.shake = 0.1;
  buildCamp(g, false);
  g.toastText = 'Campfire lit — wolves will keep away from its glow';
  g.toastT = 3;
}

function stageNight(g) {
  g.screen = 'play';
  g.timeOfDay = 0.76;
  g.day = 1;
  const fire = buildCamp(g, true);
  placeNearSpawn(g, 24, 84);
  g.player.inv = { wood: 9, stone: 6, berry: 4, meat: 2 };
  g.player.gatheredTotal = 21;
  g.player.hp = 82;
  g.player.hunger = 61;
  const w1 = createWolf(fire.x + 250, fire.y - 60);
  w1.state = 'circle';
  const w2 = createWolf(fire.x - 240, fire.y + 90);
  w2.state = 'circle';
  const w3 = createWolf(fire.x + 120, fire.y + 260);
  w3.state = 'hunt';
  g.wolves.push(w1, w2, w3);
  g.toastText = '';
  g.toastT = 0;
}

function stageCamp(g) {
  g.screen = 'play';
  g.timeOfDay = 0.42;
  g.day = 2;
  buildCamp(g, true);
  placeNearSpawn(g, -6, 96);
  g.player.inv = { wood: 12, stone: 8, berry: 6, meat: 2 };
  g.player.gatheredTotal = 34;
  g.player.hp = 100;
  g.player.hunger = 78;
  g.toastText = '';
  g.toastT = 0;
}

// Apply a ?shot= stage, then let one frame render before signalling readiness.
export function applyShot(g) {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!shot) return false;
  const stages = { day: stageDay, gather: stageGather, night: stageNight, camp: stageCamp };
  const stage = stages[shot];
  if (!stage) return false;
  stage(g);
  // Keep the camera centred on the player for a composed frame.
  g.camera.x = clamp(g.player.x - 640, 0, 2600 - 1280);
  g.camera.y = clamp(g.player.y - 400, 0, 1800 - 800);
  return true;
}

export { nearestNode };
