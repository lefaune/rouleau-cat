/**
 * Botanical plate drawings: a stylised plant in line art, herbarium meets Bauhaus (circles, arcs, straight veins).
 * Procedural and seeded, so there is no image to load. Plain Canvas 2D, black on white, thresholded.
 * The drawing is a type (daisy, bell, umbel…), not a portrait of one species.
 */
import { draw } from '../engine/blocks.js';
import { prng } from '../engine/rng.js';

const TAU = Math.PI * 2;

const line = (ctx, x1, y1, x2, y2) => {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
};
const circle = (ctx, x, y, r, fill = false) => {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  fill ? ctx.fill() : ctx.stroke();
};

/** A pointed leaf from (0,0) along +x, with a midrib and straight veins. */
function leaf(ctx, x, y, len, angle, wid) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.45, -wid, len, 0);
  ctx.quadraticCurveTo(len * 0.45, wid, 0, 0);
  ctx.stroke();
  line(ctx, 0, 0, len * 0.92, 0);
  for (let t = 0.28; t < 0.8; t += 0.16) {
    const reach = wid * 0.5 * (1 - t * 0.6);
    line(ctx, len * t, 0, len * (t + 0.14), -reach);
    line(ctx, len * t, 0, len * (t + 0.14), reach);
  }
  ctx.restore();
}

const petal = (ctx, r0, r1, wid, angle) => {
  ctx.save();
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.ellipse((r0 + r1) / 2, 0, (r1 - r0) / 2, wid, 0, 0, TAU);
  ctx.stroke();
  ctx.restore();
};

/** Drooping bell hanging from (0,0). */
function bell(ctx, size) {
  ctx.beginPath();
  ctx.moveTo(-size * 0.35, 0);
  ctx.bezierCurveTo(-size * 0.45, size * 0.6, -size * 0.75, size * 0.9, -size * 0.8, size * 1.1);
  ctx.quadraticCurveTo(0, size * 1.4, size * 0.8, size * 1.1);
  ctx.bezierCurveTo(size * 0.75, size * 0.9, size * 0.45, size * 0.6, size * 0.35, 0);
  ctx.closePath();
  ctx.stroke();
  line(ctx, -size * 0.2, size * 0.1, -size * 0.35, size * 1.1);
  line(ctx, 0, size * 0.1, 0, size * 1.2);
  line(ctx, size * 0.2, size * 0.1, size * 0.35, size * 1.1);
}

const FLOWERS = {
  daisy(ctx, rand) {
    const n = 12 + Math.floor(rand() * 5);
    for (let i = 0; i < n; i++) petal(ctx, 14, 52, 7, (i / n) * TAU);
    circle(ctx, 0, 0, 13);
    circle(ctx, 0, 0, 7, true);
  },
  umbel(ctx, rand) {
    const n = 9 + Math.floor(rand() * 4);
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + ((i / (n - 1)) * 2 - 1) * 1.15;
      const len = 58 + rand() * 12;
      const x = Math.cos(a) * len;
      const y = Math.sin(a) * len;
      line(ctx, 0, 0, x, y);
      circle(ctx, x, y, 7);
      for (const [dx, dy] of [[-4, -9], [4, -9], [0, -13]]) circle(ctx, x + dx, y + dy, 2.5, true);
    }
  },
  puff(ctx) {
    circle(ctx, 0, 0, 40);
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * TAU;
      line(ctx, Math.cos(a) * 14, Math.sin(a) * 14, Math.cos(a) * 40, Math.sin(a) * 40);
      circle(ctx, Math.cos(a) * 46, Math.sin(a) * 46, 3);
    }
    circle(ctx, 0, 0, 5, true);
  },
  tulip(ctx) {
    ctx.beginPath();
    ctx.moveTo(-30, -6);
    ctx.bezierCurveTo(-42, -52, -14, -80, 0, -84);
    ctx.bezierCurveTo(14, -80, 42, -52, 30, -6);
    ctx.bezierCurveTo(20, 16, -20, 16, -30, -6);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-30, -6);
    ctx.quadraticCurveTo(-8, -50, 0, -84);
    ctx.quadraticCurveTo(8, -50, 30, -6);
    ctx.stroke();
    line(ctx, 0, -58, 0, 10);
  },
  bell(ctx, rand) {
    // Bells hang from short arched pedicels on both sides of the tip.
    for (let i = 0; i < 4; i++) {
      const side = i % 2 ? 1 : -1;
      const y = -10 + i * 22;
      const x = side * (22 + rand() * 6);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.quadraticCurveTo(x * 0.6, y - 16, x, y + 2);
      ctx.stroke();
      ctx.save();
      ctx.translate(x, y + 2);
      bell(ctx, 16 - i * 1.5);
      ctx.restore();
    }
  },
  spike(ctx) {
    for (let i = 0; i < 9; i++) {
      const y = -4 - i * 11;
      const w = 15 - i * 0.9;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(side * (w * 0.7), y, w * 0.7, 4.5, side * -0.35, 0, TAU);
        ctx.stroke();
      }
    }
    circle(ctx, 0, -106, 4, true);
  },
};

/** Branching stem (quadratic curve) from the ground to the flower; returns point and tangent at t. */
function stemOf(W, H, sway) {
  const p0 = [W / 2, H - 22];
  const p1 = [W / 2 + sway * 0.9, H * 0.58];
  const p2 = [W / 2 + sway * 0.25, H * 0.28];
  return (t) => {
    const u = 1 - t;
    const x = u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0];
    const y = u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1];
    const dx = 2 * u * (p1[0] - p0[0]) + 2 * t * (p2[0] - p1[0]);
    const dy = 2 * u * (p1[1] - p0[1]) + 2 * t * (p2[1] - p1[1]);
    return { x, y, a: Math.atan2(dy, dx) };
  };
}

function ground(ctx, W, H) {
  line(ctx, 40, H - 22, W - 40, H - 22);
  for (let x = 52; x < W - 40; x += 10) line(ctx, x, H - 22, x - 6, H - 14);
  // Roots: three short straight strokes, Bauhaus style.
  for (const dx of [-14, 0, 14]) line(ctx, W / 2, H - 22, W / 2 + dx * 1.4, H - 6);
}

/** The plate itself: frame, ground, plant. */
export function plateBlock(kind, seed, height = 470) {
  return draw(height, (ctx, W, H) => {
    const rand = prng(seed);
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#000';
    ctx.fillStyle = '#000';
    ctx.strokeRect(5, 5, W - 10, H - 10);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(11, 11, W - 22, H - 22);
    ctx.lineWidth = 3;
    ground(ctx, W, H);

    if (kind === 'fern') return fern(ctx, W, H, rand);
    if (kind === 'ginkgo') return ginkgo(ctx, W, H, rand);

    const sway = (rand() - 0.5) * 70;
    const at = stemOf(W, H, sway);
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let t = 0; t <= 1.001; t += 0.02) {
      const p = at(t);
      t === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    ctx.lineWidth = 2.5;
    const leaves = 4 + Math.floor(rand() * 2);
    for (let i = 0; i < leaves; i++) {
      const p = at(0.08 + i * 0.13);
      const side = i % 2 ? 1 : -1;
      const len = 100 - i * 11;
      leaf(ctx, p.x, p.y, len, p.a + (side * Math.PI) / 2.6, 17 - i * 1.5);
    }
    const top = at(1);
    ctx.save();
    ctx.translate(top.x, top.y);
    ctx.lineWidth = 2.5;
    FLOWERS[kind](ctx, rand);
    ctx.restore();
  });
}

function fern(ctx, W, H, rand) {
  const sway = (rand() - 0.5) * 90;
  const at = stemOf(W, H, sway);
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let t = 0; t <= 1.001; t += 0.02) {
    const p = at(t);
    t === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
  ctx.lineWidth = 2.5;
  for (let i = 1; i <= 15; i++) {
    const t = i / 16;
    const p = at(t);
    const len = 78 * Math.sin(Math.PI * (0.15 + t * 0.85)) * (1 - t * 0.45) + 8;
    for (const side of [-1, 1]) leaf(ctx, p.x, p.y, len, p.a + side * 1.15, 6);
  }
}

function ginkgo(ctx, W, H, rand) {
  const sway = (rand() - 0.5) * 50;
  const at = stemOf(W, H, sway);
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let t = 0; t <= 1.001; t += 0.02) {
    const p = at(t);
    t === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
  ctx.lineWidth = 2.5;
  const fan = (x, y, r, tilt) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    const spread = 1.15;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, r, -Math.PI / 2 - spread, -Math.PI / 2 + spread);
    ctx.closePath();
    ctx.stroke();
    for (let i = 0; i <= 8; i++) {
      const a = -Math.PI / 2 - spread + (i / 8) * spread * 2;
      line(ctx, Math.cos(a) * 6, Math.sin(a) * 6, Math.cos(a) * r * 0.97, Math.sin(a) * r * 0.97);
    }
    line(ctx, 0, -r, 0, -r * 0.7); // the notch at the top of the fan
    ctx.restore();
  };
  const top = at(1);
  fan(top.x, top.y, 82, 0);
  for (const [t, side] of [[0.45, -1], [0.7, 1]]) {
    const p = at(t);
    fan(p.x, p.y, 62, side * 0.9);
  }
}
