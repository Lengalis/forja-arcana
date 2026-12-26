import { clamp, seeded, t } from "../util.js";
import { Minigame, STAGE } from "./base.js";
import {
  Pulses,
  approach,
  backdrop,
  easeOut,
  fade,
  flare,
  font,
  gauge,
  gem,
  glow,
  inks,
  layer,
  lerp,
  metal,
  mix,
  plate,
  stamp,
  stud
} from "./kit.js";

const TAU = Math.PI * 2;
const SHEET = { x: STAGE.w / 2, y: STAGE.h / 2, w: 404, h: 356 };
const RADIUS = 134;
const PATH_STEP = 5;
const INK_STEP = 4;
const MEDALS = { x: 92, y: 112, gap: 98, r: 30 };
const TIMER = { x: 650, y: 78, w: 24, h: 264 };
const INTERLUDE = 0.62;
const KEY_SPEED = 300;
const KEYS = {
  ArrowRight: [1, 0],
  KeyD: [1, 0],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowUp: [0, -1],
  KeyW: [0, -1]
};

const curve = (steps, at) => Array.from({ length: steps + 1 }, (_, i) => at(i / steps));
const starShape = (sides, skip) =>
  Array.from({ length: sides + 1 }, (_, i) => [Math.sin((i * skip * TAU) / sides), -Math.cos((i * skip * TAU) / sides)]);

// de -1 a 1, nodes são os pontos do modo acessível
const SIGILS = {
  triangle: { level: 0, angular: true, points: starShape(3, 1) },
  bolt: {
    level: 0,
    angular: true,
    points: [
      [0.42, -1],
      [-0.55, 0.08],
      [0.3, -0.08],
      [-0.42, 1]
    ]
  },
  moon: {
    level: 0,
    points: curve(60, k =>
      k < 0.6
        ? [Math.cos(0.9 + (k / 0.6) * 4.48) * 0.95, Math.sin(0.9 + (k / 0.6) * 4.48) * 0.95]
        : [0.59 - Math.sin(((k - 0.6) / 0.4) * Math.PI) * 0.72, lerp(-0.744, 0.744, (k - 0.6) / 0.4)]
    )
  },
  hourglass: {
    level: 1,
    angular: true,
    points: [
      [-0.72, -0.92],
      [0.72, -0.92],
      [-0.72, 0.92],
      [0.72, 0.92],
      [-0.72, -0.92]
    ]
  },
  infinity: { level: 1, points: curve(80, k => [Math.sin(k * TAU) * 1.05, Math.sin(k * TAU * 2) * 0.62]) },
  spiral: {
    level: 1,
    points: curve(90, k => [Math.cos(k * TAU * 2 - 1.57) * (0.1 + k * 0.9), Math.sin(k * TAU * 2 - 1.57) * (0.1 + k * 0.9)])
  },
  pentagram: { level: 1, angular: true, points: starShape(5, 2) },
  heptagram: { level: 2, angular: true, points: starShape(7, 2) },
  octagram: { level: 2, angular: true, points: starShape(8, 3) },
  rose: {
    level: 2,
    points: curve(150, k => [
      Math.sin(k * TAU) * (0.62 + 0.38 * Math.cos(k * TAU * 5)),
      -Math.cos(k * TAU) * (0.62 + 0.38 * Math.cos(k * TAU * 5))
    ])
  },
  knot: {
    level: 2,
    points: curve(150, k => [(Math.sin(k * TAU) + 2 * Math.sin(2 * k * TAU)) / 3, (-Math.cos(k * TAU) + 2 * Math.cos(2 * k * TAU)) / 3])
  }
};
const WEIGHTS = [0.25, 0.33, 0.42];

const TEMPER = {
  physical: {},
  air: { sway: 11 },
  bolt: { hurry: 0.86, angular: true },
  dark: { lantern: true },
  earth: { heavy: 560, angular: true },
  fire: { fuse: true },
  ice: { slide: 15 },
  light: { fades: true },
  poison: { stains: true }
};

// pontos a cada step
function resample(points, step) {
  const out = [points[0]];
  let left = step;
  for (let i = 1; i < points.length; i++) {
    let [ax, ay] = points[i - 1];
    const [bx, by] = points[i];
    let length = Math.hypot(bx - ax, by - ay);
    while (length >= left) {
      ax += ((bx - ax) * left) / length;
      ay += ((by - ay) * left) / length;
      out.push([ax, ay]);
      length = Math.hypot(bx - ax, by - ay);
      left = step;
    }
    left -= length;
  }
  return out;
}

// Caligrafia de Sigilos
export class Sigil extends Minigame {
  static id = "sigil";
  static attribute = "dex";
  static icon = "fa-solid fa-pen-nib";

  setup() {
    const { dex, ins, mig, wlp } = this.step;
    this.temper = TEMPER[this.core.element] ?? {};
    // meia largura do traço-guia bem mais gorda e justa: DES amplia muito a largura (0 Centelha .. 7 Apoteose)
    this.tolerance = Math.max(10.5, 15.6 - 0.55 * this.level) + 1.5 * dex;
    this.reach = this.tolerance + 6 + 2.2 * ins;
    this.sight = 1 + 0.4 * ins;
    this.tremor = this.core.instability * Math.max(0.08, 0.62 - 0.18 * wlp);
    this.sigils = [0, 1, 2].map(level => this.#makeSigil(level, mig));
    this.index = 0;
    this.pulses = new Pulses();
    this.keys = new Set();
    this.shown = 0;
    this.begin();
  }

  #makeSigil(level, mig) {
    let names = Object.keys(SIGILS).filter(name => SIGILS[name].level === level);
    if (this.temper.angular) names = names.filter(name => SIGILS[name].angular);
    const name = names[Math.floor(this.random() * names.length)];
    const shape = SIGILS[name].points.map(([x, y]) => [x * RADIUS, y * RADIUS]);
    const path = resample(shape, PATH_STEP);
    const length = path.length * PATH_STEP;
    const nodes = SIGILS[name].angular ? shape : resample(shape, length / (6 + level * 2));
    const limit = (2.4 + length / Math.max(82, 132 + this.level * 4.5 - 14 * mig)) * (this.temper.hurry ?? 1);
    const kept = nodes.filter((node, i) => nodes.findIndex(other => Math.hypot(other[0] - node[0], other[1] - node[1]) < 30) === i);
    const closed = Math.hypot(shape[0][0] - shape.at(-1)[0], shape[0][1] - shape.at(-1)[1]) < 2;
    return { name, path, length, limit, nodes: kept, closed, value: null };
  }

  get sigil() {
    return this.sigils[this.index];
  }

  begin() {
    const { path } = this.sigil;
    this.left = this.sigil.limit;
    this.covered = new Uint8Array(path.length);
    this.coveredCount = 0;
    this.lit = new Float32Array(path.length);
    this.ink = [];
    this.inkSum = 0;
    this.inkDrawn = 0;
    this.pen = null;
    this.brush = null;
    this.drawing = false;
    this.age = 0;
    this.rest = 0;
    this.linked = 0;
    this.errors = 0;
    this.focus = -1;
    const random = seeded(this.seed + this.index * 97);
    this.stains =
      this.temper.stains && !this.accessible
        ? Array.from({ length: 3 }, () => ({ at: Math.floor(random() * path.length), size: 34 + random() * 16 }))
        : [];
  }

  // o traço fica preso na folha, tudo em coordenadas dela
  sway() {
    const calm = this.accessible || this.reducedMotion ? 0 : 1;
    const drift = (this.temper.sway ?? 0) * calm;
    const shiver = this.tremor * calm;
    return {
      x: Math.sin(this.time * 1.5) * drift + Math.sin(this.time * 11) * shiver * 3.4,
      y: Math.cos(this.time * 1.1) * drift * 0.7 + Math.cos(this.time * 13) * shiver * 3.4,
      angle: Math.sin(this.time * 0.9) * shiver * 0.16
    };
  }

  toSheet(point) {
    const { x, y, angle } = this.sway();
    const [dx, dy] = [point.x - SHEET.x - x, point.y - SHEET.y - y];
    const [cos, sin] = [Math.cos(-angle), Math.sin(-angle)];
    return [dx * cos - dy * sin, dx * sin + dy * cos];
  }

  #toStage([px, py]) {
    const { x, y, angle } = this.sway();
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    return [SHEET.x + x + px * cos - py * sin, SHEET.y + y + px * sin + py * cos];
  }

  update(dt) {
    this.shown = approach(this.shown, this.score() / 100, 6, dt);
    if (this.rest > 0) {
      this.rest -= dt;
      if (this.rest <= 0) {
        this.index++;
        this.begin();
      }
      return;
    }
    this.age += dt;
    for (let i = 0; i < this.lit.length; i++) if (this.covered[i] && this.lit[i] < 1) this.lit[i] = Math.min(1, this.lit[i] + dt * 4);
    if (this.accessible) return;
    this.left -= dt;
    this.#moveBrush(dt);
    if (this.left <= 0) {
      if (this.coverage() < 0.9 && this.forgive()) this.left = 2.5;
      else this.#close();
    }
  }

  #moveBrush(dt) {
    if (this.keys.size) return this.#steer(dt);
    if (!this.drawing || !this.pen) return;
    const { slide, heavy } = this.temper;
    const [tx, ty] = this.toSheet(this.pen);
    if (!this.brush) this.brush = [tx, ty];
    let [bx, by] = this.brush;
    const pull = slide ? 1 - Math.exp(-slide * dt) : 1;
    let [mx, my] = [(tx - bx) * pull, (ty - by) * pull];
    const step = Math.hypot(mx, my);
    if (heavy && step > heavy * dt) [mx, my] = [(mx * heavy * dt) / step, (my * heavy * dt) / step];
    this.#paintTo([bx + mx, by + my]);
  }

  // no teclado o pincel segue o caminho enquanto a direção combinar
  #steer(dt) {
    let [vx, vy] = [0, 0];
    for (const code of this.keys) {
      vx += KEYS[code][0];
      vy += KEYS[code][1];
    }
    const size = Math.hypot(vx, vy);
    if (!size) return;
    [vx, vy] = [vx / size, vy / size];
    const { path } = this.sigil;
    this.brush ??= [...path[0]];
    let best = null;
    for (let i = 0; i < path.length; i++) {
      const gap = Math.hypot(path[i][0] - this.brush[0], path[i][1] - this.brush[1]);
      if (gap > 18) continue;
      for (const way of [1, -1]) {
        const next = path[i + way * 2];
        if (!next) continue;
        const span = Math.hypot(next[0] - path[i][0], next[1] - path[i][1]) || 1;
        const align = ((next[0] - path[i][0]) * vx + (next[1] - path[i][1]) * vy) / span;
        const worth = align - gap * 0.022;
        if (align > 0.48 && (!best || worth > best.worth)) best = { worth, align, next };
      }
    }
    const [bx, by] = this.brush;
    const step = KEY_SPEED * dt;
    if (!best) return this.#paintTo([bx + vx * step, by + vy * step]);
    const span = Math.hypot(best.next[0] - bx, best.next[1] - by) || 1;
    const go = Math.min(1, (step * best.align) / span);
    this.#paintTo([lerp(bx, best.next[0], go), lerp(by, best.next[1], go)]);
  }

  #paintTo(to) {
    const from = this.ink.length && this.drawingFrom ? this.drawingFrom : to;
    const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
    const length = Math.hypot(dx, dy);
    this.brush = to;
    if (this.drawingFrom && length < INK_STEP) return;
    const count = Math.max(1, Math.floor(length / INK_STEP));
    for (let i = 1; i <= count; i++) this.#sample(from[0] + (dx * i) / count, from[1] + (dy * i) / count, !this.drawingFrom);
    this.drawingFrom = to;
    if (this.coverage() >= 0.985) this.#close();
  }

  #sample(x, y, starts) {
    const { path } = this.sigil;
    let near = Infinity;
    let fresh = 0;
    for (let i = 0; i < path.length; i++) {
      const gap = Math.hypot(path[i][0] - x, path[i][1] - y);
      if (gap < near) near = gap;
      if (gap <= this.reach && !this.covered[i]) {
        this.covered[i] = 1;
        fresh++;
      }
    }
    if (fresh) {
      const before = Math.floor(this.coverage() * 8);
      this.coveredCount += fresh;
      if (Math.floor(this.coverage() * 8) > before) this.sound?.play("tap", { combo: before + 1 });
    }
    const firm = clamp(1 - (near - this.tolerance * 0.58) / (this.tolerance * 1.9), 0, 1);
    this.inkSum += firm;
    this.ink.push({ x, y, firm, starts });
  }

  coverage() {
    return this.coveredCount / this.sigil.path.length;
  }

  // cobertura x firmeza x limpeza
  fidelity() {
    if (this.accessible) return Math.max(0, this.linked / this.#links() - this.errors * 0.06);
    if (!this.ink.length) return 0;
    const spill = (this.ink.length * INK_STEP) / this.sigil.length;
    const neat = clamp(1 - Math.max(0, spill - 1.24) * 0.75, 0.28, 1);
    return this.coverage() ** 1.25 * (this.inkSum / this.ink.length) * neat;
  }

  #close() {
    const { sigil } = this;
    const ink = inks(this);
    sigil.value = this.fidelity();
    const good = sigil.value >= 0.4;
    const last = this.index === this.sigils.length - 1;
    this.drawing = false;
    this.drawingFrom = null;
    this.keys.clear();
    this.sound?.play(good ? "perfect" : "miss", { combo: this.index * 3 });
    this.hit(good ? { freeze: 0.07, shake: last ? 7 : 3 } : { freeze: 0, shake: 7 });
    if (good) {
      sigil.path.forEach((point, i) => {
        if (i % 7) return;
        this.burst(...this.#toStage(point), { color: i % 2 ? ink.gold : ink.core, count: 2, speed: 90, life: 0.8 });
      });
      this.pulses.add("ring", SHEET.x, SHEET.y, { r: 230, color: ink.gold, life: 0.6, width: 6 });
      this.pulses.add("glow", SHEET.x, SHEET.y, { r: 240, color: ink.gold, life: 0.5 });
      this.pulses.add("flare", MEDALS.x, MEDALS.y + this.index * MEDALS.gap, {
        r: 60,
        color: ink.goldHot,
        life: 0.5,
        delay: last ? 0 : 0.35
      });
    }
    if (last) this.finish(this.score());
    else this.rest = INTERLUDE;
  }

  score() {
    return this.sigils.reduce((sum, { value }, i) => sum + WEIGHTS[i] * (value ?? (i === this.index ? this.fidelity() : 0)), 0) * 100;
  }

  onPointer(type, point) {
    if (this.rest > 0) return;
    if (this.accessible) {
      if (type === "down") this.#pick(point);
      return;
    }
    this.pen = point;
    if (type === "down") {
      this.drawing = true;
      this.brush = null;
      this.drawingFrom = null;
    } else if (type === "up") {
      this.drawing = false;
      this.drawingFrom = null;
      if (this.coverage() >= 0.93) this.#close();
    }
  }

  onKey(code, down) {
    if (this.accessible) return this.#nodeKey(code, down);
    if (!KEYS[code]) return false;
    if (down && this.rest <= 0) {
      if (!this.keys.size && !this.drawing) this.drawingFrom = null;
      this.keys.add(code);
    } else this.keys.delete(code);
    return true;
  }

  // modo acessível: ligar os nós
  #links() {
    return this.sigil.nodes.length + (this.sigil.closed ? 1 : 0);
  }

  #pick(point) {
    const [x, y] = this.toSheet(point);
    let best = { gap: 34, i: -1 };
    this.sigil.nodes.forEach((node, i) => {
      const gap = Math.hypot(node[0] - x, node[1] - y);
      if (gap < best.gap) best = { gap, i };
    });
    if (best.i >= 0) this.#link(best.i);
  }

  #link(i) {
    const { nodes, path } = this.sigil;
    const ink = inks(this);
    this.focus = i;
    if (i !== this.linked % nodes.length) {
      if (this.forgive()) return;
      this.errors++;
      this.sound?.play("miss");
      return;
    }
    this.linked++;
    const [x, y] = this.#toStage(nodes[i]);
    this.sound?.play("good", { combo: this.linked });
    this.burst(x, y, { color: ink.gold, count: 12, speed: 140 });
    this.pulses.add("ring", x, y, { r: 44, color: ink.gold, life: 0.4 });
    const done = this.linked >= this.#links();
    const until = done ? path.length : this.#indexOf(nodes[i]);
    if (this.linked > 1) for (let k = 0; k < until; k++) this.covered[k] = 1;
    if (done) this.#close();
  }

  #indexOf(node) {
    const { path } = this.sigil;
    let best = 0;
    for (let i = 1; i < path.length; i++)
      if (Math.hypot(path[i][0] - node[0], path[i][1] - node[1]) < Math.hypot(path[best][0] - node[0], path[best][1] - node[1]) - 0.5)
        best = i;
    return best;
  }

  // ordem angular, não a dos números
  #cycle(way) {
    const order = this.sigil.nodes
      .map((node, i) => ({ i, angle: Math.atan2(node[1], node[0]) }))
      .sort((a, b) => a.angle - b.angle)
      .map(({ i }) => i);
    this.focus = order[(order.indexOf(this.focus) + way + order.length) % order.length] ?? 0;
  }

  #nodeKey(code, down) {
    const way = KEYS[code];
    if (!way && code !== "Space" && code !== "Enter") return false;
    if (!down || this.rest > 0) return true;
    if (way) this.#cycle(way[0] + way[1]);
    else if (this.focus >= 0) this.#link(this.focus);
    return true;
  }

  controls() {
    if (!this.accessible) return [{ id: "done", label: "FUF.Game.sigil.done", icon: "fa-solid fa-check" }];
    return [
      { id: "previous", label: "FUF.Game.sigil.previous", icon: "fa-solid fa-rotate-left" },
      { id: "next", label: "FUF.Game.sigil.next", icon: "fa-solid fa-rotate-right" },
      { id: "link", label: "FUF.Game.sigil.link", icon: "fa-solid fa-link" }
    ];
  }

  onControl(id, down) {
    if (!down || this.rest > 0) return;
    if (id === "done") this.#close();
    else if (id === "link") this.focus >= 0 && this.#link(this.focus);
    else this.#cycle(id === "next" ? 1 : -1);
  }

  status() {
    const resting = this.rest > 0;
    const progress = (this.index + (resting ? 1 : this.accessible ? this.linked / this.#links() : this.coverage())) / this.sigils.length;
    const count = { sigil: this.index + 1, total: this.sigils.length };
    if (this.accessible)
      return {
        progress,
        score: this.score(),
        label: this.focus >= 0 ? t("FUF.Game.sigil.node", { node: this.focus + 1 }) : t("FUF.Game.sigil.count", count)
      };
    return {
      progress,
      score: this.score(),
      label: t("FUF.Game.sigil.count", count),
      timeLeft: resting ? undefined : Math.max(0, this.left)
    };
  }

  #paper() {
    const { palette } = this;
    const ink = inks(this);
    return ink.light
      ? {
          face: mix("#fffaf0", palette.panel, 0.25),
          edge: mix(palette.panel, "#8a6a3a", 0.3),
          line: mix(ink.metalDark, palette.strong, 0.1)
        }
      : { face: mix(palette.raised, "#231d1a", 0.62), edge: mix(palette.field, "#0c0908", 0.5), line: mix(ink.metal, ink.gold, 0.35) };
  }

  #paintBase(ctx) {
    const ink = inks(this);
    backdrop(ctx, this, { x: SHEET.x, y: SHEET.y, r: 196 });
    glow(ctx, SHEET.x, SHEET.y + 8, 330, ink.shade, ink.light ? 0.2 : 0.7);
    ctx.strokeStyle = ink.metal;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(MEDALS.x, MEDALS.y - 46);
    ctx.lineTo(MEDALS.x, MEDALS.y + MEDALS.gap * 2 + 46);
    ctx.stroke();
    this.sigils.forEach((sigil, i) => {
      const y = MEDALS.y + i * MEDALS.gap;
      ctx.fillStyle = metal(ctx, MEDALS.x - 36, y - 36, MEDALS.x + 36, y + 36, ink);
      ctx.beginPath();
      ctx.arc(MEDALS.x, y, MEDALS.r + 7, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = ink.metalDark;
      ctx.stroke();
      ctx.fillStyle = ink.well;
      ctx.beginPath();
      ctx.arc(MEDALS.x, y, MEDALS.r + 1, 0, TAU);
      ctx.fill();
      ctx.stroke();
      stud(ctx, MEDALS.x, y - MEDALS.r - 7, 7, ink, this.element, 0.7);
    });
    plate(ctx, TIMER.x - 7, TIMER.y - 8, TIMER.w + 14, TIMER.h + 16, ink, { cut: 9, width: 5 });
    for (const y of [TIMER.y - 10, TIMER.y + TIMER.h + 10]) stud(ctx, TIMER.x + TIMER.w / 2, y, 9, ink, this.element, 0.8);
  }

  #paintSheet(ctx) {
    const ink = inks(this);
    const paper = this.#paper();
    const random = seeded(this.seed ^ 0x7a31);
    const [hw, hh] = [SHEET.w / 2, SHEET.h / 2];
    const edge = [];
    const side = (x0, y0, x1, y1, nx, ny) => {
      const steps = Math.round(Math.hypot(x1 - x0, y1 - y0) / 13);
      for (let i = 0; i < steps; i++) {
        const bite = random() < 0.09 ? 8 : random() * 3.4;
        edge.push([lerp(x0, x1, i / steps) + nx * bite, lerp(y0, y1, i / steps) + ny * bite]);
      }
    };
    side(-hw, -hh, hw, -hh, 0, 1);
    side(hw, -hh, hw, hh, -1, 0);
    side(hw, hh, -hw, hh, 0, -1);
    side(-hw, hh, -hw, -hh, 1, 0);
    ctx.translate(SHEET.x, SHEET.y);
    const outline = () => {
      ctx.beginPath();
      for (const [x, y] of edge) ctx.lineTo(x, y);
      ctx.closePath();
    };
    ctx.save();
    ctx.translate(3, 6);
    outline();
    ctx.fillStyle = fade(ink.shade, ink.light ? 0.3 : 0.6);
    ctx.fill();
    ctx.restore();
    outline();
    const face = ctx.createRadialGradient(0, -10, 40, 0, 0, 270);
    face.addColorStop(0, mix(paper.face, this.element.color, 0.05));
    face.addColorStop(0.62, paper.face);
    face.addColorStop(1, paper.edge);
    ctx.fillStyle = face;
    ctx.fill();
    ctx.save();
    ctx.clip();
    for (let i = 0; i < 150; i++) {
      const [x, y, angle, size] = [(random() - 0.5) * SHEET.w, (random() - 0.5) * SHEET.h, random() * 0.5 - 0.25, 6 + random() * 22];
      ctx.strokeStyle = fade(random() < 0.5 ? paper.edge : ink.light ? "#ffffff" : ink.metal, 0.05 + random() * 0.1);
      ctx.lineWidth = 0.6 + random();
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(angle) * size, y + Math.sin(angle) * size);
      ctx.stroke();
    }
    for (let i = 0; i < 7; i++) glow(ctx, (random() - 0.5) * SHEET.w, (random() - 0.5) * SHEET.h, 30 + random() * 60, paper.edge, 0.4);
    ctx.restore();
    ctx.strokeStyle = mix(paper.edge, ink.shade, 0.35);
    ctx.lineWidth = 1.4;
    outline();
    ctx.stroke();
    ctx.strokeStyle = fade(paper.line, 0.22);
    ctx.lineWidth = 1;
    for (const r of [RADIUS, RADIUS + 7]) {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TAU);
      ctx.stroke();
    }
    for (let i = 0; i < 24; i++) {
      const [cos, sin] = [Math.cos((i / 24) * TAU), Math.sin((i / 24) * TAU)];
      ctx.beginPath();
      ctx.moveTo(cos * (RADIUS + 10), sin * (RADIUS + 10));
      ctx.lineTo(cos * (RADIUS + (i % 6 ? 14 : 22)), sin * (RADIUS + (i % 6 ? 14 : 22)));
      ctx.stroke();
    }
  }

  #polyline(ctx, points, from = 0, to = points.length - 1) {
    ctx.beginPath();
    for (let i = from; i <= to; i++) ctx.lineTo(points[i][0], points[i][1]);
  }

  // o que cada elemento esconde do caminho
  #guideAlpha(i) {
    if (this.accessible) return 1;
    const { path, limit } = this.sigil;
    if (this.temper.fades) return clamp(1.1 - (this.age - 1.3 * this.sight) * 0.7, 0.16, 1);
    if (this.temper.fuse) return clamp(1 + (i / path.length - this.age / (limit * 0.8 * this.sight)) * 9, 0.1, 1);
    if (this.temper.lantern) {
      const [x, y] = this.brush ?? path[0];
      return clamp(1.45 - Math.hypot(path[i][0] - x, path[i][1] - y) / (74 * this.sight), 0.13, 1);
    }
    return 1;
  }

  #drawGuide(ctx, ink) {
    const { path } = this.sigil;
    const paper = this.#paper();
    const arrive = this.reducedMotion ? 1 : easeOut(this.age * 1.8);
    const end = Math.floor((path.length - 1) * arrive);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const chunk = this.temper.fuse || this.temper.lantern ? 5 : end || 1;
    for (let from = 0; from < end; from += chunk) {
      const to = Math.min(end, from + chunk);
      const alpha = this.#guideAlpha((from + to) >> 1);
      this.#polyline(ctx, path, from, to);
      ctx.strokeStyle = fade(ink.core, 0.2 * alpha);
      ctx.lineWidth = this.tolerance * 2.15;
      ctx.stroke();
      ctx.strokeStyle = fade(ink.core, 0.34 * alpha);
      ctx.lineWidth = this.tolerance * 1.35;
      ctx.stroke();
      ctx.strokeStyle = fade(paper.line, 0.92 * alpha);
      ctx.lineWidth = 5.5;
      ctx.stroke();
    }
    this.#drawArrows(ctx, ink, end);
    if (this.temper.fuse && !this.accessible) {
      const at = Math.floor((this.age / (this.sigil.limit * 0.8 * this.sight)) * path.length);
      if (at < end) {
        glow(ctx, ...path[at], 30, "#ff8a3a", 0.9);
        flare(ctx, ...path[at], 14 + 4 * Math.sin(this.time * 30), ink.goldHot, 1, this.time * 5);
      }
    }
    if (!this.ink.length && this.linked === 0) {
      const at = Math.floor((this.age * 0.45 * path.length) % path.length);
      if (at <= end) glow(ctx, ...path[at], 26, ink.gold, 0.9);
      const beat = 1 + 0.16 * Math.sin(this.time * 7);
      glow(ctx, ...path[0], 38 * beat, ink.gold, 0.85);
      gem(ctx, ...path[0], 11 * beat, { color: ink.gold, glow: "#fff8e0" });
      if (path.length > 4) {
        const angle = Math.atan2(path[4][1] - path[0][1], path[4][0] - path[0][0]);
        this.#drawArrowHead(ctx, path[2][0], path[2][1], angle, Math.max(12, this.tolerance * 0.95) * beat, ink.gold, ink.metalDark, 1);
      }
    }
  }

  // setas gordas e legíveis ao longo do traçado guiando o sentido do pincel
  #drawArrows(ctx, ink, end) {
    const { path } = this.sigil;
    if (end < 8) return;
    const step = 12;
    const size = clamp(this.tolerance * 0.82, 9.5, 13.5);
    const fill = ink.light ? mix(ink.goldHot, ink.core, 0.3) : ink.gold;
    for (let i = 6; i < end - 3; i += step) {
      const alpha = this.#guideAlpha(i) * (this.covered[i] ? 0.32 : 0.92);
      if (alpha < 0.08) continue;
      const [prev, cur, next] = [path[Math.max(0, i - 2)], path[i], path[Math.min(path.length - 1, i + 2)]];
      const angle = Math.atan2(next[1] - prev[1], next[0] - prev[0]);
      this.#drawArrowHead(ctx, cur[0], cur[1], angle, size, fill, ink.metalDark, alpha);
    }
  }

  #drawArrowHead(ctx, x, y, angle, size, fill, outline, alpha) {
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(size * 0.95, 0);
    ctx.lineTo(-size * 0.65, -size * 0.78);
    ctx.lineTo(-size * 0.22, 0);
    ctx.lineTo(-size * 0.65, size * 0.78);
    ctx.closePath();
    ctx.lineJoin = "round";
    ctx.lineWidth = 3;
    ctx.strokeStyle = outline;
    ctx.stroke();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.restore();
  }

  // só pinta o pedaço novo a cada quadro
  #inkLayer(ink) {
    let fresh = false;
    const canvas = layer(this, "ink", () => (fresh = true), this.index);
    if (fresh) this.inkDrawn = 0;
    if (this.inkDrawn >= this.ink.length) return canvas;
    const ctx = canvas.getContext("2d");
    ctx.save();
    ctx.translate(SHEET.x, SHEET.y);
    // o fio claro volta dois trechos, senão a ponta do novo cobre o anterior
    this.#inkPass(ctx, this.inkDrawn, "butt", ink.light ? 1.7 : 2.6, color => fade(color, 0.14));
    this.#inkPass(ctx, this.inkDrawn, "round", 1, color => color);
    this.#inkPass(ctx, this.inkDrawn - 2, "round", 0.3, (color, firm) => mix(color, ink.light ? ink.goldHot : "#ffffff", 0.75 * firm));
    ctx.restore();
    this.inkDrawn = this.ink.length;
    return canvas;
  }

  #inkPass(ctx, from, cap, grow, tone) {
    const { gold } = inks(this);
    ctx.lineCap = cap;
    for (let i = Math.max(1, from); i < this.ink.length; i++) {
      const [a, b] = [this.ink[i - 1], this.ink[i]];
      if (b.starts) continue;
      ctx.strokeStyle = tone(mix(this.palette.danger, gold, b.firm), b.firm);
      ctx.lineWidth = lerp(8, 14, b.firm) * (0.88 + 0.12 * Math.sin(i * 0.23)) * grow;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }

  draw(ctx) {
    const ink = inks(this);
    stamp(
      ctx,
      layer(this, "base", c => this.#paintBase(c))
    );
    this.#drawMedals(ctx, ink);
    const time = this.accessible ? 1 : clamp(this.left / this.sigil.limit, 0, 1);
    gauge(ctx, this, TIMER.x, TIMER.y, TIMER.w, TIMER.h, this.rest > 0 ? 1 - this.rest / INTERLUDE : time, []);

    const { x, y, angle } = this.sway();
    ctx.save();
    ctx.translate(SHEET.x + x, SHEET.y + y);
    ctx.rotate(angle);
    ctx.drawImage(
      layer(this, "sheet", c => this.#paintSheet(c)),
      -SHEET.x,
      -SHEET.y,
      STAGE.w,
      STAGE.h
    );
    const closing = this.rest > 0 || this.phase === "done";
    if (closing) this.#drawResult(ctx, ink);
    else {
      this.#drawGuide(ctx, ink);
      this.#drawLit(ctx, ink);
      for (const stain of this.stains) this.#drawStain(ctx, ink, stain);
      ctx.drawImage(this.#inkLayer(ink), -SHEET.x, -SHEET.y, STAGE.w, STAGE.h);
      if (this.accessible) this.#drawNodes(ctx, ink);
      else this.#drawBrush(ctx, ink);
    }
    ctx.restore();
    this.pulses.draw(ctx);
  }

  #drawLit(ctx, ink) {
    const { path } = this.sigil;
    ctx.lineWidth = this.tolerance * 1.6;
    ctx.lineCap = "round";
    ctx.strokeStyle = fade(ink.core, ink.light ? 0.4 : 0.5);
    ctx.beginPath();
    for (let i = 1; i < path.length; i++) {
      if (!this.covered[i] || !this.covered[i - 1]) continue;
      if (i === 1 || !this.covered[i - 2]) ctx.moveTo(...path[i - 1]);
      ctx.lineTo(...path[i]);
    }
    ctx.stroke();
    if (this.accessible) {
      ctx.lineWidth = 4;
      ctx.strokeStyle = ink.gold;
      ctx.stroke();
    }
  }

  #drawStain(ctx, ink, { at, size }) {
    const [x, y] = this.sigil.path[at];
    const grow = size * easeOut(this.age / (3 * this.sight));
    glow(ctx, x, y, grow * 1.7, ink.core, 0.35);
    ctx.fillStyle = mix(ink.core, ink.shade, ink.light ? 0.25 : 0.55);
    ctx.beginPath();
    for (let i = 0; i <= 28; i++) {
      const turn = (i / 28) * TAU;
      const r = grow * (0.62 + 0.1 * Math.sin(turn * 3 + at) + 0.07 * Math.sin(turn * 7 + at * 2 + this.time * 1.4));
      ctx.lineTo(x + Math.cos(turn) * r, y + Math.sin(turn) * r);
    }
    ctx.fill();
  }

  #drawBrush(ctx, ink) {
    if (!this.brush || (!this.drawing && !this.keys.size)) return;
    const [x, y] = this.brush;
    const firm = this.ink.at(-1)?.firm ?? 1;
    const color = mix(this.palette.danger, ink.gold, firm);
    glow(ctx, x, y, 42, color, 0.9);
    flare(ctx, x, y, 17, ink.light ? ink.goldHot : "#ffffff", 1, this.time * 2);
    if (!this.reducedMotion && this.random() < 0.55) {
      const [sx, sy] = this.#toStage([x, y]);
      this.particles.push({
        x: sx,
        y: sy,
        vx: (this.random() - 0.5) * 90,
        vy: (this.random() - 0.5) * 90 - 20,
        age: 0,
        life: 0.55,
        size: 1.7,
        color,
        gravity: 60
      });
    }
  }

  #drawNodes(ctx, ink) {
    const { nodes } = this.sigil;
    ctx.font = font(this, 15);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    nodes.forEach(([x, y], i) => {
      const done = i < this.linked;
      const next = i === this.linked % nodes.length;
      if (next) glow(ctx, x, y, 40, ink.gold, 0.5 + 0.2 * Math.sin(this.time * 5));
      ctx.fillStyle = done ? ink.gold : metal(ctx, x - 17, y - 17, x + 17, y + 17, ink);
      ctx.beginPath();
      ctx.arc(x, y, 18, 0, TAU);
      ctx.fill();
      ctx.fillStyle = done ? mix(ink.gold, "#ffffff", 0.35) : this.palette.field;
      ctx.beginPath();
      ctx.arc(x, y, 14, 0, TAU);
      ctx.fill();
      if (i === this.focus) {
        ctx.strokeStyle = this.palette.bright;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(x, y, 22, 0, TAU);
        ctx.stroke();
      }
      ctx.fillStyle = done ? "#2a1c04" : this.palette.text;
      ctx.fillText(String(i + 1), x, y + 1);
    });
  }

  #drawResult(ctx, ink) {
    const { path, value } = this.sigil;
    const blend = this.phase === "done" ? 1 : easeOut((1 - this.rest / INTERLUDE) * 2.4);
    ctx.globalAlpha = 1 - blend * 0.85;
    ctx.drawImage(this.#inkLayer(ink), -SHEET.x, -SHEET.y, STAGE.w, STAGE.h);
    ctx.globalAlpha = 1;
    const color = value >= 0.4 ? ink.gold : this.palette.empty;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    this.#polyline(ctx, path);
    for (const [width, alpha] of [
      [26, 0.1],
      [15, 0.2],
      [6, 1]
    ]) {
      ctx.strokeStyle = fade(color, alpha * blend * (0.45 + 0.55 * value));
      ctx.lineWidth = width;
      ctx.stroke();
    }
    ctx.strokeStyle = fade(ink.light ? ink.goldHot : "#ffffff", blend * value * 0.9);
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  #drawMedals(ctx, ink) {
    this.sigils.forEach((sigil, i) => {
      const y = MEDALS.y + i * MEDALS.gap;
      const done = sigil.value !== null;
      const current = i === this.index && !done;
      const good = done && sigil.value >= 0.4;
      if (good) glow(ctx, MEDALS.x, y, 54, sigil.value > 0.8 ? ink.gold : ink.core, 0.35 + sigil.value * 0.35);
      else if (current) glow(ctx, MEDALS.x, y, 44, ink.core, 0.45);
      ctx.save();
      ctx.translate(MEDALS.x, y);
      ctx.scale(0.155, 0.155);
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.lineWidth = good || current ? 13 : 9;
      ctx.strokeStyle = done
        ? good
          ? sigil.value > 0.8
            ? ink.gold
            : ink.hot
          : this.palette.danger
        : current
          ? this.palette.text
          : fade(this.palette.text, 0.35);
      this.#polyline(ctx, sigil.path);
      ctx.stroke();
      ctx.restore();
    });
  }
}
