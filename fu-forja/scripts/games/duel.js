// Duelo de Vontades
import { clamp, t } from "../util.js";
import { Minigame } from "./base.js";
import {
  Pulses,
  approach,
  backdrop,
  caption,
  easeInOut,
  easeOut,
  fade,
  flare,
  inks,
  layer,
  lerp,
  metal,
  mix,
  polygon,
  stamp
} from "./kit.js";
import { TAU, disc, distance, hint, jag, point, runeRing, shine, sprite, trace } from "./kit-b.js";

const SHIELD = { x: 574, y: 196, r: 112, squash: 0.52 };
const EDGE = SHIELD.x - SHIELD.r * SHIELD.squash;
const BAR = { x: 118, y: 368, w: 524, h: 18 };
const SWING = 0.26;
const HITS = [10, 13, 15, 17, 19, 21, 23, 25];
const CLASH = { seconds: 5.6, surge: 0.32, notice: 0.2 };
const WORTH = { perfect: 1, good: 0.54, block: 0.18, miss: 0 };
const PAY = { guard: 76, clash: 24 };

// wait: tempo depois do golpe anterior. Na finta a garra não brilha.
const PHRASES = {
  claw: [{ wait: 1.12 }],
  heavy: [{ wait: 1.48, heavy: true }],
  double: [{ wait: 1.12 }, { wait: 0.46 }],
  triple: [{ wait: 1.1 }, { wait: 0.41 }, { wait: 0.41 }],
  flurry: [{ wait: 1.02 }, { wait: 0.34 }, { wait: 0.34 }, { wait: 0.34 }],
  feint: [{ wait: 0.98, feint: true }, { wait: 0.85 }],
  snap: [{ wait: 0.88, feint: true }, { wait: 0.44 }],
  delayed: [{ wait: 1.65 }],
  // para no alto antes de descer
  hang: [{ wait: 1.42, hang: 0.34 }],
  doubleHang: [{ wait: 1.38, hang: 0.42 }, { wait: 0.42 }],
  breaker: [{ wait: 1.32, heavy: true, breaker: true, hang: 0.24 }],
  rake: [{ wait: 1.08 }, { wait: 0.36 }, { wait: 0.36 }, { wait: 0.55 }],
  limp: [{ wait: 1.04 }, { wait: 0.66 }, { wait: 0.36 }],
  bait: [{ wait: 0.88, feint: true }, { wait: 0.48, feint: true }, { wait: 0.68 }],
  crossup: [{ wait: 0.92, feint: true }, { wait: 0.46 }, { wait: 0.42, feint: true }, { wait: 0.46 }]
};
// golpes que entram no meio dos do elemento, por dificuldade (0 Centelha .. 7 Apoteose)
const EXTRAS = [
  ["hang"],
  ["hang", "limp"],
  ["hang", "limp", "feint", "snap"],
  ["hang", "limp", "bait", "snap", "breaker"],
  ["hang", "rake", "bait", "snap", "doubleHang", "breaker"],
  ["rake", "bait", "snap", "doubleHang", "flurry", "breaker"],
  ["rake", "snap", "doubleHang", "flurry", "breaker", "crossup"],
  ["flurry", "snap", "doubleHang", "breaker", "crossup", "rake"]
];
const STYLES = {
  physical: ["claw", "double", "heavy", "claw"],
  air: ["double", "claw", "triple", "double"],
  bolt: ["triple", "claw", "triple", "double"],
  dark: ["feint", "claw", "feint", "double"],
  earth: ["heavy", "claw", "heavy", "double"],
  fire: ["claw", "double", "heavy", "double"],
  ice: ["delayed", "claw", "heavy", "delayed"],
  light: ["double", "claw", "feint", "claw"],
  poison: ["claw", "feint", "double", "heavy"]
};
const PRESSURE = { fire: 1.2, earth: 1.12, ice: 0.92 };

export class Duel extends Minigame {
  static id = "duel";
  static attribute = "wlp";
  static icon = "fa-solid fa-shield-halved";

  setup() {
    const { step, core, accessible } = this;
    this.clock = 0;
    this.phaseName = "duel";
    this.hits = accessible ? 8 : HITS[Math.min(this.level, HITS.length - 1)];
    this.pace = accessible ? 1.35 : Math.max(0.47, 0.8 - this.level * 0.042 + step.ins * 0.025);
    this.swing = accessible ? SWING : Math.max(0.165, 0.25 - this.level * 0.011);
    this.lead = this.swing + 0.025 + step.ins * 0.035 + (accessible ? 0.05 : 0);
    this.windows = accessible
      ? { perfect: 0.16, good: 0.34, block: 0.42 }
      : {
          perfect: Math.max(0.02, 0.028 + step.dex * 0.004 - this.level * 0.0013),
          good: Math.max(0.044, 0.06 + step.dex * 0.0085 - this.level * 0.002),
          block: Math.max(0.074, 0.098 + step.dex * 0.011 - this.level * 0.0024)
        };
    this.force = 0.056 + step.mig * 0.011;
    this.drag =
      (accessible ? 0.14 : 0.14 + this.level * 0.0085) *
      (PRESSURE[core.element] ?? 1) *
      (1 + core.instability * 0.25) *
      (1 - step.wlp * 0.14) *
      (accessible ? 0.6 : 1);
    this.surgeEvery = accessible ? 1.6 : Math.max(1.02, 1.34 - this.level * 0.044 + step.wlp * 0.04);
    this.will = 0.28 + step.wlp * 0.035;
    this.shownWill = this.will;
    this.values = [];
    this.wasted = 0;
    this.combo = 0;
    this.lowered = 0;
    this.flash = 0;
    this.crack = 0;
    this.swipe = [];
    this.pose = { rear: 0, lunge: 0, jaw: 0.15, hurt: 0 };
    this.lastPush = -9;
    this.holding = false;
    this.heat = 0;
    this.pulses = new Pulses();
    this.moves = this.#compose();
  }

  #compose() {
    const style = STYLES[this.core.element] ?? STYLES.physical;
    const extras = this.accessible ? [] : EXTRAS[Math.min(this.level, EXTRAS.length - 1)];
    const trick = this.core.instability * (1 - this.step.wlp * 0.28);
    const moves = [];
    let at = 0.35;
    let real = 0;
    for (let i = 0; real < this.hits; i++) {
      const odd = i % 2 === 1 && extras.length;
      const name =
        i > 0 && i % 4 === 3 && this.random() < trick * 1.6
          ? "feint"
          : odd
            ? extras[Math.floor(this.random() * extras.length)]
            : style[(this.accessible ? i : Math.floor(this.random() * style.length)) % style.length];
      for (const [k, { wait, heavy = false, breaker = false, feint = false, hang = 0 }] of PHRASES[name].entries()) {
        if (real === this.hits) break;
        at += (wait + (k ? 0 : (this.random() - 0.5) * (0.1 + trick * 0.5))) * this.pace;
        const windup = Math.max(0.12, Math.min(k ? 0.24 : heavy ? 0.88 : 0.62, wait - SWING) * this.pace);
        moves.push({ at, windup: windup + hang, hang, heavy, breaker, feint, arm: moves.length % 2, done: false });
        if (!feint) real++;
      }
    }
    return moves;
  }

  get move() {
    return this.moves.find(move => !move.done);
  }

  update(dt) {
    this.clock += dt;
    this.lowered = Math.max(0, this.lowered - dt);
    this.flash = Math.max(0, this.flash - dt * 3.4);
    this.crack = Math.max(0, this.crack - dt * 1.4);
    this.pose.hurt = Math.max(0, this.pose.hurt - dt * 2.6);
    this.shownWill = approach(this.shownWill, this.will, 9, dt);
    if (this.phaseName === "duel") this.#fight(dt);
    else if (this.phaseName === "clash") this.#clash(dt);
  }

  #fight(dt) {
    const { move, pose } = this;
    if (!move) {
      this.phaseName = "clash";
      this.clashLeft = CLASH.seconds * (this.accessible ? 1.5 : 1);
      this.clashTime = 0;
      this.sound?.play("warn");
      this.pulses.add("ring", EDGE - 40, SHIELD.y, { r: 150, color: inks(this).gold, width: 7 });
      return;
    }
    const left = move.at - this.clock;
    if (!move.feint && !move.glint && left <= this.lead) {
      move.glint = this.clock;
      this.sound?.play("warn", { combo: move.heavy ? 0 : 4 });
    }
    if (move.feint && left <= this.swing) {
      move.done = true;
      this.sound?.play("tap");
      return;
    }
    if (left < -this.windows.block) this.#resolve(move, "miss");
    const swing = left < this.swing;
    const wind = clamp((this.swing + move.windup - left) / (move.windup - move.hang), 0, 1);
    pose.rear = swing ? 1 - easeOut((this.swing - left) / this.swing) : approach(pose.rear, easeInOut(wind) * (move.heavy ? 1.25 : 1), 16, dt);
    pose.lunge = swing ? clamp((this.swing - left) / this.swing, 0, 1) ** 1.7 : approach(pose.lunge, 0, 9, dt);
    pose.jaw = approach(pose.jaw, swing ? 1 : 0.15 + wind * 0.35, 14, dt);
  }

  #clash(dt) {
    const { pose } = this;
    this.clashTime += dt;
    this.clashLeft -= dt;
    this.heat = Math.max(0, this.heat - dt * 1.6);
    // avisa antes de valer, senão ninguém para a tempo
    const beat = this.clashTime % this.surgeEvery;
    this.surging = beat > this.surgeEvery - CLASH.surge;
    this.brewing = !this.accessible && beat > this.surgeEvery - CLASH.surge - CLASH.notice;
    const push = this.holding
      ? this.surging && !this.accessible
        ? -0.38
        : (this.accessible ? 0.42 : 0.09) + this.step.mig * 0.015
      : 0;
    const dragScale = this.surging ? (this.accessible ? 1.6 : 0.5) : this.brewing ? 0.72 : 1;
    this.#shift((push - this.drag * dragScale) * dt);
    pose.rear = approach(pose.rear, 0, 8, dt);
    pose.lunge = approach(pose.lunge, 0.32 + (0.5 - this.will) * 0.3, 8, dt);
    pose.jaw = approach(pose.jaw, this.surging ? 1.15 : 0.85, 12, dt);
    if (this.will >= 1) return this.#win();
    if (this.clashLeft <= 0 || this.will <= 0) this.finish(this.score());
  }

  #shift(amount) {
    this.will = clamp(this.will + amount, 0, 1);
  }

  #win() {
    this.won = true;
    this.phaseName = "over";
    const ink = inks(this);
    this.sound?.play("win");
    this.hit({ freeze: 0.1, shake: 12 });
    this.pulses.add("flare", 300, 190, { r: 260, color: "#ffffff", life: 0.6 });
    this.pulses.add("ring", 300, 190, { r: 230, color: ink.gold, width: 10, life: 0.6 });
    this.burst(260, 190, { count: 70, speed: 460, life: 0.8 });
    this.finish(this.score());
  }

  score() {
    const guard = this.values.reduce((sum, value) => sum + value, 0) / this.hits;
    // vencer raspando vale menos que vencer com folga
    const spare = this.accessible ? 1 : clamp(this.clashLeft / CLASH.seconds / 0.24, 0, 1);
    const clash = this.won ? 0.78 + 0.22 * spare : this.phaseName === "clash" ? this.will * 0.55 : 0;
    return clamp(guard * PAY.guard + clash * PAY.clash - Math.min(16, Math.max(0, this.wasted - 1) * 2.5), 0, 100);
  }

  #press() {
    if (this.phaseName === "clash") return this.#push();
    if (this.phaseName !== "duel") return;
    if (this.lowered > 0 && !this.accessible) {
      // apertar sem parar prolonga a guarda baixa
      this.lowered = Math.min(0.62, this.lowered + 0.18);
      this.wasted++;
      return;
    }
    const { move } = this;
    const off = move && !move.feint ? Math.abs(move.at - this.clock) : Infinity;
    const grade = Object.keys(this.windows).find(key => off <= this.windows[key]);
    if (grade) return this.#resolve(move, grade);
    this.sound?.play("tap");
    if (this.accessible) return;
    this.lowered = 0.42;
    this.wasted++;
  }

  #push() {
    const now = this.clock;
    // limita a uns 12 toques por segundo
    if (now - this.lastPush < 0.08) return;
    this.lastPush = now;
    this.heat = Math.min(1, this.heat + 0.2);
    if (this.surging && !this.accessible) return this.#rebuff();
    this.#shift(this.force);
    this.sound?.play("tap", { combo: Math.round(this.will * 12) });
    this.burst(this.#meet(), SHIELD.y, { color: inks(this).gold, count: 7, speed: 220, life: 0.35 });
    if (this.will >= 1) this.#win();
  }

  // empurrar contra a investida devolve o golpe
  #rebuff() {
    this.#shift(-0.075);
    this.sound?.play("miss");
    this.hit({ freeze: 0.02, shake: 6 });
    this.burst(this.#meet(), SHIELD.y, { color: this.palette.danger, count: 10, speed: 220, life: 0.34 });
  }

  #resolve(move, grade) {
    move.done = true;
    if (grade === "miss" && this.forgive()) grade = "block";
    const crackedBlock = move.breaker && grade === "block" && !this.accessible;
    this.values.push(crackedBlock ? 0.1 : WORTH[grade]);
    const ink = inks(this);
    const y = this.#contactY(move);
    if (grade === "miss") {
      this.combo = 0;
      this.crack = 1;
      this.#shift(-(move.breaker ? 0.095 : 0.07) * (this.core.element === "poison" ? 1.6 : 1));
      this.sound?.play("miss");
      this.hit({ freeze: 0.09, shake: 13 });
      this.pulses.add("ring", EDGE, y, { r: 80, color: this.palette.danger, width: 7 });
      this.burst(EDGE, y, { color: this.element.color, count: 26, speed: 300 });
      return;
    }
    const perfect = grade === "perfect";
    this.combo = grade === "block" ? 0 : this.combo + 1;
    // vantagem equilibrada no início do choque final (mesmo perfeito exige vencer o choque)
    if (crackedBlock) {
      this.crack = 0.7;
      this.#shift(-0.045);
    } else this.#shift((perfect ? 0.3 : grade === "good" ? 0.15 : 0) / this.hits);
    this.flash = perfect ? 1 : 0.6;
    this.pose.hurt = perfect ? 1 : 0.5;
    this.sound?.play("strike");
    if (grade !== "block") this.sound?.play(perfect ? "perfect" : "good", { combo: this.combo });
    this.hit({ freeze: perfect ? 0.1 : 0.05, shake: perfect ? 7 : 3 });
    this.pulses.add("flare", EDGE, y, { r: perfect ? 130 : 74, color: perfect ? "#ffffff" : ink.gold, life: 0.3, angle: 0.4 });
    this.pulses.add("ring", EDGE, y, { r: perfect ? 110 : 60, color: ink.gold, width: perfect ? 7 : 4 });
    this.burst(EDGE, y, {
      color: ink.light ? ink.gold : "#ffe9a8",
      count: perfect ? 42 : 18,
      speed: perfect ? 440 : 260,
      life: 0.5,
      gravity: 240
    });
  }

  onPointer(type) {
    if (type === "move") return;
    this.#hold(type === "down");
  }

  onKey(code, down) {
    if (code !== "Space" && code !== "Enter") return false;
    this.#hold(down);
    return true;
  }

  controls() {
    return [{ id: "parry", label: "FUF.Game.duel.parry", icon: "fa-solid fa-shield-halved", hold: true }];
  }

  onControl(id, down) {
    this.#hold(down);
  }

  #hold(down) {
    this.holding = down;
    if (down) this.#press();
  }

  status() {
    const done = this.values.length / this.hits;
    const clash = this.phaseName === "duel" ? 0 : clamp(1 - this.clashLeft / (CLASH.seconds * (this.accessible ? 1.5 : 1)), 0, 1);
    return {
      progress: done * 0.72 + clash * 0.28,
      timeLeft: this.phaseName === "duel" ? this.moves.at(-1).at - this.clock + CLASH.seconds : Math.max(0, this.clashLeft),
      label: this.combo > 1 ? t("FUF.Game.combo", { count: this.combo }) : ""
    };
  }

  #contactY(move) {
    return SHIELD.y + (move.arm ? 26 : -24);
  }

  #meet() {
    return lerp(EDGE - 14, 340, this.shownWill);
  }

  draw(ctx) {
    const ink = inks(this);
    stamp(
      ctx,
      layer(this, "scene", c => {
        backdrop(c, this, { x: 300, y: 200, r: 150 });
        this.#paintFrame(c, ink);
      })
    );
    const { pose, clock } = this;
    const head = point(
      212 - 46 * pose.rear + 176 * pose.lunge - pose.hurt * 40,
      190 - 22 * pose.rear + 16 * pose.lunge + Math.sin(clock * 2.1) * 5
    );
    this.#drawAura(ctx, head);
    if (!this.won) this.#drawSpirit(ctx, head, ink);
    if (this.phaseName === "clash") this.#drawBeams(ctx, head, ink);
    this.#drawShield(ctx, ink);
    this.#drawBar(ctx, ink);
    this.pulses.draw(ctx);
    hint(ctx, this, 36, 500);
    if (this.phaseName === "clash" && (this.brewing || this.clashTime < 0.85 || this.accessible)) {
      const pop = this.reducedMotion ? 1 : 1 + Math.sin(this.clashTime * 14) * 0.04;
      caption(
        ctx,
        this,
        t(`FUF.Game.duel.${this.accessible ? "holdNow" : this.brewing ? "waitNow" : "pushNow"}`),
        380,
        52,
        30 * pop,
        this.brewing ? this.palette.danger : ink.light ? ink.goldHot : ink.gold
      );
    }
  }

  #drawAura(ctx, head) {
    const rage = this.phaseName === "clash" ? 0.7 + (this.surging ? 0.3 : 0) : 0.4 + this.pose.rear * 0.5;
    shine(ctx, this, head.x - 40, head.y + 20, 210, this.element.color, rage * 0.6);
  }

  #wisp(ctx, from, angle, length, width, seed, sway = 1) {
    const wave = Math.sin(this.clock * 3.1 + seed * 2.3) * 0.22 * sway;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const end = point(from.x + Math.cos(angle + wave * 1.6) * length, from.y + Math.sin(angle + wave * 1.6) * length);
    const mid = point(from.x + Math.cos(angle - wave) * length * 0.55, from.y + Math.sin(angle - wave) * length * 0.55);
    ctx.moveTo(from.x - sin * width, from.y + cos * width);
    ctx.quadraticCurveTo(mid.x - sin * width * 1.1, mid.y + cos * width * 1.1, end.x, end.y);
    ctx.quadraticCurveTo(mid.x + sin * width * 0.7, mid.y - cos * width * 0.7, from.x + sin * width, from.y - cos * width);
  }

  #drawSpirit(ctx, head, ink) {
    const { pose, element, clock } = this;
    const deep = mix(element.color, ink.light ? "#1a1030" : "#07040f", ink.light ? 0.62 : 0.74);
    const body = mix(element.color, ink.light ? "#1a1030" : "#0a0616", ink.light ? 0.34 : 0.4);
    const rim = ink.light ? mix(element.color, "#ffffff", 0.35) : element.glow;
    const move = this.phaseName === "duel" ? this.move : null;
    ctx.save();
    ctx.lineJoin = "round";
    for (const [layerIndex, color] of [deep, body, fade(element.color, 0.85)].entries()) {
      ctx.fillStyle = color;
      ctx.beginPath();
      const shrink = 1 - layerIndex * 0.24;
      for (let i = 0; i < 9; i++) {
        const angle = Math.PI * (0.62 + i * 0.105) + pose.lunge * 0.16;
        const from = point(head.x - 40 - layerIndex * 4, head.y + 30 - i * 9);
        this.#wisp(ctx, from, angle, (118 + Math.sin(i * 2.4) * 34 + pose.lunge * 40) * shrink, 19 * shrink, i + layerIndex * 4);
      }
      for (let i = 0; i < 4; i++)
        this.#wisp(
          ctx,
          point(head.x - 62 + i * 22, head.y + 52),
          Math.PI * (0.72 - i * 0.06),
          (150 - i * 18) * shrink,
          26 * shrink,
          i + 20 + layerIndex,
          0.6
        );
      ctx.fill();
    }
    const arm = move?.arm ?? 0;
    const talon = ink.light ? deep : rim;
    this.#drawArm(ctx, head, move, 1 - arm, 0, deep, body, rim, talon);
    this.#drawArm(ctx, head, move, arm, 1, body, mix(element.color, deep, 0.15), rim, talon);
    this.#drawHead(ctx, head, { deep, body, rim }, ink);
    this.#drawSlash(ctx, ink);
    ctx.restore();
    if (move?.glint && clock - move.glint < 0.24) {
      const k = (clock - move.glint) / 0.24;
      flare(ctx, this.claw.x, this.claw.y, (move.heavy ? 74 : 54) * (1 - k * 0.4), ink.light ? "#b3200c" : "#ffffff", 1 - k, 0.5 + k);
      shine(ctx, this, this.claw.x, this.claw.y, 60, rim, 1 - k);
    }
  }

  #reach(head, move, arm, rest) {
    const { pose } = this;
    const up = arm ? point(head.x - 14, head.y + 132) : point(head.x + 16, head.y - 104);
    const target = point(EDGE - 26, this.#contactY(move));
    const raise = pose.lunge > 0 ? 1 : Math.min(1, pose.rear);
    const arc = Math.sin(pose.lunge * Math.PI) * (arm ? 46 : -46);
    return point(lerp(lerp(rest.x, up.x, raise), target.x, pose.lunge), lerp(lerp(rest.y, up.y, raise), target.y, pose.lunge) + arc);
  }

  #drawArm(ctx, head, move, arm, active, dark, color, rim, talon) {
    const { pose } = this;
    const shoulder = point(head.x - 58, head.y + 44);
    const rest = point(head.x + 22 + arm * 34, head.y + 98 + arm * 10 + Math.sin(this.clock * 2.6 + arm) * 6);
    const hand = active && move ? this.#reach(head, move, arm, rest) : rest;
    if (active) this.claw = hand;
    const length = distance(shoulder, hand);
    const angle = Math.atan2(hand.y - shoulder.y, hand.x - shoulder.x);
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const side = active && move && !arm ? -1 : 1;
    const bend = side * clamp(64 - length * 0.12, 14, 60);
    const at = (along, off) => point(shoulder.x + cos * length * along - sin * off, shoulder.y + sin * length * along + cos * off);
    const elbow = at(0.46, bend);
    ctx.fillStyle = dark;
    ctx.beginPath();
    for (let i = 0; i < 3; i++)
      this.#wisp(
        ctx,
        at(0.4 + i * 0.1, bend * (0.8 - i * 0.12)),
        angle + Math.PI - side * (0.55 + i * 0.16),
        54 - i * 9,
        9,
        i + arm * 5,
        0.7
      );
    ctx.fill();
    const [a, b] = [at(0, -30), at(0, 30)];
    const [c, d] = [at(0.93, -11), at(0.93, 11)];
    const fill = ctx.createLinearGradient(shoulder.x, shoulder.y, hand.x, hand.y);
    fill.addColorStop(0, dark);
    fill.addColorStop(1, color);
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(elbow.x + sin * 24, elbow.y - cos * 24, c.x, c.y);
    ctx.lineTo(d.x, d.y);
    ctx.quadraticCurveTo(elbow.x - sin * 24, elbow.y + cos * 24, b.x, b.y);
    ctx.fill();
    ctx.strokeStyle = fade(rim, active ? 0.75 : 0.35);
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(elbow.x + sin * 24, elbow.y - cos * 24, c.x, c.y);
    ctx.stroke();
    ctx.save();
    ctx.translate(hand.x, hand.y);
    ctx.rotate(angle * 0.55 + (active ? pose.lunge * 0.4 - pose.rear * 0.45 : 0.25));
    ctx.scale(1.4, 1.4);
    for (const [turn, reach, root] of [
      [1.35, 23, 7],
      [-0.8, 33, 9],
      [-0.32, 42, 10],
      [0.14, 42, 10],
      [0.58, 34, 9]
    ]) {
      ctx.save();
      ctx.rotate(turn);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(2, -7);
      ctx.quadraticCurveTo(reach * 0.5, -10, reach * 0.62, -4);
      ctx.lineTo(reach * 0.58, 3);
      ctx.quadraticCurveTo(reach * 0.35, 1, 2, 7);
      ctx.fill();
      ctx.fillStyle = talon;
      ctx.beginPath();
      ctx.moveTo(reach * 0.5, -6);
      ctx.quadraticCurveTo(reach * 0.95, -7, reach * 1.12, root);
      ctx.quadraticCurveTo(reach * 0.8, -0.5, reach * 0.52, 3);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = mix(color, "#000000", 0.18);
    ctx.beginPath();
    ctx.ellipse(1, 0, 13, 10.5, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  #drawSlash(ctx, ink) {
    const { pose, swipe, claw } = this;
    if (pose.lunge > 0.05 && claw) swipe.push(point(claw.x, claw.y));
    if (swipe.length > 9 || (pose.lunge <= 0.05 && swipe.length)) swipe.shift();
    if (swipe.length < 3) return;
    ctx.save();
    ctx.lineCap = "round";
    ctx.strokeStyle = ink.light ? ink.hot : this.element.glow;
    for (const off of [-17, 0, 17]) {
      for (let i = 1; i < swipe.length; i++) {
        ctx.globalAlpha = (i / swipe.length) * 0.75;
        ctx.lineWidth = 0.6 + (i / swipe.length) * 5;
        ctx.beginPath();
        ctx.moveTo(swipe[i - 1].x + 24, swipe[i - 1].y + off);
        ctx.lineTo(swipe[i].x + 24, swipe[i].y + off);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  #drawHead(ctx, head, { deep, body, rim }, ink) {
    const { pose, clock, element } = this;
    ctx.save();
    ctx.translate(head.x, head.y);
    ctx.rotate(-0.3 * pose.rear + 0.12 * pose.lunge - pose.hurt * 0.35);
    ctx.scale(1.12, 1.12);
    // chifres
    for (const [x, y, color] of [
      [8, -4, deep],
      [-6, 0, mix(body, "#ffffff", 0.12)]
    ]) {
      ctx.beginPath();
      ctx.moveTo(-14 + x, -44 + y);
      ctx.bezierCurveTo(-34 + x, -82 + y, -76 + x, -96 + y, -116 + x, -82 + y);
      ctx.bezierCurveTo(-82 + x, -78 + y, -58 + x, -58 + y, -46 + x, -30 + y);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = fade(rim, 0.55);
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }
    ctx.save();
    ctx.translate(-10, 18);
    ctx.rotate(0.1 + pose.jaw * 0.5);
    ctx.beginPath();
    for (const [x, y] of [
      [-16, -8],
      [16, 0],
      [50, -2],
      [78, -9],
      [86, -2],
      [74, 10],
      [48, 20],
      [10, 26],
      [-20, 18]
    ])
      ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fillStyle = body;
    ctx.fill();
    ctx.strokeStyle = fade(rim, 0.6);
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = "#fff8ea";
    for (const [x, size] of [
      [76, 15],
      [61, 9],
      [48, 10],
      [35, 7]
    ]) {
      ctx.beginPath();
      ctx.moveTo(x - 4.5, -4);
      ctx.lineTo(x + 1.5, -4 - size);
      ctx.lineTo(x + 4.5, -4);
      ctx.fill();
    }
    ctx.restore();
    shine(ctx, this, 30, 22 + pose.jaw * 6, 26 + pose.jaw * 34, element.glow, 0.25 + pose.jaw * 0.7);
    const skull = [
      [-64, -6],
      [-54, -40],
      [-22, -56],
      [12, -47],
      [38, -31],
      [72, -25],
      [92, -12],
      [90, 2],
      [62, 7],
      [30, 12],
      [4, 20],
      [-18, 28],
      [-50, 30]
    ];
    const fill = ctx.createLinearGradient(-20, -56, 10, 32);
    fill.addColorStop(0, mix(element.color, "#ffffff", 0.16));
    fill.addColorStop(0.42, body);
    fill.addColorStop(1, deep);
    trace(
      ctx,
      skull.map(([x, y]) => point(x, y)),
      true
    );
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = fade(rim, 0.9);
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = fade(deep, 0.75);
    for (const plate of [
      [
        [-54, -40],
        [-22, -56],
        [-10, -30],
        [-34, -12]
      ],
      [
        [38, -31],
        [72, -25],
        [58, -14],
        [36, -16]
      ],
      [
        [-34, -12],
        [-2, -6],
        [4, 20],
        [-18, 28],
        [-50, 30]
      ]
    ]) {
      trace(
        ctx,
        plate.map(([x, y]) => point(x, y)),
        true
      );
      ctx.globalAlpha = 0.5;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#fff8ea";
    for (const [x, y, size] of [
      [84, 1, 18],
      [68, 5, 10],
      [54, 7, 12],
      [40, 9, 8]
    ]) {
      ctx.beginPath();
      ctx.moveTo(x - 5, y);
      ctx.lineTo(x + 0.5, y + size);
      ctx.lineTo(x + 5, y - 0.6);
      ctx.fill();
    }
    ctx.fillStyle = deep;
    disc(ctx, 82, -13, 3);
    ctx.fill();
    // olho
    const open = Math.max(0.12, 1 - pose.hurt * 1.2);
    const fire = ink.light ? "#ffef9c" : "#ffffff";
    shine(ctx, this, 20, -24, 30 + pose.rear * 14, element.glow, 0.95);
    ctx.fillStyle = deep;
    ctx.beginPath();
    ctx.ellipse(19, -24, 15, 8.5, 0.32, 0, TAU);
    ctx.fill();
    ctx.fillStyle = fire;
    ctx.beginPath();
    ctx.moveTo(6, -29);
    ctx.quadraticCurveTo(22, -31 * open, 33, -19);
    ctx.quadraticCurveTo(18, lerp(-22, -16, open), 6, -29);
    ctx.fill();
    ctx.fillStyle = fade(element.glow, 0.8);
    ctx.beginPath();
    this.#wisp(ctx, point(8, -30), Math.PI * 1.12, 34 + Math.sin(clock * 9) * 6, 4, 3);
    ctx.fill();
    ctx.restore();
  }

  #drawBeams(ctx, head, ink) {
    const x = this.#meet();
    const mouth = point(head.x + 74, head.y + 26);
    const y = SHIELD.y;
    ctx.save();
    ctx.lineCap = "round";
    if (!ink.light) ctx.globalCompositeOperation = "lighter";
    const tide = 1 + (this.surging || this.brewing ? 0.55 : 0) + Math.sin(this.clock * 30) * 0.08;
    for (const [from, color, core, width] of [
      [mouth, this.element.color, ink.light ? "#ffffff" : this.element.glow, 24 * tide],
      [point(EDGE, y), ink.gold, "#fff8dd", 22 + this.heat * 16]
    ]) {
      for (const [stroke, size] of [
        [fade(color, 0.35), width * 1.7],
        [fade(color, 0.85), width],
        [core, width * 0.36]
      ]) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = size;
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(x, y);
        ctx.stroke();
      }
      ctx.strokeStyle = core;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      jag(ctx, from, point(x, y), Math.floor(this.clock * 24) + size(from), 17, 7);
      ctx.stroke();
    }
    ctx.restore();
    shine(ctx, this, x, y, 88 + this.heat * 40, ink.gold, 0.9);
    flare(ctx, x, y, 66 + this.heat * 40 + Math.sin(this.clock * 40) * 6, "#ffffff", 0.95, this.clock * 2);
  }

  #paintFrame(ctx, ink) {
    const { x, y, w, h } = BAR;
    const points = [
      [x - 26, y + h / 2],
      [x - 8, y - 7],
      [x + w + 8, y - 7],
      [x + w + 26, y + h / 2],
      [x + w + 8, y + h + 7],
      [x - 8, y + h + 7]
    ].map(([px, py]) => point(px, py));
    trace(ctx, points, true);
    ctx.fillStyle = metal(ctx, 0, y - 12, 0, y + h + 12, ink);
    ctx.fill();
    ctx.strokeStyle = ink.metalDark;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = ink.well;
    ctx.fillRect(x, y, w, h);
  }

  #drawBar(ctx, ink) {
    const { x, y, w, h } = BAR;
    const at = x + w * (1 - this.shownWill);
    ctx.drawImage(
      this.#fill("spirit", this.element.color, ink),
      0,
      0,
      Math.max(1, (at - x) * this.scale),
      h * this.scale,
      x,
      y,
      Math.max(0.1, at - x),
      h
    );
    ctx.drawImage(
      this.#fill("will", ink.light ? "#e0a020" : "#f2b93f", ink),
      (at - x) * this.scale,
      0,
      Math.max(1, (x + w - at) * this.scale),
      h * this.scale,
      at,
      y,
      Math.max(0.1, x + w - at),
      h
    );
    shine(ctx, this, at, y + h / 2, 34, ink.gold, 0.9);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(at - 1.6, y - 5, 3.2, h + 10);
    ctx.strokeStyle = fade(ink.metalDark, 0.8);
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 1; i < 8; i++) {
      ctx.moveTo(x + (w * i) / 8, y + h - 5);
      ctx.lineTo(x + (w * i) / 8, y + h);
    }
    ctx.stroke();
  }

  #fill(key, color, ink) {
    return sprite(this, `bar-${key}`, BAR.w, BAR.h, c => {
      const fill = c.createLinearGradient(0, 0, 0, BAR.h);
      fill.addColorStop(0, mix(color, "#ffffff", 0.55));
      fill.addColorStop(0.35, color);
      fill.addColorStop(1, mix(color, ink.light ? "#3a2030" : "#05030c", 0.5));
      c.fillStyle = fill;
      c.fillRect(0, 0, BAR.w, BAR.h);
    });
  }

  #shieldSprite(ink) {
    return sprite(this, "shield", 250, 250, c => {
      c.translate(125, 125);
      const face = c.createRadialGradient(0, 0, 10, 0, 0, SHIELD.r);
      face.addColorStop(0, fade(ink.gold, ink.light ? 0.5 : 0.42));
      face.addColorStop(0.75, fade(ink.gold, 0.14));
      face.addColorStop(1, fade(ink.gold, 0.4));
      c.fillStyle = face;
      disc(c, 0, 0, SHIELD.r);
      c.fill();
      c.strokeStyle = ink.gold;
      for (const [r, width] of [
        [SHIELD.r, 5],
        [SHIELD.r - 7, 1.4],
        [62, 1.6],
        [22, 1.6]
      ]) {
        c.lineWidth = width;
        disc(c, 0, 0, r);
        c.stroke();
      }
      c.lineWidth = 1.7;
      c.strokeStyle = ink.goldHot;
      runeRing(c, 0, 0, 84, 16, 7);
      c.strokeStyle = ink.gold;
      for (const turn of [0, 1]) {
        polygon(c, 0, 0, 62, 3, turn * Math.PI - Math.PI / 2);
        c.stroke();
      }
      polygon(c, 0, 0, 40, 6);
      c.stroke();
    });
  }

  #drawShield(ctx, ink) {
    const { move, clock } = this;
    const down = this.lowered > 0;
    const grow = 1 + this.flash * 0.1 + (this.phaseName === "clash" ? this.heat * 0.06 : 0);
    ctx.save();
    ctx.translate(SHIELD.x + (this.crack > 0 ? this.crack * 14 : 0), SHIELD.y);
    shine(ctx, this, 0, 0, 150 * grow, ink.gold, down ? 0.12 : 0.35 + this.flash * 0.6);
    ctx.scale(SHIELD.squash * grow, grow);
    ctx.save();
    ctx.rotate(clock * 0.35);
    ctx.globalAlpha = down ? 0.35 : 1;
    ctx.drawImage(this.#shieldSprite(ink), -125, -125, 250, 250);
    ctx.restore();
    if (this.flash > 0) {
      ctx.fillStyle = fade("#ffffff", this.flash * 0.7);
      disc(ctx, 0, 0, SHIELD.r);
      ctx.fill();
    }
    if (this.crack > 0) this.#drawFracture(ctx);
    if (move && !down) this.#drawCue(ctx, move, ink);
    ctx.restore();
  }

  #drawFracture(ctx) {
    ctx.strokeStyle = fade(this.palette.danger, this.crack);
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const angle = Math.PI + (i - 2) * 0.62;
      jag(ctx, point(-SHIELD.r, 0), point(-SHIELD.r + Math.cos(angle + Math.PI) * 110, Math.sin(angle) * 90), i + 3, 9, 6);
    }
    ctx.stroke();
  }

  // os arcos se encontram no instante do contato
  #drawCue(ctx, move, ink) {
    const left = move.at - this.clock;
    const total = move.windup + this.swing;
    if (left > total || left < -this.windows.good) return;
    const near = Math.abs(left) <= this.windows.good;
    const open = clamp(left / total, 0, 1) * Math.PI;
    ctx.lineCap = "round";
    ctx.strokeStyle = fade(this.palette.field, 0.6);
    ctx.lineWidth = 13;
    ctx.beginPath();
    for (const side of [-1, 1]) {
      ctx.moveTo(-Math.cos(open) * (SHIELD.r + 11), -side * Math.sin(open) * (SHIELD.r + 11));
      ctx.arc(0, 0, SHIELD.r + 11, Math.PI + side * open, Math.PI + side * Math.min(Math.PI, open + 0.42), side < 0);
    }
    ctx.stroke();
    ctx.strokeStyle = near
      ? ink.light
        ? "#c2280e"
        : "#ffffff"
      : move.breaker
        ? "#ff2a1f"
        : move.heavy
          ? this.palette.danger
          : ink.gold;
    ctx.lineWidth = near ? 9 : move.breaker ? 8 : 6;
    ctx.stroke();
  }
}

const size = p => Math.round(p.x) % 7;
