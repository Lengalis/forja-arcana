import { clamp, t } from "../util.js";
import { Minigame, STAGE } from "./base.js";
import {
  Pulses,
  approach,
  arrow,
  backdrop,
  bevel,
  easeBack,
  easeOut,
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
  plate,
  stamp,
  stud
} from "./kit.js";

// mesma ordem das setas do kit
const KEYS = { ArrowRight: 0, KeyD: 0, ArrowDown: 1, KeyS: 1, ArrowLeft: 2, KeyA: 2, ArrowUp: 3, KeyW: 3 };
const NAMES = ["right", "down", "left", "up"];
const VECTORS = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1]
];
const LENGTHS = [4, 5, 5, 6, 7];
const ROW_Y = 158;
const TILE = 66;
const GAP = 12;
const PAD = { x: STAGE.w / 2, y: 330, step: 62, size: 56 };
const SWIPE = 26;
// com essa fração de tempo sobrando já vale o máximo
const QUICK = 0.45;

const TEMPER = {
  physical: {},
  air: { mirrored: true },
  bolt: { pace: 0.84, length: -1 },
  dark: { cursed: 1 },
  earth: { pace: 1.1, length: 1 },
  fire: { burns: true },
  ice: { frozen: true },
  light: { blinds: true },
  poison: { venom: 0.16 }
};

// Sequência de Selos
export class Seals extends Minigame {
  static id = "seals";
  static attribute = "ins";
  static icon = "fa-solid fa-angles-right";

  setup() {
    const { dex, ins, mig, wlp } = this.step;
    this.temper = TEMPER[this.core.element] ?? {};
    this.preview = this.accessible || ins >= 1;
    // VON: erros que não zeram a fileira (2 por degrau acima de d6)
    this.grace = wlp * 2;
    this.pace = (this.temper.pace ?? 1) * (1 + 0.11 * mig + 0.07 * ins);
    const cursed = this.core.instability * 4 * (1 - 0.22 * ins) + Math.max(0, this.level - 1) * 0.24 + (this.temper.cursed ?? 0);
    const bump = this.accessible || this.level === 0 ? 0 : this.level >= 6 ? 2 : this.level > 2 ? 1 : 0;
    this.rows = LENGTHS.map((length, i) =>
      this.#makeRow(
        clamp(length + (this.temper.length ?? 0) + (i < 4 || this.level >= 6 ? bump : 0) - (i > 1 ? Math.floor(dex) : 0), 3, 8),
        i,
        cursed
      )
    );
    this.index = 0;
    this.combo = 0;
    this.stampAge = 9;
    this.stagger = 0;
    this.pressed = [0, 0, 0, 0];
    this.swipe = null;
    this.pulses = new Pulses();
  }

  #makeRow(length, i, cursed) {
    const seals = [];
    for (let k = 0; k < length; k++) {
      let direction = Math.floor(this.random() * 4);
      // nunca três iguais seguidas
      if (k > 1 && seals[k - 1].direction === direction && seals[k - 2].direction === direction)
        direction = (direction + 1 + Math.floor(this.random() * 3)) % 4;
      seals.push({ direction, cursed: false, frozen: false, lit: 0 });
    }
    const pick = () => seals[Math.floor(this.random() * length)];
    const cracks = i === 0 ? 0 : Math.floor(cursed * (0.5 + i * 0.12) + this.random());
    for (let k = 0; k < Math.min(cracks, Math.ceil(length / 2)); k++) pick().cursed = true;
    if (this.temper.frozen && i > 0) for (let k = 0; k < 1 + (i > 2); k++) pick().frozen = true;
    const limit = (0.5 + 0.37 * length) * this.pace * (this.accessible ? 1 : Math.max(0.68, 0.94 - this.level * 0.034));
    return { seals, limit, left: limit, at: 0, errors: 0, value: null, mirrored: !!this.temper.mirrored && i % 2 === 1, age: 0 };
  }

  get row() {
    return this.rows[this.index];
  }

  update(dt) {
    this.stampAge += dt;
    this.stagger = Math.max(0, this.stagger - dt);
    for (let i = 0; i < 4; i++) this.pressed[i] = approach(this.pressed[i], 0, 12, dt);
    for (const row of this.rows.slice(Math.max(0, this.index - 1), this.index + 1)) {
      row.age += dt;
      for (const seal of row.seals) if (seal.lit) seal.lit = Math.min(1, seal.lit + dt * 5);
    }
    if (this.accessible) return;
    const { row } = this;
    const before = row.left / row.limit;
    row.left -= dt;
    const now = row.left / row.limit;
    if (before > 0.25 && now <= 0.25) this.sound?.play("warn");
    if (row.left <= 0) this.#breakRow();
  }

  #breakRow() {
    const { row } = this;
    if (this.forgive()) {
      row.left = row.limit * 0.5;
      return;
    }
    row.value = 0.5 * (row.at / row.seals.length);
    this.combo = 0;
    this.sound?.play("miss");
    this.hit({ shake: 9 });
    this.#advance();
  }

  press(direction) {
    this.pressed[direction] = 1;
    const { row } = this;
    const seal = row.seals[row.at];
    const wanted = seal.cursed ? (seal.direction + 2) % 4 : seal.direction;
    if (direction !== wanted) return this.#stumble();
    const ink = inks(this);
    const { x, y } = this.#place(row, row.at);
    if (seal.frozen) {
      seal.frozen = false;
      this.sound?.play("strike");
      this.burst(x, y, { color: ink.hot, count: 14, speed: 170, gravity: 300 });
      return;
    }
    seal.lit = 0.01;
    row.at++;
    this.combo++;
    this.sound?.play("tap", { combo: this.combo });
    const color = seal.cursed ? this.palette.danger : ink.gold;
    this.burst(x, y, { color, count: 9, speed: 150, size: 2.2 });
    this.pulses.add("glow", x, y, { r: 62, color, life: 0.3 });
    if (row.at === row.seals.length) this.#seal();
  }

  #stumble() {
    const { row } = this;
    this.combo = 0;
    this.stagger = 0.22;
    if (this.forgive()) return;
    row.errors++;
    this.sound?.play("miss");
    this.hit({ freeze: 0, shake: 7 });
    if (this.accessible) return;
    if (this.temper.venom) row.left -= row.limit * this.temper.venom;
    if (this.grace > 0) this.grace--;
    else {
      row.at = 0;
      for (const seal of row.seals) seal.lit = 0;
    }
  }

  #seal() {
    const { row } = this;
    const ink = inks(this);
    const speed = this.accessible ? 1 : clamp(row.left / row.limit / QUICK, 0, 1);
    row.value = clamp(0.6 + 0.4 * speed - row.errors * 0.12, 0.4, 1);
    const last = this.index === this.rows.length - 1;
    this.sound?.play("perfect", { combo: this.index * 2 });
    this.hit({ freeze: last ? 0.12 : 0.045, shake: last ? 9 : 4 });
    const mark = this.#mark(this.index);
    this.pulses.add("ring", STAGE.w / 2, ROW_Y, { r: last ? 420 : 300, color: ink.gold, life: 0.5, width: 7 });
    this.pulses.add("flare", mark.x, mark.y, { r: 46, color: ink.goldHot, life: 0.5, delay: 0.1 });
    this.burst(mark.x, mark.y, { color: ink.gold, count: 18, speed: 160 });
    this.stampAge = 0;
    this.#advance();
  }

  #advance() {
    if (this.index === this.rows.length - 1) return this.finish(this.score());
    this.index++;
  }

  score() {
    const total = this.rows.reduce((sum, row) => sum + row.seals.length, 0);
    return (this.rows.reduce((sum, row) => sum + (row.value ?? (row.at / row.seals.length) * 0.4) * row.seals.length, 0) / total) * 100;
  }

  onKey(code, down) {
    if (!(code in KEYS)) return false;
    if (down) this.press(KEYS[code]);
    return true;
  }

  onPointer(type, point) {
    if (type === "down") {
      const hit = NAMES.findIndex((_, i) => {
        const button = this.#button(i);
        return Math.max(Math.abs(point.x - button.x), Math.abs(point.y - button.y)) < PAD.size / 2 + 4;
      });
      this.swipe = hit < 0 ? point : null;
      if (hit >= 0) this.press(hit);
    } else if (type === "up") this.swipe = null;
    else if (this.swipe) {
      const [dx, dy] = [point.x - this.swipe.x, point.y - this.swipe.y];
      if (Math.hypot(dx, dy) < SWIPE) return;
      this.swipe = null;
      this.press(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 2) : dy > 0 ? 1 : 3);
    }
  }

  controls() {
    return [2, 3, 1, 0].map(i => ({ id: NAMES[i], label: `FUF.Game.seals.${NAMES[i]}`, icon: `fa-solid fa-arrow-${NAMES[i]}` }));
  }

  onControl(id, down) {
    if (down) this.press(NAMES.indexOf(id));
  }

  status() {
    const { row } = this;
    const seal = row.seals[Math.min(row.at, row.seals.length - 1)];
    const name = t(`FUF.Game.seals.${NAMES[seal.direction]}`);
    const label = this.accessible
      ? seal.cursed
        ? t("FUF.Game.seals.cracked", { direction: name })
        : name
      : this.combo > 2
        ? t("FUF.Game.combo", { count: this.combo })
        : t("FUF.Game.seals.row", { row: this.index + 1, total: this.rows.length });
    const progress = (this.index + row.at / row.seals.length) / this.rows.length;
    return { progress, score: this.score(), label, ...(this.accessible ? {} : { timeLeft: Math.max(0, row.left) }) };
  }

  #place(row, i) {
    const count = row.seals.length;
    const slot = row.mirrored ? count - 1 - i : i;
    return { x: STAGE.w / 2 + (slot - (count - 1) / 2) * (TILE + GAP), y: ROW_Y };
  }

  #button(i) {
    const [dx, dy] = VECTORS[i];
    return { x: PAD.x + dx * PAD.step, y: PAD.y + (dy < 0 ? -PAD.step : 0) };
  }

  #mark(i) {
    return { x: STAGE.w / 2 + (i - (LENGTHS.length - 1) / 2) * 44, y: 44 };
  }

  #paintBase(ctx) {
    const ink = inks(this);
    backdrop(ctx, this, { x: STAGE.w / 2, y: ROW_Y, r: 210 });
    glow(ctx, STAGE.w / 2, ROW_Y, 330, ink.shade, ink.light ? 0.14 : 0.5);
    plate(ctx, 118, 216, STAGE.w - 236, 17, ink, { cut: 7, width: 4 });
    stud(ctx, 118, 224.5, 11, ink, this.element, 0.9);
    stud(ctx, STAGE.w - 118, 224.5, 11, ink, this.element, 0.9);
    ctx.strokeStyle = ink.metal;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(this.#mark(0).x - 60, 44);
    ctx.lineTo(this.#mark(LENGTHS.length - 1).x + 60, 44);
    ctx.stroke();
    LENGTHS.forEach((_, i) => {
      const { x, y } = this.#mark(i);
      ctx.fillStyle = metal(ctx, x - 14, y - 14, x + 14, y + 14, ink);
      ctx.beginPath();
      ctx.arc(x, y, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = ink.metalDark;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = ink.well;
      ctx.beginPath();
      ctx.arc(x, y, 10.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
  }

  draw(ctx) {
    const ink = inks(this);
    stamp(
      ctx,
      layer(this, "base", c => this.#paintBase(c))
    );
    this.#drawMarks(ctx, ink);
    this.#drawPressure(ctx, ink);
    const past = this.rows[this.index - 1];
    if (past && past.age < 9 && this.stampAge < 0.3 && past.value > 0.4)
      this.#drawRow(ctx, ink, past, 1 + this.stampAge * 0.9, 1 - this.stampAge / 0.3);
    if (this.phase === "done") this.#drawRow(ctx, ink, this.row, 1, 1);
    else this.#drawRow(ctx, ink, this.row, 1, 1, this.reducedMotion ? 1 : clamp(this.row.age * 5, 0, 1));
    if (this.preview && this.rows[this.index + 1]) this.#drawPreview(ctx, ink, this.rows[this.index + 1]);
    this.#drawPad(ctx, ink);
    this.pulses.draw(ctx);
  }

  #drawMarks(ctx, ink) {
    this.rows.forEach((row, i) => {
      const { x, y } = this.#mark(i);
      if (row.value === null) {
        if (i === this.index) glow(ctx, x, y, 22, ink.core, 0.6);
        return;
      }
      if (row.value <= 0.4) {
        ctx.strokeStyle = this.palette.danger;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(x - 5, y - 5);
        ctx.lineTo(x + 5, y + 5);
        ctx.moveTo(x + 5, y - 5);
        ctx.lineTo(x - 5, y + 5);
        ctx.stroke();
        return;
      }
      const golden = row.value >= 0.95;
      glow(ctx, x, y, 28, golden ? ink.gold : ink.core, 0.7);
      gem(ctx, x, y, 11, golden ? { color: ink.gold, glow: "#fff8e0" } : this.element, 1);
    });
  }

  #drawPressure(ctx, ink) {
    const { row } = this;
    const left = this.accessible ? 1 : clamp(row.left / row.limit, 0, 1);
    const [x, w] = [130, STAGE.w - 260];
    const low = left < 0.25;
    const color = low ? this.palette.danger : left > QUICK ? ink.gold : ink.core;
    const fill = ctx.createLinearGradient(x, 0, x + w, 0);
    fill.addColorStop(0, mix(color, ink.shade, ink.light ? 0.05 : 0.4));
    fill.addColorStop(1, color);
    ctx.fillStyle = fill;
    ctx.fillRect(x, 221, w * left, 7);
    glow(ctx, x + w * left, 224.5, low ? 26 + 6 * Math.sin(this.time * 18) : 20, color, 0.9);
    ctx.fillStyle = fade(this.palette.text, 0.6);
    ctx.fillRect(x + w * QUICK - 0.75, 218, 1.5, 13);
  }

  #drawRow(ctx, ink, row, scale, alpha, enter = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(STAGE.w / 2, ROW_Y);
    ctx.scale(scale, scale);
    ctx.translate(-STAGE.w / 2, -ROW_Y);
    if (row.at > 1) {
      const from = this.#place(row, 0);
      const to = this.#place(row, row.at - 1);
      ctx.strokeStyle = fade(ink.gold, 0.65);
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
    }
    row.seals.forEach((seal, i) => {
      const { x, y } = this.#place(row, i);
      const arrive = easeBack(clamp(enter * (1 + row.seals.length * 0.12) - i * 0.12, 0, 1));
      if (arrive > 0.02) this.#drawTile(ctx, ink, row, seal, i, x, y + (1 - arrive) * 26, arrive);
    });
    ctx.restore();
  }

  #tileArt(ink, kind) {
    const colors = { plain: ink.metal, active: ink.gold, cursed: this.palette.danger, done: ink.gold };
    return layer(
      this,
      `tile-${kind}`,
      ctx => {
        ctx.translate(60, 60);
        const half = TILE / 2;
        const tint =
          kind === "plain"
            ? ink
            : {
                ...ink,
                metal: mix(ink.metal, colors[kind], 0.6),
                metalLight: mix(ink.metalLight, colors[kind], 0.4),
                metalDark: mix(ink.metalDark, colors[kind], 0.25)
              };
        if (kind !== "plain") glow(ctx, 0, 0, half * 1.65, colors[kind], ink.light ? 0.55 : 0.5);
        for (const turn of [Math.PI / 4, 0]) {
          ctx.save();
          ctx.rotate(turn);
          const side = turn ? half * 0.86 : half;
          bevel(ctx, -side, -side, side * 2, side * 2, turn ? 3 : 9);
          ctx.fillStyle = metal(ctx, -side, -side, side, side, tint);
          ctx.fill();
          ctx.strokeStyle = tint.metalDark;
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.restore();
        }
        bevel(ctx, -half + 5, -half + 5, TILE - 10, TILE - 10, 7);
        const well = ctx.createRadialGradient(0, 0, 4, 0, 0, half);
        well.addColorStop(0, mix(ink.well, kind === "plain" ? this.element.color : colors[kind], kind === "done" ? 0.5 : 0.22));
        well.addColorStop(1, ink.well);
        ctx.fillStyle = well;
        ctx.fill();
        ctx.strokeStyle = tint.metalDark;
        ctx.stroke();
        bevel(ctx, -half + 9, -half + 9, TILE - 18, TILE - 18, 5);
        ctx.strokeStyle = fade(tint.metal, 0.55);
        ctx.lineWidth = 1;
        ctx.stroke();
        if (kind === "cursed") {
          ctx.strokeStyle = fade(this.palette.danger, 0.75);
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          for (const crack of [
            [-28, -14, -19, -8, -21, 1, -12, 6],
            [28, 12, 20, 8, 22, -2, 15, -7],
            [-6, 28, -3, 21, -9, 17]
          ]) {
            ctx.moveTo(crack[0], crack[1]);
            for (let k = 2; k < crack.length; k += 2) ctx.lineTo(crack[k], crack[k + 1]);
          }
          ctx.stroke();
        }
      },
      0,
      120,
      120
    );
  }

  #drawTile(ctx, ink, row, seal, i, x, y, arrive) {
    const active = i === row.at && row === this.row;
    const done = seal.lit > 0;
    const pop = done && !this.reducedMotion ? 1 + 0.24 * (1 - easeOut(seal.lit)) : 1;
    const jolt = active && this.stagger > 0 && !this.reducedMotion ? Math.sin(this.stagger * 90) * 6 : 0;
    const size = (active ? 1.13 : 1) * pop * lerp(0.6, 1, clamp(arrive, 0, 1));
    const art = this.#tileArt(ink, done ? "done" : seal.cursed ? "cursed" : active ? "active" : "plain");
    ctx.save();
    ctx.globalAlpha *= clamp(arrive, 0, 1);
    ctx.translate(x + jolt, y);
    ctx.scale(size, size);
    if (active) glow(ctx, 0, 0, 74, seal.cursed ? this.palette.danger : ink.gold, 0.35 + 0.15 * Math.sin(this.time * 8));
    ctx.drawImage(art, -60, -60, 120, 120);
    if (this.#hidden(row, i)) this.#drawVeil(ctx, ink);
    else this.#drawArrow(ctx, ink, seal, done, active);
    if (seal.frozen) {
      ctx.fillStyle = fade(ink.light ? "#8ecbf0" : "#bfe6ff", 0.42);
      bevel(ctx, -29, -29, 58, 58, 7);
      ctx.fill();
      ctx.strokeStyle = fade("#ffffff", 0.9);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (const [ax, ay, bx, by] of [
        [-24, -10, -8, -26],
        [-24, 2, 2, -24],
        [10, 24, 24, 10]
      ]) {
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
      }
      ctx.stroke();
      ctx.strokeStyle = ink.core;
      bevel(ctx, -29, -29, 58, 58, 7);
      ctx.stroke();
    }
    ctx.restore();
  }

  // fogo queima do fim pro começo, luz só mostra a atual e a próxima
  #hidden(row, i) {
    if (this.accessible || row !== this.row || i <= row.at) return false;
    if (this.temper.blinds) return i > row.at + 1 && row.age > 0.55;
    if (!this.temper.burns) return false;
    const spent = 1 - row.left / row.limit;
    return spent > 0.38 + (0.42 * (row.seals.length - 1 - i)) / row.seals.length;
  }

  #drawVeil(ctx, ink) {
    if (this.temper.burns) {
      glyph(ctx, "fire", 0, 1, 15 + Math.sin(this.time * 11) * 1.2, fade(ink.core, 0.8));
      return;
    }
    flare(ctx, 0, 0, 20, ink.hot, 0.8, this.time);
  }

  #drawArrow(ctx, ink, seal, done, active) {
    if (seal.cursed) {
      // marca de inversão, pra não depender só da cor
      arrow(ctx, 0, -3, 16, seal.direction, done ? ink.goldHot : this.palette.danger);
      arrow(ctx, 0, -3, 10.5, seal.direction, done ? ink.gold : ink.well);
      ctx.strokeStyle = done ? ink.goldHot : this.palette.danger;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-8, 21);
      ctx.lineTo(8, 21);
      for (const side of [-1, 1]) {
        ctx.moveTo(side * 4.5, 17.5);
        ctx.lineTo(side * 8.5, 21);
        ctx.lineTo(side * 4.5, 24.5);
      }
      ctx.stroke();
      return;
    }
    const color = done || active ? (ink.light ? ink.goldHot : ink.gold) : ink.light ? ink.hot : mix(ink.core, ink.hot, 0.35);
    glow(ctx, 0, 0, 30, color, ink.light ? 0.25 : 0.5);
    arrow(ctx, 0, 0, 19, seal.direction, color);
    if (!ink.light) arrow(ctx, 0, 0, 11, seal.direction, fade("#ffffff", done || active ? 0.65 : 0.35));
  }

  #drawPreview(ctx, ink, row) {
    ctx.save();
    ctx.globalAlpha = 0.62;
    row.seals.forEach((seal, i) => {
      const slot = row.mirrored ? row.seals.length - 1 - i : i;
      const x = STAGE.w / 2 + (slot - (row.seals.length - 1) / 2) * 21;
      arrow(ctx, x, 92, 7, seal.direction, seal.cursed ? this.palette.danger : ink.light ? ink.hot : ink.core);
    });
    ctx.restore();
  }

  #drawPad(ctx, ink) {
    const half = PAD.size / 2;
    const art = layer(
      this,
      "key",
      c => {
        c.translate(60, 60);
        plate(c, -half, -half, PAD.size, PAD.size, ink, { cut: 10, width: 5, fill: mix(this.palette.raised, ink.well, 0.35) });
      },
      0,
      120,
      120
    );
    for (let i = 0; i < 4; i++) {
      const { x, y } = this.#button(i);
      const push = this.pressed[i];
      if (push > 0.02) glow(ctx, x, y, 62, ink.gold, push * 0.8);
      const size = 120 * (1 - push * 0.09);
      ctx.drawImage(art, x - size / 2, y - size / 2, size, size);
      arrow(ctx, x, y, 14 * (1 - push * 0.1), i, push > 0.25 ? (ink.light ? ink.goldHot : ink.gold) : this.palette.text);
    }
  }
}
