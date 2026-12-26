// Circuito de Éter
import { clamp, t } from "../util.js";
import { Minigame, STAGE } from "./base.js";
import { Pulses, backdrop, easeBack, fade, flare, gem, inks, layer, metal, mix, polygon, stamp } from "./kit.js";
import { TAU, dial, disc, hint, jag, point, shine, sprite, sword } from "./kit-b.js";

const SIZE = 39;
const WIDTH = SIZE * Math.sqrt(3);
const C = { x: STAGE.w / 2, y: STAGE.h / 2 };
// sentido horário a partir da direita, lado d aponta pra d * 60 graus
const SIDES = [
  [1, 0],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [0, -1],
  [1, -1]
];
const SOURCE = { q: -4, r: 0 };
const SINK = { q: 4, r: 0 };
const opposite = side => (side + 3) % 6;
const keyOf = (q, r) => `${q},${r}`;
const place = ({ q, r }) => point(C.x + WIDTH * (q + r / 2), C.y + SIZE * 1.5 * r);
const inBoard = (q, r) => Math.abs(q) <= 3 && Math.abs(r) <= 2 && Math.abs(q + r) <= 3;

const TRAITS = {
  physical: {},
  air: { gust: 4.2 },
  bolt: { speed: 1.3, grace: 1.5 },
  dark: { veiled: 6 },
  earth: { blocks: 6, length: 10 },
  fire: { rush: 0.045 },
  ice: { frozen: 4 },
  light: { stars: 3 },
  poison: { alarms: 1, alarmCost: 1.5 }
};
const LEAKS = 3;
const PAY = { arrive: 44, stars: 24, early: 32, leak: 15, alarm: 15 };
// curto: a peça avisa, trava por um tempo e volta (0 Centelha .. 7 Apoteose)
const SHORT = { every: [6.5, 5.0, 4.2, 3.5, 2.9, 2.4, 2.0, 1.7], warn: 0.95, hold: [1.6, 2.0, 2.3, 2.6, 3.0, 3.3, 3.6, 4.0] };
const GUSTS = [8.2, 6.2, 5.2, 4.4, 3.7, 3.1, 2.6, 2.2];
const FROZEN = [0, 1, 2, 3, 4, 5, 6, 7];
const COUPLED = [0, 0, 0, 1, 1, 2, 2, 3];

export class Circuit extends Minigame {
  static id = "circuit";
  static attribute = "ins";
  static icon = "fa-solid fa-plug-circle-bolt";

  setup() {
    const { step, core, accessible } = this;
    this.trait = TRAITS[core.element] ?? TRAITS.physical;
    this.unrest = core.instability * (1 - step.wlp * 0.28);
    this.clock = 0;
    this.speed = (accessible ? 0.47 : 0.72 + this.level * 0.105) * (this.trait.speed ?? 1) * (1 - step.wlp * 0.1) * (accessible ? 0.7 : 1);
    this.grace = (accessible ? 6.4 : Math.max(2.0, 6.0 - this.level * 0.5)) + step.mig * 0.9 + step.ins * 0.75 + (this.trait.grace ?? 0);
    this.graceTotal = this.grace;
    this.leaks = 0;
    this.alarmsHit = 0;
    this.early = 0;
    this.stars = 0;
    this.closed = false;
    this.pulse = null;
    this.passed = [];
    this.hover = null;
    this.cursor = null;
    this.gustEvery = Math.min(
      this.trait.gust ?? Infinity,
      GUSTS[Math.min(this.level, GUSTS.length - 1)] * (1 - this.unrest * 0.4) * (1 + step.wlp * 0.12)
    );
    this.gust = this.gustEvery;
    this.shorts = [];
    this.maxShorts = accessible || this.level === 0 ? 0 : this.level >= 5 ? 2 : 1;
    this.shortIn = SHORT.every[Math.min(this.level, SHORT.every.length - 1)];
    this.pulses = new Pulses();
    this.#build();
    this.#trace();
  }

  // passeio aleatório sem repetir casa, sorteia até servir
  #walk() {
    const least = Math.min(13, (this.trait.length ?? 9) + (this.accessible ? 0 : 1 + Math.ceil(this.level * 0.6)));
    for (;;) {
      const cells = [{ q: -3, r: 0 }];
      const seen = new Set([keyOf(-3, 0)]);
      while (cells.length <= least + 3) {
        const { q, r } = cells.at(-1);
        if (q === 3 && r === 0) break;
        const ways = SIDES.map(([dq, dr]) => ({ q: q + dq, r: r + dr })).filter(
          cell => inBoard(cell.q, cell.r) && !seen.has(keyOf(cell.q, cell.r))
        );
        if (!ways.length) break;
        const next = ways[Math.floor(this.random() * ways.length)];
        cells.push(next);
        seen.add(keyOf(next.q, next.r));
      }
      const end = cells.at(-1);
      if (end.q !== 3 || end.r !== 0 || cells.length < least || cells.length > least + 3) continue;
      const route = cells.map((cell, i) => {
        const side = to => SIDES.findIndex(([dq, dr]) => cell.q + dq === to.q && cell.r + dr === to.r);
        return { ...cell, from: side(cells[i - 1] ?? SOURCE), to: side(cells[i + 1] ?? SINK) };
      });
      const bends = route.filter(({ from, to }) => opposite(from) !== to).length;
      if (bends >= 5) return route;
    }
  }

  #build() {
    this.solution = this.#walk();
    this.cells = new Map();
    for (let r = -2; r <= 2; r++) {
      for (let q = -3; q <= 3; q++) {
        if (inBoard(q, r))
          this.cells.set(keyOf(q, r), {
            q,
            r,
            ...place({ q, r }),
            kind: 1 + Math.floor(this.random() * 3),
            turn: Math.floor(this.random() * 6),
            spin: 0,
            spunAt: -9,
            state: "open"
          });
      }
    }
    // cliques que faltam pra solução, a pressa é medida por eles
    this.effort = 0;
    const solved = new Set();
    // AST + DES alta: várias peças do caminho já vêm alinhadas
    const preSolved = Math.min(this.solution.length - 2, this.step.ins * 2 + (this.step.dex >= 3 ? 1 : 0));
    while (solved.size < preSolved) solved.add(Math.floor(this.random() * this.solution.length));
    const most = this.step.dex >= 2 ? 2 : 3;
    this.solution.forEach(({ q, r, from, to }, i) => {
      const cell = this.cells.get(keyOf(q, r));
      const gap = (to - from + 6) % 6;
      cell.kind = Math.min(gap, 6 - gap);
      cell.right = gap === cell.kind ? from : to;
      cell.path = true;
      const states = cell.kind === 3 ? 3 : 6;
      const clicks = solved.has(i) ? 0 : Math.min(states - 1, 1 + Math.floor(this.random() * most));
      cell.turn = (cell.right - clicks + 6) % 6;
      this.effort += clicks;
    });
    this.#furnish();
  }

  #furnish() {
    const inner = this.#shuffle(this.solution.slice(1, -1).map(({ q, r }) => this.cells.get(keyOf(q, r))));
    const spare = this.#shuffle([...this.cells.values()].filter(cell => !cell.path));
    this.starCount = this.trait.stars ?? 2;
    for (const cell of inner) {
      // estrelas longe uma da outra
      const chosen = inner.filter(other => other.star);
      if (chosen.length < this.starCount && chosen.every(other => Math.hypot(other.x - cell.x, other.y - cell.y) > WIDTH * 1.2))
        cell.star = true;
    }
    this.starCount = inner.filter(cell => cell.star).length;
    const alarms = Math.max(1, 3 + (this.trait.alarms ?? 0) + Math.round(this.unrest * 4) - this.step.ins);
    const blocks = this.trait.blocks ?? 3;
    spare.slice(0, alarms).forEach(cell => (cell.alarm = true));
    spare.slice(alarms, alarms + blocks).forEach(cell => (cell.state = "blocked"));
    const plain = inner.filter(cell => !cell.star);
    const frozenCount = (this.trait.frozen ?? 0) + (this.accessible ? 0 : FROZEN[Math.min(this.level, FROZEN.length - 1)]);
    const thickCount = this.accessible || this.level < 4 ? 0 : Math.min(3, this.level - 3);
    plain.slice(0, frozenCount).forEach((cell, i) => (cell.frozen = i < thickCount ? 2 : 1));
    this.effort += inner.reduce((sum, cell) => sum + (cell.frozen || 0), 0);
    // canos acoplados (mestre -> escravo): girar o mestre também gira o parceiro, mas girar o parceiro move só ele
    const coupleCount = this.accessible ? 0 : COUPLED[Math.min(this.level, COUPLED.length - 1)];
    if (coupleCount > 0) {
      const pool = this.#shuffle(inner.filter(cell => !cell.frozen));
      const used = new Set();
      let made = 0;
      for (const master of pool) {
        if (made >= coupleCount) break;
        if (used.has(master)) continue;
        const partner =
          pool.find(other => other !== master && !used.has(other) && Math.hypot(other.x - master.x, other.y - master.y) <= WIDTH * 2.35) ??
          pool.find(other => other !== master && !used.has(other));
        if (!partner) break;
        master.coupled = partner;
        partner.coupledBy = master;
        used.add(master);
        used.add(partner);
        made++;
      }
    }
    this.#shuffle([...inner, ...spare.slice(alarms + blocks)])
      .slice(0, this.trait.veiled ?? 0)
      .forEach(cell => (cell.veil = 1));
  }

  #shuffle(list) {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
      const k = Math.floor(this.random() * (i + 1));
      [out[i], out[k]] = [out[k], out[i]];
    }
    return out;
  }

  // lado de saída, ou -1 se não tem cano ali
  #exit(cell, from) {
    if (!cell || cell.state === "blocked") return -1;
    const [a, b] = [cell.turn % 6, (cell.turn + cell.kind) % 6];
    return from === a ? b : from === b ? a : -1;
  }

  #neighbor({ q, r }, side) {
    const [dq, dr] = SIDES[side];
    return { q: q + dq, r: r + dr, cell: this.cells.get(keyOf(q + dq, r + dr)) };
  }

  #trace() {
    const live = [];
    const seen = new Set(this.passed);
    let at = this.pulse?.cell ?? SOURCE;
    let side = this.pulse ? this.pulse.to : 0;
    this.linked = false;
    for (;;) {
      const next = this.#neighbor(at, side);
      if (next.q === SINK.q && next.r === SINK.r) {
        this.linked = side === 0;
        break;
      }
      const out = this.#exit(next.cell, opposite(side));
      if (out < 0 || seen.has(next.cell)) break;
      live.push({ cell: next.cell, from: opposite(side), to: out });
      seen.add(next.cell);
      at = next.cell;
      side = out;
    }
    this.live = live;
    if (this.linked && !this.closed) this.#close();
    if (!this.linked) this.closed = false;
  }

  #close() {
    this.closed = true;
    const brisk = 1.5 + this.effort * (0.165 + this.step.ins * 0.025);
    this.early = clamp(1 - (this.clock - brisk) / (brisk * 1.15), 0, 1);
    if (this.accessible) return;
    this.sound?.play("perfect", { combo: 4 });
    for (const { cell } of this.live) this.pulses.add("ring", cell.x, cell.y, { r: 34, color: inks(this).gold, width: 3 });
    if (this.grace > 0) this.grace = Math.min(this.grace, 0.35);
  }

  update(dt) {
    this.clock += dt;
    for (const cell of this.cells.values())
      if (cell.veil && (cell.seen || cell === this.hover)) cell.veil = Math.max(0, cell.veil - dt * 4);
    if (!this.pulse) {
      if (this.accessible) return;
      this.grace -= dt;
      if (this.grace <= 0) this.#launch();
      else this.#disturb(dt);
      return;
    }
    if (this.wait > 0) {
      this.wait -= dt;
      if (this.wait <= 0) this.#advance();
      return;
    }
    if (!this.closed) this.#disturb(dt);
    const rush = 1 + this.passed.length * (this.trait.rush ?? 0);
    this.pulse.k += this.speed * rush * (this.closed ? 5.5 : 1) * dt;
    if (this.pulse.k >= 1) this.#advance();
  }

  #launch() {
    if (this.pulse) return;
    this.grace = 0;
    this.sound?.play("strike");
    this.wait = 0;
    this.pulse = { cell: SOURCE, from: 3, to: 0, k: 0.5 };
    this.pulses.add("ring", place(SOURCE).x, place(SOURCE).y, { r: 60, color: this.element.color, width: 5 });
  }

  #advance() {
    const { pulse } = this;
    const next = this.#neighbor(pulse.cell, pulse.to);
    if (next.q === SINK.q && next.r === SINK.r && pulse.to === 0) return this.#arrive();
    const from = opposite(pulse.to);
    const to = this.passed.includes(next.cell) ? -1 : this.#exit(next.cell, from);
    if (to < 0) return this.#leak();
    if (pulse.cell !== SOURCE) this.passed.push(pulse.cell);
    this.pulse = { cell: next.cell, from, to, k: 0 };
    next.cell.route = { from, to };
    next.cell.seen = true;
    this.sound?.play("tap", { combo: this.passed.length });
    if (next.cell.star) this.#collect(next.cell);
    if (next.cell.alarm) this.#ring(next.cell);
    this.#trace();
  }

  #collect(cell) {
    this.stars++;
    this.sound?.play("perfect", { combo: this.stars * 3 });
    this.hit({ freeze: 0.05 });
    this.pulses.add("flare", cell.x, cell.y, { r: 90, color: inks(this).gold });
    this.burst(cell.x, cell.y, { color: inks(this).gold, count: 24, speed: 240 });
  }

  #ring(cell) {
    if (this.forgive()) return;
    this.alarmsHit++;
    this.sound?.play("miss");
    this.hit({ freeze: 0.06, shake: 8 });
    this.pulses.add("ring", cell.x, cell.y, { r: 110, color: this.palette.danger, width: 8 });
    this.burst(cell.x, cell.y, { color: "#ff5a3a", count: 20, speed: 220 });
  }

  #leak() {
    const { pulse } = this;
    const at = this.#mouth(pulse.cell, pulse.to);
    pulse.k = 1;
    this.burst(at.x, at.y, { count: 30, speed: 230, gravity: 260 });
    this.pulses.add("ring", at.x, at.y, { r: 56, color: this.palette.danger, width: 5 });
    const spared = this.forgive();
    if (!spared) {
      this.leaks++;
      this.sound?.play("miss");
      this.hit({ freeze: 0.06, shake: 8 });
    }
    if (this.leaks >= LEAKS) return this.finish(this.score());
    if (this.accessible) return this.#recall();
    this.wait = spared ? 4 : 2.8;
    this.waitTotal = this.wait;
  }

  // acessível: volta pro começo sem relógio
  #recall() {
    this.pulse = null;
    this.passed = [];
    this.stars = 0;
    for (const cell of this.cells.values()) cell.route = null;
    this.#trace();
  }

  #arrive() {
    this.done = true;
    this.passed.push(this.pulse.cell);
    const { x, y } = place(SINK);
    this.sound?.play("win");
    this.hit({ freeze: 0.08, shake: 6 });
    this.pulses.add("flare", x, y, { r: 170, color: "#ffffff", life: 0.55 });
    this.pulses.add("ring", x, y, { r: 120, color: inks(this).gold, width: 8, life: 0.55 });
    this.burst(x, y, { count: 50, speed: 340 });
    this.finish(this.score());
  }

  score() {
    const costs = this.leaks * PAY.leak + this.alarmsHit * PAY.alarm * (this.trait.alarmCost ?? 1);
    if (!this.done) return Math.min(38, (this.passed.length / this.solution.length) * 45);
    return clamp(PAY.arrive + PAY.stars * (this.stars / this.starCount) + PAY.early * (this.accessible ? 1 : this.early) - costs, 40, 100);
  }

  #disturb(dt) {
    this.#blow(dt);
    this.#spark(dt);
  }

  // peça que gira sozinha
  #blow(dt) {
    if (this.accessible) return;
    this.gust -= dt;
    if (this.gust < 1.3 && !this.shaken) {
      const loose = [...this.cells.values()].filter(cell => this.#free(cell) && !cell.frozen);
      this.shaken = loose[Math.floor(this.random() * loose.length)];
    }
    if (this.gust > 0) return;
    if (this.#free(this.shaken) && !this.#jammed(this.shaken)) this.#spin(this.shaken, 1);
    this.shaken = null;
    this.gust = this.gustEvery;
  }

  #spark(dt) {
    if (this.accessible) return;
    const lvl = Math.min(this.level, SHORT.every.length - 1);
    for (let i = this.shorts.length - 1; i >= 0; i--) {
      const s = this.shorts[i];
      if ((s.left -= dt) > 0) continue;
      if (s.live) {
        this.shorts.splice(i, 1);
        this.shortIn = Math.min(this.shortIn, SHORT.every[lvl] * 0.6);
      } else {
        Object.assign(s, { live: true, left: SHORT.hold[lvl] });
        this.sound?.play("warn");
        this.burst(s.cell.x, s.cell.y, { color: "#ff5a3a", count: 12, speed: 150 });
      }
    }
    if (this.shorts.length >= this.maxShorts || (this.shortIn -= dt) > 0) return;
    // de preferência no caminho que o jogador ainda precisa arrumar
    const taken = new Set(this.shorts.map(s => s.cell));
    const open = [...this.cells.values()].filter(cell => this.#free(cell) && cell !== this.hover && !taken.has(cell));
    const wanted = open.filter(cell => cell.path);
    const pool = wanted.length && this.random() < 0.72 ? wanted : open;
    if (pool.length) {
      this.shorts.push({ cell: pool[Math.floor(this.random() * pool.length)], live: false, left: SHORT.warn });
      this.shortIn = SHORT.every[lvl];
    }
  }

  #jammed(cell) {
    return this.shorts.some(s => s.live && s.cell === cell);
  }

  #free(cell) {
    return cell && cell.state === "open" && !this.passed.includes(cell) && this.pulse?.cell !== cell && !this.done;
  }

  #spin(cell, way, propagate = true) {
    cell.turn = (cell.turn + way + 6) % 6;
    cell.spin = way;
    cell.spunAt = this.clock;
    if (propagate && cell.coupled && this.#free(cell.coupled) && !cell.coupled.frozen && !this.#jammed(cell.coupled)) {
      cell.coupled.turn = (cell.coupled.turn + way + 6) % 6;
      cell.coupled.spin = way;
      cell.coupled.spunAt = this.clock;
      this.pulses.add("ring", cell.coupled.x, cell.coupled.y, { r: 28, color: inks(this).gold, width: 2.5, life: 0.3 });
    }
    this.#trace();
  }

  #turn(cell, way = 1) {
    if (!this.#free(cell)) return;
    if (this.#jammed(cell)) {
      this.sound?.play("miss");
      return this.hit({ freeze: 0, shake: 3 });
    }
    if (this.shaken === cell) this.shaken = null;
    cell.seen = true;
    if (cell.frozen > 0) {
      cell.frozen--;
      this.sound?.play("strike");
      this.burst(cell.x, cell.y, { color: cell.frozen > 0 ? "#8fd3ff" : "#dcf3ff", count: cell.frozen > 0 ? 10 : 16, speed: 160, gravity: 300 });
      return;
    }
    this.sound?.play("tap");
    this.#spin(cell, way);
  }

  #at(p) {
    return [...this.cells.values()].find(cell => Math.hypot(cell.x - p.x, cell.y - p.y) < WIDTH / 2);
  }

  onPointer(type, p) {
    this.hover = this.#at(p) ?? null;
    if (type !== "down") return;
    this.cursor = null;
    const source = place(SOURCE);
    if (Math.hypot(source.x - p.x, source.y - p.y) < SIZE + 6) this.#launch();
    else this.#turn(this.hover, p.button === 2 ? -1 : 1);
  }

  onKey(code, down) {
    const steps = {
      ArrowLeft: [-1, 0],
      KeyA: [-1, 0],
      ArrowRight: [1, 0],
      KeyD: [1, 0],
      ArrowUp: [0, -1],
      KeyW: [0, -1],
      ArrowDown: [0, 1],
      KeyS: [0, 1]
    };
    if (!steps[code] && !["Space", "KeyE", "KeyQ", "Enter"].includes(code)) return false;
    if (!down) return true;
    if (code === "Enter") this.#launch();
    else if (steps[code]) this.#step(...steps[code]);
    else this.#turn(this.#focus(), code === "KeyQ" ? -1 : 1);
    return true;
  }

  #focus() {
    this.cursor ??= this.cells.get(keyOf(-3, 0));
    this.hover = this.cursor;
    return this.cursor;
  }

  #step(dx, dy) {
    const from = this.#focus();
    const goal = point(from.x + dx * WIDTH, from.y + dy * SIZE * 1.5);
    const next = [...this.cells.values()]
      .filter(cell => (dy ? cell.r === from.r + dy : cell.r === from.r))
      .sort((a, b) => Math.abs(a.x - goal.x) - Math.abs(b.x - goal.x))[0];
    if (next) this.hover = this.cursor = next;
  }

  controls() {
    return [
      { id: "next", label: "FUF.Game.circuit.next", icon: "fa-solid fa-forward-step" },
      { id: "turn", label: "FUF.Game.circuit.turn", icon: "fa-solid fa-rotate-right" },
      { id: "launch", label: "FUF.Game.circuit.launch", icon: "fa-solid fa-bolt" }
    ];
  }

  onControl(id, down = true) {
    if (!down) return;
    if (id === "launch") return this.#launch();
    if (id === "turn") return this.#turn(this.#focus());
    const open = [...this.cells.values()].filter(cell => this.#free(cell));
    this.hover = this.cursor = open[(open.indexOf(this.cursor) + 1) % open.length];
  }

  status() {
    return {
      progress: this.done ? 1 : this.passed.length / Math.max(this.solution.length, this.passed.length + this.live.length),
      ...(this.accessible || this.pulse ? {} : { timeLeft: Math.max(0, this.grace) }),
      label: t("FUF.Game.circuit.stars", { value: this.stars, total: this.starCount })
    };
  }

  #mouth({ q, r }, side) {
    const { x, y } = place({ q, r });
    return point(x + (Math.cos((side * TAU) / 6) * WIDTH) / 2, y + (Math.sin((side * TAU) / 6) * WIDTH) / 2);
  }

  #along(cell, from, to, k) {
    const [a, b] = [this.#mouth(cell, from), this.#mouth(cell, to)];
    const { x, y } = place(cell);
    return point((1 - k) ** 2 * a.x + 2 * k * (1 - k) * x + k * k * b.x, (1 - k) ** 2 * a.y + 2 * k * (1 - k) * y + k * k * b.y);
  }

  draw(ctx) {
    const ink = inks(this);
    stamp(
      ctx,
      layer(this, "board", c => this.#paintBoard(c, ink))
    );
    for (const cell of this.cells.values()) if (cell.state === "open") this.#drawPipe(ctx, cell, ink);
    this.#drawCouplings(ctx, ink);
    this.#drawEnergy(ctx, ink);
    for (const cell of this.cells.values()) this.#drawMark(ctx, cell, ink);
    this.#drawEnds(ctx, ink);
    if (this.pulse && !this.done) this.#drawPulse(ctx, ink);
    for (const short of this.shorts) this.#drawShort(ctx, short);
    this.#drawHover(ctx, ink);
    this.pulses.draw(ctx);
    hint(ctx, this, 391);
  }

  #paintBoard(ctx, ink) {
    backdrop(ctx, this, { r: 170 });
    const { palette } = this;
    for (const cell of [...this.cells.values(), place(SOURCE), place(SINK)]) {
      const { x, y } = cell;
      const end = cell.state === undefined;
      polygon(ctx, x, y + 4, SIZE - 0.5, 6);
      ctx.fillStyle = fade(ink.shade, ink.light ? 0.35 : 0.6);
      ctx.fill();
      polygon(ctx, x, y, SIZE - 1, 6);
      ctx.fillStyle = metal(ctx, x - SIZE, y - SIZE, x + SIZE, y + SIZE, ink);
      ctx.fill();
      const tint = end ? this.element.color : cell.star ? ink.gold : cell.alarm ? palette.danger : palette.panel;
      const fill = ctx.createRadialGradient(x, y - 10, 2, x, y, SIZE);
      const base = ink.light ? palette.field : palette.panel;
      fill.addColorStop(0, mix(base, tint, end ? 0.45 : 0.34));
      fill.addColorStop(1, mix(mix(base, tint, 0.1), ink.shade, ink.light ? 0.16 : 0.42));
      polygon(ctx, x, y, SIZE - 4, 6);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = fade(ink.metalDark, 0.9);
      ctx.lineWidth = 1;
      ctx.stroke();
      if (cell.star || cell.alarm) {
        ctx.strokeStyle = cell.star ? ink.gold : palette.danger;
        ctx.lineWidth = 2;
        polygon(ctx, x, y, SIZE - 6.5, 6);
        ctx.stroke();
      }
      if (cell.state === "blocked") this.#paintBlock(ctx, x, y, ink);
    }
  }

  #paintBlock(ctx, x, y, ink) {
    polygon(ctx, x, y, SIZE - 9, 6);
    ctx.fillStyle = metal(ctx, x - 20, y - 26, x + 20, y + 26, ink);
    ctx.fill();
    polygon(ctx, x, y, SIZE - 13, 6);
    ctx.fillStyle = mix(ink.metalDark, ink.shade, 0.35);
    ctx.fill();
    ctx.strokeStyle = ink.metal;
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.beginPath();
    for (const side of [-1, 1]) {
      ctx.moveTo(x - 9, y - 9 * side);
      ctx.lineTo(x + 9, y + 9 * side);
    }
    ctx.stroke();
    ctx.fillStyle = ink.metalLight;
    for (let i = 0; i < 6; i++) {
      disc(ctx, x + Math.sin((i * TAU) / 6) * 20, y + Math.cos((i * TAU) / 6) * 20, 1.9);
      ctx.fill();
    }
  }

  #curve(ctx, kind) {
    const mouth = side => point((Math.cos((side * TAU) / 6) * WIDTH) / 2, (Math.sin((side * TAU) / 6) * WIDTH) / 2);
    const [a, b] = [mouth(0), mouth(kind)];
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(0, 0, b.x, b.y);
  }

  #pipeSprite(kind, ink) {
    return sprite(this, `tube-${kind}`, 84, 84, c => {
      c.translate(42, 42);
      const gold = ink.light ? "#c08a24" : "#d9a441";
      for (const [color, width] of [
        [mix(gold, "#1a0f04", 0.78), 17],
        [mix(gold, "#3a2208", 0.35), 14],
        [gold, 9.5],
        [mix(gold, "#fff4cf", 0.55), 4],
        ["#fffbe8", 1.2]
      ]) {
        this.#curve(c, kind);
        c.strokeStyle = color;
        c.lineWidth = width;
        c.stroke();
      }
      for (const side of [0, kind]) {
        c.save();
        c.rotate((side * TAU) / 6);
        c.fillStyle = metal(c, 0, -11, 0, 11, ink);
        c.strokeStyle = ink.metalDark;
        c.lineWidth = 1;
        c.beginPath();
        c.roundRect(WIDTH / 2 - 10, -11, 7.5, 22, 2);
        c.fill();
        c.stroke();
        c.restore();
      }
    });
  }

  #drawPipe(ctx, cell, ink) {
    const k = (this.clock - cell.spunAt) / 0.16;
    const lag = k < 1 ? cell.spin * (1 - easeBack(k)) : 0;
    const tremble = cell === this.shaken && !this.reducedMotion ? Math.sin(this.clock * 50) * 0.07 : 0;
    ctx.save();
    ctx.translate(cell.x, cell.y);
    ctx.rotate(((cell.turn - lag) * TAU) / 6 + tremble);
    ctx.globalAlpha = cell.veil > 0.01 ? 1 - cell.veil : 1;
    ctx.drawImage(this.#pipeSprite(cell.kind, ink), -42, -42, 84, 84);
    ctx.restore();
    if (cell.veil > 0.01) this.#drawVeil(ctx, cell);
  }

  #drawVeil(ctx, cell) {
    ctx.save();
    ctx.globalAlpha = cell.veil * 0.92;
    ctx.fillStyle = "#1a0d2c";
    polygon(ctx, cell.x, cell.y, SIZE - 5, 6);
    ctx.fill();
    ctx.restore();
    shine(ctx, this, cell.x + Math.sin(this.clock + cell.q) * 6, cell.y, 28, "#9a5fd6", 0.5 * cell.veil);
  }

  #drawEnergy(ctx, ink) {
    const run = (parts, core, width, opacity, dash) => {
      if (!parts.length) return;
      ctx.save();
      ctx.lineCap = dash ? "butt" : "round";
      ctx.globalAlpha = opacity;
      if (dash) {
        ctx.setLineDash(dash);
        ctx.lineDashOffset = -this.clock * 46;
      }
      ctx.beginPath();
      for (const { cell, from, to } of parts) {
        const [a, b] = [this.#mouth(cell, from), this.#mouth(cell, to)];
        const { x, y } = place(cell);
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo(x, y, b.x, b.y);
      }
      ctx.strokeStyle = fade(this.element.color, 0.5);
      ctx.lineWidth = width * 2.2;
      if (!dash) ctx.stroke();
      ctx.strokeStyle = core;
      ctx.lineWidth = width;
      ctx.stroke();
      ctx.restore();
    };
    const full = this.passed.map(cell => ({ cell, ...cell.route }));
    run(
      this.live.filter(({ cell }) => !(cell.veil > 0.01)),
      ink.light ? ink.hot : this.element.glow,
      4.5,
      this.linked ? 1 : 0.9,
      [9, 7]
    );
    run(full, ink.light ? "#ffffff" : this.element.glow, 6, 1);
  }

  #drawCouplings(ctx, ink) {
    const color = ink.light ? "#0b7285" : "#66e3ff";
    for (const cell of this.cells.values()) {
      if (!cell.coupled || !this.#free(cell)) continue;
      const to = cell.coupled;
      const active = this.hover === cell;
      ctx.save();
      ctx.strokeStyle = fade(color, active ? 0.95 : 0.48);
      ctx.lineWidth = active ? 3 : 1.8;
      ctx.setLineDash([4, 5]);
      ctx.lineDashOffset = -this.clock * 24;
      ctx.beginPath();
      ctx.moveTo(cell.x, cell.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
      ctx.setLineDash([]);
      const angle = Math.atan2(to.y - cell.y, to.x - cell.x);
      const mid = point((cell.x + to.x) / 2, (cell.y + to.y) / 2);
      ctx.translate(mid.x, mid.y);
      ctx.rotate(angle);
      ctx.fillStyle = fade(color, active ? 1 : 0.72);
      ctx.beginPath();
      ctx.moveTo(6, 0);
      ctx.lineTo(-4, -4.5);
      ctx.lineTo(-4, 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      if (active && this.#free(to)) {
        ctx.save();
        ctx.strokeStyle = fade(color, 0.9);
        ctx.lineWidth = 2.6;
        polygon(ctx, to.x, to.y, SIZE - 4, 6);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  #drawMark(ctx, cell, ink) {
    if (cell.frozen > 0) {
      const thick = cell.frozen >= 2;
      ctx.fillStyle = thick ? "#7ecbffd9" : "#bfe6ffb8";
      polygon(ctx, cell.x, cell.y, SIZE - 5, 6);
      ctx.fill();
      if (thick) {
        ctx.strokeStyle = "#1b74b8";
        ctx.lineWidth = 2.6;
        polygon(ctx, cell.x, cell.y, SIZE - 11, 6);
        ctx.stroke();
      }
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = thick ? 2 : 1.4;
      ctx.beginPath();
      for (let i = 0; i < 6; i++)
        jag(
          ctx,
          point(cell.x, cell.y),
          point(cell.x + Math.cos((i * TAU) / 6 + 0.4) * 27, cell.y + Math.sin((i * TAU) / 6 + 0.4) * 27),
          i + cell.q,
          3,
          4
        );
      ctx.stroke();
    }
    if (!cell.star && !cell.alarm) return;
    const used = this.passed.includes(cell) || this.pulse?.cell === cell;
    const beat = 1 + Math.sin(this.clock * 4 + cell.q) * 0.06;
    ctx.fillStyle = cell.star ? ink.metalDark : "#3a0a08";
    disc(ctx, cell.x, cell.y, 13.5);
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = cell.star ? "#ffd36b" : "#ff7a5c";
    ctx.stroke();
    if (cell.star) {
      shine(ctx, this, cell.x, cell.y, used ? 44 : 24, ink.gold, used ? 0.9 : 0.45);
      ctx.fillStyle = used ? "#ffffff" : "#ffd36b";
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = (i % 2 ? 4.2 : 10) * beat;
        ctx.lineTo(cell.x + Math.sin((i * TAU) / 10) * r, cell.y - Math.cos((i * TAU) / 10) * r);
      }
      ctx.fill();
      return;
    }
    ctx.fillStyle = used ? "#ffffff" : "#ff8a6c";
    ctx.beginPath();
    ctx.roundRect(cell.x - 2, cell.y - 8.5 * beat, 4, 10, 1.6);
    ctx.fill();
    disc(ctx, cell.x, cell.y + 6, 2.3);
    ctx.fill();
  }

  #drawEnds(ctx, ink) {
    const [source, sink] = [place(SOURCE), place(SINK)];
    const waiting = !this.pulse;
    shine(ctx, this, source.x, source.y, 62 + Math.sin(this.clock * 4) * 6, this.element.color, waiting ? 0.8 : 0.4);
    for (const [dx, dy, r] of [
      [-11, 4, 15],
      [12, 6, 13],
      [0, -4, 23]
    ])
      gem(ctx, source.x + dx, source.y + dy, r, this.element, 1);
    if (waiting && !this.accessible)
      dial(
        ctx,
        source.x,
        source.y,
        SIZE + 5,
        this.grace / this.graceTotal,
        this.grace < 2 ? this.palette.danger : ink.gold,
        fade(ink.metalDark, 0.8),
        4.5
      );
    const glow = this.done ? 1 : this.linked ? 0.7 : 0.25;
    shine(ctx, this, sink.x, sink.y, 74, this.done ? ink.gold : this.element.color, glow);
    ctx.save();
    ctx.translate(sink.x, sink.y);
    ctx.rotate(0.7);
    ctx.drawImage(this.#swordSprite(ink), -26, -66, 52, 132);
    ctx.restore();
  }

  #swordSprite(ink) {
    return sprite(this, "sword", 52, 132, c => sword(c, 26, 3, 126, ink, this.element));
  }

  #drawPulse(ctx, ink) {
    const { cell, from, to, k } = this.pulse;
    if (this.wait > 0) {
      const at = this.#mouth(cell, to);
      dial(ctx, at.x, at.y, 17, this.wait / this.waitTotal, this.palette.danger, fade(this.palette.field, 0.7), 4);
    }
    const head = this.#along(cell, from, to, k);
    if (cell !== SOURCE) {
      ctx.save();
      ctx.lineCap = "round";
      ctx.beginPath();
      for (let i = 0; i <= 8; i++) {
        const p = this.#along(cell, from, to, (k * i) / 8);
        ctx.lineTo(p.x, p.y);
      }
      ctx.strokeStyle = fade(this.element.color, 0.5);
      ctx.lineWidth = 13;
      ctx.stroke();
      ctx.strokeStyle = ink.light ? "#ffffff" : this.element.glow;
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.restore();
    }
    shine(ctx, this, head.x, head.y, 46, this.element.color, 1);
    flare(ctx, head.x, head.y, 30, "#ffffff", 0.95, this.clock * 3);
    ctx.strokeStyle = ink.light ? ink.hot : "#ffffff";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const angle = Math.floor(this.clock * 18) * 2.4 + i * 2.1;
      jag(ctx, head, point(head.x + Math.cos(angle) * 25, head.y + Math.sin(angle) * 25), Math.floor(this.clock * 18) + i, 6, 4);
    }
    ctx.stroke();
    disc(ctx, head.x, head.y, 6);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
  }

  #drawShort(ctx, short) {
    const { cell, live, left } = short;
    const { x, y } = cell;
    const { danger } = this.palette;
    const lvl = Math.min(this.level, SHORT.hold.length - 1);
    const flicker = Math.floor(this.clock * 16);
    shine(ctx, this, x, y, live ? 60 : 44, danger, live ? 0.85 : 0.4 + 0.3 * Math.sin(this.clock * 18));
    ctx.save();
    ctx.lineCap = "round";
    ctx.strokeStyle = danger;
    ctx.lineWidth = live ? 3 : 2;
    if (!live) ctx.setLineDash([5, 6]);
    polygon(ctx, x, y, SIZE - 5, 6);
    ctx.stroke();
    ctx.setLineDash([]);
    if (live) {
      ctx.fillStyle = fade("#1a0508", 0.45);
      ctx.fill();
      ctx.strokeStyle = "#ffd2c0";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const angle = (i / 3) * Math.PI + flicker * 0.7;
        const reach = point(Math.cos(angle) * 28, Math.sin(angle) * 28);
        jag(ctx, point(x - reach.x, y - reach.y), point(x + reach.x, y + reach.y), flicker + i, 7, 5);
      }
      ctx.stroke();
      dial(ctx, x, y, SIZE - 14, left / SHORT.hold[lvl], danger, fade(this.palette.field, 0.6), 4);
    }
    ctx.restore();
  }

  #drawHover(ctx, ink) {
    if (!this.hover || !this.#free(this.hover)) return;
    const { x, y } = this.hover;
    ctx.strokeStyle = ink.light ? ink.goldHot : "#ffffff";
    ctx.lineWidth = this.cursor ? 3.2 : 2.2;
    polygon(ctx, x, y, SIZE - 2, 6);
    ctx.stroke();
  }
}
