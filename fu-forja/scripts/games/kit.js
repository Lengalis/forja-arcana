// Desenho comum dos minigames. roundRect, ringArc, polygon etc. só montam o path.
import { rgb, hex, mix as blend, luminance as brightness, contrast as ratio } from "../color.js";
import { clamp, seeded } from "../util.js";
import { STAGE } from "./base.js";

const TAU = Math.PI * 2;

// 0 = a, 1 = b
export const mix = (a, b, amount) => hex(blend(rgb(a), rgb(b), clamp(amount, 0, 1)));

export const fade = (color, alpha) =>
  `#${color.slice(1, 7)}${Math.round(clamp(alpha, 0, 1) * 255)
    .toString(16)
    .padStart(2, "0")}`;

export const luminance = color => brightness(rgb(color));
const contrast = (a, b) => ratio(luminance(a), luminance(b));

// escurece/clareia até bater o contraste
function against(color, ground, min, target) {
  let out = color;
  for (let i = 0; i < 20 && contrast(out, ground) < min; i++) out = mix(out, target, 0.1);
  return out;
}

const inkCache = new WeakMap();

// core/hot: elemento, gold: acerto perfeito, well: fundo
export function inks(game) {
  const { palette, element } = game;
  const cached = inkCache.get(palette);
  if (cached?.element === element) return cached;
  const light = palette.mode === "light";
  // raio e luz já são dourados, o acerto perfeito precisa de outra cor
  const golden = luminance(element.color) > 0.5 && rgb(element.color)[2] < 160;
  const metal = light ? mix(palette.line, "#8d7a55", 0.45) : mix(palette.line, "#b9a27a", 0.5);
  const out = {
    element,
    light,
    core: against(element.color, palette.field, light ? 2.8 : 3.2, palette.strong),
    hot: light ? against(mix(element.color, palette.strong, 0.28), palette.field, 4.6, palette.strong) : element.glow,
    gold: light ? (golden ? "#d9622b" : "#e2a320") : golden ? "#fff3dc" : "#ffd36b",
    goldHot: light ? (golden ? "#7a2a0a" : "#7d4f00") : "#fff3c4",
    metal,
    metalLight: light ? mix(metal, "#ffffff", 0.62) : mix(metal, "#ffffff", 0.45),
    metalDark: light ? mix(metal, "#2a2013", 0.42) : mix(metal, "#000000", 0.6),
    well: light ? mix(palette.field, palette.ground, 0.4) : mix(palette.field, "#000000", 0.25),
    shade: light ? mix(palette.ground, "#3a2f20", 0.35) : "#000000"
  };
  inkCache.set(palette, out);
  return out;
}

const layers = new WeakMap();

// fundo pré-desenhado, refaz se mudar tamanho, tema ou version
export function layer(game, key, paint, version = 0, w = STAGE.w, h = STAGE.h) {
  let own = layers.get(game);
  if (!own) layers.set(game, (own = {}));
  const old = own[key];
  if (old && old.scale === game.scale && old.palette === game.palette && old.version === version) return old.canvas;
  const canvas = old?.canvas ?? document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w * game.scale));
  canvas.height = Math.max(1, Math.round(h * game.scale));
  const ctx = canvas.getContext("2d");
  ctx.setTransform(game.scale, 0, 0, game.scale, 0, 0);
  paint(ctx);
  own[key] = { canvas, scale: game.scale, palette: game.palette, version };
  return canvas;
}

export const stamp = (ctx, canvas) => ctx.drawImage(canvas, 0, 0, STAGE.w, STAGE.h);

const sprites = new Map();

function glowSprite(color) {
  let sprite = sprites.get(color);
  if (sprite) return sprite;
  sprite = document.createElement("canvas");
  sprite.width = sprite.height = 128;
  const ctx = sprite.getContext("2d");
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [stop, alpha] of [
    [0, 1],
    [0.18, 0.62],
    [0.42, 0.24],
    [0.7, 0.07],
    [1, 0]
  ])
    gradient.addColorStop(stop, fade(color, alpha));
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  // limite pra prévia de temas não encher a memória
  if (sprites.size > 60) sprites.delete(sprites.keys().next().value);
  sprites.set(color, sprite);
  return sprite;
}

export function glow(ctx, x, y, r, color, alpha = 1) {
  if (alpha <= 0 || r <= 0) return;
  const before = ctx.globalAlpha;
  ctx.globalAlpha = before * Math.min(1, alpha);
  ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = before;
}

export function flare(ctx, x, y, r, color, alpha = 1, angle = 0) {
  if (alpha <= 0 || r <= 0) return;
  ctx.save();
  ctx.globalAlpha *= Math.min(1, alpha);
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const reach = i % 2 ? r * 0.09 : r;
    ctx.lineTo(Math.cos((i * TAU) / 8) * reach, Math.sin((i * TAU) / 8) * reach);
  }
  ctx.fill();
  ctx.restore();
}

// usar em camada fixa, é caro
function starfield(ctx, { x = 0, y = 0, w = STAGE.w, h = STAGE.h, count = 90, color = "#ffffff", alpha = 0.5, random = seeded(7) } = {}) {
  ctx.save();
  ctx.fillStyle = color;
  for (let i = 0; i < count; i++) {
    const px = x + random() * w;
    const py = y + random() * h;
    const size = 0.35 + random() ** 3 * 1.5;
    ctx.globalAlpha = alpha * (0.25 + random() * 0.75);
    ctx.beginPath();
    ctx.arc(px, py, size, 0, TAU);
    ctx.fill();
    if (size > 1.45) flare(ctx, px, py, size * 5, color, 0.6);
  }
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r = 6) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
}

// ângulos em radianos
export function ringArc(ctx, x, y, inner, outer, from = 0, to = TAU) {
  ctx.beginPath();
  ctx.arc(x, y, outer, from, to);
  if (to - from >= TAU - 1e-6) ctx.moveTo(x + inner, y);
  ctx.arc(x, y, inner, to, from, true);
  ctx.closePath();
}

export function polygon(ctx, x, y, r, sides, angle = -Math.PI / 2) {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) ctx.lineTo(x + Math.cos(angle + (i * TAU) / sides) * r, y + Math.sin(angle + (i * TAU) / sides) * r);
  ctx.closePath();
}

export function bevel(ctx, x, y, w, h, cut) {
  ctx.beginPath();
  ctx.moveTo(x + cut, y);
  ctx.lineTo(x + w - cut, y);
  ctx.lineTo(x + w, y + cut);
  ctx.lineTo(x + w, y + h - cut);
  ctx.lineTo(x + w - cut, y + h);
  ctx.lineTo(x + cut, y + h);
  ctx.lineTo(x, y + h - cut);
  ctx.lineTo(x, y + cut);
  ctx.closePath();
}

export function metal(ctx, x0, y0, x1, y1, ink) {
  const gradient = ctx.createLinearGradient(x0, y0, x1, y1);
  gradient.addColorStop(0, ink.metalLight);
  gradient.addColorStop(0.28, ink.metal);
  gradient.addColorStop(0.52, ink.metalDark);
  gradient.addColorStop(0.74, ink.metal);
  gradient.addColorStop(1, ink.metalLight);
  return gradient;
}

export function gem(ctx, x, y, r, element, lit = 1) {
  const deep = mix(element.color, "#000000", 0.45);
  const [w, h] = [r * 0.78, r];
  const facet = (color, points) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (const [px, py] of points) ctx.lineTo(x + px * w, y + py * h);
    ctx.closePath();
    ctx.fill();
  };
  const at = amount => mix(deep, element.color, 0.25 + 0.75 * lit * amount);
  facet(at(0.75), [
    [0, -1],
    [-1, 0],
    [-0.42, 0],
    [0, -0.45]
  ]);
  facet(at(1), [
    [0, -1],
    [1, 0],
    [0.42, 0],
    [0, -0.45]
  ]);
  facet(at(0.15), [
    [-1, 0],
    [0, 1],
    [0, 0.45],
    [-0.42, 0]
  ]);
  facet(at(0.45), [
    [1, 0],
    [0, 1],
    [0, 0.45],
    [0.42, 0]
  ]);
  facet(mix(element.color, element.glow, 0.7 * lit), [
    [0, -0.45],
    [0.42, 0],
    [0, 0.45],
    [-0.42, 0]
  ]);
  facet(fade("#ffffff", 0.2 + 0.55 * lit), [
    [0, -0.8],
    [-0.62, -0.08],
    [-0.42, -0.08],
    [-0.05, -0.55]
  ]);
}

export function stud(ctx, x, y, r, ink, element, lit = 1) {
  ctx.fillStyle = metal(ctx, x - r, y - r, x + r, y + r, ink);
  polygon(ctx, x, y, r, 4);
  ctx.fill();
  ctx.strokeStyle = ink.metalDark;
  ctx.lineWidth = 0.8;
  ctx.stroke();
  gem(ctx, x, y, r * 0.66, element, lit);
}

export function plate(ctx, x, y, w, h, ink, { cut = 10, width = 5, fill = ink.well } = {}) {
  bevel(ctx, x, y, w, h, cut);
  ctx.fillStyle = metal(ctx, x, y, x + w * 0.35, y + h, ink);
  ctx.fill();
  ctx.strokeStyle = ink.metalDark;
  ctx.lineWidth = 1;
  ctx.stroke();
  bevel(ctx, x + width, y + width, w - width * 2, h - width * 2, Math.max(1, cut - width * 0.55));
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.stroke();
}

const RUNES = [
  "0,-1 0,1|0,-1 .7,-.4|0,-.2 .7,.4",
  "-.6,1 0,-1 .6,1|-.35,.2 .35,.2",
  "-.5,-1 -.5,1|.5,-1 .5,1|-.5,-.3 .5,.3",
  "0,1 0,-1|-.6,-.4 0,-1 .6,-.4",
  "-.5,-1 .5,0 -.5,1",
  "-.6,-1 .6,1|.6,-1 -.6,1",
  "0,-1 0,1|-.6,-.2 .6,.2",
  "-.5,1 -.5,-1 .5,-.4 -.5,.2 .5,1",
  "0,-1 .6,0 0,1 -.6,0 0,-1",
  "-.5,1 -.5,-1 .5,1 .5,-1",
  "0,1 0,-1|0,0 .6,-.7|0,0 -.6,-.7",
  "-.5,-1 -.5,1|-.5,-.7 .5,-.1 -.5,.4"
].map(rune => rune.split("|").map(line => line.split(" ").map(point => point.split(",").map(Number))));
export const RUNE_COUNT = RUNES.length;

// size é meia altura
export function rune(ctx, index, x, y, size, angle = 0) {
  const [cos, sin] = [Math.cos(angle) * size, Math.sin(angle) * size];
  ctx.beginPath();
  for (const line of RUNES[index % RUNES.length]) {
    line.forEach(([px, py], i) => {
      const [tx, ty] = [x + px * cos - py * sin, y + px * sin + py * cos];
      if (i) ctx.lineTo(tx, ty);
      else ctx.moveTo(tx, ty);
    });
  }
  ctx.stroke();
}

const GLYPHS = {
  physical: "M-.62,-.75 H.42 L.75,-.35 L.42,-.05 H-.62 Z M-.12,-.05 H.14 V.92 H-.12 Z",
  air: "M-.9,-.2 H.3 A.3,.3 0 1 0 .02,-.55 L-.16,-.62 A.5,.5 0 1 1 .3,0 H-.9 Z M-.7,.2 H.5 A.36,.36 0 1 1 .14,.62 L.32,.56 A.17,.17 0 1 0 .5,.4 H-.7 Z",
  bolt: "M.2,-1 L-.6,.16 H-.06 L-.24,1 L.62,-.24 H.08 Z",
  dark: "M.34,-.88 A.92,.92 0 1 0 .8,.52 A.76,.76 0 1 1 .34,-.88 Z",
  earth: "M-1,.72 L-.32,-.62 L.04,.04 L.3,-.36 L1,.72 Z",
  fire: "M.06,-1 C.16,-.5 .72,-.24 .66,.36 C.6,.82 .24,1 0,1 C-.32,1 -.7,.78 -.66,.3 C-.64,0 -.44,-.16 -.34,-.42 C-.2,-.3 -.16,-.18 -.14,-.04 C.04,-.3 .1,-.62 .06,-1 Z M.02,.86 C.22,.8 .32,.6 .24,.4 C.18,.24 .06,.18 .04,0 C-.14,.18 -.3,.34 -.26,.58 C-.22,.76 -.1,.84 .02,.86 Z",
  ice: "M-.09,-1 H.09 V-.72 L.3,-.88 L.4,-.75 L.09,-.5 V-.16 L.38,-.33 L.44,-.72 L.6,-.7 L.57,-.44 L.82,-.58 L.91,-.42 L.67,-.28 L.9,-.18 L.84,-.02 L.47,-.17 L.18,0 L.47,.17 L.84,.02 L.9,.18 L.67,.28 L.91,.42 L.82,.58 L.57,.44 L.6,.7 L.44,.72 L.38,.33 L.09,.16 V.5 L.4,.75 L.3,.88 L.09,.72 V1 H-.09 V.72 L-.3,.88 L-.4,.75 L-.09,.5 V.16 L-.38,.33 L-.44,.72 L-.6,.7 L-.57,.44 L-.82,.58 L-.91,.42 L-.67,.28 L-.9,.18 L-.84,.02 L-.47,.17 L-.18,0 L-.47,-.17 L-.84,-.02 L-.9,-.18 L-.67,-.28 L-.91,-.42 L-.82,-.58 L-.57,-.44 L-.6,-.7 L-.44,-.72 L-.38,-.33 L-.09,-.16 V-.5 L-.4,-.75 L-.3,-.88 L-.09,-.72 Z",
  light:
    "M0,-1 L.16,-.5 L.46,-.79 L.4,-.3 L.95,-.31 L.52,0 L.95,.31 L.4,.3 L.46,.79 L.16,.5 L0,1 L-.16,.5 L-.46,.79 L-.4,.3 L-.95,.31 L-.52,0 L-.95,-.31 L-.4,-.3 L-.46,-.79 L-.16,-.5 Z",
  poison:
    "M0,-1 C.24,-.5 .68,-.12 .68,.34 A.68,.66 0 0 1 -.68,.34 C-.68,-.12 -.24,-.5 0,-1 Z M-.3,.2 A.15,.15 0 1 0 -.299,.2 Z M.22,.42 A.11,.11 0 1 0 .221,.42 Z"
};
const glyphPaths = {};

export function glyph(ctx, element, x, y, r, color) {
  const path = (glyphPaths[element] ??= new Path2D(GLYPHS[element] ?? GLYPHS.physical));
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(r, r);
  ctx.fillStyle = color;
  ctx.fill(path, "evenodd");
  ctx.restore();
}

// 0 direita, 1 baixo, 2 esquerda, 3 cima
export function arrow(ctx, x, y, r, direction, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((direction * Math.PI) / 2);
  ctx.fillStyle = color;
  ctx.beginPath();
  for (const [px, py] of [
    [-0.95, -0.3],
    [0.05, -0.3],
    [0.05, -0.85],
    [1, 0],
    [0.05, 0.85],
    [0.05, 0.3],
    [-0.95, 0.3]
  ])
    ctx.lineTo(px * r, py * r);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function corner(ctx, x, y, sx, sy, ink, element) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sx, sy);
  ctx.strokeStyle = ink.metal;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, 62);
  ctx.lineTo(0, 16);
  ctx.lineTo(16, 0);
  ctx.lineTo(62, 0);
  ctx.moveTo(8, 48);
  ctx.quadraticCurveTo(9, 26, 28, 24);
  ctx.quadraticCurveTo(20, 18, 24, 8);
  ctx.moveTo(48, 8);
  ctx.quadraticCurveTo(26, 9, 24, 28);
  ctx.stroke();
  stud(ctx, 9, 9, 9, ink, element, 0.8);
  ctx.restore();
}

export function backdrop(ctx, game, { x = STAGE.w / 2, y = STAGE.h / 2, r = 190 } = {}) {
  const { palette, element } = game;
  const ink = inks(game);
  const random = seeded(game.seed ^ 0x51f0);
  const wash = ctx.createRadialGradient(x, y, 20, x, y, 470);
  wash.addColorStop(0, mix(palette.field, element.color, ink.light ? 0.1 : 0.2));
  wash.addColorStop(0.45, mix(palette.field, element.color, ink.light ? 0.04 : 0.07));
  wash.addColorStop(1, ink.light ? mix(palette.field, palette.ground, 0.8) : mix(palette.field, "#000000", 0.35));
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, STAGE.w, STAGE.h);
  starfield(ctx, { count: ink.light ? 50 : 110, color: ink.light ? ink.metal : palette.text, alpha: ink.light ? 0.3 : 0.42, random });

  ctx.save();
  ctx.strokeStyle = ink.metal;
  ctx.globalAlpha = ink.light ? 0.26 : 0.17;
  ctx.lineWidth = 1;
  for (const k of [1, 1.06, 1.52, 1.9]) {
    ctx.beginPath();
    ctx.arc(x, y, r * k, 0, TAU);
    ctx.stroke();
  }
  for (let turn = 0; turn < 3; turn++) {
    polygon(ctx, x, y, r * 1.52, 3, -Math.PI / 2 + (turn * TAU) / 9);
    ctx.stroke();
  }
  for (let i = 0; i < 40; i++) {
    const angle = (i / 40) * TAU;
    rune(ctx, Math.floor(random() * RUNE_COUNT), x + Math.cos(angle) * r * 1.71, y + Math.sin(angle) * r * 1.71, 7, angle + Math.PI / 2);
  }
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = ink.metal;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1;
  bevel(ctx, 9.5, 9.5, STAGE.w - 19, STAGE.h - 19, 16);
  ctx.stroke();
  ctx.restore();
  for (const [cx, cy, sx, sy] of [
    [9, 9, 1, 1],
    [STAGE.w - 9, 9, -1, 1],
    [9, STAGE.h - 9, 1, -1],
    [STAGE.w - 9, STAGE.h - 9, -1, -1]
  ])
    corner(ctx, cx, cy, sx, sy, ink, element);
  for (const [cx, cy] of [
    [STAGE.w / 2, 9.5],
    [STAGE.w / 2, STAGE.h - 9.5],
    [9.5, STAGE.h / 2],
    [STAGE.w - 9.5, STAGE.h / 2]
  ])
    stud(ctx, cx, cy, 6, ink, element, 0.55);
}

// ticks: um traço por grau
export function gauge(ctx, game, x, y, w, h, value, ticks, pulse = 0) {
  const ink = inks(game);
  const top = y + h * (1 - clamp(value, 0, 1));
  if (value > 0.004) {
    const fill = ctx.createLinearGradient(0, y + h, 0, y);
    fill.addColorStop(0, mix(ink.core, ink.shade, ink.light ? 0.1 : 0.4));
    fill.addColorStop(0.7, ink.core);
    fill.addColorStop(1, ink.gold);
    ctx.fillStyle = fill;
    roundRect(ctx, x, top, w, y + h - top, 3);
    ctx.fill();
    ctx.fillStyle = fade("#ffffff", 0.28);
    ctx.fillRect(x + w * 0.18, top + 2, w * 0.16, Math.max(0, y + h - top - 4));
    glow(ctx, x + w / 2, top, w * (1.3 + pulse), ink.hot, 0.55 + pulse * 0.4);
    ctx.fillStyle = ink.hot;
    ctx.fillRect(x, top - 1, w, 2.5);
  }
  for (const tick of ticks) {
    const ty = y + h * (1 - tick);
    const reached = value >= tick;
    ctx.fillStyle = reached ? ink.gold : fade(game.palette.text, 0.55);
    ctx.fillRect(x - 9, ty - 1, w + 18, reached ? 2.5 : 1.5);
    polygon(ctx, x - 13, ty, reached ? 6 : 4.5, 4);
    ctx.fill();
    if (reached) glow(ctx, x - 13, ty, 16, ink.gold, 0.6);
  }
}

const fonts = new WeakMap();

export function font(game, size, weight = 700) {
  let family = fonts.get(game);
  if (!family) fonts.set(game, (family = getComputedStyle(game.host).fontFamily || "sans-serif"));
  return `${weight} ${size}px ${family}`;
}

export function caption(ctx, game, text, x, y, size, color) {
  ctx.font = font(game, size);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.lineWidth = Math.max(3, size * 0.24);
  ctx.strokeStyle = game.palette.field;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

export const lerp = (a, b, amount) => a + (b - a) * amount;
export const easeOut = x => 1 - (1 - clamp(x, 0, 1)) ** 3;
export const easeInOut = x => ((x = clamp(x, 0, 1)), x * x * (3 - 2 * x));
// passa um pouco e volta
export const easeBack = x => 1 + 2.7 * (clamp(x, 0, 1) - 1) ** 3 + 1.7 * (clamp(x, 0, 1) - 1) ** 2;
// não depende do fps
export const approach = (value, target, rate, dt) => target + (value - target) * Math.exp(-rate * dt);

// usa relógio real, então continua na câmera lenta
export class Pulses {
  #list = [];

  add(kind, x, y, { r = 40, color = "#ffffff", life = 0.45, width = 4, angle = 0, delay = 0 } = {}) {
    this.#list.push({ kind, x, y, r, color, life, width, angle, born: performance.now() + delay * 1000 });
  }

  draw(ctx) {
    const now = performance.now();
    this.#list = this.#list.filter(pulse => now - pulse.born < pulse.life * 1000);
    for (const { kind, x, y, r, color, life, width, angle, born } of this.#list) {
      const age = (now - born) / 1000 / life;
      if (age < 0) continue;
      if (kind === "glow") glow(ctx, x, y, r * (0.7 + 0.3 * easeOut(age)), color, 1 - age);
      else if (kind === "flare") flare(ctx, x, y, r * (0.45 + 0.55 * easeOut(age)), color, (1 - age) * 1.4, angle);
      else {
        ctx.globalAlpha = (1 - age) ** 1.5;
        ctx.strokeStyle = color;
        ctx.lineWidth = width * (1 - age) + 0.5;
        ctx.beginPath();
        ctx.arc(x, y, r * (0.25 + 0.75 * easeOut(age)), 0, TAU);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
  }
}
