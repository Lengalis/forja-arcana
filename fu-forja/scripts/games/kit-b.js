// mais desenho, usado por parte dos jogos
import { clamp, t } from "../util.js";
import { caption, fade, gem, glow, metal, mix, rune } from "./kit.js";

export const TAU = Math.PI * 2;
export const point = (x, y) => ({ x, y });
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// distância de p até o segmento e a posição dele (0 a 1)
export function toSegment(p, a, b) {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const at = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return { at, d: Math.hypot(p.x - a.x - dx * at, p.y - a.y - dy * at) };
}

export function crosses(a, b, c, d) {
  const side = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
}

export function disc(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, r), 0, TAU);
}

export function trace(ctx, points, close = false) {
  ctx.beginPath();
  for (const p of points) ctx.lineTo(p.x, p.y);
  if (close) ctx.closePath();
}

const sprites = new WeakMap();

// cache por tamanho de janela e tema
export function sprite(game, key, w, h, paint) {
  let own = sprites.get(game);
  if (own?.scale !== game.scale || own?.palette !== game.palette)
    sprites.set(game, (own = { scale: game.scale, palette: game.palette, items: new Map() }));
  let canvas = own.items.get(key);
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.width = Math.ceil(w * game.scale);
    canvas.height = Math.ceil(h * game.scale);
    const ctx = canvas.getContext("2d");
    ctx.scale(game.scale, game.scale);
    paint(ctx);
    own.items.set(key, canvas);
  }
  return canvas;
}

export function shine(ctx, game, x, y, r, color, alpha = 1) {
  if (game.palette.mode === "light") return glow(ctx, x, y, r, color, alpha * 0.8);
  const before = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = "lighter";
  glow(ctx, x, y, r, color, alpha);
  ctx.globalCompositeOperation = before;
}

export function jag(ctx, a, b, seed, spread = 7, parts = 6) {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const length = Math.hypot(dx, dy) || 1;
  ctx.moveTo(a.x, a.y);
  for (let i = 1; i < parts; i++) {
    const off = Math.sin(seed * 12.9 + i * 78.2) * spread;
    ctx.lineTo(a.x + (dx * i) / parts - (dy / length) * off, a.y + (dy * i) / parts + (dx / length) * off);
  }
  ctx.lineTo(b.x, b.y);
}

const HINT_SECONDS = 3.2;

// dica do elemento nos primeiros segundos
export function hint(ctx, game, y, x = 380) {
  const { element } = game.core;
  if (element === "physical" || game.clock > HINT_SECONDS) return;
  ctx.save();
  ctx.globalAlpha = clamp((HINT_SECONDS - game.clock) * 2, 0, 1);
  caption(ctx, game, t(`FUF.Game.${game.constructor.id}.element.${element}`), x, y, 17, game.palette.text);
  ctx.restore();
}

export function runeRing(ctx, x, y, r, count, size) {
  for (const radius of [r - size * 1.7, r + size * 1.7]) {
    disc(ctx, x, y, radius);
    ctx.stroke();
  }
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * TAU;
    rune(ctx, i * 5 + 1, x + Math.cos(angle) * r, y + Math.sin(angle) * r, size, angle + Math.PI / 2);
  }
}

export function dial(ctx, x, y, r, left, color, track, width) {
  ctx.lineWidth = width;
  ctx.strokeStyle = track;
  disc(ctx, x, y, r);
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(left, 0, 1));
  ctx.stroke();
}

// metade direita da espada, em fração do comprimento
const BLADE = [
  [0, 0],
  [0.026, 0.075],
  [0.032, 0.3],
  [0.024, 0.54],
  [0.046, 0.615],
  [0.03, 0.69],
  [0.03, 0.72]
];
const GUARD = [
  [0, 0.7],
  [0.06, 0.712],
  [0.125, 0.682],
  [0.15, 0.7],
  [0.126, 0.735],
  [0.07, 0.748],
  [0.034, 0.775],
  [0, 0.782]
];
const mirrored = (half, x, y, size) =>
  [...half, ...half.toReversed().map(([px, py]) => [-px, py])].map(([px, py]) => point(x + px * size, y + py * size));

export function sword(ctx, x, y, size, ink, element) {
  const steel = side => {
    const fill = ctx.createLinearGradient(x - 0.045 * size, y, x + 0.045 * size, y + size * 0.4);
    const cold = mix("#c9d6ea", element.color, 0.3);
    fill.addColorStop(0, side ? mix(cold, "#ffffff", 0.75) : mix(cold, "#10182c", 0.45));
    fill.addColorStop(1, side ? mix(cold, "#10182c", 0.12) : mix(cold, "#ffffff", 0.35));
    return fill;
  };
  for (const side of [-1, 1]) {
    ctx.fillStyle = steel(side > 0);
    trace(ctx, [...BLADE.map(([px, py]) => point(x + px * side * size, y + py * size)), point(x, y + 0.72 * size)], true);
    ctx.fill();
  }
  ctx.strokeStyle = fade(ink.light ? "#26314a" : "#ffffff", 0.75);
  ctx.lineWidth = Math.max(0.8, size * 0.004);
  ctx.lineJoin = "round";
  trace(ctx, mirrored(BLADE, x, y, size), true);
  ctx.stroke();
  ctx.fillStyle = fade("#0b1226", 0.5);
  trace(
    ctx,
    [
      point(x, y + 0.1 * size),
      point(x + 0.008 * size, y + 0.16 * size),
      point(x + 0.007 * size, y + 0.62 * size),
      point(x, y + 0.67 * size),
      point(x - 0.007 * size, y + 0.62 * size),
      point(x - 0.008 * size, y + 0.16 * size)
    ],
    true
  );
  ctx.fill();

  const grip = ctx.createLinearGradient(x - 0.02 * size, 0, x + 0.02 * size, 0);
  for (const [stop, color] of [
    [0, "#17131c"],
    [0.4, "#5b4a58"],
    [1, "#0f0c13"]
  ])
    grip.addColorStop(stop, color);
  ctx.fillStyle = grip;
  ctx.fillRect(x - 0.017 * size, y + 0.77 * size, 0.034 * size, 0.165 * size);
  ctx.strokeStyle = ink.metal;
  ctx.lineWidth = Math.max(0.7, size * 0.004);
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    ctx.moveTo(x - 0.018 * size, y + (0.796 + i * 0.03) * size);
    ctx.lineTo(x + 0.018 * size, y + (0.782 + i * 0.03) * size);
  }
  ctx.stroke();
  ctx.fillStyle = metal(ctx, x - 0.15 * size, y + 0.68 * size, x + 0.15 * size, y + 0.78 * size, ink);
  ctx.strokeStyle = ink.metalDark;
  trace(ctx, mirrored(GUARD, x, y, size), true);
  ctx.fill();
  ctx.stroke();
  gem(ctx, x, y + 0.738 * size, 0.04 * size, element, 1);
  ctx.fillStyle = metal(ctx, x - 0.03 * size, y + 0.93 * size, x + 0.03 * size, y + size, ink);
  trace(
    ctx,
    [point(x, y + 0.92 * size), point(x + 0.028 * size, y + 0.96 * size), point(x, y + size), point(x - 0.028 * size, y + 0.96 * size)],
    true
  );
  ctx.fill();
  ctx.stroke();
}
