// Pêndulo de Dualidade
import { ELEMENTS } from "../constants.js";
import { clamp, t } from "../util.js";
import { Minigame, STAGE } from "./base.js";
import { Pulses, backdrop, easeInOut, easeOut, fade, gem, glyph, inks, layer, lerp, metal, mix, stamp } from "./kit.js";
import { TAU, disc, hint, point, shine, sprite, trace } from "./kit-b.js";

const MID = STAGE.w / 2;
const HORIZON = -46;
const LINE = 326;
const LANE = { center: 140, half: 82 };
const DEPTH = 2.7;
const OPPOSITES = {
  fire: "ice",
  ice: "fire",
  light: "dark",
  dark: "light",
  air: "earth",
  earth: "air",
  bolt: "poison",
  poison: "bolt",
  physical: "light"
};
const WORTH = { perfect: 1, good: 0.58, late: 0.25, miss: 0 };
// quanto da nota vem da maior sequência sem erro
const STREAK = 12;

// Oito tempos por compasso. L/R batida, B as duas, l/r seguido de traços = nota longa.
// Fora o B nunca pede as duas mãos, dá pra jogar só no mouse.
const BARS = {
  easy: ["L.R.L.R.", "L.L.R.R.", "L...R.L.", "L.R...B."],
  steady: ["L.LR..R.", "l--.R.R.", "L.R.LR..", "B...L.R.", "R.L-.LR."],
  hard: ["LR.L.RL.", "l---R.LR", "L.LRB...", "B.L.B.R.", "LRL.RLR."],
  wild: ["LRLR.LRL", "LLRRL.RL", "B.LRB.LR", "LRLRLR.B", "RRL.LLRL", "l--RLRL."]
};
const PLANS = [
  ["easy", "steady", "steady", "hard", "steady", "hard", "hard", "hard"],
  ["steady", "steady", "hard", "hard", "steady", "hard", "wild", "hard"],
  ["steady", "hard", "hard", "wild", "hard", "hard", "wild", "wild"],
  ["steady", "hard", "wild", "hard", "wild", "hard", "wild", "wild", "wild"],
  ["hard", "wild", "hard", "wild", "wild", "hard", "wild", "wild", "wild", "wild"]
];
// compassos que disparam: tudo aperta sem aviso
const SURGES = [0, 1, 1, 2, 3];
const SURGE = 0.82;

const TRAITS = {
  physical: {},
  air: { sway: 15 },
  bolt: { tempo: 1.1 },
  dark: { veiled: true },
  earth: { tempo: 0.94, doubles: 4 },
  fire: { rush: 0.16 },
  ice: { tempo: 0.95, long: true },
  light: { swaps: 3 },
  poison: { rotten: 4 }
};

export class Dual extends Minigame {
  static id = "dual";
  static attribute = "dex";
  static icon = "fa-solid fa-scale-balanced";

  setup() {
    const { step, core, accessible } = this;
    this.trait = TRAITS[core.element] ?? TRAITS.physical;
    this.keysOf = [core.element, OPPOSITES[core.element] ?? "light"];
    this.pair = [this.element, ELEMENTS[this.keysOf[1]]];
    this.clock = 0;
    this.lead = (1.2 - this.level * 0.05 + step.ins * 0.08) * (accessible ? 1.7 : 1);
    const wide = accessible ? 2 : 1;
    this.windows = {
      perfect: (accessible ? 0.045 : 0.032 + step.dex * 0.003 - this.level * 0.0015) * wide,
      good: (accessible ? 0.09 : 0.066 + step.dex * 0.006) * wide,
      late: (accessible ? 0.135 : 0.1 + step.dex * 0.006) * wide
    };
    this.grip = 0.1 + step.wlp * 0.05 + (accessible ? 0.25 : 0);
    // VIG: erros que ainda contam metade
    this.guard = step.mig;
    this.tempo = (accessible ? 82 : 142 + this.level * 11) * (this.trait.tempo ?? 1);
    this.values = [];
    this.strays = 0;
    this.combo = 0;
    this.best = 0;
    this.shown = 0;
    this.press = [0, 0];
    this.held = [false, false];
    this.flames = [0, 0];
    this.pulses = new Pulses();
    this.notes = this.#compose();
    this.total = this.notes.filter(note => !note.rotten).length;
    this.end = Math.max(...this.notes.map(note => note.due + note.length));
  }

  #compose() {
    const notes = [];
    const beat = 30 / this.tempo;
    let at = this.lead + 0.3;
    const plan = PLANS[this.level];
    const surges = this.#surgesOf(plan.length);
    this.beats = [];
    this.surges = [];
    plan.forEach((level, bar) => {
      const pool = this.trait.long && level === "steady" ? ["l--.R.R.", "r---L.L."] : BARS[level];
      let line = pool[Math.floor(this.random() * pool.length)];
      if (this.random() < 0.5) line = line.replace(/[LRlr]/g, side => ({ L: "R", R: "L", l: "r", r: "l" })[side]);
      // fogo acelera aos poucos
      const step = beat * (1 - (this.trait.rush ?? 0) * (bar / plan.length)) * (surges.has(bar) ? SURGE : 1);
      if (surges.has(bar)) this.surges.push(at - 2 * beat);
      for (let i = 0; i < line.length; i++, at += step) {
        if (i % 2 === 0) this.beats.push(at);
        const sign = line[i];
        if (sign === "." || sign === "-") continue;
        const long = sign === sign.toLowerCase() || line[i + 1] === "-" ? line.slice(i + 1).match(/^-*/)[0].length * step : 0;
        for (const lane of { l: [0], r: [1], b: [0, 1] }[sign.toLowerCase()]) notes.push({ due: at, lane, length: long, value: null });
      }
    });
    notes.push({ due: at, lane: 0, length: 0, value: null }, { due: at, lane: 1, length: 0, value: null });
    this.#season(notes);
    return notes.sort((a, b) => a.due - b.due);
  }

  #surgesOf(bars) {
    const out = new Set();
    if (!this.accessible) while (out.size < SURGES[this.level]) out.add(2 + Math.floor(this.random() * (bars - 2)));
    return out;
  }

  #season(notes) {
    const unrest = this.core.instability * (1 - this.step.wlp * 0.2);
    const lonely = () =>
      notes.filter(
        note => !note.length && !note.swap && !note.rotten && notes.every(other => other === note || Math.abs(other.due - note.due) > 0.02)
      );
    const some = (count, apply) => {
      for (let i = 0; i < count; i++) {
        const pool = lonely().slice(3);
        if (pool.length) apply(pool[Math.floor(this.random() * pool.length)]);
      }
    };
    some(this.trait.doubles ?? 0, note => notes.push({ ...note, lane: 1 - note.lane }));
    if (!this.accessible) some((this.trait.swaps ?? 0) + 1 + this.level + Math.round(unrest * 6), note => (note.swap = true));
    // nota podre entra num tempo vago, não pode bater
    for (let i = 0; i < (this.trait.rotten ?? 0) + (this.accessible ? 0 : 1 + this.level); i++) {
      const k = 3 + Math.floor(this.random() * (notes.length - 6));
      const [a, b] = notes.toSorted((x, y) => x.due - y.due).slice(k, k + 2);
      if (b.due - a.due > 0.3 && !a.length)
        notes.push({ due: (a.due + b.due) / 2, lane: Math.floor(this.random() * 2), length: 0, value: null, rotten: true });
    }
  }

  update(dt) {
    this.clock += dt;
    for (const lane of [0, 1]) {
      this.press[lane] = Math.max(0, this.press[lane] - dt * 5);
      this.flames[lane] = Math.max(0, this.flames[lane] - dt * 2.6);
    }
    for (const note of this.notes) this.#age(note);
    if (this.clock > this.surges[0]) this.#surge();
    this.shown += (this.#charge - this.shown) * Math.min(1, dt * 6);
    if (this.clock > this.end + 0.45) this.finish(this.score());
  }

  #age(note) {
    if (note.value === null && this.clock > note.due + this.windows.late) {
      if (note.rotten) note.value = 0;
      else this.#judge(note, "miss");
    }
    if (!note.sustain) return;
    const left = note.due + note.length - this.clock;
    if (left <= this.grip) this.#settle(note, 1);
    else if (!this.held[note.lane]) this.#settle(note, 1 - left / note.length);
    else if (Math.random() < 0.35)
      this.burst(MID + this.#side(note.lane) * LANE.center, LINE, { color: this.pair[note.lane].color, count: 1, speed: 160, life: 0.4 });
  }

  #surge() {
    this.surges.shift();
    this.sound?.play("warn");
    for (const lane of [0, 1])
      this.pulses.add("ring", MID + this.#side(lane) * LANE.center, LINE, { r: 120, color: this.palette.danger, width: 6, life: 0.6 });
  }

  #settle(note, kept) {
    note.sustain = false;
    note.done = true;
    const full = kept > 0.95;
    this.values[note.slot] = note.value * (0.6 + 0.4 * clamp(kept, 0, 1));
    this.flames[note.lane] = full ? 1 : 0;
    if (full) this.sound?.play("good", { combo: this.combo });
    else this.combo = 0;
  }

  #judge(note, grade) {
    if (grade === "miss" && this.forgive()) grade = "good";
    else if (grade === "miss" && this.guard > 0) {
      this.guard--;
      grade = "late";
      this.sound?.play("shield");
    }
    note.value = WORTH[grade];
    note.slot = this.values.length;
    this.values.push(note.value);
    const x = MID + this.#side(note.lane) * LANE.center;
    if (grade === "miss") {
      this.combo = 0;
      this.sound?.play("miss");
      this.hit({ freeze: 0, shake: 5 });
      this.pulses.add("ring", x, LINE, { r: 70, color: this.palette.danger, width: 5 });
      return;
    }
    const perfect = grade === "perfect";
    this.combo++;
    this.best = Math.max(this.best, this.combo);
    note.sustain = note.length > 0;
    note.done = !note.sustain;
    this.flames[note.lane] = perfect ? 1 : 0.6;
    this.sound?.play(perfect ? "perfect" : "good", { combo: this.combo });
    this.hit({ freeze: perfect ? 0.02 : 0, shake: 0 });
    const color = this.pair[note.lane];
    this.burst(x, LINE, {
      color: inks(this).light ? color.color : color.glow,
      count: perfect ? 18 : 9,
      speed: perfect ? 260 : 150,
      gravity: 260
    });
    this.pulses.add("ring", x, LINE, { r: perfect ? 82 : 54, color: perfect ? inks(this).gold : color.color, width: perfect ? 6 : 3 });
    if (perfect) this.pulses.add("flare", x, LINE, { r: 74, color: "#ffffff", life: 0.28 });
  }

  #side(lane) {
    return lane ? 1 : -1;
  }

  get #charge() {
    return this.values.reduce((sum, value) => sum + value, 0) / this.total;
  }

  score() {
    const cost = this.accessible ? 0 : Math.min(14, Math.max(0, this.strays - 1) * 1.5);
    const streak = this.accessible ? this.#charge : this.best / this.total;
    return clamp(this.#charge * (100 - STREAK) + streak * STREAK - cost, 0, 100);
  }

  #strike(lane) {
    this.press[lane] = 1;
    this.held[lane] = true;
    const near = this.notes.filter(
      note => note.lane === lane && note.value === null && Math.abs(note.due - this.clock) <= this.windows.late
    );
    const note = near.sort((a, b) => Math.abs(a.due - this.clock) - Math.abs(b.due - this.clock))[0];
    if (note && !note.rotten)
      return this.#judge(
        note,
        Object.keys(this.windows).find(key => Math.abs(note.due - this.clock) <= this.windows[key])
      );
    this.sound?.play("tap");
    if (!note) return this.strays++;
    note.value = 0;
    if (this.forgive()) return;
    this.strays += 4;
    this.combo = 0;
    this.sound?.play("miss");
    this.hit({ freeze: 0.05, shake: 8 });
    this.burst(MID + this.#side(lane) * LANE.center, LINE, { color: "#8a2fc4", count: 24, speed: 200, gravity: 200 });
  }

  #lanesAt({ x, y }) {
    // a bigorna no meio bate nos dois lados (pra quem joga no mouse)
    if (y > 292 && Math.abs(x - MID) < 52) return [0, 1];
    return [x < MID ? 0 : 1];
  }

  onPointer(type, p) {
    if (type === "down") for (const lane of this.#lanesAt(p)) this.#strike(lane);
    else if (type === "up") this.held = [false, false];
  }

  onKey(code, down) {
    const lanes = {
      ArrowLeft: [0],
      KeyA: [0],
      KeyD: [0],
      ArrowRight: [1],
      KeyL: [1],
      KeyJ: [1],
      KeyK: [1],
      Space: [0, 1],
      ArrowDown: [0, 1]
    }[code];
    if (!lanes) return false;
    for (const lane of lanes) down ? this.#strike(lane) : (this.held[lane] = false);
    return true;
  }

  controls() {
    return [
      { id: "left", label: "FUF.Game.dual.left", icon: ELEMENTS[this.keysOf[0]].icon, hold: true },
      { id: "both", label: "FUF.Game.dual.both", icon: "fa-solid fa-hammer", hold: true },
      { id: "right", label: "FUF.Game.dual.right", icon: ELEMENTS[this.keysOf[1]].icon, hold: true }
    ];
  }

  onControl(id, down) {
    for (const lane of { left: [0], right: [1], both: [0, 1] }[id]) down ? this.#strike(lane) : (this.held[lane] = false);
  }

  status() {
    return {
      progress: this.values.length / this.total,
      timeLeft: Math.max(0, this.end - this.clock),
      label: this.combo > 1 ? t("FUF.Game.combo", { count: this.combo }) : ""
    };
  }

  // perspectiva da pista: z 0 no fundo, 1 na linha
  #project(u, z) {
    const k = 1 / (1 + (1 - z) * DEPTH);
    return { x: MID + u * k, y: HORIZON + (LINE - HORIZON) * k, k };
  }

  draw(ctx) {
    const ink = inks(this);
    stamp(
      ctx,
      layer(this, "road", c => this.#paintRoad(c, ink))
    );
    this.#drawBeats(ctx, ink);
    for (const lane of [0, 1]) this.#drawPad(ctx, lane, ink);
    for (const note of this.notes.toReversed()) this.#drawNote(ctx, note, ink);
    stamp(
      ctx,
      layer(this, "anvil", c => this.#paintAnvil(c, ink))
    );
    this.#drawSeam(ctx, ink);
    this.pulses.draw(ctx);
    hint(ctx, this, 28);
  }

  #paintRoad(ctx, ink) {
    backdrop(ctx, this, { x: MID, y: 120, r: 120 });
    for (const lane of [0, 1]) {
      const side = this.#side(lane);
      const color = this.pair[lane].color;
      const strong = ink.light ? mix(color, "#000000", 0.12) : color;
      const quad = (inner, outer, far = -0.1, near = 1.24) => [
        this.#project(side * inner, far),
        this.#project(side * outer, far),
        this.#project(side * outer, near),
        this.#project(side * inner, near)
      ];
      const [low, high] = [LANE.center - LANE.half, LANE.center + LANE.half];
      const haze = ctx.createRadialGradient(MID + side * 150, LINE, 20, MID + side * 150, LINE, 330);
      haze.addColorStop(0, fade(color, ink.light ? 0.3 : 0.32));
      haze.addColorStop(1, fade(color, 0));
      ctx.fillStyle = haze;
      ctx.fillRect(lane ? MID : 0, 0, MID, STAGE.h);
      trace(ctx, quad(low, high), true);
      const road = ctx.createLinearGradient(0, 40, 0, STAGE.h);
      const dark = ink.light ? mix(this.palette.field, color, 0.16) : mix(this.palette.field, "#000000", 0.35);
      road.addColorStop(0, fade(dark, 0.2));
      road.addColorStop(0.4, fade(dark, 0.86));
      road.addColorStop(1, mix(dark, color, 0.3));
      ctx.fillStyle = road;
      ctx.fill();
      ctx.lineCap = "round";
      for (const u of [LANE.center - 27, LANE.center + 27]) {
        const [a, b] = [this.#project(side * u, 0), this.#project(side * u, 1.24)];
        ctx.strokeStyle = fade(strong, 0.26);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      for (const u of [low, high]) {
        for (const [width, opacity] of [
          [13, 0.14],
          [7, 0.3],
          [2.6, 1]
        ]) {
          trace(
            ctx,
            [
              this.#project(side * (u - width / 2), -0.1),
              this.#project(side * (u + width / 2), -0.1),
              this.#project(side * (u + width / 2), 1.24),
              this.#project(side * (u - width / 2), 1.24)
            ],
            true
          );
          ctx.fillStyle = fade(width < 3 ? (ink.light ? strong : mix(color, "#ffffff", 0.35)) : color, opacity);
          ctx.fill();
        }
      }
    }
  }

  #drawBeats(ctx, ink) {
    ctx.lineWidth = 1.4;
    for (const beat of this.beats) {
      if (beat < this.clock || beat > this.clock + this.lead) continue;
      const z = 1 - (beat - this.clock) / this.lead;
      for (const lane of [0, 1]) {
        const side = this.#side(lane);
        const [a, b] = [this.#project(side * (LANE.center - LANE.half + 4), z), this.#project(side * (LANE.center + LANE.half - 4), z)];
        ctx.strokeStyle = fade(this.pair[lane].color, 0.12 + z * 0.3);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }
  }

  #drawPad(ctx, lane, ink) {
    const side = this.#side(lane);
    const x = MID + side * LANE.center;
    const { color, glow } = this.pair[lane];
    const push = this.press[lane];
    const fire = Math.max(this.flames[lane], this.notes.some(note => note.sustain && note.lane === lane) ? 0.8 : 0);
    if (fire > 0) {
      const height = 150 * easeOut(fire);
      const beam = ctx.createLinearGradient(0, LINE, 0, LINE - height);
      beam.addColorStop(0, fade(ink.light ? color : glow, 0.55 * fire));
      beam.addColorStop(1, fade(color, 0));
      ctx.fillStyle = beam;
      trace(
        ctx,
        [point(x - 46, LINE), point(x + 46, LINE), point(x + 30 - side * 26, LINE - height), point(x - 30 - side * 26, LINE - height)],
        true
      );
      ctx.fill();
    }
    shine(ctx, this, x, LINE, 96, color, 0.35 + push * 0.4 + fire * 0.4);
    const bar = LANE.half - 5;
    ctx.fillStyle = fade(color, 0.45);
    ctx.fillRect(x - bar, LINE - 6 - push * 2, bar * 2, 12 + push * 4);
    ctx.fillStyle = ink.light ? mix(color, "#000000", 0.25) : glow;
    ctx.fillRect(x - bar, LINE - 1.7, bar * 2, 3.4);
    ctx.lineWidth = 3;
    ctx.strokeStyle = ink.light ? mix(color, "#000000", 0.25) : "#ffffff";
    ctx.fillStyle = fade(this.palette.field, 0.75);
    ctx.beginPath();
    ctx.ellipse(x, LINE, 31 - push * 4, 23 - push * 3, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    glyph(ctx, this.keysOf[lane], x, LINE, 12 - push * 2, fade(ink.light ? mix(color, "#000000", 0.2) : color, 0.55 + push * 0.45));
  }

  #noteSprite(lane, ink) {
    const { color, glow } = this.pair[lane];
    return sprite(this, `note-${lane}`, 80, 80, c => {
      c.lineJoin = "round";
      if (lane) {
        c.lineWidth = 7;
        c.strokeStyle = mix(color, "#000000", 0.62);
        trace(c, [point(40, 5), point(68, 40), point(40, 75), point(12, 40)], true);
        c.stroke();
        c.lineWidth = 2.4;
        c.strokeStyle = glow;
        c.stroke();
        gem(c, 40, 40, 34, { color, glow }, 1);
      } else {
        const fill = c.createRadialGradient(31, 27, 2, 40, 40, 31);
        fill.addColorStop(0, mix(glow, "#ffffff", 0.5));
        fill.addColorStop(0.35, mix(color, glow, 0.35));
        fill.addColorStop(1, mix(color, "#000000", 0.4));
        disc(c, 40, 40, 30);
        c.lineWidth = 7;
        c.strokeStyle = mix(color, "#000000", 0.62);
        c.stroke();
        c.fillStyle = fill;
        c.fill();
        c.lineWidth = 2.4;
        c.strokeStyle = glow;
        c.stroke();
      }
      glyph(c, this.keysOf[lane], 40, 40, lane ? 11 : 15, mix(color, "#000000", 0.68));
    });
  }

  #rottenSprite() {
    return sprite(this, "note-rotten", 80, 80, c => {
      c.fillStyle = "#2a0d3e";
      c.strokeStyle = "#c06cf0";
      c.lineWidth = 3;
      c.beginPath();
      for (let i = 0; i < 18; i++)
        c.lineTo(40 + Math.cos((i / 18) * TAU) * (i % 2 ? 22 : 32), 40 + Math.sin((i / 18) * TAU) * (i % 2 ? 22 : 32));
      c.closePath();
      c.fill();
      c.stroke();
      c.lineWidth = 6;
      c.lineCap = "round";
      c.strokeStyle = "#f3d3ff";
      c.beginPath();
      for (const side of [-1, 1]) {
        c.moveTo(32, 40 - 8 * side);
        c.lineTo(48, 40 + 8 * side);
      }
      c.stroke();
    });
  }

  // vento balança, swap troca de pista no meio
  #across(note, z) {
    const home = this.#side(note.lane) * LANE.center;
    if (note.swap) return lerp(-home, home, easeInOut((z - 0.3) / 0.36));
    if (!this.trait.sway) return home;
    return home + Math.sin(z * 9 + note.due * 5) * this.trait.sway * clamp((1 - z) * 4, 0, 1) * 2;
  }

  #drawNote(ctx, note, ink) {
    const z = 1 - (note.due - this.clock) / this.lead;
    if (z < 0 || note.done || (z > 1.24 && !note.sustain)) return;
    const missed = note.value === 0;
    const color = this.pair[note.lane];
    if (note.length) this.#drawTail(ctx, note, z, color, ink);
    if (note.sustain) return;
    const at = this.#project(this.#across(note, z), z);
    const size = 80 * at.k * (note.rotten ? 0.92 : 1);
    ctx.save();
    ctx.globalAlpha = Math.min(1, z * 6) * (missed ? 0.3 : 1) * (this.trait.veiled ? clamp(1 - (z - 0.62) * 4, 0.24, 1) : 1);
    if (note.swap && z < 0.7) this.#drawCrossing(ctx, note, z, ink);
    ctx.fillStyle = fade("#000000", ink.light ? 0.2 : 0.45);
    ctx.beginPath();
    ctx.ellipse(at.x, at.y + size * 0.4, size * 0.34, size * 0.1, 0, 0, TAU);
    ctx.fill();
    if (!missed) shine(ctx, this, at.x, at.y, size * 0.85, note.rotten ? "#8a2fc4" : color.color, 0.6);
    ctx.drawImage(note.rotten ? this.#rottenSprite() : this.#noteSprite(note.lane, ink), at.x - size / 2, at.y - size / 2, size, size);
    ctx.restore();
  }

  #drawTail(ctx, note, z, color, ink) {
    const from = note.sustain ? 1 : z;
    const to = clamp(1 - (note.due + note.length - this.clock) / this.lead, 0, 1.2);
    if (to >= from) return;
    const u = this.#side(note.lane) * LANE.center;
    for (const [half, fill] of [
      [21, fade(color.color, note.value === 0 ? 0.2 : 0.6)],
      [9, fade(ink.light ? "#ffffff" : color.glow, note.value === 0 ? 0.15 : note.sustain ? 1 : 0.7)]
    ]) {
      const [a, b] = [this.#project(u - half, from), this.#project(u + half, from)];
      const [c, d] = [this.#project(u + half, to), this.#project(u - half, to)];
      trace(ctx, [a, b, c, d], true);
      ctx.fillStyle = fill;
      ctx.fill();
    }
  }

  #drawCrossing(ctx, note, z, ink) {
    ctx.save();
    ctx.setLineDash([3, 7]);
    ctx.strokeStyle = fade(ink.gold, 0.9);
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let q = z; q <= 0.9; q += 0.04) {
      const p = this.#project(this.#across(note, q), q);
      ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    ctx.restore();
  }

  #paintAnvil(ctx, ink) {
    const shape = [
      [-86, 338],
      [-46, 330],
      [50, 330],
      [50, 352],
      [30, 360],
      [20, 372],
      [24, 386],
      [44, 398],
      [44, 410],
      [-44, 410],
      [-44, 398],
      [-24, 386],
      [-20, 372],
      [-32, 360],
      [-54, 352]
    ];
    const [left, right] = [this.pair[0].color, this.pair[1].color];
    trace(
      ctx,
      shape.map(([x, y]) => point(MID + x, y)),
      true
    );
    ctx.fillStyle = metal(ctx, 0, 318, 0, 420, ink);
    ctx.fill();
    ctx.lineJoin = "round";
    for (const [color, width] of [
      [ink.metalDark, 5],
      [null, 2]
    ]) {
      const rim = ctx.createLinearGradient(MID - 60, 0, MID + 60, 0);
      rim.addColorStop(0, left);
      rim.addColorStop(1, right);
      ctx.strokeStyle = color ?? rim;
      ctx.lineWidth = width;
      ctx.stroke();
    }
    ctx.fillStyle = fade("#ffffff", 0.5);
    ctx.fillRect(MID - 44, 332, 92, 2.4);
    gem(ctx, MID, 384, 13, this.element, 1);
  }

  #drawSeam(ctx, ink) {
    const top = lerp(326, 46, clamp(this.shown, 0, 1));
    const width = y => 2 + ((y - HORIZON) / (LINE - HORIZON)) * 11;
    ctx.fillStyle = fade(ink.metalDark, 0.55);
    trace(
      ctx,
      [point(MID - width(46) / 2, 46), point(MID + width(46) / 2, 46), point(MID + width(326) / 2, 326), point(MID - width(326) / 2, 326)],
      true
    );
    ctx.fill();
    ctx.strokeStyle = fade(ink.metal, 0.7);
    ctx.lineWidth = 1;
    ctx.stroke();
    if (this.shown < 0.01) return;
    const fill = ctx.createLinearGradient(0, 326, 0, top);
    fill.addColorStop(0, ink.gold);
    fill.addColorStop(1, ink.light ? ink.goldHot : "#ffffff");
    ctx.fillStyle = fill;
    trace(
      ctx,
      [
        point(MID - width(top) / 2, top),
        point(MID + width(top) / 2, top),
        point(MID + width(326) / 2, 326),
        point(MID - width(326) / 2, 326)
      ],
      true
    );
    ctx.fill();
    shine(ctx, this, MID, top, 30, ink.gold, 0.9);
    shine(ctx, this, MID, 330, 50 + this.shown * 40, ink.gold, 0.35 + this.shown * 0.5);
  }
}
