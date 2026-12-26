// Base dos minigames: canvas, loop, entrada, contagem e placar.
// Todo jogo desenha em coordenadas de STAGE, a escala fica aqui.
import { CHALLENGES, MAX_CRAFT_FABULA } from "../constants.js";
import { clamp, seeded } from "../util.js";

export const STAGE = Object.freeze({ w: 760, h: 420 });
const COUNTDOWN = 1.6;
const SLOW = { seconds: 5, scale: 0.5 };
const STATE_INTERVAL = 100;
const GAME_KEYS = /^(Space|Enter|Arrow\w+|Key[A-Z]|Digit\d)$/;

export class Minigame {
  // nome e textos em FUF.Game.<id>
  static id = "";
  static attribute = "dex";
  static icon = "fa-solid fa-hammer";
  static turnBased = false;

  // stats: tamanho dos dados (6 a 12), level: dificuldade de 0 a 7
  // onState: no máximo 10x por segundo
  constructor({
    core,
    element,
    stats,
    palette,
    level = 0,
    fabulaSpent = 0,
    seed = (Math.random() * 2 ** 32) >>> 0,
    accessible = false,
    reducedMotion = false,
    sound = null,
    onState = null
  }) {
    Object.assign(this, { core, element, palette, seed, accessible, reducedMotion, sound, onState });
    this.random = seeded(seed);
    this.stats = stats;
    this.level = accessible ? 0 : clamp(Math.floor(Number(level) || 0), 0, CHALLENGES - 1);
    // degraus acima do d6 (0 a 3)
    this.step = Object.fromEntries(Object.entries(stats).map(([key, die]) => [key, clamp((die - 6) / 2, 0, 3)]));
    this.primaryStep = this.step[this.constructor.attribute] ?? 0;
    this.time = 0;
    // maestria d12 no atributo principal concede 1 escudo protetor inicial
    this.shields = !accessible && this.primaryStep >= 3 ? 1 : 0;
    this.fabula = 0;
    this.fabulaCap = Math.max(0, MAX_CRAFT_FABULA - Math.max(0, Math.floor(Number(fabulaSpent) || 0)));
    this.slowLeft = 0;
    this.shake = 0;
    this.freeze = 0;
    this.particles = [];
    this.phase = "idle";
    this.result = new Promise(resolve => (this.#resolve = resolve));
  }

  #resolve;
  #frame = 0;
  #last = 0;
  #lastState = 0;
  #countdown = COUNTDOWN;
  #abort = new AbortController();
  #observer = null;
  #held = new Set();
  #tabbed = false;

  // cada jogo sobrescreve
  setup() {}
  // dt em segundos, já com a câmera lenta
  update(dt) {}
  draw(ctx) {}
  onPointer(type, point) {}
  // devolve true se usou a tecla
  onKey(code, down) {
    return false;
  }
  // [{ id, label, icon, hold }]
  controls() {
    return [];
  }
  onControl(id, down) {}
  // progress de 0 a 1, timeLeft em segundos
  status() {
    return { progress: 0 };
  }

  mount(host) {
    this.host = host;
    this.canvas = document.createElement("canvas");
    this.canvas.className = "fuf-stage-canvas";
    this.canvas.tabIndex = 0;
    host.append(this.canvas);
    this.ctx = this.canvas.getContext("2d");
    const { signal } = this.#abort;
    const listen = (target, type, fn, options = {}) => target.addEventListener(type, fn, { ...options, signal });
    const point = event => {
      const box = this.canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - box.left) / box.width) * STAGE.w,
        y: ((event.clientY - box.top) / box.height) * STAGE.h,
        button: event.button
      };
    };
    listen(this.canvas, "pointerdown", event => {
      event.preventDefault();
      this.canvas.focus({ preventScroll: true });
      this.canvas.setPointerCapture?.(event.pointerId);
      if (this.phase === "play") this.onPointer("down", point(event));
    });
    listen(this.canvas, "pointermove", event => this.phase === "play" && this.onPointer("move", point(event)));
    for (const type of ["pointerup", "pointercancel"])
      listen(this.canvas, type, event => this.#awake && this.onPointer("up", point(event)));
    listen(this.canvas, "contextmenu", event => event.preventDefault());
    // capture, pras teclas não chegarem nos atalhos do Foundry
    listen(window, "pointerdown", () => (this.#tabbed = false), { capture: true });
    listen(
      window,
      "keydown",
      event => {
        if (event.code === "Tab") this.#tabbed = true;
        if (!this.host.isConnected || event.ctrlKey || event.metaKey || event.altKey || this.#typing(event)) return;
        if (event.repeat ? this.#held.has(event.code) : this.#pressKey(event.code)) this.#swallow(event);
      },
      { capture: true }
    );
    listen(
      window,
      "keyup",
      event => {
        if (!this.#held.delete(event.code)) return;
        if (this.#awake) this.onKey(event.code, false);
        this.#swallow(event);
      },
      { capture: true }
    );
    // perdeu o foco com a tecla apertada: o keyup nunca chega
    listen(window, "blur", () => {
      for (const code of this.#held) if (this.#awake) this.onKey(code, false);
      this.#held.clear();
    });
    listen(document, "visibilitychange", () => (this.#last = performance.now()));
    this.#observer = new ResizeObserver(() => this.#resize());
    this.#observer.observe(host);
    this.#resize();
    this.setup();
    this.phase = "count";
    this.canvas.focus({ preventScroll: true });
    this.#last = performance.now();
    this.#frame = requestAnimationFrame(now => this.#tick(now));
    return this.result;
  }

  // score 0-100, note é chave de tradução
  finish(score, note = "", data = {}) {
    if (this.phase === "done") return;
    this.phase = "done";
    const result = {
      score: Math.round(clamp(score, 0, 100)),
      note,
      data,
      game: this.constructor.id,
      seed: this.seed,
      fabula: this.fabula,
      seconds: Math.round(this.time * 10) / 10
    };
    this.#emit(true);
    // espera um pouco pra dar pra ver o último golpe
    setTimeout(() => {
      this.destroy();
      this.#resolve(result);
    }, 550);
  }

  cancel() {
    if (this.phase === "done") return;
    this.phase = "done";
    this.destroy();
    this.#resolve(null);
  }

  destroy() {
    cancelAnimationFrame(this.#frame);
    this.#abort.abort();
    this.#observer?.disconnect();
    this.canvas?.remove();
  }

  // quem desconta o ponto da ficha é a janela (limite de MAX_CRAFT_FABULA por forja)
  useFabula() {
    if ((this.phase !== "play" && this.phase !== "count") || this.fabula >= this.fabulaCap) return false;
    this.fabula++;
    this.slowLeft = SLOW.seconds;
    this.shields++;
    this.sound?.play("fabula");
    this.burst(STAGE.w / 2, STAGE.h / 2, { color: this.palette.bright, count: 40, speed: 260 });
    return true;
  }

  // chamar antes de punir um erro
  forgive() {
    if (!this.shields) return false;
    this.shields--;
    this.sound?.play("shield");
    return true;
  }

  hit({ freeze = 0.05, shake = 0 } = {}) {
    if (this.reducedMotion) return;
    this.freeze = Math.max(this.freeze, freeze);
    this.shake = Math.max(this.shake, shake);
  }

  burst(
    x,
    y,
    {
      color = this.palette.mode === "light" ? this.element.color : this.element.glow,
      count = 16,
      speed = 180,
      life = 0.6,
      size = 3,
      gravity = 0
    } = {}
  ) {
    const total = this.reducedMotion ? Math.ceil(count / 4) : count;
    for (let i = 0; i < total; i++) {
      const angle = Math.random() * Math.PI * 2;
      const force = speed * (0.35 + Math.random() * 0.65);
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * force,
        vy: Math.sin(angle) * force,
        age: 0,
        life: life * (0.6 + Math.random() * 0.6),
        size: size * (0.5 + Math.random()),
        color,
        gravity
      });
    }
    if (this.particles.length > 260) this.particles.splice(0, this.particles.length - 260);
  }

  // botão alcançado com Tab recebe Espaço/Enter normalmente.
  // Clicado com o mouse não, senão o Espaço do jogo apertaria ele de novo.
  #typing(event) {
    const { target } = event;
    if (target.closest?.("input, textarea, select, [contenteditable]")) return true;
    return this.#tabbed && (event.code === "Space" || event.code === "Enter") && !!target.closest?.("button, a");
  }

  // na pausa o jogo ainda precisa saber que a tecla foi solta
  get #awake() {
    return this.phase === "play" || this.phase === "paused";
  }

  // na contagem o jogo ignora a tecla, mas ela também não pode pausar o mundo
  #pressKey(code) {
    const used = this.phase === "play" ? this.onKey(code, true) : GAME_KEYS.test(code);
    if (used) this.#held.add(code);
    return used;
  }

  #swallow(event) {
    event.preventDefault();
    event.stopImmediatePropagation();
  }

  #resize() {
    const width = this.host.clientWidth || STAGE.w;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const scale = (width / STAGE.w) * ratio;
    if (scale === this.scale) return;
    this.scale = scale;
    this.canvas.width = Math.round(STAGE.w * scale);
    this.canvas.height = Math.round(STAGE.h * scale);
    // mudar o tamanho limpa o canvas, repinta na hora pra não piscar
    if (this.phase !== "idle") this.#paint();
  }

  #tick(now) {
    // aba em segundo plano: não deixa o tempo pular
    const real = Math.min(0.05, (now - this.#last) / 1000);
    this.#last = now;
    if (this.phase === "count") {
      this.#countdown -= real;
      if (this.#countdown <= 0) this.phase = "play";
    } else if (this.phase === "play") {
      if (this.freeze > 0) this.freeze -= real;
      else {
        this.slowLeft = Math.max(0, this.slowLeft - real);
        const dt = real * (this.slowLeft > 0 ? SLOW.scale : 1);
        this.time += real;
        this.update(dt);
      }
    }
    this.shake = Math.max(0, this.shake - real * 45);
    for (const p of this.particles) {
      p.age += real;
      p.x += p.vx * real;
      p.y += p.vy * real;
      p.vy += p.gravity * real;
      p.vx *= 0.97;
      p.vy *= 0.97;
    }
    this.particles = this.particles.filter(p => p.age < p.life);
    this.#paint();
    this.#emit();
    if (this.canvas.isConnected) this.#frame = requestAnimationFrame(next => this.#tick(next));
    else this.cancel();
  }

  #paint() {
    const { ctx } = this;
    ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    ctx.clearRect(0, 0, STAGE.w, STAGE.h);
    ctx.save();
    if (this.shake > 0) ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    this.draw(ctx);
    // em fundo claro "lighter" estoura pro branco
    if (this.palette.mode !== "light") ctx.globalCompositeOperation = "lighter";
    for (const p of this.particles) {
      ctx.globalAlpha = 1 - p.age / p.life;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    if (this.phase === "count") this.#paintCountdown(ctx);
  }

  #paintCountdown(ctx) {
    const left = this.#countdown / COUNTDOWN;
    ctx.save();
    ctx.globalAlpha = 0.55 * Math.min(1, left * 2);
    ctx.fillStyle = this.palette.ground;
    ctx.fillRect(0, 0, STAGE.w, STAGE.h);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = this.palette.bright;
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(STAGE.w / 2, STAGE.h / 2, 46, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left);
    ctx.stroke();
    ctx.restore();
  }

  #emit(force = false) {
    const now = performance.now();
    if (!this.onState || (!force && now - this.#lastState < STATE_INTERVAL)) return;
    this.#lastState = now;
    this.onState({ ...this.status(), phase: this.phase, shields: this.shields, slow: this.slowLeft });
  }
}
