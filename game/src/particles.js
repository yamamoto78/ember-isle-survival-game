// Small bursts that make hits and pickups read instantly: leaves, sparks,
// embers, and the floating "+3 Wood" labels.
export function createParticles() {
  return { list: [], texts: [] };
}

export function burst(particles, x, y, opts) {
  const { count = 8, colors = ['#ffffff'], speed = 90, life = 0.6, size = 4, gravity = 160, up = -40 } = opts || {};
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.8);
    particles.list.push({
      x, y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v + up,
      life: life * (0.6 + Math.random() * 0.7),
      maxLife: life,
      size: size * (0.6 + Math.random() * 0.8),
      color: colors[(Math.random() * colors.length) | 0],
      gravity,
    });
  }
}

export function floatText(particles, x, y, text, color) {
  particles.texts.push({ x, y, text, color: color || '#ffffff', life: 1.1, maxLife: 1.1 });
}

export function updateParticles(particles, dt) {
  for (const p of particles.list) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += p.gravity * dt;
  }
  particles.list = particles.list.filter((p) => p.life > 0);
  for (const t of particles.texts) {
    t.life -= dt;
    t.y -= 34 * dt;
  }
  particles.texts = particles.texts.filter((t) => t.life > 0);
}
