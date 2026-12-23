import { ELEMENTS, GRADES } from "../constants.js";
import { clamp, t } from "../util.js";
import { Minigame } from "./base.js";
import {
  Pulses,
  approach,
  backdrop,
  easeBack,
  fade,
  gauge,
  gem,
  glow,
  glyph,
  inks,
  layer,
  metal,
  mix,
  plate,
  polygon,
  roundRect,
  stamp,
  stud
} from "./kit.js";

const CELL = 45;
const BOARD = { x: 284, y: 204 };
const TRAY = { x: 482, y: 44, w: 238, h: 282, cols: 2, rows: 3 };
const TRAY_CELL = 21;
const BUTTONS = [
  { id: "rotate", x: 542, y: 364, r: 25 },
  { id: "finish", x: 660, y: 364, r: 25 }
];
const GAUGE = { x: 64, y: 68, w: 22, h: 284 };
const TICKS = Object.values(GRADES)
  .slice(1)
  .map(grade => grade.min / 100);
const POINTS = { fill: 50, links: 35, marks: 15, lift: 3 };

// 24 casas cada, sempre cabe seis peças de quatro
const SHAPES = {
  physical: ["XXXXX", "XXXXX", "XXXXX", "XXXXX", ".XXX.", "..X.."],
  air: [".XXXX.", "XXXXXX", "XX..XX", "XXXXXX", ".XXXX."],
  bolt: ["...XXX", "..XXXX", ".XXXX.", "XXXXXX", "..XXXX", ".XXX.."],
  dark: ["..XXXX", ".XXXX.", "XXXX..", "XXXX..", ".XXXX.", "..XXXX"],
  earth: ["...X...", "..XXX..", "..XXX..", ".XXXXX.", ".XXXXX.", "XXXXXXX"],
  fire: ["...X...", "..XXX..", "..XXXX.", ".XXXXXX", ".XXXXXX", "..XXXX."],
  ice: ["..XX..", ".XXXX.", "XXXXXX", "XXXXXX", ".XXXX.", "..XX.."],
  light: ["..XX..", "XXXXXX", ".XXXX.", ".XXXX.", "XXXXXX", "..XX.."],
  poison: ["..X..", ".XXX.", "XXXXX", "XXXXX", "XXXXX", "XXXXX"]
};
// cores bem diferentes da do núcleo
const PARTNERS = {
  physical: ["fire", "ice"],
  air: ["fire", "dark"],
  bolt: ["dark", "air"],
  dark: ["light", "air"],
  earth: ["ice", "poison"],
  fire: ["ice", "poison"],
  ice: ["fire", "light"],
  light: ["dark", "ice"],
  poison: ["dark", "light"]
};
const TETROMINOES = {
  I: [
    [0, 0],
    [1, 0],
    [2, 0],
    [3, 0]
  ],
  O: [
    [0, 0],
    [1, 0],
    [0, 1],
    [1, 1]
  ],
  T: [
    [0, 0],
    [1, 0],
    [2, 0],
    [1, 1]
  ],
  S: [
    [1, 0],
    [2, 0],
    [0, 1],
    [1, 1]
  ],
  Z: [
    [0, 0],
    [1, 0],
    [1, 1],
    [2, 1]
  ],
  L: [
    [0, 0],
    [0, 1],
    [0, 2],
    [1, 2]
  ],
  J: [
    [1, 0],
    [1, 1],
    [1, 2],
    [0, 2]
  ]
};
const SIDES = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1]
];

function turn(cells, times) {
  let out = cells;
  for (let i = 0; i < times; i++) out = out.map(([x, y]) => [-y, x]);
  const [left, top] = [0, 1].map(axis => Math.min(...out.map(cell => cell[axis])));
  return out.map(([x, y]) => [x - left, y - top]);
}
const boxOf = cells => [0, 1].map(axis => Math.max(...cells.map(cell => cell[axis])) + 1);
const keyOf = (x, y) => y * 16 + x;

// Matriz Alquímica
export class Matrix extends Minigame {
  static id = "matrix";
  static attribute = "ins";
  static icon = "fa-solid fa-table-cells";
  static turnBased = true;

  setup() {
    const { dex, ins, mig, wlp } = this.step;
    const { element, instability } = this.core;
    const shape = SHAPES[element] ?? SHAPES.physical;
    this.cells = shape.flatMap((row, y) => [...row].flatMap((char, x) => (char === "X" ? [[x, y]] : [])));
    this.inside = new Set(this.cells.map(([x, y]) => keyOf(x, y)));
    this.size = [shape[0].length, shape.length];
    this.origin = { x: BOARD.x - (this.size[0] * CELL) / 2, y: BOARD.y - (this.size[1] * CELL) / 2 };
    this.colors = [element, ...(PARTNERS[element] ?? PARTNERS.physical)];
    const unrest = instability * (1 - 0.25 * wlp);
    this.#makePuzzle(dex);
    this.marks = this.#makeMarks(this.accessible ? 6 : Math.max(1, 3 + ins - Math.round(unrest * 4)));
    // VIG: quantas peças pode tirar sem perder ponto
    this.lifts = this.accessible ? Infinity : Math.max(1, 3 + 2 * mig - Math.round(unrest * 5));
    this.freeLifts = this.lifts;
    this.paid = 0;
    this.par = this.links(this.pieces.map(piece => this.#cellsAt(piece, piece.home))).value;
    this.selected = 0;
    this.cursor = { x: Math.floor(this.size[0] / 2) - 1, y: Math.floor(this.size[1] / 2) - 1 };
    this.hover = null;
    this.drag = null;
    this.closing = 0;
    this.shown = 0;
    this.flash = 0;
    this.pulses = new Pulses();
    this.board = this.links();
    this.#settleCursor();
  }

  // monta resolvido e depois embaralha
  #shuffle(list) {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  #makePuzzle(dex) {
    const placed = [];
    const used = new Set();
    const options = Object.entries(TETROMINOES).flatMap(([name, cells]) => {
      const seen = new Set();
      return [0, 1, 2, 3]
        .map(rotation => ({ name, rotation, cells: turn(cells, rotation) }))
        .filter(({ cells: list }) => {
          const id = JSON.stringify([...list].sort());
          return !seen.has(id) && seen.add(id);
        });
    });
    const solve = () => {
      const open = this.cells.find(([x, y]) => !used.has(keyOf(x, y)));
      if (!open) return true;
      for (const option of this.#shuffle(options)) {
        // no máximo duas peças iguais
        if (placed.filter(piece => piece.name === option.name).length >= 2) continue;
        for (const [ax, ay] of option.cells) {
          const at = { x: open[0] - ax, y: open[1] - ay };
          const keys = option.cells.map(([x, y]) => keyOf(x + at.x, y + at.y));
          if (
            keys.some((key, i) => option.cells[i][0] + at.x < 0 || option.cells[i][1] + at.y < 0 || !this.inside.has(key) || used.has(key))
          )
            continue;
          keys.forEach(key => used.add(key));
          placed.push({ name: option.name, rotation: option.rotation, at });
          if (solve()) return true;
          placed.pop();
          keys.forEach(key => used.delete(key));
        }
      }
      return false;
    };
    solve();
    const colors = this.#pairUp(placed);
    this.pieces = this.#shuffle(
      placed.map(({ name, rotation, at }, i) => ({ name, color: colors[i], home: { rotation, ...at }, rotation: 0, at: null, age: 9 }))
    );
    // DES: parte das peças já vem na rotação certa
    this.pieces.forEach((piece, i) => (piece.rotation = i < 2 * dex ? piece.home.rotation : Math.floor(this.random() * 4)));
    this.pieces = this.#shuffle(this.pieces);
  }

  // separa em três pares de cor com o máximo de contato
  #pairUp(placed) {
    const spots = placed.map(piece => this.#cellsAt(piece, { rotation: piece.rotation, ...piece.at }));
    const touch = (a, b) =>
      spots[a].reduce(
        (sum, [x, y]) => sum + SIDES.filter(([dx, dy]) => spots[b].some(cell => cell[0] === x + dx && cell[1] === y + dy)).length,
        0
      );
    let best = { worth: -1 };
    const pair = (left, pairs) => {
      if (!left.length) {
        const contacts = pairs.map(([a, b]) => touch(a, b));
        const worth = contacts.reduce((sum, n) => sum + n, 0) + (contacts.every(n => n > 0) ? 10 : 0);
        if (worth > best.worth) best = { worth, pairs };
        return;
      }
      const [first, ...rest] = left;
      for (const other of rest)
        pair(
          rest.filter(i => i !== other),
          [...pairs, [first, other]]
        );
    };
    pair(
      placed.map((_, i) => i),
      []
    );
    const colors = [];
    best.pairs.forEach(([a, b], i) => (colors[a] = colors[b] = this.colors[i]));
    return colors;
  }

  #makeMarks(count) {
    return this.#shuffle(this.pieces)
      .slice(0, count)
      .map(piece => {
        const spots = this.#cellsAt(piece, piece.home);
        const [x, y] = spots[Math.floor(this.random() * spots.length)];
        return { x, y, color: piece.color };
      });
  }

  #cellsAt(piece, { rotation, x, y }) {
    return turn(TETROMINOES[piece.name], rotation).map(([cx, cy]) => [cx + x, cy + y]);
  }

  #spots(piece) {
    return piece.at ? this.#cellsAt(piece, { rotation: piece.rotation, ...piece.at }) : [];
  }

  // cor do núcleo vale o dobro
  links(spots = this.pieces.map(piece => this.#spots(piece))) {
    const owner = new Map();
    spots.forEach((cells, i) => cells.forEach(([x, y]) => owner.set(keyOf(x, y), i)));
    const edges = [];
    let value = 0;
    for (const [key, i] of owner) {
      const [x, y] = [key % 16, key >> 4];
      for (const [dx, dy] of SIDES.slice(0, 2)) {
        const other = owner.get(keyOf(x + dx, y + dy));
        if (other === undefined || other === i || this.pieces[other].color !== this.pieces[i].color) continue;
        edges.push({ x: x + dx / 2, y: y + dy / 2, vertical: dy === 1, color: this.pieces[i].color });
        value += this.pieces[i].color === this.core.element ? 2 : 1;
      }
    }
    return { edges, value, filled: owner.size, owner };
  }

  fits(piece, x, y, rotation = piece.rotation) {
    return this.#cellsAt(piece, { rotation, x, y }).every(([cx, cy]) => {
      if (cx < 0 || cy < 0 || !this.inside.has(keyOf(cx, cy))) return false;
      const other = this.board.owner.get(keyOf(cx, cy));
      return other === undefined || this.pieces[other] === piece;
    });
  }

  marked(mark) {
    const i = this.board.owner.get(keyOf(mark.x, mark.y));
    return i !== undefined && this.pieces[i].color === mark.color;
  }

  score() {
    const fill = (this.board.filled / this.cells.length) ** 1.5;
    const links = Math.min(1, this.board.value / this.par);
    const marks = this.marks.filter(mark => this.marked(mark)).length / this.marks.length;
    return Math.max(0, POINTS.fill * fill + POINTS.links * links + POINTS.marks * marks - this.paid * POINTS.lift);
  }

  get piece() {
    return this.pieces[this.selected] ?? null;
  }

  update(dt) {
    this.shown = approach(this.shown, this.score() / 100, 7, dt);
    this.flash = approach(this.flash, 0, 5, dt);
    for (const piece of this.pieces) piece.age += dt;
    if (this.closing > 0) {
      this.closing -= dt;
      if (this.closing <= 0) this.finish(this.score());
    }
  }

  place(x, y) {
    const { piece } = this;
    if (!piece || piece.at || this.closing > 0) return false;
    if (!this.fits(piece, x, y)) {
      this.sound?.play("miss");
      this.hit({ freeze: 0, shake: 2 });
      return false;
    }
    const before = this.board.value;
    const ink = inks(this);
    piece.at = { x, y };
    piece.age = 0;
    this.board = this.links();
    const gained = this.board.value - before;
    this.sound?.play(gained ? "perfect" : "good", { combo: Math.min(12, this.board.value) });
    this.hit({ freeze: 0.03, shake: gained ? 3 : 1.5 });
    for (const cell of this.#spots(piece))
      this.burst(...this.#center(...cell), { color: this.#tone(piece.color).glow, count: 5, speed: 120 });
    if (gained) {
      this.flash = 1;
      for (const edge of this.board.edges.slice(-6))
        this.pulses.add("flare", ...this.#center(edge.x, edge.y), { r: 30, color: ink.goldHot, life: 0.4 });
    }
    this.selected = this.pieces.findIndex(other => !other.at);
    this.hover = null;
    this.#settleCursor();
    if (this.selected < 0 && this.score() >= 99.5) this.close();
    return true;
  }

  lift(i) {
    const piece = this.pieces[i];
    if (!piece?.at || this.closing > 0) return;
    this.cursor = { ...piece.at };
    piece.at = null;
    piece.age = 9;
    this.selected = i;
    this.board = this.links();
    if (this.lifts > 0) this.lifts--;
    else if (!this.forgive()) {
      this.paid++;
      this.sound?.play("warn");
      return;
    }
    this.sound?.play("tap");
  }

  rotate(way = 1) {
    const { piece } = this;
    if (!piece || piece.at) return;
    const before = boxOf(turn(TETROMINOES[piece.name], piece.rotation));
    piece.rotation = (piece.rotation + way + 4) % 4;
    const after = boxOf(turn(TETROMINOES[piece.name], piece.rotation));
    // gira pelo centro
    this.cursor.x += Math.round((before[0] - after[0]) / 2);
    this.cursor.y += Math.round((before[1] - after[1]) / 2);
    this.#clampCursor();
    if (this.hover) this.#aim(this.hover);
    this.sound?.play("tap", { combo: 4 });
  }

  // encaixe livre mais perto do cursor
  #settleCursor() {
    const { piece, cursor } = this;
    if (!piece || piece.at) return;
    let best = null;
    for (const [x, y] of this.cells.concat(this.cells.map(([cx, cy]) => [cx - 1, cy]))) {
      const gap = Math.hypot(x - cursor.x, y - cursor.y);
      if ((!best || gap < best.gap) && this.fits(piece, x, y)) best = { x, y, gap };
    }
    if (best) this.cursor = { x: best.x, y: best.y };
    else this.#clampCursor();
  }

  close() {
    if (this.closing > 0) return;
    const ink = inks(this);
    this.closing = 0.75;
    const full = this.board.filled === this.cells.length;
    this.sound?.play(full ? "win" : "good");
    this.hit({ freeze: 0, shake: full ? 6 : 2 });
    this.cells.forEach(([x, y], i) =>
      this.pulses.add("glow", ...this.#center(x, y), { r: 42, color: ink.gold, life: 0.45, delay: i * 0.014 })
    );
    if (full) this.pulses.add("ring", BOARD.x, BOARD.y, { r: 300, color: ink.gold, life: 0.8, width: 9, delay: 0.25 });
  }

  #clampCursor() {
    const [w, h] = this.piece ? boxOf(turn(TETROMINOES[this.piece.name], this.piece.rotation)) : [1, 1];
    this.cursor.x = clamp(this.cursor.x, 0, this.size[0] - w);
    this.cursor.y = clamp(this.cursor.y, 0, this.size[1] - h);
  }

  #center(x, y) {
    return [this.origin.x + (x + 0.5) * CELL, this.origin.y + (y + 0.5) * CELL];
  }

  #onBoard({ x, y }) {
    return (
      x > this.origin.x - CELL &&
      y > this.origin.y - CELL &&
      x < this.origin.x + (this.size[0] + 1) * CELL &&
      y < this.origin.y + (this.size[1] + 1) * CELL
    );
  }

  #aim(point) {
    this.hover = point;
    const { piece } = this;
    if (!piece || piece.at || !this.#onBoard(point)) return;
    const [w, h] = boxOf(turn(TETROMINOES[piece.name], piece.rotation));
    const [fx, fy] = [(point.x - this.origin.x) / CELL - w / 2, (point.y - this.origin.y) / CELL - h / 2];
    let best = { x: Math.round(fx), y: Math.round(fy), gap: this.fits(piece, Math.round(fx), Math.round(fy)) ? 0 : 0.95 };
    for (let y = Math.floor(fy); y <= Math.ceil(fy); y++) {
      for (let x = Math.floor(fx); x <= Math.ceil(fx); x++) {
        const gap = Math.hypot(x - fx, y - fy);
        if (gap < best.gap && this.fits(piece, x, y)) best = { x, y, gap };
      }
    }
    this.cursor = { x: best.x, y: best.y };
  }

  #slot(i) {
    const [w, h] = [TRAY.w / TRAY.cols, TRAY.h / TRAY.rows];
    return { x: TRAY.x + ((i % TRAY.cols) + 0.5) * w, y: TRAY.y + (Math.floor(i / TRAY.cols) + 0.5) * h, w, h };
  }

  onPointer(type, point) {
    if (this.closing > 0) return;
    if (type === "move") {
      if (this.drag && Math.hypot(point.x - this.drag.x, point.y - this.drag.y) > 8) this.drag.moved = true;
      return this.#aim(point);
    }
    if (type === "up") {
      const { drag } = this;
      this.drag = null;
      if (drag?.turns && !drag.moved) return this.rotate();
      if (!drag?.moved || !this.piece || this.piece.at) return;
      if (this.#onBoard(point)) this.place(this.cursor.x, this.cursor.y);
      return;
    }
    if (point.button === 2) return this.rotate();
    const button = BUTTONS.find(({ x, y, r }) => Math.hypot(point.x - x, point.y - y) < r + 8);
    if (button) return button.id === "rotate" ? this.rotate() : this.close();
    const slot = this.pieces.findIndex((piece, i) => {
      const { x, y, w, h } = this.#slot(i);
      return !piece.at && Math.abs(point.x - x) < w / 2 && Math.abs(point.y - y) < h / 2;
    });
    if (slot >= 0) {
      // clique na peça escolhida gira, mas só ao soltar (pode ser um arraste)
      const turns = slot === this.selected;
      if (!turns) this.sound?.play("tap");
      this.selected = slot;
      this.drag = { x: point.x, y: point.y, moved: false, turns };
      return;
    }
    if (!this.#onBoard(point)) return;
    const [cx, cy] = [Math.floor((point.x - this.origin.x) / CELL), Math.floor((point.y - this.origin.y) / CELL)];
    const owner = this.board.owner.get(keyOf(cx, cy));
    this.#aim(point);
    if (this.piece && !this.piece.at && this.fits(this.piece, this.cursor.x, this.cursor.y)) this.place(this.cursor.x, this.cursor.y);
    else if (owner !== undefined) {
      this.lift(owner);
      this.drag = { x: point.x, y: point.y, moved: false };
      this.#aim(point);
    }
  }

  onKey(code, down) {
    const move = {
      ArrowRight: [1, 0],
      KeyD: [1, 0],
      ArrowDown: [0, 1],
      KeyS: [0, 1],
      ArrowLeft: [-1, 0],
      KeyA: [-1, 0],
      ArrowUp: [0, -1],
      KeyW: [0, -1]
    }[code];
    if (!move && !["Space", "Enter", "KeyR", "KeyQ", "KeyE", "KeyF"].includes(code)) return false;
    if (!down || this.closing > 0) return true;
    this.hover = null;
    if (move) {
      this.cursor.x += move[0];
      this.cursor.y += move[1];
      this.#clampCursor();
      this.sound?.play("tap");
    } else if (code === "KeyR") this.rotate();
    else if (code === "KeyF") this.close();
    else if (code === "KeyQ" || code === "KeyE") this.#choose(code === "KeyE" ? 1 : -1);
    else this.#act();
    return true;
  }

  #act() {
    if (this.piece && !this.piece.at) return this.place(this.cursor.x, this.cursor.y);
    const owner = this.board.owner.get(keyOf(this.cursor.x, this.cursor.y));
    if (owner !== undefined) this.lift(owner);
  }

  // a última posição é a mão vazia, pra poder tirar peça pelo teclado
  #choose(way) {
    const free = [...this.pieces.keys()].filter(i => !this.pieces[i].at);
    if (free.length < this.pieces.length) free.push(-1);
    this.selected = free[(free.indexOf(this.selected) + way + free.length) % free.length];
    this.#settleCursor();
    this.sound?.play("tap");
  }

  controls() {
    return [
      { id: "previous", label: "FUF.Game.matrix.previous", icon: "fa-solid fa-chevron-left" },
      { id: "next", label: "FUF.Game.matrix.next", icon: "fa-solid fa-chevron-right" },
      { id: "rotate", label: "FUF.Game.matrix.rotate", icon: "fa-solid fa-rotate-right" },
      { id: "act", label: "FUF.Game.matrix.place", icon: "fa-solid fa-arrow-down-to-bracket" },
      { id: "finish", label: "FUF.Game.matrix.finish", icon: "fa-solid fa-check" }
    ];
  }

  onControl(id, down) {
    if (!down || this.closing > 0) return;
    if (id === "rotate") this.rotate();
    else if (id === "finish") this.close();
    else if (id === "act") this.#act();
    else this.#choose(id === "next" ? 1 : -1);
  }

  status() {
    const label = Number.isFinite(this.lifts)
      ? t("FUF.Game.matrix.lifts", { count: this.lifts })
      : t("FUF.Game.matrix.left", { count: this.pieces.filter(piece => !piece.at).length });
    return { progress: this.board.filled / this.cells.length, score: this.score(), label };
  }

  #tone(color) {
    return ELEMENTS[color] ?? ELEMENTS.physical;
  }

  #paintBase(ctx) {
    const ink = inks(this);
    const { palette } = this;
    backdrop(ctx, this, { x: BOARD.x, y: BOARD.y, r: 176 });
    glow(ctx, BOARD.x, BOARD.y, 270, ink.shade, ink.light ? 0.2 : 0.6);
    plate(ctx, GAUGE.x - 7, GAUGE.y - 8, GAUGE.w + 14, GAUGE.h + 16, ink, { cut: 9, width: 5 });
    for (const y of [GAUGE.y - 10, GAUGE.y + GAUGE.h + 10]) stud(ctx, GAUGE.x + GAUGE.w / 2, y, 9, ink, this.element, 0.8);

    plate(ctx, TRAY.x - 10, TRAY.y - 10, TRAY.w + 20, TRAY.h + 20, ink, { cut: 14, width: 6 });
    ctx.strokeStyle = fade(ink.metal, 0.35);
    ctx.lineWidth = 1;
    for (let i = 0; i < 6; i++) {
      const { x, y, w, h } = this.#slot(i);
      roundRect(ctx, x - w / 2 + 5, y - h / 2 + 5, w - 10, h - 10, 8);
      ctx.fillStyle = mix(ink.well, palette.panel, 0.45);
      ctx.fill();
      ctx.stroke();
    }

    for (const [grow, style] of [
      [9, metal(ctx, this.origin.x, this.origin.y, this.origin.x + 260, this.origin.y + 280, ink)],
      [4, ink.metalDark],
      [2.5, ink.well]
    ]) {
      ctx.fillStyle = style;
      for (const [x, y] of this.cells) {
        const [cx, cy] = this.#center(x, y);
        ctx.fillRect(cx - CELL / 2 - grow, cy - CELL / 2 - grow, CELL + grow * 2, CELL + grow * 2);
      }
    }
    for (const [x, y] of this.cells) {
      const [cx, cy] = this.#center(x, y);
      const half = CELL / 2 - 2;
      const stone = ctx.createLinearGradient(cx, cy - half, cx, cy + half);
      stone.addColorStop(0, mix(ink.well, ink.shade, ink.light ? 0.16 : 0.35));
      stone.addColorStop(1, mix(ink.well, palette.panel, 0.6));
      ctx.fillStyle = stone;
      roundRect(ctx, cx - half, cy - half, half * 2, half * 2, 5);
      ctx.fill();
      ctx.strokeStyle = fade(ink.metal, 0.3);
      ctx.stroke();
      polygon(ctx, cx, cy, 5, 4);
      ctx.strokeStyle = fade(ink.metal, 0.35);
      ctx.stroke();
    }

    for (const { x, y, r } of BUTTONS) {
      ctx.fillStyle = metal(ctx, x - r, y - r, x + r, y + r, ink);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = ink.metalDark;
      ctx.stroke();
      ctx.fillStyle = mix(palette.raised, ink.well, 0.3);
      ctx.beginPath();
      ctx.arc(x, y, r - 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    const [spin, seal] = BUTTONS;
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.strokeStyle = palette.text;
    ctx.fillStyle = palette.text;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(spin.x, spin.y, 9, -0.4, Math.PI * 1.5);
    ctx.stroke();
    ctx.beginPath();
    for (const [dx, dy] of [
      [0, -15],
      [8, -9],
      [0, -3]
    ])
      ctx.lineTo(spin.x + dx, spin.y + dy);
    ctx.fill();
    ctx.beginPath();
    for (const [dx, dy] of [
      [-9, 0],
      [-3, 7],
      [10, -7]
    ])
      ctx.lineTo(seal.x + dx, seal.y + dy);
    ctx.stroke();
  }

  #block(ink, color) {
    const { color: base, glow: light } = this.#tone(color);
    return layer(
      this,
      `block-${color}`,
      ctx => {
        const [size, bevelSize] = [CELL, 6];
        const deep = mix(base, "#000000", ink.light ? 0.3 : 0.45);
        const facet = (fill, points) => {
          ctx.fillStyle = fill;
          ctx.beginPath();
          for (const [x, y] of points) ctx.lineTo(x, y);
          ctx.fill();
        };
        const [a, b] = [bevelSize, size - bevelSize];
        facet(mix(base, light, 0.55), [
          [0, 0],
          [size, 0],
          [b, a],
          [a, a]
        ]);
        facet(mix(base, light, 0.22), [
          [0, 0],
          [a, a],
          [a, b],
          [0, size]
        ]);
        facet(mix(base, deep, 0.45), [
          [size, 0],
          [size, size],
          [b, b],
          [b, a]
        ]);
        facet(deep, [
          [0, size],
          [a, b],
          [b, b],
          [size, size]
        ]);
        const face = ctx.createLinearGradient(a, a, b, b);
        face.addColorStop(0, mix(base, light, 0.25));
        face.addColorStop(0.55, base);
        face.addColorStop(1, mix(base, deep, 0.35));
        ctx.fillStyle = face;
        ctx.fillRect(a, a, b - a, b - a);
        glyph(ctx, color, size / 2, size / 2, size * 0.25, fade(mix(light, "#ffffff", 0.4), 0.85));
        facet(fade("#ffffff", 0.16), [
          [a, a],
          [b - 8, a],
          [a, b - 8]
        ]);
      },
      0,
      CELL,
      CELL
    );
  }

  #drawPiece(ctx, ink, piece, spots, size, at, { alpha = 1, bad = false, halo = 0 } = {}) {
    const art = this.#block(ink, piece.color);
    const taken = new Set(spots.map(([x, y]) => keyOf(x + 2, y + 2)));
    ctx.save();
    ctx.globalAlpha *= alpha;
    if (halo) for (const [x, y] of spots) glow(ctx, ...at(x, y), size * 1.25, this.#tone(piece.color).color, halo);
    for (const [x, y] of spots) {
      const [cx, cy] = at(x, y);
      if (!bad) ctx.drawImage(art, cx - size / 2, cy - size / 2, size, size);
      else {
        ctx.fillStyle = fade(this.palette.danger, 0.3);
        ctx.fillRect(cx - size / 2, cy - size / 2, size, size);
      }
    }
    // contorno só por fora
    ctx.strokeStyle = bad
      ? this.palette.danger
      : ink.light
        ? mix(this.#tone(piece.color).color, "#000000", 0.55)
        : mix(this.#tone(piece.color).glow, "#ffffff", 0.2);
    ctx.lineWidth = size > 30 ? 2.4 : 1.6;
    ctx.lineCap = "round";
    ctx.beginPath();
    for (const [x, y] of spots) {
      const [cx, cy] = at(x, y);
      const h = size / 2;
      if (!taken.has(keyOf(x + 3, y + 2))) (ctx.moveTo(cx + h, cy - h), ctx.lineTo(cx + h, cy + h));
      if (!taken.has(keyOf(x + 1, y + 2))) (ctx.moveTo(cx - h, cy - h), ctx.lineTo(cx - h, cy + h));
      if (!taken.has(keyOf(x + 2, y + 3))) (ctx.moveTo(cx - h, cy + h), ctx.lineTo(cx + h, cy + h));
      if (!taken.has(keyOf(x + 2, y + 1))) (ctx.moveTo(cx - h, cy - h), ctx.lineTo(cx + h, cy - h));
    }
    ctx.stroke();
    ctx.restore();
  }

  draw(ctx) {
    const ink = inks(this);
    stamp(
      ctx,
      layer(this, "base", c => this.#paintBase(c))
    );
    gauge(ctx, this, GAUGE.x, GAUGE.y, GAUGE.w, GAUGE.h, this.shown, TICKS, this.flash * 0.6);
    this.#drawMarks(ctx, ink, false);
    for (const piece of this.pieces) {
      if (!piece.at) continue;
      const land = this.reducedMotion ? 1 : easeBack(piece.age * 5);
      const drop = (1 - land) * -16;
      this.#drawPiece(
        ctx,
        ink,
        piece,
        this.#spots(piece),
        CELL - 1.5,
        (x, y) => {
          const [cx, cy] = this.#center(x, y);
          return [cx, cy + drop];
        },
        { halo: Math.max(0, 0.7 - piece.age) }
      );
    }
    this.#drawLinks(ctx, ink);
    this.#drawMarks(ctx, ink, true);
    this.#drawGhost(ctx, ink);
    this.#drawTray(ctx, ink);
    this.#drawLifts(ctx, ink);
    if (this.board.filled === this.cells.length && this.closing <= 0)
      glow(ctx, BUTTONS[1].x, BUTTONS[1].y, 48, ink.gold, 0.55 + 0.25 * Math.sin(this.time * 5));
    this.pulses.draw(ctx);
  }

  #drawMarks(ctx, ink, over) {
    for (const mark of this.marks) {
      const done = this.marked(mark);
      const covered = this.board.owner.has(keyOf(mark.x, mark.y));
      if (over !== covered) continue;
      const [x, y] = this.#center(mark.x, mark.y);
      const tone = this.#tone(mark.color);
      if (done) {
        glow(ctx, x, y, 34, ink.gold, 0.8);
        ctx.strokeStyle = ink.light ? ink.goldHot : ink.gold;
        ctx.lineWidth = 2.6;
        polygon(ctx, x, y, CELL * 0.42, 4);
        ctx.stroke();
        continue;
      }
      const beat = 0.75 + 0.25 * Math.sin(this.time * 3 + mark.x);
      if (!covered) {
        glow(ctx, x, y, 36, tone.color, 0.5 * beat);
        glyph(ctx, mark.color, x, y, 13, ink.light ? mix(tone.color, "#000000", 0.25) : tone.color);
      }
      ctx.strokeStyle = covered ? this.palette.danger : ink.light ? mix(tone.color, "#000000", 0.25) : tone.color;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      roundRect(ctx, x - CELL / 2 + 4, y - CELL / 2 + 4, CELL - 8, CELL - 8, 5);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  #drawLinks(ctx, ink) {
    for (const { x, y, vertical, color } of this.board.edges) {
      const [cx, cy] = this.#center(x, y);
      const strong = color === this.core.element;
      glow(ctx, cx, cy, strong ? 27 : 21, ink.gold, 0.85);
      ctx.fillStyle = ink.light ? ink.goldHot : ink.gold;
      if (vertical) roundRect(ctx, cx - 4, cy - 11, 8, 22, 4);
      else roundRect(ctx, cx - 11, cy - 4, 22, 8, 4);
      ctx.fill();
      gem(ctx, cx, cy, strong ? 9 : 7, { color: ink.gold, glow: "#fffbe8" });
    }
  }

  #drawGhost(ctx, ink) {
    const { piece } = this;
    if (this.closing > 0) return;
    if (!piece || piece.at) {
      if (this.hover || this.selected >= 0 || !this.board.filled) return;
      const [x, y] = this.#center(this.cursor.x, this.cursor.y);
      ctx.strokeStyle = this.palette.bright;
      ctx.lineWidth = 3;
      roundRect(ctx, x - CELL / 2, y - CELL / 2, CELL, CELL, 5);
      ctx.stroke();
      return;
    }
    const spots = this.#cellsAt(piece, { rotation: piece.rotation, ...this.cursor });
    const free = this.fits(piece, this.cursor.x, this.cursor.y);
    if (this.hover && !this.#onBoard(this.hover)) {
      if (!this.drag?.moved) return;
      const shape = turn(TETROMINOES[piece.name], piece.rotation);
      const [w, h] = boxOf(shape);
      this.#drawPiece(
        ctx,
        ink,
        piece,
        shape,
        32,
        (x, y) => [this.hover.x + (x + 0.5 - w / 2) * 32, this.hover.y + (y + 0.5 - h / 2) * 32],
        { alpha: 0.9, halo: 0.3 }
      );
      return;
    }
    this.#drawPiece(ctx, ink, piece, spots, CELL - 1.5, (x, y) => this.#center(x, y), {
      alpha: free ? 0.55 + 0.12 * Math.sin(this.time * 6) : 0.9,
      bad: !free,
      halo: free ? 0.35 : 0
    });
  }

  #drawTray(ctx, ink) {
    this.pieces.forEach((piece, i) => {
      if (piece.at) return;
      const slot = this.#slot(i);
      const chosen = i === this.selected;
      if (chosen) {
        glow(ctx, slot.x, slot.y, 76, ink.gold, 0.35);
        roundRect(ctx, slot.x - slot.w / 2 + 5, slot.y - slot.h / 2 + 5, slot.w - 10, slot.h - 10, 8);
        ctx.strokeStyle = ink.light ? ink.goldHot : ink.gold;
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
      const shape = turn(TETROMINOES[piece.name], piece.rotation);
      const [w, h] = boxOf(shape);
      const size = chosen ? TRAY_CELL + 1 : TRAY_CELL;
      const fit = Math.min(size, (slot.h - 18) / h);
      this.#drawPiece(ctx, ink, piece, shape, fit, (x, y) => [slot.x + (x + 0.5 - w / 2) * fit, slot.y + (y + 0.5 - h / 2) * fit], {
        alpha: this.drag?.moved && chosen ? 0.3 : 1
      });
    });
  }

  #drawLifts(ctx, ink) {
    if (!Number.isFinite(this.freeLifts)) return;
    const count = this.freeLifts + this.paid;
    const [y, gap] = [382, Math.min(20, 240 / count)];
    for (let i = 0; i < count; i++) {
      const x = BOARD.x + (i - (count - 1) / 2) * gap;
      const spent = i >= this.lifts;
      if (i >= this.freeLifts) {
        ctx.strokeStyle = this.palette.danger;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(x - 5, y);
        ctx.lineTo(x + 5, y);
        ctx.stroke();
      } else gem(ctx, x, y, spent ? 6 : 8, spent ? { color: this.palette.empty, glow: this.palette.empty } : this.element, spent ? 0 : 0.9);
    }
  }
}
