// The island of Ember Isle: terrain shape, resource nodes, decorations, sky life.
// Everything is placed from a seed so the world is identical on every load.
import { mulberry32, hash2, dist } from './random.js';

export const WORLD_W = 2600;
export const WORLD_H = 1800;
export const ISLAND_CX = WORLD_W / 2;
export const ISLAND_CY = WORLD_H / 2;
export const SPAWN_X = ISLAND_CX;
export const SPAWN_Y = ISLAND_CY + 60;

// Normalised distance from the island centre: <0.80 grass, <0.94 sand, else sea.
export function islandRadius(x, y) {
  const dx = (x - ISLAND_CX) / 1180;
  const dy = (y - ISLAND_CY) / 800;
  return Math.sqrt(dx * dx + dy * dy);
}

export function groundAt(x, y) {
  const r = islandRadius(x, y);
  if (r < 0.8) return 'grass';
  if (r < 0.94) return 'sand';
  return 'water';
}

export const NODE_DEFS = {
  tree: { name: 'Pine', yield: 'wood', amount: 3, per: 3, gatherTime: 1.1 },
  rock: { name: 'Stone', yield: 'stone', amount: 3, per: 2, gatherTime: 1.4 },
  bush: { name: 'Berry bush', yield: 'berry', amount: 3, per: 3, gatherTime: 0.7 },
};

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const world = {
    seed,
    nodes: [],
    structures: [],
    tufts: [],
    flowers: [],
    pebbles: [],
    shells: [],
    clouds: [],
    stars: [],
    fireflies: [],
  };

  // Scatter resource nodes on the grass, spread out and clear of the spawn.
  const kinds = [
    ...Array(26).fill('tree'),
    ...Array(14).fill('rock'),
    ...Array(12).fill('bush'),
  ];
  let id = 0;
  for (const kind of kinds) {
    let x = 0;
    let y = 0;
    let ok = false;
    for (let tries = 0; tries < 60 && !ok; tries++) {
      const a = rng() * Math.PI * 2;
      const r = 0.12 + rng() * 0.62;
      x = ISLAND_CX + Math.cos(a) * r * 1180;
      y = ISLAND_CY + Math.sin(a) * r * 800;
      ok = dist(x, y, SPAWN_X, SPAWN_Y) > 170;
      if (ok) {
        for (const n of world.nodes) {
          if (dist(x, y, n.x, n.y) < 95) { ok = false; break; }
        }
      }
    }
    if (!ok) continue;
    const def = NODE_DEFS[kind];
    world.nodes.push({ id: id++, kind, x, y, amount: def.amount, max: def.amount, shake: 0, sway: rng() * Math.PI * 2 });
  }

  const scatter = (count, list, radiusMax) => {
    for (let i = 0; i < count; i++) {
      const a = rng() * Math.PI * 2;
      const r = rng() * radiusMax;
      const x = ISLAND_CX + Math.cos(a) * r * 1180;
      const y = ISLAND_CY + Math.sin(a) * r * 800;
      list.push({ x, y, s: 0.6 + rng() * 0.8, v: rng() });
    }
  };
  scatter(240, world.tufts, 0.78);
  scatter(70, world.flowers, 0.75);
  scatter(40, world.pebbles, 0.78);
  scatter(26, world.shells, 0.9);

  for (let i = 0; i < 8; i++) {
    world.clouds.push({ x: rng() * WORLD_W, y: 80 + rng() * 500, s: 0.7 + rng() * 0.9, speed: 6 + rng() * 10 });
  }
  for (let i = 0; i < 110; i++) {
    world.stars.push({ x: rng(), y: rng() * 0.7, r: 0.6 + rng() * 1.6, tw: rng() * Math.PI * 2 });
  }
  for (let i = 0; i < 46; i++) {
    const a = rng() * Math.PI * 2;
    const r = rng() * 0.7;
    world.fireflies.push({
      x: ISLAND_CX + Math.cos(a) * r * 1180,
      y: ISLAND_CY + Math.sin(a) * r * 800,
      ph: rng() * Math.PI * 2,
    });
  }
  return world;
}

// The closest living node within reach, or null.
export function nearestNode(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const n of world.nodes) {
    if (n.amount <= 0) continue;
    const d = dist(x, y, n.x, n.y);
    if (d < bestD) { best = n; bestD = d; }
  }
  return best;
}

// At dawn every depleted node grows back, ready for a new day.
export function regrowAtDawn(world) {
  for (const n of world.nodes) {
    if (n.amount <= 0) n.amount = n.max;
  }
}

// A campfire or shelter already standing here, for the build rules.
export function structureAt(world, x, y, maxDist) {
  for (const s of world.structures) {
    if (dist(x, y, s.x, s.y) < maxDist) return s;
  }
  return null;
}

export { hash2 };
