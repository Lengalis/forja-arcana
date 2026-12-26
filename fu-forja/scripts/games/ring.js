import { clamp, t } from "../util.js";
import { Minigame, STAGE } from "./base.js";
import {
  Pulses,
  RUNE_COUNT,
  approach,
  backdrop,
  easeBack,
  fade,
  flare,
  gem,
  glow,
  glyph,
  inks,
  layer,
  lerp,
  metal,
  mix,
  polygon,
  ringArc,
  rune,
  stamp,
  stud
} from "./kit.js";

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const C = { x: STAGE.w / 2, y: STAGE.h / 2 };
const INNER = 116;
const OUTER = 154;
const ORBIT = 180;
// fatias por volta, a última é o selo mestre
const LAPS = [2, 3, 3, 3, 1];
const MASTER_WEIGHT = 2;

const TEMPER = {
  physical: {},
  air: { sway: 0.24 },
  bolt: { speed: 1.18, strike: 2 },
  dark: { turns: true, veil: true },
  earth: { speed: 0.86, strike: -2, zone: 5 },
  fire: { rush: 0.26 },
  ice: { speed: 0.92, slide: 9 },
  light: { turns: true },
  poison: { decay: true }
};

// Anel de Julgamento
export class Ring extends Minigame {
  static id = "ring";
  static attribute = "dex";
  static icon = "fa-solid fa-ring";

  setup() {
    const { dex, ins, mig, wlp } = this.step;
    const easy = this.accessible;
    this.temper = TEMPER[this.core.element] ?? {};
    this.wobble = this.core.instability * (1 - 0.28 * wlp) * (easy ? 0.2 : 0.75);
    this.speed = 196 * DEG * (this.temper.speed ?? 1) * (1 - 0.08 * ins) * (easy ? 0.58 : 0.94 + 0.068 * this.level);
    this.strikeWidth =
      Math.max(4.6, (easy ? 11 : 8.2 - 0.4 * this.level) + 1.7 * dex + (this.temper.strike ?? 0)) * DEG * (easy ? 1.45 : 1);
    this.zoneWidth = Math.max(20, (easy ? 34 : 33 - 1.4 * this.level) + 4.0 * mig + (this.temper.zone ?? 0)) * DEG * (easy ? 1.25 : 1);
    this.hitValue = (easy ? 0.6 : 0.54) + 0.05 * mig;
    const lapPlan = !easy && this.level >= 6 ? [2, 3, 3, 3, 3, 1] : LAPS;
    this.laps = lapPlan.map((count, lap) => this.#zones(count, lap === lapPlan.length - 1));
    this.marks = this.laps.flat();
    this.marks.forEach((zone, i) => (zone.orbit = -Math.PI / 2 + ((i + 0.5) / this.marks.length) * TAU));
    this.lap = 0;
    this.repeats = 0;
    this.travel = 0;
    this.direction = 1;
    this.combo = 0;
    this.kick = 0;
    this.jam = 0;
    this.heart = 0;
    this.lapTime = 0;
    this.pulses = new Pulses();
  }

  #zones(count, master) {
    const width = master ? this.zoneWidth * 0.8 : this.zoneWidth;
    const strike = master ? this.strikeWidth * 0.85 : this.strikeWidth;
    // folga no começo da volta pra dar tempo de ler
    const first = 84 * DEG;
    const gap = 16 * DEG;
    const free = TAU - first - 12 * DEG - count * width - (count - 1) * gap;
    const cuts = Array.from({ length: count }, () => this.random() * free).sort((a, b) => a - b);
    return cuts.map((cut, i) => {
      const from = first + cut + i * (width + gap);
      return { from, to: from + width, width, strike, master, weight: master ? MASTER_WEIGHT : 1, value: null, kind: "", age: 0 };
    });
  }

  get zones() {
    return this.laps[this.lap];
  }

  // posição atual da fatia, com o efeito do elemento
  span(zone) {
    const slide = zone.value === null && this.temper.slide ? -this.temper.slide * DEG * this.lapTime * (this.accessible ? 0.4 : 1) : 0;
    const wide = zone.width - zone.strike;
    const decay = this.temper.decay ? clamp(1 - this.lapTime * (this.accessible ? 0.12 : 0.3), 0.3, 1) : 1;
    const to = zone.to + slide;
    return { from: to - zone.strike - wide * decay, strike: to - zone.strike, to };
  }

  angleAt(travel) {
    return -Math.PI / 2 + this.direction * travel;
  }

  velocity() {
    const { sway = 0, rush = 0 } = this.temper;
    const breath = Math.sin(this.time * 4.1) * sway + (this.travel / TAU - 0.5) * 2 * rush;
    const tremor = Math.sin(this.time * 5.2) * Math.sin(this.time * 2.3 + 1) * this.wobble;
    return this.speed * (1 + 0.05 * this.lap) * (1 + breath + tremor);
  }

  update(dt) {
    this.lapTime += dt;
    this.kick = approach(this.kick, 0, 9, dt);
    this.heart = approach(this.heart, 0, 5, dt);
    this.jam = Math.max(0, this.jam - dt);
    for (const zone of this.marks) if (zone.value !== null) zone.age += dt;
    this.travel += this.velocity() * dt * (this.jam > 0 ? 0.35 : 1);
    for (const zone of this.zones) {
      if (zone.value === null && this.travel > this.span(zone).to + 1.2 * DEG) this.#lose(zone, true);
    }
    if (this.travel >= TAU) this.#nextLap();
  }

  #nextLap() {
    this.travel -= TAU;
    this.lapTime = 0;
    // acessível: o que passou volta até duas vezes
    const missed = this.zones.filter(zone => zone.value === 0);
    if (this.accessible && missed.length && this.repeats < 2) {
      this.repeats++;
      for (const zone of missed) Object.assign(zone, { value: null, kind: "", age: 0 });
      return;
    }
    this.repeats = 0;
    if (this.lap + 1 >= this.laps.length) return this.finish(this.score());
    this.lap++;
    if (this.temper.turns) this.direction *= -1;
    if (this.zones[0].master) this.sound?.play("warn");
  }

  press() {
    if (this.jam > 0) return;
    const next = this.zones.find(zone => zone.value === null);
    if (!next) return;
    const span = this.span(next);
    if (this.travel < span.from - 1.5 * DEG) {
      this.kick = 0.4;
      if (this.accessible) return void this.sound?.play("tap");
      if (this.forgive()) return;
      this.jam = 0.16;
      this.#lose(next);
      return;
    }
    this.#land(next, this.travel >= span.strike - 0.6 * DEG ? "strike" : "hit");
  }

  #land(zone, kind) {
    const strike = kind === "strike";
    const ink = inks(this);
    this.combo++;
    zone.value = strike ? 1 : this.hitValue;
    zone.kind = kind;
    zone.at = this.angleAt(this.travel);
    this.kick = strike ? 1 : 0.6;
    this.heart = strike ? 1 : 0.55;
    const [x, y] = this.#point(zone.at, (INNER + OUTER) / 2);
    const color = strike ? ink.gold : ink.core;
    this.sound?.play(strike ? "perfect" : "good", { combo: this.combo });
    this.hit(strike ? { freeze: zone.master ? 0.14 : 0.07, shake: zone.master ? 9 : 5 } : { freeze: 0.03, shake: 1.5 });
    this.burst(x, y, { color, count: strike ? 26 : 12, speed: strike ? 260 : 150, size: strike ? 3 : 2.2 });
    this.pulses.add("glow", x, y, { r: strike ? 90 : 55, color, life: 0.4 });
    if (strike) {
      this.pulses.add("flare", x, y, { r: zone.master ? 120 : 70, color: ink.goldHot, life: 0.4, angle: zone.at });
      this.pulses.add("ring", C.x, C.y, { r: zone.master ? 260 : 176, color, life: 0.55, width: zone.master ? 9 : 5 });
    }
    const [ox, oy] = this.#point(zone.orbit, ORBIT);
    this.pulses.add("glow", ox, oy, { r: 34, color, life: 0.7, delay: 0.08 });
  }

  #lose(zone, passed = false) {
    if (passed && this.forgive()) return this.#land(zone, "hit");
    zone.value = 0;
    zone.kind = "miss";
    this.combo = 0;
    this.sound?.play("miss");
    if (this.accessible) return;
    this.hit({ freeze: 0, shake: passed ? 3 : 7 });
  }

  #point(angle, radius) {
    return [C.x + Math.cos(angle) * radius, C.y + Math.sin(angle) * radius];
  }

  score() {
    const total = this.marks.reduce((sum, zone) => sum + zone.weight, 0);
    return (this.marks.reduce((sum, zone) => sum + (zone.value ?? 0) * zone.weight, 0) / total) * 100;
  }

  onPointer(type) {
    if (type === "down") this.press();
  }

  onKey(code, down) {
    if (code !== "Space" && code !== "Enter") return false;
    if (down) this.press();
    return true;
  }

  controls() {
    return [{ id: "press", label: "FUF.Game.ring.press", icon: "fa-solid fa-hand-back-fist" }];
  }

  onControl(id, down) {
    if (down) this.press();
  }

  status() {
    const done = this.marks.filter(zone => zone.value !== null).length;
    return {
      progress: done / this.marks.length,
      score: this.score(),
      label:
        this.combo > 1 ? t("FUF.Game.combo", { count: this.combo }) : t("FUF.Game.ring.lap", { lap: this.lap + 1, total: this.laps.length })
    };
  }

  #paintBase(ctx) {
    const ink = inks(this);
    const { palette, element } = this;
    backdrop(ctx, this, { ...C, r: 205 });
    glow(ctx, C.x, C.y + 6, 250, ink.shade, ink.light ? 0.25 : 0.7);

    ctx.strokeStyle = ink.metal;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(C.x, C.y, ORBIT, 0, TAU);
    ctx.stroke();

    // aro
    for (const [inner, outer] of [
      [OUTER, OUTER + 9],
      [INNER - 9, INNER]
    ]) {
      ringArc(ctx, C.x, C.y, inner, outer);
      ctx.fillStyle = metal(ctx, C.x - outer, C.y - outer, C.x + outer, C.y + outer, ink);
      ctx.fill("evenodd");
      ctx.strokeStyle = ink.metalDark;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ringArc(ctx, C.x, C.y, INNER, OUTER);
    const channel = ctx.createRadialGradient(C.x, C.y, INNER, C.x, C.y, OUTER);
    channel.addColorStop(0, mix(ink.well, ink.shade, 0.35));
    channel.addColorStop(0.5, mix(ink.well, ink.metal, ink.light ? 0.28 : 0.2));
    channel.addColorStop(1, mix(ink.well, ink.shade, 0.35));
    ctx.fillStyle = channel;
    ctx.fill("evenodd");
    ctx.lineWidth = 1.7;
    ctx.lineCap = "round";
    for (let i = 0; i < 36; i++) {
      const angle = (i / 36) * TAU + 0.087;
      ctx.strokeStyle = fade(ink.light ? ink.metalDark : ink.metalLight, 0.5);
      rune(ctx, (i * 5 + this.seed) % RUNE_COUNT, C.x + Math.cos(angle) * 135, C.y + Math.sin(angle) * 135, 8, angle + Math.PI / 2);
    }
    for (let i = 0; i < 72; i++) {
      const [cos, sin] = [Math.cos((i / 72) * TAU), Math.sin((i / 72) * TAU)];
      const long = i % 6 === 0;
      ctx.strokeStyle = fade(ink.light ? ink.metalDark : ink.metalLight, long ? 0.8 : 0.35);
      ctx.lineWidth = long ? 1.8 : 1;
      ctx.beginPath();
      ctx.moveTo(C.x + cos * (INNER - 13), C.y + sin * (INNER - 13));
      ctx.lineTo(C.x + cos * (INNER - (long ? 22 : 17)), C.y + sin * (INNER - (long ? 22 : 17)));
      ctx.stroke();
    }

    // centro
    const dish = ctx.createRadialGradient(C.x, C.y, 10, C.x, C.y, INNER - 24);
    dish.addColorStop(0, mix(palette.panel, element.color, ink.light ? 0.16 : 0.24));
    dish.addColorStop(1, ink.well);
    ctx.fillStyle = dish;
    ctx.beginPath();
    ctx.arc(C.x, C.y, INNER - 26, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = fade(ink.metal, 0.75);
    ctx.lineWidth = 1.2;
    ctx.stroke();
    for (const turn of [0, 1, 2]) {
      polygon(ctx, C.x, C.y, INNER - 28, 3, -Math.PI / 2 + (turn * TAU) / 9);
      ctx.strokeStyle = fade(ink.metal, 0.4);
      ctx.stroke();
    }
    for (let i = 0; i < 4; i++) stud(ctx, ...this.#point((i * TAU) / 4, OUTER + 5), 7, ink, element, 0.4);
  }

  #arc(from, to, inner = INNER, outer = OUTER) {
    const [a, b] = [this.angleAt(from), this.angleAt(to)];
    ringArc(this.ctx, C.x, C.y, inner, outer, Math.min(a, b), Math.max(a, b));
  }

  #drawZone(ctx, zone, ink) {
    const span = this.span(zone);
    const born = this.reducedMotion ? 1 : easeBack(this.lapTime * 4.5);
    let alpha = 1;
    if (this.temper.veil && zone.value === null) {
      const ahead = span.from - this.travel;
      alpha = this.accessible ? 1 : clamp(1.35 - ahead / (105 * DEG), 0.12, 1);
    }
    if (zone.value !== null) alpha = zone.kind === "miss" ? 0.35 * Math.max(0, 1 - zone.age * 2) : Math.max(0, 1 - zone.age * 2.6);
    if (alpha <= 0) return;
    const grow = zone.value !== null && zone.kind !== "miss" ? zone.age * 40 : 0;
    const swell = zone.master ? 5 : 0;
    const [inner, outer] = [INNER + 2 - swell - grow * 0.4, lerp(INNER, OUTER - 2, born) + swell + grow];
    ctx.save();
    ctx.globalAlpha = alpha;
    const dead = zone.kind === "miss";
    if (!dead) {
      for (const k of [0.15, 0.55]) glow(ctx, ...this.#point(this.angleAt(lerp(span.from, span.to, k)), 135), 58, ink.core, 0.6);
    }
    this.#arc(span.from, span.strike, inner, outer);
    ctx.fillStyle = dead ? this.palette.empty : fade(ink.core, ink.light ? 0.55 : 0.5);
    ctx.fill();
    ctx.strokeStyle = dead ? this.palette.soft : ink.hot;
    ctx.lineWidth = 2;
    ctx.stroke();
    this.#arc(span.strike, span.to, inner - 3, outer + 4);
    ctx.fillStyle = dead ? this.palette.empty : ink.gold;
    ctx.fill();
    ctx.strokeStyle = dead ? this.palette.soft : ink.goldHot;
    ctx.stroke();
    if (!dead) {
      const rim = Math.min(1.6 * DEG, (span.to - span.strike) / 4);
      this.#arc(span.strike + rim, span.to - rim, lerp(inner, outer, 0.52), outer);
      ctx.fillStyle = fade("#ffffff", 0.42);
      ctx.fill();
      ctx.strokeStyle = ink.hot;
      ctx.lineWidth = 2;
      const count = Math.max(1, Math.round((span.strike - span.from) / (9.5 * DEG)));
      for (let i = 0; i < count; i++) {
        const angle = this.angleAt(lerp(span.from, span.strike, (i + 0.5) / count));
        rune(ctx, i * 3 + 1, C.x + Math.cos(angle) * 135, C.y + Math.sin(angle) * 135, 8, angle + Math.PI / 2);
      }
      const [sx, sy] = this.#point(this.angleAt((span.strike + span.to) / 2), (inner + outer) / 2);
      glow(ctx, sx, sy, zone.master ? 62 : 44, ink.gold, 0.55 + 0.2 * Math.sin(this.time * 9));
    }
    ctx.restore();
  }

  draw(ctx) {
    const ink = inks(this);
    stamp(
      ctx,
      layer(this, "base", c => this.#paintBase(c))
    );

    for (const zone of this.marks) {
      const [x, y] = this.#point(zone.orbit, ORBIT);
      const lit = zone.kind === "strike" || zone.kind === "hit";
      const size = (zone.master ? 11 : 7.5) * (lit ? 1.15 : 1);
      if (lit) glow(ctx, x, y, size * 3, zone.kind === "strike" ? ink.gold : ink.core, 0.6);
      ctx.fillStyle = zone.kind === "miss" ? this.palette.empty : ink.metal;
      ctx.beginPath();
      ctx.arc(x, y, size + 2.5, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = ink.metalDark;
      ctx.lineWidth = 1;
      ctx.stroke();
      if (zone.kind !== "miss")
        gem(ctx, x, y, size, zone.kind === "strike" ? { color: ink.gold, glow: "#fff8e0" } : this.element, lit ? 1 : 0.12);
    }

    // prévia da próxima volta
    if (this.zones.every(zone => zone.value !== null) && this.lap + 1 < this.laps.length) {
      const direction = this.direction;
      if (this.temper.turns) this.direction *= -1;
      ctx.globalAlpha = 0.28;
      for (const zone of this.laps[this.lap + 1]) {
        this.#arc(zone.from, zone.to - zone.strike);
        ctx.fillStyle = ink.core;
        ctx.fill();
        this.#arc(zone.to - zone.strike, zone.to);
        ctx.fillStyle = ink.gold;
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      this.direction = direction;
    }
    for (const zone of this.zones) this.#drawZone(ctx, zone, ink);

    this.#drawHeart(ctx, ink);
    this.#drawNeedle(ctx, ink);
    this.pulses.draw(ctx);
  }

  #drawHeart(ctx, ink) {
    const beat = 1 + this.heart * 0.22;
    const charge = clamp(this.score() / 100, 0, 1);
    glow(ctx, C.x, C.y, 70 + charge * 50 + this.heart * 40, ink.core, 0.25 + charge * 0.4 + this.heart * 0.35);
    glyph(ctx, this.core.element, C.x, C.y, 34 * beat, fade(ink.hot, 0.3 + charge * 0.4 + this.heart * 0.3));
  }

  #drawNeedle(ctx, ink) {
    const angle = this.angleAt(this.travel);
    const jammed = this.jam > 0;
    const tip = jammed ? this.palette.danger : ink.gold;
    if (!this.reducedMotion) {
      for (let i = 0; i < 9; i++) {
        const from = this.travel - (i + 1) * 0.045;
        this.#arc(from, from + 0.046, INNER - 4, OUTER + 4);
        ctx.fillStyle = fade(tip, 0.26 * (1 - i / 9) ** 2);
        ctx.fill();
      }
    }
    ctx.save();
    ctx.translate(C.x, C.y);
    ctx.rotate(angle);
    const long = OUTER + 13 + this.kick * 9;
    glow(ctx, long - 16, 0, 34 + this.kick * 22, tip, 0.75);
    const blade = ctx.createLinearGradient(0, -7, 0, 7);
    blade.addColorStop(0, ink.metalLight);
    blade.addColorStop(0.5, ink.light ? ink.metalDark : "#ffffff");
    blade.addColorStop(0.51, ink.metal);
    blade.addColorStop(1, ink.metalDark);
    ctx.fillStyle = blade;
    ctx.beginPath();
    for (const [x, y] of [
      [-34, 0],
      [-22, -6],
      [40, -4.5],
      [56, -9],
      [66, -4],
      [long, 0],
      [66, 4],
      [56, 9],
      [40, 4.5],
      [-22, 6]
    ])
      ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = ink.light ? ink.metalDark : "#120c04";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
    flare(ctx, ...this.#point(angle, long - 4), 13 + this.kick * 18, ink.light ? tip : "#ffffff", 0.9, angle);
    ctx.fillStyle = metal(ctx, C.x - 13, C.y - 13, C.x + 13, C.y + 13, ink);
    ctx.beginPath();
    ctx.arc(C.x, C.y, 13, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = ink.metalDark;
    ctx.stroke();
    gem(ctx, C.x, C.y, 9, this.element, 0.5 + this.heart * 0.5);
  }
}
