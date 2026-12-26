import { GRADES } from "../constants.js";
import { clamp } from "../util.js";
import { Minigame, STAGE } from "./base.js";
import {
  Pulses,
  approach,
  backdrop,
  easeInOut,
  fade,
  flare,
  gauge,
  gem,
  glow,
  glyph,
  inks,
  layer,
  lerp,
  metal,
  mix,
  plate,
  polygon,
  roundRect,
  stamp,
  stud
} from "./kit.js";

const DURATION = 14;
// curva amostrada em 60 Hz
const RATE = 60;
const TUBE = { x: 172, w: 84, top: 58, bottom: 362 };
const TUBE_X = TUBE.x + TUBE.w / 2;
const CHART = { x: 270, right: 716 };
const SPAN = TUBE.bottom - TUBE.top;
const PIXELS_PER_SECOND = 176;
const GAUGE = { x: 84, y: 62, w: 26, h: 296 };
const EMBERS = 5;
const EMBER_POINTS = 3;
const TICKS = Object.values(GRADES)
  .slice(1)
  .map(grade => grade.min / 100);

// low/high: altura, hold: parado, move: andando
const TEMPER = {
  physical: { low: 0.15, high: 0.85, hold: [0.2, 0.6], move: [0.7, 1.1] },
  air: { low: 0.35, high: 0.92, hold: [0, 0.1], move: [0.9, 1.4], sway: 0.05 },
  bolt: { low: 0.15, high: 0.88, hold: [0.6, 1], move: [0.24, 0.34], reach: 0.4 },
  dark: { low: 0.12, high: 0.85, hold: [0.2, 0.5], move: [0.8, 1.2], veil: true },
  earth: { low: 0.1, high: 0.62, hold: [0.3, 0.7], move: [0.75, 1.2] },
  fire: { low: 0.2, high: 0.9, hold: [0, 0.2], move: [0.55, 0.9], reach: 0.45, flicker: 0.02 },
  ice: { low: 0.15, high: 0.85, hold: [0.1, 0.3], move: [1.2, 1.7], slip: 0.45 },
  light: { low: 0.22, high: 0.8, wave: true },
  poison: { low: 0.15, high: 0.8, hold: [0.1, 0.4], move: [0.8, 1.2], swell: 0.07 }
};

// Equilíbrio Térmico
export class Thermal extends Minigame {
  static id = "thermal";
  static attribute = "mig";
  static icon = "fa-solid fa-temperature-high";

  setup() {
    const { dex, ins, mig, wlp } = this.step;
    const easy = this.accessible;
    this.temper = TEMPER[this.core.element] ?? TEMPER.physical;
    this.pace = easy ? 0.7 : 0.92 + 0.048 * this.level;
    this.half = Math.max(0.078, (easy ? 0.15 : 0.12 - 0.005 * this.level) + 0.018 * mig);
    this.thrust = 2.7;
    this.middle = 0.35 + 0.08 * ins;
    this.drag = 1.7 * (this.temper.slip ?? 1);
    // DES: inverte o sentido bem mais rápido
    this.brake = 1.1 + 0.7 * dex;
    this.sight = easy ? 2.5 : 0.8 + 0.7 * ins;
    this.drain = Math.max(0.16, 0.72 - 0.18 * wlp) * (easy ? 0.6 : 1);
    this.tremor = this.core.instability * (1 - 0.28 * wlp) * (easy ? 0.02 : 0.12);
    this.curve = this.#makeCurve();
    this.embers = this.#makeEmbers();
    this.clock = 0;
    this.position = this.half + 0.12;
    this.speed = 0;
    this.holding = false;
    this.lift = 0;
    this.aim = null;
    this.gain = 0;
    this.caught = 0;
    this.warmth = 0;
    this.inside = false;
    this.heart = false;
    this.streak = 0;
    this.cover = 0;
    this.flash = 0;
    this.pulses = new Pulses();
  }

  #makeCurve() {
    const { low, high, hold, move, reach = 0.6, sway = 0, flicker = 0, swell = 0, wave } = this.temper;
    const between = ([a, b]) => lerp(a, b, this.random());
    const total = Math.ceil((DURATION + 4) * RATE);
    const points = [];
    if (wave) {
      const phase = this.random() * 0.6 - 0.3;
      for (let i = 0, angle = phase; i < total; i++) {
        angle += (1.4 + (i / total) * 1.5) / RATE;
        points.push(lerp(low, high, 0.5 - 0.5 * Math.cos(angle)));
      }
    } else {
      let from = lerp(low, high, 0.25);
      while (points.length < total) {
        let to = lerp(low, high, this.random());
        // nem parado demais nem impossível de seguir
        if (Math.abs(to - from) < 0.16) to = from + (from > (low + high) / 2 ? -1 : 1) * 0.24;
        to = clamp(from + clamp(to - from, -reach, reach), low, high);
        const rest = Math.round(between(hold) * RATE);
        const steps = Math.round(between(move) * RATE * (0.6 + Math.abs(to - from)));
        for (let i = 0; i < rest; i++) points.push(from);
        for (let i = 1; i <= steps; i++) points.push(lerp(from, to, easeInOut(i / steps)));
        from = to;
      }
    }
    const shift = this.random() * 10;
    return points.slice(0, total).map((value, i) => {
      const time = i / RATE;
      const settle = clamp(time / 1.5, 0, 1);
      const noise = Math.sin(time * 9.7 + shift) * Math.sin(time * 4.3) * this.tremor;
      const extra =
        Math.sin(time * 2.6 + shift) * sway + Math.sin(time * 15) * flicker + Math.sin(time * 6.4) * swell * clamp(time / DURATION, 0, 1);
      return clamp(value + (noise + extra) * settle, 0.05, 0.95);
    });
  }

  // um pouco fora do caminho
  #makeEmbers() {
    return Array.from({ length: EMBERS }, (_, i) => {
      const time = 2.2 + ((DURATION - 3) * (i + 0.2 + this.random() * 0.6)) / EMBERS;
      const heat = this.heatAt(time);
      const side = heat > 0.75 ? -1 : heat < 0.25 ? 1 : this.random() < 0.5 ? -1 : 1;
      return { time, height: clamp(heat + side * this.half * (0.9 + this.random() * 0.35), 0.05, 0.95), state: "" };
    });
  }

  heatAt(time) {
    const at = clamp(time * RATE, 0, this.curve.length - 1);
    const i = Math.floor(at);
    return lerp(this.curve[i], this.curve[Math.min(i + 1, this.curve.length - 1)], at - i);
  }

  update(dt) {
    this.clock += dt * this.pace;
    this.#moveBand(dt);
    const heat = this.heatAt(this.clock);
    const away = Math.abs(heat - this.position) / this.half;
    const was = this.inside;
    this.inside = away <= 1;
    this.heart = away <= this.middle;
    this.flash = approach(this.flash, 0, 5, dt);
    this.warmth = approach(this.warmth, this.inside ? 1 : 0, 8, dt);
    this.cover = Math.max(0, this.cover - dt);

    const step = dt * this.pace;
    if (this.inside) {
      this.gain += step * (this.heart ? 1 : 0.62);
      const before = Math.floor(this.streak);
      this.streak += dt;
      if (Math.floor(this.streak) > before) {
        this.sound?.play("tap", { combo: Math.floor(this.streak) });
        this.flash = 0.6;
      }
      if (this.heart && this.random() < dt * 22)
        this.burst(TUBE_X + (this.random() - 0.5) * 30, this.#y(heat), { count: 1, speed: 60, gravity: -140, size: 2, life: 0.7 });
    } else {
      if (was && this.cover <= 0 && this.forgive()) this.cover = 2;
      if (this.cover > 0) this.gain += step * 0.62;
      else this.gain = Math.max(0, this.gain - step * this.drain);
      if (was && this.streak > 1 && this.cover <= 0) this.sound?.play("miss");
      this.streak = 0;
    }
    this.#touchEmbers();
    if (this.clock >= DURATION) this.#end();
  }

  #moveBand(dt) {
    const [floor, ceiling] = [this.half, 1 - this.half];
    if (this.accessible) {
      // acessível: sem gravidade
      if (this.aim !== null) this.position = approach(this.position, this.aim, 7, dt);
      this.position += this.lift * 0.55 * dt;
    } else {
      const push = this.holding ? this.thrust : -this.thrust * 0.88;
      this.speed += push * (push * this.speed < 0 ? this.brake : 1) * dt;
      this.speed *= Math.exp(-this.drag * dt);
      this.position += this.speed * dt;
      if (this.position < floor || this.position > ceiling) {
        if (Math.abs(this.speed) > 0.5) this.hit({ freeze: 0, shake: 2 });
        this.speed *= -0.3;
      }
    }
    this.position = clamp(this.position, floor, ceiling);
  }

  #touchEmbers() {
    const ink = inks(this);
    for (const ember of this.embers) {
      if (ember.state || this.clock < ember.time) continue;
      const y = this.#y(ember.height);
      if (Math.abs(ember.height - this.position) > this.half + 0.02) {
        ember.state = "lost";
        continue;
      }
      ember.state = "caught";
      this.caught++;
      this.flash = 1;
      this.sound?.play("perfect", { combo: this.caught * 2 });
      this.hit({ freeze: 0.04, shake: 3 });
      this.burst(TUBE_X, y, { color: ink.gold, count: 24, speed: 230 });
      this.pulses.add("flare", TUBE_X, y, { r: 62, color: ink.goldHot, life: 0.4 });
      this.pulses.add("ring", TUBE_X, y, { r: 70, color: ink.gold, life: 0.45 });
    }
  }

  #end() {
    const ink = inks(this);
    const y = this.#y(this.heatAt(this.clock));
    this.burst(TUBE_X, y, { color: ink.gold, count: 50, speed: 320 });
    this.pulses.add("ring", TUBE_X, y, { r: 240, color: ink.gold, life: 0.6, width: 8 });
    this.hit({ freeze: 0, shake: 6 });
    this.finish(this.score());
  }

  // 88% do tempo no centro já dá nota máxima (86% no modo acessível)
  score() {
    return Math.min(100, (this.gain / (DURATION * (this.accessible ? 0.86 : 0.88))) * (100 - EMBERS * EMBER_POINTS) + this.caught * EMBER_POINTS);
  }

  #y(height) {
    return TUBE.bottom - height * SPAN;
  }

  onPointer(type, point) {
    if (this.accessible)
      this.aim = type === "up" ? null : type === "down" || this.aim !== null ? clamp((TUBE.bottom - point.y) / SPAN, 0, 1) : null;
    else if (type !== "move") this.holding = type === "down";
  }

  onKey(code, down) {
    if (this.accessible && ["ArrowDown", "KeyS", "ArrowUp", "KeyW"].includes(code)) {
      this.lift = down ? (code === "ArrowUp" || code === "KeyW" ? 1 : -1) : 0;
      return true;
    }
    if (!["Space", "ArrowUp", "KeyW", "Enter"].includes(code)) return false;
    this.holding = down;
    if (this.accessible) this.lift = down ? 1 : 0;
    return true;
  }

  controls() {
    if (!this.accessible) return [{ id: "up", label: "FUF.Game.thermal.hold", icon: "fa-solid fa-fire-flame-curved", hold: true }];
    return [
      { id: "up", label: "FUF.Game.thermal.up", icon: "fa-solid fa-arrow-up", hold: true },
      { id: "down", label: "FUF.Game.thermal.down", icon: "fa-solid fa-arrow-down", hold: true }
    ];
  }

  onControl(id, down) {
    this.holding = down;
    this.lift = down ? (id === "up" ? 1 : -1) : 0;
  }

  status() {
    return {
      progress: clamp(this.clock / DURATION, 0, 1),
      score: this.score(),
      timeLeft: Math.max(0, (DURATION - this.clock) / this.pace)
    };
  }

  #paintBase(ctx) {
    const ink = inks(this);
    const { palette, element } = this;
    backdrop(ctx, this, { x: TUBE_X, y: STAGE.h / 2, r: 176 });

    plate(ctx, CHART.x - 6, 44, CHART.right - CHART.x + 12, 332, ink, { cut: 12, width: 6 });
    ctx.save();
    ctx.strokeStyle = fade(ink.metal, ink.light ? 0.35 : 0.22);
    ctx.lineWidth = 1;
    for (let i = 0; i <= 8; i++) {
      const y = TUBE.top + (SPAN * i) / 8;
      ctx.beginPath();
      ctx.moveTo(CHART.x + 6, y);
      ctx.lineTo(CHART.right - 6, y);
      ctx.stroke();
    }
    ctx.restore();

    plate(ctx, GAUGE.x - 7, GAUGE.y - 8, GAUGE.w + 14, GAUGE.h + 16, ink, { cut: 9, width: 5 });
    stud(ctx, GAUGE.x + GAUGE.w / 2, GAUGE.y - 10, 9, ink, element, 0.8);
    stud(ctx, GAUGE.x + GAUGE.w / 2, GAUGE.y + GAUGE.h + 10, 9, ink, element, 0.8);

    glow(ctx, TUBE_X, STAGE.h / 2, 210, ink.shade, ink.light ? 0.16 : 0.55);
    roundRect(ctx, TUBE.x, TUBE.top - 12, TUBE.w, SPAN + 24, 20);
    const glass = ctx.createLinearGradient(TUBE.x, 0, TUBE.x + TUBE.w, 0);
    glass.addColorStop(0, mix(ink.well, ink.metal, 0.4));
    glass.addColorStop(0.18, mix(ink.well, palette.panel, 0.5));
    glass.addColorStop(0.5, ink.well);
    glass.addColorStop(1, mix(ink.well, ink.shade, 0.4));
    ctx.fillStyle = glass;
    ctx.fill();
    ctx.strokeStyle = fade(ink.metalLight, 0.7);
    ctx.lineWidth = 2;
    ctx.stroke();
    for (const [y, side] of [
      [TUBE.top, -1],
      [TUBE.bottom, 1]
    ])
      this.#paintCap(ctx, ink, y, side);
    ctx.strokeStyle = fade(ink.light ? ink.metalDark : ink.metalLight, 0.6);
    for (let i = 0; i <= 20; i++) {
      const y = TUBE.top + (SPAN * i) / 20;
      const long = i % 5 === 0;
      ctx.lineWidth = long ? 1.6 : 1;
      ctx.beginPath();
      ctx.moveTo(TUBE.x - 6, y);
      ctx.lineTo(TUBE.x - (long ? 18 : 12), y);
      ctx.stroke();
    }
  }

  #paintCap(ctx, ink, y, side) {
    ctx.save();
    ctx.translate(TUBE_X, y);
    ctx.scale(1, side);
    const brass = metal(ctx, -56, 0, 56, 10, ink);
    const block = (x, top, w, h, r) => {
      roundRect(ctx, x, top, w, h, r);
      ctx.fillStyle = brass;
      ctx.fill();
      ctx.strokeStyle = ink.metalDark;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    };
    block(-26, 20, 52, 12, 4);
    block(-50, -2, 100, 13, 4);
    ctx.beginPath();
    ctx.moveTo(-44, 11);
    ctx.quadraticCurveTo(-36, 24, -20, 25);
    ctx.lineTo(20, 25);
    ctx.quadraticCurveTo(36, 24, 44, 11);
    ctx.closePath();
    ctx.fillStyle = brass;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    stud(ctx, TUBE_X, y + side * 12, 14, ink, this.element, 0.9);
  }

  draw(ctx) {
    const ink = inks(this);
    stamp(
      ctx,
      layer(this, "base", c => this.#paintBase(c))
    );
    const heat = this.heatAt(this.clock);
    const good = mix(this.palette.danger, this.palette.ok, clamp(this.warmth * 1.4, 0, 1));
    this.#drawChart(ctx, ink, good);
    this.#drawBand(ctx, ink, good);
    this.#drawCore(ctx, ink, this.#y(heat));
    this.#drawGlass(ctx);
    gauge(ctx, this, GAUGE.x, GAUGE.y, GAUGE.w, GAUGE.h, this.score() / 100, TICKS, this.flash * 0.6);
    this.pulses.draw(ctx);
  }

  #drawChart(ctx, ink, good) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(CHART.x, 50, CHART.right - CHART.x, 320);
    ctx.clip();

    const [top, bottom] = [this.#y(this.position + this.half), this.#y(this.position - this.half)];
    const beam = ctx.createLinearGradient(CHART.x, 0, CHART.x + 210, 0);
    beam.addColorStop(0, fade(good, ink.light ? 0.3 : 0.24));
    beam.addColorStop(1, fade(good, 0));
    ctx.fillStyle = beam;
    ctx.fillRect(CHART.x, top, 210, bottom - top);

    // marcas de tempo
    ctx.strokeStyle = fade(ink.metal, ink.light ? 0.4 : 0.25);
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let time = Math.ceil(this.clock * 2) / 2; ; time += 0.5) {
      const x = this.#x(time);
      if (x > CHART.right) break;
      ctx.moveTo(x, 52);
      ctx.lineTo(x, 368);
    }
    ctx.stroke();

    const reach = this.#x(this.clock + this.sight);
    const veil = ctx.createLinearGradient(CHART.x, 0, CHART.right, 0);
    const edge = clamp((reach - CHART.x) / (CHART.right - CHART.x), 0.05, 0.9);
    veil.addColorStop(0, ink.hot);
    veil.addColorStop(edge, ink.core);
    veil.addColorStop(Math.min(1, edge + 0.22), fade(ink.core, ink.light ? 0.16 : 0.1));
    veil.addColorStop(1, fade(ink.core, 0.03));
    ctx.beginPath();
    for (let x = CHART.x - 8; x <= CHART.right; x += 4) ctx.lineTo(x, this.#y(this.heatAt(this.clock + (x - TUBE_X) / PIXELS_PER_SECOND)));
    ctx.lineJoin = "round";
    ctx.strokeStyle = veil;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 13;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 3.5;
    ctx.stroke();

    if (this.temper.veil && !this.accessible) {
      // trevas
      for (let i = 0; i < 3; i++) {
        const x = CHART.right + 90 - ((this.clock * 95 + i * 235) % 640);
        const smoke = ctx.createLinearGradient(x - 95, 0, x + 95, 0);
        const tone = mix(ink.well, ink.core, ink.light ? 0.3 : 0.16);
        for (const [stop, alpha] of [
          [0, 0],
          [0.32, 0.96],
          [0.68, 0.96],
          [1, 0]
        ])
          smoke.addColorStop(stop, fade(tone, alpha));
        ctx.fillStyle = smoke;
        ctx.fillRect(x - 95, 50, 190, 320);
      }
    }

    for (const ember of this.embers) {
      const x = this.#x(ember.time);
      if (ember.state || x > CHART.right + 20) continue;
      const alpha = clamp((CHART.right + 10 - x) / 60, 0, 1);
      const y = this.#y(ember.height);
      const beat = 1 + 0.14 * Math.sin(this.clock * 8 + ember.time);
      glow(ctx, x, y, 30 * beat, ink.gold, 0.75 * alpha);
      ctx.globalAlpha = alpha;
      flare(ctx, x, y, 15 * beat, ink.goldHot, 1, this.clock * 0.8);
      gem(ctx, x, y, 8, { color: ink.gold, glow: "#fffbe8" });
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  #x(time) {
    return TUBE_X + (time - this.clock) * PIXELS_PER_SECOND;
  }

  #drawBand(ctx, ink, good) {
    const [top, bottom] = [this.#y(this.position + this.half), this.#y(this.position - this.half)];
    const middle = (top + bottom) / 2;
    const [x, w] = [TUBE.x + 3, TUBE.w - 6];
    glow(ctx, TUBE_X, middle, 105, good, 0.28 + this.warmth * 0.22);
    const fill = ctx.createLinearGradient(0, top, 0, bottom);
    fill.addColorStop(0, fade(good, 0.55));
    fill.addColorStop(0.5, fade(good, 0.16));
    fill.addColorStop(1, fade(good, 0.55));
    ctx.fillStyle = fill;
    ctx.fillRect(x, top, w, bottom - top);
    const rim = ink.light ? mix(good, this.palette.strong, 0.25) : mix(good, "#ffffff", 0.45);
    ctx.fillStyle = rim;
    for (const y of [top, bottom]) {
      ctx.fillRect(TUBE.x - 5, y - 1.5, TUBE.w + 10, 3);
      for (const side of [TUBE.x - 7, TUBE.x + TUBE.w + 7]) {
        polygon(ctx, side, y, 5, 4);
        ctx.fill();
      }
    }
    ctx.fillStyle = fade(rim, 0.75);
    for (const y of [-1, 1].map(side => middle + (side * this.middle * (bottom - top)) / 2)) {
      ctx.fillRect(x, y - 0.75, 12, 1.5);
      ctx.fillRect(x + w - 12, y - 0.75, 12, 1.5);
    }
    const pushing = this.accessible ? this.lift > 0 : this.holding;
    if (pushing) {
      glow(ctx, TUBE_X, TUBE.bottom - 6, 62, ink.core, 0.75);
      if (!this.reducedMotion && this.random() < 0.5)
        this.particles.push({
          x: TUBE_X + (this.random() - 0.5) * 46,
          y: TUBE.bottom - 8,
          vx: 0,
          vy: -150 - this.random() * 120,
          age: 0,
          life: 0.5,
          size: 1.8,
          color: ink.hot,
          gravity: 0
        });
    }
  }

  #drawCore(ctx, ink, y) {
    const lit = 0.35 + this.warmth * 0.65;
    const size = 19 + this.flash * 4;
    const x = TUBE_X + (this.inside || this.reducedMotion ? 0 : (this.random() - 0.5) * 3);
    glow(ctx, x, y, 44 + this.warmth * 26 + (this.heart ? 12 : 0), ink.core, 0.4 + this.warmth * 0.5);
    ctx.fillStyle = mix(ink.core, ink.shade, ink.light ? 0.05 : 0.45 - this.warmth * 0.25);
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = this.inside ? (ink.light ? ink.metalDark : ink.hot) : this.palette.danger;
    ctx.lineWidth = 2;
    ctx.stroke();
    glyph(ctx, this.core.element, x, y, size * 0.66, fade(ink.light ? "#ffffff" : ink.hot, 0.45 + lit * 0.55));
  }

  #drawGlass(ctx) {
    ctx.fillStyle = "#ffffff";
    ctx.globalAlpha = 0.16;
    roundRect(ctx, TUBE.x + 9, TUBE.top + 6, 9, SPAN - 14, 5);
    ctx.fill();
    ctx.globalAlpha = 0.08;
    roundRect(ctx, TUBE.x + TUBE.w - 17, TUBE.top + 6, 5, SPAN - 14, 3);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}
