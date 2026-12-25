/**
 * Engravings of the plants of signature-data.js: outlines filled with parallel hatching, as in old herbals.
 * Procedural Canvas 2D, black on white, thresholded: hatching is lines, never grey, so it prints crisp.
 */
import { draw } from '../engine/blocks.js';

const TAU = Math.PI * 2;

/** Fill the current clip with parallel lines at `angle`, `gap` px apart. */
function hatch(ctx, w, h, angle, gap, width = 1.2) {
  ctx.save();
  ctx.lineWidth = width;
  ctx.translate(w / 2, h / 2);
  ctx.rotate(angle);
  const r = Math.hypot(w, h);
  for (let x = -r; x < r; x += gap) {
    ctx.beginPath();
    ctx.moveTo(x, -r);
    ctx.lineTo(x, r);
    ctx.stroke();
  }
  ctx.restore();
}

/** Outline `path`, then hatch inside it (and optionally cross-hatch, for shadow). */
function engrave(ctx, w, h, path, { angle = 0.7, gap = 5, cross = false } = {}) {
  ctx.save();
  ctx.clip(path);
  hatch(ctx, w, h, angle, gap);
  if (cross) hatch(ctx, w, h, angle + 1.4, gap * 1.4, 1);
  ctx.restore();
  ctx.lineWidth = 2.4;
  ctx.stroke(path);
}

const line = (ctx, x1, y1, x2, y2) => {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
};

const DRAW = {
  hepatica(ctx, w, h) {
    const lobe = new Path2D('M0 0C-34-8-44-52-28-76C-18-60-10-60 0-88C10-60 18-60 28-76C44-52 34-8 0 0Z');
    ctx.save();
    ctx.translate(w / 2, 130);
    ctx.scale(1.15, 1.15);
    engrave(ctx, w, h, lobe, { angle: 0.6, gap: 5, cross: true });
    ctx.lineWidth = 1.4;
    for (const [x, y] of [[0, -88], [-28, -76], [28, -76], [-18, -40], [18, -40]]) line(ctx, 0, 0, x * 0.85, y * 0.85);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-6, 36, -2, 70);
    ctx.stroke();
    ctx.restore();
  },
  pulmonaria(ctx, w, h) {
    const leaf = new Path2D('M0 0C-46-40-44-130 0-176C44-130 46-40 0 0Z');
    ctx.save();
    ctx.translate(w / 2, h - 6);
    ctx.scale(0.95, 0.95);
    engrave(ctx, w, h * 2, leaf, { angle: -0.8, gap: 5 });
    ctx.lineWidth = 1.4;
    line(ctx, 0, 0, 0, -170);
    for (let i = 1; i < 6; i++) {
      line(ctx, 0, -i * 28, -28 + i * 3, -i * 28 - 26);
      line(ctx, 0, -i * 28, 28 - i * 3, -i * 28 - 26);
    }
    // The spots that give the plant its sign: white discs cut out of the hatching.
    ctx.fillStyle = '#fff';
    ctx.lineWidth = 1.6;
    for (const [x, y, r] of [[-14, -40, 6], [14, -62, 7], [-12, -96, 6], [12, -122, 5], [-6, -146, 4], [8, -22, 4], [-20, -70, 4]]) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  },
  walnut(ctx, w, h) {
    ctx.save();
    ctx.translate(w / 2, h / 2 + 8);
    const shell = new Path2D();
    shell.ellipse(0, 0, 78, 62, 0, 0, TAU);
    engrave(ctx, w, h, shell, { angle: 0.5, gap: 4 });
    ctx.fillStyle = '#fff';
    const inner = new Path2D();
    inner.ellipse(0, 0, 64, 48, 0, 0, TAU);
    ctx.fill(inner);
    ctx.lineWidth = 2.4;
    ctx.stroke(inner);
    // Folds of the two halves, like a brain.
    ctx.lineWidth = 2;
    line(ctx, 0, -48, 0, 48);
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * 12, -36);
      ctx.bezierCurveTo(s * 40, -40, s * 52, -14, s * 30, -6);
      ctx.bezierCurveTo(s * 10, 2, s * 14, 22, s * 40, 24);
      ctx.moveTo(s * 20, 38);
      ctx.bezierCurveTo(s * 34, 36, s * 48, 34, s * 54, 18);
      ctx.moveTo(s * 18, -18);
      ctx.bezierCurveTo(s * 28, -26, s * 38, -30, s * 48, -26);
      ctx.stroke();
    }
    // Stalk and two leaves.
    ctx.lineWidth = 2.4;
    line(ctx, 0, -62, 0, -82);
    for (const s of [-1, 1]) {
      const l = new Path2D(`M0 -82C${s * 14} -98 ${s * 46} -98 ${s * 60} -80C${s * 40} -70 ${s * 12} -72 0 -82Z`);
      ctx.stroke(l);
      line(ctx, 0, -82, s * 54, -80);
    }
    ctx.restore();
  },
  eyebright(ctx, w, h) {
    ctx.save();
    ctx.translate(w / 2, h / 2 + 6);
    // Five lobed petals around a dark eye.
    for (let i = 0; i < 5; i++) {
      ctx.save();
      ctx.rotate((i / 5) * TAU - Math.PI / 2);
      const petal = new Path2D('M0 0C14-6 34-24 30-48C14-46 4-30 0 0Z');
      engrave(ctx, 200, 200, petal, { angle: 0.4 + i, gap: 6 });
      ctx.restore();
    }
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 10, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(-4, -3, 3.2, 0, TAU);
    ctx.fill();
    // Eyelashes: the flower really does look like an eye.
    ctx.lineWidth = 1.6;
    for (let i = -3; i <= 3; i++) line(ctx, i * 6, -12, i * 8, -22);
    ctx.restore();
  },
};

/** A block of `height` px with the engraving of `kind` centred in it. */
export const engraving = (kind, height = 210) =>
  draw(height, (ctx, w, h) => {
    ctx.strokeStyle = '#000';
    ctx.fillStyle = '#000';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    (DRAW[kind] ?? DRAW.walnut)(ctx, w, h);
  });
