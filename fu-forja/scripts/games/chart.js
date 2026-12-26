// Cartografia Astral
import { clamp, seeded, t } from "../util.js";
import { Minigame, STAGE } from "./base.js";
import {
  Pulses,
  arrow,
  backdrop,
  bevel,
  easeInOut,
  fade,
  flare,
  font,
  gem,
  inks,
  layer,
  metal,
  mix,
  plate,
  polygon,
  stamp
} from "./kit.js";
import { TAU, disc, distance, point, runeRing, shine, sprite, toSegment, trace } from "./kit-b.js";

const MAP = { left: 30, top: 48, right: 730, bottom: 318 };
const CARD = { x: 22, y: 340, w: 148, h: 62, gap: 7 };
const GO = { x: 646, y: 340, w: 92, h: 62 };
const SAMPLES = 26;
const FLIGHT = 0.52;
const VORTEX = 17;

// desvio lateral de 0 a 1 do percurso, zero nas pontas
const SHAPES = {
  straight: () => 0,
  arc: k => Math.sin(k * Math.PI),
  wave: k => Math.sin(k * TAU) * 0.8,
  zigzag: k => (Math.abs(((k * 2 + 0.25) % 1) * 4 - 2) - 1) * Math.min(1, k * 8, (1 - k) * 8) * 0.7,
  hook: k => Math.sin(k * Math.PI) ** 2 * (0.5 + k) * 1.2
};
const HANDS = {
  physical: ["straight", "arc", "straight", "wave"],
  air: ["arc", "wave", "arc", "straight"],
  bolt: ["zigzag", "zigzag", "straight", "arc"],
  dark: ["hook", "hook", "arc", "straight"],
  earth: ["straight", "straight", "straight", "arc"],
  fire: ["hook", "arc", "straight", "zigzag"],
  ice: ["straight", "zigzag", "straight", "arc"],
  light: ["arc", "arc", "straight", "straight"],
  poison: ["wave", "wave", "hook", "straight"]
};
const EXTRA_STEPS = 2;
// brisk: segundos por lance com nota de tempo cheia, slack: em quantas vezes isso ela zera.
// Em limit segundos o núcleo pousa onde estiver; a velocidade pesa forte na nota final (0 Centelha .. 7 Apoteose).
const CLOCK = {
  brisk: [1.85, 1.65, 1.55, 1.45, 1.35, 1.28, 1.2, 1.12],
  slack: 2.35,
  limit: [31, 27, 24, 21, 18.5, 16.5, 14.5, 13]
};
const PAY = { arrive: 34, precision: 28, time: 38, step: 9 };
// fendas que mudam de lugar a cada lance (triangulares nos níveis altos)
const WALKERS = [0, 1, 2, 3, 4, 5, 6, 7];
const STRIDE = 36;

export class Chart extends Minigame {
  static id = "chart";
  static attribute = "ins";
  static icon = "fa-solid fa-compass-drafting";

  setup() {
    const { step, core, accessible } = this;
    const lvl = Math.min(this.level, CLOCK.limit.length - 1);
    this.unrest = core.instability * (1 - step.wlp * 0.28);
    this.grinds = step.dex >= 1 ? [1, 0.75, 0.5] : [1, 0.5];
    this.flightPace = FLIGHT * (1 - step.dex * 0.08);
    this.heart = (accessible ? 16 : Math.max(5.5, 8.6 - this.level * 0.42)) + step.wlp * 1.4;
    this.rim = (accessible ? 60 : Math.max(22, 35 - this.level * 1.7)) + step.wlp * 3.2;
    this.lives = 2 + step.mig + (accessible ? 1 : 0);
    this.scar = Math.max(3, 11 - step.mig * 2.5);
    this.swell = ((accessible || this.level === 0 ? 0 : 0.75 + this.level * 0.42) + this.unrest * 5.2) * (1 - step.wlp * 0.15);
    this.clock = 0;
    this.moves = 0;
    this.landedAt = -9;
    this.wounds = 0;
    this.choice = null;
    this.hover = null;
    this.flight = null;
    this.seen = new Map();
    this.trail = [];
    this.pulses = new Pulses();
    this.#chart();
    this.limit = this.par + EXTRA_STEPS + (this.accessible ? 2 : 0);
    this.leftTotal = accessible ? Infinity : CLOCK.limit[lvl] + step.ins * 2.4;
    this.left = this.leftTotal;
    this.brisk = CLOCK.brisk[lvl] * this.par + step.ins * 0.95;
  }

  // a rota sorteada já é uma solução
  #chart() {
    for (;;) {
      this.vectors = this.#hand();
      this.start = point(86 + this.random() * 40, 110 + this.random() * 150);
      this.at = { ...this.start };
      this.rifts = [];
      this.vortex = null;
      const route = this.#route();
      if (!route) continue;
      this.goal = route.end;
      this.route = route.moves;
      this.#scatter(route);
      this.#openVortex();
      this.solution = this.solve(this.start, 0, this.route.length);
      this.par = this.solution.length;
      if (this.par >= 4) return;
    }
  }

  #hand() {
    const shapes = HANDS[this.core.element] ?? HANDS.physical;
    const flip = this.random() < 0.5 ? 1 : -1;
    return [-12, -58, 52, this.random() < 0.5 ? -98 : 96].map((degrees, i) => {
      const angle = ((degrees * (i ? flip : 1) + (this.random() - 0.5) * 22) * Math.PI) / 180;
      const length = [178, 142, 142, 104][i] + (this.random() - 0.5) * 34;
      const bend = (this.random() < 0.5 ? 1 : -1) * (26 + this.random() * 16) * (length / 150);
      const shape = shapes[i];
      const points = Array.from({ length: SAMPLES + 1 }, (_, k) => {
        const [along, off] = [(k / SAMPLES) * length, SHAPES[shape](k / SAMPLES) * bend];
        return point(Math.cos(angle) * along - Math.sin(angle) * off, Math.sin(angle) * along + Math.cos(angle) * off);
      });
      return { shape, points };
    });
  }

  path(from, { vector, grind }) {
    const whole = grind * SAMPLES;
    const { points } = this.vectors[vector];
    const last = Math.floor(whole);
    const out = points.slice(0, last + 1);
    if (whole > last) out.push(point((points[last].x + points[last + 1].x) / 2, (points[last].y + points[last + 1].y) / 2));
    return out.map(p => point(from.x + p.x, from.y + p.y));
  }

  get options() {
    return this.vectors.flatMap((_, vector) => this.grinds.map(grind => ({ vector, grind })));
  }

  #inside(p) {
    return p.x >= MAP.left && p.x <= MAP.right && p.y >= MAP.top && p.y <= MAP.bottom;
  }

  // onde a fenda está no lance turn
  #spot(rift, turn) {
    if (rift.loop) {
      const n = rift.loop.length;
      return rift.loop[((Math.max(0, turn) % n) + n) % n];
    }
    if (!rift.walk) return rift;
    const step = Math.max(0, turn) % 2;
    return point(rift.x + rift.walk.x * step, rift.y + rift.walk.y * step);
  }

  #spotsOf(rift) {
    if (rift.loop) return rift.loop;
    return rift.walk ? [rift, this.#spot(rift, 1)] : [rift];
  }

  #radius(rift, turn) {
    return rift.r + this.swell * turn;
  }

  simulate(from, option, turn) {
    const points = this.path(from, option);
    if (!points.every(p => this.#inside(p))) return { points, end: from, hit: "edge" };
    const rifts = this.rifts.map(rift => ({ ...this.#spot(rift, turn), r: this.#radius(rift, turn) }));
    for (let i = 1; i < points.length; i++) {
      if (rifts.some(rift => toSegment(rift, points[i - 1], points[i]).d < rift.r))
        return { points: points.slice(0, i + 1), end: from, hit: "rift" };
      if (this.vortex && distance(points[i], this.vortex.from) < VORTEX)
        return { points: points.slice(0, i + 1), end: this.vortex.to, hit: "vortex" };
    }
    return { points, end: points.at(-1), hit: null };
  }

  // cache da simulação até o próximo lance, a prévia chama isso todo quadro
  #foresee(option, then = null) {
    const key = `${option.vector}/${option.grind}/${then ? `${then.vector}/${then.grind}` : ""}`;
    if (!this.seen.has(key))
      this.seen.set(
        key,
        then ? this.simulate(this.#foresee(option).end, then, this.moves + 1) : this.simulate(this.at, option, this.moves)
      );
    return this.seen.get(key);
  }

  // menor sequência que chega no centro
  solve(from, turn, depth) {
    for (let limit = 1; limit <= depth; limit++) {
      const found = this.#search(from, turn, limit);
      if (found) return found;
    }
    return null;
  }

  #search(from, turn, left) {
    if (distance(from, this.goal) > left * 215 && !this.vortex) return null;
    for (const option of this.options) {
      const { end, hit } = this.simulate(from, option, turn);
      if (hit === "edge" || hit === "rift") continue;
      if (distance(end, this.goal) <= this.heart) return [option];
      const rest = left > 1 ? this.#search(end, turn + 1, left - 1) : null;
      if (rest) return [option, ...rest];
    }
    return null;
  }

  #route() {
    const length = 4 + (this.random() < (this.accessible ? 0.35 : Math.min(0.92, 0.28 + this.level * 0.14)) ? 1 : 0);
    const moves = [];
    const trail = [];
    let at = this.start;
    for (let i = 0; i < length; i++) {
      const open = this.options.filter(option => this.simulate(at, option, i).hit === null);
      if (!open.length) return null;
      const option = open[Math.floor(this.random() * open.length)];
      const { points, end } = this.simulate(at, option, i);
      moves.push(option);
      trail.push(points);
      at = end;
    }
    const roomy = at.x > 470 && at.x < MAP.right - 46 && at.y > MAP.top + 44 && at.y < MAP.bottom - 44;
    // pelo menos 3 vetores diferentes e um moído
    const varied = new Set(moves.map(move => move.vector)).size >= 3 && moves.some(move => move.grind < 1);
    return roomy && varied ? { moves, trail, end: at } : null;
  }

  // de preferência em cima dos atalhos
  #scatter({ moves, trail }) {
    const decoys = [];
    for (let i = 0; i < 6; i++) {
      let at = this.start;
      for (const move of moves.toSorted(() => this.random() - 0.5)) {
        const points = this.path(at, move);
        decoys.push(...points.filter((_, k) => k % 6 === 3));
        at = points.at(-1);
      }
    }
    const count =
      3 + (this.accessible ? 0 : Math.ceil(this.level * 0.8)) + Math.round(this.unrest * 5) + (this.core.element === "earth" ? 1 : 0);
    const walkers = this.accessible ? 0 : WALKERS[Math.min(this.level, WALKERS.length - 1)];
    const triangles = this.accessible || this.level < 4 ? 0 : Math.min(3, this.level - 3);
    for (let tries = 0; tries < 280 && this.rifts.length < count; tries++) {
      const seedling =
        this.random() < 0.62
          ? decoys[Math.floor(this.random() * decoys.length)]
          : point(170 + this.random() * 520, MAP.top + 20 + this.random() * 250);
      const rift = {
        x: seedling.x + (this.random() - 0.5) * 16,
        y: seedling.y + (this.random() - 0.5) * 16,
        r: 20 + this.random() * 14,
        seed: this.random() * 99
      };
      if (this.rifts.length < triangles) {
        const a0 = this.random() * TAU;
        const p1 = point(rift.x + Math.cos(a0) * STRIDE, rift.y + Math.sin(a0) * STRIDE);
        const p2 = point(rift.x + Math.cos(a0 + TAU / 3) * STRIDE, rift.y + Math.sin(a0 + TAU / 3) * STRIDE);
        rift.loop = [point(rift.x, rift.y), p1, p2];
        if (!rift.loop.every(p => this.#inside(p))) continue;
      } else if (this.rifts.length < walkers) {
        const way = this.random() * TAU;
        rift.walk = point(Math.cos(way) * STRIDE, Math.sin(way) * STRIDE);
        if (!this.#inside(this.#spot(rift, 1))) continue;
      }
      if (this.#inside(rift) && rift.y - rift.r > MAP.top - 8 && rift.y + rift.r < MAP.bottom + 8 && this.#clear(rift, trail))
        this.rifts.push(rift);
    }
  }

  #clear(rift, trail) {
    const room = this.#radius(rift, trail.length) + 7;
    const free = trail.every((points, turn) => {
      const spot = this.#spot(rift, turn);
      return points.every((p, i) => !i || toSegment(spot, points[i - 1], p).d > room);
    });
    const spots = this.#spotsOf(rift);
    return (
      free &&
      spots.every(
        spot =>
          distance(spot, this.start) > rift.r + 46 &&
          distance(spot, this.goal) > this.rim + rift.r - 4 &&
          this.rifts.every(other => this.#spotsOf(other).every(os => distance(os, spot) > other.r + rift.r + 10))
      )
    );
  }

  // a saída fica a um lance do alvo
  #openVortex() {
    const free = (p, pad) =>
      this.#inside(p) && this.rifts.every(rift => this.#spotsOf(rift).every(os => distance(os, p) > this.#radius(rift, 4) + pad));
    const route = this.#trailOf(this.route);
    for (let tries = 0; tries < 80; tries++) {
      const option = this.options[Math.floor(this.random() * this.options.length)];
      const shift = this.path(point(0, 0), option).at(-1);
      const to = point(this.goal.x - shift.x, this.goal.y - shift.y);
      const from = point(170 + this.random() * 260, MAP.top + 24 + this.random() * 236);
      if (
        route.some(p => distance(p, from) <= VORTEX + 9) ||
        !free(from, 26) ||
        !free(to, 24) ||
        distance(from, to) < 190 ||
        distance(from, this.start) < 90
      )
        continue;
      if (distance(to, this.goal) < this.rim + 22 || to.y < MAP.top + 18 || this.simulate(to, option, 4).hit) continue;
      this.vortex = { from, to };
      return;
    }
  }

  #trailOf(moves) {
    let at = this.start;
    return moves.flatMap(move => {
      const points = this.path(at, move);
      at = points.at(-1);
      return points;
    });
  }

  update(dt) {
    this.clock += dt;
    const before = this.left;
    this.left -= dt;
    if (before > 6 && this.left <= 6) this.sound?.play("warn");
    // acabou o tempo: pousa onde estiver, mas o lance que já saiu termina
    if (this.left <= 0 && !this.flight) return this.#settle();
    if (!this.flight) return;
    this.flight.k += dt / this.flight.seconds;
    if (this.flight.k >= 1) this.#land();
  }

  #launch() {
    if (this.flight || !this.choice) return;
    const result = this.#foresee(this.choice);
    if (result.hit === "edge") {
      this.refused = this.clock;
      return this.sound?.play("miss");
    }
    this.flight = {
      ...result,
      k: 0,
      seconds: this.reducedMotion
        ? 0.25
        : this.flightPace * (0.45 + this.choice.grind * 0.55) * (result.points.length / (this.choice.grind * SAMPLES + 1))
    };
    this.hover = null;
    this.sound?.play("good", { combo: this.moves * 2 });
  }

  #land() {
    const { points, end, hit } = this.flight;
    const last = points.at(-1);
    this.flight = null;
    this.seen.clear();
    this.moves++;
    this.landedAt = this.clock;
    if (hit === "rift" && this.forgive()) {
      // com escudo atravessa a fenda
      const whole = this.path(this.at, this.choice);
      this.trail.push(whole);
      this.at = whole.at(-1);
    } else if (hit === "rift") this.#wound(last);
    else {
      this.trail.push(points);
      this.at = { ...end };
      if (hit === "vortex") this.#warp(last);
    }
    this.choice = null;
    const off = distance(this.at, this.goal);
    if (off <= this.heart) this.#settle();
    else if (this.wounds > this.lives) this.finish(Math.min(35, this.score()));
    else if (this.moves >= this.limit) this.#settle();
    else if (!hit) {
      this.sound?.play("tap");
      this.pulses.add("ring", this.at.x, this.at.y, { r: 34, color: inks(this).gold, width: 3 });
    }
  }

  #wound(at) {
    this.wounds++;
    this.sound?.play("miss");
    this.hit({ freeze: 0.08, shake: 11 });
    this.pulses.add("ring", at.x, at.y, { r: 90, color: this.palette.danger, width: 7 });
    this.burst(at.x, at.y, { color: "#ff6a4a", count: 28, speed: 260 });
  }

  #warp(mouth) {
    const ink = inks(this);
    this.sound?.play("fabula");
    this.pulses.add("ring", mouth.x, mouth.y, { r: 60, color: ink.core, width: 5 });
    this.pulses.add("ring", this.at.x, this.at.y, { r: 80, color: ink.gold, width: 5, delay: 0.12 });
    this.pulses.add("flare", this.at.x, this.at.y, { r: 80, color: ink.gold, delay: 0.12 });
    this.burst(this.at.x, this.at.y, { count: 24, speed: 220 });
  }

  #settle() {
    const { x, y } = this.at;
    const off = distance(this.at, this.goal);
    const ink = inks(this);
    if (off <= this.rim) {
      this.sound?.play("win");
      this.hit({ freeze: 0.06, shake: 4 });
      this.bloom = this.clock;
      this.pulses.add("flare", this.goal.x, this.goal.y, { r: 170, color: ink.gold, life: 0.55 });
      this.pulses.add("ring", this.goal.x, this.goal.y, { r: 140, color: ink.gold, width: 8, life: 0.55 });
      this.burst(x, y, { color: ink.gold, count: 46, speed: 320 });
    } else this.sound?.play("lose");
    this.finish(this.score());
  }

  score() {
    const off = distance(this.at, this.goal);
    if (off > this.rim) return 34 * clamp(1 - (off - this.rim) / (distance(this.start, this.goal) - this.rim), 0, 1);
    const precision = 1 - clamp((off - this.heart) / (this.rim - this.heart), 0, 1);
    const haste = this.accessible ? 1 : clamp((CLOCK.slack - this.clock / this.brisk) / (CLOCK.slack - 1), 0, 1);
    const extra = Math.max(0, this.moves - this.par) * PAY.step + this.wounds * this.scar;
    return clamp(PAY.arrive + PAY.precision * precision + PAY.time * haste - extra, 40, 100);
  }

  // longe do alvo só encerra se não tiver mais lance possível
  get #ready() {
    return !this.flight && (distance(this.at, this.goal) <= this.rim || this.options.every(option => this.#foresee(option).hit === "edge"));
  }

  #zoneAt(p) {
    if (p.y < CARD.y || p.y > CARD.y + CARD.h) return null;
    const vector = Math.floor((p.x - CARD.x) / (CARD.w + CARD.gap));
    const inner = p.x - CARD.x - vector * (CARD.w + CARD.gap);
    if (vector < 0 || vector >= this.vectors.length || inner > CARD.w) return null;
    return { vector, grind: this.grinds[Math.min(this.grinds.length - 1, Math.floor((inner / CARD.w) * this.grinds.length))] };
  }

  onPointer(type, p) {
    const zone = this.#zoneAt(p);
    if (type === "move") this.hover = zone;
    if (type !== "down" || this.flight) return;
    if (zone) {
      if (this.#same(zone, this.choice)) return this.#launch();
      this.choice = zone;
      this.sound?.play("tap");
    } else if (p.x > GO.x && p.y > GO.y) this.choice ? this.#launch() : this.#ready && this.#settle();
    // clicar no ponto de chegada também lança
    else if (this.choice && distance(p, this.path(this.at, this.choice).at(-1)) < 26) this.#launch();
  }

  #same(a, b) {
    return a?.vector === b?.vector && a?.grind === b?.grind;
  }

  #pick(vector, grind) {
    if (this.flight) return;
    this.hover = null;
    this.choice = { vector: (vector + this.vectors.length) % this.vectors.length, grind };
    this.sound?.play("tap");
  }

  #regrind(step) {
    const { vector = 0, grind = 1 } = this.choice ?? {};
    const at = (this.grinds.indexOf(grind) + step + this.grinds.length) % this.grinds.length;
    this.#pick(vector, this.grinds[at]);
  }

  onKey(code, down) {
    const digit = /^(?:Digit|Numpad)([1-4])$/.exec(code)?.[1];
    const { vector = -1, grind = 1 } = this.choice ?? {};
    const acts = {
      ArrowRight: () => this.#pick(vector + 1, grind),
      KeyD: () => this.#pick(vector + 1, grind),
      ArrowLeft: () => this.#pick(Math.max(vector, 0) - 1, grind),
      KeyA: () => this.#pick(Math.max(vector, 0) - 1, grind),
      ArrowUp: () => this.#regrind(-1),
      KeyW: () => this.#regrind(-1),
      ArrowDown: () => this.#regrind(1),
      KeyS: () => this.#regrind(1),
      Space: () => this.#launch(),
      Enter: () => this.#launch(),
      KeyP: () => this.#ready && this.#settle()
    };
    if (!digit && !acts[code]) return false;
    if (!down) return true;
    if (!digit) acts[code]();
    else if (Number(digit) - 1 === vector) this.#regrind(1);
    else this.#pick(Number(digit) - 1, 1);
    return true;
  }

  controls() {
    return [
      { id: "next", label: "FUF.Game.chart.next", icon: "fa-solid fa-route" },
      { id: "grind", label: "FUF.Game.chart.grind", icon: "fa-solid fa-mortar-pestle" },
      { id: "go", label: "FUF.Game.chart.go", icon: "fa-solid fa-paper-plane" },
      { id: "land", label: "FUF.Game.chart.land", icon: "fa-solid fa-anchor" }
    ];
  }

  onControl(id, down = true) {
    if (!down) return;
    if (id === "next") this.#pick((this.choice?.vector ?? -1) + 1, this.choice?.grind ?? 1);
    else if (id === "grind") this.#regrind(1);
    else if (id === "go") this.#launch();
    else if (this.#ready) this.#settle();
  }

  status() {
    return {
      progress: clamp(1 - distance(this.at, this.goal) / distance(this.start, this.goal), 0, 1),
      ...(this.accessible ? {} : { timeLeft: Math.max(0, this.left) }),
      label: t("FUF.Game.chart.steps", { value: this.moves, par: this.par })
    };
  }

  draw(ctx) {
    const ink = inks(this);
    stamp(
      ctx,
      layer(this, "sky", c => this.#paintSky(c, ink))
    );
    this.#drawGoal(ctx, ink);
    if (this.vortex) this.#drawVortex(ctx, ink);
    for (const rift of this.rifts) this.#drawRift(ctx, rift, ink);
    this.#drawTrail(ctx, ink);
    if (!this.flight && this.phase !== "done") this.#drawPreview(ctx, ink);
    this.#drawCore(ctx, ink);
    this.#drawSteps(ctx, ink);
    if (!this.accessible) this.#drawClockBar(ctx, ink);
    this.vectors.forEach((_, i) => this.#drawCard(ctx, i, ink));
    this.#drawGo(ctx, ink);
    this.pulses.draw(ctx);
  }

  #paintSky(ctx, ink) {
    backdrop(ctx, this, { x: this.goal.x, y: this.goal.y, r: 92 });
    const random = seeded(this.seed ^ 0x2b7e);
    for (let i = 0; i < 9; i++) {
      const [x, y, r] = [random() * STAGE.w, random() * 340, 70 + random() * 110];
      const cloud = ctx.createRadialGradient(x, y, 0, x, y, r);
      const tint = i % 2 ? this.element.color : this.palette.accent;
      cloud.addColorStop(0, fade(tint, ink.light ? 0.13 : 0.15));
      cloud.addColorStop(1, fade(tint, 0));
      ctx.fillStyle = cloud;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.strokeStyle = fade(ink.metal, 0.2);
    ctx.lineWidth = 1;
    for (let r = 90; r < 720; r += 90) {
      disc(ctx, this.start.x, this.start.y, r);
      ctx.stroke();
    }
    for (let i = 0; i < 6; i++) this.#paintConstellation(ctx, random, ink);
    ctx.strokeStyle = fade(ink.metal, 0.6);
    ctx.lineWidth = 1;
    runeRing(ctx, this.start.x, this.start.y, 32, 10, 4);
    const shelf = ctx.createLinearGradient(0, 322, 0, 420);
    shelf.addColorStop(0, fade(this.palette.field, 0));
    shelf.addColorStop(0.3, fade(ink.light ? this.palette.panel : this.palette.field, 0.9));
    shelf.addColorStop(1, ink.light ? this.palette.panel : this.palette.field);
    ctx.fillStyle = shelf;
    ctx.fillRect(10, 322, 740, 88);
  }

  #paintConstellation(ctx, random, ink) {
    let at = point(60 + random() * 640, 40 + random() * 250);
    const stars = Array.from(
      { length: 4 + Math.floor(random() * 3) },
      () => (at = point(at.x + (random() - 0.4) * 80, clamp(at.y + (random() - 0.5) * 80, 30, 310)))
    );
    trace(ctx, stars);
    ctx.strokeStyle = fade(ink.light ? ink.metalDark : this.palette.text, 0.16);
    ctx.lineWidth = 1;
    ctx.stroke();
    for (const star of stars) flare(ctx, star.x, star.y, 4 + random() * 4, ink.light ? ink.metalDark : this.palette.text, 0.5);
  }

  #drawGoal(ctx, ink) {
    const { x, y } = this.goal;
    const lit = this.bloom !== undefined;
    shine(ctx, this, x, y, this.rim * 1.9, ink.gold, 0.4 + Math.sin(this.clock * 2) * 0.08 + (lit ? 0.5 : 0));
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = fade(ink.gold, 0.13);
    disc(ctx, 0, 0, this.rim);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = ink.gold;
    ctx.setLineDash([9, 6]);
    ctx.lineDashOffset = -this.clock * 9;
    disc(ctx, 0, 0, this.rim);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineWidth = 1;
    disc(ctx, 0, 0, (this.rim + this.heart) / 2);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.fillStyle = fade(ink.gold, 0.34);
    disc(ctx, 0, 0, this.heart);
    ctx.fill();
    ctx.stroke();
    const stars = Array.from({ length: 7 }, (_, i) => {
      const angle = (i / 7) * TAU - Math.PI / 2;
      const r = i % 2 ? this.rim * 0.56 : this.rim * 0.9;
      return point(Math.cos(angle) * r, Math.sin(angle) * r);
    });
    trace(ctx, stars, true);
    ctx.strokeStyle = fade(ink.goldHot, lit ? 1 : 0.55);
    ctx.lineWidth = lit ? 2.4 : 1.2;
    ctx.stroke();
    stars.forEach((star, i) => flare(ctx, star.x, star.y, 9 + Math.sin(this.clock * 3 + i) * 2 + (lit ? 7 : 0), ink.goldHot, 1));
    flare(ctx, 0, 0, 20 + Math.sin(this.clock * 2.4) * 3, ink.goldHot, 1, this.clock * 0.3);
    ctx.restore();
  }

  #drawVortex(ctx, ink) {
    const { from, to } = this.vortex;
    ctx.save();
    ctx.strokeStyle = fade(ink.core, 0.5);
    ctx.lineWidth = 1.4;
    ctx.setLineDash([2, 8]);
    ctx.lineDashOffset = -this.clock * 22;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.quadraticCurveTo((from.x + to.x) / 2, Math.min(from.y, to.y) - 60, to.x, to.y);
    ctx.stroke();
    ctx.restore();
    for (const [p, way, r] of [
      [from, 1, VORTEX + 5],
      [to, -1, VORTEX - 2]
    ]) {
      shine(ctx, this, p.x, p.y, r * 2.2, this.element.color, 0.8);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.fillStyle = ink.light ? mix(this.element.color, "#101020", 0.55) : "#04040c";
      disc(ctx, 0, 0, r * 0.62);
      ctx.fill();
      ctx.rotate(this.clock * 2.4 * way);
      ctx.lineCap = "round";
      ctx.strokeStyle = ink.light ? ink.hot : this.element.glow;
      for (let arm = 0; arm < 3; arm++) {
        ctx.beginPath();
        for (let k = 0; k <= 12; k++) {
          const angle = (arm / 3) * TAU + way * (k / 12) * 2.6;
          const reach = r * (0.25 + (k / 12) * 0.85);
          ctx.lineTo(Math.cos(angle) * reach, Math.sin(angle) * reach);
        }
        ctx.lineWidth = 2.6;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // mostra pra onde a fenda vai no próximo lance
  #drawStride(ctx, at, next, r, ink) {
    ctx.save();
    ctx.strokeStyle = fade(ink.light ? "#c2280e" : "#ff6a48", 0.55);
    ctx.lineWidth = 1.4;
    ctx.setLineDash([2, 6]);
    disc(ctx, next.x, next.y, r);
    ctx.stroke();
    ctx.setLineDash([]);
    const angle = Math.atan2(next.y - at.y, next.x - at.x);
    ctx.translate((at.x + next.x) / 2 + Math.cos(angle) * r * 0.9, (at.y + next.y) / 2 + Math.sin(angle) * r * 0.9);
    ctx.rotate(angle);
    ctx.fillStyle = ctx.strokeStyle;
    ctx.beginPath();
    for (const [x, y] of [
      [7, 0],
      [-3, -5],
      [-3, 5]
    ])
      ctx.lineTo(x, y);
    ctx.fill();
    ctx.restore();
  }

  // o aro pontilhado é o raio real de colisão
  #drawRift(ctx, rift, ink) {
    const r = this.#radius(rift, this.moves);
    const slide = this.reducedMotion ? 1 : easeInOut((this.clock - this.landedAt) * 3);
    const [old, now] = [this.#spot(rift, this.moves - 1), this.#spot(rift, this.moves)];
    const at = point(old.x + (now.x - old.x) * slide, old.y + (now.y - old.y) * slide);
    if (rift.walk || rift.loop) this.#drawStride(ctx, at, this.#spot(rift, this.moves + 1), this.#radius(rift, this.moves + 1), ink);
    shine(ctx, this, at.x, at.y, r * 1.7, "#ff3a20", 0.5 + Math.sin(this.clock * 3 + rift.seed) * 0.12);
    ctx.save();
    ctx.translate(at.x, at.y);
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * TAU + rift.seed;
      const spike = i % 2 ? 0.4 + Math.sin(rift.seed * 7 + i * 5) * 0.1 : 0.82 + Math.sin(rift.seed * 3 + i * 9 + this.clock * 2) * 0.12;
      ctx.lineTo(Math.cos(angle) * r * spike, Math.sin(angle) * r * spike);
    }
    ctx.closePath();
    ctx.fillStyle = "#14040a";
    ctx.fill();
    ctx.strokeStyle = ink.light ? "#c2280e" : "#ff6a48";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = fade(ink.light ? "#8c1206" : "#ffb09a", 0.8);
    ctx.lineWidth = 1.2;
    ctx.setLineDash([3, 5]);
    disc(ctx, 0, 0, r);
    ctx.stroke();
    ctx.restore();
  }

  #drawTrail(ctx, ink) {
    ctx.save();
    ctx.lineCap = ctx.lineJoin = "round";
    const flown = this.flight
      ? this.flight.points.slice(0, Math.max(1, Math.ceil(easeInOut(this.flight.k) * this.flight.points.length)))
      : [];
    for (const points of [...this.trail, flown]) {
      if (points.length < 2) continue;
      for (const [color, width] of [
        [fade(this.element.color, 0.35), 8],
        [ink.light ? ink.hot : this.element.glow, 2.4]
      ]) {
        trace(ctx, points);
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.stroke();
      }
    }
    for (const [start] of this.trail) flare(ctx, start.x, start.y, 11, ink.goldHot, 1);
    ctx.restore();
  }

  #drawPreview(ctx, ink) {
    const shown = this.hover ?? this.choice;
    for (const option of this.options) if (!this.#same(option, shown)) this.#drawGhost(ctx, option);
    if (!shown) return;
    const { points, end, hit } = this.#foresee(shown);
    const bad = hit === "rift" || hit === "edge";
    const color = bad ? this.palette.danger : ink.gold;
    ctx.save();
    ctx.lineCap = ctx.lineJoin = "round";
    if (hit === "edge") ctx.globalAlpha = 0.6;
    trace(ctx, points);
    ctx.strokeStyle = fade(this.palette.field, 0.75);
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = 3.4;
    ctx.setLineDash([10, 7]);
    ctx.lineDashOffset = -this.clock * 34;
    ctx.stroke();
    ctx.setLineDash([]);
    const tip = points.at(-1);
    if (bad) this.#drawCross(ctx, tip);
    else this.#drawLanding(ctx, end, color, ink);
    ctx.restore();
    if (!bad) this.#drawForesight(ctx, shown, ink);
  }

  #drawLanding(ctx, end, color, ink) {
    shine(ctx, this, end.x, end.y, 28, color, 0.8);
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = color;
    disc(ctx, end.x, end.y, 11 + Math.sin(this.clock * 5) * 1.5);
    ctx.stroke();
    ctx.fillStyle = ink.light ? ink.goldHot : "#ffffff";
    disc(ctx, end.x, end.y, 3.4);
    ctx.fill();
  }

  #drawCross(ctx, { x, y }) {
    ctx.strokeStyle = this.palette.danger;
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (const side of [-1, 1]) {
      ctx.moveTo(x - 8, y - 8 * side);
      ctx.lineTo(x + 8, y + 8 * side);
    }
    ctx.stroke();
  }

  #drawGhost(ctx, option) {
    const { points, end, hit } = this.#foresee(option);
    if (hit === "edge") return;
    ctx.save();
    ctx.globalAlpha = option.grind === 1 ? 0.5 : 0.75;
    ctx.fillStyle = ctx.strokeStyle = hit === "rift" ? this.palette.danger : this.palette.text;
    if (option.grind === 1 && this.accessible) {
      ctx.lineWidth = 1.3;
      ctx.setLineDash([2, 6]);
      trace(ctx, points);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    const tip = hit === "rift" ? points.at(-1) : end;
    disc(ctx, tip.x, tip.y, option.grind === 1 ? 3.6 : 2.6);
    ctx.fill();
    ctx.restore();
  }

  #drawForesight(ctx, chosen, ink) {
    if (this.step.ins < 1 && !this.accessible) return;
    ctx.fillStyle = fade(ink.gold, 0.8);
    for (const option of this.options) {
      if (option.grind < 1 && this.step.ins < 2 && !this.accessible) continue;
      const { end, hit } = this.#foresee(chosen, option);
      if (hit === "edge" || hit === "rift") continue;
      disc(ctx, end.x, end.y, 2.6);
      ctx.fill();
    }
  }

  #drawCore(ctx, ink) {
    let p = this.at;
    let grow = 1;
    if (this.flight) {
      const at = easeInOut(this.flight.k) * (this.flight.points.length - 1);
      const [a, b] = [this.flight.points[Math.floor(at)], this.flight.points[Math.ceil(at)]];
      p = point(a.x + (b.x - a.x) * (at % 1), a.y + (b.y - a.y) * (at % 1));
      if (this.flight.hit === "vortex") grow = clamp((1 - this.flight.k) * 6, 0.1, 1);
    } else p = point(p.x, p.y + Math.sin(this.clock * 2.4) * 2);
    shine(ctx, this, p.x, p.y, 44, this.element.color, 1);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(grow, grow);
    ctx.strokeStyle = ink.gold;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, 21, 8, this.clock * 0.8, 0, TAU);
    ctx.stroke();
    gem(ctx, 0, 0, 15, this.element, 1);
    ctx.restore();
  }

  // barra de tempo com marca dourada do ritmo mítico
  #drawClockBar(ctx, ink) {
    const [x, y, w, h] = [42, 16, 176, 8];
    const ratio = clamp(this.left / this.leftTotal, 0, 1);
    const briskAt = clamp((this.leftTotal - this.brisk) / this.leftTotal, 0, 1);
    ctx.save();
    ctx.fillStyle = fade(ink.well, 0.85);
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 4);
    ctx.fill();
    ctx.fillStyle = this.left < 5 ? this.palette.danger : this.clock <= this.brisk ? ink.gold : ink.core;
    ctx.beginPath();
    ctx.roundRect(x, y, w * ratio, h, 4);
    ctx.fill();
    ctx.strokeStyle = ink.metal;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 4);
    ctx.stroke();
    // marca do tempo de nota cheia (Mítico)
    const mx = x + w * briskAt;
    ctx.strokeStyle = ink.light ? ink.goldHot : "#ffffff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(mx, y - 3);
    ctx.lineTo(mx, y + h + 3);
    ctx.stroke();
    ctx.restore();
  }

  #drawSteps(ctx, ink) {
    const gap = 20;
    const left = STAGE.w / 2 - ((this.limit - 1) * gap) / 2;
    for (let i = 0; i < this.limit; i++) {
      const used = i < this.moves;
      const r = i < this.par ? 7.5 : 5;
      ctx.beginPath();
      for (const [x, y] of [
        [0, -r],
        [r, 0],
        [0, r],
        [-r, 0]
      ])
        ctx.lineTo(left + i * gap + x, 26 + y);
      ctx.closePath();
      ctx.fillStyle = used ? (i < this.par ? ink.gold : this.palette.danger) : ink.well;
      ctx.fill();
      ctx.strokeStyle = i < this.par ? ink.gold : ink.metal;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  #cardSprite(ink) {
    return sprite(this, "card", CARD.w, CARD.h, c =>
      plate(c, 1, 1, CARD.w - 2, CARD.h - 2, ink, {
        cut: 9,
        width: 3.5,
        fill: ink.light ? this.palette.field : mix(this.palette.panel, ink.well, 0.45)
      })
    );
  }

  #drawCard(ctx, index, ink) {
    const x = CARD.x + index * (CARD.w + CARD.gap);
    const wide = CARD.w / this.grinds.length;
    ctx.drawImage(this.#cardSprite(ink), x, CARD.y, CARD.w, CARD.h);
    this.grinds.forEach((grind, k) => {
      const option = { vector: index, grind };
      const chosen = this.#same(option, this.choice);
      const [left, mid] = [x + k * wide, x + (k + 0.5) * wide];
      if (chosen || this.#same(option, this.hover)) {
        bevel(ctx, left + 5, CARD.y + 5, wide - 10, CARD.h - 10, 6);
        ctx.fillStyle = fade(ink.gold, chosen ? 0.26 : 0.12);
        ctx.fill();
        ctx.strokeStyle = fade(ink.gold, chosen ? 1 : 0.5);
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
      const blocked = !this.flight && this.#foresee(option).hit === "edge";
      this.#drawIcon(
        ctx,
        index,
        grind,
        mid - (this.grinds.length > 2 ? 3 : 7),
        CARD.y + CARD.h / 2 - (this.grinds.length > 2 ? 4 : 0),
        blocked,
        ink
      );
      ctx.font = font(this, 13);
      ctx.textAlign = "right";
      ctx.textBaseline = "alphabetic";
      ctx.fillStyle = blocked ? fade(this.palette.soft, 0.55) : chosen ? ink.goldHot : this.palette.soft;
      if (grind < 1) ctx.fillText({ 0.75: "¾", 0.5: "½" }[grind], left + wide - 9, CARD.y + CARD.h - 10);
    });
    polygon(ctx, x + 18, CARD.y + 1, 10, 4);
    ctx.fillStyle = ink.metalDark;
    ctx.fill();
    ctx.strokeStyle = ink.metalLight;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.font = font(this, 11);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    ctx.fillText(String(index + 1), x + 18, CARD.y + 1.5);
  }

  #drawIcon(ctx, index, grind, x, y, blocked, ink) {
    const { points } = this.vectors[index];
    const [xs, ys] = [points.map(p => p.x), points.map(p => p.y)];
    const [w, h] = [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
    const k = Math.min((this.grinds.length > 2 ? 24 : 40) / w, (this.grinds.length > 2 ? 28 : 34) / h, 0.32);
    const shift = point(x - ((Math.max(...xs) + Math.min(...xs)) / 2) * k, y - ((Math.max(...ys) + Math.min(...ys)) / 2) * k);
    const spots = points.map(p => point(shift.x + p.x * k, shift.y + p.y * k));
    const cut = Math.round(grind * SAMPLES);
    ctx.lineCap = ctx.lineJoin = "round";
    if (grind < 1) {
      trace(ctx, spots.slice(cut));
      ctx.strokeStyle = fade(this.palette.soft, 0.35);
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    const color = blocked ? fade(this.palette.soft, 0.4) : ink.core;
    trace(ctx, spots.slice(0, cut + 1));
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = color;
    disc(ctx, spots[0].x, spots[0].y, 3);
    ctx.fill();
    const [a, b] = [spots[cut - 2], spots[cut]];
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(Math.atan2(b.y - a.y, b.x - a.x));
    ctx.beginPath();
    for (const [px, py] of [
      [7, 0],
      [-3, -5.5],
      [-3, 5.5]
    ])
      ctx.lineTo(px, py);
    ctx.fill();
    ctx.restore();
  }

  #drawGo(ctx, ink) {
    const { x, y, w, h } = GO;
    const land = !this.choice && this.#ready;
    const ready = !this.flight && (this.choice || land);
    const refused = this.clock - (this.refused ?? -9) < 0.25 && !this.reducedMotion ? Math.sin(this.clock * 60) * 3 : 0;
    ctx.save();
    ctx.translate(refused, 0);
    ctx.globalAlpha = ready ? 1 : 0.45;
    if (ready) shine(ctx, this, x + w / 2, y + h / 2, 66, ink.gold, 0.45 + Math.sin(this.clock * 4) * 0.12);
    bevel(ctx, x, y, w, h, 11);
    ctx.fillStyle = metal(ctx, x, y, x + w * 0.4, y + h, ink);
    ctx.fill();
    bevel(ctx, x + 4, y + 4, w - 8, h - 8, 8);
    ctx.fillStyle = ready ? ink.gold : ink.well;
    ctx.fill();
    ctx.strokeStyle = ink.metalDark;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    const color = ready ? (ink.light ? "#fffaf0" : "#2a1a04") : this.palette.soft;
    if (!land) arrow(ctx, x + w / 2, y + h / 2, 17, 0, color);
    else {
      ctx.strokeStyle = color;
      ctx.lineCap = "round";
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.arc(x + w / 2, y + h / 2 + 1, 14, 0.25, Math.PI - 0.25);
      ctx.moveTo(x + w / 2, y + h / 2 + 15);
      ctx.lineTo(x + w / 2, y + h / 2 - 9);
      ctx.moveTo(x + w / 2 - 8, y + h / 2 - 4);
      ctx.lineTo(x + w / 2 + 8, y + h / 2 - 4);
      ctx.stroke();
      disc(ctx, x + w / 2, y + h / 2 - 13, 4);
      ctx.stroke();
    }
    ctx.restore();
  }
}
