import { clamp, t } from "../util.js";
import { Minigame } from "./base.js";
import {
  Pulses,
  RUNE_COUNT,
  approach,
  backdrop,
  easeOut,
  fade,
  flare,
  font,
  gem,
  glow,
  inks,
  layer,
  lerp,
  metal,
  mix,
  plate,
  ringArc,
  rune,
  stamp,
  stud
} from "./kit.js";

const TAU = Math.PI * 2;
const SCREEN = { x: 44, y: 46, w: 468, h: 232 };
const SCOPE = { x: 634, y: 148, r: 78 };
const DIALS = [
  { id: "freq", x: 118, keys: "A D" },
  { id: "amp", x: 278, keys: "S W" },
  { id: "phase", x: 438, keys: "Q E" }
];
const DIAL_Y = 349;
const DIAL_R = 34;
// a fase dá a volta inteira
const SWEEP = { start: Math.PI * 0.75, length: Math.PI * 1.5 };
const KEYS = {
  KeyA: ["freq", -1],
  KeyD: ["freq", 1],
  KeyW: ["amp", 1],
  KeyS: ["amp", -1],
  KeyQ: ["phase", -1],
  KeyE: ["phase", 1],
  ArrowUp: ["amp", 1],
  ArrowDown: ["amp", -1],
  ArrowLeft: ["phase", -1],
  ArrowRight: ["phase", 1]
};
const BANDS = 3;
const SAMPLES = 48;

const TEMPER = {
  physical: {},
  air: { breath: 0.09 },
  bolt: { leap: true, harmonic: 0.22 },
  dark: { veil: true },
  earth: { range: [0.9, 2.3], heavy: 0.8, wide: 0.02 },
  fire: { drift: 0.045 },
  ice: { glide: true },
  light: { range: [1.8, 4.2] },
  poison: { wander: 0.05 }
};

const wrap = value => value - Math.floor(value);
const around = delta => wrap(delta + 0.5) - 0.5;

// Osciloscópio Arcano
export class Wave extends Minigame {
  static id = "wave";
  static attribute = "wlp";
  static icon = "fa-solid fa-wave-square";

  setup() {
    const { dex, ins, mig, wlp } = this.step;
    const easy = this.accessible;
    this.temper = TEMPER[this.core.element] ?? {};
    this.range = this.temper.range ?? [1.2, 3.4];
    this.limit = easy ? 60 : Math.max(11.5, 17.8 - this.level * 0.78) + mig * 1.8;
    this.left = this.limit;
    this.needed = Math.max(0.75, 1.45 - 0.18 * mig) * (easy ? 0.8 : 1);
    this.tolerance = Math.max(0.086, (easy ? 0.135 : 0.134 - 0.006 * this.level) + 0.018 * wlp + (this.temper.wide ?? 0)) * (easy ? 1.4 : 1);
    this.snap = (0.01 + 0.014 * dex) * (easy ? 3 : 1);
    this.hint = Math.max(0.1, 0.42 - 0.1 * ins);
    this.unrest = easy ? 0 : Math.max(0.16, 1 - 0.28 * wlp);
    this.noise = this.core.instability * this.unrest;
    this.dial = { freq: 0.5, amp: 0.5, phase: 0.5 };
    this.motion = { freq: 0, amp: 0, phase: 0 };
    this.input = {};
    this.grab = null;
    this.bands = Array.from({ length: BANDS }, () => ({ quality: 0, value: null }));
    this.band = 0;
    this.pulses = new Pulses();
    this.flash = 0;
    this.warmth = 0;
    this.#tune();
  }

  // sempre longe da posição atual dos botões
  #tune() {
    const far = (from, min, max, gap) => {
      const [low, high] = [from - min, max - from].map(room => Math.max(0, room - gap));
      const roll = this.random() * (low + high);
      return roll < low ? min + roll : from + gap + (roll - low);
    };
    this.base = {
      freq: far(this.dial.freq, 0.08, 0.92, 0.2),
      amp: far(this.dial.amp, 0.12, 0.95, 0.18),
      phase: wrap(this.dial.phase + 0.22 + this.random() * 0.56)
    };
    this.target = { ...this.base };
    this.hints = Object.fromEntries(Object.keys(this.base).map(key => [key, this.base[key] - this.hint * (0.25 + this.random() * 0.5)]));
    this.held = 0;
    this.sum = 0;
    this.weight = 0;
    this.bandAge = 0;
    this.leapAt = this.temper.leap && !this.accessible ? 0.5 : Infinity;
    this.error = this.#measure();
  }

  wave(dial, x) {
    const angle = TAU * (lerp(...this.range, dial.freq) * x + dial.phase);
    const extra = this.temper.harmonic ? Math.sin(angle * 3) * this.temper.harmonic : 0;
    return lerp(0.18, 0.95, dial.amp) * (Math.sin(angle) + extra);
  }

  #measure() {
    let sum = 0;
    for (let i = 0; i < SAMPLES; i++) {
      const x = i / (SAMPLES - 1) - 0.5;
      sum += (this.wave(this.dial, x) - this.wave(this.target, x)) ** 2;
    }
    return Math.sqrt(sum / SAMPLES);
  }

  get tuned() {
    return this.error <= this.tolerance;
  }

  update(dt) {
    this.left -= dt;
    this.bandAge += dt;
    this.flash = approach(this.flash, 0, 4, dt);
    this.#stir(dt);
    this.#turn(dt);
    this.error = this.#measure();
    const { tuned } = this;
    this.warmth = approach(this.warmth, clamp(1.6 - this.error / this.tolerance / 1.6, 0, 1), 9, dt);
    if (tuned) {
      const before = Math.floor((this.held / this.needed) * 4);
      this.held += dt;
      this.sum += clamp((1 - this.error / this.tolerance) / (this.accessible ? 0.78 : 0.84), 0, 1) * dt;
      this.weight += dt;
      if (Math.floor((this.held / this.needed) * 4) > before) this.sound?.play("tap", { combo: before * 3 });
      if (this.held / this.needed > this.leapAt) this.#leap();
      if (this.held >= this.needed) this.#lock();
    } else this.held = Math.max(0, this.held - dt * 0.6);
    if (this.left <= 0 && this.phase === "play") this.finish(this.score());
  }

  #stir(dt) {
    const { breath = 0, drift = 0, wander = 0 } = this.temper;
    const calm = this.unrest;
    this.base.phase = wrap(this.base.phase + (drift * calm + this.noise * 0.05 * Math.sin(this.time * 0.9)) * dt);
    this.target.phase = this.base.phase;
    this.target.freq = clamp(
      this.base.freq + Math.sin(this.time * 0.8) * wander * calm + Math.sin(this.time * 3.1) * this.noise * 0.03,
      0,
      1
    );
    this.target.amp = clamp(this.base.amp + Math.sin(this.time * 2) * breath * calm + Math.sin(this.time * 4.7) * this.noise * 0.09, 0, 1);
  }

  #leap() {
    this.leapAt = Infinity;
    if (this.forgive()) return;
    this.base.phase = wrap(this.base.phase + (this.random() < 0.5 ? -1 : 1) * 0.17);
    this.sound?.play("strike");
    this.hit({ freeze: 0.05, shake: 5 });
    this.pulses.add("flare", SCREEN.x + SCREEN.w / 2, SCREEN.y + SCREEN.h / 2, { r: 200, color: inks(this).hot, life: 0.3 });
  }

  #turn(dt) {
    const rate = this.temper.heavy ?? 1;
    for (const key of Object.keys(this.dial)) {
      const push = this.input[key];
      if (push) {
        // começa devagar, pra ajuste fino
        push.age += dt;
        this.motion[key] = push.sign * lerp(0.1, 0.62, easeOut((push.age - 0.08) / 0.5)) * rate;
      } else if (this.temper.glide) this.motion[key] *= Math.exp(-11 * dt);
      else this.motion[key] = 0;
      this.#move(key, this.motion[key] * dt);
      if (push || this.grab?.keys.includes(key)) continue;
      const gap = key === "phase" ? around(this.target[key] - this.dial[key]) : this.target[key] - this.dial[key];
      if (Math.abs(gap) < this.snap) this.#move(key, gap * (1 - Math.exp(-6 * dt)));
    }
  }

  #move(key, amount) {
    const next = this.dial[key] + amount;
    this.dial[key] = key === "phase" ? wrap(next) : clamp(next, 0, 1);
  }

  #lock() {
    const ink = inks(this);
    const band = this.bands[this.band];
    band.quality = this.sum / this.weight;
    band.value = 0.48 + 0.52 * band.quality;
    const last = this.band === BANDS - 1;
    const gemAt = this.#gemAt(this.band);
    this.flash = 1;
    this.sound?.play("perfect", { combo: this.band * 4 });
    this.hit({ freeze: last ? 0.12 : 0.07, shake: last ? 8 : 4 });
    this.pulses.add("ring", SCOPE.x, SCOPE.y, { r: 170, color: ink.gold, life: 0.55, width: 7 });
    this.pulses.add("flare", gemAt.x, gemAt.y, { r: 48, color: ink.goldHot, life: 0.5 });
    for (let i = 0; i < 9; i++) {
      const x = (i + 0.5) / 9 - 0.5;
      this.burst(SCREEN.x + SCREEN.w * (x + 0.5), this.#screenY(this.wave(this.target, x)), { color: ink.gold, count: 6, speed: 150 });
    }
    if (last) return this.finish(this.score());
    this.band++;
    this.#tune();
  }

  score() {
    const current = this.bands[this.band];
    // faixa pela metade conta um pouco
    const partial = current.value === null ? 0.4 * clamp(this.held / this.needed, 0, 1) : 0;
    return ((this.bands.reduce((sum, band) => sum + (band.value ?? 0), 0) + partial) / BANDS) * 100;
  }

  onKey(code, down) {
    const action = KEYS[code];
    if (!action) return false;
    this.#push(...action, down);
    return true;
  }

  #push(key, sign, down) {
    if (down) {
      this.input[key] = { sign, age: 0 };
      this.#move(key, sign * 0.008);
    } else if (this.input[key]?.sign === sign) this.input[key] = null;
  }

  onPointer(type, point) {
    if (type === "down") {
      const dial = DIALS.find(({ x }) => Math.hypot(point.x - x, point.y - DIAL_Y) < DIAL_R + 16);
      const inScreen = point.x > SCREEN.x && point.x < SCREEN.x + SCREEN.w && point.y > SCREEN.y && point.y < SCREEN.y + SCREEN.h;
      this.grab = dial ? { keys: [dial.id], last: point } : inScreen ? { keys: ["phase", "amp"], last: point } : null;
    } else if (type === "up") this.grab = null;
    else if (this.grab) {
      const { keys, last } = this.grab;
      const [dx, dy] = [point.x - last.x, point.y - last.y];
      const rate = this.temper.heavy ?? 1;
      this.grab.last = point;
      if (keys.length === 1) this.#move(keys[0], ((dx - dy) / 230) * rate);
      else {
        this.#move("phase", (-dx / SCREEN.w) * lerp(...this.range, this.dial.freq) * rate);
        this.#move("amp", (-dy / (SCREEN.h * 0.36)) * rate);
      }
    }
  }

  controls() {
    const icons = { freq: ["compress", "expand"], amp: ["arrow-down", "arrow-up"], phase: ["arrow-left", "arrow-right"] };
    return DIALS.flatMap(({ id }) =>
      [0, 1].map(i => ({
        id: `${id}:${i ? 1 : -1}`,
        label: `FUF.Game.wave.${id}${i ? "Up" : "Down"}`,
        icon: `fa-solid fa-${icons[id][i]}`,
        hold: true
      }))
    );
  }

  onControl(id, down) {
    const [key, sign] = id.split(":");
    this.#push(key, Number(sign), down);
  }

  status() {
    return {
      progress: (this.band + clamp(this.held / this.needed, 0, 1)) / BANDS,
      score: this.score(),
      timeLeft: Math.max(0, this.left),
      label: t("FUF.Game.wave.tuning", { value: Math.round(clamp(1 - this.error / (this.tolerance * 4), 0, 1) * 100) })
    };
  }

  #screenY(value) {
    return SCREEN.y + SCREEN.h / 2 - value * SCREEN.h * 0.4;
  }

  #gemAt(i) {
    return { x: SCOPE.x + (i - 1) * 46, y: 292 };
  }

  #paintBase(ctx) {
    const ink = inks(this);
    const { palette, element } = this;
    backdrop(ctx, this, { x: SCOPE.x, y: SCOPE.y, r: 128 });
    glow(ctx, SCREEN.x + SCREEN.w / 2, 170, 330, ink.shade, ink.light ? 0.16 : 0.55);
    const { x, y, w, h } = SCREEN;
    const tint = ctx.createRadialGradient(x + w / 2, y + h / 2, 20, x + w / 2, y + h / 2, w * 0.62);
    tint.addColorStop(0, mix(ink.well, element.color, ink.light ? 0.12 : 0.16));
    tint.addColorStop(1, ink.well);
    plate(ctx, x - 12, y - 12, w + 24, h + 24, ink, { cut: 16, width: 7, fill: tint });
    ctx.lineWidth = 1;
    for (let i = 1; i < 12; i++) this.#gridLine(ctx, ink, x + (w * i) / 12, y - 2, x + (w * i) / 12, y + h + 2, i === 6);
    for (let i = 1; i < 6; i++) this.#gridLine(ctx, ink, x - 2, y + (h * i) / 6, x + w + 2, y + (h * i) / 6, i === 3);
    for (const [cx, cy] of [
      [x - 12, y + h / 2],
      [x + w + 12, y + h / 2],
      [x + w / 2, y - 12],
      [x + w / 2, y + h + 12]
    ])
      stud(ctx, cx, cy, 9, ink, element, 0.8);

    ringArc(ctx, SCOPE.x, SCOPE.y, SCOPE.r + 10, SCOPE.r + 24);
    ctx.fillStyle = metal(ctx, SCOPE.x - 90, SCOPE.y - 90, SCOPE.x + 90, SCOPE.y + 90, ink);
    ctx.fill("evenodd");
    ctx.strokeStyle = ink.metalDark;
    ctx.stroke();
    ctx.strokeStyle = fade(ink.light ? ink.metalLight : ink.metalDark, 0.95);
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 28; i++) {
      const angle = (i / 28) * TAU;
      rune(
        ctx,
        (i * 7 + this.seed) % RUNE_COUNT,
        SCOPE.x + Math.cos(angle) * (SCOPE.r + 17),
        SCOPE.y + Math.sin(angle) * (SCOPE.r + 17),
        4.4,
        angle + Math.PI / 2
      );
    }
    const dish = ctx.createRadialGradient(SCOPE.x, SCOPE.y, 6, SCOPE.x, SCOPE.y, SCOPE.r + 10);
    dish.addColorStop(0, mix(ink.well, element.color, ink.light ? 0.14 : 0.2));
    dish.addColorStop(1, ink.well);
    ctx.fillStyle = dish;
    ctx.beginPath();
    ctx.arc(SCOPE.x, SCOPE.y, SCOPE.r + 10, 0, TAU);
    ctx.fill();
    // ondas iguais viram a diagonal
    ctx.strokeStyle = fade(ink.metal, 0.5);
    ctx.setLineDash([3, 5]);
    ctx.beginPath();
    ctx.moveTo(SCOPE.x - 52, SCOPE.y + 52);
    ctx.lineTo(SCOPE.x + 52, SCOPE.y - 52);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = ink.metal;
    ctx.beginPath();
    ctx.moveTo(this.#gemAt(0).x, 292);
    ctx.lineTo(this.#gemAt(2).x, 292);
    ctx.stroke();
    for (let i = 0; i < BANDS; i++) {
      const at = this.#gemAt(i);
      for (const [r, fill] of [
        [17, metal(ctx, at.x - 17, at.y - 17, at.x + 17, at.y + 17, ink)],
        [12.5, ink.well]
      ]) {
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.arc(at.x, at.y, r, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = ink.metalDark;
        ctx.stroke();
      }
    }

    for (const dial of DIALS) this.#paintDial(ctx, ink, palette, dial);
  }

  #gridLine(ctx, ink, x0, y0, x1, y1, strong) {
    ctx.strokeStyle = fade(ink.metal, (ink.light ? 0.3 : 0.18) + (strong ? 0.25 : 0));
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }

  #paintDial(ctx, ink, palette, { id, x, keys }) {
    ctx.fillStyle = ink.well;
    ctx.beginPath();
    ctx.arc(x, DIAL_Y, DIAL_R + 12, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = fade(ink.metal, 0.8);
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = metal(ctx, x - DIAL_R, DIAL_Y - DIAL_R, x + DIAL_R, DIAL_Y + DIAL_R, ink);
    ctx.beginPath();
    for (let i = 0; i < 48; i++) {
      const r = i % 2 ? DIAL_R : DIAL_R - 2.4;
      ctx.lineTo(x + Math.cos((i / 48) * TAU) * r, DIAL_Y + Math.sin((i / 48) * TAU) * r);
    }
    ctx.fill();
    ctx.strokeStyle = ink.metalDark;
    ctx.lineWidth = 1;
    ctx.stroke();
    const cap = ctx.createLinearGradient(x, DIAL_Y - 24, x, DIAL_Y + 24);
    cap.addColorStop(0, mix(palette.raised, ink.metalLight, 0.35));
    cap.addColorStop(1, mix(palette.raised, ink.shade, 0.25));
    ctx.fillStyle = cap;
    ctx.beginPath();
    ctx.arc(x, DIAL_Y, DIAL_R - 9, 0, TAU);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = palette.text;
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.beginPath();
    const [turns, height] = id === "freq" ? [2.5, 7] : [1, id === "amp" ? 11 : 6];
    for (let i = 0; i <= 30; i++)
      ctx.lineTo(x - 14 + (28 * i) / 30, DIAL_Y - Math.sin((i / 30) * TAU * turns) * height + (id === "phase" ? -3 : 0));
    ctx.stroke();
    if (id === "phase") {
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x - 9, DIAL_Y + 11);
      ctx.lineTo(x + 9, DIAL_Y + 11);
      for (const side of [-1, 1]) {
        ctx.moveTo(x + side * 5.5, DIAL_Y + 7.5);
        ctx.lineTo(x + side * 9.5, DIAL_Y + 11);
        ctx.lineTo(x + side * 5.5, DIAL_Y + 14.5);
      }
      ctx.stroke();
    }
    ctx.font = font(this, 12);
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.fillStyle = palette.soft;
    const [left, right] = keys.split(" ");
    ctx.fillText(left, x - DIAL_R - 23, DIAL_Y + 1);
    ctx.fillText(right, x + DIAL_R + 23, DIAL_Y + 1);
  }

  draw(ctx) {
    const ink = inks(this);
    stamp(
      ctx,
      layer(this, "base", c => this.#paintBase(c))
    );
    this.#drawScreen(ctx, ink);
    this.#drawScope(ctx, ink);
    for (const dial of DIALS) this.#drawDial(ctx, ink, dial);
    this.bands.forEach((band, i) => {
      const { x, y } = this.#gemAt(i);
      const golden = band.quality >= 0.8;
      if (band.value !== null) {
        glow(ctx, x, y, 32, golden ? ink.gold : ink.core, 0.7);
        gem(ctx, x, y, 12, golden ? { color: ink.gold, glow: "#fff8e0" } : this.element, 1);
      } else if (i === this.band) glow(ctx, x, y, 20 + 8 * this.warmth, ink.core, 0.5 + 0.4 * this.warmth);
    });
    this.pulses.draw(ctx);
  }

  #trace(ctx, dial, from = -0.5, to = 0.5) {
    const steps = Math.ceil((to - from) * 130);
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const x = lerp(from, to, i / steps);
      ctx.lineTo(SCREEN.x + SCREEN.w * (x + 0.5), this.#screenY(this.wave(dial, x)));
    }
  }

  #beam(ctx, color, width, alpha = 1) {
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.16 * alpha;
    ctx.lineWidth = width * 4.5;
    ctx.stroke();
    ctx.globalAlpha = 0.3 * alpha;
    ctx.lineWidth = width * 2.2;
    ctx.stroke();
    ctx.globalAlpha = alpha;
    ctx.lineWidth = width;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  #drawScreen(ctx, ink) {
    const { x, y, w, h } = SCREEN;
    const mine = mix(ink.gold, this.palette.ok, ink.light ? this.warmth * 0.6 : this.warmth * 0.35);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x - 4, y - 4, w + 8, h + 8);
    ctx.clip();
    if (this.flash > 0.02) {
      ctx.globalAlpha = this.flash * (this.reducedMotion ? 0.12 : 0.3);
      ctx.fillStyle = ink.gold;
      ctx.fillRect(x - 4, y - 4, w + 8, h + 8);
      ctx.globalAlpha = 1;
    }

    // a área entre as ondas é o erro
    const seen = this.#visible();
    ctx.fillStyle = fade(this.tuned ? this.palette.ok : ink.core, ink.light ? 0.2 : 0.17);
    for (const [from, to] of seen) {
      const steps = Math.ceil((to - from) * 100);
      ctx.beginPath();
      for (let i = 0; i <= steps; i++)
        ctx.lineTo(x + w * (lerp(from, to, i / steps) + 0.5), this.#screenY(this.wave(this.target, lerp(from, to, i / steps))));
      for (let i = steps; i >= 0; i--)
        ctx.lineTo(x + w * (lerp(from, to, i / steps) + 0.5), this.#screenY(this.wave(this.dial, lerp(from, to, i / steps))));
      ctx.fill();
    }
    for (const [from, to] of seen) {
      this.#trace(ctx, this.target, from, to);
      this.#beam(ctx, ink.light ? ink.core : mix(ink.core, ink.hot, 0.3), 3.4, clamp(this.bandAge * 4, 0, 1));
    }
    this.#trace(ctx, this.dial);
    this.#beam(ctx, mine, 3.4);
    if (!ink.light) {
      ctx.strokeStyle = fade("#ffffff", 0.75);
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }

    let before = null;
    for (let i = 0; i <= 64; i++) {
      const at = i / 64 - 0.5;
      const gap = this.wave(this.dial, at) - this.wave(this.target, at);
      if (before !== null && before * gap < 0 && seen.some(([from, to]) => at > from && at < to)) {
        const px = x + w * (at + 0.5 - 0.5 / 64);
        const py = this.#screenY(this.wave(this.dial, at - 0.5 / 64));
        glow(ctx, px, py, 24, ink.gold, 0.8);
        flare(ctx, px, py, 12 + 3 * Math.sin(this.time * 9 + i), ink.goldHot, 0.95);
      }
      before = gap;
    }
    ctx.restore();
  }

  // trevas: só aparece um trecho do alvo
  #visible() {
    if (!this.temper.veil || this.accessible) return [[-0.5, 0.5]];
    const head = wrap(this.time * 0.34) * 1.5 - 0.75;
    return [
      [head - 0.25, head + 0.25],
      [head - 1, head - 0.5],
      [head + 0.5, head + 1]
    ]
      .map(([from, to]) => [Math.max(-0.5, from), Math.min(0.5, to)])
      .filter(([from, to]) => to - from > 0.01);
  }

  #drawScope(ctx, ink) {
    const { x, y, r } = SCOPE;
    const color = mix(ink.core, ink.gold, this.warmth);
    glow(ctx, x, y, 70 + 50 * this.warmth + 40 * this.flash, color, 0.2 + 0.4 * this.warmth);
    ctx.beginPath();
    for (let i = 0; i <= 90; i++) {
      const at = i / 90 - 0.5;
      ctx.lineTo(x + this.wave(this.target, at) * r * 0.72, y - this.wave(this.dial, at) * r * 0.72);
    }
    this.#beam(ctx, color, 2.4);
    const dot = Math.sin(this.time * 2.4) * 0.5;
    glow(ctx, x + this.wave(this.target, dot) * r * 0.72, y - this.wave(this.dial, dot) * r * 0.72, 13, ink.hot, 1);

    const held = clamp(this.held / this.needed, 0, 1);
    ctx.lineCap = "butt";
    ctx.lineWidth = 6;
    ctx.strokeStyle = fade(ink.metal, 0.25);
    ctx.beginPath();
    ctx.arc(x, y, r + 5, 0, TAU);
    ctx.stroke();
    if (held > 0) {
      const end = -Math.PI / 2 + TAU * held;
      ctx.strokeStyle = this.tuned ? ink.gold : this.palette.soft;
      ctx.beginPath();
      ctx.arc(x, y, r + 5, -Math.PI / 2, end);
      ctx.stroke();
      if (this.tuned) glow(ctx, x + Math.cos(end) * (r + 5), y + Math.sin(end) * (r + 5), 24, ink.gold, 1);
    }
  }

  #drawDial(ctx, ink, { id, x }) {
    const busy = !!this.input[id] || this.grab?.keys.includes(id);
    const [start, length] = id === "phase" ? [-Math.PI / 2, TAU] : [SWEEP.start, SWEEP.length];
    const angle = start + this.dial[id] * length;
    ctx.lineCap = "round";
    ctx.lineWidth = 5;
    ctx.strokeStyle = fade(ink.metal, 0.3);
    ctx.beginPath();
    ctx.arc(x, DIAL_Y, DIAL_R + 6, start, start + length);
    ctx.stroke();
    // arco de dica, menor com AST alta
    const [from, to] =
      id === "phase"
        ? [this.hints[id], this.hints[id] + this.hint]
        : [clamp(this.hints[id], 0, 1), clamp(this.hints[id] + this.hint, 0, 1)];
    ctx.strokeStyle = fade(ink.core, ink.light ? 0.8 : 0.75);
    ctx.beginPath();
    ctx.arc(x, DIAL_Y, DIAL_R + 6, start + from * length, start + to * length);
    ctx.stroke();
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    glow(ctx, x + cos * (DIAL_R + 6), DIAL_Y + sin * (DIAL_R + 6), busy ? 24 : 15, ink.gold, 0.9);
    ctx.fillStyle = ink.goldHot;
    ctx.beginPath();
    ctx.arc(x + cos * (DIAL_R + 6), DIAL_Y + sin * (DIAL_R + 6), 4.6, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = ink.light ? ink.goldHot : ink.gold;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + cos * (DIAL_R - 7), DIAL_Y + sin * (DIAL_R - 7));
    ctx.lineTo(x + cos * (DIAL_R - 1), DIAL_Y + sin * (DIAL_R - 1));
    ctx.stroke();
  }
}
