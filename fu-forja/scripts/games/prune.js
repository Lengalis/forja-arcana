// Lapidação de Impurezas
import { clamp, seeded, t } from "../util.js";
import { Minigame } from "./base.js";
import { backdrop, easeBack, easeOut, fade, gem, inks, layer, mix, stamp } from "./kit.js";
import { TAU, crosses, disc, distance, hint, jag, point, shine, sprite, toSegment, trace } from "./kit-b.js";

// light: 0 a 1
const FACES = [
  {
    at: [
      [214, 208],
      [252, 172],
      [282, 214],
      [282, 396],
      [206, 396],
      [190, 330]
    ],
    light: 0.2
  },
  {
    at: [
      [252, 172],
      [282, 214],
      [262, 230],
      [226, 224],
      [214, 208]
    ],
    light: 0.55
  },
  {
    at: [
      [528, 150],
      [566, 196],
      [580, 330],
      [560, 396],
      [478, 396],
      [478, 196]
    ],
    light: 0.3
  },
  {
    at: [
      [528, 150],
      [566, 196],
      [534, 212],
      [478, 196]
    ],
    light: 0.8
  },
  {
    at: [
      [534, 212],
      [566, 196],
      [580, 330],
      [560, 396],
      [540, 396]
    ],
    light: 0.62
  },
  {
    at: [
      [164, 292],
      [192, 262],
      [222, 298],
      [230, 396],
      [152, 396]
    ],
    light: 0.34
  },
  {
    at: [
      [192, 262],
      [222, 298],
      [200, 312],
      [164, 292]
    ],
    light: 0.7
  },
  {
    at: [
      [594, 268],
      [626, 306],
      [634, 396],
      [556, 396],
      [562, 300]
    ],
    light: 0.4
  },
  {
    at: [
      [594, 268],
      [626, 306],
      [596, 318],
      [562, 300]
    ],
    light: 0.85
  },
  {
    at: [
      [374, 22],
      [282, 122],
      [346, 152]
    ],
    light: 0.5
  },
  {
    at: [
      [374, 22],
      [346, 152],
      [434, 142]
    ],
    light: 0.88
  },
  {
    at: [
      [374, 22],
      [434, 142],
      [474, 106]
    ],
    light: 0.68
  },
  {
    at: [
      [282, 122],
      [346, 152],
      [338, 396],
      [276, 396],
      [260, 330]
    ],
    light: 0.24
  },
  {
    at: [
      [346, 152],
      [434, 142],
      [440, 396],
      [338, 396]
    ],
    light: 0.6
  },
  {
    at: [
      [434, 142],
      [474, 106],
      [496, 328],
      [480, 396],
      [440, 396]
    ],
    light: 0.4
  }
].map(face => ({ ...face, at: face.at.map(([x, y]) => point(x, y)) }));

const GLINTS = [
  [
    [282, 122],
    [300, 258],
    [260, 330]
  ],
  [
    [300, 258],
    [338, 396]
  ],
  [
    [346, 152],
    [392, 262],
    [440, 396]
  ],
  [
    [434, 142],
    [392, 262]
  ],
  [
    [392, 262],
    [338, 396]
  ],
  [
    [474, 106],
    [462, 250],
    [496, 328]
  ],
  [
    [462, 250],
    [440, 396]
  ],
  [
    [528, 150],
    [508, 260],
    [540, 396]
  ],
  [
    [252, 172],
    [238, 300],
    [206, 396]
  ]
];
// tone negativo escurece
const REFRACTIONS = [
  {
    at: [
      [346, 152],
      [392, 262],
      [434, 142]
    ],
    tone: 0.26
  },
  {
    at: [
      [392, 262],
      [338, 396],
      [440, 396]
    ],
    tone: -0.3
  },
  {
    at: [
      [346, 152],
      [392, 262],
      [338, 396]
    ],
    tone: -0.12
  },
  {
    at: [
      [282, 122],
      [300, 258],
      [346, 152]
    ],
    tone: 0.2
  },
  {
    at: [
      [300, 258],
      [260, 330],
      [276, 396],
      [338, 396]
    ],
    tone: -0.28
  },
  {
    at: [
      [474, 106],
      [462, 250],
      [434, 142]
    ],
    tone: 0.24
  },
  {
    at: [
      [462, 250],
      [496, 328],
      [480, 396],
      [440, 396]
    ],
    tone: -0.26
  },
  {
    at: [
      [374, 22],
      [360, 104],
      [346, 152]
    ],
    tone: -0.2
  },
  {
    at: [
      [374, 22],
      [412, 96],
      [434, 142]
    ],
    tone: 0.3
  },
  {
    at: [
      [528, 150],
      [508, 260],
      [478, 196]
    ],
    tone: 0.2
  },
  {
    at: [
      [508, 260],
      [540, 396],
      [478, 396]
    ],
    tone: -0.25
  },
  {
    at: [
      [252, 172],
      [238, 300],
      [214, 208]
    ],
    tone: 0.16
  },
  {
    at: [
      [238, 300],
      [206, 396],
      [282, 396]
    ],
    tone: -0.25
  }
].map(facet => ({ ...facet, at: facet.at.map(([x, y]) => point(x, y)) }));
const inside = (p, polygon) => {
  let hit = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [a, b] = [polygon[i], polygon[j]];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) hit = !hit;
  }
  return hit;
};
const onCrystal = p => FACES.some(face => inside(p, face.at));

// de baixo pra cima
const VEINS = [
  [
    [322, 392],
    [318, 330],
    [302, 268],
    [322, 206],
    [350, 150]
  ],
  [
    [452, 392],
    [446, 328],
    [428, 262],
    [446, 202],
    [428, 128]
  ],
  [
    [522, 392],
    [530, 330],
    [514, 272],
    [528, 214]
  ],
  [
    [228, 392],
    [238, 338],
    [224, 286],
    [244, 236]
  ]
];

const TRAITS = {
  physical: {},
  air: { drift: 15 },
  bolt: { grow: 0.8, stagger: 0.34 },
  dark: { veiled: true },
  earth: { grow: 1.7, crust: true },
  fire: { curve: 1.5 },
  ice: { grow: 1.12, brittle: 1.7 },
  light: { veins: 4 },
  poison: { spread: true }
};
const CALM = [2, 3, 3, 4, 4];
const WAVES = [
  [3, 4, 4, 5, 5],
  [4, 5, 6, 6, 7, 7],
  [5, 6, 6, 7, 7, 8],
  [5, 6, 7, 7, 8, 9],
  [6, 7, 8, 8, 9, 9],
  [6, 7, 8, 9, 9, 10, 8],
  [7, 8, 9, 9, 10, 10, 9],
  [8, 9, 10, 10, 11, 11, 10]
];
// cristais puros que brotam no meio das bolhas: cortar um deles trinca a pedra
const PURE = [2, 3, 4, 5, 6, 7, 9, 11];
const RIPE = 0.55;
const BURST_AT = 1;
const TAP_LENGTH = 14;

export class Prune extends Minigame {
  static id = "prune";
  static attribute = "mig";
  static icon = "fa-solid fa-gem";

  setup() {
    const { step, core, accessible } = this;
    this.trait = TRAITS[core.element] ?? TRAITS.physical;
    this.clock = 0;
    this.integrity = 1;
    this.growTime =
      (accessible ? 3.5 : Math.max(0.94, 1.48 - this.level * 0.068) + step.wlp * 0.1 + step.mig * 0.06) * (this.trait.grow ?? 1);
    this.ripeEnd = (accessible ? 0.83 : Math.max(0.67, 0.73 - this.level * 0.008)) + step.ins * 0.028;
    this.blade = (accessible ? 14 : 1.8) + step.dex * 3.2;
    this.chainTime = (accessible ? 1.8 : 0.44) + step.dex * 0.08;
    this.wobble = clamp(core.instability * (1 - step.wlp * 0.28), 0, 0.45);
    this.buds = [];
    this.cuts = [];
    this.halves = [];
    this.cracks = [];
    this.trail = [];
    this.stroke = null;
    this.selected = null;
    this.chain = 0;
    this.lastCut = -9;
    this.purity = 0;
    this.shown = 0;
    this.veins = this.#carveVeins();
    this.waves = this.#planWaves();
    this.total = this.waves.flat().filter(bud => !bud.pure).length;
  }

  #carveVeins() {
    return VEINS.slice(0, this.trait.veins ?? 3).map(rail => {
      const knots = rail.map(([x, y], i) => point(x + (i ? (this.random() - 0.5) * 18 : 0), y));
      return { points: this.#bend(knots), hurt: 0, safeAt: 0 };
    });
  }

  // catmull-rom, a colisão usa os mesmos pontos
  #bend(knots) {
    const out = [knots[0]];
    for (let i = 1; i < knots.length; i++) {
      const [a, b, c, d] = [knots[i - 2] ?? knots[i - 1], knots[i - 1], knots[i], knots[i + 1] ?? knots[i]];
      for (const k of [0.25, 0.5, 0.75, 1]) {
        const blend = axis =>
          0.5 *
          (2 * b[axis] +
            (c[axis] - a[axis]) * k +
            (2 * a[axis] - 5 * b[axis] + 4 * c[axis] - d[axis]) * k ** 2 +
            (3 * b[axis] - a[axis] - 3 * c[axis] + d[axis]) * k ** 3);
        out.push(point(blend("x"), blend("y")));
      }
    }
    return out;
  }

  // longe das veias e das outras bolhas
  #site(taken) {
    let best = null;
    for (let i = 0; i < 90; i++) {
      const p = point(180 + this.random() * 420, 92 + this.random() * 262);
      const edge = [
        [-20, 0],
        [20, 0],
        [0, -20],
        [0, 20]
      ].every(([x, y]) => onCrystal(point(p.x + x, p.y + y)));
      if (!edge) continue;
      const vein = Math.min(...this.veins.flatMap(v => v.points.slice(1).map((b, k) => toSegment(p, v.points[k], b).d)));
      const near = Math.min(400, ...taken.map(q => distance(p, q)));
      const room = Math.min(vein / 34, near / 54);
      if (room >= 1) return p;
      if (!best || room > best.room) best = { ...p, room };
    }
    return point(best.x, best.y);
  }

  #planWaves() {
    const waves = [];
    const counts = this.accessible ? CALM : WAVES[Math.min(this.level, WAVES.length - 1)];
    const gap = this.growTime * (this.accessible ? 0.92 : Math.max(0.6, 0.78 - this.level * 0.028));
    let before = [];
    for (let w = 0; w < counts.length; w++) {
      const taken = [];
      for (let i = 0; i < counts[w]; i++) taken.push(this.#site([...taken, ...before]));
      taken.sort((a, b) => (w % 2 ? b.x - a.x : a.x - b.x));
      const start = 0.15 + w * gap;
      const stagger = this.accessible ? 0.32 : 0.48 / counts[w] + 0.018;
      const wave = taken.map((p, i) => this.#bud(p, start + i * (this.trait.stagger ?? stagger)));
      // bolhas com casca dura surgem em dificuldades altas mesmo fora de Terra
      if (!this.accessible && !this.trait.crust && this.level >= 4) {
        const armored = Math.min(2, this.level - 3);
        for (let a = 0; a < armored; a++) {
          const pick = wave[Math.floor(this.random() * wave.length)];
          if (pick) pick.crust = true;
        }
      }
      waves.push(wave);
      before = taken;
    }
    if (!this.accessible) this.#hidePure(waves);
    return waves;
  }

  #hidePure(waves) {
    const totalPure = PURE[Math.min(this.level, PURE.length - 1)];
    for (let i = 0; i < totalPure; i++) {
      const wave = waves[1 + Math.floor(this.random() * (waves.length - 1))];
      const bud = this.#bud(this.#site(wave), wave[Math.floor(this.random() * wave.length)].born + 0.05);
      wave.push(Object.assign(bud, { pure: true, crust: false, hasty: false }));
    }
  }

  #bud(p, born) {
    const hasty = !this.accessible && this.level >= 3 && this.random() < 0.14 + (this.level - 1) * 0.04;
    return {
      x: p.x,
      y: p.y,
      home: p,
      born,
      age: 0,
      r: 0,
      turn: this.random() * TAU,
      size: (this.accessible ? 21 : 17.5) + this.random() * 3.5,
      crust: this.trait.crust ?? false,
      hasty,
      rate: this.random() * TAU,
      near: Infinity,
      state: "wait"
    };
  }

  stage(bud) {
    return bud.age < RIPE ? "sprout" : bud.age < this.ripeEnd ? "ripe" : "over";
  }

  get live() {
    return this.buds.filter(bud => bud.state === "live");
  }

  update(dt) {
    this.clock += dt;
    this.waves = this.waves.filter(wave => {
      if (this.clock < wave[0].born) return true;
      this.buds.push(...wave);
      return false;
    });
    for (const bud of this.buds) this.#grow(bud, dt);
    this.buds = this.buds.filter(bud => bud.state !== "gone");
    if (this.selected?.state !== "live") this.selected = null;
    for (const vein of this.veins) vein.hurt = Math.max(0, vein.hurt - dt * 1.6);
    this.#fade(dt);
    this.shown += (this.purity - this.shown) * Math.min(1, dt * 5);
    if (this.integrity <= 0) return this.finish(Math.min(35, this.#average() * 40));
    if (!this.waves.length && !this.buds.length) this.finish(this.score());
  }

  #fade(dt) {
    for (const spot of this.trail) spot.age += dt;
    this.trail = this.trail.filter(spot => spot.age < 0.2);
    for (const half of this.halves) {
      half.age += dt;
      half.x += half.vx * dt;
      half.y += half.vy * dt;
      half.vy += 620 * dt;
      half.angle += half.spin * dt;
    }
    this.halves = this.halves.filter(half => half.age < 0.7);
  }

  #grow(bud, dt) {
    if (this.clock < bud.born) return;
    if (bud.state === "wait") bud.state = "live";
    // depois de quebrar a casca dá um tempo pro segundo golpe
    if (bud.held > this.clock) return;
    const pulse = 1 + Math.sin(this.clock * 5 + bud.rate) * this.wobble;
    bud.life = (bud.life ?? 0) + (dt * pulse * (bud.hasty ? 1.24 : 1)) / this.growTime;
    const before = this.stage(bud);
    bud.age = bud.life ** (this.trait.curve ?? 1);
    if (!bud.pure && before === "sprout" && this.stage(bud) === "ripe") this.sound?.play("tap", { combo: 5 });
    if (this.trait.drift) {
      const reach = this.trait.drift * Math.min(1, bud.age * 2);
      bud.x = bud.home.x + Math.cos(this.clock * 1.5 + bud.rate) * reach;
      bud.y = bud.home.y + Math.sin(this.clock * 1.9 + bud.rate) * reach * 0.6;
    }
    bud.r = bud.size * (0.34 + 0.66 * Math.min(1, bud.age / 0.72)) + (bud.age > this.ripeEnd ? (bud.age - this.ripeEnd) * 22 : 0);
    if (bud.pure) {
      if (bud.age >= this.ripeEnd) bud.state = "gone";
    } else if (bud.age >= BURST_AT) this.#explode(bud);
  }

  #explode(bud) {
    bud.state = "gone";
    this.chain = 0;
    this.burst(bud.x, bud.y, { color: this.rot.base, count: 26, speed: 260, gravity: 300 });
    if (this.forgive()) return this.cuts.push(0.5);
    this.cuts.push(0);
    this.#damage(this.accessible ? 0.08 : 0.1, bud);
    if (this.trait.spread && !bud.seedling) this.#sow(bud);
  }

  // veneno: estourou, nasce outra do lado
  #sow(bud) {
    const child = this.#bud(this.#site(this.live), this.clock + 0.3);
    child.seedling = true;
    child.size = bud.size * 0.85;
    this.buds.push(child);
    this.total++;
  }

  #damage(amount, at) {
    this.integrity = Math.max(0, this.integrity - amount * (1 - this.step.mig * 0.2));
    this.purity = this.score() / 100;
    this.sound?.play("miss");
    this.hit({ freeze: 0.05, shake: 9 });
    const base = Math.random() * TAU;
    for (let i = 0; i < 3; i++) {
      const angle = base + (i * TAU) / 3 + Math.random() * 0.7;
      const reach = 26 + Math.random() * 34;
      this.cracks.push({
        a: point(at.x, at.y),
        b: point(at.x + Math.cos(angle) * reach, at.y + Math.sin(angle) * reach),
        seed: Math.random() * 99
      });
    }
  }

  #spoil(bud) {
    this.chain = 0;
    this.lastCut = -9;
    this.burst(bud.x, bud.y, { color: inks(this).gold, count: 24, speed: 240, gravity: 300 });
    if (!this.forgive()) this.#damage(0.16, bud);
  }

  // clean: 0 a 1 (VIG d12 rompe a casca dura de uma vez!)
  #cut(bud, clean, angle) {
    if (bud.crust) {
      bud.crust = false;
      this.burst(bud.x, bud.y, { color: this.palette.soft, count: 10, speed: 170, gravity: 400 });
      if (this.step.mig < 3) {
        bud.shield = this.clock + 0.12;
        bud.held = this.clock + 0.45;
        this.sound?.play("strike");
        return this.hit({ freeze: 0.025, shake: 2 });
      }
    }
    if (bud.shield > this.clock) return;
    bud.state = "gone";
    if (bud.pure) return this.#spoil(bud);
    const stage = this.stage(bud);
    const linked = this.clock - this.lastCut <= this.chainTime;
    this.chain = linked && stage !== "sprout" ? this.chain + 1 : 1;
    this.lastCut = this.clock;
    // o primeiro corte ganha o bônus quando o segundo encadeia
    if (this.chain === 2 && this.opener !== undefined) this.cuts[this.opener] += 0.15;
    // o anel branco vai se fechando, quem corta no começo ganha mais
    const late = this.accessible ? 0 : clamp(((bud.age - RIPE) / (this.ripeEnd - RIPE) - 0.25) / 0.75, 0, 1);
    const timing = { sprout: 0.3, ripe: 1 - late * 0.35, over: 0.5 }[stage];
    this.cuts.push(0.6 * timing + 0.25 * clean * timing + (this.chain > 1 ? 0.15 : 0));
    this.opener = this.chain === 1 && stage !== "sprout" ? this.cuts.length - 1 : undefined;
    this.purity = this.score() / 100;
    const great = stage === "ripe" && clean > 0.7;
    this.sound?.play(great ? "perfect" : stage === "sprout" ? "tap" : "good", { combo: this.chain * 2 });
    this.hit({ freeze: great ? 0.05 : 0.02, shake: great ? 3 : 0 });
    this.burst(bud.x, bud.y, { color: great ? undefined : this.rot.base, count: great ? 26 : 12, speed: great ? 290 : 170, gravity: 260 });
    for (const side of [-1, 1]) {
      this.halves.push({
        x: bud.x,
        y: bud.y,
        r: bud.r,
        angle,
        side,
        age: 0,
        vx: Math.cos(angle + (side * Math.PI) / 2) * 90,
        vy: Math.sin(angle + (side * Math.PI) / 2) * 90 - 110,
        spin: side * 3,
        stage
      });
    }
    this.flash = { x: bud.x, y: bud.y, angle, at: this.clock, great };
  }

  #average() {
    return this.cuts.reduce((sum, q) => sum + Math.min(1, q), 0) / Math.max(1, this.cuts.length);
  }

  score() {
    return clamp(this.#average() * 100 - (1 - this.integrity) * 32, 0, 100);
  }

  onPointer(type, p) {
    if (type === "down") {
      this.stroke = { at: p, length: 0 };
      this.trail = [{ ...p, age: 0 }];
      for (const bud of this.buds) bud.near = Infinity;
    } else if (type === "move" && this.stroke) this.#drag(p);
    else if (type === "up" && this.stroke) {
      if (this.stroke.length < TAP_LENGTH) this.#tap(this.stroke.at);
      this.stroke = null;
    }
  }

  #drag(p) {
    const from = this.stroke.at;
    const step = distance(from, p);
    if (step < 2) return;
    this.stroke.length += step;
    this.stroke.at = p;
    this.trail.push({ ...p, age: 0 });
    if (this.stroke.length < TAP_LENGTH) return;
    const angle = Math.atan2(p.y - from.y, p.x - from.x);
    for (const bud of this.live) {
      const { d, at } = toSegment(bud, from, p);
      bud.near = Math.min(bud.near, d);
      // espera passar do ponto mais próximo do centro
      if (bud.near < bud.r + this.blade && (at < 1 || d > bud.near + 1)) {
        this.#cut(bud, clamp((this.accessible ? 1.35 : 1.15) - bud.near / (bud.r * (this.accessible ? 0.62 : 0.42) + this.blade), 0, 1), angle);
        bud.near = Infinity;
      }
    }
    for (const vein of this.veins) this.#guard(vein, from, p);
  }

  #guard(vein, from, to) {
    if (this.clock < vein.safeAt) return;
    const at = vein.points.findIndex((b, i) => i && crosses(from, to, vein.points[i - 1], b));
    if (at < 0) return;
    vein.safeAt = this.clock + 0.6;
    vein.hurt = 1;
    this.stroke = null;
    this.chain = 0;
    this.lastCut = -9;
    if (this.forgive()) return;
    this.#damage((this.accessible ? 0 : 0.13) * (this.trait.brittle ?? 1), to);
  }

  #tap(p) {
    const bud = this.live.filter(b => !b.pure && distance(b, p) < b.r + this.blade + 6).sort((a, b) => distance(a, p) - distance(b, p))[0];
    if (bud) this.#cut(bud, this.accessible ? 1 : 0.35, -0.7);
  }

  #strike() {
    const bud = this.selected ?? this.live.filter(b => !b.pure).sort((a, b) => b.age - a.age)[0];
    if (!bud) return;
    this.#cut(bud, this.accessible ? 1 : 0.8, -0.6);
    const from = point(bud.x - 60, bud.y + 40);
    this.trail = Array.from({ length: 6 }, (_, i) => ({ x: from.x + i * 24, y: from.y - i * 16, age: 0.12 - i * 0.02 }));
  }

  #pick(dx, dy) {
    const from = this.selected ?? point(380, 230);
    const reach = bud => {
      const [x, y] = [bud.x - from.x, bud.y - from.y];
      const along = x * dx + y * dy;
      return along > 4 ? along + Math.abs(x * dy - y * dx) * 1.6 : Infinity;
    };
    const next = this.live.filter(bud => bud !== this.selected && reach(bud) < Infinity).sort((a, b) => reach(a) - reach(b))[0];
    if (next) this.selected = next;
  }

  onKey(code, down) {
    const move = {
      ArrowLeft: [-1, 0],
      KeyA: [-1, 0],
      ArrowRight: [1, 0],
      KeyD: [1, 0],
      ArrowUp: [0, -1],
      KeyW: [0, -1],
      ArrowDown: [0, 1],
      KeyS: [0, 1]
    }[code];
    if (!move && code !== "Space" && code !== "Enter") return false;
    if (down) move ? this.#pick(...move) : this.#strike();
    return true;
  }

  controls() {
    return [
      { id: "next", label: "FUF.Game.prune.next", icon: "fa-solid fa-crosshairs" },
      { id: "cut", label: "FUF.Game.prune.cut", icon: "fa-solid fa-gem" }
    ];
  }

  onControl(id, down = true) {
    if (!down) return;
    if (id === "cut") return this.#strike();
    const buds = this.live.sort((a, b) => b.age - a.age);
    if (buds.length) this.selected = buds[(buds.indexOf(this.selected) + 1) % buds.length];
  }

  status() {
    const left = this.waves.at(-1)?.at(-1).born ?? this.clock;
    return {
      progress: this.cuts.length / this.total,
      timeLeft: Math.max(0, left - this.clock + (this.buds.length || this.waves.length ? this.growTime * 0.7 : 0)),
      label: t("FUF.Game.prune.integrity", { value: Math.round(this.integrity * 100) })
    };
  }

  // em núcleo de trevas o roxo sumiria
  get rot() {
    return this.core.element === "dark"
      ? { base: "#b3214a", deep: "#3c0818", glow: "#ff8fa6" }
      : { base: "#8a2fc4", deep: "#260a40", glow: "#e79bff" };
  }

  draw(ctx) {
    const ink = inks(this);
    stamp(
      ctx,
      layer(this, "scene", c => this.#paintScene(c, ink))
    );
    ctx.save();
    ctx.globalAlpha = 0.25 + this.shown * 0.75;
    stamp(
      ctx,
      layer(this, "lit", c => this.#paintLit(c, ink))
    );
    ctx.restore();
    this.#drawVeins(ctx, ink);
    this.#drawCracks(ctx, ink);
    for (const bud of this.buds) if (bud.state === "live") this.#drawBud(ctx, bud, ink);
    this.#drawHalves(ctx);
    this.#drawTrail(ctx, ink);
    this.#drawFlash(ctx, ink);
    hint(ctx, this, 396);
  }

  #paintScene(ctx, ink) {
    const random = seeded(7);
    backdrop(ctx, this, { x: 380, y: 190, r: 150 });
    const shadow = ctx.createRadialGradient(390, 398, 10, 390, 398, 330);
    shadow.addColorStop(0, fade(this.rot.deep, ink.light ? 0.5 : 0.95));
    shadow.addColorStop(1, fade(this.rot.deep, 0));
    ctx.fillStyle = shadow;
    ctx.save();
    ctx.translate(0, 398);
    ctx.scale(1, 0.24);
    ctx.translate(0, -398);
    ctx.fillRect(0, -200, 760, 1200);
    ctx.restore();
    const tone = light => {
      const dark = mix(this.element.color, ink.light ? "#1c2438" : "#050a18", ink.light ? 0.42 : 0.66);
      return light < 0.5
        ? mix(dark, this.element.color, light * 2)
        : mix(this.element.color, mix(this.element.glow, "#ffffff", 0.45), (light - 0.5) * 1.7);
    };
    // contorno por baixo, em tema claro a pedra some no fundo
    this.#outline(ctx);
    ctx.strokeStyle = fade(mix(this.element.color, "#0a0d1c", 0.6), ink.light ? 0.9 : 0.5);
    ctx.lineWidth = 4;
    ctx.lineJoin = "round";
    ctx.stroke();
    for (const { at, light } of FACES) {
      const ys = at.map(p => p.y);
      const xs = at.map(p => p.x);
      const fill = ctx.createLinearGradient(Math.max(...xs), Math.min(...ys), Math.min(...xs), Math.max(...ys));
      fill.addColorStop(0, tone(Math.min(1, light + 0.24)));
      fill.addColorStop(0.45, tone(light));
      fill.addColorStop(1, tone(Math.max(0, light - 0.3)));
      trace(ctx, at, true);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = fade(ink.light ? "#ffffff" : this.element.glow, 0.25 + light * 0.5);
      ctx.lineWidth = 1.3;
      ctx.lineJoin = "round";
      ctx.stroke();
    }
    for (const { at, tone: depth } of REFRACTIONS) {
      const fill = ctx.createLinearGradient(at[0].x, at[0].y, at[2].x, at[2].y);
      const color = depth > 0 ? "#ffffff" : mix(this.element.color, "#04081c", 0.75);
      fill.addColorStop(0, fade(color, Math.abs(depth) * 1.5));
      fill.addColorStop(1, fade(color, Math.abs(depth) * 0.25));
      trace(ctx, at, true);
      ctx.fillStyle = fill;
      ctx.fill();
    }
    const sink = ctx.createLinearGradient(0, 250, 0, 400);
    sink.addColorStop(0, fade(this.rot.deep, 0));
    sink.addColorStop(1, fade(this.rot.deep, 0.85));
    ctx.save();
    this.#outline(ctx);
    ctx.clip();
    ctx.fillStyle = sink;
    ctx.fillRect(0, 250, 760, 170);
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = fade("#ffffff", 0.3);
    ctx.lineWidth = 1;
    for (const line of GLINTS) {
      trace(
        ctx,
        line.map(([x, y]) => point(x, y))
      );
      ctx.stroke();
    }
    ctx.restore();
    this.#paintOoze(ctx, random);
  }

  #paintOoze(ctx, random) {
    const blobs = Array.from({ length: 26 }, (_, i) => ({
      x: 150 + i * 19.5 + random() * 12,
      y: 404 + random() * 12,
      r: 15 + random() * 17
    }));
    ctx.fillStyle = this.rot.deep;
    ctx.beginPath();
    for (const b of blobs) {
      ctx.moveTo(b.x + b.r, b.y);
      ctx.arc(b.x, b.y, b.r, 0, TAU);
    }
    ctx.fill();
    for (const b of blobs) {
      const fill = ctx.createRadialGradient(b.x - b.r * 0.3, b.y - b.r * 0.5, 1, b.x, b.y, b.r);
      fill.addColorStop(0, fade(this.rot.base, 0.95));
      fill.addColorStop(1, fade(this.rot.deep, 0));
      ctx.fillStyle = fill;
      disc(ctx, b.x, b.y, b.r - 2);
      ctx.fill();
      ctx.fillStyle = fade("#ffffff", 0.35);
      ctx.beginPath();
      ctx.ellipse(b.x - b.r * 0.32, b.y - b.r * 0.52, b.r * 0.18, b.r * 0.09, -0.5, 0, TAU);
      ctx.fill();
    }
  }

  #outline(ctx) {
    ctx.beginPath();
    for (const { at } of FACES) {
      at.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.closePath();
    }
  }

  #paintLit(ctx, ink) {
    this.#outline(ctx);
    ctx.clip();
    const glow = ctx.createRadialGradient(392, 250, 0, 392, 250, 230);
    glow.addColorStop(0, fade(mix(this.element.glow, "#ffffff", 0.3), ink.light ? 0.55 : 0.5));
    glow.addColorStop(0.5, fade(this.element.glow, 0.2));
    glow.addColorStop(1, fade(this.element.color, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 760, 420);
  }

  #drawVeins(ctx, ink) {
    const gold = ink.light ? "#ffcf4d" : ink.gold;
    ctx.lineCap = ctx.lineJoin = "round";
    stamp(
      ctx,
      layer(this, "veins", c => {
        c.lineCap = c.lineJoin = "round";
        for (const { points } of this.veins) {
          for (const [color, width] of [
            [fade("#160c02", 0.5), 7],
            [fade(gold, 0.35), 5.5],
            [gold, 2.8],
            ["#fffbe8", 1]
          ]) {
            trace(c, points);
            c.strokeStyle = color;
            c.lineWidth = width;
            c.stroke();
          }
          c.lineWidth = 1.1;
          c.strokeStyle = fade(gold, 0.75);
          c.beginPath();
          points.forEach((p, i) => i % 3 === 1 && jag(c, p, point(p.x + (i % 2 ? 15 : -15), p.y - 11), i, 2.5, 3));
          c.stroke();
        }
      })
    );
    this.veins.forEach((vein, i) => {
      const at = ((this.clock * 0.55 + i * 0.37) % 1) * (vein.points.length - 1);
      const k = Math.floor(at);
      const [a, b] = [vein.points[k], vein.points[k + 1]];
      shine(ctx, this, a.x + (b.x - a.x) * (at - k), a.y + (b.y - a.y) * (at - k), 15, gold, 0.85);
      if (vein.hurt <= 0) return;
      trace(ctx, vein.points);
      ctx.strokeStyle = fade(this.palette.danger, vein.hurt);
      ctx.lineWidth = 3 + vein.hurt * 6;
      ctx.stroke();
    });
  }

  #drawCracks(ctx, ink) {
    if (!this.cracks.length) return;
    ctx.beginPath();
    for (const crack of this.cracks) jag(ctx, crack.a, crack.b, crack.seed, 6, 5);
    ctx.strokeStyle = fade(this.rot.deep, 0.9);
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.strokeStyle = fade(ink.light ? this.rot.base : this.rot.glow, 0.7);
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  #sprite(stage) {
    const { rot } = this;
    const [hi, mid, low] = {
      sprout: [mix(rot.base, "#ffffff", 0.18), mix(rot.base, rot.deep, 0.5), rot.deep],
      ripe: [mix(rot.glow, "#ffffff", 0.5), rot.base, rot.deep],
      over: ["#fff2c4", "#ff4a3d", mix(rot.deep, "#5a0010", 0.5)]
    }[stage];
    return sprite(this, `bud-${stage}`, 72, 72, c => {
      const fill = c.createRadialGradient(27, 24, 2, 36, 36, 33);
      fill.addColorStop(0, hi);
      fill.addColorStop(0.4, mid);
      fill.addColorStop(0.86, low);
      fill.addColorStop(1, mix(low, mid, 0.5));
      c.fillStyle = fill;
      disc(c, 36, 36, 32);
      c.fill();
      c.strokeStyle = fade(hi, 0.5);
      c.lineWidth = 1.6;
      c.beginPath();
      c.arc(36, 36, 29.5, 0.35, 1.9);
      c.stroke();
      c.fillStyle = fade("#ffffff", stage === "sprout" ? 0.4 : 0.85);
      c.beginPath();
      c.ellipse(25, 21, 7, 3.8, -0.65, 0, TAU);
      c.fill();
      disc(c, 40, 17, 1.7);
      c.fill();
    });
  }

  #drawPure(ctx, bud, ink) {
    const r = bud.r * 1.1;
    shine(ctx, this, bud.x, bud.y, r * 2, ink.gold, 0.7);
    gem(ctx, bud.x, bud.y, r, { color: ink.gold, glow: "#fff8dc" }, 1);
    ctx.strokeStyle = ink.light ? ink.goldHot : ink.gold;
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    disc(ctx, bud.x, bud.y, r + 6);
    ctx.stroke();
    ctx.setLineDash([]);
    if (bud === this.selected) {
      ctx.save();
      ctx.translate(bud.x, bud.y);
      this.#drawAim(ctx, bud, ink);
      ctx.restore();
    }
  }

  #drawBud(ctx, bud, ink) {
    if (bud.pure) return this.#drawPure(ctx, bud, ink);
    const stage = this.stage(bud);
    const shake = stage === "over" && !this.reducedMotion ? Math.sin(this.clock * 60) * 1.8 : 0;
    const veil = this.trait.veiled ? clamp((bud.age - 0.2) * 5, 0.12, 1) : 1;
    ctx.save();
    ctx.globalAlpha = veil;
    ctx.translate(bud.x + shake, bud.y);
    this.#drawRoots(ctx, bud);
    if (stage !== "sprout")
      shine(
        ctx,
        this,
        0,
        0,
        bud.r * (stage === "over" ? 2.5 : 2.1),
        stage === "over" ? "#ff5a3a" : this.rot.glow,
        stage === "over" ? 0.75 + Math.sin(this.clock * 26) * 0.25 : 0.7
      );
    const size = bud.r * 2.25;
    ctx.drawImage(this.#sprite(stage), -size / 2, -size / 2, size, size);
    if (bud.hasty && stage !== "over") {
      ctx.strokeStyle = fade("#ff8a2b", 0.78 + 0.2 * Math.sin(this.clock * 16));
      ctx.lineWidth = 2.2;
      ctx.setLineDash([4, 3]);
      disc(ctx, 0, 0, bud.r + 3.5);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (bud.crust) this.#drawCrust(ctx, bud);
    if (stage === "ripe") {
      const pop = easeBack((bud.age - RIPE) / 0.07);
      const left = (this.ripeEnd - bud.age) / (this.ripeEnd - RIPE);
      ctx.lineCap = "round";
      ctx.strokeStyle = fade("#0a0412", 0.55);
      ctx.lineWidth = 5.5;
      disc(ctx, 0, 0, (bud.r + 7) * pop);
      ctx.stroke();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, (bud.r + 7) * pop, -Math.PI / 2, -Math.PI / 2 + TAU * left);
      ctx.stroke();
    } else if (stage === "over") {
      ctx.strokeStyle = "#ffd9a0";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * TAU + bud.turn;
        ctx.moveTo(Math.cos(angle) * (bud.r + 4), Math.sin(angle) * (bud.r + 4));
        ctx.lineTo(Math.cos(angle) * (bud.r + 11), Math.sin(angle) * (bud.r + 11));
      }
      ctx.stroke();
    }
    if (bud === this.selected) this.#drawAim(ctx, bud, ink);
    ctx.restore();
  }

  #drawRoots(ctx, bud) {
    const reach = Math.max(17, bud.r * 1.75) * easeOut(bud.age * 4);
    ctx.lineCap = "round";
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const angle = bud.turn + (i / 6) * TAU;
      const [x, y] = [Math.cos(angle) * reach, Math.sin(angle) * reach];
      jag(ctx, point(0, 0), point(x, y), bud.turn + i, 4, 4);
      ctx.moveTo(x * 0.7, y * 0.7);
      ctx.lineTo(Math.cos(angle + 0.35) * reach * 1.02, Math.sin(angle + 0.35) * reach * 1.02);
    }
    ctx.strokeStyle = fade(this.rot.deep, 0.85);
    ctx.lineWidth = 3.4;
    ctx.stroke();
    ctx.strokeStyle = fade(this.rot.base, 0.9);
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }

  // terra
  #drawCrust(ctx, bud) {
    ctx.fillStyle = fade(mix(this.element.color, "#2a1c10", 0.45), 0.92);
    ctx.strokeStyle = this.element.glow;
    ctx.lineWidth = 1.3;
    for (let i = 0; i < 5; i++) {
      const angle = bud.turn + (i / 5) * TAU;
      ctx.beginPath();
      for (const [k, d] of [
        [-0.5, 1.06],
        [0.5, 1.06],
        [0.3, 0.45],
        [-0.3, 0.45]
      ])
        ctx.lineTo(Math.cos(angle + k) * bud.r * d, Math.sin(angle + k) * bud.r * d);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  #drawAim(ctx, bud, ink) {
    ctx.strokeStyle = ink.gold;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const angle = (i / 4) * TAU + this.clock;
      ctx.moveTo(Math.cos(angle - 0.3) * (bud.r + 16), Math.sin(angle - 0.3) * (bud.r + 16));
      ctx.arc(0, 0, bud.r + 16, angle - 0.3, angle + 0.3);
    }
    ctx.stroke();
  }

  #drawHalves(ctx) {
    for (const half of this.halves) {
      ctx.save();
      ctx.globalAlpha = 1 - half.age / 0.7;
      ctx.translate(half.x, half.y);
      ctx.rotate(half.angle);
      ctx.beginPath();
      ctx.arc(0, 0, half.r * 1.12, 0, Math.PI, half.side < 0);
      ctx.closePath();
      ctx.clip();
      const size = half.r * 2.25;
      ctx.drawImage(this.#sprite(half.stage), -size / 2, -size / 2, size, size);
      ctx.fillStyle = this.rot.glow;
      ctx.fillRect(-half.r, -1.6, half.r * 2, 3.2);
      ctx.restore();
    }
  }

  #drawTrail(ctx, ink) {
    if (this.trail.length < 2) return;
    ctx.lineCap = "round";
    for (const [color, width] of [
      [fade(ink.gold, 0.35), 15],
      [ink.light ? ink.gold : "#ffffff", 5]
    ]) {
      ctx.strokeStyle = color;
      for (let i = 1; i < this.trail.length; i++) {
        const [a, b] = [this.trail[i - 1], this.trail[i]];
        ctx.lineWidth = Math.max(0.5, width * (1 - b.age / 0.2));
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }
  }

  #drawFlash(ctx, ink) {
    const { flash } = this;
    const k = flash ? (this.clock - flash.at) / 0.22 : 1;
    if (k >= 1 || k < 0) return;
    ctx.save();
    ctx.translate(flash.x, flash.y);
    shine(ctx, this, 0, 0, flash.great ? 74 : 44, ink.hot, 1 - k);
    ctx.rotate(flash.angle);
    const reach = (flash.great ? 120 : 70) * easeOut(k + 0.25);
    ctx.globalAlpha = 1 - k;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(-reach, 0);
    ctx.lineTo(0, -4.5 * (1 - k));
    ctx.lineTo(reach, 0);
    ctx.lineTo(0, 4.5 * (1 - k));
    ctx.fill();
    ctx.restore();
  }
}
