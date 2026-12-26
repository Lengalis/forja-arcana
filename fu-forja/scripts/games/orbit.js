// Canalização em Órbita
import { clamp, t } from "../util.js";
import { Minigame, STAGE } from "./base.js";
import { Pulses, backdrop, easeOut, fade, flare, inks, layer, mix, rune, stamp } from "./kit.js";
import { TAU, disc, distance, hint, point, runeRing, shine, sprite, sword } from "./kit-b.js";

const C = { x: STAGE.w / 2, y: STAGE.h / 2 };
const ORBITS = [
  { rx: 252, ry: 146, tilt: -0.1 },
  { rx: 160, ry: 116, tilt: 0.14 }
];
const BLADE = { x: C.x, top: 34, size: 352 };
const COUNT = 14;
const RADIUS = 27;
const SOUL = 6;
const KEY_SPEED = 430;
const WORTH = { perfect: 1, good: 0.62, late: 0.3, miss: 0 };

const TRAITS = {
  physical: {},
  air: { drift: 0.34 },
  bolt: { beat: 0.86 },
  dark: { veiled: true },
  earth: { beat: 1.08, sparkSize: 14, sparkSpeed: 0.72 },
  fire: { split: true },
  ice: { creep: true },
  light: { twins: true },
  poison: { cloud: true }
};

const onOrbit = ({ rx, ry, tilt }, angle) => {
  const [x, y] = [Math.cos(angle) * rx, Math.sin(angle) * ry];
  return point(C.x + x * Math.cos(tilt) - y * Math.sin(tilt), C.y + x * Math.sin(tilt) + y * Math.cos(tilt));
};

export class Orbit extends Minigame {
  static id = "orbit";
  static attribute = "dex";
  static icon = "fa-solid fa-circle-notch";

  setup() {
    const { step, core, accessible } = this;
    this.trait = TRAITS[core.element] ?? TRAITS.physical;
    this.clock = 0;
    this.count = accessible || this.level === 0 ? 12 : COUNT + Math.floor((this.level - 1) / 2) * 2;
    this.beat = (accessible ? 1.3 : Math.max(0.54, 0.84 - this.level * 0.038)) * (this.trait.beat ?? 1);
    this.lead = (1.06 + step.ins * 0.14 - (accessible ? 0 : this.level * 0.022)) * (accessible ? 1.7 : 1);
    const wide = accessible ? 1.9 : 1;
    this.windows = {
      perfect: (accessible ? 0.05 : Math.max(0.022, 0.035 + step.dex * 0.006 - this.level * 0.0017)) * wide,
      good: (accessible ? 0.105 : Math.max(0.058, 0.088 + step.dex * 0.012 - this.level * 0.0028)) * wide,
      late: (accessible ? 0.18 : Math.max(0.105, 0.152 + step.dex * 0.014 - this.level * 0.0045)) * wide
    };
    this.reach = RADIUS + (accessible ? 22 : 7 + step.dex * 3);
    this.mercy = 0.9 + step.mig * 0.35;
    this.sting = Math.max(1.5, 5.5 - step.mig * 1.4);
    this.soul = { x: C.x, y: C.y + 120, safe: 0, trail: [] };
    this.keys = new Set();
    this.byKeys = false;
    this.combo = 0;
    this.hurt = 0;
    this.values = [];
    this.streams = [];
    this.clouds = [];
    this.lit = 0;
    this.pulses = new Pulses();
    this.orbs = this.#compose();
    this.sparks = accessible ? [] : this.#ambush();
    this.canvas.style.cursor = "none";
  }

  #compose() {
    const orbs = [];
    let angle = this.random() * TAU;
    let turn = this.random() < 0.5 ? 1 : -1;
    let due = this.lead + 0.35;
    for (let i = 0; i < this.count; i++) {
      const twin = this.trait.twins && i % 4 === 3;
      const ring = i % 5 === 2 || i % 5 === 4 ? 1 : 0;
      angle = twin ? angle + Math.PI : angle + turn * (0.85 + this.random() * 0.65);
      // longe da espada, senão não dá pra ver
      while (Math.abs(onOrbit(ORBITS[ring], angle).x - C.x) < 74) angle += turn * 0.12;
      if (this.random() < 0.3) turn *= -1;
      const at = onOrbit(ORBITS[ring], angle);
      orbs.push({ ...at, ring, angle, due, state: "wait", drift: turn * (this.trait.drift ?? 0) });
      // varia o ritmo a cada quatro
      const short = this.trait.twins ? i % 4 === 2 : i % 6 === 4;
      due += this.beat * (short ? 0.72 : i % 4 === 3 ? 1.25 : 1);
    }
    return orbs;
  }

  #ambush() {
    const unrest = this.core.instability * (1 - this.step.wlp * 0.2);
    const sparks = [];
    this.orbs.forEach((orb, i) => {
      const next = this.orbs[i + 1];
      if (i < 1 || !next || this.random() > 0.58 + this.level * 0.08 + unrest) return;
      const aim = point((orb.x + next.x) / 2, (orb.y + next.y) / 2);
      const angle = this.random() * TAU;
      const speed = (195 + this.level * 17 + unrest * 160) * (this.trait.sparkSpeed ?? 1) * (1 - this.step.wlp * 0.1);
      const travel = 330;
      const meet = orb.due + (next.due - orb.due) * 0.5;
      sparks.push({
        x: aim.x - Math.cos(angle) * travel,
        y: aim.y - Math.sin(angle) * travel,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        wait: Math.max(0.2, meet - travel / speed),
        r: this.trait.sparkSize ?? 8,
        fork: this.trait.split ? travel / speed : null,
        seed: this.random() * 99
      });
    });
    return sparks;
  }

  update(dt) {
    this.clock += dt;
    this.#moveSoul(dt);
    for (const orb of this.orbs) this.#ageOrb(orb, dt);
    this.#moveSparks(dt);
    for (const stream of this.streams) stream.k += dt / 0.45;
    for (const stream of this.streams.filter(s => s.k >= 1)) this.#arrive(stream);
    this.streams = this.streams.filter(s => s.k < 1);
    this.clouds = this.clouds.filter(cloud => (cloud.left -= dt) > 0);
    if (this.clouds.some(cloud => distance(cloud, this.soul) < cloud.r - 6)) this.#wound();
    if (this.orbs.every(orb => orb.state === "done") && !this.streams.length) this.finish(this.score());
  }

  #moveSoul(dt) {
    const { soul, keys } = this;
    const [dx, dy] = [keys.has("right") - keys.has("left"), keys.has("down") - keys.has("up")];
    if (dx || dy) {
      const k = (KEY_SPEED * dt) / Math.hypot(dx, dy);
      soul.x = clamp(soul.x + dx * k, 14, STAGE.w - 14);
      soul.y = clamp(soul.y + dy * k, 14, STAGE.h - 14);
    }
    soul.safe = Math.max(0, soul.safe - dt);
    soul.trail.push(point(soul.x, soul.y));
    if (soul.trail.length > 9) soul.trail.shift();
  }

  #ageOrb(orb, dt) {
    if (orb.state === "done") return;
    if (orb.state === "wait" && this.clock >= orb.due - this.lead) orb.state = "live";
    if (orb.state === "live" && orb.drift) Object.assign(orb, onOrbit(ORBITS[orb.ring], (orb.angle += orb.drift * dt)));
    if (this.clock > orb.due + this.windows.late) this.#judge(orb, "miss");
  }

  #moveSparks(dt) {
    const born = [];
    for (const spark of this.sparks) {
      if ((spark.wait -= dt) > 0) continue;
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      if (spark.fork !== null && (spark.fork -= dt) <= 0) {
        spark.fork = null;
        for (const turn of [-0.42, 0.42]) {
          const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
          born.push({
            ...spark,
            vx: spark.vx * cos - spark.vy * sin,
            vy: spark.vx * sin + spark.vy * cos,
            r: spark.r * 0.75,
            seed: spark.seed + turn
          });
        }
        this.burst(spark.x, spark.y, { color: "#ff7a3c", count: 8, speed: 120 });
      }
      if (distance(spark, this.soul) < spark.r + SOUL && this.#wound()) spark.gone = true;
      if (spark.x < -60 || spark.x > STAGE.w + 60 || spark.y < -60 || spark.y > STAGE.h + 60)
        spark.gone = (spark.out = (spark.out ?? 0) + dt) > 2;
    }
    this.sparks = [...this.sparks, ...born].filter(spark => !spark.gone);
  }

  // true se acertou o jogador
  #wound() {
    if (this.soul.safe > 0) return false;
    this.soul.safe = this.mercy;
    if (this.forgive()) return true;
    this.hurt++;
    this.combo = 0;
    this.sound?.play("miss");
    this.hit({ freeze: 0.05, shake: 9 });
    this.pulses.add("ring", this.soul.x, this.soul.y, { r: 60, color: this.palette.danger, width: 5 });
    this.burst(this.soul.x, this.soul.y, { color: "#ff6a4a", count: 22, speed: 240 });
    return true;
  }

  #judge(orb, grade) {
    orb.state = "done";
    if (grade === "miss" && this.forgive()) grade = "good";
    this.values.push(WORTH[grade]);
    if (grade === "miss") {
      this.combo = 0;
      this.sound?.play("miss");
      this.burst(orb.x, orb.y, { color: this.palette.soft, count: 8, speed: 90, gravity: 200 });
      if (this.trait.cloud && !this.accessible) this.clouds.push({ x: orb.x, y: orb.y, r: 46, left: 3.2 });
      return;
    }
    this.combo++;
    const perfect = grade === "perfect";
    const ink = inks(this);
    this.sound?.play(perfect ? "perfect" : "good", { combo: this.combo });
    this.hit({ freeze: perfect ? 0.035 : 0.015 });
    this.burst(orb.x, orb.y, { color: perfect ? ink.gold : undefined, count: perfect ? 22 : 10, speed: perfect ? 260 : 150 });
    this.pulses.add("ring", orb.x, orb.y, { r: perfect ? 74 : 50, color: perfect ? ink.gold : ink.core, width: perfect ? 6 : 3 });
    if (perfect) this.pulses.add("flare", orb.x, orb.y, { r: 66, color: ink.goldHot });
    this.streams.push({ from: point(orb.x, orb.y), k: 0, perfect, slot: this.values.length - 1 });
  }

  #arrive({ perfect, slot }) {
    const y = this.#runeAt(slot);
    this.lit++;
    this.pulses.add("glow", BLADE.x, y, { r: perfect ? 60 : 40, color: perfect ? inks(this).gold : this.element.color });
    if (this.lit === this.count) this.pulses.add("flare", BLADE.x, C.y - 40, { r: 170, color: "#ffffff", life: 0.7 });
  }

  #runeAt(slot) {
    return BLADE.top + BLADE.size * (0.64 - (slot / Math.max(1, this.count - 1)) * 0.5);
  }

  score() {
    return clamp((this.values.reduce((sum, value) => sum + value, 0) / this.count) * 100 - this.hurt * this.sting, 0, 100);
  }

  #tap(target) {
    if (!target) return;
    const off = Math.abs(this.clock - target.due);
    const grade = Object.keys(this.windows).find(key => off <= this.windows[key]);
    if (grade) this.#judge(target, grade);
    else {
      target.nudge = this.clock;
      this.sound?.play("tap");
    }
  }

  get #next() {
    return this.orbs.filter(orb => orb.state === "live").sort((a, b) => a.due - b.due)[0];
  }

  #under() {
    return this.orbs.filter(orb => orb.state === "live" && distance(orb, this.soul) <= this.reach).sort((a, b) => a.due - b.due)[0];
  }

  onPointer(type, p) {
    this.byKeys = false;
    this.soul.x = clamp(p.x, 0, STAGE.w);
    this.soul.y = clamp(p.y, 0, STAGE.h);
    if (type === "down") this.#tap(this.#under());
  }

  onKey(code, down) {
    const way = {
      ArrowLeft: "left",
      KeyA: "left",
      ArrowRight: "right",
      KeyD: "right",
      ArrowUp: "up",
      KeyW: "up",
      ArrowDown: "down",
      KeyS: "down"
    }[code];
    if (way) {
      this.byKeys = true;
      down ? this.keys.add(way) : this.keys.delete(way);
      return true;
    }
    if (!["Space", "Enter", "KeyZ", "KeyX"].includes(code)) return false;
    // no mouse bate onde está o cursor, no teclado vai no próximo orbe
    if (down) this.#tap(this.byKeys ? this.#next : (this.#under() ?? this.#next));
    return true;
  }

  controls() {
    return [{ id: "tap", label: "FUF.Game.orbit.tap", icon: "fa-solid fa-circle-notch" }];
  }

  onControl(id, down = true) {
    if (down) this.#tap(this.#next);
  }

  status() {
    return {
      progress: this.values.length / this.count,
      timeLeft: Math.max(0, this.orbs.at(-1).due - this.clock),
      label: this.combo > 1 ? t("FUF.Game.combo", { count: this.combo }) : ""
    };
  }

  draw(ctx) {
    const ink = inks(this);
    stamp(
      ctx,
      layer(this, "scene", c => this.#paintScene(c, ink))
    );
    this.#drawBlade(ctx, ink);
    this.#drawLink(ctx, ink);
    for (const cloud of this.clouds) this.#drawCloud(ctx, cloud);
    for (const orb of this.orbs.toReversed()) if (orb.state === "live") this.#drawOrb(ctx, orb, ink);
    for (const stream of this.streams) this.#drawStream(ctx, stream, ink);
    for (const spark of this.sparks) this.#drawSpark(ctx, spark, ink);
    this.pulses.draw(ctx);
    this.#drawSoul(ctx, ink);
    hint(ctx, this, 398);
  }

  #paintScene(ctx, ink) {
    backdrop(ctx, this, { r: 150 });
    ctx.save();
    ctx.strokeStyle = ink.metal;
    for (const { rx, ry, tilt } of ORBITS) {
      for (const [grow, width, opacity] of [
        [0, 2, 0.75],
        [7, 0.8, 0.4],
        [-7, 0.8, 0.4]
      ]) {
        ctx.globalAlpha = opacity;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.ellipse(C.x, C.y, rx + grow, ry + grow, tilt, 0, TAU);
        ctx.stroke();
      }
      ctx.globalAlpha = 0.6;
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 48; i++) {
        const [a, b] = [
          onOrbit({ rx: rx - 4, ry: ry - 4, tilt }, (i / 48) * TAU),
          onOrbit({ rx: rx + 4, ry: ry + 4, tilt }, (i / 48) * TAU)
        ];
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 1.1;
    runeRing(ctx, C.x, C.y, 72, 14, 5);
    ctx.restore();
    shine(ctx, this, C.x, C.y, 150, this.element.color, 0.4);
    sword(ctx, BLADE.x, BLADE.top, BLADE.size, ink, this.element);
  }

  #drawBlade(ctx, ink) {
    const charge = this.lit / this.count;
    shine(ctx, this, BLADE.x, C.y - 45, 60 + charge * 90 + Math.sin(this.clock * 3) * 4, this.element.color, 0.15 + charge * 0.6);
    this.values.forEach((value, i) => {
      if (i >= this.lit + this.values.filter(v => !v).length || !value) return;
      const y = this.#runeAt(i);
      const color = value === 1 ? "#ffd36b" : this.element.glow;
      shine(ctx, this, BLADE.x, y, 13, value === 1 ? ink.gold : this.element.color, 0.9);
      ctx.strokeStyle = ink.light ? "#ffffff" : color;
      ctx.lineWidth = 1.7;
      rune(ctx, i * 3 + 1, BLADE.x, y, 5);
    });
  }

  #drawLink(ctx, ink) {
    const live = this.orbs.filter(orb => orb.state === "live").sort((a, b) => a.due - b.due);
    if (live.length < 2) return;
    ctx.save();
    ctx.lineCap = "round";
    ctx.setLineDash([2, 9]);
    ctx.lineDashOffset = -this.clock * 40;
    ctx.strokeStyle = fade(ink.gold, 0.75);
    ctx.lineWidth = 3;
    for (let i = 1; i < Math.min(3, live.length); i++) {
      const [a, b] = [live[i - 1], live[i]];
      const bend = point((a.x + b.x) / 2 + (a.x + b.x - 2 * C.x) * 0.22, (a.y + b.y) / 2 + (a.y + b.y - 2 * C.y) * 0.22);
      ctx.globalAlpha = i === 1 ? 1 : 0.4;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo(bend.x, bend.y, b.x, b.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  #orbSprite(gold, ink) {
    const [base, glow] = gold ? [ink.light ? "#d79a1c" : "#f0b13a", "#fff3c4"] : [this.element.color, this.element.glow];
    return sprite(this, `orb-${gold}`, 64, 64, c => {
      const fill = c.createRadialGradient(26, 24, 2, 32, 32, 29);
      fill.addColorStop(0, "#ffffff");
      fill.addColorStop(0.3, mix(glow, base, 0.25));
      fill.addColorStop(0.72, base);
      fill.addColorStop(1, mix(base, "#050814", 0.55));
      c.fillStyle = fill;
      disc(c, 32, 32, 28);
      c.fill();
      c.strokeStyle = fade("#ffffff", 0.8);
      c.lineWidth = 1.6;
      disc(c, 32, 32, 19);
      c.stroke();
      c.lineWidth = 2;
      rune(c, gold ? 8 : 0, 32, 32, 9);
    });
  }

  #drawOrb(ctx, orb, ink) {
    const left = clamp((orb.due - this.clock) / this.lead, 0, 1);
    const enter = easeOut((1 - left) * 5);
    const gold = orb.ring === 1;
    const color = gold ? ink.gold : ink.core;
    const jolt = this.clock - (orb.nudge ?? -9) < 0.18 && !this.reducedMotion ? Math.sin(this.clock * 70) * 4 : 0;
    ctx.save();
    ctx.globalAlpha = enter;
    ctx.translate(orb.x + jolt, orb.y);
    shine(ctx, this, 0, 0, 56, color, 0.5 + (1 - left) * 0.4);
    const size = RADIUS * 2 * (0.6 + 0.4 * enter);
    ctx.drawImage(this.#orbSprite(gold, ink), -size / 2, -size / 2, size, size);
    // gelo: o anel desacelera no fim mas fecha na mesma hora
    const gap = this.trait.creep ? left ** 1.9 : left;
    const veil = this.trait.veiled ? clamp((left - 0.16) * 6, 0, 1) : 1;
    const near = Math.abs(this.clock - orb.due) <= this.windows.perfect;
    if (veil > 0 || near) {
      const r = RADIUS + gap * 62;
      ctx.globalAlpha = enter * Math.max(veil, near ? 1 : 0);
      ctx.strokeStyle = fade(this.palette.field, 0.7);
      ctx.lineWidth = 7;
      disc(ctx, 0, 0, r);
      ctx.stroke();
      ctx.strokeStyle = near ? ink.gold : ink.light ? ink.hot : "#ffffff";
      ctx.lineWidth = near ? 5 : 3.2;
      ctx.stroke();
    }
    ctx.restore();
  }

  #drawStream(ctx, { from, k, perfect, slot }, ink) {
    const to = point(BLADE.x, this.#runeAt(slot));
    const bend = point((from.x + to.x) / 2, Math.min(from.y, to.y) - 50);
    const at = q =>
      point(
        (1 - q) ** 2 * from.x + 2 * q * (1 - q) * bend.x + q * q * to.x,
        (1 - q) ** 2 * from.y + 2 * q * (1 - q) * bend.y + q * q * to.y
      );
    for (let i = 0; i < 9; i++) {
      const q = clamp(easeOut(k) - i * 0.035, 0, 1);
      const p = at(q);
      shine(ctx, this, p.x, p.y, 20 - i * 1.7, perfect ? ink.gold : ink.core, 0.9 - i * 0.09);
    }
  }

  #drawSpark(ctx, spark, ink) {
    if (spark.wait > 0.55) return;
    const speed = Math.hypot(spark.vx, spark.vy);
    const [ux, uy] = [spark.vx / speed, spark.vy / speed];
    if (spark.wait > 0) return this.#drawOmen(ctx, spark, ux, uy);
    ctx.save();
    ctx.lineCap = "round";
    const tail = ctx.createLinearGradient(spark.x, spark.y, spark.x - ux * 70, spark.y - uy * 70);
    tail.addColorStop(0, ink.light ? "#d42a10" : "#ff8a4a");
    tail.addColorStop(1, "#ff2a1000");
    ctx.strokeStyle = tail;
    ctx.lineWidth = spark.r * 1.3;
    ctx.beginPath();
    ctx.moveTo(spark.x, spark.y);
    ctx.lineTo(spark.x - ux * 70, spark.y - uy * 70);
    ctx.stroke();
    shine(ctx, this, spark.x, spark.y, spark.r * 3.4, "#ff4a20", 0.9);
    ctx.translate(spark.x, spark.y);
    ctx.rotate(this.clock * 5 + spark.seed);
    ctx.fillStyle = ink.light ? "#8c1206" : "#fff0d0";
    ctx.beginPath();
    for (let i = 0; i < 8; i++)
      ctx.lineTo(Math.cos((i / 8) * TAU) * spark.r * (i % 2 ? 0.45 : 1.15), Math.sin((i / 8) * TAU) * spark.r * (i % 2 ? 0.45 : 1.15));
    ctx.fill();
    ctx.restore();
  }

  #drawOmen(ctx, spark, ux, uy) {
    const k = 1 - spark.wait / 0.55;
    const enter = this.#entry(spark, ux, uy);
    ctx.save();
    ctx.globalAlpha = 0.35 + 0.65 * k;
    ctx.strokeStyle = fade(this.palette.danger, 0.55);
    ctx.lineWidth = 1.4;
    ctx.setLineDash([5, 8]);
    ctx.beginPath();
    ctx.moveTo(enter.x, enter.y);
    ctx.lineTo(enter.x + ux * 200 * k, enter.y + uy * 200 * k);
    ctx.stroke();
    ctx.translate(enter.x, enter.y);
    ctx.rotate(Math.atan2(uy, ux));
    ctx.fillStyle = this.palette.danger;
    ctx.beginPath();
    for (const [x, y] of [
      [14, 0],
      [-4, -10],
      [1, 0],
      [-4, 10]
    ])
      ctx.lineTo(x, y);
    ctx.fill();
    ctx.restore();
  }

  #entry(spark, ux, uy) {
    const edge = 22;
    const steps = [
      [ux, spark.x, edge, STAGE.w - edge],
      [uy, spark.y, edge, STAGE.h - edge]
    ].map(([u, at, low, high]) => (at < low && u > 0 ? (low - at) / u : at > high && u < 0 ? (high - at) / u : 0));
    const k = Math.max(...steps);
    return point(spark.x + ux * k, spark.y + uy * k);
  }

  #drawCloud(ctx, cloud) {
    const fadeOut = Math.min(1, cloud.left);
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * TAU + this.clock * 0.8;
      shine(ctx, this, cloud.x + Math.cos(angle) * 16, cloud.y + Math.sin(angle) * 16, cloud.r, "#8a2fc4", 0.55 * fadeOut);
    }
    ctx.strokeStyle = fade(this.palette.danger, 0.7 * fadeOut);
    ctx.lineWidth = 1.6;
    disc(ctx, cloud.x, cloud.y, cloud.r - 6);
    ctx.stroke();
  }

  #drawSoul(ctx, ink) {
    const { soul } = this;
    if (soul.safe > 0 && Math.floor(this.clock * 12) % 2) return;
    soul.trail.forEach((p, i) => shine(ctx, this, p.x, p.y, 4 + i, ink.gold, (i / 9) * 0.5));
    shine(ctx, this, soul.x, soul.y, 26, ink.gold, 0.8);
    flare(ctx, soul.x, soul.y, 17, ink.light ? ink.goldHot : "#fff3c4", 1, this.clock);
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = ink.light ? ink.goldHot : ink.metalDark;
    ctx.lineWidth = 1.6;
    disc(ctx, soul.x, soul.y, SOUL - 1);
    ctx.fill();
    ctx.stroke();
  }
}
