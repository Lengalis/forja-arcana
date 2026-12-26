import { ELEMENTS, GRADES } from "../constants.js";
import { clamp, t } from "../util.js";
import { Minigame, STAGE } from "./base.js";
import {
  Pulses,
  approach,
  backdrop,
  caption,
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

const BASE_CELL = 45;
const BOARD = { x: 284, y: 204 };
const TRAY = { x: 482, y: 44, w: 238, h: 282, cols: 2 };
const TRAY_CELL = 21;
const BUTTONS = [
  { id: "rotate", x: 542, y: 364, r: 25 },
  { id: "finish", x: 660, y: 364, r: 25 }
];
const GAUGE = { x: 64, y: 68, w: 22, h: 284 };
const TICKS = Object.values(GRADES)
  .slice(1)
  .map(grade => grade.min / 100);
const POINTS = { fill: 38, links: 26, marks: 14, mode: 22, lift: 4 };
const CALM = { fill: 50, links: 35, marks: 15, mode: 0, lift: 3 };

// Cada partida sorteia regras extras conforme dificuldade e complexidade do encanto:
//   calm: sem relógio, cada retirada custa      hourglass: contra o tempo
//   beat: solte a peça quando o aro fechar      pulse: solte quando a agulha cruzar o centro dourado
//   fog: marcas e cores somem                   mercury: a peça na mão gira sozinha
//   surge: a peça troca se demorar na mão       seal: encaixe primeiro a peça marcada pelo selo dourado
const TIMING_MODES = ["beat", "pulse"];
const STYLE_MODES = ["fog", "mercury", "surge", "seal"];
const MAX_SIZE = [9, 7];
const NOTICE = 2.8;
const HOURGLASS = { brisk: 3.4, limit: [14.5, 12.5, 11.6, 10.8, 10.0, 9.2, 8.5, 7.9] };
const BEAT = { every: [1.75, 1.55, 1.45, 1.35, 1.25, 1.15, 1.06, 0.98], perfect: 0.08, good: 0.16 };
const BEAT_WORTH = { perfect: 1, good: 0.6, off: 0.1 };
const PULSE = { period: [1.65, 1.45, 1.36, 1.28, 1.2, 1.12, 1.04, 0.96], perfect: 0.16, good: 0.34 };
const FOG = [7.2, 6.0, 5.4, 4.8, 4.3, 3.8, 3.3, 2.9];
const MERCURY = [4.0, 3.4, 3.1, 2.8, 2.5, 2.2, 1.95, 1.75];
const SURGE = [6.8, 5.8, 5.3, 4.8, 4.3, 3.9, 3.5, 3.2];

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
// cores bem diferentes da do núcleo (4 parceiras = até 5 pares / 10 peças)
const PARTNERS = {
  physical: ["fire", "ice", "poison", "bolt"],
  air: ["fire", "dark", "light", "earth"],
  bolt: ["dark", "air", "fire", "ice"],
  dark: ["light", "air", "fire", "poison"],
  earth: ["ice", "poison", "dark", "bolt"],
  fire: ["ice", "poison", "light", "dark"],
  ice: ["fire", "light", "poison", "earth"],
  light: ["dark", "ice", "fire", "air"],
  poison: ["dark", "light", "fire", "ice"]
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
const OPTIONS = Object.entries(TETROMINOES).flatMap(([name, cells]) => {
  const seen = new Set();
  return [0, 1, 2, 3]
    .map(rotation => ({ name, rotation, cells: turn(cells, rotation) }))
    .filter(({ cells: list }) => {
      const id = JSON.stringify([...list].sort());
      return !seen.has(id) && seen.add(id);
    });
});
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
    const lvl = Math.min(this.level, HOURGLASS.limit.length - 1);
    const shape = SHAPES[element] ?? SHAPES.physical;
    const drawn = shape.flatMap((row, y) => [...row].flatMap((char, x) => (char === "X" ? [[x, y]] : [])));
    // complexidade do tabuleiro sobe com dificuldade + tier/híbrido do encanto (sempre par: 6, 8 ou 10 peças)
    const complexity = this.level + ((this.core?.tier ?? 1) >= 4 ? 1 : 0) + (this.core?.hybrid ? 1 : 0);
    this.count = this.accessible || this.level === 0 ? 6 : complexity <= 1 ? 6 : complexity <= 4 ? 8 : 10;
    this.modes = this.#drawModes(complexity);
    this.points = this.accessible ? CALM : POINTS;
    this.colors = [element, ...(PARTNERS[element] ?? PARTNERS.physical)];
    const unrest = instability * (1 - 0.28 * wlp);
    let built = false;
    for (let tries = 0; tries < 40 && !built; tries++) {
      this.#shapeBoard(this.#grow(drawn, this.count - drawn.length / 4));
      built = this.#makePuzzle(dex);
    }
    if (!built) {
      this.count = 6;
      this.#shapeBoard(drawn);
      while (!this.#makePuzzle(dex));
    }
    this.cellSize = Math.min(BASE_CELL, Math.floor(332 / this.size[0]), Math.floor(306 / this.size[1]));
    this.origin = { x: BOARD.x - (this.size[0] * this.cellSize) / 2, y: BOARD.y - (this.size[1] * this.cellSize) / 2 };
    this.marks = this.#makeMarks(this.accessible ? 6 : Math.max(2, 3 + ins + Math.floor(this.level / 3) - Math.round(unrest * 3)));
    // VIG: retiradas livres escalam forte com o atributo
    this.lifts = this.accessible ? Infinity : Math.max(1, 3 + Math.ceil(mig * 1.5) - Math.round(unrest * 4) - Math.floor(this.level / 2));
    this.freeLifts = this.lifts;
    this.paid = 0;
    this.taken = 0;
    this.clock = 0;
    this.limit = this.count * HOURGLASS.limit[lvl] + ins * 5.5;
    this.brisk = this.count * HOURGLASS.brisk + ins * 2.5;
    this.timingWide = 1 + dex * 0.14;
    this.fogDelay = FOG[lvl] + ins * 0.6;
    this.beats = [];
    this.pulseScores = [];
    this.every = BEAT.every[lvl] + 0.09 * wlp;
    this.pulsePeriod = PULSE.period[lvl] + 0.1 * wlp;
    this.mercuryEvery = MERCURY[lvl] + 0.35 * wlp;
    this.spinIn = this.mercuryEvery;
    this.surgeEvery = SURGE[lvl] + 0.55 * wlp;
    this.surgeIn = this.surgeEvery;
    this.surgesHit = 0;
    this.sealsHit = 0;
    this.sealsMissed = 0;
    this.sealedIdx = this.modes.includes("seal") ? Math.floor(this.random() * this.pieces.length) : -1;
    this.par = this.links(this.pieces.map(piece => this.#cellsAt(piece, piece.home))).value;
    this.selected = this.sealedIdx >= 0 ? this.sealedIdx : 0;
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

  #drawModes(complexity) {
    if (this.accessible) return ["calm"];
    const pick = list => list[Math.floor(this.random() * list.length)];
    if (this.level === 0) return [pick(["calm", "hourglass", "seal"])];
    if (this.level === 1) return [pick(["calm", "hourglass", "beat", "pulse", "seal"])];
    if (this.level === 2) return [pick(["hourglass", "beat", "pulse", "fog", "seal", "surge"])];
    if (this.level === 3) {
      const primary = pick([...TIMING_MODES, ...STYLE_MODES]);
      return complexity >= 4 && this.random() < 0.5 ? [primary, "hourglass"] : [primary];
    }
    if (this.level === 4) {
      const primary = this.random() < 0.55 ? pick(TIMING_MODES) : pick(STYLE_MODES);
      return [primary, "hourglass"];
    }
    if (this.level === 5) {
      const timing = pick(TIMING_MODES);
      const style = pick(STYLE_MODES);
      return this.random() < 0.55 ? [timing, "hourglass"] : [timing, style];
    }
    if (this.level === 6) {
      const timing = pick(TIMING_MODES);
      const style = pick(STYLE_MODES);
      return this.random() < 0.68 ? [timing, style, "hourglass"] : [style, "hourglass"];
    }
    // Apoteose (nível 7): sempre 3 regras (timing + estilo + ampulheta)
    return [pick(TIMING_MODES), pick(STYLE_MODES), "hourglass"];
  }

  // gruda mais peças na forma do elemento, sempre onde encosta em mais lados
  #grow(cells, extra) {
    let out = cells;
    for (let i = 0; i < extra; i++) {
      const taken = new Set(out.map(([x, y]) => keyOf(x + 4, y + 4)));
      const spots = [];
      const fallback = [];
      for (const { cells: piece } of OPTIONS)
        for (let y = -3; y <= MAX_SIZE[1]; y++)
          for (let x = -3; x <= MAX_SIZE[0]; x++) {
            const at = piece.map(([px, py]) => [px + x, py + y]);
            if (at.some(([px, py]) => taken.has(keyOf(px + 4, py + 4)))) continue;
            const all = [...out, ...at];
            const span = [0, 1].map(axis => Math.max(...all.map(cell => cell[axis])) - Math.min(...all.map(cell => cell[axis])) + 1);
            if (span[0] > MAX_SIZE[0] || span[1] > MAX_SIZE[1]) continue;
            const touch = at.reduce(
              (sum, [px, py]) => sum + SIDES.filter(([dx, dy]) => taken.has(keyOf(px + dx + 4, py + dy + 4))).length,
              0
            );
            if (touch >= 3) spots.push({ at, worth: touch + this.random() * 2.5 });
            else if (touch >= 2) fallback.push({ at, worth: touch + this.random() * 2.5 });
          }
      const list = spots.length ? spots : fallback;
      if (!list.length) break;
      out = [...out, ...list.reduce((best, spot) => (spot.worth > best.worth ? spot : best)).at];
    }
    return out;
  }

  #shapeBoard(cells) {
    const [left, top] = [0, 1].map(axis => Math.min(...cells.map(cell => cell[axis])));
    this.cells = cells.map(([x, y]) => [x - left, y - top]).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    this.inside = new Set(this.cells.map(([x, y]) => keyOf(x, y)));
    this.size = boxOf(this.cells);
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
    let steps = 0;
    const solve = () => {
      if (++steps > 4500) return false;
      const open = this.cells.find(([x, y]) => !used.has(keyOf(x, y)));
      if (!open) return true;
      for (const option of this.#shuffle(OPTIONS)) {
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
    if (!solve()) return false;
    const colors = this.#pairUp(placed);
    this.pieces = this.#shuffle(
      placed.map(({ name, rotation, at }, i) => ({ name, color: colors[i], home: { rotation, ...at }, rotation: 0, at: null, age: 9 }))
    );
    // DES: bem mais peças já vêm na rotação certa
    this.pieces.forEach((piece, i) => (piece.rotation = i < 3 * dex ? piece.home.rotation : Math.floor(this.random() * 4)));
    this.pieces = this.#shuffle(this.pieces);
    return true;
  }

  // separa em pares de cor com o máximo de contato
  #pairUp(placed) {
    const n = placed.length;
    const spots = placed.map(piece => this.#cellsAt(piece, { rotation: piece.rotation, ...piece.at }));
    const adj = Array.from({ length: n }, () => new Array(n).fill(0));
    for (let a = 0; a < n; a++) {
      for (let b = a + 1; b < n; b++) {
        const tCount = spots[a].reduce(
          (sum, [x, y]) => sum + SIDES.filter(([dx, dy]) => spots[b].some(cell => cell[0] === x + dx && cell[1] === y + dy)).length,
          0
        );
        adj[a][b] = adj[b][a] = tCount;
      }
    }
    let best = { worth: -1, pairs: [] };
    const pair = (left, pairs, sum, allPos) => {
      if (!left.length) {
        const worth = sum + (allPos ? 10 : 0);
        if (worth > best.worth) best = { worth, pairs };
        return;
      }
      const [first, ...rest] = left;
      for (const other of rest) {
        const w = adj[first][other];
        pair(
          rest.filter(i => i !== other),
          [...pairs, [first, other]],
          sum + w,
          allPos && w > 0
        );
      }
    };
    pair(
      placed.map((_, i) => i),
      [],
      0,
      true
    );
    const colors = [];
    best.pairs.forEach(([a, b], i) => (colors[a] = colors[b] = this.colors[i % this.colors.length]));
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
    const { points } = this;
    const mode = this.modes.reduce((sum, id) => sum + this.#worth(id), 0) / this.modes.length;
    return Math.max(0, points.fill * fill + points.links * links + points.marks * marks + points.mode * mode * fill - this.paid * points.lift);
  }

  // quanto a pessoa foi bem no jeito sorteado, de 0 a 1
  #worth(id) {
    if (id === "hourglass") return clamp((this.limit - this.clock) / Math.max(1, this.limit - this.brisk), 0, 1);
    if (id === "beat") return this.beats.reduce((sum, value) => sum + value, 0) / Math.max(1, this.beats.length);
    if (id === "pulse") return this.pulseScores.reduce((sum, value) => sum + value, 0) / Math.max(1, this.pulseScores.length);
    if (id === "seal") return this.sealsHit / Math.max(1, this.sealsHit + this.sealsMissed);
    if (id === "surge") return clamp(1 - this.surgesHit * 0.25, 0, 1);
    return clamp(1 - this.taken / (this.freeLifts + 1), 0, 1);
  }

  get piece() {
    return this.pieces[this.selected] ?? null;
  }

  // posição da agulha no modo Pulso (-1 a +1, 0 = ponto dourado)
  get pulseNeedle() {
    return Math.sin((this.clock / this.pulsePeriod) * Math.PI * 2);
  }

  update(dt) {
    this.shown = approach(this.shown, this.score() / 100, 7, dt);
    this.flash = approach(this.flash, 0, 5, dt);
    for (const piece of this.pieces) piece.age += dt;
    if (this.closing <= 0) this.#runModes(dt);
    if (this.closing > 0) {
      this.closing -= dt;
      if (this.closing <= 0) this.finish(this.score());
    }
  }

  #runModes(dt) {
    const lvl = Math.min(this.level, MERCURY.length - 1);
    const before = this.clock;
    this.clock += dt;
    if (this.modes.includes("hourglass")) {
      const left = this.limit - this.clock;
      if (left <= 8 && this.limit - before > 8) this.sound?.play("warn");
      if (left <= 0) return this.close();
    }
    if (this.modes.includes("beat") && Math.floor(this.clock / this.every) > Math.floor(before / this.every)) this.sound?.play("tap");
    if (this.modes.includes("mercury") && (this.spinIn -= dt) <= 0) {
      this.spinIn = this.mercuryEvery;
      this.rotate();
    }
    if (this.modes.includes("surge") && this.piece && !this.piece.at && (this.surgeIn -= dt) <= 0) {
      this.surgeIn = this.surgeEvery;
      this.surgesHit++;
      const others = [...this.pieces.keys()].filter(i => i !== this.selected && !this.pieces[i].at);
      if (others.length) {
        this.selected = others[Math.floor(this.random() * others.length)];
        this.#settleCursor();
      } else this.rotate();
      this.sound?.play("warn");
      this.hit({ freeze: 0, shake: 3 });
    }
  }

  // distância até a batida mais perto, em segundos
  get offBeat() {
    const at = this.clock % this.every;
    return Math.min(at, this.every - at);
  }

  #markBeat() {
    const kind = ["perfect", "good"].find(key => this.offBeat <= BEAT[key] * this.timingWide) ?? "off";
    const { x, y } = this.piece.at;
    this.beats.push(BEAT_WORTH[kind]);
    this.pulses.add("ring", ...this.#center(x + 0.5, y + 0.5), {
      r: kind === "perfect" ? 90 : 60,
      color: kind === "off" ? this.palette.danger : inks(this).gold,
      width: kind === "perfect" ? 7 : 4
    });
  }

  #markPulse() {
    const off = Math.abs(this.pulseNeedle);
    const kind = off <= PULSE.perfect * this.timingWide ? "perfect" : off <= PULSE.good * this.timingWide ? "good" : "off";
    const { x, y } = this.piece.at;
    this.pulseScores.push(BEAT_WORTH[kind]);
    this.pulses.add("ring", ...this.#center(x + 0.5, y + 0.5), {
      r: kind === "perfect" ? 94 : 62,
      color: kind === "off" ? this.palette.danger : inks(this).gold,
      width: kind === "perfect" ? 7 : 4
    });
  }

  #nextSeal() {
    const open = [...this.pieces.keys()].filter(i => !this.pieces[i].at);
    this.sealedIdx = open.length ? open[Math.floor(this.random() * open.length)] : -1;
  }

  get #hidden() {
    return this.modes.includes("fog") && this.clock > this.fogDelay && this.closing <= 0 && this.phase !== "done";
  }

  place(x, y) {
    const { piece } = this;
    if (!piece || piece.at || this.closing > 0) return false;
    if (!this.fits(piece, x, y)) {
      this.sound?.play("miss");
      this.hit({ freeze: 0, shake: 2 });
      return false;
    }
    const lvl = Math.min(this.level, MERCURY.length - 1);
    const placedIdx = this.selected;
    const before = this.board.value;
    const ink = inks(this);
    piece.at = { x, y };
    piece.age = 0;
    if (this.modes.includes("beat")) this.#markBeat();
    if (this.modes.includes("pulse")) this.#markPulse();
    if (this.modes.includes("seal")) {
      if (placedIdx === this.sealedIdx) {
        this.sealsHit++;
        this.pulses.add("flare", ...this.#center(x + 0.5, y + 0.5), { r: 64, color: ink.gold, life: 0.4 });
      } else {
        this.sealsMissed++;
        this.sound?.play("warn");
        this.pulses.add("ring", ...this.#center(x + 0.5, y + 0.5), { r: 72, color: this.palette.danger, width: 5 });
      }
      this.#nextSeal();
    }
    this.spinIn = this.mercuryEvery;
    this.surgeIn = this.surgeEvery;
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
    this.selected = this.sealedIdx >= 0 && !this.pieces[this.sealedIdx]?.at ? this.sealedIdx : this.pieces.findIndex(other => !other.at);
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
    this.taken++;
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
    return [this.origin.x + (x + 0.5) * this.cellSize, this.origin.y + (y + 0.5) * this.cellSize];
  }

  #onBoard({ x, y }) {
    const s = this.cellSize;
    return x > this.origin.x - s && y > this.origin.y - s && x < this.origin.x + (this.size[0] + 1) * s && y < this.origin.y + (this.size[1] + 1) * s;
  }

  #aim(point) {
    this.hover = point;
    const { piece } = this;
    if (!piece || piece.at || !this.#onBoard(point)) return;
    const [w, h] = boxOf(turn(TETROMINOES[piece.name], piece.rotation));
    const [fx, fy] = [(point.x - this.origin.x) / this.cellSize - w / 2, (point.y - this.origin.y) / this.cellSize - h / 2];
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
    const [w, h] = [TRAY.w / TRAY.cols, TRAY.h / Math.ceil(this.count / TRAY.cols)];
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
    const [cx, cy] = [Math.floor((point.x - this.origin.x) / this.cellSize), Math.floor((point.y - this.origin.y) / this.cellSize)];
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
    const names = this.modes.map(id => t(`FUF.Game.matrix.mode.${id}.name`)).join(" + ");
    const label = Number.isFinite(this.lifts)
      ? `${names} · ${t("FUF.Game.matrix.lifts", { count: this.lifts })}`
      : t("FUF.Game.matrix.left", { count: this.pieces.filter(piece => !piece.at).length });
    return {
      progress: this.board.filled / this.cells.length,
      ...(this.modes.includes("fog") ? {} : { score: this.score() }),
      label,
      ...(this.modes.includes("hourglass") ? { timeLeft: Math.max(0, this.limit - this.clock) } : {})
    };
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
    for (let i = 0; i < this.count; i++) {
      const { x, y, w, h } = this.#slot(i);
      roundRect(ctx, x - w / 2 + 5, y - h / 2 + 5, w - 10, h - 10, 8);
      ctx.fillStyle = mix(ink.well, palette.panel, 0.45);
      ctx.fill();
      ctx.stroke();
    }

    const s = this.cellSize;
    for (const [grow, style] of [
      [9, metal(ctx, this.origin.x, this.origin.y, this.origin.x + 260, this.origin.y + 280, ink)],
      [4, ink.metalDark],
      [2.5, ink.well]
    ]) {
      ctx.fillStyle = style;
      for (const [x, y] of this.cells) {
        const [cx, cy] = this.#center(x, y);
        ctx.fillRect(cx - s / 2 - grow, cy - s / 2 - grow, s + grow * 2, s + grow * 2);
      }
    }
    for (const [x, y] of this.cells) {
      const [cx, cy] = this.#center(x, y);
      const half = s / 2 - 2;
      const stone = ctx.createLinearGradient(cx, cy - half, cx, cy + half);
      stone.addColorStop(0, mix(ink.well, ink.shade, ink.light ? 0.16 : 0.35));
      stone.addColorStop(1, mix(ink.well, palette.panel, 0.6));
      ctx.fillStyle = stone;
      roundRect(ctx, cx - half, cy - half, half * 2, half * 2, 5);
      ctx.fill();
      ctx.strokeStyle = fade(ink.metal, 0.3);
      ctx.stroke();
      polygon(ctx, cx, cy, 4.5, 4);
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
    const s = this.cellSize;
    return layer(
      this,
      `block-${color}`,
      ctx => {
        const [size, bevelSize] = [s, Math.max(4, Math.round(s * 0.13))];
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
      s,
      s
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
    gauge(ctx, this, GAUGE.x, GAUGE.y, GAUGE.w, GAUGE.h, this.#hidden ? 0 : this.shown, TICKS, this.flash * 0.6);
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
        this.cellSize - 1.5,
        (x, y) => {
          const [cx, cy] = this.#center(x, y);
          return [cx, cy + drop];
        },
        { halo: Math.max(0, 0.7 - piece.age) }
      );
      if (this.#hidden) this.#drawFog(ctx, ink, piece);
    }
    if (!this.#hidden) this.#drawLinks(ctx, ink);
    this.#drawMarks(ctx, ink, true);
    this.#drawGhost(ctx, ink);
    this.#drawTray(ctx, ink);
    this.#drawLifts(ctx, ink);
    if (this.board.filled === this.cells.length && this.closing <= 0)
      glow(ctx, BUTTONS[1].x, BUTTONS[1].y, 48, ink.gold, 0.55 + 0.25 * Math.sin(this.time * 5));
    if (this.modes.includes("beat") && this.closing <= 0) this.#drawBeat(ctx, ink);
    if (this.modes.includes("pulse") && this.closing <= 0) this.#drawPulseMeter(ctx, ink);
    if (this.modes.includes("surge") && this.closing <= 0) this.#drawSurgeBar(ctx, ink);
    this.pulses.draw(ctx);
    this.#drawNotice(ctx);
  }

  // a cor da peça some um segundo depois de colocada
  #drawFog(ctx, ink, piece) {
    const s = this.cellSize;
    ctx.save();
    ctx.globalAlpha = clamp((piece.age - 0.9) * 2.5, 0, 1);
    for (const [x, y] of this.#spots(piece)) {
      const [cx, cy] = this.#center(x, y);
      ctx.fillStyle = mix(ink.metal, ink.well, 0.45);
      ctx.fillRect(cx - s / 2 - 1, cy - s / 2 - 1, s + 2, s + 2);
      ctx.strokeStyle = fade(ink.metalDark, 0.7);
      ctx.lineWidth = 1;
      ctx.strokeRect(cx - s / 2 + 5, cy - s / 2 + 5, s - 10, s - 10);
    }
    ctx.restore();
  }

  // arco com agulha oscilante do modo Pulso
  #drawPulseMeter(ctx, ink) {
    const { piece } = this;
    if (!piece || piece.at) return;
    const off = this.hover && !this.#onBoard(this.hover);
    const [w, h] = boxOf(turn(TETROMINOES[piece.name], piece.rotation));
    const [x, y] = off ? [this.hover.x, this.hover.y - 44] : this.#center(this.cursor.x + (w - 1) / 2, this.cursor.y + (h - 1) / 2);
    const py = off ? y : Math.max(46, y - (h * this.cellSize) / 2 - 22);
    const barW = 92;
    const needle = this.pulseNeedle;
    const hit = Math.abs(needle) <= PULSE.perfect * this.timingWide;
    const good = Math.abs(needle) <= PULSE.good * this.timingWide;
    ctx.save();
    roundRect(ctx, x - barW / 2, py - 6, barW, 12, 6);
    ctx.fillStyle = fade(ink.well, 0.92);
    ctx.fill();
    ctx.strokeStyle = ink.metal;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // faixa boa e centro dourado
    const goodW = Math.min(barW - 6, barW * PULSE.good * this.timingWide);
    const perfW = Math.min(goodW, barW * PULSE.perfect * this.timingWide);
    ctx.fillStyle = fade(ink.gold, 0.35);
    ctx.fillRect(x - goodW / 2, py - 4.5, goodW, 9);
    ctx.fillStyle = ink.light ? ink.goldHot : ink.gold;
    ctx.fillRect(x - perfW / 2, py - 4.5, perfW, 9);
    // agulha móvel
    const nx = x + (needle * (barW - 10)) / 2;
    ctx.strokeStyle = hit ? "#ffffff" : good ? ink.gold : this.palette.danger;
    ctx.lineWidth = hit ? 4.5 : 3;
    ctx.beginPath();
    ctx.moveTo(nx, py - 10);
    ctx.lineTo(nx, py + 10);
    ctx.stroke();
    ctx.restore();
  }

  // barra de sobrecarga sob a placa do tabuleiro
  #drawSurgeBar(ctx, ink) {
    const { piece } = this;
    if (!piece || piece.at) return;
    const ratio = clamp(this.surgeIn / this.surgeEvery, 0, 1);
    const bw = 180;
    const bx = BOARD.x - bw / 2;
    const by = 396;
    ctx.save();
    roundRect(ctx, bx, by, bw, 7, 3.5);
    ctx.fillStyle = fade(ink.well, 0.9);
    ctx.fill();
    ctx.fillStyle = ratio < 0.28 ? this.palette.danger : ink.gold;
    roundRect(ctx, bx, by, bw * ratio, 7, 3.5);
    ctx.fill();
    ctx.restore();
  }

  // o aro fecha em volta da peça na mão, ou da forja se ela ainda está no estojo
  #drawBeat(ctx, ink) {
    const { piece } = this;
    if (!piece || piece.at) return;
    const off = this.hover && !this.#onBoard(this.hover);
    const [w, h] = boxOf(turn(TETROMINOES[piece.name], piece.rotation));
    const [x, y] = off ? [this.hover.x, this.hover.y] : this.#center(this.cursor.x + (w - 1) / 2, this.cursor.y + (h - 1) / 2);
    const phase = (this.clock % this.every) / this.every;
    const near = this.offBeat <= BEAT.good;
    ctx.save();
    ctx.lineWidth = near ? 5 : 2.5;
    ctx.strokeStyle = near ? ink.gold : fade(this.palette.text, 0.7);
    ctx.beginPath();
    ctx.arc(x, y, 46, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = fade(ink.gold, 0.35 + 0.65 * phase);
    ctx.beginPath();
    ctx.arc(x, y, 46 + 62 * (1 - phase), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // diz qual foi o jeito sorteado
  #drawNotice(ctx) {
    if (this.accessible) return;
    const mode = this.modes[Math.floor(this.clock / NOTICE)];
    if (!mode) return;
    const at = this.clock % NOTICE;
    ctx.save();
    ctx.globalAlpha = clamp(Math.min(at * 4, (NOTICE - at) * 3), 0, 1);
    const key = `FUF.Game.matrix.mode.${mode}`;
    caption(ctx, this, `${t(`${key}.name`)}: ${t(`${key}.text`)}`, STAGE.w / 2, 24, 17, this.palette.bright);
    ctx.restore();
  }

  #drawMarks(ctx, ink, over) {
    if (this.#hidden) return;
    const s = this.cellSize;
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
        polygon(ctx, x, y, s * 0.42, 4);
        ctx.stroke();
        continue;
      }
      const beat = 0.75 + 0.25 * Math.sin(this.time * 3 + mark.x);
      if (!covered) {
        glow(ctx, x, y, 36, tone.color, 0.5 * beat);
        glyph(ctx, mark.color, x, y, Math.max(10, s * 0.29), ink.light ? mix(tone.color, "#000000", 0.25) : tone.color);
      }
      ctx.strokeStyle = covered ? this.palette.danger : ink.light ? mix(tone.color, "#000000", 0.25) : tone.color;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      roundRect(ctx, x - s / 2 + 4, y - s / 2 + 4, s - 8, s - 8, 5);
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
    const s = this.cellSize;
    if (this.closing > 0) return;
    if (!piece || piece.at) {
      if (this.hover || this.selected >= 0 || !this.board.filled) return;
      const [x, y] = this.#center(this.cursor.x, this.cursor.y);
      ctx.strokeStyle = this.palette.bright;
      ctx.lineWidth = 3;
      roundRect(ctx, x - s / 2, y - s / 2, s, s, 5);
      ctx.stroke();
      return;
    }
    const spots = this.#cellsAt(piece, { rotation: piece.rotation, ...this.cursor });
    const free = this.fits(piece, this.cursor.x, this.cursor.y);
    if (this.hover && !this.#onBoard(this.hover)) {
      if (!this.drag?.moved) return;
      const shape = turn(TETROMINOES[piece.name], piece.rotation);
      const [w, h] = boxOf(shape);
      const dragSize = Math.min(32, s);
      this.#drawPiece(
        ctx,
        ink,
        piece,
        shape,
        dragSize,
        (x, y) => [this.hover.x + (x + 0.5 - w / 2) * dragSize, this.hover.y + (y + 0.5 - h / 2) * dragSize],
        { alpha: 0.9, halo: 0.3 }
      );
      return;
    }
    this.#drawPiece(ctx, ink, piece, spots, s - 1.5, (x, y) => this.#center(x, y), {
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
      const sealed = this.modes.includes("seal") && i === this.sealedIdx;
      if (sealed) {
        glow(ctx, slot.x, slot.y, 70, ink.gold, 0.42 + 0.15 * Math.sin(this.time * 6));
        roundRect(ctx, slot.x - slot.w / 2 + 4, slot.y - slot.h / 2 + 4, slot.w - 8, slot.h - 8, 8);
        ctx.strokeStyle = ink.light ? ink.goldHot : ink.gold;
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
        // emblema do selo dourado no canto superior direito do compartimento
        const bx = slot.x + slot.w / 2 - 14;
        const by = slot.y - slot.h / 2 + 14;
        gem(ctx, bx, by, 7, { color: ink.gold, glow: "#fffbe8" }, 1);
      } else if (chosen) {
        glow(ctx, slot.x, slot.y, 76, ink.gold, 0.35);
        roundRect(ctx, slot.x - slot.w / 2 + 5, slot.y - slot.h / 2 + 5, slot.w - 10, slot.h - 10, 8);
        ctx.strokeStyle = ink.light ? ink.goldHot : ink.gold;
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
      const shape = turn(TETROMINOES[piece.name], piece.rotation);
      const [w, h] = boxOf(shape);
      const size = chosen ? TRAY_CELL + 1 : TRAY_CELL;
      const fit = Math.min(size, (slot.h - 14) / h, (slot.w - 18) / w);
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
